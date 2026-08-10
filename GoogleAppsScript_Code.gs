/**
 * HOMECONSULT MEDIKA — Backend penghubung ke Google Sheets + Email
 * ------------------------------------------------------------------
 * File ini BUKAN untuk dijalankan di komputer/hosting biasa.
 * Cara pakai ada di INSTRUKSI.md (langkah demi langkah).
 *
 * Ringkasnya: tempel file ini ke dalam sebuah Google Apps Script Project
 * yang terikat (bound) ke Google Spreadsheet, lalu deploy sebagai Web App.
 * URL hasil deploy itu yang dipasang di assets/js/checkin.js (WEBAPP_URL).
 */

// ==== KONFIGURASI — silakan sesuaikan ====
const SHEET_NAME = "CheckinLog";           // nama sheet/tab tujuan
const ADMIN_EMAIL = "admin@homeconsult.co.id"; // ganti dengan email tim operasional Anda
const SEND_EMAIL_ON = ["CONFIRM", "CHECKOUT", "REPORT"]; // event yang memicu email

/**
 * Menerima POST dari checkin.js (fetch) dan menuliskannya ke Google Sheet,
 * lalu mengirim email notifikasi ke ADMIN_EMAIL.
 */
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const sheet = getOrCreateSheet_();

    sheet.appendRow([
      new Date(),                      // A: waktu server menerima
      data.event || "",                // B: CONFIRM / CHECKOUT / REPORT
      data.session || "",              // C: ID sesi
      data.mitraId || "",              // D
      data.mitraName || "",            // E
      data.patientId || "",            // F
      data.patientName || "",          // G
      data.package || "",              // H
      data.address || "",              // I
      data.gpsLat || "",               // J
      data.gpsLong || "",              // K
      data.timestampClient || "",      // L: waktu di HP pasien
      data.note || ""                  // M: isi laporan kendala (jika ada)
    ]);

    if (SEND_EMAIL_ON.indexOf(data.event) !== -1) {
      sendNotificationEmail_(data);
    }

    return jsonResponse_({ ok: true });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

/** Endpoint test: buka URL deploy di browser untuk memastikan sudah aktif. */
function doGet(e) {
  return jsonResponse_({ ok: true, message: "Homeconsult check-in backend aktif." });
}

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow([
      "Waktu Server", "Event", "Session", "Mitra ID", "Nama Mitra",
      "Pasien ID", "Nama Pasien", "Paket", "Alamat",
      "GPS Lat", "GPS Long", "Waktu Klien", "Catatan"
    ]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function sendNotificationEmail_(data) {
  const subjectMap = {
    CONFIRM: `✅ Mitra Tiba — ${data.mitraName || "-"} @ ${data.patientName || "-"}`,
    CHECKOUT: `🏁 Sesi Selesai — ${data.mitraName || "-"} @ ${data.patientName || "-"}`,
    REPORT: `⚠️ Laporan Kendala — ${data.mitraName || "-"} @ ${data.patientName || "-"}`
  };
  const subject = subjectMap[data.event] || `Update Check-in — ${data.event}`;

  const body =
    `Event: ${data.event}\n` +
    `Waktu server: ${new Date()}\n` +
    `Session: ${data.session || "-"}\n\n` +
    `Mitra: ${data.mitraName || "-"} (${data.mitraId || "-"})\n` +
    `Pasien: ${data.patientName || "-"} (${data.patientId || "-"})\n` +
    `Paket: ${data.package || "-"}\n` +
    `Alamat: ${data.address || "-"}\n` +
    `GPS: ${data.gpsLat || "-"}, ${data.gpsLong || "-"}\n` +
    (data.note ? `\nCatatan: ${data.note}\n` : "") +
    `\n— Dikirim otomatis oleh sistem Check-in Homeconsult Medika`;

  MailApp.sendEmail(ADMIN_EMAIL, subject, body);
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
