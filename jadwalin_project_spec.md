# Jadwalin — Product & Technical Specification (PWA Cloud & Roadmap v2)

## 1. Tujuan, Platform & Deployment
- **Nama Produk:** Jadwalin (*Personal Academic Management System*)
- **Prinsip Inti:** Collect, Organize, Remind
- **Jenis Aplikasi:** Mobile-First Progressive Web App (PWA) untuk pameran dan penggunaan harian mahasiswa (akses via QR Code, mendukung *Add to Home Screen* / WebAPK layar penuh di Android & iOS).
- **Tech Stack:** Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 + Framer Motion + Lucide Icons + Supabase (`@supabase/supabase-js` & `@supabase/ssr`).
- **PWA Assets & Native-Like Feel:**
  - `manifest.webmanifest` (`display: standalone`, `viewportFit: "cover"`, sinkronisasi warna `html`/`body`/`theme-color` dinamis untuk Light & Dark Mode agar bebas celah putih di area sistem).
  - Ikon aplikasi PWA khusus berupa huruf **"J" putih polos dengan titik bintang kuning (`#F5A623`)** di atas latar teal solid (`#0F766E`): `public/icon.svg`, `icon-192.png`, `icon-512.png`, `icon-512-maskable.png`, dan `apple-touch-icon.png` (dengan *cache-busting* `?v=3` serta header `Cache-Control: public, max-age=0, must-revalidate` di `next.config.ts`).
  - Service Worker (`public/sw.js`, cache `jadwalin-pwa-v7`) untuk *pre-cache*, *offline shell* (mengecualikan `/api/` dan `/auth/`), serta penerimaan **Native Mobile Web Push Notifications** (`push` & `notificationclick`), plus banner instalasi 1-klik (`PwaInstallBanner`).
  - **Navigasi Tombol Back Bawaan Smartphone:** Dikelola lewat `src/lib/backNavigation.tsx` (*priority LIFO stack* untuk menutup modal/sub-halaman/tab secara berurutan, aman saat *Putar Ulang Splash*, serta toast konfirmasi *double-back* untuk keluar aplikasi).
- **Repository & Live URL:**
  - **GitHub:** `https://github.com/umaralhanu-star/jadwalin-pwa`
  - **Production (Vercel):** `https://jadwalin-pwa.vercel.app`

---

## 2. Identitas Visual & UI/UX
- **Sistem Desain Editorial Minimalis Terpadu (5 Tab):**
  - Tab **Tugas, Jadwal, Kelas, dan Profil** menggunakan bahasa visual editorial yang seragam: kanvas bersih `bg-white dark:bg-[#09090B]`, header kiri `28px`, tombol aksi bulat `size-11`, input `h-11 rounded-xl`, sub-tab *underline*, dan garis pemisah tipis (`divide-slate-200 dark:divide-zinc-800`).
  - Tab **Beranda** mempertahankan header teal melengkung (`#0F766E`) dengan kanvas `#FAFAFA` (Light) / `#09090B` (Dark) serta efek salju musiman opsional (`HeaderSnow`).
- **Kartu Modal *Floating* Melayang & Halaman Info Terpisah:**
  - Seluruh modal di semua tab dan layar Autentikasi (`BottomSheet` & modal Auth, termasuk Integrasi WhatsApp, Konfirmasi Logout, Edit Profil, menu `+`, Detail Kelas/Kelompok, hingga Detail Tugas & Jadwal) menggunakan desain **kartu *floating* melayang di tengah layar** (`rounded-[24px]` keempat sisi, margin rapi, *backdrop blur*, kunci *scroll* latar belakang, animasi *scale + fade* halus).
  - Empat menu informasi utama di bawah `Profil > Pengaturan` (**Pusat Bantuan / FAQ**, **Beri Masukan**, **Syarat & Kebijakan Privasi**, dan **Tentang Jadwalin**) dibuat sebagai **halaman penuh terpisah** (`src/components/tabs/ProfilInfoPages.tsx`) lengkap dengan navigasi tombol kembali `←` dan dukungan tombol Back HP.
- **Pemisahan Identitas Logo:**
  - **Ikon Aplikasi PWA (Home Screen / WebAPK):** Huruf **"J" putih polos + bintang kuning (`#F5A623`)** di atas latar teal solid (`#0F766E`).
  - **Logo In-App (`JadwalinLogo`) & Splash Screen:** Tetap mempertahankan huruf **"j" beraksen kalender + bintang kuning** khas Jadwalin.
- **Light Mode & Dark Mode (Minimalis Zinc Netral):**
  - **Light Mode:** Palet hijau teal utama (`#0F766E`), mint lembut (`#E5F7F4`), putih bersih, dan aksen kuning bintang (`#F5A623`).
  - **Dark Mode:** Background utama `#09090B`, permukaan kartu `#18181B` dengan border sangat tipis `border-white/[0.08]`, serta teal (`#0F766E` / `#14B8A6`) hanya sebagai aksen.
  - *Toggle* Light/Dark Mode tersimpan di `localStorage` dan dapat diakses dari `Profil > Pengaturan > Tema Aplikasi`.
- **Interactive Expanding Sliding Pill Bottom Navigation (`BottomNav`):**
  - Tab tidak aktif hanya menampilkan ikon minimalis; tab aktif melebar membentuk *pill* dengan label muncul di sisi kanan ikon sambil menggeser ikon lainnya secara elastis.
  - Mendukung **tap** maupun **geser jari horizontal (*finger scrubbing*)** secara *real-time* mengikuti gerakan jari dengan animasi *spring* dan *haptic feedback*.
- **Dwi-Bahasa Utuh (Indonesia & Inggris):**
  - Mendukung penuh **Bahasa Indonesia (`id`)** dan **English (`en`)** di seluruh 5 tab, 4 halaman info Pengaturan, layar Onboarding/Intro, layar Masuk/Daftar & modalnya, pesan validasi/error, hingga respons online & *fallback* lokal Alin AI (`src/lib/i18n.ts`).
- **Splash Screen Animasi (~3,9 detik, *slowly*, *full-bleed* `fixed inset-0`):**
  1. Huruf **"j"** (beraksen kalender) jatuh dari atas dan **memantul 3 kali** secara natural (*gravity decay* + *squash & stretch*).
  2. Teks **"adwalin"** meluncur halus di sampingnya.
  3. **Bintang kuning** di atas huruf `"j"` muncul (*pop & sparkle*).
  4. Tagline (*"Your Academic Life, Organized."*) & 3 pill (`Collect`, `Organize`, `Remind`) muncul *fade-up* bergantian, lalu transisi otomatis ke Intro/Masuk/Beranda.
- **Introduction (3 Slide Swipeable):**
  - `01 · Collect` — Pusat Akademik (tugas, kuliah, materi dalam satu genggaman).
  - `02 · Organize` — Menonjolkan **Alin AI (Ekstrak Otomatis)** dan **Gabung Kode Kelas (`BISDIG-26A`)** serta status personal.
  - `03 · Remind` — Countdown deadline & Pengingat WhatsApp fleksibel (`2 Hari` / `1 Hari` / `12 Jam`).

---

## 3. Fitur Utama yang Sudah Terbangun (Live — 100% Supabase Cloud)
- **Autentikasi Supabase Cloud (`Supabase Auth`):**
  - Halaman **Masuk** & **Daftar** terhubung penuh ke **Supabase Auth**: **Email & Password** (daftar langsung masuk tanpa wajib verifikasi email agar bebas limit SMTP gratis 2 email/jam) dan **Google OAuth PKCE (`In production`)** via `/auth/callback` yang dapat digunakan oleh seluruh akun Google/Gmail (hingga 50.000 MAU Supabase Free Tier).
  - Dilengkapi fitur **Lupa Kata Sandi** (`resetPasswordForEmail` + modal pemulihan sandi baru).
  - **Akun baru dimulai kosong bersih** di Supabase Cloud dengan *guided empty state* (termasuk pintasan **"Gabung dengan kode kelas"** di Beranda & tombol 1-klik muat kalender akademik STT NF di tab Jadwal), siap langsung bergabung ke kelas prodi sungguhan secara *real-time*.
- **Beranda (`Home`) & Halaman Pencarian Penuh (`HomeSearchScreen`):**
  - Header teal dengan logo `Jadwalin` (`md`), tombol **Notifikasi** di pojok kanan atas lengkap dengan indikator *unread*, efek musiman `HeaderSnow`, sapaan personal, dan *search trigger* yang membuka **halaman pencarian layar penuh terpisah** (`src/components/modals/HomeSearchScreen.tsx`, tanpa histori, *autoFocus*, mencari global di seluruh Tugas, Jadwal Kuliah/Ujian, Kelas/Kelompok, & Kalender Akademik dengan filter kategori).
  - **Banner "Tanya Alin AI"** dengan **efek cahaya berpendar kuning emas 3-lapis (*golden shimmer*)** dari kiri ke kanan serta ikon chat bulat (`MessageCircle`).
  - **Ujian Hari Ini / Ujian Terdekat** (menampilkan **seluruh mata ujian** yang jatuh pada hari ujian yang sama), **Jadwal Hari Ini**, **Tugas Terdekat** dengan **ceklis cepat (*quick-check*) langsung dari daftar + toast Urungkan (Undo)**, serta **Kalender Akademik** (termasuk agenda multi-hari yang **sedang berlangsung**).
- **Alin — Asisten AI (*Full-Screen Chat*):**
  - Antarmuka chat layar penuh dengan header bersih **`Alin · Asisten Akademik`** / **`Alin · Academic Assistant`** (tanpa label `"Gemini AI"`), **memori percakapan persisten per akun** (tersimpan di tabel `alin_messages` Supabase untuk akun cloud & `localStorage` untuk Demo Sandbox, maks. 40 pesan terakhir), dan tombol *Baru*.
  - Terhubung ke **Gemini API (`gemini-3.1-flash-lite` / `gemini-3-flash-preview`)** via API Route server-side `/api/alin` dengan *timeout* 12 detik (`AbortController`), pembersihan *JSON code fence*, respons dwi-bahasa otomatis (ID/EN), serta **Mode Cadangan Lokal** dwi-bahasa jika offline/limit.
  - Sadar konteks lengkap pengguna (**tugas, jadwal kuliah/ujian, kelas, dan Kalender Akademik `events`**), mendukung input teks natural maupun **upload screenshot tugas / foto KRS / jadwal ujian** dengan **kompresi `<canvas>` otomatis** (maks. `1280px` JPEG 0.8), **Kartu Konfirmasi yang bisa diedit** sebelum disimpan, serta tombol pintas **`Lihat di Tugas →`** dan **`Buka di Jadwal →`** setelah tersimpan.
- **Tugas (`Tugas`):**
  - Tampilan editorial bersih dengan tombol header khusus **Pengingat WhatsApp (`MessageCircle` + titik aktif)** dan **`+`**, sub-tab filter status *underline* (*Semua / Belum mulai / Dikerjakan / Selesai*), filter *Per mata kuliah* & pengurutan, pencarian, serta pengelompokan timeline (*Terlewat / Hari ini / Besok / Mendatang / Selesai*).
  - **Ceklis cepat (*quick-check*)** langsung di lingkaran kiri setiap tugas (lengkap dengan toast **Urungkan / Undo**), tambah tugas manual dengan waktu lokal WIB (`toLocalDatetimeInput`), dialog detail tugas (`TaskDetails`) dengan tautan langsung **"Buka di Elena"**, **Edit Tugas**, ubah status, **konfirmasi hapus 2 langkah**, serta **Impor Kalender `.ics`**.
- **Jadwal (`Jadwal` — 3 Mode: Kuliah, Ujian, Akademik):**
  - **Mode Kuliah:** Kalender bulanan interaktif + agenda harian, indikator status *real-time* (`Berlangsung` / `Berikutnya` akurat per mode), dialog tambah/edit jadwal dengan field **`Kode kelas`** & opsi `Ulangi (Mingguan/Sekali)`, validasi `endTime > startTime`, **Impor `.ics`**, serta **Ekspor Kalender `.ics` (RFC 5545)**.
  - **Mode Ujian:** Jadwal ujian **UTS / UAS / Susulan** dengan filter editorial & *countdown* otomatis (`src/data/exams.json`).
  - **Mode Akademik:** Kalender akademik kampus (`src/data/academic.json`) dengan deteksi otomatis hari libur / perkuliahan ditiadakan.
- **Kelas & Kelompok (`Kelas`):**
  - Desain editorial selaras dengan tombol header `KeyRound` (kontekstual: Gabung Kode Kelas di tab Kelas / Gabung Kode Kelompok di tab Kelompok) dan tombol `+` (menu aksi *floating*).
  - **Sub-tab Kelas Kuliah:** **Buat Kelas** (Admin) & **Gabung Kode Kelas** lintas HP via RPC `join_class_by_code` (mendukung kelas sungguhan lintas prodi secara *real-time*), **Dashboard Admin Kelas Penuh** (**ubah nama kelas**, **tambah/edit/hapus Pengumuman Kelas**, **tambah/edit/hapus Tugas Kelas**, **tambah/edit/hapus Jadwal Kelas** yang tersinkron lintas perangkat secara **Realtime** tanpa menimpa status ceklis maupun catatan pribadi di `task_user_status`), **Daftar & Kelola Anggota Kelas** via RPC `get_class_members` (tampil avatar/nama/peran/tanggal gabung, Admin bisa **angkat/turunkan Admin** & **keluarkan anggota** dengan konfirmasi 2 langkah), baris *Jadwal Tersinkron* yang bisa diklik menuju tab Jadwal, tampilan `memberCount` *live*, serta **konfirmasi 2 langkah Keluar Kelas** dengan peringatan khusus Admin.
  - **Sub-tab Kelompok Tugas:** **Kode Kelompok unik & Gabung via Kode** lintas HP via RPC `join_study_group_by_code`, **Edit Detail Kelompok**, **tautan dokumen kerja bersama** (Google Docs / Figma / Canva + tombol *Buka Dokumen Kerja Kelompok*), catatan kelompok, **Daftar & Kelola Anggota Kelompok** via RPC `get_study_group_members` (Ketua bisa **angkat/turunkan Ketua** & **keluarkan anggota** + chip pilih **PIC** cepat dari anggota asli), **Checklist Pembagian Tugas Anggota (`Sub-tugas` + PIC)** yang tersinkron Realtime dan otomatis menghitung progres `0–100%` (atau slider manual jika belum ada checklist), serta **konfirmasi 2 langkah Hapus Kelompok**.
- **Notifikasi *Full-Screen* & Notifikasi HP (Web Push):**
  - Terbuka penuh dari ikon lonceng Beranda & menu Profil (lengkap dengan badge *unread* `Baru` di Profil), filter kategori **`Semua` · `Kelas` · `Deadline` · `Jadwal`**, kartu ajakan 1-klik **Aktifkan Notifikasi HP**, perhitungan *unread* akurat berbasis waktu masuk fase mendesak (`H-2` / `Terlewat`), agenda akademik yang sedang berlangsung, serta navigasi kontekstual (ketuk *Deadline* langsung menutup Notifikasi & membuka detail tugas; ketuk *Pengumuman Kelas* langsung membuka detail kelas terkait).
- **Profil, Akun Saya & Pengaturan (`v1.5.0`):**
  - Kanvas putih editorial, 1 tombol bulat **Edit Profil** di header, foto profil terkompresi `200×200px` via `<canvas>` (diunggah ke **Supabase Storage bucket `avatars`** untuk akun cloud), dan **Ringkasan Akademik 3 kolom dalam bingkai kotak putih**.
  - **Sub-halaman Akun Saya Lengkap:** Identitas & Akademik, **Ubah Alamat Email** (`supabase.auth.updateUser`), **Sandi & Keamanan** (Ubah Kata Sandi), daftar **Kelas & Kode Kelas** dengan tombol Salin, serta **Hapus Akun Saya** via `/api/account/delete` (konfirmasi 2 langkah sesuai hak penghapusan data UU PDP).
  - **Integrasi WhatsApp Reminder (*Floating*):** Input nomor WA terpadu dengan **pemilih kode negara** (default **`ID +62`** + pilihan negara populer lain, otomatis membersihkan angka `0` di depan dan menyimpan format internasional `+62...`), toggle pengingat aktif, **pilihan jadwal pengingat (`2 Hari` / `1 Hari` / `12 Jam` sebelum deadline)**, preview pesan & tautan `wa.me` otomatis mengambil tugas dengan deadline paling dekat, tombol **Kirim Uji WA** nyata via Fonnte (`/api/whatsapp/send-test`, wajib sesi login Supabase + *rate limit* memori & DB), dukungan chat 2-arah Alin AI lewat WhatsApp (awalan `alin ...`), dan **otomatis menutup modal saat klik Simpan Pengaturan WA**.
  - **Pengaturan Lengkap + 4 Halaman Penuh Terpisah (`ProfilInfoPages.tsx`):**
    - Tampilan & Bahasa: Tema (Terang/Gelap), **Efek Salju (`Otomatis`/`Selalu aktif`/`Nonaktif`)**, **Bahasa (`Indonesia`/`English`)**, **Format Waktu persisten (`24h`/`12h`)**, dan **Efek Suara Mikro (`Aktif`/`Nonaktif`, default Aktif via Web Audio API `src/lib/sound.ts`)**.
    - Data & Privasi: **Ekspor Kalender (`.ics`) RFC 5545**, Privasi & Izin Aplikasi, Hapus Cache / Reset Data (bersih hingga status notifikasi, chat Alin, & registri kelas).
    - **Halaman Pusat Bantuan (FAQ):** Pencarian, 5 filter kategori (`Semua`, `Akun`, `WhatsApp`, `Jadwal`, `Kelas & AI`), **12 pertanyaan akordeon**, & tombol *Hubungi* menuju Beri Masukan.
    - **Halaman Beri Masukan:** **Rating 1–5 bintang emas**, 4 kategori (`Saran Fitur`, `Laporan Bug`, `Tampilan UI`, `Lainnya`), ulasan `0/500`, lampiran screenshot opsional, dan kartu salin email `feedback@jadwalin.com` (tersimpan di tabel `feedback` Supabase untuk akun cloud & `localStorage`).
    - **Halaman Syarat & Kebijakan Privasi:** 6 pasal rinci mencakup **UU PDP No. 27/2022**, **UU ITE (UU No. 1/2024)**, **PP PSTE No. 71/2019**, prinsip minimisasi data, tanggung jawab pengguna, komitmen keamanan Jadwalin, hak subjek data, serta tombol **`Mengerti`** di bagian bawah.
    - **Halaman Tentang Jadwalin:** Hero versi `1.5.0`, penjelasan *Personal Academic Management System*, 3 kartu pilar (`Collect`, `Organize`, `Remind`), daftar kemampuan utama, dan kredit proyek.
    - Putar Ulang Animasi Splash & **Konfirmasi Keluar (Logout) *Floating***.

---

## 4. Strategi Integrasi & Privasi
- **LMS Kampus (Elena):** Tidak melakukan *scraping* atau meminta login akun kampus. Menggunakan tautan langsung **"Buka di Elena"** + impor & ekspor kalender **`.ics`** + sinkronisasi **Kode Kelas** + ekstraksi **Alin AI**.
- **Keamanan API Key, Proteksi Endpoint & Backend:**
  - `GEMINI_API_KEY`, `SUPABASE_SECRET_KEY`, `FONNTE_TOKEN`, dan `CRON_SECRET` hanya disimpan di server (`.env.local` & Vercel Environment Variables terenkripsi), tidak pernah terekspos ke browser atau GitHub.
  - Seluruh endpoint sensitif dilindungi autentikasi & *rate limiting*: `POST /api/alin` wajib sesi Supabase (`getUser()`), *rate limit* per akun (8/menit & 30/jam), serta validasi batas ukuran teks/gambar/konteks; `POST /api/whatsapp/send-test` wajib sesi Supabase + *rate limit* memori & DB; `POST /api/whatsapp/webhook` dilengkapi *rate limit* per nomor pengirim & opsi `FONNTE_WEBHOOK_SECRET`; `/api/cron/wa-reminder` dilindungi `CRON_SECRET` (*timing-safe*); dan `next.config.ts` menerapkan *security headers* standar (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`).
  - Database Supabase menerapkan **Row Level Security (RLS)** ketat pada seluruh tabel publik menggunakan fungsi *helper* di schema `private` agar pengguna hanya bisa mengakses data miliknya atau kelas/kelompok yang ia ikuti.

---

## 5. Status Pengerjaan & Roadmap Lanjutan (v2)
- [x] **Tahap 1:** Setup proyek Next.js PWA, Tailwind + Dark Mode, Splash Screen animasi `"j"` (3 pantulan), Intro 1–3, Masuk/Daftar lokal, dan *Floating Bottom Navigation*.
- [x] **Tahap 2:** Halaman inti P0 (**Beranda**, **Tugas** + Elena + `.ics`, **Jadwal**, **Profil & Pengaturan**) terhubung penuh ke `localStorage`, plus penyempurnaan Dark Mode Zinc netral.
- [x] **Tahap 3:** **Tab Kelas** (Dashboard Admin Kelas, Pengumuman Admin, Kode Kelas, Kelompok Tugas), **Notifikasi Full-Screen**, **Akun Saya + Upload Foto Profil**, dan **Alin AI Full-Screen Chat** (Gemini 3 API + *fallback* lokal).
- [x] **Tahap 4:** Finalisasi manifest PWA + ikon PNG + Service Worker + banner instalasi 1-klik, *push* ke GitHub, dan *deploy* publik ke Vercel (`https://jadwalin-pwa.vercel.app`).
- [x] **Tahap 4.5 (UX/UI Polish, Audit Fixes & Feature Expansion — Live v1.5.0):**
  - Penyelarasan desain **Editorial Minimalis** di 5 tab, **Interactive Sliding Pill Bottom Navigation**, banner Alin AI *golden shimmer* 3-lapis, ikon aplikasi PWA (`"J"` putih polos + bintang kuning), navigasi **Back** PWA, dukungan penuh **2 Bahasa (ID/EN)**, **Jadwal 3-Mode** (Kuliah/Ujian/Akademik), jadwal WA (`2 Hari` / `1 Hari` / `12 Jam` + *auto-close* saat simpan).
  - **Paket A & B:** Ceklis cepat tugas (*quick-check* + *Undo*), multi-ujian & agenda berlangsung di Beranda, konteks Kalender Akademik & riwayat chat persisten + tombol pintas di Alin AI, CRUD penuh Admin Kelas, upgrade Kelompok Tugas (kode kelompok, link dokumen, edit, checklist sub-tugas otomatis), **Ekspor `.ics`**, **Ubah Email** & **Hapus Akun** (UU PDP), seluruh modal menjadi **kartu *floating* melayang**, serta **4 halaman penuh terpisah** (*FAQ 12 pertanyaan*, *Beri Masukan rating bintang*, *Syarat & Privasi rinci 6 pasal*, dan *Tentang Jadwalin*).
- [x] **Tahap 5A.1 (Provisioning Cloud Backend — Supabase Free Tier, Selesai & Terverifikasi):**
  - Project Supabase **`jadwalin-pwa`** (`opsxmmgkcrafxjurbmmi`, region `ap-southeast-1`, Postgres 17) sudah dibuat dan diverifikasi E2E secara transaksional (*0 unindexed FK*, *0 critical security advisor*).
  - **4 Migrasi Terpasang:** 13 tabel inti (`profiles` termasuk `wa_reminder_hours_before` & `language`, `classes`, `class_members`, `schedules`, `tasks`, `task_user_status`, `class_announcements`, `study_groups`, `study_group_members`, `notifications`, `alin_messages`, `wa_reminder_logs`, `feedback`), trigger otomatis, 4 RPC aman (`join_class_by_code`, `join_study_group_by_code`, `get_class_members`, `get_study_group_members`), RLS penuh, Storage bucket `avatars` (batas 2MB + Storage RLS), serta 10 tabel aktif di `supabase_realtime`.
  - *Catatan Arsitektur:* **Clerk & Neon tidak diperlukan** karena sudah tercakup penuh oleh Supabase Auth & Postgres; **Resend** bersifat opsional hanya jika di masa depan pengiriman email verifikasi/reset melebihi batas SMTP bawaan Supabase.
- [x] **Tahap 5A.2 (Integrasi Next.js ↔ Supabase Auth, Database, Storage & Realtime — Selesai & Live di Produksi):**
  - Migrasi skema ke-5 (`v15_sync_extensions`): tabel baru `academic_events` (RLS + Realtime, total **14 tabel** & **11 tabel Realtime**), kolom `schedule_type`/`event_date`/`exam_type`/`class_code`/`effective_from`/`effective_until`/`exceptions`/`link` di `schedules`, `private_notes` di `tasks` & `task_user_status`, `author_name` + trigger otomatis di `class_announcements`, `workspace_url`/`subtasks`/`member_count_target` di `study_groups`, `category`/`attachment_name` di `feedback`, indeks idempotency `wa_reminder_logs`, serta `snow_mode`/`notifs_last_read_at`/`privacy_accepted` + trigger sinkronisasi email di `profiles`.
  - Paket `@supabase/supabase-js` & `@supabase/ssr` terpasang (versi terkunci), lengkap dengan `src/lib/supabase/{client,server,admin,mappers,repository,database.types}.ts`, `src/middleware.ts` (`getClaims()` + CDN cache headers), `/auth/callback` (PKCE), dan `/api/account/delete` (`getUser()` + Storage cleanup + `admin.deleteUser()` sesuai UU PDP).
  - `AppContext` Hybrid Engine (Optimistic UI + Supabase Realtime lintas perangkat + 1-klik Local Sandbox untuk Akun Demo `Zidan`), upload foto profil terkompresi ke Storage bucket `avatars`, dan sinkronisasi riwayat chat Alin ke `alin_messages`.
  - **Konfigurasi Produksi Live:** **Google OAuth (`In production`)** aktif untuk seluruh akun Google/Gmail, **Email Sign-Up** langsung masuk (*Confirm email* dimatikan), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, serta `SUPABASE_SECRET_KEY` (mengaktifkan `/api/account/delete`) terpasang di Vercel, dan produksi live di `https://jadwalin-pwa.vercel.app`.
- [x] **Tahap 5B (Bot WhatsApp Aktif via Fonnte + Vercel Schedules + Webhook Alin 2-Arah — Selesai, Live & Terverifikasi E2E):**
  - Layer WhatsApp & AI bersama: `src/lib/whatsapp/{fonnte,messages,scheduler}.ts` (normalisasi nomor `628...`, format deadline WIB `Asia/Jakarta` dwi-bahasa ID/EN, jeda anti-spam antar pesan, dan pengecekan tugas pribadi + tugas kelas aktif yang idempotent lewat `wa_reminder_logs`) serta `src/lib/alin/engine.ts` (berbagi engine Gemini + *fallback* lokal antara PWA dan WhatsApp).
  - Endpoint **`POST /api/whatsapp/send-test`** terhubung ke tombol **"Kirim Uji WA"** di `WhatsAppReminderModal` (verifikasi sesi cloud + *rate-limit* DB & memori + logging ke `wa_reminder_logs`, dengan mode simulasi aman jika `FONNTE_TOKEN` belum disetel atau di akun Demo `Zidan`).
  - Penjadwal otomatis **`/api/cron/wa-reminder`** (dilindungi `Authorization: Bearer <CRON_SECRET>` *timing-safe* + dukungan `?dryRun=1`) dikonfigurasi via **Vercel Schedules** di `vercel.json` (`*/30 * * * *`, timezone `Asia/Jakarta`) membaca preferensi `wa_reminder_hours_before` (**48 jam / 24 jam / 12 jam**).
  - Webhook 2-arah **`/api/whatsapp/webhook`** untuk chat langsung dengan Alin AI dari WhatsApp (aman untuk nomor pribadi: mengabaikan chat grup dan hanya merespons pesan berawalan `alin ` / `/alin `, menyinkronkan memori `alin_messages` pada thread pengguna, serta otomatis menyimpan tugas baru ke tabel `tasks` bila diminta).
  - **Konfigurasi Produksi & Aset WA Live:** Perangkat Fonnte sudah tersambung dengan Webhook URL `/api/whatsapp/webhook`, env vars `FONNTE_TOKEN`, `CRON_SECRET`, dan `SUPABASE_SECRET_KEY` terpasang terenkripsi di Vercel & `.env.local`, diuji E2E langsung (pesan uji WA asli masuk & chat 2-arah berawalan `alin ...` membalas otomatis), dilengkapi aset identitas visual bot `public/wa-profile-jadwalin-assistant.png` (1024×1024) dan `public/wa-cover-jadwalin-assistant.png` (1600×900).
- [x] **Tahap 5C (Pure Cloud Cleanup & API Security Hardening — Persiapan Pameran 11 Jan 2027):**
  - Menghapus seluruh mode Akun Demo lokal (`Zidan`), login simulasi WhatsApp/Google, serta katalog kelas/kelompok dummy sehingga aplikasi berjalan **100% murni Supabase Cloud** (siap digunakan penilai pameran untuk login akun asli dan langsung gabung 3 kode kelas prodi *real-time*).
  - Mengamankan `POST /api/alin` (wajib login Supabase `getUser()`, *rate limit* 8/menit & 30/jam per user, batas ukuran payload/gambar/history/konteks, `Cache-Control: private, no-store`), memperketat `POST /api/whatsapp/send-test` (wajib sesi login + sanitasi URL/teks), menambahkan *rate limit* per pengirim pada `POST /api/whatsapp/webhook`, serta memasang HTTP *security headers* global di `next.config.ts`.
- [x] **Tahap 5D (Motion System 4 Prinsip, Efek Suara Mikro, Search Page & Template Negara WA):**
  - Menerapkan sistem motion terpadu (`src/lib/motion.ts` + `<MotionConfig reducedMotion="user">`): **Easing** (transisi antar 5 tab + *sliding underline* `layoutId` di sub-tab), **Stagger** (daftar Beranda, Tugas, Notifikasi, Pencarian, Alin), **Press** (*tactile scale* di tombol ikon, CTA, kartu, dan ceklis cepat), serta **Origin** (`top-right` untuk menu `+`/header kanan atas, `bottom-left`/`bottom-right` untuk bubble chat Alin, `top` untuk panel lipat & FAQ, `bottom` untuk dialog & toast Undo).
  - Menambahkan mesin **Efek Suara Mikro Web Audio API** (`src/lib/sound.ts`, 0ms delay, offline-ready, default **Aktif**) dengan 4 suara halus (`tap`, `check`, `message`, `soft`) + sakelar **`Efek Suara`** di `Profil > Pengaturan`.
  - Memisahkan pencarian Beranda ke halaman penuh **`HomeSearchScreen`** (tanpa histori, global search Tugas/Jadwal/Ujian/Kelas/Akademik) dan memperbarui input nomor WA dengan **pemilih kode negara (`ID +62` dll.)** + dukungan `countryCode` dinamis di Fonnte.
- [x] **Tahap 6 (Native Mobile Web Push Notifications — 100% Gratis via VAPID & Service Worker):**
  - Migrasi Supabase ke-6 (`web_push_notifications`): tabel `push_subscriptions` (multi-perangkat per user + RLS ketat) dan `push_delivery_logs` (idempotency deadline/ujian + RLS), total **16 tabel** di `public`, beserta regenerasi `src/lib/supabase/database.types.ts`.
  - Paket `web-push` + kunci VAPID (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` terenkripsi, `VAPID_SUBJECT`) terpasang di `.env.local` & Vercel Environment Variables.
  - Service Worker (`public/sw.js`, `jadwalin-pwa-v7`) menangani event `push` (ikon Jadwalin + getaran lembut) dan `notificationclick` (membuka/memfokuskan aplikasi).
  - Engine `src/lib/push/{server,client,scheduler}.ts` + 3 API baru (`/api/push/subscribe`, `/api/push/send-test` dengan *rate limit* 6x/jam, `/api/push/class-notify` dengan verifikasi Admin kelas server-side untuk *broadcast* instan Pengumuman/Tugas Kelas baru) serta terintegrasi ke Vercel Schedule `/api/cron/wa-reminder` (tiap 30 menit untuk pengingat deadline tugas & ujian H-1/hari-H).
  - UI lengkap dwi-bahasa: sakelar **`Notifikasi HP (Push)`** + tombol **`Kirim Uji Notifikasi HP`** di `Profil > Pengaturan` (lengkap dengan panduan iOS *Add to Home Screen*) serta kartu aktivasi 1-klik di layar Notifikasi.
