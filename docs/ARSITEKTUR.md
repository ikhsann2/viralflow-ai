# Arsitektur ViralFlow AI

## Alur sistem

```mermaid
flowchart LR
  U[Browser] --> W[Next.js: halaman dan REST API]
  W --> DB[(PostgreSQL)]
  W -->|antrean jobs| K[Worker]
  K --> DB
  K --> R[Research Agent]
  R --> GT[Google Trends] & GD[GDELT] & YT[YouTube API]
  K --> S[Trend Analyst dan Content Strategist] --> AI[Gemini atau Claude]
  K --> V[Video Editor] --> FF[FFmpeg]
  V --> STT[Groq Whisper]
  FF --> F[(Penyimpanan video)]
  W --> MT[Midtrans]
```

## Alur agent

```mermaid
flowchart LR
  A[Tema] --> B[Riset] --> C[Analisis] --> D[5 ide dan skor] --> E[Render ide terbaik] --> F{Persetujuan pengguna} -->|setuju| G[Jadwal]
```

## Keputusan yang berbeda dari master prompt

- **Next.js penuh, tanpa FastAPI terpisah.** Satu proses lebih mudah dijalankan di Windows. Logika ada di `lib/`, terpisah dari halaman, sehingga worker bisa dipisah nanti.
- **Antrean di Postgres, bukan Redis.** Satu layanan lebih sedikit. Pindah ke Redis bila butuh banyak worker.
- **PGlite untuk komputer sendiri.** Ini PostgreSQL tertanam dengan SQL yang sama, jadi pindah ke server cukup mengisi `DATABASE_URL`.
- **Berkas di disk lokal.** Object storage dibutuhkan di tahap 6, karena Instagram mengambil video dari alamat publik.

## Database

`users`, `sessions`, `password_resets`, `settings` (terenkripsi), `audit_logs`, `jobs`, `usage_events`, `researches`, `ideas`, `uploads`, `videos`, `plans`, `payments`, `trends_cache`. Definisi lengkap di `lib/schema.ts`.

## Struktur folder

- `app/` halaman dan `app/api/` REST API
- `components/` antarmuka
- `lib/` logika: `research`, `ideas`, `clips`, `video`, `subtitles`, `jobs` (worker dan supervisor), `billing`, `usage`, `auth`
- `tests/` tes unit, server tiruan, dan tes ujung ke ujung
