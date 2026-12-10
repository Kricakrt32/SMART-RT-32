export interface CompressImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  maxChars?: number;
}

const loadImageElement = (file: File): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Format gambar tidak dapat dibaca oleh peramban.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar dari perangkat.'));
    reader.readAsDataURL(file);
  });

export async function compressImageFile(
  file: File,
  opts: CompressImageOptions = {},
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar yang valid (JPG, PNG, atau WebP).');
  }

  const maxWidth = opts.maxWidth ?? 1200;
  const maxHeight = opts.maxHeight ?? 800;
  const maxChars = opts.maxChars ?? 280_000;

  const img = await loadImageElement(file);
  let width = img.naturalWidth || img.width || maxWidth;
  let height = img.naturalHeight || img.height || maxHeight;

  const ratio = Math.min(1, maxWidth / width, maxHeight / height);
  width = Math.max(1, Math.round(width * ratio));
  height = Math.max(1, Math.round(height * ratio));

  const renderAtScale = (w: number, h: number, quality: number): string => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Peramban tidak mendukung pemrosesan kanvas gambar.');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', quality);
  };

  const qualities = [0.84, 0.72, 0.6, 0.48, 0.36];
  for (const q of qualities) {
    const dataUrl = renderAtScale(width, height, q);
    if (dataUrl.length <= maxChars) {
      return dataUrl;
    }
  }

  // Fallback scale-down if image is unusually dense
  const smallerW = Math.max(200, Math.round(width * 0.7));
  const smallerH = Math.max(150, Math.round(height * 0.7));
  for (const q of [0.65, 0.5, 0.38]) {
    const dataUrl = renderAtScale(smallerW, smallerH, q);
    if (dataUrl.length <= maxChars) {
      return dataUrl;
    }
  }

  throw new Error('Ukuran gambar masih terlalu besar. Gunakan foto lain atau tempel URL gambar.');
}
