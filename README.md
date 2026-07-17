# Assignment 2 - AI Product with TypeScript

Aplikasi full-stack rekomendasi SMA/SMK di Provinsi DI Yogyakarta. Project ini menggunakan struktur yang mengikuti repository **Devscale Indonesia `monorepo-app`**: aplikasi dipisahkan menjadi `apps/api` dan `apps/frontend`, seluruh package dikelola menggunakan pnpm workspace, environment dibaca dari satu file `.env` di root, dan frontend serta API dapat dijalankan bersamaan dengan satu perintah.

## Struktur Project

```text
monorepo-app/
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── seed.ts
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── schools.ts
│   │   │   ├── shared.ts
│   │   │   └── worker.ts
│   │   ├── outputs/
│   │   ├── package.json
│   │   ├── prisma.config.ts
│   │   └── tsconfig.json
│   └── frontend/
│       ├── src/
│       │   ├── App.tsx
│       │   ├── main.tsx
│       │   └── styles.css
│       ├── index.html
│       ├── package.json
│       ├── tsconfig.json
│       └── vite.config.ts
├── .env.example
├── docker-compose.dev.yml
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

## Alur Aplikasi

1. Pengguna mengisi form melalui frontend React.
2. Frontend mengirim data ke API Hono.
3. Input divalidasi menggunakan Zod.
4. Data disimpan ke PostgreSQL menggunakan Prisma.
5. API memasukkan job ke BullMQ.
6. Worker mengambil job dari Redis.
7. Worker membuat rekomendasi menggunakan OpenAI atau mode dummy.
8. Hasil disimpan ke PostgreSQL dan file Markdown di `apps/api/outputs`.
9. Frontend memeriksa status job dan menampilkan hasilnya.

## Tech Stack

- TypeScript
- React dan Vite
- Hono
- Zod
- Prisma
- PostgreSQL
- BullMQ
- Redis
- OpenAI API
- pnpm workspace

## Persyaratan

Pastikan perangkat sudah memiliki:

- Node.js versi 20 atau lebih baru
- pnpm
- Docker Desktop

Aktifkan pnpm melalui Corepack bila belum tersedia:

```bash
corepack enable
corepack prepare pnpm@latest --activate
```

## Cara Menjalankan

### 1. Ekstrak dan masuk ke project

```bash
cd devscale-assignment-monorepo
```

### 2. Buat file environment

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Linux, macOS, atau Git Bash:

```bash
cp .env.example .env
```

Isi `OPENAI_API_KEY` pada `.env` bila ingin menggunakan OpenAI. Tanpa API key, worker tetap berjalan menggunakan mode dummy.

### 3. Jalankan PostgreSQL dan Redis

```bash
docker compose -f docker-compose.dev.yml up -d
```

Service lokal:

- PostgreSQL: `localhost:15432`
- Redis: `localhost:16379`

### 4. Install dependencies

```bash
pnpm install
```

### 5. Generate Prisma Client

```bash
pnpm db:generate
```

### 6. Buat tabel database

```bash
pnpm db:migrate -- --name init
```

### 7. Jalankan frontend dan API

```bash
pnpm dev
```

Perintah tersebut mengikuti pola root script Devscale dan menjalankan semua script bernama `dev` pada workspace secara paralel.

### 8. Jalankan worker

Buka terminal baru dari folder root project:

```bash
pnpm worker:dev
```

### 9. Buka aplikasi

- Frontend: `http://localhost:3000`
- API: `http://localhost:3001`
- Health check API: `http://localhost:3001`

## Perintah Workspace

```bash
# Menjalankan frontend dan API bersamaan
pnpm dev

# Menjalankan worker
pnpm worker:dev

# Build seluruh workspace
pnpm build

# Generate Prisma Client
pnpm db:generate

# Membuat migration
pnpm db:migrate -- --name init

# Membuka Prisma Studio
pnpm db:studio

# Menjalankan seed
pnpm db:seed
```

## Endpoint API

### GET `/api/schools`

Mengambil katalog sekolah dummy.

### POST `/api/recommendations`

Membuat job rekomendasi baru.

Contoh body:

```json
{
  "studentName": "Budi",
  "score": 84.5,
  "preferredMajor": "IPA",
  "preferredLocation": "Sleman",
  "schoolType": "SMA",
  "notes": "Ingin sekolah yang peluangnya realistis"
}
```

### GET `/api/recommendations`

Mengambil riwayat seluruh job rekomendasi.

### GET `/api/recommendations/:id`

Mengambil detail dan hasil sebuah job.

## Catatan Struktur Devscale

Penyesuaian utama terhadap template Devscale:

- Nama folder frontend menggunakan `apps/frontend`, bukan `apps/web`.
- Root script menggunakan `pnpm run --parallel dev`.
- Worker dijalankan melalui `pnpm run --filter=api worker:dev`.
- Setiap app memiliki script `with-env` yang membaca `.env` dari root.
- Prisma berada di dalam `apps/api` dan dilengkapi `prisma.config.ts`.
- Port frontend mengikuti template, yaitu `3000`.
- API dipindahkan ke port `3001` agar tidak bentrok dengan frontend.
- PostgreSQL dan Redis memakai port host `15432` dan `16379`, mengikuti konfigurasi template.
