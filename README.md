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

## Publikasi Langsung dari GitHub (GitHub Pages)
Repositori ini sudah dilengkapi konfigurasi `base: './'` di `vite.config.ts` dan workflow otomatis `.github/workflows/deploy.yml`:
1. Simpan atau push proyek ini ke repositori GitHub Anda (misalnya `web-smart-rt-32` pada branch `main`).
2. Buka **Settings → Pages** di repositori GitHub Anda, lalu pilih **Source: GitHub Actions**.
3. Setelah workflow selesai berjalan, situs akan aktif di `https://<username-github-anda>.github.io/<nama-repositori>/`.
4. Buka **Firebase Console → Authentication → Settings → Authorized domains** dan tambahkan `<username-github-anda>.github.io` agar Login Google berjalan di domain GitHub Pages Anda.

## Menjalankan Secara Lokal
```bash
npm install
npm run dev
```
