# Homeconsult Medika — Sistem Verifikasi Kehadiran Mitra

Prototipe front-end statis dari 3 dokumen rancangan yang dikirim:
- `desain_idcard_dan_web_konfirmasi.pdf`
- `rancangan_link_web_verification.pdf`
- `rancangan_integrasi_manajemen_link_web.pdf`

## Isi paket

| File | Fungsi |
|---|---|
| `index.html` | Halaman ringkasan + **QR demo yang langsung bisa dipindai dari HP** |
| `id-card.html` | Generator ID Card CR80 (depan & belakang) dengan QR Code dinamis, siap cetak / PDF |
| `checkin.html` | Halaman yang dibuka di HP pasien setelah scan — konfirmasi kehadiran, timer sesi, checkout |
| `admin-dashboard.html` | Papan monitoring real-time untuk tim operasional (demo integrasi manajemen) |
| `assets/css/style.css` | Sistem desain terpadu ("Vital Line" — tema garis detak klinis) |
| `assets/js/data.js` | Data mitra/pasien contoh + helper URL & enkoding |
| `assets/js/checkin.js`, `idcard.js`, `dashboard.js` | Logika masing-masing halaman |

## Cara membuat QR yang benar-benar bisa dipindai

QR Code dibangkitkan **di browser** (library `qrcode.js`, dimuat dari CDN) dan otomatis
menunjuk ke `checkin.html` pada domain tempat file ini di-hosting — jadi begitu Anda
meng-upload folder ini ke hosting mana pun, QR langsung berfungsi tanpa edit kode.

1. Upload seluruh folder ini ke hosting statis, misalnya:
   - **Netlify Drop** (netlify.com/drop) — tinggal drag & drop folder ini
   - **GitHub Pages**, **Vercel**, **Cloudflare Pages**, atau cPanel/shared hosting biasa
2. Buka `id-card.html` di domain hasil deploy, isi data mitra & pasien.
3. QR di kartu otomatis berisi tautan penuh, contoh:
   `https://verify.homeconsult.co.id/checkin.html?mid=HC-88392&session=SESS-...&token=...&d=...`
4. Cetak (tombol **Cetak / Simpan sebagai PDF**) → kirim ke percetakan PVC CR80.
5. Pasien memindai QR dengan kamera bawaan HP (tanpa aplikasi tambahan) → langsung
   membuka `checkin.html` dengan data mitra & pasien yang benar.

> Karena ini prototipe statis (tanpa server database), semua data yang perlu ditampilkan
> di halaman konfirmasi (nama mitra, pasien, jadwal, alamat, koordinat) dikodekan langsung
> ke dalam parameter `d` pada tautan QR (base64). Ini membuat setiap ID Card berfungsi
> penuh di perangkat manapun tanpa perlu backend — cocok untuk demo & pilot.

## Menghubungkan ke backend sungguhan

Untuk produksi sesuai dokumen teknis, ganti bagian berikut di `assets/js/checkin.js`:

- `resolveRecord()` → panggil `GET /checkin?mid=...&session=...&token=...` ke server Anda
  (endpoint di `rancangan_link_web_verification.pdf`), bukan membaca `MOCK_DB` / parameter `d`.
- `handleConfirm()` → kirim `POST /api/v1/confirm-arrival` dengan payload GPS & timestamp
  seperti contoh JSON di dokumen, alih-alih hanya menyimpan ke `localStorage`.
- `handleCheckout()` → kirim `POST /api/v1/checkout`.
- Di `dashboard.js`, ganti `BroadcastChannel` (yang hanya bekerja lintas-tab di browser
  yang sama) dengan koneksi **WebSocket / Server-Sent Events** ke server, sesuai arsitektur
  webhook pada `rancangan_integrasi_manajemen_link_web.pdf`.
- Tambahkan validasi **token** sungguhan (hash sisi server) dan aturan **anti-replay**
  (token sekali pakai) sesuai bagian keamanan dokumen.

## Menjalankan secara lokal untuk pratinjau

Karena browser modern memblokir beberapa API (clipboard, dsb.) pada `file://`, jalankan
server statis sederhana dari dalam folder ini:

```bash
python3 -m http.server 8000
# lalu buka http://localhost:8000
```

## Desain

Tema visual "Vital Line": navy klinis (`#0F2B37`) + teal kepercayaan (`#146B65`) + aksen
mint untuk status terverifikasi dan koral hangat untuk peringatan. Tipografi memakai
Fraunces (display) dan Inter (teks), dengan IBM Plex Mono untuk ID, token, dan data teknis.
Elemen tanda tangan desain adalah garis detak (ECG-style) yang diam pelan di kondisi normal
dan mengencang saat sesi layanan sedang berlangsung — merepresentasikan "denyut" yang
menghubungkan mitra, pasien, dan manajemen secara real-time.
