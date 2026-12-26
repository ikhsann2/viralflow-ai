<div align="center">

# ViralFlow AI

**Dari satu tema menjadi video vertikal siap tayang: riset tren, ide, naskah, animasi, musik, dan narasi.**

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs) ![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white) ![FFmpeg](https://img.shields.io/badge/FFmpeg-007808?logo=ffmpeg&logoColor=white) ![Gemini](https://img.shields.io/badge/AI-Gemini%20%7C%20Claude-0b1b45)

<img src="docs/gaya.gif" alt="Delapan gaya video yang dibuat mesin ViralFlow" width="720">

*Delapan paket gaya, semuanya digambar oleh mesin video di repositori ini.*

</div>

## Apa ini?

Membuat konten TikTok dan Instagram itu makan waktu: mencari topik yang sedang ramai, menulis naskah, lalu mengedit videonya. ViralFlow AI mengerjakan langkah-langkah itu di satu aplikasi web.

1. **Ketik tema**, misalnya "tips hemat anak kos".
2. **AI meriset** berita dan tren terbaru, lengkap dengan sumber dan tanggalnya.
3. **AI menulis lima ide** dengan hook, naskah, caption, dan skor potensi.
4. **Video dibuat otomatis** dengan teks bergerak, musik, efek suara, dan narasi.
5. **Anda yang menyetujui.** Tidak ada video yang tayang tanpa izin pemiliknya.

## Yang bisa dilakukan

- **Video animasi** dengan 8 paket gaya, 12 animasi teks, 9 transisi, 8 latar, dan 5 font. Pilih sendiri dari menu berpratinjau atau minta rekomendasi AI.
- **Potong video panjang** menjadi klip vertikal: transkripsi, hapus jeda diam, dan subtitle.
- **Riset tren** dari Google Trends, media berita Indonesia, GDELT, dan YouTube.
- **Kalender konten** dan alur persetujuan.
- **Paket Gratis, Creator, dan Pro** dengan pembayaran Midtrans.

## Teknologi

| Bagian | Yang dipakai |
|---|---|
| Tampilan | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Framer Motion |
| Server | REST API Next.js dan worker antrean di proses yang sama |
| Database | PostgreSQL, atau PGlite (PostgreSQL tertanam) untuk komputer sendiri |
| Kecerdasan buatan | Gemini atau Claude untuk riset dan naskah, Gemini TTS untuk narasi, Groq Whisper untuk transkripsi |
| Mesin video | Canvas Skia (`@napi-rs/canvas`), FFmpeg, libass |
| Keamanan | Hash kata sandi scrypt, enkripsi AES-256-GCM untuk kunci layanan, pemeriksaan asal permintaan, pembatasan percobaan login |

## Algoritma di dalamnya

| Algoritma | Gunanya |
|---|---|
| Rata-rata berbobot 8 faktor | Menghitung skor potensi ide. Faktor tanpa data tidak ikut dihitung |
| Pencocokan relevansi tema | Menyaring berita agar yang dipakai benar-benar membahas tema |
| Dynamic programming | Mencocokkan jeda bicara narator dengan pergantian adegan |
| Fisika pegas dan easing | Membuat gerakan teks memantul dan melambat secara wajar |
| Akumulasi sub-bingkai | Menghasilkan motion blur pada gerakan cepat |
| Sinkronisasi ketukan | Menggerakkan kamera dan ikon mengikuti musik |
| Sidechain ducking | Mengecilkan musik saat narator berbicara |
| Deteksi jeda dan tumpang tindih | Membuang bagian diam dan klip yang mirip |
| Antrean `FOR UPDATE SKIP LOCKED` | Memastikan satu pekerjaan tidak dikerjakan dua kali |

Diagram alur dan struktur database ada di [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md).

## Mencoba di komputer sendiri

Butuh [Node.js](https://nodejs.org) 20.9 atau lebih baru.

```bash
git clone https://github.com/ikhsann2/viralflow-ai.git
cd viralflow-ai
npm install
npm run build
npm start
```

Di Windows cukup klik dua kali `mulai.bat`. Buka http://localhost:3700, lalu daftar. **Akun pertama menjadi pemilik aplikasi.**

Setelah masuk, isi API key Gemini dan Groq di menu **AI Settings**. Kunci disimpan terenkripsi di komputer Anda. Untuk pengaturan server, salin `.env.example` menjadi `.env`; jangan pernah mengunggah `.env` atau folder `data`.

## Status

| Fitur | Status |
|---|---|
| Login, dashboard, riset, ide, naskah, kalender | Jadi |
| Mesin video animasi, musik, narasi, subtitle | Jadi |
| Agent otomatis dari riset sampai persetujuan | Jadi |
| Pembayaran Midtrans, transkripsi Groq, YouTube, login Google | Kode jadi, baru diuji dengan layanan tiruan |
| Koneksi akun Instagram dan TikTok, publikasi otomatis, analytics | Belum |

## Untuk produksi

- Isi `APP_URL` (https), `APP_SECRET`, dan `DATABASE_URL` di `.env`.
- Jalankan satu proses aplikasi di server dengan disk tetap. Hosting serverless tidak cocok karena render butuh FFmpeg.
- Pasang reverse proxy yang menetapkan `X-Forwarded-For` dan `X-Forwarded-Host`.
- Atur Payment Notification URL Midtrans ke `https://domain-anda/api/billing/notify`. Harga dan batas paket ada di `lib/plans.ts`.
- Cadangkan folder `data` dan database secara rutin.

## Tes

`npm test` menjalankan tes unit. Tes ujung ke ujung ada di `tests/e2e.mjs` dan memakai `tests/mock.mjs` sebagai pengganti layanan luar di `http://localhost:4010`.

## Lisensi aset

Font memakai lisensi OFL dan ikon Lucide memakai lisensi ISC. Musik dan efek suara dibuat khusus untuk aplikasi ini.
