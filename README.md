# Jadwalin — Personal Academic Management System (PWA MVP)

**Collect, Organize, Remind.**  
Mobile-First Progressive Web App (PWA) untuk membantu mahasiswa mengelola jadwal kuliah, deadline tugas, sinkronisasi Kode Kelas, pengingat WhatsApp H-2, serta asisten akademik **Alin AI**.

## Fitur Utama
- **PWA Installable (Android & iOS):** Mendukung *Add to Home Screen*, `manifest.webmanifest`, ikon PNG 192px/512px/180px, dan Service Worker (`public/sw.js`).
- **Light & Dark Mode:** Tema terang khas Figma Jadwalin dan tema gelap netral Zinc (`#09090B` / `#18181B`) yang tersimpan di `localStorage`.
- **Splash Animasi & Onboarding:** Animasi huruf `"j"` jatuh memantul 3 kali + Intro 3 slide (`Collect`, `Organize`, `Remind`) + Masuk/Daftar lokal dengan deteksi email & simulasi interaktif Google/WhatsApp.
- **Beranda, Tugas, & Jadwal:** Real-time `localStorage`, filter status, tautan langsung **Buka di Elena**, impor kalender **`.ics`**, dan navigasi Senin–Jumat.
- **Kelas & Dashboard Admin:** Buat Kelas (Admin + kode unik), Gabung Kode Kelas (tersedia kode demo `BISDIG-26A`, `UIUX-26B`, `STAT-26C`), Pengumuman Admin Kelas, serta Kelompok Tugas.
- **Alin AI (Full-Screen Chat):** Terhubung ke Gemini API (`/api/alin`) untuk obrolan bebas, tanya jadwal/tugas, dan ekstraksi teks/screenshot/KRS + *fallback* lokal otomatis.
- **Profil, Akun Saya, Notifikasi Full-Screen, & Privasi:** Upload foto profil, ubah kata sandi, WhatsApp Reminder (`wa.me` + simulasi), dan Syarat & Kebijakan Privasi (UU PDP No. 27/2022, UU ITE, PP PSTE).

## Menjalankan Secara Lokal
```bash
npm install
cp .env.example .env.local
# Isi GEMINI_API_KEY di .env.local (opsional; tanpa key, Alin memakai mode cadangan lokal)
npm run dev
```

## Deploy ke GitHub & Vercel
1. Push repository ini ke GitHub.
2. Buka [Vercel](https://vercel.com) → **Add New Project** → pilih repository **Jadwalin**.
3. Di bagian **Environment Variables**, tambahkan:
   - `GEMINI_API_KEY` = API key Gemini milikmu.
4. Klik **Deploy** — link publik siap dijadikan **QR Code** pameran!
