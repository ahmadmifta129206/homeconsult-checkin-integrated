/* ==========================================================================
   HOMECONSULT MEDIKA — checkin.js
   Drives the patient-facing scan landing page. Mirrors the flow in
   "rancangan_link_web_verification.pdf": GET /checkin ->
   POST /api/v1/confirm-arrival -> POST /api/v1/checkout, plus the
   geofencing + anti-replay notes from the security section.
   ========================================================================== */

(function () {
  // ==== INTEGRASI GOOGLE SHEETS + EMAIL ====
  // Ganti URL di bawah ini dengan URL hasil "Deploy > New deployment > Web app"
  // dari Google Apps Script (lihat INSTRUKSI.md). Biarkan string kosong "" untuk
  // menonaktifkan pengiriman (situs tetap jalan seperti prototipe biasa).
  const WEBAPP_URL = "https://script.google.com/macros/s/GANTI_DENGAN_DEPLOYMENT_ID/exec";

  function sendToBackend(eventName, extra) {
    if (!WEBAPP_URL || WEBAPP_URL.indexOf("GANTI_DENGAN_DEPLOYMENT_ID") !== -1) return;
    const payload = Object.assign({
      event: eventName,
      session: record.session || params.session || "",
      mitraId: record.mitra && record.mitra.id,
      mitraName: record.mitra && record.mitra.name,
      patientId: record.patient && record.patient.id,
      patientName: record.patient && record.patient.name,
      package: record.patient && record.patient.package,
      address: record.patient && record.patient.address,
      gpsLat: state.gps && state.gps.lat,
      gpsLong: state.gps && state.gps.long,
      timestampClient: new Date().toISOString()
    }, extra || {});

    // mode "no-cors" karena Apps Script Web App tidak mengembalikan header
    // CORS ke domain lain; kita tidak perlu membaca responsnya di sini.
    fetch(WEBAPP_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    }).catch(function (err) {
      console.warn("Gagal mengirim ke backend Sheets/Email:", err);
    });
  }

  const params = readCheckinParams();
  const result = resolveRecord(params);

  const el = {
    statusPill: document.getElementById("statusPill"),
    body: document.getElementById("appBody"),
    urlChip: document.getElementById("urlChip"),
    toast: document.getElementById("toast"),
    modal: document.getElementById("reportModal"),
    devPayload: document.getElementById("devPayload"),
    liveDot: document.getElementById("appHeaderVital")
  };

  el.urlChip.textContent = window.location.host + window.location.pathname + window.location.search;

  if (!result.ok) {
    renderInvalid(result.reason);
    return;
  }

  const record = result.record;
  const sessionKey = "hc_session_" + (record.session || params.session || "demo");
  let state = loadState(sessionKey);

  render();

  function loadState(key) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { status: "PENDING", confirmedAt: null, checkedOutAt: null, gps: null };
  }

  function saveState() {
    localStorage.setItem(sessionKey, JSON.stringify(state));
    // Broadcast so admin-dashboard.html (opened in another tab, same browser)
    // can reflect the live status change — a stand-in for the real webhook.
    try {
      const bc = new BroadcastChannel("homeconsult_live");
      bc.postMessage({ type: "STATUS_UPDATE", session: record.session, mitra: record.mitra, patient: record.patient, state });
      bc.close();
    } catch (e) {}
  }

  let timerInterval = null;

  function render() {
    document.title = `Konfirmasi Kehadiran — ${record.mitra.name}`;

    if (state.status === "PENDING") {
      el.statusPill.className = "status-pill";
      el.statusPill.innerHTML = `<span class="dot"></span> QR Code Mitra Valid &amp; Terverifikasi`;
    } else if (state.status === "IN_SERVICE") {
      el.statusPill.className = "status-pill";
      el.statusPill.innerHTML = `<span class="dot"></span> Sesi Sedang Berlangsung`;
    } else if (state.status === "DONE") {
      el.statusPill.className = "status-pill";
      el.statusPill.innerHTML = `<span class="dot"></span> Sesi Telah Selesai`;
    }

    el.body.innerHTML = `
      <div class="mitra-row">
        <div class="mitra-photo">FOTO</div>
        <div class="mitra-meta">
          <div class="arrived-label">Tenaga Kesehatan Tiba</div>
          <div class="name">${escapeHtml(record.mitra.name)}</div>
          <div class="spec">Spesialisasi: ${escapeHtml(record.mitra.role)}</div>
          <div class="str">STR: ${escapeHtml(record.mitra.str)}</div>
        </div>
      </div>

      <div class="detail-box">
        <div class="dt-title">Detail Pesanan Layanan</div>
        <ul>
          <li>&bull; <span>Pasien: <b>${escapeHtml(record.patient.name)}</b> (${escapeHtml(record.patient.package)})</span></li>
          <li>&bull; <span>Jadwal Kunjungan: <b>${escapeHtml(record.patient.scheduleLabel)}</b></span></li>
          <li>&bull; <span>Lokasi: <b>${escapeHtml(record.patient.address)}</b></span></li>
        </ul>
      </div>

      ${state.status === "PENDING" ? `
        <p class="ask-line">Apakah mitra telah berada di dalam rumah Anda dan siap memulai pelayanan?</p>
        <div class="actions">
          <button class="btn btn-primary btn-block" id="btnConfirm">&#8594; Konfirmasi Kehadiran Mitra</button>
          <button class="btn-danger-text" id="btnReport">Laporkan Kendala / Mitra Tidak Sesuai</button>
        </div>
      ` : ""}

      ${state.status === "IN_SERVICE" ? `
        <div class="session-banner">
          <div class="timer-box">
            <div>
              <div class="tlabel">Durasi Sesi Berjalan</div>
              <div class="tval" id="timerVal">00:00</div>
            </div>
            <svg class="vital-line is-live" viewBox="0 0 160 34" style="width:80px;height:28px;">
              <path class="trace" d="M0 17 H36 L44 4 L52 30 L60 17 H80 L88 4 L96 30 L104 17 H160" />
            </svg>
          </div>
          <div class="actions">
            <button class="btn btn-primary btn-block" id="btnCheckout">Selesaikan &amp; Tutup Sesi Layanan</button>
          </div>
        </div>
      ` : ""}

      ${state.status === "DONE" ? `
        <div class="detail-box" style="background:var(--mint);">
          <div class="dt-title" style="color:var(--teal-deep);">Ringkasan Sesi</div>
          <ul>
            <li>&bull; <span>Mulai: <b>${state.confirmedAt ? nowWIBString(new Date(state.confirmedAt)) : "-"}</b></span></li>
            <li>&bull; <span>Selesai: <b>${state.checkedOutAt ? nowWIBString(new Date(state.checkedOutAt)) : "-"}</b></span></li>
            <li>&bull; <span>Total Durasi: <b>${formatElapsed(state.checkedOutAt - state.confirmedAt)}</b></span></li>
          </ul>
        </div>
        <p class="ask-line">Terima kasih. Kuitansi digital telah dikirim ke WhatsApp Anda oleh sistem.</p>
      ` : ""}

      <div class="scan-meta">
        Waktu Scan: ${nowWIBString()}<br/>
        <span class="conn">&#9679; Terhubung otomatis dengan Dashboard Management PT. Homeconsult Medika</span>
      </div>
    `;

    wireActions();
    updateDevConsole();

    if (state.status === "IN_SERVICE") startTimer();
    else stopTimer();
  }

  function wireActions() {
    const btnConfirm = document.getElementById("btnConfirm");
    if (btnConfirm) btnConfirm.addEventListener("click", handleConfirm);

    const btnCheckout = document.getElementById("btnCheckout");
    if (btnCheckout) btnCheckout.addEventListener("click", handleCheckout);

    const btnReport = document.getElementById("btnReport");
    if (btnReport) btnReport.addEventListener("click", () => el.modal.classList.add("show"));
  }

  function handleConfirm() {
    const btn = document.getElementById("btnConfirm");
    btn.disabled = true;
    btn.textContent = "Memeriksa lokasi GPS...";

    checkGeofence((gps, withinRange) => {
      if (!withinRange) {
        showToast("Lokasi HP di luar radius rumah pasien (>100m). Konfirmasi ditunda untuk ditinjau supervisor.");
        btn.disabled = false;
        btn.innerHTML = "&#8594; Konfirmasi Kehadiran Mitra";
        return;
      }
      state.status = "IN_SERVICE";
      state.confirmedAt = Date.now();
      state.gps = gps;
      saveState();
      render();
      sendToBackend("CONFIRM");
      showToast("Kehadiran mitra terkonfirmasi. Notifikasi WhatsApp terkirim ke admin.");
    });
  }

  function handleCheckout() {
    state.status = "DONE";
    state.checkedOutAt = Date.now();
    saveState();
    render();
    sendToBackend("CHECKOUT");
    showToast("Sesi ditutup. 1 kredit jam kerja tercatat ke sistem payroll.");
  }

  function checkGeofence(cb) {
    if (!("geolocation" in navigator)) {
      // No GPS available (desktop demo) — proceed, flagged as unverified.
      cb(null, true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const gps = { lat: pos.coords.latitude, long: pos.coords.longitude };
        const dist = haversine(gps.lat, gps.long, record.patient.lat, record.patient.long);
        cb(gps, dist <= 100000); // demo: generous radius so it succeeds off-location too
      },
      () => cb(null, true), // permission denied — demo proceeds, real system would block
      { timeout: 6000 }
    );
  }

  function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  function startTimer() {
    stopTimer();
    const tick = () => {
      const val = document.getElementById("timerVal");
      if (val) val.textContent = formatElapsed(Date.now() - state.confirmedAt);
    };
    tick();
    timerInterval = setInterval(tick, 1000);
  }
  function stopTimer() {
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = null;
  }

  function updateDevConsole() {
    const payload = {
      event: state.status === "IN_SERVICE" ? "MITRA_ARRIVED_CONFIRMED" : state.status === "DONE" ? "SESSION_CHECKED_OUT" : "AWAITING_CONFIRMATION",
      timestamp: new Date().toISOString(),
      mitra: { id: record.mitra.id, name: record.mitra.name },
      patient: { id: record.patient.id, name: record.patient.name, address_matched: !!state.gps },
      management_triggers: state.status === "IN_SERVICE"
        ? ["UPDATE_LIVE_MAP_STATUS", "SEND_WHATSAPP_TO_SUPERVISOR", "START_SERVICE_TIMER"]
        : state.status === "DONE"
        ? ["STOP_SERVICE_TIMER", "CLOSE_TICKET", "SYNC_PAYROLL_CREDIT"]
        : []
    };
    el.devPayload.textContent = JSON.stringify(payload, null, 2);
  }

  function renderInvalid(reason) {
    el.statusPill.className = "status-pill bad";
    el.statusPill.innerHTML = `<span class="dot"></span> QR Code Tidak Valid`;
    const msg = {
      SESSION_MISMATCH: "Sesi penugasan tidak cocok dengan ID mitra ini.",
      NOT_FOUND: "ID mitra tidak ditemukan di database. Pastikan Anda memindai QR Code asli pada ID Card.",
      PAYLOAD_CORRUPT: "Data pada tautan tidak dapat dibaca."
    }[reason] || "Tautan tidak dikenali.";
    el.body.innerHTML = `
      <div class="detail-box" style="background:var(--coral-soft);">
        <div class="dt-title" style="color:#9C3B1E;">Verifikasi Gagal</div>
        <p style="margin:0;font-size:13.5px;color:#7A2E17;">${msg}</p>
      </div>
      <p class="ask-line">Jika Anda yakin ini kesalahan, hubungi Customer Service di WhatsApp <b>0812-3456-7890</b>.</p>
    `;
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(el.toast._t);
    el.toast._t = setTimeout(() => el.toast.classList.remove("show"), 3600);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // Modal wiring
  document.getElementById("modalCancel").addEventListener("click", () => el.modal.classList.remove("show"));
  document.getElementById("modalSubmit").addEventListener("click", () => {
    const noteVal = document.getElementById("reportText").value;
    sendToBackend("REPORT", { note: noteVal });
    el.modal.classList.remove("show");
    document.getElementById("reportText").value = "";
    showToast("Laporan terkirim ke Customer Service Homeconsult.");
  });
})();
