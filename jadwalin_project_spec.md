# Jadwalin — Product & Technical Specification (PWA Exhibition MVP & Roadmap v2)

## 1. Tujuan, Platform & Deployment
- **Nama Produk:** Jadwalin (*Personal Academic Management System*)
- **Prinsip Inti:** Collect, Organize, Remind
- **Jenis Aplikasi:** Mobile-First Progressive Web App (PWA) untuk pameran dan penggunaan harian mahasiswa (akses via QR Code, mendukung *Add to Home Screen* / WebAPK layar penuh di Android & iOS).
- **Tech Stack:** Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 + Framer Motion + Lucide Icons.
- **PWA Assets:** `manifest.webmanifest` (`display: standalone`, ikon PNG terpisah `any` & `maskable` 192px/512px + `apple-touch-icon` 180px), Service Worker (`public/sw.js` untuk *pre-cache* & *offline shell*), header khusus PWA di `next.config.ts`, serta banner instalasi 1-klik (`PwaInstallBanner`).
- **Repository & Live URL:**
  - **GitHub:** `https://github.com/umaralhanu-star/jadwalin-pwa`
  - **Production (Vercel):** `https://jadwalin-pwa.vercel.app`

---

## 2. Identitas Visual & UI/UX
- **Light Mode (Mengikuti Figma Jadwalin):** Palet hijau teal utama (`#0F766E`), mint lembut (`#E5F7F4`), putih bersih, aksen kuning bintang (`#F5A623`), dan *floating pill bottom navigation* hijau teal dengan tab aktif putih.
- **Dark Mode (Minimalis Zinc Netral):**
  - Background utama `#09090B`, permukaan kartu `#18181B` dengan border sangat tipis `border-white/[0.08]`.
  - Teal (`#0F766E` / `#14B8A6`) hanya digunakan sebagai aksen (tombol aktif, ikon penting, indikator aktif, link), bukan blok warna penuh pada kartu besar.
  - *Floating pill bottom navigation* gelap netral (`#18181B/95` + blur) yang tetap melayang rapi di atas konten.
  - *Toggle* Light/Dark Mode tersimpan di `localStorage` dan dapat diakses dari Beranda, Profil, maupun `Profil > Pengaturan > Tema Aplikasi`.
- **Splash Screen Animasi (~3,9 detik, *slowly*):**
  1. Huruf **"j"** (beraksen kalender) jatuh dari atas dan **memantul 3 kali** secara natural (*gravity decay* + *squash & stretch*).
  2. Teks **"adwalin"** meluncur halus di sampingnya.
  3. **Bintang kuning** di atas huruf `"j"` muncul (*pop & sparkle*).
  4. Tagline (*"Your Academic Life, Organized."*) & 3 pill (`Collect`, `Organize`, `Remind`) muncul *fade-up* bergantian, lalu transisi otomatis ke Intro/Masuk/Beranda.
- **Introduction (3 Slide Swipeable):**
  - `01 · Collect` — Pusat Akademik (tugas, kuliah, materi dalam satu genggaman).
  - `02 · Organize` — Menonjolkan **Alin AI (Ekstrak Otomatis)** dan **Gabung Kode Kelas (`BISDIG-26A`)** serta status personal.
  - `03 · Remind` — Countdown deadline & Pengingat WhatsApp H-2.

---

## 3. Fitur Utama yang Sudah Terbangun (MVP v1 — Live)
- **Autentikasi & Deteksi Email (`localStorage` Multi-Akun):**
  - Halaman **Masuk** & **Daftar** dengan deteksi email otomatis (normalisasi huruf kecil, pesan ramah + tombol pintas pindah Masuk/Daftar).
  - Fitur **Lupa Kata Sandi** (reset lokal) dan **Simulasi Interaktif Google & WhatsApp** (login WA otomatis menghubungkan nomor ke Pengingat H-2).
  - **Akun baru dimulai kosong bersih** dengan *guided empty state*; tersedia 1 akun demo bawaan (`zidan29940038@student.nurulfikri.ac.id` / `demo123`).
- **Beranda (`Home`):**
  - Sapaan personal, *search bar*, **1 titik akses Banner "Tanya Alin AI"** tepat di bawah *search bar*, 3 kartu statistik seragam (*Kelas*, *Mepet*, *WA H-2*), **Jadwal Hari Ini** (hanya menampilkan badge `"Berikutnya"` pada kelas terdekat, tanpa pill `"Kuliah"` berulang), dan **Tugas Mepet Deadline**.
- **Alin — Asisten AI (*Full-Screen Chat*):**
  - Antarmuka chat layar penuh seperti aplikasi AI modern dengan memori percakapan (10 pesan terakhir) dan tombol *Obrolan Baru*.
  - Terhubung ke **Gemini API (`gemini-3.1-flash-lite` / `gemini-3-flash-preview`)** via API Route server-side `/api/alin` (`GEMINI_API_KEY` terenkripsi di Vercel) + **Mode Cadangan Lokal** otomatis jika offline/limit.
  - Bebas menjawab pertanyaan umum & diskusi materi kuliah, sadar konteks jadwal/tugas/kelas pengguna, serta mendukung input teks natural maupun **upload screenshot tugas / foto KRS** dengan **Kartu Konfirmasi yang bisa diedit** langsung di dalam chat sebelum disimpan.
- **Tugas (`Tugas`):**
  - 3 kartu filter status interaktif (*Belum mulai / Dikerjakan / Selesai*), filter *Per mata kuliah*, pencarian, tambah tugas manual, *Bottom Sheet* detail tugas dengan tautan langsung **"Buka di Elena"**, ubah status, hapus, serta **Impor Kalender `.ics`** (termasuk file `.ics` contoh untuk demo).
- **Jadwal Kuliah (`Jadwal`):**
  - Navigasi hari **Senin–Jumat**, tambah jadwal manual, impor `.ics`, detail/hapus jadwal, dan *empty state* bersih.
- **Kelas & Kelompok (`Kelas` — Evolusi Tab Grup):**
  - **Sub-tab Kelas Kuliah:** **Buat Kelas** (menjadi Admin dengan kode unik) & **Gabung Kode Kelas** (tersedia 3 kode demo: `BISDIG-26A`, `UIUX-26B`, `STAT-26C`).
  - **Dashboard Admin Kelas:** Salin kode kelas, tambah **Tugas Kelas**, tambah **Jadwal Kelas**, dan kirim **Pengumuman Admin Kelas** (prioritas *Penting* / *Info*) yang otomatis masuk ke Detail Kelas & Notifikasi anggota. Status pengerjaan tugas tetap personal per akun.
  - **Sub-tab Kelompok Tugas:** Daftar kelompok tugas dengan *progress bar* & *slider* update progres (`0–100%`).
- **Notifikasi *Full-Screen*:**
  - Terbuka penuh dari ikon lonceng Beranda & menu Profil, dengan filter kategori **`Semua` · `Kelas` · `Deadline` · `Jadwal`** dan tombol **Tandai dibaca**.
- **Profil, Akun Saya & Pengaturan:**
  - **Upload Foto Profil** di *Edit Profil* (kompresi lokal `200×200px` via *canvas*, sinkron di Beranda, Profil, & Akun Saya).
  - **Sub-halaman Akun Saya Lengkap:** Identitas & Akademik, **Sandi & Keamanan** (form Ubah Kata Sandi), serta daftar **Kelas & Kode Kelas** yang diikuti lengkap dengan tombol Salin Kode.
  - **Integrasi WhatsApp Reminder:** Form simpan nomor WA, toggle pengingat H-2, uji simulasi notifikasi, dan tautan `wa.me` berisi ringkasan tugas otomatis.
  - **Pengaturan Lengkap:** Tema Aplikasi (Terang/Gelap), Format Waktu, FAQ, Beri Masukan, Hapus Cache/Reset Data, Tentang Jadwalin, Putar Ulang Splash, dan **Syarat & Kebijakan Privasi** (*scrollable*, mengacu **UU PDP No. 27/2022, UU ITE, PP PSTE** dengan tombol *"Mengerti"*).

---

## 4. Strategi Integrasi & Privasi
- **LMS Kampus (Elena):** Tidak melakukan *scraping* atau meminta login akun kampus. Menggunakan tautan langsung **"Buka di Elena"** + impor kalender **`.ics`** + sinkronisasi **Kode Kelas** + ekstraksi **Alin AI**.
- **Keamanan API Key:** `GEMINI_API_KEY` disimpan hanya di server (`.env.local` & Vercel Environment Variables), tidak pernah terekspos ke browser atau GitHub.

---

## 5. Status Pengerjaan & Roadmap Lanjutan (v2 — Target 1 Minggu)
- [x] **Tahap 1:** Setup proyek Next.js PWA, Tailwind + Dark Mode, Splash Screen animasi `"j"` (3 pantulan), Intro 1–3, Masuk/Daftar lokal, dan *Floating Bottom Navigation*.
- [x] **Tahap 2:** Halaman inti P0 (**Beranda**, **Tugas** + Elena + `.ics`, **Jadwal**, **Profil & Pengaturan**) terhubung penuh ke `localStorage`, plus penyempurnaan Dark Mode Zinc netral.
- [x] **Tahap 3:** **Tab Kelas** (Dashboard Admin Kelas, Pengumuman Admin, Kode Kelas, Kelompok Tugas), **Notifikasi Full-Screen**, **Akun Saya + Upload Foto Profil**, dan **Alin AI Full-Screen Chat** (Gemini 3 API + *fallback* lokal).
- [x] **Tahap 4:** Finalisasi manifest PWA + ikon PNG + Service Worker + banner instalasi 1-klik, *push* ke GitHub, dan *deploy* publik ke Vercel (`https://jadwalin-pwa.vercel.app`).
- [ ] **Tahap 5A (Backend & Realtime — Supabase Free Tier):**
  - Migrasi penyimpanan dari `localStorage` ke **Supabase (Auth + Postgres + Storage + Realtime)** — mendukung hingga 50.000 MAU gratis.
  - Memungkinkan sinkronisasi lintas HP secara nyata (*Admin buat Kode Kelas / Pengumuman di HP A → HP B langsung menerima jadwal, tugas, & pengumuman secara real-time*) dengan status pengerjaan tugas tetap personal.
- [ ] **Tahap 5B (Bot WhatsApp Aktif):**
  - Implementasi endpoint `/api/whatsapp/send-test` (uji kirim pesan WA asli saat demo) dan **Vercel Cron Job** `/api/cron/wa-reminder` (pengingat otomatis H-2 tiap jam `08:00 WIB`).
  - Pilihan provider: **Meta WhatsApp Cloud API (resmi)** untuk demo juri (Test Number, maks. 5 nomor uji) atau **Gateway WA (mis. Fonnte)** agar semua pengunjung pameran bisa langsung menerima pesan WA di HP masing-masing.
  - Opsional: Webhook `/api/whatsapp/webhook` untuk chat 2-arah dengan Alin langsung dari WhatsApp.
