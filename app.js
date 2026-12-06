/* =========================================================
   Date-Lostopf – Logik
   (Die Ideen selbst stehen in ideen.js)
   ========================================================= */
"use strict";

/* ---------------------------------------------------------
   0. Kleine Helfer
   --------------------------------------------------------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.textContent = text;
  return e;
}
const zufall = (a, b) => a + Math.random() * (b - a);
const waehle = (liste) => liste[Math.floor(Math.random() * liste.length)];
function mischen(liste) {
  const a = liste.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function slug(t) {
  return String(t).toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function heuteText() {
  const d = new Date();
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
function datumSchoen(iso) {
  const d = new Date(String(iso).slice(0, 10) + "T12:00:00");
  if (isNaN(d)) return "";
  return d.toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
}
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));

let toastTimer = null;
function toast(text, ms = 2800) {
  const t = $("#toast");
  t.textContent = text;
  t.classList.add("sichtbar");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("sichtbar"), ms);
}

/* Vibration: Android kann vibrate(), iPhone (ab iOS 18) nur einen kurzen "Tick" */
const Haptik = (() => {
  let label = null;
  function iosTick() {
    try {
      if (!label) {
        label = document.createElement("label");
        label.setAttribute("aria-hidden", "true");
        label.style.cssText = "position:fixed;left:-200px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;";
        const i = document.createElement("input");
        i.type = "checkbox";
        i.setAttribute("switch", "");
        i.tabIndex = -1;
        label.append(i);
        document.body.append(label);
      }
      label.click();
    } catch (e) { /* egal */ }
  }
  return function (muster) {
    if (navigator.vibrate) {
      try { navigator.vibrate(muster); } catch (e) { /* egal */ }
    } else {
      iosTick();
    }
  };
})();

/* ---------------------------------------------------------
   1. Ideen-Datei prüfen und aufbereiten
   --------------------------------------------------------- */
function fehlerseite(html) {
  const d = el("div", "fehlerseite");
  d.innerHTML = html;
  document.body.append(d);
}

if (typeof IDEEN === "undefined" || !Array.isArray(IDEEN)) {
  fehlerseite(`<h2>Hoppla – in der Datei <code>ideen.js</code> ist ein Tippfehler 🙈</h2>
    <p>Die Seite konnte die Ideen nicht lesen. Meistens fehlt ein <b>Komma</b> am Ende einer Zeile,
    ein <b>Anführungszeichen</b> oder eine <b>Klammer</b>.</p>
    <p>Tipp: Vergleicht die zuletzt geänderte Idee genau mit einer anderen, die funktioniert.</p>`);
  throw new Error("IDEEN fehlt");
}

const NAMEN_ = (typeof NAMEN !== "undefined" && NAMEN) || { er: "ihm", sie: "ihr" };
const CHANCEN_ = Object.assign({ gold: 0.1, mystery: 0.06, joker: 0.04 }, typeof CHANCEN !== "undefined" ? CHANCEN : {});
const GOLD_BONI_ = (typeof GOLD_BONI !== "undefined" && Array.isArray(GOLD_BONI) && GOLD_BONI.length) ? GOLD_BONI
  : [{ art: "text", titel: "Goldenes Ticket", text: "Heute ist alles ein bisschen besonders!" }];

function ideeAufbereiten(roh, premium) {
  const titel = String(roh.titel || "").trim();
  return {
    id: (premium ? "premium-" : "") + slug(roh.id || titel),
    titel,
    beschreibung: String(roh.beschreibung || "").trim(),
    kosten: String(roh.kosten || "").trim(),
    dauer: String(roh.dauer || "").trim(),
    ort: String(roh.ort || "egal").trim().toLowerCase(),
    spontan: roh.spontan === true,
    von: String(roh.von || "").trim().toLowerCase(),
    premium: !!premium,
  };
}
const DATEI_IDEEN = IDEEN.filter((i) => i && i.titel).map((i) => ideeAufbereiten(i, false));
const DATEI_PREMIUM = (typeof PREMIUM_DATES !== "undefined" && Array.isArray(PREMIUM_DATES) ? PREMIUM_DATES : [])
  .filter((i) => i && i.titel).map((i) => ideeAufbereiten(i, true));
/* In der App eingeworfene Lose (kommen aus dem Speicher) */
function appIdeeAufbereiten(roh) {
  const i = ideeAufbereiten(roh, !!roh.premium);
  i.id = String(roh.id);
  i.app = true;
  return i;
}
{
  const gesehen = new Set();
  for (const i of DATEI_IDEEN) {
    if (gesehen.has(i.id)) console.warn("Doppelter Titel in ideen.js:", i.titel);
    gesehen.add(i.id);
  }
}

/* Testmodus: ?test=gold | mystery | joker | normal | doppel | premium */
const PARAMS = new URLSearchParams(location.search);
const TEST = PARAMS.get("test");

/* ---------------------------------------------------------
   2. Klang (alles selbst erzeugt, keine Audiodateien)
   --------------------------------------------------------- */
const Klang = (() => {
  let ctx = null, master = null, rausch = null;
  let riserOsc = null, riserGain = null, riserFilter = null;
  let stumm = localStorage.getItem("lostopf-stumm") === "1";
  const LAUT = 0.85;
  let naechster = 0;
  let letztesKratzen = 0;

  function start() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.ratio.value = 5;
        comp.connect(ctx.destination);
        master = ctx.createGain();
        master.gain.value = stumm ? 0 : LAUT;
        master.connect(comp);
        const len = ctx.sampleRate * 2;
        rausch = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = rausch.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== "running") ctx.resume().catch(() => {});
    } catch (e) { /* kein Ton möglich */ }
  }
  const bereit = () => ctx && !stumm && ctx.state === "running";

  function huelle(g, t, spitze, attack, dauer) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, spitze), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  }
  function noise(t, dauer, { freq = 1000, freqEnd, q = 1, typ = "bandpass", gain = 0.3, attack = 0.003 } = {}) {
    const s = ctx.createBufferSource();
    s.buffer = rausch; s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = typ; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dauer);
    const g = ctx.createGain();
    huelle(g, t, gain, attack, dauer);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 1.5);
    s.stop(t + dauer + 0.05);
  }
  function ton(t, freq, dauer, { typ = "sine", gain = 0.2, attack = 0.005, freqEnd } = {}) {
    const o = ctx.createOscillator();
    o.type = typ;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dauer);
    const g = ctx.createGain();
    huelle(g, t, gain, attack, dauer);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dauer + 0.05);
  }
  function glocke(t, f, gain = 0.15, dauer = 1.4) {
    ton(t, f, dauer, { gain, attack: 0.004 });
    ton(t, f * 2, dauer * 0.6, { gain: gain * 0.35, attack: 0.004 });
    ton(t, f * 3.01, dauer * 0.3, { gain: gain * 0.12 });
  }
  function funkeln(t, anzahl, spanne, gain = 0.035) {
    for (let i = 0; i < anzahl; i++) glocke(t + Math.random() * spanne, zufall(2000, 4200), gain, 0.45);
  }

  return {
    start,
    get stumm() { return stumm; },
    setStumm(s) {
      stumm = s;
      localStorage.setItem("lostopf-stumm", s ? "1" : "0");
      if (master) master.gain.setTargetAtTime(s ? 0 : LAUT, ctx.currentTime, 0.04);
      if (s) this.stille();
    },
    /* Trommelwirbel – wird jedes Bild mit der Stärke 0..1 aufgerufen */
    wirbel(st) {
      if (!bereit() || st <= 0.01) { naechster = 0; return; }
      const jetzt = ctx.currentTime;
      if (naechster < jetzt) naechster = jetzt + 0.01;
      const rate = 7 + 33 * st;
      while (naechster < jetzt + 0.12) {
        const g = (0.04 + 0.3 * Math.pow(st, 1.4)) * zufall(0.7, 1.3);
        noise(naechster, 0.06 + 0.04 * (1 - st), { freq: zufall(1600, 2500), q: 0.7, gain: g });
        if (Math.random() < 0.4) ton(naechster, zufall(150, 190), 0.07, { typ: "triangle", gain: g * 0.5, freqEnd: 90 });
        naechster += (1 / rate) * zufall(0.8, 1.2);
      }
    },
    /* Beim Aufladen: sanft aufsteigendes Luftrauschen + zartes Glöckchen-Funkeln */
    riser(st) {
      if (!ctx) return;
      if (!bereit() || st <= 0.01) {
        if (riserOsc) {
          riserGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
          const o = riserOsc;
          setTimeout(() => { try { o.stop(); } catch (e) { /* egal */ } }, 500);
          riserOsc = null;
        }
        return;
      }
      if (!riserOsc) {
        riserOsc = ctx.createBufferSource();
        riserOsc.buffer = rausch; riserOsc.loop = true;
        riserFilter = ctx.createBiquadFilter();
        riserFilter.type = "bandpass"; riserFilter.Q.value = 0.7;
        riserGain = ctx.createGain();
        riserGain.gain.value = 0.0001;
        riserOsc.connect(riserFilter); riserFilter.connect(riserGain); riserGain.connect(master);
        riserOsc.start(0, Math.random() * 1.5);
      }
      const t = ctx.currentTime;
      riserFilter.frequency.setTargetAtTime(350 + st * 1500, t, 0.08);
      riserGain.gain.setTargetAtTime(0.01 + st * 0.07, t, 0.08);
      // Glöckchen aus einer weichen Tonleiter, immer dichter
      if (Math.random() < st * st * 0.09) {
        const noten = [1046.5, 1174.7, 1318.5, 1568, 1760, 2093];
        glocke(t, waehle(noten), 0.018 + st * 0.02, 0.6);
      }
    },
    stille() { naechster = 0; this.riser(0); },
    woosh() {
      if (!bereit()) return;
      const t = ctx.currentTime;
      noise(t, 0.75, { freq: 300, freqEnd: 4000, q: 1.3, gain: 0.4, attack: 0.18 });
      ton(t + 0.05, 300, 0.5, { typ: "sine", gain: 0.08, freqEnd: 900 });
    },
    plopp() {
      if (!bereit()) return;
      const t = ctx.currentTime;
      ton(t, 720, 0.16, { freqEnd: 190, gain: 0.3 });
      noise(t, 0.08, { typ: "highpass", freq: 2500, gain: 0.1 });
    },
    papier() {
      if (!bereit()) return;
      const t = ctx.currentTime;
      for (let i = 0; i < 6; i++) noise(t + i * 0.09 + Math.random() * 0.04, 0.08, { typ: "highpass", freq: zufall(2500, 4500), gain: 0.06 });
    },
    jubel(gold = false) {
      if (!bereit()) return;
      const t = ctx.currentTime + 0.02;
      const noten = gold ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568] : [523.25, 659.25, 783.99, 1046.5, 1318.5];
      noten.forEach((f, i) => glocke(t + i * 0.085, f, 0.14));
      const ende = t + noten.length * 0.085;
      [1046.5, 1318.5, 1568].forEach((f) => glocke(ende, f, 0.09, 2.2));
      funkeln(ende, gold ? 18 : 10, 1.4);
    },
    gong() {
      if (!bereit()) return;
      const t = ctx.currentTime + 0.02;
      ton(t, 78, 3.2, { freqEnd: 40, gain: 0.6, attack: 0.01 });
      noise(t, 1.4, { typ: "lowpass", freq: 500, freqEnd: 80, gain: 0.35, attack: 0.005 });
      [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
        ton(t + 0.35 + i * 0.12, f, 3.4, { gain: 0.05, attack: 0.7 });
        ton(t + 0.35 + i * 0.12, f * 1.006, 3.4, { gain: 0.035, attack: 0.7, typ: "triangle" });
      });
      funkeln(t + 0.6, 20, 2.6, 0.03);
    },
    glitzer() {
      if (!bereit()) return;
      funkeln(ctx.currentTime, 12, 0.8, 0.045);
    },
    mystery() {
      if (!bereit()) return;
      const t = ctx.currentTime + 0.02;
      ton(t, 110, 3.6, { typ: "triangle", gain: 0.14, attack: 0.5 });
      [220, 261.63, 311.13, 415.3].forEach((f, i) => ton(t + 0.25 * i, f, 3, { gain: 0.05, attack: 0.6, typ: "sine" }));
      noise(t, 1.6, { freq: 2500, freqEnd: 300, q: 3, gain: 0.12, attack: 0.4 });
      [880, 830.6, 698.5].forEach((f, i) => glocke(t + 1.2 + i * 0.28, f, 0.07, 1.2));
    },
    joker() {
      if (!bereit()) return;
      const t = ctx.currentTime + 0.02;
      [784, 988, 1175, 988, 1319, 1568].forEach((f, i) => ton(t + i * 0.075, f, 0.22, { typ: "triangle", gain: 0.16 }));
      ton(t + 0.5, 260, 0.35, { freqEnd: 620, gain: 0.15, typ: "sine" });
    },
    herz() {
      if (!bereit()) return;
      const t = ctx.currentTime + 0.01;
      glocke(t, 880, 0.15);
      glocke(t + 0.13, 1318.5, 0.15);
    },
    klick() {
      if (!bereit()) return;
      ton(ctx.currentTime, 1200, 0.05, { gain: 0.05 });
    },
    kratzen() {
      if (!bereit()) return;
      const jetzt = performance.now();
      if (jetzt - letztesKratzen < 55) return;
      letztesKratzen = jetzt;
      noise(ctx.currentTime, 0.06, { typ: "highpass", freq: zufall(2800, 4200), gain: 0.05 });
    },
  };
})();

/* ---------------------------------------------------------
   3. Speicher (lokal oder online über Supabase)
   --------------------------------------------------------- */
const Speicher = (() => {
  const cfg = typeof ONLINE_SPEICHER !== "undefined" ? ONLINE_SPEICHER : {};
  const online = !!(cfg.adresse && cfg.schluessel) && !PARAMS.has("lokal");
  const LOKAL = "lostopf-erlebt";
  const CODE = "lostopf-code";
  const CACHE = "lostopf-cache";
  let code = localStorage.getItem(CODE) || "";

  async function rpc(fn, daten) {
    const url = String(cfg.adresse).replace(/\/+$/, "") + "/rest/v1/rpc/" + fn;
    const r = await fetch(url, {
      method: "POST",
      headers: { apikey: cfg.schluessel, "Content-Type": "application/json" },
      body: JSON.stringify(daten),
    });
    if (!r.ok) throw new Error(`Online-Speicher antwortet mit ${r.status}: ${await r.text()}`);
    return r.json();
  }
  const lesen = (k, def) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? def; } catch (e) { return def; } };
  const lokalLesen = () => lesen(LOKAL, []);
  const lokalSchreiben = (l) => localStorage.setItem(LOKAL, JSON.stringify(l));
  const IDEEN_LOKAL = "lostopf-ideen-lokal";
  const ENTFERNT_LOKAL = "lostopf-entfernt-lokal";

  return {
    online,
    hatCode: () => !!code,
    async laden(probe = code) {
      if (!online) return { status: "ok", erlebt: lokalLesen(), ideen: lesen(IDEEN_LOKAL, []), entfernt: lesen(ENTFERNT_LOKAL, []) };
      const res = await rpc("lostopf_laden", { p_code: probe });
      if (res.status === "ok") {
        code = probe;
        localStorage.setItem(CODE, code);
        localStorage.setItem(CACHE, JSON.stringify({ erlebt: res.erlebt || [], ideen: res.ideen || [], entfernt: res.entfernt || [] }));
      }
      return res;
    },
    codeFestlegen: (neu) => rpc("lostopf_code_festlegen", { p_code: neu }),
    async eintragen(liste) {
      if (!online) {
        const alt = lokalLesen();
        const ids = new Set(alt.map((e) => e.idee_id));
        for (const e of liste) if (!ids.has(e.idee_id)) alt.push({ ...e, erstellt: new Date().toISOString() });
        lokalSchreiben(alt);
        return { status: "ok" };
      }
      return rpc("lostopf_eintragen", { p_code: code, p_eintraege: liste });
    },
    async zuruecklegen(id) {
      if (!online) {
        lokalSchreiben(lokalLesen().filter((e) => e.idee_id !== id));
        return { status: "ok" };
      }
      return rpc("lostopf_zuruecklegen", { p_code: code, p_idee_id: id });
    },
    async einwerfen(idee) {
      if (!online) {
        const id = "app-" + Math.random().toString(36).slice(2, 12);
        const l = lesen(IDEEN_LOKAL, []);
        l.push({ ...idee, id });
        localStorage.setItem(IDEEN_LOKAL, JSON.stringify(l));
        return { status: "ok", id };
      }
      return rpc("lostopf_idee_einwerfen", { p_code: code, p_idee: idee });
    },
    async entfernen(id) {
      if (!online) {
        if (id.startsWith("app-")) {
          localStorage.setItem(IDEEN_LOKAL, JSON.stringify(lesen(IDEEN_LOKAL, []).filter((i) => i.id !== id)));
        } else {
          const l = lesen(ENTFERNT_LOKAL, []);
          if (!l.includes(id)) l.push(id);
          localStorage.setItem(ENTFERNT_LOKAL, JSON.stringify(l));
        }
        return { status: "ok" };
      }
      return rpc("lostopf_idee_entfernen", { p_code: code, p_idee_id: id });
    },
    vergessen() { code = ""; localStorage.removeItem(CODE); },
    cache() {
      const c = lesen(CACHE, null);
      if (Array.isArray(c)) return { erlebt: c, ideen: [], entfernt: [] }; // altes Format
      return c;
    },
  };
})();

/* ---------------------------------------------------------
   4. Zustand, Filter, Topf
   --------------------------------------------------------- */
const Z = {
  erlebt: [],            // Einträge aus dem Speicher
  appIdeen: [],          // in der App eingeworfene Lose
  entfernt: [],          // herausgenommene Lose aus ideen.js
  filter: { guenstig: false, spontan: false, ort: "alle" },
  phase: "bereit",       // bereit | laden | show
  laden: 0,
  halten: false,
  trommel: 0,
  geladen: false,
};

const erlebtIds = () => new Set(Z.erlebt.map((e) => e.idee_id));
const appLose = () => Z.appIdeen.map(appIdeeAufbereiten).filter((i) => i.titel);
function alleIdeen() {
  const weg = new Set(Z.entfernt);
  return DATEI_IDEEN.filter((i) => !weg.has(i.id)).concat(appLose().filter((i) => !i.premium));
}
function allePremium() {
  const weg = new Set(Z.entfernt);
  return DATEI_PREMIUM.filter((i) => !weg.has(i.id)).concat(appLose().filter((i) => i.premium));
}
const topfLose = () => { const ids = erlebtIds(); return alleIdeen().filter((i) => !ids.has(i.id)); };
const premiumVerfuegbar = () => { const ids = erlebtIds(); return allePremium().filter((i) => !ids.has(i.id)); };
function passendeLose() {
  const f = Z.filter;
  return topfLose().filter((i) => {
    if (f.guenstig && !["kostenlos", "€", "0", "0 €"].includes(i.kosten.toLowerCase())) return false;
    if (f.spontan && !i.spontan) return false;
    if (f.ort !== "alle" && i.ort !== f.ort && i.ort !== "egal") return false;
    return true;
  });
}
const filterAktiv = () => Z.filter.guenstig || Z.filter.spontan || Z.filter.ort !== "alle";

/* ---------------------------------------------------------
   5. Die gläserne Lostrommel (Canvas)
   --------------------------------------------------------- */
const Kugel = (() => {
  const cv = $("#kugel");
  const ctx = cv.getContext("2d");
  let W = 0, H = 0, dpr = 1, R = 100, cx = 0, cy = 0, L = 30, D = 10;
  let lose = [];
  let sprites = [];
  let genommen = null;
  const MAX = 40;
  const FARBEN = [
    ["#e7d2bb", "#fffaf2", "#f4e6d4", "#c4a585"],
    ["#e39bab", "#ffdbe3", "#f5b7c5", "#b36577"],
    ["#e8bf7a", "#fff0c8", "#f2d394", "#b38338"],
    ["#d6a1b8", "#fadbe8", "#ebbfd0", "#a2637f"],
  ];
  const BAND = ["#b0233f", "#c8314f", "#8e1531", "#b0233f"];

  const api = { drehung: 0, eingefroren: false, aktiv: true };

  function rundRect(x, a, b, w, h, r) {
    x.beginPath();
    x.moveTo(a + r, b);
    x.arcTo(a + w, b, a + w, b + h, r);
    x.arcTo(a + w, b + h, a, b + h, r);
    x.arcTo(a, b + h, a, b, r);
    x.arcTo(a, b, a + w, b, r);
    x.closePath();
  }

  function sprite(f, band) {
    const c = document.createElement("canvas");
    const s = dpr * 1.3, pad = 2;
    c.width = Math.ceil((L + pad * 2) * s);
    c.height = Math.ceil((D + pad * 2) * s);
    const x = c.getContext("2d");
    x.scale(s, s);
    x.translate(pad, pad);
    const g = x.createLinearGradient(0, 0, 0, D);
    g.addColorStop(0, f[0]); g.addColorStop(0.3, f[1]); g.addColorStop(0.62, f[2]); g.addColorStop(1, f[3]);
    x.fillStyle = g;
    rundRect(x, 0, 0, L, D, D / 2);
    x.fill();
    // Rollenenden
    x.fillStyle = "rgba(90,40,20,0.18)";
    x.beginPath(); x.ellipse(D * 0.32, D / 2, D * 0.16, D * 0.42, 0, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.ellipse(L - D * 0.32, D / 2, D * 0.16, D * 0.42, 0, 0, Math.PI * 2); x.fill();
    // Schleife
    x.fillStyle = band;
    x.fillRect(L / 2 - D * 0.26, -0.6, D * 0.52, D + 1.2);
    x.fillStyle = "rgba(255,255,255,0.28)";
    x.fillRect(L / 2 - D * 0.26, D * 0.2, D * 0.52, D * 0.12);
    return { c, w: L + pad * 2, h: D + pad * 2 };
  }

  function groesse() {
    const r = cv.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const altR = R;
    R = Math.min(W * 0.36, H * 0.37);
    cx = W / 2; cy = H * 0.43;
    L = R * 0.3; D = L * 0.36;
    sprites = FARBEN.map((f, i) => sprite(f, BAND[i]));
    const k = R / (altR || R);
    for (const t of lose) { t.x *= k; t.y *= k; }
    ruhePlaetze(true);
  }

  function neuesLos(oben) {
    return {
      x: oben ? zufall(-R * 0.1, R * 0.1) : 0,
      y: oben ? -R * 0.85 : R * 0.6,
      z: zufall(-0.7, 0.7),
      vx: 0, vy: 0, vz: 0,
      a: zufall(-3, 3), va: 0,
      rx: 0, ry: 0, rz: 0, ra: 0,
      f: Math.floor(Math.random() * FARBEN.length),
      k: zufall(0.6, 1.7),
      f1: zufall(1.4, 4.2), f2: zufall(1.4, 4.2),
      p1: zufall(0, 7), p2: zufall(0, 7),
      versteckt: false,
    };
  }

  function ruhePlaetze(sofort) {
    const sichtbar = lose.filter((t) => t !== genommen);
    const n = sichtbar.length;
    const plaetze = [];
    let reihe = 0;
    while (plaetze.length < n && reihe < 14) {
      const y = R - D * 1.0 - reihe * D * 0.8;
      const halb = Math.sqrt(Math.max(0, R * R - y * y)) - L * 0.45;
      const anzahl = Math.max(1, Math.floor((2 * halb) / (L * 0.6)) + 1);
      for (let i = 0; i < anzahl && plaetze.length < n; i++) {
        const x = anzahl === 1 ? 0 : -halb + (2 * halb) * (i / (anzahl - 1));
        const neigung = (Math.atan2(y, x) - Math.PI / 2) * (reihe === 0 ? 0.85 : 0.45);
        plaetze.push({
          x: x + zufall(-0.08, 0.08) * L,
          y: y + zufall(-0.15, 0.15) * D,
          a: neigung + zufall(-0.25, 0.25),
          z: zufall(-0.8, 0.8),
        });
      }
      reihe++;
    }
    const gemischt = mischen(plaetze);
    sichtbar.forEach((t, i) => {
      const p = gemischt[i] || { x: 0, y: R * 0.6, a: 0, z: 0 };
      t.rx = p.x; t.ry = p.y; t.ra = p.a; t.rz = p.z;
      if (sofort) { t.x = p.x; t.y = p.y; t.a = p.a; t.z = p.z; }
    });
  }

  api.groesse = groesse;
  api.info = () => ({ R, W, H, lose: lose.map((t) => [Math.round(t.x), Math.round(t.y)]) });

  api.setzeAnzahl = function (n, sofort = false) {
    n = Math.min(MAX, n);
    const sichtbar = () => lose.filter((t) => t !== genommen).length;
    if (sichtbar() === n && !sofort) return;
    while (sichtbar() < n) lose.push(neuesLos(!sofort));
    while (sichtbar() > n) {
      const kandidaten = lose.filter((t) => t !== genommen);
      const weg = waehle(kandidaten);
      lose.splice(lose.indexOf(weg), 1);
    }
    ruhePlaetze(sofort);
  };

  api.nimmLos = function () {
    if (genommen) return null;
    const kandidaten = lose.filter((t) => !t.versteckt);
    if (!kandidaten.length) return null;
    const t = kandidaten.reduce((a, b) => (b.y < a.y ? b : a));
    t.versteckt = true;
    genommen = t;
    const r = cv.getBoundingClientRect();
    return { x: r.left + cx + t.x, y: r.top + cy + t.y, winkel: t.a, laenge: L * (1 + t.z * 0.16) };
  };
  api.losZurueck = function () {
    if (!genommen) return;
    const t = genommen;
    genommen = null;
    t.versteckt = false;
    t.x = 0; t.y = -R * 0.85; t.vx = zufall(-30, 30); t.vy = 0;
    ruhePlaetze(false);
  };
  api.genommenesEntfernen = function () {
    if (!genommen) return;
    lose.splice(lose.indexOf(genommen), 1);
    genommen = null;
    ruhePlaetze(false);
  };
  api.hals = function () {
    const r = cv.getBoundingClientRect();
    return { x: r.left + cx, y: r.top + cy - R * 1.08 };
  };

  function schritt(dt) {
    const s = api.drehung;
    const m = Math.min(1, Math.max(0, (s - 0.05) / 0.25));
    const sc = R / 150;
    const maxR = R - D * 0.8;
    const vmax = 2600 * sc;
    const T = performance.now() / 1000;
    for (const t of lose) {
      if (t.versteckt) continue;
      // Ruheposition (Feder)
      let ax = (t.rx - t.x) * 32 - t.vx * 7;
      let ay = (t.ry - t.y) * 32 - t.vy * 7;
      if (m > 0) {
        // Lottomaschine: Luftstrom von unten in der Mitte, Wirbel, Flattern
        const r = Math.hypot(t.x, t.y) || 1;
        const wirbel = 900 * sc * s;
        const turb = 1700 * sc * s;
        const jet = 4200 * sc * s;
        let cax = (-t.y / r) * wirbel + Math.sin(T * t.f1 + t.p1) * turb;
        let cay = (t.x / r) * wirbel + 1000 * sc + Math.cos(T * t.f2 + t.p2) * turb;
        const breite = R * 0.55;
        if (Math.abs(t.x) < breite && t.y > -R * 0.35) cay -= jet * (1 - Math.abs(t.x) / breite);
        if (Math.random() < 0.05 * s) { t.vx += zufall(-1, 1) * 600 * sc * s; t.vy += zufall(-1, 1) * 600 * sc * s; }
        ax = ax * (1 - m) + cax * m;
        ay = ay * (1 - m) + cay * m;
      }
      t.vx += ax * dt; t.vy += ay * dt;
      const daempf = Math.exp(-dt * 1.3 * t.k * m);
      t.vx *= daempf; t.vy *= daempf;
      const v = Math.hypot(t.vx, t.vy);
      if (v > vmax) { t.vx *= vmax / v; t.vy *= vmax / v; }
      t.x += t.vx * dt; t.y += t.vy * dt;
      const r = Math.hypot(t.x, t.y);
      if (r > maxR) {
        const nx = t.x / r, ny = t.y / r;
        t.x = nx * maxR; t.y = ny * maxR;
        const vn = t.vx * nx + t.vy * ny;
        if (vn > 0) { t.vx -= 1.55 * vn * nx; t.vy -= 1.55 * vn * ny; }
        t.vx *= 0.93; t.vy *= 0.93;
      }
      // Drehung des Loses
      const zielA = t.ra + Math.PI * Math.round((t.a - t.ra) / Math.PI);
      t.va += ((zielA - t.a) * 22 - t.va * 6.5) * dt * (1 - m);
      t.va += (Math.random() - 0.5) * 420 * s * dt * m;
      t.va *= Math.exp(-dt * 1.2 * m);
      t.va = Math.max(-28, Math.min(28, t.va));
      t.a += t.va * dt;
      // Tiefe
      t.vz += ((t.rz - t.z) * 10 - t.vz * 4) * dt * (1 - m);
      t.vz += (Math.random() - 0.5) * 40 * s * dt * m;
      t.vz *= Math.exp(-dt * 1.5 * m);
      t.z += t.vz * dt;
      if (t.z > 1) { t.z = 1; t.vz = -Math.abs(t.vz); }
      if (t.z < -1) { t.z = -1; t.vz = Math.abs(t.vz); }
    }
  }

  function zeichneSockel() {
    const y0 = cy + R * 0.9;
    const pts = [[0.44, 0.9], [0.4, 0.97], [0.2, 1.04], [0.19, 1.11], [0.58, 1.21], [0.58, 1.27]];
    const g = ctx.createLinearGradient(cx - R * 0.6, 0, cx + R * 0.6, 0);
    g.addColorStop(0, "#4d3008"); g.addColorStop(0.22, "#c08a2c"); g.addColorStop(0.4, "#ffe8a8");
    g.addColorStop(0.52, "#e5b45a"); g.addColorStop(0.75, "#9a6a1e"); g.addColorStop(1, "#3e2606");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - pts[0][0] * R, cy + pts[0][1] * R);
    for (const [px, py] of pts) ctx.lineTo(cx + px * R, cy + py * R);
    ctx.ellipse(cx, cy + 1.27 * R, 0.58 * R, 0.06 * R, 0, 0, Math.PI, false);
    for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(cx - pts[i][0] * R, cy + pts[i][1] * R);
    ctx.closePath();
    ctx.fill();
    // Glanzkante am Kragen und Fuß
    ctx.strokeStyle = "rgba(255,240,200,0.75)";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(cx, y0, 0.44 * R, 0.05 * R, 0, 0.05, Math.PI - 0.05); ctx.stroke();
    ctx.strokeStyle = "rgba(255,235,190,0.45)";
    ctx.beginPath(); ctx.ellipse(cx, cy + 1.21 * R, 0.58 * R, 0.06 * R, 0, 0.1, Math.PI - 0.1); ctx.stroke();
    // kleines Herz
    ctx.fillStyle = "rgba(80,40,5,0.55)";
    ctx.font = `${Math.round(R * 0.12)}px serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("♥", cx, cy + R * 1.165);
  }

  function zeichne() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // Bodenschatten
    ctx.save();
    ctx.translate(cx, cy + R * 1.29);
    ctx.scale(1, 0.16);
    const gs = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    gs.addColorStop(0, "rgba(0,0,0,0.55)"); gs.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gs;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Glas hinten
    const gb = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.1, cx, cy, R);
    gb.addColorStop(0, "rgba(255,235,240,0.10)");
    gb.addColorStop(0.75, "rgba(255,190,210,0.07)");
    gb.addColorStop(1, "rgba(255,205,225,0.24)");
    ctx.fillStyle = gb;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

    // warmes Licht unten in der Kugel
    const gl = ctx.createRadialGradient(cx, cy + R * 0.75, 0, cx, cy + R * 0.75, R * 0.9);
    gl.addColorStop(0, `rgba(255,200,140,${0.16 + api.drehung * 0.2})`);
    gl.addColorStop(1, "rgba(255,200,140,0)");
    ctx.fillStyle = gl;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

    // Lose
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R - 1, 0, Math.PI * 2); ctx.clip();
    const sortiert = lose.filter((t) => !t.versteckt).sort((a, b) => a.z - b.z);
    for (const t of sortiert) {
      const sp = sprites[t.f];
      if (!sp) continue;
      const s = 1 + t.z * 0.16;
      ctx.save();
      ctx.translate(cx + t.x, cy + t.y);
      ctx.rotate(t.a);
      ctx.scale(s, s);
      ctx.globalAlpha = 0.62 + 0.38 * (t.z + 1) / 2;
      ctx.drawImage(sp.c, -sp.w / 2, -sp.h / 2, sp.w, sp.h);
      ctx.restore();
    }
    ctx.restore();

    // Glas vorne
    const gr = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, R);
    gr.addColorStop(0, "rgba(255,255,255,0)");
    gr.addColorStop(1, "rgba(255,228,238,0.2)");
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

    const rand = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    rand.addColorStop(0, "rgba(255,248,250,0.85)");
    rand.addColorStop(0.5, "rgba(255,220,230,0.25)");
    rand.addColorStop(1, "rgba(255,200,160,0.65)");
    ctx.strokeStyle = rand;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

    // Glanzlichter
    ctx.save();
    ctx.translate(cx - R * 0.42, cy - R * 0.46);
    ctx.rotate(-0.72);
    const gh = ctx.createLinearGradient(0, -R * 0.14, 0, R * 0.14);
    gh.addColorStop(0, "rgba(255,255,255,0.6)");
    gh.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gh;
    ctx.beginPath(); ctx.ellipse(0, 0, R * 0.3, R * 0.13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.beginPath(); ctx.arc(cx - R * 0.12, cy - R * 0.74, R * 0.035, 0, Math.PI * 2); ctx.fill();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255,200,150,0.38)";
    ctx.lineWidth = R * 0.035;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.9, -0.35, 0.85); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = R * 0.025;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.86, 2.0, 2.55); ctx.stroke();

    // Hals oben (Öffnung)
    const hy = cy - R * 1.07, hw = R * 0.17, hh = R * 0.13;
    const gn = ctx.createLinearGradient(cx - hw, 0, cx + hw, 0);
    gn.addColorStop(0, "#6e4810"); gn.addColorStop(0.35, "#ffe6a3"); gn.addColorStop(0.6, "#d9a046"); gn.addColorStop(1, "#6e4810");
    ctx.fillStyle = gn;
    rundRect(ctx, cx - hw, hy, hw * 2, hh, 4);
    ctx.fill();
    ctx.fillStyle = "#2a0f06";
    ctx.beginPath(); ctx.ellipse(cx, hy + 1, hw * 0.92, hh * 0.28, 0, 0, Math.PI * 2); ctx.fill();

    zeichneSockel();
  }

  api.takt = function (dt) {
    if (!api.aktiv || W === 0) return;
    if (!api.eingefroren) schritt(dt);
    zeichne();
  };

  return api;
})();

/* ---------------------------------------------------------
   6. Effekte: Konfetti, Herzen, Goldstaub
   --------------------------------------------------------- */
const Effekte = (() => {
  const cv = $("#effekte");
  const ctx = cv.getContext("2d");
  let W = 0, H = 0, dpr = 1;
  let teile = [];
  let quellen = [];
  let laeuft = false;
  let letzte = 0;
  const herzSprites = {};

  function groesse() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  function herzPfad(x, mx, my, groesse) {
    const s = groesse / 2;
    x.beginPath();
    x.moveTo(mx, my + s * 0.75);
    x.bezierCurveTo(mx - s * 1.25, my - s * 0.05, mx - s * 0.6, my - s * 1.05, mx, my - s * 0.42);
    x.bezierCurveTo(mx + s * 0.6, my - s * 1.05, mx + s * 1.25, my - s * 0.05, mx, my + s * 0.75);
    x.closePath();
  }
  function herzSprite(farbe) {
    if (!herzSprites[farbe]) {
      const c = document.createElement("canvas");
      c.width = c.height = 48;
      const x = c.getContext("2d");
      x.fillStyle = farbe;
      herzPfad(x, 24, 26, 42);
      x.fill();
      herzSprites[farbe] = c;
    }
    return herzSprites[farbe];
  }
  function starten() {
    if (laeuft) return;
    laeuft = true;
    letzte = performance.now();
    requestAnimationFrame(takt);
  }
  const ROSE = ["#f6bccb", "#e8879f", "#c8314f", "#fff6ec", "#f4cf86", "#ff9fb4"];
  const GOLD = ["#ffe9a8", "#f4cf86", "#e0a843", "#fff6d8", "#c8902e", "#ffffff"];

  function teil(x, y, vx, vy, farben, herzen) {
    const herz = herzen && Math.random() < 0.35;
    return {
      typ: herz ? "herz" : "papier",
      x, y, vx, vy,
      rot: Math.random() * Math.PI * 2, vrot: zufall(-10, 10),
      w: zufall(7, 12), h: zufall(10, 17),
      farbe: waehle(farben),
      leben: 0, max: zufall(3.2, 4.8),
      phase: Math.random() * 10,
    };
  }

  function konfetti({ gold = false, herzen = true, menge = 1 } = {}) {
    const farben = gold ? GOLD : ROSE;
    const kraft = Math.min(1.25, Math.max(0.75, H / 800));
    const n = Math.round(70 * menge);
    for (const k of [{ x: -10, y: H * 0.9, w: -62 }, { x: W + 10, y: H * 0.9, w: -118 }]) {
      for (let i = 0; i < n; i++) {
        const w = (k.w + zufall(-18, 18)) * Math.PI / 180;
        const v = zufall(900, 1700) * kraft;
        teile.push(teil(k.x, k.y, Math.cos(w) * v, Math.sin(w) * v, farben, herzen && !gold));
      }
    }
    for (let i = 0; i < 40 * menge; i++) {
      const w = zufall(0, Math.PI * 2), v = zufall(200, 700);
      teile.push(teil(W / 2, H * 0.42, Math.cos(w) * v, Math.sin(w) * v - 300, farben, herzen && !gold));
    }
    starten();
  }

  function herzRegen(x = W / 2, y = H / 2, n = 26) {
    for (let i = 0; i < n; i++) {
      const w = zufall(0, Math.PI * 2), v = zufall(150, 650);
      const t = teil(x, y, Math.cos(w) * v, Math.sin(w) * v - 250, ROSE, true);
      t.typ = "herz"; t.w = zufall(9, 16);
      teile.push(t);
    }
    starten();
  }

  function goldstaub(ms, farben = GOLD) {
    quellen.push({ ende: performance.now() + ms, rate: 80, rest: 0, farben });
    starten();
  }
  function stopp() { quellen = []; }
  function alles() { quellen = []; teile = []; }

  function takt(jetzt) {
    const dt = Math.min(0.033, (jetzt - letzte) / 1000 || 0.016);
    letzte = jetzt;
    quellen = quellen.filter((q) => jetzt < q.ende);
    for (const q of quellen) {
      q.rest += q.rate * dt;
      while (q.rest >= 1) {
        q.rest -= 1;
        const stern = Math.random() < 0.12;
        teile.push({
          typ: stern ? "stern" : "staub",
          x: zufall(0, W), y: -10,
          vx: zufall(-20, 20), vy: zufall(50, 150),
          r: stern ? zufall(4, 8) : zufall(1, 2.8),
          farbe: waehle(q.farben),
          leben: 0, max: zufall(5, 8), phase: Math.random() * 10,
        });
      }
    }
    if (teile.length > 700) teile.splice(0, teile.length - 700);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const rest = [];
    for (const p of teile) {
      p.leben += dt;
      if (p.typ === "papier" || p.typ === "herz") {
        p.vy += 1500 * dt;
        const d = Math.exp(-dt * 2.1);
        p.vx *= d; p.vy *= d;
        p.x += (p.vx + Math.sin(p.leben * 7 + p.phase) * 40) * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
      } else {
        p.x += (p.vx + Math.sin(p.leben * 2 + p.phase) * 12) * dt;
        p.y += p.vy * dt;
      }
      if (p.leben > p.max || p.y > H + 50) continue;
      rest.push(p);
      const ausblenden = Math.min(1, (p.max - p.leben) / 0.7);
      if (p.typ === "papier") {
        ctx.save();
        ctx.globalAlpha = ausblenden;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.leben * 6 + p.phase));
        ctx.fillStyle = p.farbe;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      } else if (p.typ === "herz") {
        ctx.save();
        ctx.globalAlpha = ausblenden;
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.sin(p.leben * 3 + p.phase) * 0.4);
        ctx.scale(Math.cos(p.leben * 4 + p.phase) * 0.3 + 0.7, 1);
        const s = p.w * 1.6;
        ctx.drawImage(herzSprite(p.farbe), -s / 2, -s / 2, s, s);
        ctx.restore();
      } else {
        const funkel = 0.45 + 0.55 * Math.abs(Math.sin(p.leben * 4 + p.phase));
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = funkel * ausblenden;
        ctx.fillStyle = p.farbe;
        if (p.typ === "stern") {
          const r = p.r * (0.7 + 0.3 * funkel);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - r); ctx.quadraticCurveTo(p.x, p.y, p.x + r, p.y);
          ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + r); ctx.quadraticCurveTo(p.x, p.y, p.x - r, p.y);
          ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - r);
          ctx.fill();
        } else {
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha *= 0.25;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
      }
    }
    teile = rest;
    if (teile.length || quellen.length) requestAnimationFrame(takt);
    else { laeuft = false; ctx.clearRect(0, 0, W, H); }
  }

  return { groesse, konfetti, herzRegen, goldstaub, stopp, alles };
})();

/* ---------------------------------------------------------
   7. Rubbellos
   --------------------------------------------------------- */
function Rubbel(canvas, { gold = false } = {}) {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  const x = canvas.getContext("2d", { willReadFrequently: true });
  x.scale(dpr, dpr);
  const w = r.width, h = r.height;

  const g = x.createLinearGradient(0, 0, w, h);
  const stops = gold
    ? ["#a8741f", "#f6d98d", "#fff3c9", "#d9a446", "#9c6a1c"]
    : ["#c98a8f", "#f3c4c8", "#ffe6e2", "#e7a7ab", "#b67479"];
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(10, 0); x.arcTo(w, 0, w, h, 10); x.arcTo(w, h, 0, h, 10); x.arcTo(0, h, 0, 0, 10); x.arcTo(0, 0, w, 0, 10);
  x.fill();
  // Herzmuster + Glitzer
  x.fillStyle = "rgba(255,255,255,0.16)";
  x.font = "16px serif";
  x.textAlign = "center"; x.textBaseline = "middle";
  for (let yy = 14; yy < h; yy += 30) {
    for (let xx = ((yy / 30) % 2) * 18 + 12; xx < w; xx += 36) x.fillText("♥", xx, yy);
  }
  for (let i = 0; i < 260; i++) {
    x.fillStyle = `rgba(255,255,255,${zufall(0.15, 0.7)})`;
    x.fillRect(zufall(0, w), zufall(0, h), zufall(0.6, 1.8), zufall(0.6, 1.8));
  }
  x.fillStyle = gold ? "#5a3a08" : "#6b2236";
  x.font = "700 18px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  const fein = window.matchMedia("(pointer: fine)").matches;
  x.fillText(fein ? "✨ Mit gedrückter Maus freirubbeln ✨" : "✨ Mit dem Finger freirubbeln ✨", w / 2, h / 2 - 6);
  x.font = "600 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  x.fillStyle = gold ? "rgba(90,58,8,0.75)" : "rgba(107,34,54,0.7)";
  x.fillText("Was steht wohl darunter?", w / 2, h / 2 + 18);

  let letzter = null, zaehler = 0, fertigRes, erledigt = false;
  const fertig = new Promise((res) => (fertigRes = res));
  const pos = (e) => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  function kratz(a, b) {
    x.globalCompositeOperation = "destination-out";
    x.lineCap = "round"; x.lineJoin = "round"; x.lineWidth = 48;
    x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x + 0.01, b.y); x.stroke();
  }
  function pruefen() {
    if (erledigt) return;
    const d = x.getImageData(0, 0, canvas.width, canvas.height).data;
    let leer = 0, n = 0;
    for (let i = 3; i < d.length; i += 4 * 17) { n++; if (d[i] < 50) leer++; }
    if (n && leer / n > 0.5) aufdecken();
  }
  function aufdecken() {
    if (erledigt) return;
    erledigt = true;
    canvas.classList.add("weg");
    fertigRes();
  }
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    Klang.start();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* egal */ }
    letzter = pos(e);
    kratz(letzter, letzter);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!letzter) return;
    const p = pos(e);
    kratz(letzter, p);
    letzter = p;
    Klang.kratzen();
    if (++zaehler % 8 === 0) pruefen();
  });
  const ende = () => { if (letzter) { letzter = null; pruefen(); } };
  canvas.addEventListener("pointerup", ende);
  canvas.addEventListener("pointercancel", ende);
  return { fertig, aufdecken };
}

/* ---------------------------------------------------------
   8. Show-Bühne & Ablauf-Steuerung (mit Überspringen)
   --------------------------------------------------------- */
const show = $("#show");
const dunkel = $("#dunkel");
const scheinwerfer = $("#scheinwerfer");
const skipBtn = $("#skipBtn");
const ziehBtn = $("#ziehBtn");
const ringFill = $("#ringFill");
const RING = 2 * Math.PI * 46;

class Abbruch extends Error {}
let lauf = null;
function neuerLauf() {
  lauf = { abbruch: false, stopper: new Set() };
  return lauf;
}
function warte(ms) {
  const l = lauf;
  if (!l) return schlaf(ms);
  return new Promise((res, rej) => {
    if (l.abbruch) return rej(new Abbruch());
    const stop = () => { clearTimeout(t); rej(new Abbruch()); };
    const t = setTimeout(() => { l.stopper.delete(stop); res(); }, ms);
    l.stopper.add(stop);
  });
}
function fertig(anim) {
  const l = lauf;
  if (!l) return anim.finished.catch(() => {});
  return new Promise((res, rej) => {
    if (l.abbruch) return rej(new Abbruch());
    const stop = () => rej(new Abbruch());
    l.stopper.add(stop);
    anim.finished.then(() => { l.stopper.delete(stop); res(); }, () => { l.stopper.delete(stop); rej(new Abbruch()); });
  });
}
function animiere(e, frames, opts) {
  return e.animate(frames, Object.assign({ fill: "forwards" }, opts));
}
let skipAktion = null;
function skipZeigen(text, aktion) {
  skipBtn.textContent = text;
  skipAktion = aktion;
  skipBtn.classList.add("sichtbar");
}
function skipVerstecken() { skipBtn.classList.remove("sichtbar"); skipAktion = null; }
skipBtn.addEventListener("click", () => { if (skipAktion) { const a = skipAktion; skipVerstecken(); a(); } });
function abbrechen() {
  if (!lauf || lauf.abbruch) return;
  lauf.abbruch = true;
  for (const s of lauf.stopper) s();
  lauf.stopper.clear();
}

let vorhang = null;
function showLeeren(art) {
  show.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  show.innerHTML = "";
  vorhang = el("div", "vorhang");
  if (art === "gold") vorhang.classList.add("schwarz");
  if (art === "mystery") vorhang.style.background = "radial-gradient(ellipse at 50% 40%, rgba(64,22,96,.94), rgba(6,0,14,.98))";
  show.append(vorhang);
  return vorhang;
}
function showStart() {
  show.classList.add("aktiv");
  document.body.style.overflow = "hidden";
  showLeeren();
}
async function showEnde() {
  vorhang && vorhang.classList.remove("sichtbar");
  for (const k of [...show.children]) if (k !== vorhang) animiere(k, [{ opacity: getComputedStyle(k).opacity }, { opacity: 0 }], { duration: 350 });
  dunkel.style.transition = "opacity .7s ease";
  dunkel.style.opacity = "0";
  scheinwerfer.style.opacity = "0";
  Kugel.eingefroren = false;
  Kugel.drehung = 0;
  Z.trommel = 0;
  Effekte.stopp();
  skipVerstecken();
  await schlaf(550);
  show.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  show.innerHTML = "";
  show.classList.remove("aktiv");
  document.body.style.overflow = "";
  Z.phase = "bereit";
  Z.laden = 0;
  ringFill.style.strokeDashoffset = RING;
  aktualisieren();
}

function textBlock(top) {
  const b = el("div", "show-text");
  b.style.top = top;
  const gross = el("div", "gross");
  const klein = el("div", "klein");
  b.append(gross, klein);
  show.append(b);
  return { b, gross, klein };
}
function buchstaben(ziel, text, abstand = 50) {
  ziel.textContent = "";
  [...text].forEach((ch, i) => {
    const s = el("span", "buchstabe", ch);
    s.style.animationDelay = `${i * abstand}ms`;
    ziel.append(s);
  });
  return text.length * abstand + 450;
}
function knopfUnten(text, klasse = "knopf-haupt") {
  const box = el("div", "show-unten");
  const b = el("button", `knopf ${klasse} erscheinen`, text);
  b.type = "button";
  box.append(b);
  show.append(box);
  return new Promise((res) => b.addEventListener("click", () => { Klang.start(); Klang.klick(); box.remove(); res(); }, { once: true }));
}

/* Zu große Karten auf kleinen Bildschirmen verkleinern */
function einpassen(platz) {
  const h = platz.offsetHeight, w = platz.offsetWidth;
  const f = Math.min(1, (window.innerHeight - 28) / h, (window.innerWidth - 16) / w);
  if (f < 1) platz.style.transform = `translate(-50%, -50%) scale(${f.toFixed(3)})`;
}

/* Karte mit Idee(n) bauen */
function tagsFuer(i) {
  const t = [];
  if (i.kosten) t.push(i.kosten.toLowerCase() === "kostenlos" ? "🆓 Kostenlos" : `💶 ${i.kosten}`);
  if (i.dauer) t.push(`⏱ ${i.dauer}`);
  if (i.ort === "drinnen") t.push("🏠 Drinnen");
  else if (i.ort === "draußen" || i.ort === "draussen") t.push("🌳 Draußen");
  if (i.spontan) t.push("⚡ Spontan");
  if (i.von && NAMEN_[i.von]) t.push(`💌 Idee von ${NAMEN_[i.von]}`);
  return t;
}
function ideeBlock(i, ziel) {
  ziel.append(el("h2", "los-titel", i.titel));
  if (i.beschreibung) ziel.append(el("p", "los-text", i.beschreibung));
  const tags = el("div", "los-tags");
  for (const t of tagsFuer(i)) tags.append(el("span", "", t));
  ziel.append(tags);
}
function karteBauen(z, { rubbel = false, geheim = false } = {}) {
  const platz = el("div", "karten-platz");
  const gold = z.art === "gold";
  const karte = el("div", "los-karte" + (gold ? " gold" : ""));
  let kopf = "Euer nächstes Date";
  if (gold) kopf = { premium: "✨ Premium-Date ✨", doppel: "✨ Doppel-Los ✨" }[z.bonus && z.bonus.art] || "✨ Goldenes Ticket ✨";
  if (z.art === "mystery") kopf = "🤫 Mystery-Los";
  if (z.art === "joker") kopf = "🃏 Joker-Wahl";
  karte.append(el("div", "kopfzeile", kopf), el("div", "zier", gold ? "✦ ♥ ✦" : "♥"));
  if (gold && z.bonus && z.bonus.art === "text") {
    const b = el("div", "los-bonus");
    b.append(el("b", "", z.bonus.titel), document.createTextNode(z.bonus.text));
    karte.append(b);
  }
  const inhalt = el("div", "los-inhalt");
  if (geheim) {
    inhalt.append(el("h2", "los-titel", "Geheimes Überraschungs-Date"));
    inhalt.append(el("p", "los-text", "Wer gezogen hat, kennt die Idee und plant alles. Der andere darf einfach gespannt sein!"));
  } else {
    z.ideen.forEach((i, n) => {
      if (n > 0) inhalt.append(el("div", "los-plus", "&"));
      ideeBlock(i, inhalt);
    });
  }
  if (z.ideen.length > 1) karte.classList.add("doppel");
  karte.append(inhalt);
  let rubbelCanvas = null;
  if (rubbel) {
    rubbelCanvas = el("canvas", "rubbel");
    inhalt.append(rubbelCanvas);
  }
  const aktionen = el("div", "aktionen");
  aktionen.style.visibility = "hidden";
  const ja = el("button", "knopf knopf-haupt", "Machen wir! 💕");
  const nein = el("button", "knopf knopf-leise", "Zurück in den Topf");
  ja.type = nein.type = "button";
  aktionen.append(ja, nein);
  platz.append(karte, aktionen);
  return { platz, karte, inhalt, rubbelCanvas, aktionen, ja, nein };
}

/* ---------------------------------------------------------
   9. Ziehung erstellen
   --------------------------------------------------------- */
function ziehungErstellen() {
  const pool = passendeLose();
  if (!pool.length) return null;
  let art = "normal";
  const r = Math.random();
  const C = CHANCEN_;
  if (TEST) {
    if (["gold", "mystery", "joker", "normal"].includes(TEST)) art = TEST;
    else if (["doppel", "premium", "einladung", "upgrade"].includes(TEST)) art = "gold";
  } else if (r < C.gold) art = "gold";
  else if (r < C.gold + C.mystery) art = "mystery";
  else if (r < C.gold + C.mystery + C.joker) art = "joker";
  if (art === "joker" && pool.length < 2) art = "normal";

  const g = mischen(pool);
  const z = { art, ideen: [g[0]], bonus: null, auswahl: null, uebersprungen: false, el: {} };
  if (art === "joker") z.auswahl = [g[0], g[1]];
  if (art === "gold") {
    let boni = GOLD_BONI_.filter((b) => (b.art !== "doppel" || pool.length >= 2) && (b.art !== "premium" || premiumVerfuegbar().length));
    if (TEST === "doppel" || TEST === "premium") boni = boni.filter((b) => b.art === TEST);
    if (TEST === "einladung" || TEST === "upgrade") boni = boni.filter((b) => b.art === "text");
    if (!boni.length) boni = [{ art: "text", titel: "Goldenes Ticket", text: "Heute ist alles ein bisschen besonders!" }];
    const b = waehle(boni);
    z.bonus = b;
    if (b.art === "doppel") z.ideen = [g[0], g[1]];
    if (b.art === "premium") z.ideen = [waehle(premiumVerfuegbar())];
  }
  return z;
}

/* ---------------------------------------------------------
   10. Aufladen (Knopf gedrückt halten)
   --------------------------------------------------------- */
const hinweis = $("#hinweis");
const ziehText = $("#ziehText");
let letzterHinweis = "";
function hinweisSetzen(text, warn = false) {
  if (text === letzterHinweis) return;
  letzterHinweis = text;
  hinweis.textContent = text;
  hinweis.classList.toggle("warn", warn);
}

function druckStart(e) {
  if (ziehBtn.disabled || Z.phase === "show") return;
  if (e && e.cancelable) e.preventDefault();
  if (e && e.pointerId != null) { try { ziehBtn.setPointerCapture(e.pointerId); } catch (err) { /* egal */ } }
  Klang.start();
  Z.halten = true;
  Z.phase = "laden";
  dunkel.style.transition = "none";
  ziehBtn.classList.add("laedt");
  Haptik(12);
  hinweisSetzen("Weiter halten … 🥁");
}
function druckEnde() {
  if (!Z.halten) return;
  Z.halten = false;
  ziehBtn.classList.remove("laedt");
  if (Z.phase === "laden" && Z.laden < 1) hinweisSetzen("Länger halten, bis der Ring voll ist 😉", true);
}
ziehBtn.addEventListener("pointerdown", druckStart);
ziehBtn.addEventListener("pointerup", druckEnde);
ziehBtn.addEventListener("pointercancel", druckEnde);
ziehBtn.addEventListener("lostpointercapture", druckEnde);
ziehBtn.addEventListener("contextmenu", (e) => e.preventDefault());
ziehBtn.addEventListener("keydown", (e) => {
  if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); druckStart(); }
});
ziehBtn.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") druckEnde(); });

function ladenTakt(dt) {
  if (Z.phase !== "bereit" && Z.phase !== "laden") return;
  const vorher = Z.laden;
  if (Z.halten) Z.laden = Math.min(1, Z.laden + dt / 2.1);
  else Z.laden = Math.max(0, Z.laden - dt / 0.7);
  if (Z.laden !== vorher || Z.laden > 0) {
    Kugel.drehung = Math.pow(Z.laden, 1.15) * 0.9;
    dunkel.style.opacity = (Z.laden * 0.9).toFixed(3);
    scheinwerfer.style.opacity = Math.min(1, Z.laden * 1.3).toFixed(3);
    ringFill.style.strokeDashoffset = (RING * (1 - Z.laden)).toFixed(1);
  }
  Z.trommel = Z.laden;
  Klang.riser(Z.laden);
  if (Z.halten && Z.laden >= 1) ziehungStarten();
  if (!Z.halten && Z.laden === 0 && Z.phase === "laden") Z.phase = "bereit";
}

/* ---------------------------------------------------------
   11. Die große Show
   --------------------------------------------------------- */
async function ziehungStarten() {
  const z = ziehungErstellen();
  Z.halten = false;
  ziehBtn.classList.remove("laedt");
  if (!z) { Z.phase = "bereit"; return; }
  Z.phase = "show";
  ziehBtn.disabled = true;
  Haptik([20, 30, 20]);
  hinweisSetzen("");

  showStart();
  neuerLauf();
  skipZeigen("Überspringen ⏭", abbrechen);
  try {
    await wirbelUndStille();
    if (z.art === "normal") await autoNormal(z);
    else if (z.art === "gold") await autoGold(z);
    else if (z.art === "mystery") await autoMystery(z);
    else if (z.art === "joker") await autoJoker(z);
  } catch (e) {
    if (!(e instanceof Abbruch)) console.error(e);
    z.uebersprungen = true;
  }
  lauf = null;
  skipVerstecken();
  Z.trommel = 0;
  Klang.stille();
  Kugel.eingefroren = true;
  dunkel.style.opacity = "0.95";

  try {
    if (z.art === "normal") await zeigNormal(z);
    else if (z.art === "gold") await zeigGold(z);
    else if (z.art === "mystery") await zeigMystery(z);
    else if (z.art === "joker") await zeigJoker(z);
  } catch (e) {
    console.error(e);
    toast("Da ist etwas schiefgelaufen – bitte nochmal ziehen.");
    await showEnde();
  }
}

/* Wirbel + Moment der Stille */
async function wirbelUndStille() {
  Z.trommel = 1;
  Kugel.drehung = 1.15;
  dunkel.style.opacity = "0.92";
  scheinwerfer.style.opacity = "1";
  await warte(1150);
  // Stille …
  Z.trommel = 0;
  Klang.stille();
  Kugel.eingefroren = true;
  dunkel.style.transition = "opacity .25s";
  dunkel.style.opacity = "0.97";
  await warte(800);
}

/* ---------- Normales Los ---------- */
async function autoNormal(z) {
  const k = karteBauen(z, { rubbel: true });
  z.el = k;
  k.karte.style.visibility = "hidden";
  show.append(k.platz);
  einpassen(k.platz);
  z.el.rubbel = Rubbel(k.rubbelCanvas);

  const kr = k.karte.getBoundingClientRect();
  const zielX = kr.left + kr.width / 2, zielY = kr.top + kr.height / 2;
  const p = Kugel.nimmLos() || { x: window.innerWidth / 2, y: window.innerHeight * 0.3, winkel: 0, laenge: 30 };
  const hals = Kugel.hals();
  const rolle = el("div", "flug-rolle");
  rolle.append(el("span", "band"));
  show.append(rolle);
  const s0 = p.laenge / 200;
  const sx = kr.width / 200, sy = 52 / 46;
  Klang.woosh();
  Haptik(15);
  setTimeout(() => vorhang && vorhang.classList.add("sichtbar"), 350);
  const flug = animiere(rolle, [
    { transform: `translate(${p.x}px, ${p.y}px) rotate(${p.winkel}rad) rotateX(0deg) scale(${s0}, ${s0})`, offset: 0, easing: "cubic-bezier(.5,0,.9,.5)" },
    { transform: `translate(${hals.x}px, ${hals.y + 12}px) rotate(-90deg) rotateX(0deg) scale(${s0 * 1.1}, ${s0 * 1.1})`, offset: 0.2, easing: "cubic-bezier(.15,.8,.35,1)" },
    { transform: `translate(${hals.x}px, ${hals.y - 130}px) rotate(-90deg) rotateX(0deg) scale(${s0 * 1.8}, ${s0 * 1.8})`, offset: 0.42, easing: "cubic-bezier(.45,0,.2,1)" },
    { transform: `translate(${zielX}px, ${zielY}px) rotate(720deg) rotateX(360deg) scale(${sx}, ${sy})`, offset: 1 },
  ], { duration: 1700 });
  await fertig(flug);
  Klang.plopp();
  Haptik(25);

  // Aufrollen
  const kh = kr.height;
  const wO = el("div", "walze"), wU = el("div", "walze");
  wO.style.top = `${kh / 2 - 26}px`;
  wU.style.top = `${kh / 2}px`;
  k.platz.append(wO, wU);
  rolle.remove();
  k.karte.style.visibility = "visible";
  Klang.papier();
  const dauer = 900, ease = "cubic-bezier(.3,.7,.2,1)";
  const auf = animiere(k.karte, [{ clipPath: "inset(50% -12px 50% -12px)" }, { clipPath: "inset(0% -12px 0% -12px)" }], { duration: dauer, easing: ease });
  animiere(wO, [{ transform: "translateY(0)" }, { transform: `translateY(${-kh / 2 + 13}px)` }], { duration: dauer, easing: ease });
  animiere(wU, [{ transform: "translateY(0)" }, { transform: `translateY(${kh / 2 - 13}px)` }], { duration: dauer, easing: ease });
  await fertig(auf);
  wO.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
  wU.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
  await warte(300);
}

async function zeigNormal(z) {
  if (z.uebersprungen || !z.el.rubbel) {
    showLeeren().classList.add("sichtbar");
    Kugel.nimmLos();
    const k = karteBauen(z);
    z.el = k;
    show.append(k.platz);
    einpassen(k.platz);
    animiere(k.karte, [{ opacity: 0, transform: "scale(.85)" }, { opacity: 1, transform: "scale(1)" }], { duration: 450, easing: "cubic-bezier(.2,.9,.3,1.3)" });
    feiern(z, 0.6);
  } else {
    k_fertigMachen(z);
    skipZeigen("Aufdecken ✨", () => z.el.rubbel.aufdecken());
    await z.el.rubbel.fertig;
    skipVerstecken();
    feiern(z, 1);
  }
  await entscheiden(z);
}
function k_fertigMachen(z) {
  const k = z.el;
  k.karte.style.clipPath = "";
  k.karte.getAnimations().forEach((a) => a.cancel());
  $$(".walze", k.platz).forEach((w) => w.remove());
}

/* ---------- Goldenes Ticket ---------- */
function goldTicketBauen(z) {
  const buehne = el("div", "gold-buehne");
  const ticket = el("div", "gold-ticket");
  const vorne = el("div", "gold-seite");
  vorne.append(el("div", "gt-stern", "✦✦✦"), el("div", "gt-klein", "Euer"), el("div", "gt-gross", "GOLDENES TICKET"), el("div", "gt-klein", "Date-Lostopf · ♥"));
  const hinten = el("div", "gold-seite rueck");
  hinten.append(el("div", "gt-gross", "♥"), el("div", "gt-klein", z.bonus ? z.bonus.titel : ""));
  ticket.append(vorne, hinten);
  buehne.append(ticket);
  return { buehne, ticket };
}
function goldKulisse(sofort) {
  const schein = el("div", "gold-schein");
  const strahlen = el("div", "strahlen");
  show.append(schein, strahlen);
  if (sofort) strahlenDrehen(schein, strahlen);
  return { schein, strahlen };
}
function strahlenDrehen(schein, strahlen) {
  schein.style.opacity = "1";
  strahlen.style.opacity = "1";
  strahlen.style.transform = "scale(1) rotate(60deg)";
  strahlen.getAnimations().forEach((a) => a.cancel());
  schein.getAnimations().forEach((a) => a.cancel());
  strahlen.animate([{ transform: "scale(1) rotate(60deg)" }, { transform: "scale(1) rotate(420deg)" }], { duration: 45000, iterations: Infinity });
  schein.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0.7, transform: "scale(1.08)" }], { duration: 1600, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
}
async function autoGold(z) {
  vorhang.classList.add("schwarz", "sichtbar");
  dunkel.style.opacity = "1";
  Klang.gong();
  Haptik([40, 60, 90]);
  await warte(450);
  const { schein, strahlen } = goldKulisse(false);
  animiere(schein, [{ opacity: 0, transform: "scale(.3)" }, { opacity: 1, transform: "scale(1)" }], { duration: 900, easing: "ease-out" });
  const intro = animiere(strahlen, [{ opacity: 0, transform: "scale(.2) rotate(0deg)" }, { opacity: 1, transform: "scale(1) rotate(60deg)" }], { duration: 1800, easing: "cubic-bezier(.2,.8,.2,1)" });
  intro.finished.then(() => strahlenDrehen(schein, strahlen), () => {});
  const { buehne, ticket } = goldTicketBauen(z);
  show.append(buehne);
  z.el.ticket = ticket; z.el.buehne = buehne; z.el.schein = schein; z.el.strahlen = strahlen;
  Effekte.goldstaub(6500);
  const dreh = animiere(ticket, [
    { transform: "translateZ(-2400px) rotateY(0deg) rotateX(25deg)" },
    { transform: "translateZ(0px) rotateY(1080deg) rotateX(0deg)" },
  ], { duration: 2700, easing: "cubic-bezier(.12,.72,.22,1)" });
  await warte(1700);
  Klang.glitzer();
  await fertig(dreh);
  Haptik(30);
  schweben(ticket);
  const t = textBlock("calc(42% + min(84vw, 360px) * .25 + 26px)");
  z.el.text = t;
  const d = buchstaben(t.gross, z.bonus ? z.bonus.titel : "Goldenes Ticket!", 55);
  t.gross.style.color = "#f4cf86";
  t.gross.style.textShadow = "0 0 24px rgba(244,207,134,.6)";
  await warte(d);
  t.klein.textContent = z.bonus ? z.bonus.text : "";
  animiere(t.klein, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 500 });
  await warte(500);
}
function schweben(ticket) {
  ticket.animate([
    { transform: "translateZ(0) rotateY(1080deg) rotateX(0deg) translateY(0)" },
    { transform: "translateZ(0) rotateY(1092deg) rotateX(7deg) translateY(-8px)" },
  ], { duration: 2300, direction: "alternate", iterations: Infinity, easing: "ease-in-out" });
}
async function zeigGold(z) {
  if (z.uebersprungen) {
    showLeeren("gold").classList.add("sichtbar");
    goldKulisse(true);
    Kugel.nimmLos();
    const k = karteBauen(z);
    z.el = k;
    show.append(k.platz);
    einpassen(k.platz);
    animiere(k.karte, [{ opacity: 0, transform: "scale(.8)" }, { opacity: 1, transform: "scale(1)" }], { duration: 500, easing: "cubic-bezier(.2,.9,.3,1.3)" });
    feiern(z, 0.7);
    return entscheiden(z);
  }
  await knopfUnten("Ticket einlösen ✨", "knopf-gold");
  // Ticket verschwindet nach oben, Karte erscheint
  z.el.ticket.getAnimations().forEach((a) => a.cancel());
  animiere(z.el.buehne, [{ transform: "none", opacity: 1 }, { transform: "translateY(-60vh) scale(.4) rotate(-12deg)", opacity: 0 }], { duration: 650, easing: "cubic-bezier(.5,0,.8,.4)" });
  animiere(z.el.text.b, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 });
  animiere(z.el.strahlen, [{ opacity: 1 }, { opacity: 0.45 }], { duration: 700 });
  Klang.woosh();
  await schlaf(450);
  const k = karteBauen(z, { rubbel: true });
  show.append(k.platz);
  einpassen(k.platz);
  const rub = Rubbel(k.rubbelCanvas, { gold: true });
  animiere(k.karte, [{ opacity: 0, transform: "scale(.3) rotate(-8deg)" }, { opacity: 1, transform: "scale(1) rotate(0)" }], { duration: 650, easing: "cubic-bezier(.2,.9,.3,1.25)" });
  Klang.plopp();
  z.el = { ...z.el, ...k };
  skipZeigen("Aufdecken ✨", () => rub.aufdecken());
  await rub.fertig;
  skipVerstecken();
  feiern(z, 1);
  await entscheiden(z);
}

/* ---------- Mystery-Los ---------- */
function umschlagBauen() {
  const u = el("div", "umschlag");
  u.append(el("div", "koerper"), el("div", "klappe"), el("div", "siegel", "?"));
  return u;
}
const MYSTERY_TEXT = "Nur wer gezogen hat, darf heimlich hineinschauen – und plant das Date als Überraschung. Der andere: Augen zu! 🙈";
async function autoMystery(z) {
  vorhang.style.background = "radial-gradient(ellipse at 50% 40%, rgba(64,22,96,.94), rgba(6,0,14,.98))";
  vorhang.classList.add("sichtbar");
  Klang.mystery();
  Haptik([30, 80, 30]);
  Kugel.nimmLos();
  const u = umschlagBauen();
  show.append(u);
  z.el.umschlag = u;
  Effekte.goldstaub(4000, ["#d9b8ff", "#b48cff", "#ffffff", "#f6bccb"]);
  const fall = animiere(u, [
    { transform: "translate(-50%, -150vh) rotate(-25deg)" },
    { transform: "translate(-50%, -50%) rotate(0deg)" },
  ], { duration: 1100, easing: "cubic-bezier(.3,1.35,.5,1)" });
  await fertig(fall);
  fall.cancel();
  u.classList.add("wackeln");
  const t = textBlock("calc(42% + min(78vw, 320px) * .32 + 30px)");
  z.el.text = t;
  t.gross.style.color = "#d9b8ff";
  t.gross.style.textShadow = "0 0 24px rgba(180,140,255,.6)";
  await warte(buchstaben(t.gross, "Mystery-Los!", 60));
  t.klein.textContent = MYSTERY_TEXT;
  animiere(t.klein, [{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
  await warte(400);
}
async function zeigMystery(z) {
  if (z.uebersprungen) {
    showLeeren("mystery").classList.add("sichtbar");
    Kugel.nimmLos();
    const u = umschlagBauen();
    u.classList.add("wackeln");
    show.append(u);
    const t = textBlock("calc(42% + min(78vw, 320px) * .32 + 30px)");
    t.gross.textContent = "Mystery-Los!";
    t.gross.style.color = "#d9b8ff";
    t.klein.textContent = MYSTERY_TEXT;
    z.el = { umschlag: u, text: t };
  }
  await knopfUnten("Ich schaue heimlich 🤫");
  const u = z.el.umschlag;
  u.classList.remove("wackeln");
  u.classList.add("offen");
  Klang.papier();
  animiere(z.el.text.b, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 });
  await schlaf(750);
  animiere(u, [{ transform: "translate(-50%, -50%)", opacity: 1 }, { transform: "translate(-50%, 10%) scale(.8)", opacity: 0 }], { duration: 500 });
  const k = karteBauen({ ...z, art: "normal" });
  k.karte.querySelector(".kopfzeile").textContent = "Psst … nur für dich";
  show.append(k.platz);
  einpassen(k.platz);
  animiere(k.karte, [{ opacity: 0, transform: "translateY(80px) scale(.6)" }, { opacity: 1, transform: "none" }], { duration: 600, easing: "cubic-bezier(.2,.9,.3,1.2)" });
  Klang.glitzer();
  await knopfUnten("Gesehen – verstecken 🤐", "knopf-leise");
  const weg = animiere(k.karte, [{ transform: "rotateY(0)" }, { transform: "rotateY(90deg)" }], { duration: 260, easing: "ease-in" });
  await weg.finished;
  k.platz.remove();
  const g = karteBauen(z, { geheim: true });
  z.el = g;
  show.append(g.platz);
  einpassen(g.platz);
  animiere(g.karte, [{ transform: "rotateY(-90deg)" }, { transform: "rotateY(0)" }], { duration: 300, easing: "ease-out" });
  feiern(z, 0.5);
  await entscheiden(z);
}

/* ---------- Joker ---------- */
function jokerBauen() {
  const j = el("div", "joker-karte");
  j.append(el("div", "jk-ecke ol", "J\n♥"), el("div", "jk-mitte", "🃏"), el("div", "jk-wort", "JOKER"), el("div", "jk-ecke ur", "J\n♥"));
  $$(".jk-ecke", j).forEach((e) => (e.style.whiteSpace = "pre"));
  return j;
}
async function autoJoker(z) {
  vorhang.classList.add("sichtbar");
  Klang.joker();
  Haptik([20, 40, 20, 40]);
  Kugel.nimmLos();
  const j = jokerBauen();
  show.append(j);
  z.el.joker = j;
  const dreh = animiere(j, [
    { transform: "scale(.1) rotate(-540deg)", opacity: 0 },
    { transform: "scale(1.1) rotate(10deg)", opacity: 1, offset: 0.8 },
    { transform: "scale(1) rotate(0deg)", opacity: 1 },
  ], { duration: 1200, easing: "cubic-bezier(.2,.8,.3,1)" });
  await fertig(dreh);
  Effekte.herzRegen(window.innerWidth / 2, window.innerHeight * 0.4, 18);
  const t = textBlock("calc(40% + min(52vw, 210px) * .725 + 24px)");
  z.el.text = t;
  t.gross.style.color = "#f6bccb";
  await warte(buchstaben(t.gross, "Joker!", 70));
  t.klein.textContent = "Zwei Lose auf einmal – ihr sucht euch eins aus.";
  animiere(t.klein, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
  await warte(400);
}
async function zeigJoker(z) {
  if (z.uebersprungen) {
    showLeeren().classList.add("sichtbar");
    Kugel.nimmLos();
    const j = jokerBauen();
    show.append(j);
    const t = textBlock("calc(40% + min(52vw, 210px) * .725 + 24px)");
    t.gross.textContent = "Joker!";
    t.gross.style.color = "#f6bccb";
    t.klein.textContent = "Zwei Lose auf einmal – ihr sucht euch eins aus.";
    z.el = { joker: j, text: t };
  }
  await knopfUnten("Zeig her! 🃏");
  animiere(z.el.joker, [{ transform: "none", opacity: 1 }, { transform: "translateY(-70vh) rotate(25deg)", opacity: 0 }], { duration: 500, easing: "ease-in" });
  animiere(z.el.text.b, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 });
  Klang.woosh();
  await schlaf(400);
  const platz = el("div", "karten-platz");
  platz.append(el("div", "wahl-kopf", "Welches nehmt ihr?"));
  const liste = el("div", "wahl-liste");
  platz.append(liste);
  show.append(platz);
  const gewaehlt = await new Promise((res) => {
    setTimeout(() => einpassen(platz), 0);
    z.auswahl.forEach((idee, n) => {
      const b = el("button", "wahl-karte erscheinen");
      b.type = "button";
      b.style.animationDelay = `${n * 180}ms`;
      ideeBlock(idee, b);
      b.addEventListener("click", () => res({ idee, b }), { once: true });
      liste.append(b);
    });
  });
  Klang.herz();
  for (const b of $$(".wahl-karte", liste)) if (b !== gewaehlt.b) animiere(b, [{ opacity: 1 }, { opacity: 0, transform: "scale(.9)" }], { duration: 300 });
  await schlaf(350);
  platz.remove();
  z.ideen = [gewaehlt.idee];
  const k = karteBauen(z);
  z.el = k;
  show.append(k.platz);
  einpassen(k.platz);
  animiere(k.karte, [{ opacity: 0, transform: "scale(.85)" }, { opacity: 1, transform: "scale(1)" }], { duration: 450, easing: "cubic-bezier(.2,.9,.3,1.3)" });
  feiern(z, 0.8);
  await entscheiden(z);
}

/* ---------- Feiern & Entscheiden ---------- */
function feiern(z, staerke = 1) {
  const gold = z.art === "gold";
  Effekte.konfetti({ gold, herzen: true, menge: staerke });
  if (gold) Effekte.goldstaub(3500);
  Klang.jubel(gold);
  Haptik([30, 50, 30, 50, 70]);
}

function eintraegeFuer(z) {
  const datum = heuteText();
  let bonus = null;
  if (z.art === "gold" && z.bonus) {
    if (z.bonus.art === "doppel") bonus = "Doppel-Los: " + z.ideen.map((i) => i.titel).join(" & ");
    else if (z.bonus.art === "premium") bonus = "Premium-Date aus dem Schatzkästchen";
    else bonus = `${z.bonus.titel} – ${z.bonus.text}`;
  }
  return z.ideen.map((i) => ({ idee_id: i.id, titel: i.titel, art: z.art, bonus, datum }));
}

function entscheiden(z) {
  const k = z.el;
  k.aktionen.style.visibility = "visible";
  animiere(k.aktionen, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 450, delay: 350, fill: "both" });
  return new Promise((fertigRes) => {
    k.ja.addEventListener("click", async function klick() {
      Klang.start();
      k.ja.disabled = k.nein.disabled = true;
      k.ja.textContent = "Wird eingetragen …";
      try {
        const res = await Speicher.eintragen(eintraegeFuer(z));
        if (res && res.status && res.status !== "ok") throw new Error(res.status);
      } catch (e) {
        console.error(e);
        toast("Hat nicht geklappt – keine Verbindung? Bitte nochmal tippen.", 4000);
        k.ja.disabled = k.nein.disabled = false;
        k.ja.textContent = "Machen wir! 💕";
        return;
      }
      k.ja.removeEventListener("click", klick);
      for (const e of eintraegeFuer(z)) if (!Z.erlebt.some((x) => x.idee_id === e.idee_id)) Z.erlebt.push({ ...e, erstellt: new Date().toISOString() });
      Klang.herz();
      Haptik([40, 30, 40]);
      const kr = k.karte.getBoundingClientRect();
      Effekte.herzRegen(kr.left + kr.width / 2, kr.top + kr.height / 2, 30);
      const tab = $('.tab[data-ansicht="ansichtErlebt"]').getBoundingClientRect();
      const dx = tab.left + tab.width / 2 - (kr.left + kr.width / 2);
      const dy = tab.top + tab.height / 2 - (kr.top + kr.height / 2);
      animiere(k.aktionen, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 });
      animiere(k.karte, [
        { transform: "none", opacity: 1 },
        { transform: `translate(${dx * 0.3}px, ${dy * 0.3 - 40}px) scale(.7) rotate(-6deg)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${dx}px, ${dy}px) scale(.06) rotate(10deg)`, opacity: 0.2 },
      ], { duration: 900, easing: "cubic-bezier(.5,0,.6,1)" });
      toast("Eingetragen! Viel Spaß bei eurem Date 💕");
      Kugel.genommenesEntfernen();
      await schlaf(750);
      const tb = $('.tab[data-ansicht="ansichtErlebt"]');
      tb.animate([{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 450 });
      await showEnde();
      fertigRes();
      if (Speicher.online) neuLaden(true);
    });
    k.nein.addEventListener("click", async () => {
      Klang.start();
      Klang.woosh();
      k.ja.disabled = k.nein.disabled = true;
      const kr = k.karte.getBoundingClientRect();
      const h = Kugel.hals();
      animiere(k.aktionen, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 });
      animiere(k.karte, [
        { transform: "none", opacity: 1 },
        { transform: `translate(${h.x - (kr.left + kr.width / 2)}px, ${h.y - (kr.top + kr.height / 2)}px) scale(.05) rotate(-200deg)`, opacity: 0.3 },
      ], { duration: 800, easing: "cubic-bezier(.6,0,.4,1)" });
      if (vorhang) vorhang.classList.remove("sichtbar");
      dunkel.style.transition = "opacity .6s"; dunkel.style.opacity = "0";
      await schlaf(780);
      Kugel.losZurueck();
      Klang.plopp();
      await showEnde();
      fertigRes();
    }, { once: true });
  });
}

/* ---------------------------------------------------------
   12. Oberfläche: Zähler, Filter, Tabs, Erlebt-Liste
   --------------------------------------------------------- */
function aktualisieren() {
  const topf = topfLose();
  const pass = passendeLose();
  Kugel.setzeAnzahl(topf.length, !Z.geladen);
  Z.geladen = true;
  const zaehler = $("#zaehler");
  if (!topf.length) zaehler.innerHTML = "Der Topf ist leer 💌";
  else if (filterAktiv()) zaehler.innerHTML = `<b>${pass.length}</b> von ${topf.length} Losen passen`;
  else zaehler.innerHTML = `Noch <b>${topf.length}</b> ${topf.length === 1 ? "Los" : "Lose"} im Topf`;

  if (Z.phase === "bereit") {
    ziehBtn.disabled = pass.length === 0;
    if (!topf.length) { ziehText.textContent = "Topf leer"; hinweisSetzen("Alle Ideen erlebt! Werft unter ✍️ Einwerfen neue Lose ein 💌"); }
    else if (!pass.length) { ziehText.textContent = "Kein Los"; hinweisSetzen("Kein Los passt zu diesen Filtern – lockert sie ein bisschen.", true); }
    else { ziehText.textContent = "Gedrückt halten"; hinweisSetzen("Halte den Knopf, um die Trommel aufzuladen"); }
  }
  erlebtZeichnen();
}

$$("#filter .chip").forEach((c) => c.addEventListener("click", () => {
  if (Z.phase === "show") return;
  const f = c.dataset.filter;
  Z.filter[f] = !Z.filter[f];
  c.classList.toggle("aktiv", Z.filter[f]);
  Klang.start(); Klang.klick();
  aktualisieren();
}));
$$("#filter .seg").forEach((s) => s.addEventListener("click", () => {
  if (Z.phase === "show") return;
  Z.filter.ort = s.dataset.ort;
  $$("#filter .seg").forEach((x) => x.classList.toggle("aktiv", x === s));
  Klang.start(); Klang.klick();
  aktualisieren();
}));

function ansichtWechseln(ziel) {
  $$(".tab").forEach((x) => x.classList.toggle("aktiv", x.dataset.ansicht === ziel));
  $$(".ansicht").forEach((a) => a.classList.toggle("aktiv", a.id === ziel));
  Kugel.aktiv = ziel === "ansichtTopf";
  if (Kugel.aktiv) Kugel.groesse();
  window.scrollTo(0, 0);
}
$$(".tab").forEach((t) => t.addEventListener("click", () => {
  if (Z.phase === "show" || einwurfLaeuft) return;
  ansichtWechseln(t.dataset.ansicht);
}));

const ART_ABZEICHEN = { gold: "🌟 Goldenes Ticket", mystery: "🤫 Mystery-Los", joker: "🃏 Joker" };
function erlebtZeichnen() {
  const liste = $("#erlebtListe");
  liste.innerHTML = "";
  const n = Z.erlebt.length;
  $("#erlebtZahl").textContent = n ? String(n) : "";
  $("#erlebtUnter").textContent = n ? (n === 1 ? "Euer erstes gemeinsames Abenteuer 💕" : `${n} gemeinsame Abenteuer 💕`) : "";
  $("#demoHinweis").hidden = Speicher.online;
  if (!n) {
    const li = el("li", "leer");
    li.append(el("span", "", "💌"), document.createTextNode("Hier sammeln sich eure erlebten Dates."), el("br"), document.createTextNode("Zieht euer erstes Los!"));
    liste.append(li);
    return;
  }
  const sortiert = Z.erlebt.slice().sort((a, b) => String(b.datum).localeCompare(String(a.datum)) || String(b.erstellt || "").localeCompare(String(a.erstellt || "")));
  for (const e of sortiert) {
    const li = el("li", "erlebt-eintrag" + (e.art === "gold" ? " gold" : ""));
    li.append(el("div", "erlebt-datum", datumSchoen(e.datum)));
    const name = el("div", "erlebt-name");
    if (e.art === "mystery") {
      const s = el("span", "geheim", e.titel);
      s.title = "Tippen zum Aufdecken";
      s.addEventListener("click", () => s.classList.toggle("offen"));
      name.append(s);
    } else name.textContent = e.titel;
    li.append(name);
    if (e.bonus) li.append(el("div", "erlebt-bonus", e.bonus));
    if (ART_ABZEICHEN[e.art]) li.append(el("span", "erlebt-abzeichen", ART_ABZEICHEN[e.art]));
    const zb = el("button", "zurueck-btn", "↩");
    zb.type = "button";
    zb.title = "Zurück in den Topf legen";
    zb.setAttribute("aria-label", `„${e.titel}“ zurück in den Topf legen`);
    zb.addEventListener("click", async () => {
      if (!confirm(`„${e.titel}“ wieder in den Topf legen?`)) return;
      try {
        const res = await Speicher.zuruecklegen(e.idee_id);
        if (res && res.status && res.status !== "ok") throw new Error(res.status);
        Z.erlebt = Z.erlebt.filter((x) => x.idee_id !== e.idee_id);
        toast("Wieder im Topf 🎟️");
        aktualisieren();
      } catch (err) {
        console.error(err);
        toast("Hat nicht geklappt – keine Verbindung?");
      }
    });
    li.append(zb);
    liste.append(li);
  }
}

/* ---------------------------------------------------------
   12b. Lose einwerfen & verwalten
   --------------------------------------------------------- */
let einwurfLaeuft = false;
const form = $("#ideeForm");
$("#vonEr").textContent = `Von ${NAMEN_.er}`;
$("#vonSie").textContent = `Von ${NAMEN_.sie}`;

// Auswahl-Knöpfe (nur einer pro Gruppe; Kosten und "Wer" dürfen auch leer bleiben)
$$(".segment.wahl").forEach((gruppe) => {
  $$(".seg", gruppe).forEach((b) => b.addEventListener("click", () => {
    const abwaehlbar = gruppe.dataset.feld !== "ort";
    const an = abwaehlbar && b.classList.contains("aktiv") ? null : b;
    $$(".seg", gruppe).forEach((x) => x.classList.toggle("aktiv", x === an));
    Klang.klick();
  }));
});
$$("[data-schalter]", form).forEach((c) => c.addEventListener("click", () => {
  c.classList.toggle("aktiv");
  Klang.klick();
}));
const wahlWert = (feld) => { const b = $(`.segment.wahl[data-feld="${feld}"] .seg.aktiv`, form); return b ? b.dataset.wert : ""; };
const schalterAn = (name) => $(`[data-schalter="${name}"]`, form).classList.contains("aktiv");

function formZuruecksetzen() {
  form.reset();
  $$(".segment.wahl", form).forEach((g) => $$(".seg", g).forEach((x) => {
    x.classList.toggle("aktiv", g.dataset.feld === "ort" && x.dataset.wert === "egal");
  }));
  $$("[data-schalter]", form).forEach((c) => c.classList.remove("aktiv"));
  $("#formFehler").textContent = "";
  $$(".feld.fehlt", form).forEach((f) => f.classList.remove("fehlt"));
}
$("#fTitel").addEventListener("input", () => {
  $("#fTitel").closest(".feld").classList.remove("fehlt");
  $("#formFehler").textContent = "";
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  Klang.start();
  if (einwurfLaeuft || Z.phase !== "bereit") return;
  const titel = $("#fTitel").value.trim().replace(/\s+/g, " ");
  if (!titel) {
    $("#fTitel").closest(".feld").classList.add("fehlt");
    $("#formFehler").textContent = "Bitte gebt dem Los einen Titel.";
    $("#fTitel").focus();
    Haptik([40, 40, 40]);
    return;
  }
  const idee = {
    titel,
    beschreibung: $("#fText").value.trim(),
    kosten: wahlWert("kosten"),
    dauer: $("#fDauer").value.trim(),
    ort: wahlWert("ort") || "egal",
    spontan: schalterAn("spontan"),
    von: wahlWert("von"),
    premium: schalterAn("premium"),
  };
  const btn = $("#einwerfenBtn");
  const btnText = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Wird eingeworfen …";
  einwurfLaeuft = true;
  try {
    const res = await Speicher.einwerfen(idee);
    if (!res || res.status !== "ok") {
      if (res && res.status === "falsch") { Speicher.vergessen(); schlossZeigen("eingabe", "Bitte den Code neu eingeben."); }
      throw new Error(res ? res.status : "keine Antwort");
    }
    Z.appIdeen.push({ ...idee, id: res.id });
    formZuruecksetzen();
    if (document.activeElement) document.activeElement.blur();
    if (!$("#loseListe").hidden) loseZeichnen();
    if (idee.premium) {
      Klang.glitzer();
      Effekte.goldstaub(1500);
      Haptik(20);
      toast("Ins Schatzkästchen gelegt ✨ Nur mit dem Goldenen Ticket zu ziehen.", 3600);
    } else {
      await losEinwerfenAnimation();
      toast(`„${titel}“ liegt jetzt im Topf 💌`);
    }
  } catch (err) {
    console.error(err);
    $("#formFehler").textContent = "Das hat nicht geklappt – keine Verbindung? Eure Eingabe ist noch da.";
  } finally {
    einwurfLaeuft = false;
    btn.disabled = false;
    btn.textContent = btnText;
  }
});

/* Das Los rollt sich zusammen, fliegt in die Kugel und fällt hinein */
async function losEinwerfenAnimation() {
  const knopf = $("#einwerfenBtn").getBoundingClientRect();
  const startX = knopf.left + knopf.width / 2;
  const startY = Math.max(80, Math.min(knopf.top + knopf.height / 2, innerHeight - 90));
  ansichtWechseln("ansichtTopf");
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const hals = Kugel.hals();
  const rolle = el("div", "flug-rolle");
  rolle.append(el("span", "band"));
  $("#show").append(rolle);
  Klang.papier();
  Haptik(15);
  const bogenX = (startX + hals.x) / 2 + 40;
  const bogenY = Math.max(70, hals.y - 120);
  const flug = rolle.animate([
    { transform: `translate(${startX}px, ${startY}px) rotate(0deg) scale(.6, .6)`, opacity: 0, easing: "cubic-bezier(.3,.7,.4,1)" },
    { transform: `translate(${startX}px, ${startY - 40}px) rotate(-10deg) scale(.9, .9)`, opacity: 1, offset: 0.15, easing: "cubic-bezier(.35,0,.6,1)" },
    { transform: `translate(${bogenX}px, ${bogenY}px) rotate(-180deg) scale(.7, .7)`, offset: 0.55, easing: "cubic-bezier(.45,0,.8,.5)" },
    { transform: `translate(${hals.x}px, ${hals.y - 30}px) rotate(-270deg) scale(.42, .42)`, offset: 0.82, easing: "cubic-bezier(.5,0,1,1)" },
    { transform: `translate(${hals.x}px, ${hals.y + 25}px) rotate(-270deg) scale(.22, .22)`, opacity: 0 },
  ], { duration: 1500, fill: "forwards" });
  setTimeout(() => Klang.woosh(), 300);
  try { await flug.finished; } catch (e) { /* egal */ }
  rolle.remove();
  Klang.plopp();
  Haptik(25);
  aktualisieren();
}

/* Spoiler-Liste aller Lose */
$("#loseZeigen").addEventListener("click", () => {
  const box = $("#loseListe");
  box.hidden = !box.hidden;
  $("#loseZeigen").textContent = box.hidden ? "🙈 Alle Lose ansehen (Spoiler!)" : "🙉 Liste wieder verstecken";
  if (!box.hidden) loseZeichnen();
});

const ORT_TEXT = { drinnen: "🏠 drinnen", "draußen": "🌳 draußen" };
function loseZeichnen() {
  const box = $("#loseListe");
  box.innerHTML = "";
  const gruppen = [
    ["🎟️ Im Topf", topfLose()],
    ["✨ Schatzkästchen", premiumVerfuegbar()],
  ];
  for (const [name, lose] of gruppen) {
    const g = el("div", "lose-gruppe");
    g.append(el("h3", "", `${name} (${lose.length})`));
    const ul = el("ul");
    if (!lose.length) ul.append(el("li", "los-zeile leer", "Noch leer"));
    const sortiert = lose.slice().reverse().sort((a, b) => (b.app ? 1 : 0) - (a.app ? 1 : 0));
    for (const i of sortiert) {
      const li = el("li", "los-zeile");
      const b = el("b", "", i.titel);
      if (i.app) b.append(el("span", "neu", "eingeworfen"));
      li.append(b);
      const meta = [i.kosten === "kostenlos" ? "gratis" : i.kosten, i.dauer, ORT_TEXT[i.ort], i.spontan ? "⚡ spontan" : "",
        i.von === "er" ? `von ${NAMEN_.er}` : i.von === "sie" ? `von ${NAMEN_.sie}` : ""].filter(Boolean).join(" · ");
      if (meta) li.append(el("small", "", meta));
      const weg = el("button", "zurueck-btn", "🗑");
      weg.type = "button";
      weg.title = "Aus dem Topf nehmen";
      weg.setAttribute("aria-label", `„${i.titel}“ aus dem Topf nehmen`);
      weg.addEventListener("click", async () => {
        if (!confirm(`„${i.titel}“ aus dem Topf nehmen?`)) return;
        weg.disabled = true;
        try {
          const res = await Speicher.entfernen(i.id);
          if (res && res.status && res.status !== "ok") throw new Error(res.status);
          if (i.app) Z.appIdeen = Z.appIdeen.filter((x) => String(x.id) !== i.id);
          else if (!Z.entfernt.includes(i.id)) Z.entfernt.push(i.id);
          toast("Los herausgenommen");
          aktualisieren();
          loseZeichnen();
        } catch (err) {
          console.error(err);
          weg.disabled = false;
          toast("Hat nicht geklappt – keine Verbindung?");
        }
      });
      li.append(weg);
      ul.append(li);
    }
    g.append(ul);
    box.append(g);
  }
}

/* Ton-Knopf */
const tonBtn = $("#tonBtn");
function tonAnzeigen() {
  tonBtn.classList.toggle("stumm", Klang.stumm);
  tonBtn.setAttribute("aria-label", Klang.stumm ? "Ton einschalten" : "Ton ausschalten");
  tonBtn.setAttribute("aria-pressed", String(Klang.stumm));
}
tonBtn.addEventListener("click", () => {
  Klang.start();
  Klang.setStumm(!Klang.stumm);
  tonAnzeigen();
  if (!Klang.stumm) Klang.herz();
});
tonAnzeigen();

/* Audio auf dem iPhone beim ersten Tippen freischalten */
["touchend", "click", "keydown"].forEach((ev) => document.addEventListener(ev, () => Klang.start(), { passive: true }));

/* ---------------------------------------------------------
   13. Schloss (gemeinsamer Code)
   --------------------------------------------------------- */
const schloss = $("#schloss");
let schlossModus = "eingabe";
function schlossZeigen(modus, fehler = "") {
  schlossModus = modus;
  schloss.hidden = false;
  const neu = modus === "neu";
  $("#schlossTitel").textContent = neu ? "Willkommen!" : "Unser Lostopf";
  $("#schlossText").textContent = neu
    ? "Legt jetzt euren gemeinsamen Code fest (mindestens 4 Zeichen). Merkt ihn euch gut – ihr braucht ihn auf jedem Handy einmal."
    : "Bitte gebt euren gemeinsamen Code ein.";
  $("#codeEingabe2").hidden = !neu;
  $("#schlossBtn").textContent = neu ? "Code festlegen" : "Öffnen";
  $("#schlossFehler").textContent = fehler;
  $("#codeEingabe").value = "";
  $("#codeEingabe2").value = "";
  setTimeout(() => $("#codeEingabe").focus(), 50);
}
function schlossFehler(text) {
  $("#schlossFehler").textContent = text;
  const k = $(".schloss-karte");
  k.classList.remove("schuetteln");
  void k.offsetWidth;
  k.classList.add("schuetteln");
  Haptik([40, 40, 40]);
}
$("#schlossForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  Klang.start();
  const code = $("#codeEingabe").value.trim();
  const btn = $("#schlossBtn");
  if (!code) return schlossFehler("Bitte einen Code eingeben.");
  btn.disabled = true;
  try {
    if (schlossModus === "neu") {
      if (code.length < 4) return schlossFehler("Der Code braucht mindestens 4 Zeichen.");
      if (code !== $("#codeEingabe2").value.trim()) return schlossFehler("Die beiden Eingaben sind nicht gleich.");
      const r = await Speicher.codeFestlegen(code);
      if (r.status === "schon_gesetzt") return schlossZeigen("eingabe", "Es gibt schon einen Code – bitte diesen eingeben.");
      if (r.status !== "ok") return schlossFehler("Das hat nicht geklappt: " + r.status);
    }
    const res = await Speicher.laden(code);
    if (res.status === "ok") {
      schloss.hidden = true;
      uebernehmen(res);
      aktualisieren();
      Klang.herz();
      toast(schlossModus === "neu" ? "Code gespeichert – willkommen! 💕" : "Willkommen zurück 💕");
    } else if (res.status === "neu") {
      schlossZeigen("neu");
      $("#codeEingabe").value = code;
      setTimeout(() => $("#codeEingabe2").focus(), 80);
    } else if (res.status === "gesperrt") {
      schlossFehler("Zu viele falsche Versuche. Bitte 15 Minuten warten.");
    } else {
      schlossFehler("Falscher Code 🙈");
    }
  } catch (err) {
    console.error(err);
    schlossFehler("Keine Verbindung zum Online-Speicher.");
  } finally {
    btn.disabled = false;
  }
});

/* ---------------------------------------------------------
   14. Laden & Start
   --------------------------------------------------------- */
function uebernehmen(r) {
  Z.erlebt = r.erlebt || [];
  Z.appIdeen = r.ideen || [];
  Z.entfernt = r.entfernt || [];
  if (!$("#loseListe").hidden) loseZeichnen();
}
async function neuLaden(still = false) {
  if (!Speicher.online) {
    const r = await Speicher.laden();
    uebernehmen(r);
    aktualisieren();
    return;
  }
  if (!Speicher.hatCode()) { schlossZeigen("eingabe"); return; }
  try {
    const r = await Speicher.laden();
    if (r.status === "ok") {
      uebernehmen(r);
      if (Z.phase === "bereit") aktualisieren();
    } else if (r.status === "neu") {
      schlossZeigen("neu");
    } else if (r.status === "falsch") {
      Speicher.vergessen();
      schlossZeigen("eingabe", "Der Code wurde geändert – bitte neu eingeben.");
    } else if (r.status === "gesperrt") {
      schlossZeigen("eingabe", "Zu viele falsche Versuche. Bitte 15 Minuten warten.");
    }
  } catch (e) {
    console.error(e);
    const c = Speicher.cache();
    if (c && !still) { uebernehmen(c); aktualisieren(); toast("Offline – ihr seht den zuletzt geladenen Stand."); }
    else if (!still) { aktualisieren(); toast("Keine Verbindung zum Online-Speicher."); }
  }
}

function hintergrundHerzen() {
  const box = $("#herzchen");
  for (let i = 0; i < 10; i++) {
    const s = el("span", "", "♥");
    s.style.left = `${zufall(2, 95)}%`;
    s.style.fontSize = `${zufall(10, 22)}px`;
    s.style.animationDuration = `${zufall(14, 26)}s`;
    s.style.animationDelay = `${-zufall(0, 26)}s`;
    box.append(s);
  }
}

let letzteZeit = 0;
function haupttakt(jetzt) {
  const dt = Math.min(0.033, (jetzt - letzteZeit) / 1000 || 0.016);
  letzteZeit = jetzt;
  ladenTakt(dt);
  Klang.wirbel(Z.trommel);
  Kugel.takt(dt);
  requestAnimationFrame(haupttakt);
}

function start() {
  hintergrundHerzen();
  Kugel.groesse();
  Effekte.groesse();
  window.addEventListener("resize", () => { Kugel.groesse(); Effekte.groesse(); });
  ringFill.style.strokeDasharray = RING;
  ringFill.style.strokeDashoffset = RING;
  aktualisieren();
  requestAnimationFrame(haupttakt);
  neuLaden();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Z.phase === "bereit" && Speicher.online && Speicher.hatCode()) neuLaden(true);
  });
}
start();
