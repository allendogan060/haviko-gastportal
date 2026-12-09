// Haviki: Kontingentanzeige für ai.haviko.de und das Widget (gleiche Darstellung wie in der iOS-App).
// Zwei Balken: "Tageskontingent" (Basis) und "haviko. Plus +100 %" (Plus-Extra, füllt sich erst, wenn der erste voll ist).
// Ohne Plus wird der zweite Balken im Web ausgegraut mit Schloss gezeigt. Darunter ein Countdown bis zum Zurücksetzen.
// Die Zeit kommt vom Server: reset_in (Sekunden ab Antwort), sonst resets_at. Zahlen: base_percent, plus_percent, percent.

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
// In der iOS-App (WebView von haviko. Studio) kein Hinweis auf haviko. Plus (App-Store-Regel 3.1.1), nur der Status.
export const inApp = typeof navigator !== "undefined" && /HavikoStudio/.test(navigator.userAgent || "");
const clamp = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
const LOCK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

// Neue Werte vom Server (Status oder Antwort) übernehmen und den Zeitpunkt des Zurücksetzens festhalten.
export function stampQuota(s, src = s) {
  if (!s || !src) return s;
  const pick = (a, b) => (src[a] !== undefined ? src[a] : src[b]);
  for (const [k, a, b] of [["percent", "percent", "percent"], ["base_percent", "base_percent", "basePercent"], ["plus_percent", "plus_percent", "plusPercent"]]) {
    const v = pick(a, b);
    if (v !== undefined && v !== null) s[k] = v;
  }
  if (s.percent != null) { s.used = s.percent; s.limit = 100; }
  const sec = Number(pick("reset_in", "resetIn"));
  const iso = pick("resets_at", "resetsAt");
  if (iso) s.resets_at = iso;
  if (Number.isFinite(sec) && sec >= 0) s._resetAt = Date.now() + sec * 1000;
  else if (iso && !Number.isNaN(new Date(iso).getTime())) s._resetAt = new Date(iso).getTime();
  return s;
}

export function quotaOf(s) {
  if (!s?.signed_in) return null;
  const pct = clamp(s.percent ?? s.used);
  const plus = !!s.plus;
  let base, extra = null;
  if (s.base_percent != null) { base = clamp(s.base_percent); if (plus) extra = clamp(s.plus_percent); }
  else if (plus) { base = clamp(pct * 2); extra = clamp(pct * 2 - 100); }
  else base = pct;
  const exhausted = pct >= 100 || (plus ? extra >= 100 : base >= 100);
  const clock = s.resets_at && !Number.isNaN(Date.parse(s.resets_at)) ? Date.parse(s.resets_at) : s._resetAt || null;
  return { base, extra, plus, exhausted, globalFull: !!s.global_full, resetAt: s._resetAt || null, clockAt: clock };
}

// "in 20 Min.", "in 3 Std. 20 Min.", "in unter 1 Min."
export function resetIn(at) {
  const ms = (at || 0) - Date.now();
  if (!at || ms <= 0) return "in Kürze";
  if (ms < 60000) return "in unter 1 Min.";
  const min = Math.max(1, Math.round(ms / 60000)), h = Math.floor(min / 60), m = min % 60;
  if (!h) return `in ${m} Min.`;
  return m ? `in ${h} Std. ${m} Min.` : `in ${h} Std.`;
}
export const resetClock = (at) => (at ? new Date(at).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) : "");
export const exhaustedText = (q) => `Dein Kontingent ist aufgebraucht. Wird ${resetIn(q?.resetAt)} zurückgesetzt.`;

function bar(label, pct, cls) {
  const row = el("div", `hvk-qrow${cls ? ` ${cls}` : ""}`);
  const head = el("div", "hvk-qhead");
  head.append(el("span", null, label), el("b", null, `${pct} %`));
  const track = el("div", "hvk-qtrack");
  track.setAttribute("role", "progressbar"); track.setAttribute("aria-label", label);
  track.setAttribute("aria-valuemin", "0"); track.setAttribute("aria-valuemax", "100"); track.setAttribute("aria-valuenow", String(pct));
  track.setAttribute("aria-valuetext", `${pct} Prozent genutzt`);
  const fill = el("span"); fill.style.width = `${pct}%`;
  track.append(fill); row.append(head, track);
  return row;
}

function lockedBar(plusUrl) {
  const row = el("div", "hvk-qrow is-locked");
  const head = el("div", "hvk-qhead");
  const lab = el("span"); lab.innerHTML = LOCK; lab.append(" haviko. Plus +100 %");
  const hint = plusUrl ? el("a", "hvk-qhint", "Mit haviko. Plus") : el("span", "hvk-qhint", "Mit haviko. Plus");
  if (plusUrl) hint.href = plusUrl;
  head.append(lab, hint);
  const track = el("div", "hvk-qtrack");
  track.setAttribute("role", "progressbar"); track.setAttribute("aria-label", "haviko. Plus +100 %, nicht aktiv");
  track.setAttribute("aria-valuemin", "0"); track.setAttribute("aria-valuemax", "100"); track.setAttribute("aria-valuenow", "0");
  track.setAttribute("aria-valuetext", "Mit haviko. Plus verfügbar");
  row.append(head, track);
  return row;
}

// Fertige Anzeige; plusUrl nur im Web für Nutzer ohne Plus (Balken ausgegraut mit Schloss).
export function quotaView(s, { plusUrl = "" } = {}) {
  const q = quotaOf(s);
  const box = el("div", "hvk-quota");
  if (!q) return box;
  box.append(bar("Tageskontingent", q.base));
  if (q.plus) box.append(bar("haviko. Plus +100 %", q.extra ?? 0, "is-plus"));
  else if (!inApp) box.append(lockedBar(plusUrl));
  const r = el("p", "hvk-qreset");
  r.setAttribute("aria-live", "off");
  if (q.globalFull) r.textContent = "Haviki ist heute sehr gefragt. Morgen bin ich wieder für dich da.";
  else {
    r.append(`Wird ${resetIn(q.resetAt)} zurückgesetzt`);
    if (q.clockAt) r.append(" ", el("span", "hvk-qclock", `(um ${resetClock(q.clockAt)} Uhr)`));
  }
  box.append(r);
  return box;
}

// Einmal pro Minute neu zeichnen; ist der Zeitpunkt erreicht, frische Werte holen.
export function quotaTicker(render, refresh, getStatus) {
  let fetching = false;
  return setInterval(async () => {
    const s = getStatus();
    if (s?._resetAt && Date.now() >= s._resetAt && !fetching) {
      fetching = true;
      try { await refresh(); } finally { fetching = false; }
      return;
    }
    render();
  }, 60000);
}
