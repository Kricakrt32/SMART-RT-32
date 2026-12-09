# WEB SMART RT 32

Portal Digital Warga & Manajemen Lingkungan terpadu untuk RT 32 berbasis React, TypeScript, Tailwind CSS, dan Firebase Firestore.

## Fitur Utama
1. **Pembayaran Iuran Digital & Kas RT Real-Time** — Mendukung QRIS, Virtual Account BRI/BCA, GoPay, OVO, transfer bank, kwitansi PDF resmi, grafik arus kas, dan verifikasi otomatis ke Buku Kas RT.
2. **Laporan Keuangan Transparan** — Ringkasan pemasukan, pengeluaran, dan saldo kas real-time yang dapat diakses serta diunduh dalam format PDF dan Excel (`.xlsx`) oleh seluruh warga.
3. **Pengumuman, Agenda & Direktori Kontak Darurat** — Siaran informasi pengurus RT lengkap dengan notifikasi push instan dan integrasi WhatsApp.
4. **Pengaduan Warga & Tombol Panik Darurat (SOS)** — Pelaporan masalah lingkungan dan sinyal darurat real-time yang terhubung langsung ke Pengurus RT dan Pos Kamling.
5. **Forum Diskusi & Voting Online** — Tanya jawab warga dengan pengurus RT serta jajak pendapat terverifikasi 1-warga-1-suara.
6. **Buku Tamu Digital & Pencadangan Cloud Otomatis** — Pencatatan kunjungan tamu, riwayat aktivitas yang dapat diekspor ke PDF/Excel, serta backup berkala ke cloud.
7. **Mode Gelap Otomatis & Pencarian Cepat** — Menyesuaikan tema sistem (`Otomatis / Terang / Gelap`), tombol log in melayang, dan pencarian cepat (`Ctrl/Cmd + K`).

## Publikasi GitHub Pages (`Kricakrt32`)
Repositori ini telah dikonfigurasi (`base: './'`, fallback `404.html`, dan `.github/workflows/deploy.yml`) untuk alamat:
- `https://kricakrt32.github.io/SMART-RT-32/` (jika nama repositori adalah `SMART-RT-32` di akun GitHub `Kricakrt32`)
- `https://kricakrt32.github.io/` (jika nama repositori adalah `Kricakrt32.github.io`)

Langkah aktivasi di GitHub:
1. Buka repositori di GitHub → **Settings → Pages**.
2. Pada **Build and deployment → Source**, pilih **GitHub Actions**.
3. Pastikan workflow **Deploy WEB SMART RT 32 to GitHub Pages (Kricakrt32)** selesai berstatus hijau.
4. Buka **Firebase Console → Authentication → Settings → Authorized domains** dan tambahkan `kricakrt32.github.io` agar tombol Login Google warga berfungsi penuh.

## Menjalankan Secara Lokal
```bash
npm install --legacy-peer-deps
npm run dev
```
