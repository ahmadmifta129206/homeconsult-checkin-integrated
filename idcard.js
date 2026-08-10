/* ==========================================================================
   HOMECONSULT MEDIKA — idcard.js
   Renders the CR80 ID card preview and generates a real, scannable QR
   code that points at checkin.html on whatever origin this site is
   hosted on — no server required, works the moment it's deployed.
   ========================================================================== */

(function () {
  const form = document.getElementById("cardForm");
  const qrFrontEl = document.getElementById("qrFront");
  const qrBackEl = document.getElementById("qrBack");
  const linkPreviewEl = document.getElementById("linkPreview");

  let qrFrontInstance = null;
  let qrBackInstance = null;

  function currentValues() {
    const f = new FormData(form);
    return {
      name: f.get("name").trim(),
      role: f.get("role").trim(),
      str: f.get("str").trim(),
      mitraId: f.get("mitraId").trim(),
      patientName: f.get("patientName").trim(),
      packageLabel: f.get("packageLabel").trim(),
      address: f.get("address").trim(),
      scheduleLabel: f.get("scheduleLabel").trim(),
      lat: parseFloat(f.get("lat")) || 0,
      long: parseFloat(f.get("long")) || 0,
      session: f.get("session").trim(),
      csWhatsapp: (f.get("csWhatsapp") || "").trim()
    };
  }

  function buildRecord(v) {
    return {
      mitra: { id: v.mitraId, name: v.name, role: v.role, str: v.str },
      patient: {
        id: "PTS-" + Math.floor(1000 + Math.random() * 8999),
        name: v.patientName,
        package: v.packageLabel,
        address: v.address,
        lat: v.lat,
        long: v.long,
        scheduleLabel: v.scheduleLabel
      },
      session: v.session
    };
  }

  function buildUrl(v) {
    const record = buildRecord(v);
    const base = window.location.href.replace(/id-card\.html.*$/, "checkin.html");
    const params = new URLSearchParams({
      mid: v.mitraId,
      session: v.session,
      token: fakeToken(),
      d: encodeRecord(record)
    });
    return `${base}?${params.toString()}`;
  }

  function buildWaUrl(v) {
    const text = `Halo Homeconsult CS, saya ingin bertanya terkait layanan mitra ${v.name || "-"} (ID: ${v.mitraId || "-"}) untuk sesi ${v.session || "-"}.`;
    const digits = (v.csWhatsapp || "").replace(/\D/g, "");
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  }

  function render() {
    const v = currentValues();
    const url = buildUrl(v);
    const waUrl = buildWaUrl(v);

    document.getElementById("cardName").textContent = v.name || "Nama Mitra";
    document.getElementById("cardRole").textContent = v.role || "Peran";
    document.getElementById("cardId").textContent = "ID: " + (v.mitraId || "HC-00000");

    linkPreviewEl.textContent = url;

    qrFrontEl.innerHTML = "";
    // eslint-disable-next-line no-undef
    qrFrontInstance = new QRCode(qrFrontEl, {
      text: url,
      width: 200,
      height: 200,
      colorDark: "#0F2B37",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.M
    });

    qrBackEl.innerHTML = "";
    // eslint-disable-next-line no-undef
    qrBackInstance = new QRCode(qrBackEl, {
      text: waUrl,
      width: 120,
      height: 120,
      colorDark: "#0F2B37",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.M
    });
  }

  form.addEventListener("input", render);
  render();

  document.getElementById("btnPrint").addEventListener("click", () => window.print());

  document.getElementById("btnCopyLink").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(linkPreviewEl.textContent);
      flashCopied();
    } catch (e) {
      // Fallback selection copy
      const range = document.createRange();
      range.selectNode(linkPreviewEl);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      document.execCommand("copy");
      flashCopied();
    }
  });

  function flashCopied() {
    const btn = document.getElementById("btnCopyLink");
    const original = btn.textContent;
    btn.textContent = "Tersalin ✓";
    setTimeout(() => (btn.textContent = original), 1600);
  }
})();
