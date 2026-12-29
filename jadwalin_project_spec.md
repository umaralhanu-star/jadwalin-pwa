# Jadwalin — Product & Technical Specification (PWA MVP v1.5 & Roadmap v2)

## 1. Tujuan, Platform & Deployment
- **Nama Produk:** Jadwalin (*Personal Academic Management System*)
- **Prinsip Inti:** Collect, Organize, Remind
- **Jenis Aplikasi:** Mobile-First Progressive Web App (PWA) untuk pameran dan penggunaan harian mahasiswa (akses via QR Code, mendukung *Add to Home Screen* / WebAPK layar penuh di Android & iOS).
- **Tech Stack:** Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 + Framer Motion + Lucide Icons.
- **PWA Assets & Native-Like Feel:**
  - `manifest.webmanifest` (`display: standalone`, `viewportFit: "cover"`, sinkronisasi warna `html`/`body`/`theme-color` dinamis untuk Light & Dark Mode agar bebas celah putih di area sistem).
  - Ikon aplikasi PWA khusus berupa huruf **"J" putih polos dengan titik bintang kuning (`#F5A623`)** di atas latar teal solid (`#0F766E`): `public/icon.svg`, `icon-192.png`, `icon-512.png`, `icon-512-maskable.png`, dan `apple-touch-icon.png` (dengan *cache-busting* `?v=3` serta header `Cache-Control: public, max-age=0, must-revalidate` di `next.config.ts`).
  - Service Worker (`public/sw.js`, cache `jadwalin-pwa-v4`) untuk *pre-cache* & *offline shell*, serta banner instalasi 1-klik (`PwaInstallBanner`).
  - **Navigasi Tombol Back Bawaan Smartphone:** Dikelola lewat `src/lib/backNavigation.tsx` (*priority LIFO stack* untuk menutup modal/sheet/sub-halaman/tab secara berurutan + toast konfirmasi *double-back* untuk keluar aplikasi).
- **Repository & Live URL:**
  - **GitHub:** `https://github.com/umaralhanu-star/jadwalin-pwa`
  - **Production (Vercel):** `https://jadwalin-pwa.vercel.app`

---

## 2. Identitas Visual & UI/UX
- **Sistem Desain Editorial Minimalis Terpadu (5 Tab):**
  - Tab **Tugas, Jadwal, Kelas, dan Profil** menggunakan bahasa visual editorial yang seragam: kanvas bersih `bg-white dark:bg-[#09090B]`, header kiri `28px`, tombol aksi bulat `size-11`, input `h-11 rounded-xl`, sub-tab *underline*, dan garis pemisah tipis (`divide-slate-200 dark:divide-zinc-800`).
  - Tab **Beranda** mempertahankan header teal melengkung (`#0F766E`) dengan kanvas `#FAFAFA` (Light) / `#09090B` (Dark) serta efek salju musiman opsional (`HeaderSnow`).
- **Pemisahan Identitas Logo:**
  - **Ikon Aplikasi PWA (Home Screen / WebAPK):** Huruf **"J" putih polos + bintang kuning (`#F5A623`)** di atas latar teal solid (`#0F766E`).
  - **Logo In-App (`JadwalinLogo`) & Splash Screen:** Tetap mempertahankan huruf **"j" beraksen kalender + bintang kuning** khas Jadwalin.
- **Light Mode & Dark Mode (Minimalis Zinc Netral):**
  - **Light Mode:** Palet hijau teal utama (`#0F766E`), mint lembut (`#E5F7F4`), putih bersih, dan aksen kuning bintang (`#F5A623`).
  - **Dark Mode:** Background utama `#09090B`, permukaan kartu `#18181B` dengan border sangat tipis `border-white/[0.08]`, serta teal (`#0F766E` / `#14B8A6`) hanya sebagai aksen.
  - *Toggle* Light/Dark Mode tersimpan di `localStorage` dan dapat diakses dari Beranda, Profil, maupun `Profil > Pengaturan > Tema Aplikasi`.
- **Interactive Expanding Sliding Pill Bottom Navigation (`BottomNav`):**
  - Tab tidak aktif hanya menampilkan ikon minimalis; tab aktif melebar membentuk *pill* dengan label muncul di sisi kanan ikon sambil menggeser ikon lainnya secara elastis.
  - Mendukung **tap** maupun **geser jari horizontal (*finger scrubbing*)** secara *real-time* mengikuti gerakan jari dengan animasi *spring* dan *haptic feedback*.
- **Dwi-Bahasa (Indonesia & Inggris):**
  - Mendukung penuh **Bahasa Indonesia (`id`)** dan **English (`en`)** di seluruh antarmuka, komponen, pesan konfirmasi, hingga respons Alin AI (`src/lib/i18n.ts`).
- **Splash Screen Animasi (~3,9 detik, *slowly*, *full-bleed* `fixed inset-0`):**
  1. Huruf **"j"** (beraksen kalender) jatuh dari atas dan **memantul 3 kali** secara natural (*gravity decay* + *squash & stretch*).
  2. Teks **"adwalin"** meluncur halus di sampingnya.
  3. **Bintang kuning** di atas huruf `"j"` muncul (*pop & sparkle*).
  4. Tagline (*"Your Academic Life, Organized."*) & 3 pill (`Collect`, `Organize`, `Remind`) muncul *fade-up* bergantian, lalu transisi otomatis ke Intro/Masuk/Beranda.
- **Introduction (3 Slide Swipeable):**
  - `01 · Collect` — Pusat Akademik (tugas, kuliah, materi dalam satu genggaman).
  - `02 · Organize` — Menonjolkan **Alin AI (Ekstrak Otomatis)** dan **Gabung Kode Kelas (`BISDIG-26A`)** serta status personal.
  - `03 · Remind` — Countdown deadline & Pengingat WhatsApp fleksibel.

---

## 3. Fitur Utama yang Sudah Terbangun (MVP v1.5 — Live)
- **Autentikasi & Deteksi Email (`localStorage` Multi-Akun):**
  - Halaman **Masuk** & **Daftar** dengan deteksi email otomatis (normalisasi huruf kecil, pesan ramah + tombol pintas pindah Masuk/Daftar).
  - Fitur **Lupa Kata Sandi** (reset lokal) dan **Simulasi Interaktif Google & WhatsApp** (login WA otomatis menghubungkan nomor ke Pengingat WhatsApp).
  - **Akun baru dimulai kosong bersih** dengan *guided empty state*; tersedia 1 akun demo bawaan (`zidan29940038@student.nurulfikri.ac.id` / `demo123`).
- **Beranda (`Home`):**
  - Header teal dengan logo `Jadwalin` berukuran lebih besar (`md`), tombol **Notifikasi** di pojok kanan atas (menggantikan avatar profil) lengkap dengan indikator *unread*, efek musiman `HeaderSnow`, sapaan personal, dan *search bar*.
  - **Banner "Tanya Alin AI"** dengan **efek cahaya berpendar kuning emas 3-lapis (*golden shimmer*)** dari kiri ke kanan serta ikon chat bulat (`MessageCircle`).
  - Kartu statistik seragam, **Jadwal Hari Ini** (dengan badge status *real-time* tanpa pill `"Kuliah"` berulang), **Countdown Ujian**, **Agenda Akademik**, dan **Tugas Mepet Deadline**.
- **Alin — Asisten AI (*Full-Screen Chat*):**
  - Antarmuka chat layar penuh dengan header bersih **`Alin · Asisten Akademik`** / **`Alin · Academic Assistant`** (tanpa label `"Gemini AI"`), memori percakapan (10 pesan terakhir), dan tombol *Obrolan Baru*.
  - Terhubung ke **Gemini API (`gemini-3.1-flash-lite` / `gemini-3-flash-preview`)** via API Route server-side `/api/alin` dengan *timeout* 12 detik (`AbortController`), pembersihan *JSON code fence*, respons dwi-bahasa otomatis (ID/EN), serta **Mode Cadangan Lokal** otomatis jika offline/limit.
  - Mendukung diskusi materi kuliah & pertanyaan umum, sadar konteks jadwal/tugas/kelas pengguna, input teks natural, serta **upload screenshot tugas / foto KRS** dengan **kompresi `<canvas>` otomatis** (maks. `1280px` JPEG 0.8 untuk mencegah error ukuran file) dan **Kartu Konfirmasi yang bisa diedit** (termasuk field `endTime` tervalidasi) sebelum disimpan.
- **Tugas (`Tugas`):**
  - Tampilan editorial bersih dengan sub-tab filter status *underline* (*Semua / Belum mulai / Dikerjakan / Selesai*), filter *Per mata kuliah* & pengurutan, pencarian, dan pengelompokan timeline (*Terlewat / Hari ini / Besok / Mendatang / Selesai*).
  - Tambah tugas manual dengan input waktu lokal WIB akurat (`toLocalDatetimeInput`), *Bottom Sheet* detail tugas (`TaskDetails`) dengan tautan langsung **"Buka di Elena"**, **Edit Tugas**, ubah status, **konfirmasi hapus 2 langkah**, serta **Impor Kalender `.ics`** (termasuk file `.ics` contoh dinamis untuk demo).
- **Jadwal (`Jadwal` — 3 Mode: Kuliah, Ujian, Akademik):**
  - **Mode Kuliah:** Kalender bulanan interaktif + agenda harian, indikator status *real-time* (`Berlangsung` / `Berikutnya`), tambah jadwal manual dengan validasi `endTime > startTime`, impor `.ics` dengan validasi error, serta detail/hapus jadwal.
  - **Mode Ujian:** Jadwal ujian **UTS / UAS / Susulan** lengkap dengan *countdown* otomatis (`src/data/exams.json`).
  - **Mode Akademik:** Kalender akademik kampus (`src/data/academic.json`) dengan deteksi otomatis hari libur / perkuliahan ditiadakan.
- **Kelas & Kelompok (`Kelas`):**
  - Desain editorial selaras dengan 2 tombol aksi tunggal di header: ikon `KeyRound` (Gabung Kelas via kode) dan tombol `+` (menu aksi Buat Kelas / Buat Kelompok — tanpa duplikasi tombol di isi halaman).
  - **Sub-tab Kelas Kuliah:** **Buat Kelas** (otomatis menjadi Admin dengan kode unik & alur pasca-buat yang mulus) & **Gabung Kode Kelas** (tersedia 3 kode demo: `BISDIG-26A`, `UIUX-26B`, `STAT-26C`), **Dashboard Admin Kelas** (salin kode kelas, tambah Tugas Kelas, tambah Jadwal Kelas, kirim Pengumuman Admin prioritas *Penting* / *Info*), serta **konfirmasi 2 langkah untuk Keluar Kelas**. Status pengerjaan tugas tetap personal per akun.
  - **Sub-tab Kelompok Tugas:** Daftar kelompok tugas dengan *progress bar*, *slider* update progres (`0–100%`), badge jumlah anggota jujur (`+N`), serta **konfirmasi 2 langkah untuk Hapus Kelompok**.
  - Memisahkan secara jelas *empty state* ketika daftar memang kosong vs ketika pencarian tidak menemukan hasil, serta mendukung penuh bahasa ID/EN.
- **Notifikasi *Full-Screen*:**
  - Terbuka penuh dari ikon lonceng pojok kanan atas Beranda & menu Profil, dengan filter kategori **`Semua` · `Kelas` · `Deadline` · `Jadwal`**, indikator *unread* persisten (`notifsLastReadAt` & `hasUnreadNotifs`), dan tombol **Tandai dibaca**.
- **Profil, Akun Saya & Pengaturan:**
  - Kanvas putih editorial dengan 1 tombol aksi bulat **Edit Profil** di header (tanpa duplikasi tombol Pengaturan), foto profil terkompresi `200×200px` via `<canvas>`, dan **Ringkasan Akademik 3 kolom dalam bingkai kotak putih**.
  - **Sub-halaman Akun Saya Lengkap:** Identitas & Akademik, **Sandi & Keamanan** (form Ubah Kata Sandi), serta daftar **Kelas & Kode Kelas** yang diikuti lengkap dengan tombol Salin Kode.
  - **Integrasi WhatsApp Reminder:** Form simpan nomor WA, toggle pengingat aktif, **pilihan jadwal pengingat sebelum deadline (`2 Hari` / `1 Hari` / `12 Jam`)**, uji simulasi notifikasi, dan tautan `wa.me` berisi ringkasan tugas otomatis.
  - **Pengaturan Lengkap:** Tema Aplikasi (Terang/Gelap), **Bahasa (`Indonesia` / `English`)**, **Format Waktu persisten (`24 jam` / `12 jam`)**, **Efek Salju (`Otomatis` / `Selalu aktif` / `Nonaktif`)**, FAQ, Beri Masukan, Hapus Cache/Reset Data, Tentang Jadwalin, Putar Ulang Splash, **Syarat & Kebijakan Privasi** (*scrollable*, mengacu **UU PDP No. 27/2022, UU ITE, PP PSTE**), serta **dialog konfirmasi sebelum Keluar (Logout)**.

---

## 4. Strategi Integrasi & Privasi
- **LMS Kampus (Elena):** Tidak melakukan *scraping* atau meminta login akun kampus. Menggunakan tautan langsung **"Buka di Elena"** + impor kalender **`.ics`** + sinkronisasi **Kode Kelas** + ekstraksi **Alin AI**.
- **Keamanan API Key & Backend:**
  - `GEMINI_API_KEY` dan `SUPABASE_SECRET_KEY` hanya disimpan di server (`.env.local` & Vercel Environment Variables), tidak pernah terekspos ke browser atau GitHub.
  - Database Supabase menerapkan **Row Level Security (RLS)** ketat pada seluruh 13 tabel publik menggunakan fungsi *helper* di schema `private` agar pengguna hanya bisa mengakses data miliknya atau kelas/kelompok yang ia ikuti.

---

## 5. Status Pengerjaan & Roadmap Lanjutan (v2)
- [x] **Tahap 1:** Setup proyek Next.js PWA, Tailwind + Dark Mode, Splash Screen animasi `"j"` (3 pantulan), Intro 1–3, Masuk/Daftar lokal, dan *Floating Bottom Navigation*.
- [x] **Tahap 2:** Halaman inti P0 (**Beranda**, **Tugas** + Elena + `.ics`, **Jadwal**, **Profil & Pengaturan**) terhubung penuh ke `localStorage`, plus penyempurnaan Dark Mode Zinc netral.
- [x] **Tahap 3:** **Tab Kelas** (Dashboard Admin Kelas, Pengumuman Admin, Kode Kelas, Kelompok Tugas), **Notifikasi Full-Screen**, **Akun Saya + Upload Foto Profil**, dan **Alin AI Full-Screen Chat** (Gemini 3 API + *fallback* lokal).
- [x] **Tahap 4:** Finalisasi manifest PWA + ikon PNG + Service Worker + banner instalasi 1-klik, *push* ke GitHub, dan *deploy* publik ke Vercel (`https://jadwalin-pwa.vercel.app`).
- [x] **Tahap 4.5 (UX/UI Polish & Feature Expansion — Live):**
  - Penyelarasan desain **Editorial Minimalis** di seluruh 5 tab (`Beranda`, `Tugas`, `Jadwal`, `Kelas`, `Profil`), **Interactive Sliding Pill Bottom Navigation** (*tap* + *finger scrubbing*), banner Alin AI dengan **golden shimmer 3-lapis**, ikon aplikasi PWA baru (`"J"` putih polos + bintang kuning), navigasi tombol **Back** Android PWA, dukungan penuh **2 Bahasa (ID/EN)**, **Jadwal 3-Mode** (Kuliah/Ujian/Akademik), jadwal notifikasi WA (`2 Hari` / `1 Hari` / `12 Jam`), konfirmasi Logout/Hapus/Keluar Kelas, serta perbaikan stabilitas & bug #1–#11.
- [x] **Tahap 5A.1 (Provisioning Cloud Backend — Supabase Free Tier, Selesai & Terverifikasi):**
  - Project Supabase **`jadwalin-pwa`** (`opsxmmgkcrafxjurbmmi`, region `ap-southeast-1`, Postgres 17) sudah dibuat dan diverifikasi E2E secara transaksional (*0 unindexed FK*, *0 critical security advisor*).
  - **4 Migrasi Terpasang:** 13 tabel inti (`profiles` termasuk `wa_reminder_hours_before` & `language`, `classes`, `class_members`, `schedules`, `tasks`, `task_user_status`, `class_announcements`, `study_groups`, `study_group_members`, `notifications`, `alin_messages`, `wa_reminder_logs`, `feedback`), trigger otomatis, 4 RPC aman (`join_class_by_code`, `join_study_group_by_code`, `get_class_members`, `get_study_group_members`), RLS penuh, Storage bucket `avatars` (batas 2MB + Storage RLS), serta 10 tabel aktif di `supabase_realtime`.
  - *Catatan Arsitektur:* **Clerk & Neon tidak diperlukan** karena sudah tercakup penuh oleh Supabase Auth & Postgres; **Resend** bersifat opsional hanya jika di masa depan pengiriman email verifikasi/reset melebihi batas SMTP bawaan Supabase.
- [ ] **Tahap 5A.2 (Integrasi Next.js ↔ Supabase Auth, Database, Storage & Realtime):**
  - Memasang `@supabase/supabase-js` & `@supabase/ssr`, migrasi autentikasi & data dari `localStorage` ke Supabase, serta mengaktifkan sinkronisasi lintas HP secara nyata (*Admin buat Kode Kelas / Pengumuman di HP A → HP B langsung menerima jadwal, tugas, & pengumuman secara real-time*) dengan status pengerjaan tugas tetap personal.
- [ ] **Tahap 5B (Bot WhatsApp Aktif):**
  - Implementasi endpoint `/api/whatsapp/send-test` (uji kirim pesan WA asli saat demo) dan **Vercel Cron Job** `/api/cron/wa-reminder` yang membaca preferensi `wa_reminder_hours_before` per pengguna (**48 jam / 24 jam / 12 jam** sebelum deadline) serta mencatat log ke tabel `wa_reminder_logs`.
  - Pilihan provider: **Meta WhatsApp Cloud API (resmi)** untuk demo juri atau **Gateway WA (mis. Fonnte)** agar semua pengunjung pameran bisa langsung menerima pesan WA di HP masing-masing.
  - Opsional: Webhook `/api/whatsapp/webhook` untuk chat 2-arah dengan Alin langsung dari WhatsApp.
