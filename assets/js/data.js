/* ==========================================================================
   HOMECONSULT MEDIKA — data.js
   Mock "backend". In production, everything in MOCK_DB and the confirm/
   checkout handlers in checkin.js is replaced by real calls to:
     GET  /checkin
     POST /api/v1/confirm-arrival
     POST /api/v1/checkout
   as specified in "rancangan_link_web_verification.pdf".
   ========================================================================== */

const MOCK_DB = {
  "HC-88392": {
    mitra: {
      id: "HC-88392",
      name: "Ns. Ahmad Fauzi, S.Kep",
      role: "Perawat / Fisioterapis",
      str: "120938402938401"
    },
    patient: {
      id: "PTS-1029",
      name: "Ny. Suminah",
      package: "Paket Fisioterapi - 60 Menit",
      address: "Jl. Mawar No. 12, Medan",
      lat: -3.595196,
      long: 98.672223,
      scheduleLabel: "Hari Ini, 14:00 WIB"
    },
    session: "SESS-20260802-991"
  }
};

/** Reads mid / session / token / d (base64 payload) from the URL. */
function readCheckinParams() {
  const p = new URLSearchParams(window.location.search);
  return {
    mid: p.get("mid"),
    session: p.get("session"),
    token: p.get("token"),
    d: p.get("d")
  };
}

/** Resolves a full visit record from either an inline `d` payload
 *  (self-contained, works cross-device with no shared database) or
 *  the built-in MOCK_DB (used by the default demo ID card). */
function resolveRecord({ mid, session, token, d }) {
  if (d) {
    try {
      const json = decodeURIComponent(escape(atob(d.replace(/-/g, "+").replace(/_/g, "/"))));
      const parsed = JSON.parse(json);
      return { ok: true, record: parsed };
    } catch (e) {
      return { ok: false, reason: "PAYLOAD_CORRUPT" };
    }
  }
  if (mid && MOCK_DB[mid]) {
    const rec = MOCK_DB[mid];
    if (session && rec.session !== session) {
      return { ok: false, reason: "SESSION_MISMATCH" };
    }
    return { ok: true, record: rec };
  }
  return { ok: false, reason: "NOT_FOUND" };
}

/** Encodes a record into a URL-safe base64 `d` param. */
function encodeRecord(record) {
  const json = JSON.stringify(record);
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Builds a fake short security token, purely cosmetic for the demo. */
function fakeToken() {
  return Math.random().toString(16).slice(2, 12);
}

function nowWIBString(date = new Date()) {
  return date.toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit"
  }) + " WIB";
}

function pad(n) { return String(n).padStart(2, "0"); }

function formatElapsed(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}
