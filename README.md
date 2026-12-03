# Peragaan Busana BPS

Aplikasi penilaian penonton untuk kegiatan Peragaan Busana BPS berbasis **Next.js (App Router), TypeScript, Tailwind CSS, dan Prisma ORM (SQLite / PostgreSQL)**.

Setiap akun penonton dapat memilih hingga **tiga peserta favorit**, dengan satu suara per peserta. Operator mengelola peserta, jadwal pendaftaran, sesi voting, peringkat, dan tayangan pengumuman.

---

## Fitur Utama

### Penonton Umum (Mobile-First)
- **Akun penonton:** Masuk dengan username dan password. Batas pilihan berlaku per akun.
- **Ramah Wi-Fi Gedung:** Tidak memblokir IP bersama; menggunakan *sliding-window rate limiter* ringan per IP.
- **Sorotan "Sedang di Panggung":** Peserta yang ditandai `isOnStage` oleh operator tampil paling atas dengan aksen Champagne Gold.
- **Pencarian & Filter Cepat:** Cari berdasarkan nomor urut atau nama peserta, serta filter `Semua`, `Belum`, dan `Sudah`.
- **Ubah pilihan:** Buka detail peserta yang sudah dipilih dan klik **Batalkan pilihan** untuk membebaskan satu tempat selama sesi voting dibuka.
- **Zero Data Leakage:** Endpoint dan halaman publik tidak pernah mengirimkan total skor, rata-rata, jumlah suara peserta lain, maupun peringkat.

### Operator (Eksklusif & Terproteksi JWT Session)
- **Peringkat:** Urut berdasarkan jumlah suara. Jumlah suara yang sama menghasilkan peringkat seri. Hasil bisa diekspor sebagai CSV.
- **Mode Panggung:** Buka **Kontrol Panggung** dan **Layar Tampilan** dari halaman Peringkat. Klik **Aktifkan suara** di layar tayang untuk memutar musik latar dan bunyi pengumuman, lalu mulai countdown dari kontrol operator.
- **Manajemen Peserta:** Unduh template Excel, isi satu peserta per baris, lalu unggah kembali. Ekspor Excel mencantumkan URL foto dan status aktif.
- **Pengaturan:** Atur jadwal pendaftaran, buka atau tutup voting, serta unduh atau cetak poster QR A4 untuk voting dan pendaftaran.

Tabel `FavoriteVote` menyimpan suara pilihan peserta. Data penilaian poin sebelumnya tersimpan di tabel `Score` sebagai arsip.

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
