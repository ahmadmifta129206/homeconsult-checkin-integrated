/* ==========================================================================
   HOMECONSULT MEDIKA — dashboard.js
   Demo "Control Room" board. Listens on the same BroadcastChannel used by
   checkin.js so that confirming / checking out a visit in another tab
   (same browser) reflects here instantly — a lightweight stand-in for the
   real-time webhook architecture in
   "rancangan_integrasi_manajemen_link_web.pdf".
   ========================================================================== */

(function () {
  const seed = [
    { session: "SESS-20260802-991", mitra: MOCK_DB["HC-88392"].mitra, patient: MOCK_DB["HC-88392"].patient, state: { status: "PENDING" } },
    { session: "SESS-20260802-882", mitra: { id: "HC-77210", name: "Ns. Rina Wulandari" }, patient: { name: "Tn. Hasan Basri" }, state: { status: "IN_SERVICE", confirmedAt: Date.now() - 24 * 60000 } },
    { session: "SESS-20260802-774", mitra: { id: "HC-65103", name: "Fisio. Budi Santoso" }, patient: { name: "Ny. Aminah" }, state: { status: "DONE", confirmedAt: Date.now() - 130 * 60000, checkedOutAt: Date.now() - 65 * 60000 } },
    { session: "SESS-20260802-660", mitra: { id: "HC-91177", name: "Ns. Dewi Kartika" }, patient: { name: "Tn. Wahyudi" }, state: { status: "PENDING" } }
  ];

  const rows = new Map();
  seed.forEach((r) => rows.set(r.session, r));

  const boardBody = document.getElementById("boardBody");
  const logList = document.getElementById("logList");
  const eventLog = [];

  function statusMeta(status) {
    switch (status) {
      case "PENDING": return { label: "On The Way", cls: "otw" };
      case "IN_SERVICE": return { label: "In-Service", cls: "live" };
      case "DONE": return { label: "Selesai", cls: "done" };
      default: return { label: status, cls: "otw" };
    }
  }

  function renderBoard(flashSession) {
    boardBody.innerHTML = "";
    Array.from(rows.values())
      .sort((a, b) => (a.state.status === "IN_SERVICE" ? -1 : 1))
      .forEach((r) => {
        const meta = statusMeta(r.state.status);
        const row = document.createElement("div");
        row.className = "board-row" + (r.session === flashSession ? " flash" : "");
        const duration = r.state.confirmedAt
          ? formatElapsed((r.state.checkedOutAt || Date.now()) - r.state.confirmedAt)
          : "—";
        row.innerHTML = `
          <div class="who">
            <div class="avatar">${(r.mitra.name || "?").split(" ").map(s=>s[0]).slice(0,2).join("")}</div>
            <div>
              <div class="nm">${r.mitra.name}</div>
              <div class="role">${r.mitra.id || ""}</div>
            </div>
          </div>
          <div>${r.patient.name}</div>
          <div><span class="badge ${meta.cls}">&#9679; ${meta.label}</span></div>
          <div class="mono-cell">${duration}</div>
          <div class="mono-cell">${r.session}</div>
        `;
        boardBody.appendChild(row);
      });

    updateKpis();
  }

  function updateKpis() {
    const list = Array.from(rows.values());
    document.getElementById("kpiActive").textContent = list.filter(r => r.state.status === "IN_SERVICE").length;
    document.getElementById("kpiPending").textContent = list.filter(r => r.state.status === "PENDING").length;
    document.getElementById("kpiDone").textContent = list.filter(r => r.state.status === "DONE").length;
    document.getElementById("kpiTotal").textContent = list.length;
  }

  function pushLog(text) {
    eventLog.unshift({ t: nowWIBString(), text });
    logList.innerHTML = eventLog
      .slice(0, 8)
      .map((e) => `<div class="log-item"><span class="t">${e.t}</span><span>${e.text}</span></div>`)
      .join("");
  }

  renderBoard();
  pushLog("Dashboard dimuat. Menunggu event kehadiran mitra secara real-time...");

  try {
    const bc = new BroadcastChannel("homeconsult_live");
    bc.onmessage = (ev) => {
      const { session, mitra, patient, state } = ev.data;
      rows.set(session, { session, mitra, patient, state });
      renderBoard(session);
      if (state.status === "IN_SERVICE") {
        pushLog(`${mitra.name} dikonfirmasi tiba di rumah ${patient.name}. Status diubah ke IN-SERVICE, timer dimulai.`);
      } else if (state.status === "DONE") {
        pushLog(`Sesi ${session} ditutup. Kredit jam kerja dicatat ke modul payroll.`);
      }
    };
  } catch (e) {
    pushLog("BroadcastChannel tidak didukung di browser ini — pembaruan live dinonaktifkan pada demo.");
  }

  setInterval(() => renderBoard(), 1000);
})();
