# Fashion Show Public Voting Web App

Aplikasi web voting untuk acara **Fashion Show** berbasis **Next.js (App Router) + TypeScript + Tailwind CSS + Prisma ORM (SQLite / PostgreSQL)**.

Penonton umum memiliki **Dompet Poin (Point Budget)** terbatas untuk mengalokasikan poin per aspek secara cepat lewat smartphone **tanpa perlu login**, sedangkan **Operator** memegang kendali penuh atas data peserta, aspek penilaian beserta bobotnya, saldo poin, buka/tutup sesi voting, serta akses eksklusif ke **Dashboard Peringkat Real-Time (Weighted SUM) & Export CSV**.

---

## Fitur Utama

### Penonton Umum (Mobile-First)
- **Tanpa Login:** Identitas perangkat dikelola otomatis via `HttpOnly` cookie (`voter_token` yang di-hash SHA-256 di database) + sinkronisasi `deviceHash` lokal, dengan keunikan skor per voter/peserta/aspek (`@@unique([voterId, participantId, criterionId])`).
- **Ramah Wi-Fi Gedung:** Tidak memblokir IP bersama; menggunakan *sliding-window rate limiter* ringan per IP.
- **Sorotan "Sedang di Panggung":** Peserta yang ditandai `isOnStage` oleh operator tampil paling atas dengan aksen Champagne Gold.
- **Pencarian & Filter Cepat:** Cari berdasarkan nomor urut atau nama peserta, serta filter `Semua`, `Belum`, dan `Sudah`.
- **Alokasi Poin Taktil & Auto-Save Draf:** Tombol poin `0..maxRating` berukuran minimal `44x44px` dengan *live budget guard* agar tidak melebihi sisa saldo, fitur **Tarik Semua Poin** untuk mengembalikan poin ke dompet, draf tersimpan otomatis di `localStorage`, serta navigasi **"Nilai Peserta Berikutnya"** setelah submit.
- **Zero Data Leakage:** Endpoint dan halaman publik tidak pernah mengirimkan total skor, rata-rata, jumlah suara peserta lain, maupun peringkat.

### Operator (Eksklusif & Terproteksi JWT Session)
- **Dashboard Peringkat (`/operator/leaderboard`):** 4 KPI cards, Top 3 highlight strip, tabel total poin per aspek & **Skor Akhir (Berbobot)** (`tabular-nums`), normalisasi bobot otomatis, tie-breaker berjenjang + deteksi `SERI`, Auto-Refresh 10 detik, dan **Export CSV** (UTF-8 BOM siap Microsoft Excel & Google Sheets).
- **Mode Panggung:** Dari halaman Peringkat, pilih **Buka mode panggung** untuk membuka layar tunggu di tab baru. Pilih **Layar penuh**, lalu mulai countdown 5, 10, atau 15 detik untuk membuka podium dari peringkat terendah ke tertinggi. Opsi **Tanpa countdown** langsung membuka hasil. Peringkat diambil saat operator memulai pengumuman dan tetap sama sepanjang tayangan.
- **Manajemen Peserta (`/operator/participants`):** CRUD peserta, upload foto lokal (`/api/operator/upload`, maks 2 MB JPG/PNG/WebP) atau input URL gambar, toggle cepat **Sedang Tampil (`isOnStage`)** dan **Aktif/Nonaktif**.
- **Aspek Penilaian (`/operator/criteria`):** CRUD aspek & bobot dengan tampilan bobot efektif hasil normalisasi.
- **Pengaturan & Sesi (`/operator/settings`):** Edit nama/subjudul acara, saldo poin per penonton (`pointBudget`) beserta kalkulator 50% otomatis, skala poin maksimal per aspek (`0–5` atau `0–10`), izinkan/kunci edit nilai, saklar **Buka / Tutup Voting**, generator **QR Code** (unduh PNG), dan **Reset Semua Data Voting** (konfirmasi ketik `RESET VOTING`) untuk membersihkan data gladi resik.

---

## Menjalankan Secara Lokal (SQLite)

### 1. Prasyarat
- **Node.js** 20+ (atau 22/24 LTS) & **npm**

### 2. Instalasi & Konfigurasi
```bash
npm install
cp .env.example .env
```
*(Di Windows PowerShell, gunakan `Copy-Item .env.example .env`)*.

Sesuaikan isi `.env`:
```env
DATABASE_URL="file:./dev.db"
AUTH_SECRET="ganti-dengan-string-acak-minimal-32-karakter"
OPERATOR_USERNAME="operator"
OPERATOR_PASSWORD="password123"
OPERATOR_NAME="Operator Acara"
```

### 3. Inisialisasi Database & Seed Data Awal
```bash
npx prisma db push
npx prisma db seed
```
*(Opsional)* Jika ingin sekalian mengisi 3 peserta contoh saat pengembangan:
```bash
SEED_DEMO=true npx prisma db seed
```

### 4. Jalankan Server Pengembangan
```bash
npm run dev
```
- **Halaman Penonton:** `http://localhost:3000`
- **Login Operator:** `http://localhost:3000/operator/login` (default: `operator` / `password123`)

> **Penting Keamanan:** Sebelum acara dimulai atau saat deploy ke production, wajib ganti `AUTH_SECRET` dengan string acak minimal 32 karakter dan ubah `OPERATOR_PASSWORD` dari nilai default.

---

## Deploy ke VPS (Node.js / PM2 / Docker)

Aplikasi ini siap berjalan langsung di VPS Linux dengan **SQLite** (volume persisten) ataupun **PostgreSQL**.

1. **Siapkan environment production (`.env`):**
   - Untuk SQLite di folder persisten:
     ```env
     DATABASE_URL="file:/var/data/fashion-voting/prod.db"
     AUTH_SECRET="<random-secret-min-32-chars>"
     OPERATOR_USERNAME="operator"
     OPERATOR_PASSWORD="<strong-password>"
     ```
   - Untuk PostgreSQL, ubah `provider = "postgresql"` pada `prisma/schema.prisma` dan isi `DATABASE_URL` ke server Postgres Anda.
2. **Push schema, seed, build, dan jalankan:**
   ```bash
   npm ci
   npx prisma generate
   npx prisma db push
   npx prisma db seed
   npm run build
   npm run start
   ```
3. **Jalankan di background dengan PM2 (opsional):**
   ```bash
   pm2 start npm --name "fashion-voting" -- start
   ```
4. Pastikan folder `public/uploads` memiliki izin tulis oleh proses Node.js jika operator mengunggah foto langsung dari dashboard (atau gunakan URL gambar eksternal).

---

## Deploy ke Vercel (PostgreSQL)

Karena filesystem Vercel bersifat *read-only* di runtime dan SQLite lokal tidak persisten di serverless:

1. **Ubah provider database di `prisma/schema.prisma`:**
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
2. **Sediakan database PostgreSQL** (misal Neon, Supabase, atau Vercel Postgres).
3. **Set Environment Variables di Vercel Project Settings:**
   - `DATABASE_URL` (connection string PostgreSQL)
   - `AUTH_SECRET` (string acak minimal 32 karakter)
   - `OPERATOR_USERNAME`, `OPERATOR_PASSWORD`, `OPERATOR_NAME`
4. **Jalankan push schema & seed ke database remote:**
   ```bash
   npx prisma db push
   npx prisma db seed
   ```
5. **Upload Foto Peserta di Vercel:** Gunakan fitur **input URL gambar** (`https://...`) pada modal tambah/edit peserta (upload file lokal ke `public/uploads` otomatis ditolak dengan pesan informatif saat filesystem read-only).

---

## Verifikasi & Scripts

- `npm run dev` — Menjalankan Next.js dev server
- `npm run lint` — Memeriksa aturan ESLint
- `npm run build` — Build aplikasi production & validasi TypeScript
- `npm run db:push` — Sinkronisasi skema Prisma ke database
- `npm run db:seed` — Menjalankan seed akun operator, pengaturan acara, dan 4 aspek default
