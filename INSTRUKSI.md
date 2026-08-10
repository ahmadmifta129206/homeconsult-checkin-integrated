# Menghubungkan Website Check-in ke Google Sheets & Email

## Kenapa tidak bisa "otomatis"?
Website ini adalah **prototipe statis** (HTML/CSS/JS di browser saja, tanpa server).
Google Sheets dan Gmail tidak bisa diakses langsung dari browser pasien karena alasan
keamanan (butuh otorisasi/API key yang tidak boleh ditaruh di kode publik).

Solusinya: pakai **Google Apps Script** sebagai "jembatan" gratis dari Google sendiri.
Ini yang sudah saya siapkan di paket ini (`GoogleAppsScript_Code.gs` + `checkin.js` yang
sudah dimodifikasi). Ikuti langkah di bawah — sekitar 10 menit, tanpa perlu server sendiri.

---

## Langkah 1 — Buat Google Spreadsheet
1. Buka [sheets.google.com](https://sheets.google.com) → **Blank spreadsheet**.
2. Beri nama, misalnya **"Homeconsult - Log Check-in"**.

## Langkah 2 — Buka Apps Script dari dalam Spreadsheet itu
1. Di spreadsheet, klik menu **Extensions / Ekstensi → Apps Script**.
2. Akan terbuka editor kode baru (project ini otomatis "terikat"/bound ke spreadsheet
   yang tadi Anda buka).

## Langkah 3 — Tempel kode backend
1. Hapus semua isi default `Code.gs` di editor.
2. Buka file **`GoogleAppsScript_Code.gs`** dari paket ini, salin seluruh isinya,
   tempel ke `Code.gs` di Apps Script.
3. Ganti baris:
   ```js
   const ADMIN_EMAIL = "admin@homeconsult.co.id";
   ```
   dengan email tim operasional Anda yang sebenarnya.
4. Simpan (ikon disket / Ctrl+S).

## Langkah 4 — Deploy sebagai Web App
1. Klik tombol biru **Deploy → New deployment**.
2. Klik ikon gear di samping "Select type" → pilih **Web app**.
3. Isi:
   - **Execute as**: `Me (akun Google Anda)`
   - **Who has access**: `Anyone` (harus ini, supaya HP pasien yang tidak login bisa mengirim data)
4. Klik **Deploy**.
5. Google akan minta izin akses (karena script ini menulis ke Sheet & mengirim email)
   → klik **Authorize access**, pilih akun Anda, klik **Advanced → Go to (nama project) (unsafe)**
   → **Allow**. (Ini normal untuk script buatan sendiri, bukan malware.)
6. Setelah deploy selesai, Anda akan mendapat **Web app URL**, formatnya seperti:
   ```
   https://script.google.com/macros/s/AKfycbx.../exec
   ```
   **Salin URL ini.**

## Langkah 5 — Pasang URL ke website
1. Buka file `assets/js/checkin.js` (yang sudah ada di paket ini).
2. Cari baris ini di bagian paling atas:
   ```js
   const WEBAPP_URL = "https://script.google.com/macros/s/GANTI_DENGAN_DEPLOYMENT_ID/exec";
   ```
3. Ganti dengan URL yang Anda salin di Langkah 4.
4. Simpan file.

## Langkah 6 — Upload ulang ke hosting
Upload ulang seluruh folder (yang sudah berisi `checkin.js` terbaru) ke hosting Anda
seperti biasa (Netlify Drop, GitHub Pages, cPanel, dst — sesuai `README.md`).

## Langkah 7 — Tes
1. Buka `id-card.html` di domain hosting Anda, buat ID card demo, scan QR-nya dengan HP.
2. Di halaman check-in, klik **"Konfirmasi Kehadiran Mitra"**.
3. Cek:
   - Baris baru muncul di tab **"CheckinLog"** pada Spreadsheet Anda ✅
   - Email masuk ke `ADMIN_EMAIL` yang Anda set ✅
4. Ulangi tes untuk tombol **"Selesaikan & Tutup Sesi"** dan **"Laporkan Kendala"**.

---

## Yang perlu diketahui (batasan)
- **Kuota gratis**: akun Google pribadi bisa kirim ±100 email/hari lewat `MailApp`;
  Google Workspace (akun kantor) bisa lebih banyak. Untuk skala besar, pertimbangkan
  layanan email transaksional (SendGrid, dsb.) yang dipanggil dari script yang sama.
- **Keamanan token**: skema saat ini masih memakai token "kosmetik" seperti disebut di
  `README.md` asli. Untuk produksi, tambahkan validasi token asli di dalam
  `doPost()` (misalnya cocokkan dengan daftar token valid yang juga disimpan di sheet
  lain) sebelum menulis data / kirim email — supaya orang tidak bisa kirim data palsu
  langsung ke URL Apps Script Anda.
- **Real-time dashboard** (`admin-dashboard.html`): langkah di atas baru menyambungkan
  *pencatatan* ke Sheets/Email. Untuk membuat dashboard admin ikut ter-update otomatis
  tanpa refresh, langkah lanjutannya adalah mengganti `BroadcastChannel` di
  `assets/js/dashboard.js` dengan polling berkala ke Apps Script (`doGet` yang
  membaca beberapa baris terakhir dari Sheet), atau pindah ke Firebase/Supabase
  jika butuh benar-benar real-time.
- **Kirim email ke pasien juga?** Saat ini pasien tidak punya alamat email di data
  (`data.js` hanya punya nama & no HP tersirat). Tambahkan field `email` di record
  pasien, lalu di `sendNotificationEmail_()` tambahkan `MailApp.sendEmail(data.patientEmail, ...)`.
