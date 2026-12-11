import jsQR from 'jsqr';
import QRCode from 'qrcode';

export interface ParsedQrisInfo {
  valid: boolean;
  isIndonesiaQris: boolean;
  merchantName: string;
  merchantCity: string;
  nmid: string;
  isDynamic: boolean;
  presetAmount: number | null;
  rawPayload: string;
}

interface TlvEntry {
  tag: string;
  value: string;
}

export function crc16CcittFalse(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i += 1) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function parseTlv(payload: string): TlvEntry[] | null {
  const entries: TlvEntry[] = [];
  let idx = 0;
  while (idx < payload.length) {
    if (idx + 4 > payload.length) return null;
    const tag = payload.slice(idx, idx + 2);
    const lenStr = payload.slice(idx + 2, idx + 4);
    if (!/^\d{2}$/.test(lenStr)) return null;
    const len = Number(lenStr);
    const valStart = idx + 4;
    const valEnd = valStart + len;
    if (valEnd > payload.length) return null;
    entries.push({ tag, value: payload.slice(valStart, valEnd) });
    idx = valEnd;
  }
  return entries.length > 0 ? entries : null;
}

function serializeTlv(entries: TlvEntry[]): string {
  return entries
    .map((e) => `${e.tag}${String(e.value.length).padStart(2, '0')}${e.value}`)
    .join('');
}

export function parseQrisPayload(rawInput: string): ParsedQrisInfo {
  const payload = rawInput.trim();
  const empty: ParsedQrisInfo = {
    valid: false,
    isIndonesiaQris: false,
    merchantName: '',
    merchantCity: '',
    nmid: '',
    isDynamic: false,
    presetAmount: null,
    rawPayload: payload,
  };

  if (!payload.startsWith('000201') || payload.length < 24) return empty;
  const crcIdx = payload.indexOf('6304');
  if (crcIdx === -1 || crcIdx + 8 !== payload.length) return empty;

  const expectedCrc = crc16CcittFalse(payload.slice(0, crcIdx + 4));
  const actualCrc = payload.slice(crcIdx + 4).toUpperCase();
  if (expectedCrc !== actualCrc) return empty;

  const entries = parseTlv(payload);
  if (!entries) return empty;

  let merchantName = '';
  let merchantCity = '';
  let countryCode = '';
  let pointMethod = '11';
  let presetAmount: number | null = null;
  let nmid = '';
  let hasQrisDomain = false;

  for (const entry of entries) {
    if (entry.tag === '01') pointMethod = entry.value;
    else if (entry.tag === '54') {
      const amt = Number(entry.value);
      if (Number.isFinite(amt) && amt > 0) presetAmount = amt;
    } else if (entry.tag === '58') countryCode = entry.value.toUpperCase();
    else if (entry.tag === '59') merchantName = entry.value.trim();
    else if (entry.tag === '60') merchantCity = entry.value.trim();
    else if (entry.tag === '51') {
      const sub = parseTlv(entry.value);
      const idVal = sub?.find((s) => s.tag === '02')?.value;
      if (idVal && idVal.startsWith('ID')) nmid = idVal;
      if (entry.value.toUpperCase().includes('ID.CO.QRIS')) hasQrisDomain = true;
    } else if (Number(entry.tag) >= 26 && Number(entry.tag) <= 50) {
      if (entry.value.toUpperCase().includes('QRIS') || entry.value.toUpperCase().includes('ID.')) {
        hasQrisDomain = true;
      }
      if (!nmid) {
        const sub = parseTlv(entry.value);
        const maybeNmid = sub?.find((s) => s.tag === '02' && /^ID\d{8,}/.test(s.value))?.value;
        if (maybeNmid) nmid = maybeNmid;
      }
    }
  }

  return {
    valid: true,
    isIndonesiaQris: countryCode === 'ID' || hasQrisDomain,
    merchantName,
    merchantCity,
    nmid,
    isDynamic: pointMethod === '12',
    presetAmount,
    rawPayload: payload,
  };
}

/**
 * Mengubah string QRIS statis bank/e-wallet mana saja menjadi QRIS Dinamis EMVCo
 * dengan nominal tagihan otomatis + checksum CRC-16/CCITT-FALSE yang valid untuk semua bank.
 */
export function buildDynamicQrisPayload(staticPayload: string, amount: number): string | null {
  const parsed = parseQrisPayload(staticPayload);
  if (!parsed.valid) return null;

  const cleanAmount = Math.round(Number(amount) || 0);
  if (cleanAmount <= 0) return parsed.rawPayload;

  const entries = parseTlv(parsed.rawPayload);
  if (!entries) return null;

  // Hapus tag 63 (CRC lama) & tag 54 (nominal lama)
  const filtered = entries.filter((e) => e.tag !== '63' && e.tag !== '54');

  // Ubah tag 01 menjadi '12' (Dynamic QR) atau sisipkan jika belum ada
  const hasTag01 = filtered.some((e) => e.tag === '01');
  const withDynamicMethod = hasTag01
    ? filtered.map((e) => (e.tag === '01' ? { tag: '01', value: '12' } : e))
    : [
        filtered[0],
        { tag: '01', value: '12' },
        ...filtered.slice(1),
      ];

  // Sisipkan tag 54 tepat sebelum tag 58 (Country Code) atau setelah tag 53 (Currency)
  const amountEntry: TlvEntry = { tag: '54', value: String(cleanAmount) };
  const insertIdx = withDynamicMethod.findIndex((e) => Number(e.tag) >= 58);
  const finalEntries =
    insertIdx === -1
      ? [...withDynamicMethod, amountEntry]
      : [
          ...withDynamicMethod.slice(0, insertIdx),
          amountEntry,
          ...withDynamicMethod.slice(insertIdx),
        ];

  const bodyWithoutCrc = `${serializeTlv(finalEntries)}6304`;
  const crc = crc16CcittFalse(bodyWithoutCrc);
  return `${bodyWithoutCrc}${crc}`;
}

export async function generateQrisDataUrl(payload: string, width = 360): Promise<string> {
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 3,
    width,
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
}

function scanCanvasWithJsQr(ctx: CanvasRenderingContext2D, width: number, height: number): string | null {
  const imgData = ctx.getImageData(0, 0, width, height);
  const code = jsQR(imgData.data, width, height, { inversionAttempts: 'attemptBoth' });
  return code?.data?.trim() || null;
}

/**
 * Membaca string QRIS (000201...) secara otomatis dari gambar / poster QRIS bank manapun.
 */
export async function decodeQrisFromImageSrc(src: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxDim = 1400;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        const direct = scanCanvasWithJsQr(ctx, w, h);
        if (direct) {
          resolve(direct);
          return;
        }

        // Coba crop area tengah (sering dipakai di poster QRIS resmi bank/e-wallet)
        const cropW = Math.max(1, Math.round(w * 0.72));
        const cropH = Math.max(1, Math.round(h * 0.72));
        const cropX = Math.round((w - cropW) / 2);
        const cropY = Math.round((h - cropH) / 2);
        const subCanvas = document.createElement('canvas');
        subCanvas.width = cropW;
        subCanvas.height = cropH;
        const subCtx = subCanvas.getContext('2d', { willReadFrequently: true });
        if (subCtx) {
          subCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
          const cropped = scanCanvasWithJsQr(subCtx, cropW, cropH);
          if (cropped) {
            resolve(cropped);
            return;
          }
        }
        resolve(null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function decodeQrisFromFile(file: File): Promise<string | null> {
  const objectUrl = URL.createObjectURL(file);
  try {
    return await decodeQrisFromImageSrc(objectUrl);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
