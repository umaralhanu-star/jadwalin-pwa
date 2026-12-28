# Jadwalin — Updated Product & Technical Specification (PWA Exhibition MVP)

## 1. Tujuan & Platform
- **Nama Produk:** Jadwalin (*Personal Academic Management System*)
- **Prinsip Inti:** Collect, Organize, Remind
- **Jenis Aplikasi:** Mobile-First Progressive Web App (PWA) untuk pameran (akses via QR Code, mendukung *Add to Home Screen* di Android & iOS).
- **Tech Stack:** React / Next.js + Tailwind CSS.
- **Penyimpanan Data (MVP Pameran):** `localStorage` browser agar setiap pengunjung pameran punya ruang data mandiri tanpa perlu setup backend/database rumit.
- **Deployment:** Push ke GitHub, lalu deploy publik ke Vercel.

## 2. Identitas Visual & UI/UX
- **Referensi Desain:** Mengikuti sistem desain Figma Jadwalin (palet hijau teal utama, mint lembut, putih bersih, aksen kuning bintang, tipografi bersih, *bottom navigation bar*).
- **Dark Mode:** Wajib mendukung **Light Mode & Dark Mode** (menggunakan Tailwind `dark:` class) dengan *toggle switch* di menu `Profil > Pengaturan` yang tersimpan di `localStorage`.
- **Splash Screen Animasi (~1.5 – 2 detik):**
  1. Huruf **"j"** (dengan aksen kalender) jatuh dari atas ke tengah dengan efek pantulan halus (*bounce/spring*).
  2. Teks **"adwalin"** muncul bergeser halus di sampingnya.
  3. **Bintang kuning** di atas huruf "j" muncul (*pop & sparkle*).
  4. Tagline & 3 pill (*Collect, Organize, Remind*) muncul *fade-up*, lalu transisi otomatis ke Onboarding/Dashboard.

## 3. Fitur Utama (P0 - MVP)
- **Home / Dashboard:** Ringkasan tugas & jadwal hari ini yang otomatis sinkron secara *real-time* dengan data di `localStorage`.
- **Tugas (Assignment Management):** Filter status (*Belum mulai / Dikerjakan / Selesai*), pencarian (*Search*), ubah status tugas, dan tombol tautan langsung ke LMS kampus ("Buka di Elena").
- **Quick Add AI (Tugas Pribadi):** Tombol `+` membuka modal input cepat berbasis **Gemini API (Free Tier)**—pengguna bisa ketik/paste kalimat natural atau unggah *screenshot* tugas, lalu AI mengekstrak Judul, Mata Kuliah, dan Deadline untuk dikonfirmasi sebelum disimpan.
- **Kode Kelas / Komunitas (Evolusi Tab Grup):**
  - Mengatasi beban input manual tanpa API LMS.
  - Pengguna bisa **Buat Kelas** (menjadi Admin & menentukan kode unik, misal `BISDIG-26A`) atau **Gabung Kelas** via kode.
  - Tugas/jadwal yang diinput Admin otomatis masuk ke daftar anggota, tetapi status pengerjaan (*Belum mulai / Dikerjakan / Selesai*) tetap personal di akun masing-masing.
- **Jadwal Kuliah:** Navigasi hari Senin–Jumat lengkap dengan *empty state*.
- **Profil & Pengaturan:** Edit Profil, Toggle Dark Mode, Pengaturan WhatsApp Reminder, Tentang Jadwalin, dan Syarat & Kebijakan Privasi (mengacu UU PDP No. 27/2022, UU ITE, PP PSTE, *scrollable* dengan tombol "Mengerti").

## 4. Strategi Integrasi (Realistis & Aman Privasi)
- **LMS Kampus (Elena):** Tidak melakukan *scraping*/login akun kampus. Gunakan tautan langsung ke Elena di detail tugas + sediakan opsi impor kalender `.ics`.
- **WhatsApp Reminder & AI:** Untuk MVP pameran, sediakan form hubungkan WA + tombol uji kirim (simulasi notifikasi / link `wa.me` otomatis). Integrasi bot WA aktif disiapkan opsional lewat WhatsApp Cloud API (Test Number / kuota gratis 1.000 *service message*/bulan) + Gemini API Free Tier.

## 5. Urutan Pengerjaan (Kerjakan Bertahap, Jangan Sekaligus)
- **Tahap 1:** Setup proyek PWA, Tailwind + Dark Mode, layout *mobile-first*, Splash Screen animasi huruf "j", dan *Bottom Navigation*.
- **Tahap 2:** Fitur inti P0 (Home, Tugas, Jadwal, Profil & Pengaturan) terhubung ke `localStorage`.
- **Tahap 3:** Fitur Kode Kelas/Komunitas dan Quick Add AI (Gemini API).
- **Tahap 4:** Finalisasi manifest PWA, *push* ke GitHub, dan persiapan *deploy* Vercel.