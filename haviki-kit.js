// Haviki: gemeinsame Bausteine für die Haviki-App (ai.js) und den Assistenten unten rechts (haviki.js), 09.12.2026.
// Symbole (feste SVG-Pfade), Aktionskarten mit Bestätigung, Briefing, Verbindungen, Bewertungen, Speisekarte per Foto,
// Fotos verkleinern (JPEG ohne Metadaten), Chats nach Datum gruppieren. Schnittstelle: HAVIKI_PROTOKOLL.md.
// Sicherheit: Server- und Nutzertext nur über textContent/DOM. innerHTML nur für die festen Symbole in PATHS.
// CSP-tauglich: keine Inline-Stile im Markup (Breiten nur über das CSSOM), keine Inline-Skripte.
import { reasonText } from "./haviki-core.js?v=4";

/* ---------- Symbole ---------- */
export const PATHS = {
  spark: '<path fill="currentColor" stroke="none" d="M12 2.6c.5 3.9 2.6 6.9 6.9 7.6-4.3.8-6.4 3.7-6.9 7.6-.5-3.9-2.6-6.8-6.9-7.6 4.3-.7 6.4-3.7 6.9-7.6z"/><path fill="currentColor" stroke="none" d="M18.6 14.6c.2 1.6 1.1 2.8 2.8 3.1-1.7.3-2.6 1.5-2.8 3.1-.2-1.6-1.1-2.8-2.8-3.1 1.7-.3 2.6-1.5 2.8-3.1z"/>',
  menu: '<path d="M4 8h16M4 16h16"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  newchat: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.9-.9L3 20l1.1-4.5A8.4 8.4 0 1 1 21 11.5z"/>',
  bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  library: '<path d="M4 4h4v16H4zM10 4h4v16h-4z"/><path d="m16 5 3.8-1 3 15.5-3.8 1z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  send: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  retry: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  crown: '<path d="m3 8 4 4 5-7 5 7 4-4-2 11H5z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.2A6.5 6.5 0 0 1 21.5 20"/>',
  text: '<path d="M4 7V5h16v2M9 20h6M12 5v15"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  plan: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h3M8 18h6"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  calendarx: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M10 14l4 4M14 14l-4 4"/>',
  social: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.9-.9L3 20l1.1-4.5A8.4 8.4 0 1 1 21 11.5z"/>',
  food: '<path d="M7 2v20M4 2v6a3 3 0 0 0 6 0V2M17 2c-1.7 0-3 2.2-3 5s1.3 4 3 4v11"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  flow: '<rect x="3" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="16" width="7" height="5" rx="1.5"/><path d="M6.5 8v5.5h11V16"/>',
  learn: '<path d="M22 10 12 5 2 10l10 5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>',
  pin: '<path d="M12 17v5"/><path d="M9 3h6l-1 6 4 3v2H6v-2l4-3z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 9h10M7 12h10M7 15h6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  starfill: '<path fill="currentColor" d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  share: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  store: '<path d="M4 9h16l-1-5H5z"/><path d="M5 9v11h14V9M9 20v-6h6v6"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  tray: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
  bag: '<path d="M6 7h12l1 14H5z"/><path d="M9 7V6a3 3 0 0 1 6 0v1"/>',
  xcircle: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  car: '<path d="M5 17h14M6 17v2M18 17v2"/><path d="M3 13l2-6a2 2 0 0 1 1.9-1.4h10.2A2 2 0 0 1 19 7l2 6v4H3z"/><circle cx="7.5" cy="13.5" r="1"/><circle cx="16.5" cy="13.5" r="1"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.1 3.9M6.6 6.6A17 17 0 0 0 2 12s4 7 10 7a9.8 9.8 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  ticket: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M13 6v2M13 11v2M13 16v2"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  reply: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 5 5v6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17v.5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  chevronr: '<path d="m9 6 6 6-6 6"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  summary: '<path d="M4 6h16M4 12h10M4 18h7"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  more: '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'
};
export function ic(name, size = 18) {
  const s = document.createElement("span"); s.className = "hvk-ic";
  // Nur feste Symbole aus PATHS, nie Modell- oder Nutzertext
  s.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ""}</svg>`;
  return s;
}
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
export function btn(cls, label, icon, text) {
  const b = el("button", cls); b.type = "button";
  if (icon) b.append(ic(icon));
  if (text) b.append(el("span", null, text));
  if (label) { b.setAttribute("aria-label", label); if (!text) b.title = label; }
  return b;
}
export function avatar(cls = "") {
  const a = el("span", `hvk-av ${cls}`); a.setAttribute("aria-hidden", "true");
  const core = el("span", "hvk-core"); core.append(ic("spark", 20));
  a.append(el("span", "hvk-ring"), core);
  return a;
}
// Profilbild oder Initialen (Seitenleiste der App)
export function personAvatar(me, cls = "") {
  const a = el("span", `hvk-pav ${cls}`); a.setAttribute("aria-hidden", "true");
  const initials = String(me?.initials || me?.name || "").trim().split(/\s+/).map((x) => x[0] || "").join("").slice(0, 2).toUpperCase();
  if (me?.avatar) {
    const img = el("img"); img.alt = ""; img.src = me.avatar; img.decoding = "async";
    img.addEventListener("error", () => { a.replaceChildren(initials ? document.createTextNode(initials) : ic("user", 16)); }, { once: true });
    a.append(img);
  } else if (initials) a.textContent = initials;
  else a.append(ic("user", 16));
  return a;
}
export function flash(b, label) {
  const old = [...b.childNodes];
  b.replaceChildren(ic("check"), ...(label ? [el("span", null, label)] : [])); b.disabled = true;
  setTimeout(() => { b.replaceChildren(...old); b.disabled = false; }, 1600);
}
export function spinner() { const s = el("span", "hvk-spin"); s.setAttribute("aria-hidden", "true"); return s; }
// Schalter (Checkbox mit eigener Optik)
export function switchRow(label, checked, onChange, hint, cls = "") {
  const row = el("label", `hvk-mrow ${cls}`.trim()); const cb = el("input"); cb.type = "checkbox"; cb.checked = !!checked; cb.setAttribute("role", "switch");
  cb.addEventListener("change", () => onChange(cb.checked, cb));
  const txt = el("span", "hvk-mrow-t", label); if (hint) txt.append(el("small", null, hint));
  row.append(txt, cb, el("span", "hvk-switch")); return row;
}

/* ---------- Zeit ---------- */
const rtf = new Intl.RelativeTimeFormat("de", { numeric: "auto" });
export const dateText = (iso) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("de-DE", { day: "numeric", month: "short", year: "numeric" }) : "");
export function ago(iso) {
  const s = (Date.parse(iso) - Date.now()) / 1000; const a = Math.abs(s);
  if (!Number.isFinite(s)) return ""; if (a < 60) return "gerade eben";
  if (a < 3600) return rtf.format(Math.round(s / 60), "minute"); if (a < 86400) return rtf.format(Math.round(s / 3600), "hour");
  if (a < 604800) return rtf.format(Math.round(s / 86400), "day"); return dateText(iso);
}
const clock = (iso) => new Date(iso).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
// Chats nach Datum: Angeheftet, Heute, Gestern, Letzte 7 Tage, Älter
export function groupThreads(threads) {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const t0 = start.getTime(), day = 86400000;
  const groups = [["pinned", "Angeheftet"], ["today", "Heute"], ["yesterday", "Gestern"], ["week", "Letzte 7 Tage"], ["older", "Älter"]].map(([key, label]) => ({ key, label, items: [] }));
  const by = Object.fromEntries(groups.map((g) => [g.key, g]));
  threads.forEach((t) => {
    if (t.pinned) { by.pinned.items.push(t); return; }
    const at = Date.parse(t.updated_at || t.created_at || "") || 0;
    by[at >= t0 ? "today" : at >= t0 - day ? "yesterday" : at >= t0 - 6 * day ? "week" : "older"].items.push(t);
  });
  return groups.filter((g) => g.items.length);
}

/* ---------- Fotos: neu als JPEG gezeichnet (ohne Metadaten wie Ort und Gerät), höchstens 1,5 MB ---------- */
const MAX_DATA = 1450 * 1024 * 4 / 3;
async function decodeImage(file) {
  if (window.createImageBitmap) { try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { /* Rückfall */ } }
  const url = URL.createObjectURL(file);
  try { const img = new Image(); img.decoding = "async"; img.src = url; await img.decode(); return img; } finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
}
export async function toJpeg(file, { maxEdge = 1600 } = {}) {
  if (!file || !/^image\//.test(file.type || "image/")) throw new Error("Bitte wähle ein Foto.");
  if (file.size > 30 * 1024 * 1024) throw new Error("Das Foto ist zu groß. Bitte wähle ein kleineres Foto.");
  let img;
  try { img = await decodeImage(file); } catch { throw new Error("Dieses Foto kann nicht geöffnet werden. Bitte wähle ein anderes Foto."); }
  const w = img.width || img.naturalWidth, h = img.height || img.naturalHeight;
  if (!w || !h) throw new Error("Dieses Foto kann nicht geöffnet werden. Bitte wähle ein anderes Foto.");
  let edge = maxEdge, data = "";
  for (let round = 0; round < 3; round++) {
    const scale = Math.min(1, edge / Math.max(w, h));
    const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    let q = 0.86; data = c.toDataURL("image/jpeg", q);
    while (data.length > MAX_DATA && q > 0.5) { q -= 0.12; data = c.toDataURL("image/jpeg", q); }
    if (data.length <= MAX_DATA) break;
    edge = Math.round(edge * 0.75);
  }
  img.close?.();
  if (!data.startsWith("data:image/jpeg;base64,") || data.length > MAX_DATA) throw new Error("Das Foto ist zu groß. Bitte wähle ein kleineres Foto.");
  return data;
}

/* ================================================================
   Aktionen mit Bestätigung (HAVIKI_PROTOKOLL.md 3)
   ================================================================ */
const KIND_ICON = { product_availability: "eyeoff", product_price: "tag", product_description: "text", booking_block: "calendarx", coupon_create: "ticket", menu_import: "list", review_reply: "reply" };
const STATE_TEXT = {
  done: "Erledigt.",
  discarded: "Verworfen. Es wurde nichts geändert.",
  expired: "Dieser Vorschlag ist abgelaufen. Frag Haviki einfach noch einmal.",
  failed: "Das hat nicht geklappt. Es wurde nichts geändert."
};
const STATE_ICON = { done: "check", discarded: "close", expired: "clock", failed: "alert" };
const STATE_LABEL = { done: "Erledigt", discarded: "Verworfen", expired: "Abgelaufen", failed: "Nicht ausgeführt" };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const s = (v, max = 400) => (typeof v === "string" ? v.slice(0, max) : typeof v === "number" && Number.isFinite(v) ? String(v) : "");
const euro = (n) => (Number.isFinite(Number(n)) ? Number(n).toLocaleString("de-DE", { style: "currency", currency: "EUR" }) : "");

// Aktions-IDs aus einem Antworttext (```haviki-Blöcke mit type "action")
export function actionIdsIn(text) {
  const ids = [];
  for (const m of String(text || "").matchAll(/```haviki\s*\n([\s\S]*?)```/g)) {
    try { const b = JSON.parse(m[1]); if (b?.type === "action" && UUID_RE.test(b.id || "")) ids.push(b.id); } catch { /* kein Block */ }
  }
  return ids;
}

// Ein Kit je Ansicht: merkt sich gültige IDs (live aus done.actionIds oder aus haviki_actions_get) und den aktuellen Stand.
export function createActionKit({ client, onDone = null, onError = null } = {}) {
  const valid = new Set();
  const blocks = new Map(); // id -> Block mit aktuellem state/message
  const skips = new Map(); // id -> Set abgewählter index-Werte (menu_import)

  function remember(b) {
    if (!b || !UUID_RE.test(b.id || "")) return;
    blocks.set(b.id, { ...(blocks.get(b.id) || {}), ...b });
    valid.add(b.id);
  }
  function accept(ids, fromText = "") {
    const list = Array.isArray(ids) ? ids.filter((x) => UUID_RE.test(x || "")) : [];
    list.forEach((id) => valid.add(id));
    // Blöcke aus dem Antworttext vormerken (Stand beim Anlegen)
    for (const m of String(fromText || "").matchAll(/```haviki\s*\n([\s\S]*?)```/g)) {
      try { const b = JSON.parse(m[1]); if (b?.type === "action" && valid.has(b.id) && !blocks.has(b.id)) blocks.set(b.id, b); } catch { /* egal */ }
    }
  }
  // Gespeicherte Chats: aktuellen Stand holen (abgelaufen, erledigt ...). Unbekannte IDs bleiben ungültig.
  async function refresh(ids) {
    const list = [...new Set((ids || []).filter((x) => UUID_RE.test(x || "")))];
    if (!list.length) return;
    let fresh = [];
    try { fresh = await client.actionsGet(list); } catch { fresh = []; }
    fresh.forEach(remember);
  }
  function current(b) {
    const k = blocks.get(b.id);
    const merged = k ? { ...b, ...k } : b;
    // Abgelaufen, aber noch als offen gespeichert: als abgelaufen zeigen
    if (merged.state === "pending" && merged.expires_at && Date.parse(merged.expires_at) <= Date.now()) return { ...merged, state: "expired" };
    return merged;
  }

  function render(raw) {
    if (!raw || !UUID_RE.test(raw.id || "") || !valid.has(raw.id)) return null;
    return card(current(raw));
  }

  function card(b) {
    const state = ["pending", "done", "failed", "expired", "discarded"].includes(b.state) ? b.state : "pending";
    const box = el("section", `hvk-act is-${state}`);
    box.dataset.actionId = b.id;
    box.setAttribute("aria-label", s(b.title, 120) || "Vorschlag von Haviki");
    const head = el("div", "hvk-act-head");
    const icon = el("span", "hvk-act-ic"); icon.append(ic(KIND_ICON[b.kind] || "spark", 18));
    const ht = el("div", "hvk-act-ht");
    ht.append(el("strong", null, s(b.title, 120) || "Vorschlag"));
    const sub = el("span", "hvk-act-sub");
    if (b.restaurant?.name) { sub.append(ic("store", 13), document.createTextNode(s(b.restaurant.name, 80))); }
    else sub.textContent = "Vorschlag von Haviki";
    ht.append(sub);
    head.append(icon, ht);
    if (state !== "pending") { const st = el("span", `hvk-act-state is-${state}`); st.append(ic(STATE_ICON[state], 13), document.createTextNode(STATE_LABEL[state])); head.append(st); }
    box.append(head);

    if (state !== "pending") {
      const res = el("div", "hvk-act-result");
      res.append(el("p", null, s(b.message, 600) || (state === "failed" && b.reason ? reasonText(b.reason) : STATE_TEXT[state])));
      if (s(b.summary)) res.append(el("p", "hvk-act-was", s(b.summary, 300)));
      box.append(res);
      return box;
    }

    if (s(b.summary)) box.append(el("p", "hvk-act-sum", s(b.summary, 600)));
    const changes = Array.isArray(b.changes) ? b.changes.slice(0, 12).filter((c) => c && (s(c.label) || s(c.to))) : [];
    if (changes.length) {
      const list = el("dl", "hvk-act-changes");
      changes.forEach((c) => {
        const row = el("div", "hvk-act-row");
        const dd = el("dd");
        if (s(c.from)) { dd.append(el("span", "hvk-act-from", s(c.from, 200)), ic("arrow", 14)); }
        dd.append(el("span", "hvk-act-to", s(c.to, 300)));
        row.append(el("dt", null, s(c.label, 60)), dd); list.append(row);
      });
      box.append(list);
    }
    // Speisekarte: Gerichte einzeln abwählbar
    let picked = null;
    const items = b.kind === "menu_import" && Array.isArray(b.items) ? b.items.slice(0, 60).filter((x) => x && Number.isInteger(x.index) && s(x.name)) : [];
    if (items.length) {
      if (!skips.has(b.id)) skips.set(b.id, new Set(items.filter((x) => x.duplicate).map((x) => x.index)));
      picked = skips.get(b.id);
      const wrap = el("div", "hvk-act-items");
      const bar = el("div", "hvk-act-ibar");
      const count = el("span", "hvk-act-count");
      const all = btn("hvk-linkbtn", null, null, "Alle auswählen");
      bar.append(count, all);
      const ul = el("ul");
      const boxes = [];
      items.forEach((it) => {
        const li = el("li"); const lab = el("label");
        const cb = el("input"); cb.type = "checkbox"; cb.checked = !picked.has(it.index);
        cb.addEventListener("change", () => { if (cb.checked) picked.delete(it.index); else picked.add(it.index); sync(); });
        boxes.push([cb, it.index]);
        const t = el("span", "hvk-act-it");
        const nm = el("b", null, s(it.name, 120));
        const meta = el("span", "hvk-act-meta");
        if (s(it.category)) meta.append(el("span", null, s(it.category, 60)));
        if (it.new_category) meta.append(el("em", "hvk-badge", "Neue Kategorie"));
        if (it.duplicate) meta.append(el("em", "hvk-badge is-warn", "Schon vorhanden"));
        t.append(nm); if (s(it.description)) t.append(el("small", null, s(it.description, 200))); if (meta.childNodes.length) t.append(meta);
        lab.append(cb, t, el("span", "hvk-act-price", s(it.price, 30) || euro(it.price_value)));
        li.append(lab); ul.append(li);
      });
      wrap.append(bar, ul); box.append(wrap);
      const sync = () => {
        const n = items.length - picked.size;
        count.textContent = `${n} von ${items.length} ausgewählt`;
        all.lastChild.textContent = picked.size ? "Alle auswählen" : "Keine auswählen";
        if (confirmBtn) confirmBtn.disabled = n === 0;
      };
      all.addEventListener("click", () => {
        const none = picked.size === 0;
        boxes.forEach(([cb, i]) => { cb.checked = !none; if (none) picked.add(i); else picked.delete(i); });
        sync();
      });
      queueMicrotask(sync);
    }
    if (s(b.note)) { const n = el("p", "hvk-act-note"); n.append(ic("info", 15), el("span", null, s(b.note, 400))); box.append(n); }

    const foot = el("div", "hvk-act-foot");
    const msg = el("p", "hvk-act-msg"); msg.setAttribute("role", "status"); msg.hidden = true;
    if (b.expires_at && Number.isFinite(Date.parse(b.expires_at))) foot.append(el("span", "hvk-act-exp", `Gültig bis ${clock(b.expires_at)} Uhr`));
    const discard = btn("hvk-btn hvk-btn-ghost", null, null, "Verwerfen");
    const confirmBtn = btn("hvk-btn hvk-btn-primary", null, "check", s(b.confirm_label, 40) || "Bestätigen");
    const acts = el("div", "hvk-act-btns"); acts.append(discard, confirmBtn);
    foot.append(acts);
    box.append(msg, foot);

    const busy = (on, which) => {
      discard.disabled = on; confirmBtn.disabled = on || (picked && items.length - picked.size === 0);
      box.setAttribute("aria-busy", String(on));
      if (on) { which.dataset.label = which.lastChild.textContent; which.prepend(spinner()); which.lastChild.textContent = which === confirmBtn ? "Wird ausgeführt" : "Wird verworfen"; }
      else { which.querySelector(".hvk-spin")?.remove(); if (which.dataset.label) which.lastChild.textContent = which.dataset.label; }
    };
    async function decide(kind) {
      const which = kind === "confirm" ? confirmBtn : discard;
      busy(true, which); msg.hidden = true;
      let r = null;
      try {
        r = kind === "confirm" ? await client.actionConfirm(b.id, picked && picked.size ? { skip: [...picked] } : null) : await client.actionDiscard(b.id);
      } catch (e) {
        busy(false, which);
        msg.hidden = false; msg.textContent = reasonText(e.reason, e.message);
        onError?.(e);
        return;
      }
      busy(false, which);
      const st = r?.state;
      // Begrenzung erreicht: bleibt offen und kann bis zum Ablauf erneut bestätigt werden
      if (!st || st === "pending" || r.reason === "rate") { msg.hidden = false; msg.textContent = reasonText(r?.reason || "rate", r?.message); return; }
      remember({ id: b.id, state: st, message: r.message || null, reason: r.reason || null });
      const next = card(current(b));
      box.replaceWith(next);
      next.querySelector(".hvk-act-result p")?.setAttribute("tabindex", "-1");
      next.querySelector(".hvk-act-result p")?.focus({ preventScroll: true });
      if (st === "done") onDone?.(b, r);
    }
    confirmBtn.addEventListener("click", () => decide("confirm"));
    discard.addEventListener("click", () => decide("discard"));
    // Ablauf: Karte nach expires_at auf "abgelaufen" umstellen
    const left = b.expires_at ? Date.parse(b.expires_at) - Date.now() : 0;
    if (left > 0 && left < 2 ** 31 - 1) setTimeout(() => { if (box.isConnected && !box.getAttribute("aria-busy")?.includes("true")) box.replaceWith(card(current(b))); }, left + 500);
    return box;
  }

  return { valid, blocks, accept, refresh, render, remember, card: (b) => { remember(b); return card(current(b)); } };
}

/* ================================================================
   Morgenbriefing (HAVIKI_PROTOKOLL.md 5)
   ================================================================ */
const SF = { calendar: "calendar", "chart.line.uptrend.xyaxis": "trend", star: "star", tray: "tray", bag: "bag", "xmark.circle": "xcircle", clock: "clock", car: "car" };
const KEY_ICON = { reservations: "calendar", revenue: "trend", reviews: "star", requests: "tray", online: "bag", sold_out: "xcircle", my_shift: "clock", my_tours: "car" };
const weekday = () => new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
export function briefingCard(data, { client, context = null, onAsk = null, onConnections = null, onQuota = null, compact = false } = {}) {
  const box = el("section", `hvk-brief${compact ? " is-compact" : ""}`);
  box.setAttribute("aria-label", "Briefing");
  const head = el("div", "hvk-brief-head");
  const hi = el("span", "hvk-brief-ic"); hi.append(ic("sun", 20));
  const ht = el("div", "hvk-brief-ht");
  ht.append(el("strong", null, s(data?.greeting, 60) || "Dein Tag"), el("span", null, [s(data?.restaurant?.name, 80), weekday()].filter(Boolean).join(" · ")));
  head.append(hi, ht); box.append(head);
  if (!data || data.cached === false && data.reason) {
    box.append(el("p", "hvk-brief-empty", data?.reason === "forbidden" ? "Für dieses Restaurant gibt es kein Briefing." : data?.reason === "not_found" ? "Verbinde ein Restaurant mit deiner haviko. ID, dann siehst du hier jeden Morgen das Wichtigste." : "Das Briefing ist gerade nicht verfügbar."));
    return box;
  }
  const secs = Array.isArray(data.sections) ? data.sections.slice(0, 8).filter((x) => x && s(x.title)) : [];
  // KI-Satz: nur auf Knopfdruck, einmal am Tag (danach aus dem Cache)
  const sentence = el("div", "hvk-brief-say");
  const showSentence = (t) => { sentence.replaceChildren(ic("spark", 15), el("p", null, s(t, 400))); sentence.classList.add("is-on"); };
  if (s(data.sentence)) showSentence(data.sentence);
  else if (secs.length && client) {
    const b = btn("hvk-btn hvk-btn-soft", null, "spark", "Kurz zusammenfassen");
    b.addEventListener("click", async () => {
      b.disabled = true; b.prepend(spinner());
      try {
        const r = await client.briefingSentence({ app: context?.app || "haviki", screen: "Briefing", restaurantId: data.restaurant?.id || context?.restaurantId || null });
        onQuota?.(r);
        if (s(r?.sentence)) showSentence(r.sentence);
        else { sentence.replaceChildren(el("p", "hvk-brief-note", "Heute gibt es noch nichts zusammenzufassen.")); }
      } catch (e) { b.disabled = false; b.querySelector(".hvk-spin")?.remove(); sentence.append(el("p", "hvk-brief-note", reasonText(e.reason, e.message))); }
    });
    sentence.append(b);
  }
  if (sentence.childNodes.length) box.append(sentence);
  if (!secs.length) box.append(el("p", "hvk-brief-empty", "Heute gibt es noch nichts Neues. Schau später noch einmal vorbei."));
  else {
    const grid = el("div", "hvk-brief-grid");
    secs.forEach((x) => {
      const t = el(onAsk ? "button" : "div", `hvk-brief-tile is-${s(x.key, 20) || "item"}`);
      if (onAsk) { t.type = "button"; t.addEventListener("click", () => onAsk(`Erzähl mir mehr zu: ${s(x.title, 60)}`)); }
      const top = el("span", "hvk-brief-top"); top.append(ic(SF[x.icon] || KEY_ICON[x.key] || "info", 15), el("span", null, s(x.title, 60)));
      const val = el("b", "hvk-brief-val", s(x.value, 40));
      t.append(top, val);
      if (s(x.change) || x.trend) {
        const tr = ["up", "down", "flat"].includes(x.trend) ? x.trend : "flat";
        const ch = el("span", `hvk-brief-ch is-${tr}`);
        if (tr !== "flat") ch.append(ic("trend", 12));
        ch.append(document.createTextNode(s(x.change, 20) || (tr === "up" ? "mehr" : tr === "down" ? "weniger" : "gleich")));
        t.append(ch);
      }
      if (s(x.detail)) t.append(el("small", null, s(x.detail, 160)));
      grid.append(t);
    });
    box.append(grid);
  }
  if (Array.isArray(data.hidden) && data.hidden.length) {
    const n = el("p", "hvk-brief-note");
    n.append(document.createTextNode("Einige Bereiche sind in deinen Verbindungen ausgeschaltet."));
    if (onConnections) { const l = btn("hvk-linkbtn", null, null, "Verbindungen öffnen"); l.addEventListener("click", onConnections); n.append(" ", l); }
    box.append(n);
  }
  return box;
}

/* ================================================================
   Verbindungen (HAVIKI_PROTOKOLL.md 6)
   ================================================================ */
const CONN_ICON = { restaurants: "store", website: "globe", statistics: "chart", reservations: "calendar", team: "users", studio_files: "folder", goals_ideas: "target" };
export function connectionsPanel({ client, onAsk = null, illustration = null, onError = null } = {}) {
  const box = el("section", "hvk-conn");
  const hero = el("div", "hvk-conn-hero");
  if (illustration) { const f = el("div", "hvk-illu-wrap"); illustration(f, "haviki-connections", 150); hero.append(f); }
  hero.append(el("h3", null, "Verbindungen"), el("p", null, "Lege fest, welche Daten aus deinen haviko.-Apps Haviki für Antworten und Vorschläge nutzen darf. Das Hilfecenter ist immer verfügbar."));
  box.append(hero);
  const body = el("div", "hvk-conn-body"); body.setAttribute("aria-busy", "true");
  body.append(el("div", "hvk-skel"), el("div", "hvk-skel"), el("div", "hvk-skel"));
  box.append(body);
  let data = null;
  const draw = () => {
    body.replaceChildren(); body.removeAttribute("aria-busy");
    const master = el("div", "hvk-conn-master");
    master.append(switchRow("Haviki darf meine haviko.-Daten verwenden", !!data.master, (on, cb) => set("master", on, cb), "Aus: Haviki antwortet nur allgemein und mit dem Hilfecenter. Deine Einstellungen unten bleiben gespeichert."));
    body.append(master);
    const list = el("div", `hvk-conn-list${data.master ? "" : " is-off"}`);
    (Array.isArray(data.items) ? data.items : []).forEach((it) => {
      if (!it || !s(it.key)) return;
      const card = el("article", `hvk-conn-item${it.enabled && data.master ? " is-on" : ""}`);
      const top = el("div", "hvk-conn-top");
      const icon = el("span", "hvk-conn-ic"); icon.append(ic(CONN_ICON[it.key] || "link", 18));
      const row = switchRow(s(it.title, 60) || it.key, !!it.enabled && !!data.master, (on, cb) => set(it.key, on, cb), s(it.detail, 200), "hvk-conn-row");
      top.append(icon, row); card.append(top);
      const ex = Array.isArray(it.examples) ? it.examples.slice(0, 3).map((q) => s(q, 140)).filter(Boolean) : [];
      if (ex.length) {
        const chips = el("div", "hvk-conn-ex");
        chips.append(el("span", "hvk-conn-exl", "Frag zum Beispiel"));
        ex.forEach((q) => {
          const c = btn("hvk-chip hvk-chip-q", null, "chat", q);
          if (onAsk) c.addEventListener("click", () => onAsk(q)); else c.disabled = true;
          chips.append(c);
        });
        card.append(chips);
      }
      list.append(card);
    });
    body.append(list);
  };
  async function set(key, on, cb) {
    cb.disabled = true;
    try { data = await client.connectionSet(key, on); draw(); }
    catch (e) { cb.checked = !on; cb.disabled = false; onError?.(reasonText(e.reason, e.message)); }
  }
  (async () => {
    try { data = await client.connections(); draw(); }
    catch (e) { body.removeAttribute("aria-busy"); body.replaceChildren(el("p", "hvk-empty", reasonText(e.reason, e.message))); }
  })();
  return box;
}

/* ================================================================
   Bewertungen: Antwortentwürfe (HAVIKI_PROTOKOLL.md 8)
   ================================================================ */
function stars(n) {
  const w = el("span", "hvk-stars"); const v = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
  w.setAttribute("role", "img"); w.setAttribute("aria-label", `${v} von 5 Sternen`);
  for (let i = 0; i < 5; i++) { const x = ic(i < v ? "starfill" : "star", 14); if (i < v) x.classList.add("is-on"); w.append(x); }
  return w;
}
export function reviewsPanel({ client, restaurant, context, kit, illustration = null, onQuota = null } = {}) {
  const box = el("section", "hvk-rev");
  const head = el("div", "hvk-rev-head");
  const hi = el("span", "hvk-brief-ic"); hi.append(ic("star", 18));
  const ht = el("div", "hvk-brief-ht"); ht.append(el("strong", null, "Bewertungen beantworten"), el("span", null, s(restaurant?.name, 80) || "Dein Restaurant"));
  head.append(hi, ht); box.append(head);
  let tone = "freundlich";
  const tones = el("div", "hvk-seg"); tones.setAttribute("role", "radiogroup"); tones.setAttribute("aria-label", "Ton der Antwort");
  [["freundlich", "Freundlich"], ["sachlich", "Sachlich"], ["herzlich", "Herzlich"]].forEach(([k, l]) => {
    const b = btn(`hvk-seg-b${k === tone ? " is-on" : ""}`, null, null, l); b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(k === tone));
    b.addEventListener("click", () => { tone = k; tones.querySelectorAll(".hvk-seg-b").forEach((x) => { const on = x === b; x.classList.toggle("is-on", on); x.setAttribute("aria-checked", String(on)); }); });
    tones.append(b);
  });
  box.append(tones);
  const list = el("div", "hvk-rev-list"); list.setAttribute("aria-busy", "true"); list.append(el("div", "hvk-skel"), el("div", "hvk-skel"));
  box.append(list);
  (async () => {
    let items = [];
    try { items = await client.reviews(restaurant?.id); }
    catch (e) { list.removeAttribute("aria-busy"); list.replaceChildren(el("p", "hvk-empty", e.reason === "forbidden" ? "Bewertungen kann nur die Inhaberin, der Inhaber oder die Leitung des Restaurants beantworten." : reasonText(e.reason, e.message))); return; }
    list.removeAttribute("aria-busy"); list.replaceChildren();
    if (!items.length) {
      const e = el("div", "hvk-emptybox");
      if (illustration) { const f = el("div", "hvk-illu-wrap"); illustration(f, "empty-reviews", 130); e.append(f); }
      e.append(el("b", null, "Noch keine Bewertungen"), el("p", null, "Sobald Gäste dein Restaurant bewerten, kannst du hier mit Haviki antworten."));
      list.append(e); return;
    }
    const open = items.filter((r) => !r.has_reply), done = items.filter((r) => r.has_reply);
    [...open, ...done].slice(0, 30).forEach((r) => {
      const card = el("article", `hvk-rev-item${r.has_reply ? " is-replied" : ""}`);
      const top = el("div", "hvk-rev-top"); top.append(stars(r.rating), el("span", null, dateText(r.date)));
      if (r.has_reply) { const t = el("span", "hvk-badge is-ok"); t.append(ic("check", 12), document.createTextNode("Beantwortet")); top.append(t); }
      card.append(top);
      card.append(el("p", "hvk-rev-text", s(r.comment, 1200) || "Ohne Text"));
      if (r.has_reply && s(r.reply)) { const rp = el("p", "hvk-rev-reply"); rp.append(ic("reply", 13), el("span", null, s(r.reply, 1200))); card.append(rp); }
      if (!r.has_reply) {
        const go = btn("hvk-btn hvk-btn-soft", null, "spark", "Antwort entwerfen");
        const out = el("div", "hvk-rev-out");
        go.addEventListener("click", async () => {
          go.disabled = true; go.prepend(spinner()); out.replaceChildren();
          try {
            const d = await client.reviewDraft(r.id, tone, { app: context?.app || "haviki", screen: "Bewertungen", restaurantId: restaurant?.id || null });
            onQuota?.(d);
            const draft = el("div", "hvk-rev-draft");
            draft.append(el("span", "hvk-rev-dl", "Entwurf"), el("p", null, s(d?.draft, 2000)));
            const cp = btn("hvk-btn hvk-btn-ghost", null, "copy", "Kopieren");
            cp.addEventListener("click", async () => { try { await navigator.clipboard.writeText(s(d?.draft, 2000)); flash(cp, "Kopiert"); } catch { /* gesperrt */ } });
            draft.append(cp); out.append(draft);
            if (d?.action && kit) out.append(kit.card(d.action));
            go.querySelector(".hvk-spin")?.remove(); go.lastChild.textContent = "Neuen Entwurf"; go.disabled = false;
          } catch (e) {
            go.querySelector(".hvk-spin")?.remove(); go.disabled = false;
            out.append(el("p", "hvk-act-msg", reasonText(e.reason, e.message)));
          }
        });
        card.append(go, out);
      }
      list.append(card);
    });
  })();
  return box;
}

/* ================================================================
   Speisekarte per Foto (HAVIKI_PROTOKOLL.md 7): Ergebnis als Liste oder Aktionskarte
   ================================================================ */
export function menuResult(res, { kit } = {}) {
  const box = el("div", "hvk-menu-res");
  if (s(res?.message)) box.append(el("p", "hvk-p", s(res.message, 600)));
  if (res?.action && kit) { box.append(kit.card(res.action)); return box; }
  const items = Array.isArray(res?.items) ? res.items.slice(0, 60).filter((x) => x && s(x.name)) : [];
  if (items.length) {
    const t = el("div", "hvk-b hvk-table");
    t.append(el("p", "hvk-bt", "Erkannte Gerichte"));
    const wrap = el("div", "hvk-tw"); wrap.tabIndex = 0; wrap.setAttribute("role", "region"); wrap.setAttribute("aria-label", "Erkannte Gerichte");
    const table = el("table"), thead = el("thead"), tr = el("tr"), tb = el("tbody");
    ["Gericht", "Kategorie", "Preis"].forEach((c) => { const th = el("th", null, c); th.scope = "col"; tr.append(th); });
    thead.append(tr);
    items.forEach((x) => { const row = el("tr"); row.append(el("td", null, s(x.name, 120)), el("td", null, s(x.category, 60)), el("td", null, euro(x.price) || s(x.price, 20))); tb.append(row); });
    table.append(thead, tb); wrap.append(table); t.append(wrap); box.append(t);
    box.append(el("p", "hvk-act-note", "Neue Gerichte kann nur die Inhaberin, der Inhaber oder die Leitung übernehmen. Die Liste kannst du abschreiben oder weitergeben."));
  }
  return box;
}

/* ---------- Illustrationen (Leerzustände), nachgeladen: fehlt die Datei, bleibt der Platz leer ---------- */
let illuMod = null;
export function illustrationInto(holder, name, size = 150) {
  (illuMod ||= import("./illustrations.js?v=1").catch(() => null)).then((m) => {
    if (!m) return;
    try { holder.replaceChildren(m.illustrationNode(name, { size })); } catch { /* egal */ }
  });
}
