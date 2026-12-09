/* Haviko Gastportal (Web) - nachgebaut nach der Gastportal-App */
"use strict";

const SUPABASE_URL = "https://dlapwemckfhxklytbqkk.supabase.co";
const SUPABASE_KEY = "sb_publishable_VeeQLARNn-sULZ4snvp3HA_Hd78H5RN";
const SESSION_KEY = "haviko_gast_session";
const LEGACY_SESSION_KEY = "haviko_gastportal_session";
const ORDERS_KEY = "haviko_gast_orders_";
const BANNER_KEY = "haviko_gast_banner_closed";

const money = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
const app = document.getElementById("app");

// ---------------------------------------------------------------------------
// Illustrationen für Leerzustände (haviko.-Satz). Das Modul lädt per dynamischem Import von der eigenen
// Adresse (CSP script-src 'self'). Jede .empty-Box bekommt ihr Motiv passend zum Titel, data-illu überschreibt.
// ---------------------------------------------------------------------------
const EMPTY_ILLU = [
  [/nicht verfügbar|nicht geladen|nicht erreichbar/, "error"],
  [/gefunden|Treffer|passend/, "no-results"],
  [/Bestellung|Speisekarte/, "empty-orders"],
  [/Reservierung/, "empty-reservations"],
  [/Bewertung/, "empty-reviews"],
  [/Mitteilung|Meldung/, "empty-notifications"],
  [/Beleg|Rechnung/, "empty-files"],
  [/Verbindung|offline/i, "offline"]
];
let illustrate = null;
function decorateEmptyStates() {
  if (!illustrate) return;
  document.querySelectorAll(".empty:not([data-illu-done])").forEach((el) => {
    el.dataset.illuDone = "1";
    const title = (el.querySelector("b") || el).textContent || "";
    const art = el.dataset.illu || (EMPTY_ILLU.find(([re]) => re.test(title)) || [0, "empty-generic"])[1];
    el.insertAdjacentHTML("afterbegin", illustrate(art, { size: 150, className: "empty-illu" }));
  });
}
import("./illustrations.js?v=1").then((m) => {
  illustrate = m.illustration;
  decorateEmptyStates();
  new MutationObserver(decorateEmptyStates).observe(document.documentElement, { childList: true, subtree: true });
}).catch(() => {});

// ---------------------------------------------------------------------------
// Icons (keine Emojis)
// ---------------------------------------------------------------------------
const P = {
  bag: '<path d="M6 7h12l1 13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7.5 14h.01M12 14h.01M16.5 14h.01M7.5 17.5h.01M12 17.5h.01"/>',
  bike: '<circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M15 6h2.5l1 11M5.5 17 9 10h6.5M12 10 10 6H8"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  flame: '<path d="M12 22c4 0 7-2.8 7-7 0-3.5-2.4-6.3-4-8 .2 2-1 3.5-2 3.5-1.5 0-2-1.8-1-5C8.5 7 5 10.5 5 15c0 4.2 3 7 7 7z"/><path d="M12 22c-1.7 0-3-1.2-3-3 0-1.6 1.2-2.7 2-3.5.3 1 1 1.5 1.5 1.5.6 0 1-.6 1-1.5 1 .8 1.5 2 1.5 3.5 0 1.8-1.3 3-3 3z"/>',
  takeout: '<path d="M4 9h11l-1 11H5z"/><path d="M6 9 7 4h5l1 5M17 12h3l-1 8h-3.5"/><path d="m18 12 1-4"/>',
  utensils: '<path d="M7 2v8a2 2 0 0 0 2 2v10M5 2v6M9 2v6"/><path d="M17 22V2c-2 1.5-3 4-3 8h3"/>',
  pizza: '<path d="M12 2 3 19c5.7 3 12.3 3 18 0z"/><path d="M5.5 14.5c4.2 2 8.8 2 13 0"/><circle cx="11" cy="11" r="1"/><circle cx="14" cy="16" r="1"/><circle cx="9" cy="16" r="1"/>',
  coffee: '<path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 2v3M12 2v3"/>',
  fish: '<path d="M2 12c3-5 9-7 14-4l4-3v14l-4-3c-5 3-11 1-14-4z"/><circle cx="14" cy="11" r="1"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  bell: '<path d="M18 9a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M10.5 20a1.7 1.7 0 0 0 3 0"/>',
  receipt: '<path d="M5 2h14v20l-2.5-1.5L14 22l-2-1.5L10 22l-2.5-1.5L5 22z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  heart: '<path d="M12 20s-8-4.6-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.4 12 20 12 20z"/>',
  share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>',
  more: '<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
  star: '<path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.3l-5.9 3.2 1.2-6.5L2.5 9.4l6.6-.9z" fill="currentColor" stroke="none"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  chev: '<path d="m9 18 6-6-6-6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  idkey: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  apps: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 10v4M18 10v4"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h3"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  hourglass: '<path d="M6 2h12M6 22h12M7 2c0 5 5 6 5 10s-5 5-5 10M17 2c0 5-5 6-5 10s5 5 5 10"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
  gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8c-2-4-6-4-6-1.5S9 8 12 8c3 0 6 1 6-1.5S14 4 12 8z"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  home: '<path d="M3 11 12 3l9 8"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/>',
  wallet: '<path d="M4 7a2 2 0 0 1 2-2h12v4"/><rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="16.5" cy="13.5" r="1.5"/>',
  profile: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="10" r="3.2"/><path d="M6.5 18.5a7 7 0 0 1 11 0"/>',
  store: '<path d="M3 9 5 4h14l2 5"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v9h14v-9M9 21v-5h6v5"/>',
  file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  seal: '<path d="m12 2 2.4 2 3.1-.4.9 3 2.6 1.8-1.1 2.9 1.1 2.9-2.6 1.8-.9 3-3.1-.4L12 22l-2.4-2-3.1.4-.9-3L3 15.6 4.1 12.7 3 9.8l2.6-1.8.9-3 3.1.4z"/>',
  chatStar: '<path d="M4 4h16v12H9l-5 4z"/><path d="m12 6.8.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2L9.1 9l2-.3z"/>',
  chat: '<path d="M3 5h12v9H7l-4 3z"/><path d="M9 14v2h8l4 3V8h-6"/>',
  contrast: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor"/>',
  phoneApp: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M9 6h.01M12 6h.01M15 6h.01M9 9h.01M12 9h.01M15 9h.01M11 18h2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01"/>',
  logout: '<path d="M15 4h4v16h-4M10 17l5-5-5-5M15 12H4"/>',
  verified: '<path d="m12 2 2.4 2 3.1-.4.9 3 2.6 1.8-1.1 2.9 1.1 2.9-2.6 1.8-.9 3-3.1-.4L12 22l-2.4-2-3.1.4-.9-3L3 15.6 4.1 12.7 3 9.8l2.6-1.8.9-3 3.1.4z" fill="currentColor" stroke="none"/><path d="m8.5 12 2.5 2.5 4.5-5" stroke="#fff"/>',
  bottle: '<path d="M9 2h6v3H9zM8 5h8l1 3v13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V8z"/><path d="M12 11c1.5 2 2 2.8 2 3.5a2 2 0 0 1-4 0c0-.7.5-1.5 2-3.5z"/>',
  drop: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.4 5-6"/>',
  cake: '<path d="M4 21h16v-8H4zM4 16c2 1 4 1 6 0s4-1 6 0 3 1 4 0"/><path d="M12 13V9M12 6v.01"/>',
  snow: '<path d="M12 2v20M3 7l18 10M21 7 3 17"/>',
  mug: '<path d="M5 8h10v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M15 11h2a2 2 0 0 1 0 4h-2M5 8a3 3 0 0 1 5-2 3 3 0 0 1 5 2"/>',
  wine: '<path d="M8 2h8l-1 7a3 3 0 0 1-6 0zM12 12v9M8 21h8"/>',
  pan: '<path d="M3 12h13a6 6 0 0 1-13 0z"/><path d="m16 12 5-3"/>',
  bird: '<path d="M16 7h.01M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.3-2.3L2 20"/><path d="m20 7 2 .5-2 .5"/>',
  chairH: '<path d="M8 3v9M16 3l-.6 9M8 6.5h7.8M6.5 12h11l-1 1.5H7.5zM8 13.5 7 21M16 13.5 17 21M8 16h7"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>'
};
function ic(name, cls = "") {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ""}</svg>`;
}
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function toast(text, duration = 2600) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), duration);
}

// ---------------------------------------------------------------------------
// Session und Server
// ---------------------------------------------------------------------------
// HAVIKO ID: dieselbe Anmeldung wie id.haviko.de, haviko.de und der Website Builder (Cookie auf .haviko.de)
const ID_COOKIE = "haviko_id_session";
const idCookieDomain = () => (location.hostname.endsWith("haviko.de") ? "; Domain=.haviko.de" : "");
function readIdCookie() {
  const hit = document.cookie.split(";").map((v) => v.trim()).find((v) => v.startsWith(ID_COOKIE + "="));
  try { const j = hit ? JSON.parse(decodeURIComponent(hit.slice(ID_COOKIE.length + 1))) : null; return j?.access_token || j?.refresh_token ? { accessToken: j.access_token, refreshToken: j.refresh_token || null } : null; } catch { return null; }
}
// Sitzungsdienst auf id.haviko.de (08.12.2026): erneuert serverseitig und hält den Refresh-Token in einem Cookie, das
// Skripte nicht lesen können (HttpOnly). Einfache Anfrage (text/plain), also ohne CORS-Vorabfrage.
// null = nicht erreichbar oder lokal; dann gilt der bisherige Weg.
const SESSION_API_ON = location.protocol === "https:" && location.hostname.endsWith(".haviko.de");
async function sessionApi(action, body = {}, keepalive = false) {
  if (!SESSION_API_ON) return null;
  try {
    const r = await fetch(`https://id.haviko.de/session/${action}`, { method: "POST", credentials: "include", keepalive, headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ kind: "id", ...body }) });
    const v = await r.json().catch(() => null);
    return v ? { status: r.status, v } : null;
  } catch { return null; }
}
const Session = {
  read() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch { return null; } },
  save(s) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    try { sessionStorage.setItem(LEGACY_SESSION_KEY, JSON.stringify({ accessToken: s.accessToken, refreshToken: s.refreshToken })); } catch {}
    try {
      const shared = { access_token: s.accessToken, refresh_token: s.refreshToken, expires_at: Math.floor(Date.now() / 1000) + 3300, token_type: "bearer" };
      document.cookie = `${ID_COOKIE}=${encodeURIComponent(JSON.stringify(shared))}; Max-Age=2592000; Path=/${idCookieDomain()}; Secure; SameSite=Lax`;
      if (s.accessToken && s.refreshToken) sessionApi("set", { access_token: s.accessToken, refresh_token: s.refreshToken, expires_at: shared.expires_at }, true);
    } catch {}
  },
  clear() {
    localStorage.removeItem(SESSION_KEY);
    try { sessionStorage.removeItem(LEGACY_SESSION_KEY); } catch {}
    document.cookie = `${ID_COOKIE}=; Max-Age=0; Path=/${idCookieDomain()}; Secure; SameSite=Lax`;
  }
};

async function refreshSession() {
  const s = Session.read();
  // Erst der Sitzungsdienst (neuester Stand aus den Cookies). Das Cookie setzt er selbst, hier nur den Speicher der Seite.
  const api = await sessionApi("token", { force: true });
  if (api?.status === 200 && api.v?.access_token) {
    const c = readIdCookie();
    const next = { accessToken: api.v.access_token, refreshToken: c && c.accessToken === api.v.access_token ? c.refreshToken : null };
    localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    try { sessionStorage.setItem(LEGACY_SESSION_KEY, JSON.stringify(next)); } catch {}
    return next;
  }
  if (!s?.refreshToken) return null;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: s.refreshToken })
  });
  if (!r.ok) return null;
  const j = await r.json();
  if (!j.access_token) return null;
  const next = { accessToken: j.access_token, refreshToken: j.refresh_token || s.refreshToken };
  Session.save(next);
  return next;
}

async function rpc(name, body = {}, { auth = true } = {}) {
  const call = token => fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body)
  });
  let s = auth ? Session.read() : null;
  let r = await call(s?.accessToken);
  if (r.status === 401 && auth && (s?.refreshToken || SESSION_API_ON)) {
    s = await refreshSession();
    if (!s) { Session.clear(); throw new Error("Deine Anmeldung ist abgelaufen. Bitte melde dich erneut an."); }
    r = await call(s.accessToken);
  }
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(friendlyError(j.message || j.hint || ""));
  }
  if (r.status === 204) return null;
  return r.json().catch(() => null);
}

function friendlyError(message) {
  const m = message.toLowerCase();
  if (m.includes("invalid_points")) return "Die Punkte konnten nicht eingelöst werden.";
  if (m.includes("not enough") || m.includes("insufficient")) return "Du hast nicht genug haviko.-Punkte.";
  if (m.includes("minimum")) return "Der Mindestbestellwert ist noch nicht erreicht.";
  if (m.includes("closed") || m.includes("disabled") || m.includes("not accepting")) return "Das Restaurant nimmt gerade keine Bestellungen an.";
  if (m.includes("invalid input syntax")) return "Dieser Link ist ungültig oder nicht mehr verfügbar.";
  if (m.includes("price")) return "Die Preise haben sich geändert. Bitte lade die Speisekarte neu.";
  return message || "Das hat gerade nicht geklappt. Bitte versuche es erneut.";
}

// ---------------------------------------------------------------------------
// Zustand
// ---------------------------------------------------------------------------
const state = {
  overview: null,
  mode: "order",
  category: "Alle",
  query: "",
  restaurant: null,     // { publicID, restaurantID, name, info, ... }
  menu: null,
  menuQuery: "",
  cart: {},             // key -> qty, key = itemId oder itemId::Größe
  cartPublicID: "",
  note: "",
  redeem: false,
  points: null,
  orderFilter: "all",
  requestID: crypto.randomUUID(),
  pollTimer: null,
  login: { stage: "email", intent: "login", email: "", error: "", busy: false }
};

function allRestaurants() {
  const o = state.overview || {};
  const list = [...(o.restaurants || []), ...(o.nearbyRestaurants || [])];
  const seen = new Set();
  return list.filter(r => {
    if (!r || seen.has(r.restaurantID) || r.isActivated === false || !r.publicID) return false;
    seen.add(r.restaurantID);
    return true;
  });
}
function restaurantByPublicID(publicID) {
  return allRestaurants().find(r => r.publicID === publicID) || null;
}
function firstName() {
  const n = (state.overview?.profile?.displayName || state.overview?.name || "").trim();
  return n.split(" ")[0] || "";
}

// ---------------------------------------------------------------------------
// Restaurant-Helfer (wie in der App)
// ---------------------------------------------------------------------------
const TYPE_LABELS = { restaurant: "Restaurant", pizzeria: "Pizzeria", cafe: "Café", bar: "Bar", bakery: "Bäckerei", fast_food: "Imbiss", imbiss: "Imbiss", doener: "Döner", burger: "Burger", sushi: "Sushi", italian: "Italienisch" };
function typeLabel(r) {
  const t = (r.info?.restaurantType || "").toLowerCase();
  return TYPE_LABELS[t] || (t ? t.charAt(0).toUpperCase() + t.slice(1) : "Restaurant");
}
function imgSrc(raw) {
  if (!raw) return "";
  if (raw.startsWith("data:") || raw.startsWith("https://")) return raw;
  return `data:image/jpeg;base64,${raw}`;
}
function logoHTML(r) {
  const src = imgSrc(r?.info?.logoData);
  return src ? `<img src="${esc(src)}" alt="">` : ic("utensils");
}
function coverHTML(r) {
  const src = imgSrc(r?.info?.titleImageData);
  return src ? `<img class="cover" src="${esc(src)}" alt="">` : ic("utensils");
}
function minutesText(m) { return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; }
function openStatus(r) {
  const days = r.info?.dayAvailability;
  if (!Array.isArray(days) || !days.length) return null;
  const now = new Date();
  const day = days.find(d => d.id === now.getDay() + 1);
  const minutes = now.getHours() * 60 + now.getMinutes();
  if (day?.isOpen) {
    const win = (day.windows || []).find(w => minutes >= w.startMinutes && minutes < w.endMinutes);
    if (win) return { open: true, text: `Jetzt geöffnet · schließt um ${minutesText(win.endMinutes)}`, short: `Geöffnet bis ${minutesText(win.endMinutes)}` };
    const next = (day.windows || []).find(w => w.startMinutes > minutes);
    if (next) return { open: false, text: `Geschlossen · öffnet um ${minutesText(next.startMinutes)}`, short: `Öffnet um ${minutesText(next.startMinutes)}` };
  }
  return { open: false, text: "Heute geschlossen", short: "Heute geschlossen" };
}
const CATEGORIES = [
  ["Alle", "grid", []], ["Pizza", "flame", ["pizza", "pizzeria"]], ["Burger", "takeout", ["burger"]],
  ["Döner", "utensils", ["döner", "doener", "kebab", "imbiss", "fast_food"]], ["Italienisch", "globe", ["italien", "italian", "pizzeria", "trattoria", "pasta"]],
  ["Sushi", "fish", ["sushi", "japan"]], ["Café", "coffee", ["café", "cafe", "kaffee", "bäckerei", "bakery"]]
];
function matchesCategory(r) {
  const entry = CATEGORIES.find(c => c[0] === state.category);
  if (!entry || !entry[2].length) return true;
  const hay = `${r.name} ${r.info?.restaurantType || ""}`.toLowerCase();
  return entry[2].some(k => hay.includes(k));
}
// Profildaten nur im URL-Anker übergeben, nie im Query-String (A-14).
function guestPrefillHash(fields) {
  let binary = "";
  new TextEncoder().encode(JSON.stringify(fields)).forEach((byte) => { binary += String.fromCharCode(byte); });
  return "guest=" + btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function reservationURL(r) {
  const url = new URL("https://reservierung.haviko.de/");
  url.searchParams.set("r", r.publicID);
  const p = state.overview?.profile || {};
  const name = (p.displayName || state.overview?.name || "").trim().split(" ");
  url.hash = guestPrefillHash({
    firstName: name[0] || "",
    lastName: name.slice(1).join(" "),
    email: state.overview?.email || "",
    phone: p.phone || "",
  });
  return url.toString();
}

// Produkt-Kachel (Farbe + Symbol wie GuestProductTile)
const PALETTE = ["#fce8d9", "#e6f2eb", "#fff2cc", "#e6edfa", "#f5e3f0"];
const SYMBOLS = [["pizza", "pizza"], ["pasta", "utensils"], ["spaghetti", "utensils"], ["burger", "takeout"], ["salat", "leaf"], ["schnitzel", "flame"], ["steak", "flame"], ["fleisch", "flame"], ["döner", "takeout"], ["wrap", "takeout"], ["pommes", "pan"], ["suppe", "pan"], ["sushi", "fish"], ["fisch", "fish"], ["hähnchen", "bird"], ["chicken", "bird"], ["cola", "bottle"], ["limo", "bottle"], ["saft", "bottle"], ["wasser", "drop"], ["pellegrino", "drop"], ["bier", "mug"], ["wein", "wine"], ["kaffee", "coffee"], ["espresso", "coffee"], ["tee", "coffee"], ["tiramisu", "cake"], ["kuchen", "cake"], ["dessert", "cake"], ["eis", "snow"], ["getränk", "bottle"]];
function tileFor(item) {
  const text = `${item.name} ${item.category || ""}`.toLowerCase();
  const sym = (SYMBOLS.find(([k]) => text.includes(k)) || [0, "utensils"])[1];
  const key = [...(item.category || item.name)].reduce((a, c) => a + c.codePointAt(0), 0);
  const src = item.image_url?.startsWith("https://") ? item.image_url : (item.imageData ? imgSrc(item.imageData) : "");
  return { color: PALETTE[key % PALETTE.length], inner: src ? `<img src="${esc(src)}" alt="" loading="lazy">` : ic(sym, "sym") };
}
function letterTile(name) { return `<span class="letter">${esc((name || "?").trim().charAt(0).toUpperCase())}</span>`; }

// ---------------------------------------------------------------------------
// Warenkorb
// ---------------------------------------------------------------------------
function menuItems() { return state.menu?.menu || []; }
function cartLines() {
  return Object.entries(state.cart).filter(([, q]) => q > 0).map(([key, quantity]) => {
    const [id, size] = key.split("::");
    const item = menuItems().find(i => i.id === id);
    if (!item) return null;
    const sizeEntry = size ? (item.sizes || []).find(s => s.name === size) : null;
    return { key, item, size: size || null, quantity, price: Number(sizeEntry ? sizeEntry.price : item.price) };
  }).filter(Boolean);
}
function cartCount() { return cartLines().reduce((a, l) => a + l.quantity, 0); }
function cartTotal() { return cartLines().reduce((a, l) => a + l.quantity * l.price, 0); }
function itemQty(id) { return Object.entries(state.cart).filter(([k]) => k.split("::")[0] === id).reduce((a, [, q]) => a + q, 0); }
function discountEuro() {
  if (!state.redeem || !state.points) return 0;
  return Math.min(Math.floor(state.points / 100), Math.floor(cartTotal()));
}
function addItem(item, size) {
  if (state.cartPublicID !== state.restaurant?.publicID) { state.cart = {}; state.cartPublicID = state.restaurant?.publicID; state.redeem = false; }
  if ((item.sizes || []).length && !size) return openSizeSheet(item);
  const key = size ? `${item.id}::${size}` : item.id;
  state.cart[key] = (state.cart[key] || 0) + 1;
  render();
}
function decItem(item) {
  const key = Object.keys(state.cart).reverse().find(k => k.split("::")[0] === item.id && state.cart[k] > 0);
  if (!key) return;
  state.cart[key] -= 1;
  if (!state.cart[key]) delete state.cart[key];
  render();
}

// ---------------------------------------------------------------------------
// Bestellungen (lokal gemerkt wie in der App)
// ---------------------------------------------------------------------------
function ordersKey() { return ORDERS_KEY + (state.overview?.email || "gast").toLowerCase(); }
function storedOrders() { try { return JSON.parse(localStorage.getItem(ordersKey()) || "[]"); } catch { return []; } }
function saveOrders(list) { localStorage.setItem(ordersKey(), JSON.stringify(list.slice(0, 60))); }
function upsertOrder(order) { saveOrders([order, ...storedOrders().filter(o => o.id !== order.id)]); }
const STATUS_TITLES = { pending: "Wartet auf Bestätigung", accepted: "Angenommen", preparing: "In Zubereitung", ready: "Abholbereit", completed: "Abgeschlossen", rejected: "Abgelehnt", cancelled: "Storniert" };
const FINAL = ["completed", "rejected", "cancelled"];
async function refreshOrders() {
  const list = storedOrders();
  await Promise.all(list.filter(o => !FINAL.includes(o.status)).map(async o => {
    try {
      const s = await rpc("direct_pickup_order_status", { p_id: o.id, p_request_id: o.requestID });
      if (s) applyStatus(o, s);
    } catch {}
  }));
  saveOrders(list);
  return list;
}
function applyStatus(o, s) {
  o.status = s.status;
  o.total = Number(s.total ?? o.total);
  if (s.preparation_due_at) o.dueAt = s.preparation_due_at;
  if (Array.isArray(s.items) && s.items.length) {
    o.itemsText = s.items.map(i => i.quantity > 1 ? `${i.quantity}× ${i.name}` : i.name).join(", ");
    o.items = s.items.map(i => ({ id: i.id, quantity: i.quantity }));
  }
  if (s.receipt_token) o.receiptToken = s.receipt_token;
  if (s.points_earned != null) o.pointsEarned = s.points_earned;
  if (s.fulfillment) o.fulfillment = s.fulfillment;
  if (s.delivery_address) o.deliveryAddress = s.delivery_address;
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
function go(path) { if (location.hash !== `#${path}`) location.hash = path; else render(); }
window.addEventListener("hashchange", () => { closeSheet(); render(); window.scrollTo(0, 0); });
function route() { return (location.hash.replace(/^#/, "") || "/").split("/").filter(Boolean); }

// Haviki (KI-Assistent unten rechts, haviki.js): nur auf der Seite eines Restaurants, mit dessen Kennung und Namen.
// Haviki nutzt im Gastportal nur öffentliche Infos (Speisekarte, Allergene, Öffnungszeiten) und braucht eine haviko. ID.
function setHavikiContext(id, name) {
  const d = document.documentElement.dataset;
  if (id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    d.havikiPlace = String(name || "").slice(0, 60); d.havikiScreen = "Speisekarte"; d.havikiRestaurant = id;
  } else { delete d.havikiRestaurant; delete d.havikiPlace; delete d.havikiScreen; }
}

function render() {
  clearInterval(state.pollTimer);
  setHavikiContext(null);
  const [page, arg] = route();
  if (page === "beleg") return renderReceipt(decodeURIComponent(arg || ""));
  if (page === "tisch") return renderTableOrder(decodeURIComponent(arg || ""), decodeURIComponent(route()[2] || ""));
  if (!state.overview) return renderLogin();
  switch (page) {
    case "bestellungen": return renderOrders();
    case "wallet": return renderWallet();
    case "profil": return renderProfile();
    case "r": return renderRestaurant(arg);
    case "warenkorb": return renderCart();
    case "kasse": return renderCheckout();
    case "bestellung": return renderTracking(arg);
    default: return renderHome();
  }
}

// Hinweisbanner nur, wenn er serverseitig eingeschaltet ist (get_system_status.development_banner_enabled).
const devBannerStatus = { enabled: false, message: "" };
function devBanner() {
  if (!devBannerStatus.enabled || localStorage.getItem(BANNER_KEY)) return "";
  return `<div class="dev-banner"><span>${esc(devBannerStatus.message)}</span><button type="button" data-close-banner aria-label="Ausblenden">${ic("x")}</button></div>`;
}
function loadDevBannerStatus() {
  if (localStorage.getItem(BANNER_KEY)) return;
  rpc("get_system_status", {}, { auth: false }).then(status => {
    if (!status?.development_banner_enabled) return;
    devBannerStatus.enabled = true;
    devBannerStatus.message = status.development_banner_message || "haviko. ist aktuell noch in der Entwicklung.";
    const page = route()[0] || "";
    if (state.overview && ["", "bestellungen", "wallet", "profil"].includes(page) && !app.querySelector(".dev-banner")) render();
  }).catch(() => {});
}
function tabbar(active) {
  const t = (key, icon, label) => `<button type="button" class="${active === key ? "on" : ""}" data-go="${key === "home" ? "/" : "/" + key}" aria-label="${label}">${ic(icon)}<span class="tl">${label}</span></button>`;
  return `<nav class="tabbar">
    <a class="tb-brand" href="#/"><b>haviko.</b><small>Gastportal</small></a>
    <button type="button" class="tab-search" data-search aria-label="Suchen">${ic("search")}<span class="tl">Suchen</span></button>
    <div class="tabs">${t("home", "home", "Start")}${t("bestellungen", "bag", "Bestellungen")}${t("wallet", "wallet", "Wallet")}${t("profil", "profile", "Profil")}</div>
    <button type="button" class="qr-fab" data-qr aria-label="Dein Code">${ic("qr")}<span class="tl">Mein Code</span></button>
  </nav>`;
}
function bindCommon(root = app) {
  root.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", e => { e.preventDefault(); go(b.dataset.go); }));
  root.querySelector("[data-close-banner]")?.addEventListener("click", () => { localStorage.setItem(BANNER_KEY, "1"); render(); });
  root.querySelector("[data-qr]")?.addEventListener("click", openWalletCode);
  root.querySelector("[data-search]")?.addEventListener("click", () => { go("/"); setTimeout(() => document.getElementById("home-search")?.focus(), 60); });
  root.querySelectorAll("[data-bell]").forEach(b => b.addEventListener("click", openNotifications));
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
function renderHome() {
  const q = state.query.trim().toLowerCase();
  const list = allRestaurants().filter(matchesCategory).filter(r => !q || `${r.name} ${typeLabel(r)} ${r.info?.address || ""}`.toLowerCase().includes(q));
  const cards = list.map(r => {
    const os = openStatus(r);
    const rating = r.ratingAverage ? `<div class="rcard-rating">${ic("star")} ${Number(r.ratingAverage).toFixed(1).replace(".", ",")} · ${r.ratingCount || 0}<span>${r.completedVisits || 0} Besuche</span></div>` : `<div class="rcard-rating"><span style="margin:0">${r.completedVisits || 0} Besuche</span></div>`;
    return `<article class="rcard" data-open="${esc(r.publicID)}">
      <div class="rcard-cover">${coverHTML(r)}<div class="logo">${logoHTML(r)}</div></div>
      <div class="rcard-body">
        <div class="rcard-name">${esc(r.name)} ${ic("verified", "verified")}</div>
        <div class="rcard-side">
          <button type="button" class="heart ${r.isFavorite ? "on" : ""}" data-fav="${esc(r.restaurantID)}" aria-label="Favorit">${ic("heart")}</button>
          ${state.mode === "order"
            ? `<button type="button" class="btn-pill" data-open="${esc(r.publicID)}">Bestellen</button>`
            : `<a class="btn-pill" href="${esc(reservationURL(r))}">Reservieren</a>`}
        </div>
        <div class="rcard-meta">${ic("utensils")} ${esc(typeLabel(r))}</div>
        ${rating}
        ${os ? `<span class="open-pill ${os.open ? "" : "closed"}">${esc(os.text)}</span>` : ""}
      </div>
    </article>`;
  }).join("");

  app.innerHTML = `<div class="screen">
    ${devBanner()}
    <div class="hello">
      <div><h1>Hallo ${esc(firstName() || "du")}</h1><p>Entdecke Restaurants in deiner Nähe.</p></div>
      <div class="hello-actions"><button type="button" class="round" data-bell aria-label="Mitteilungen">${ic("bell")}</button><button type="button" class="round hid-av" data-go="/profil" aria-label="haviko. ID und Profil">${hidAvatar()}</button></div>
    </div>
    <div class="segment">
      <button type="button" class="${state.mode === "order" ? "on" : ""}" data-mode="order">${ic("bag")} Bestellen</button>
      <button type="button" class="${state.mode === "reserve" ? "on" : ""}" data-mode="reserve">${ic("calendar")} Reservieren</button>
    </div>
    <label class="searchbox">${ic("search")}<input id="home-search" type="search" placeholder="Du suchst nach Pasta" value="${esc(state.query)}" autocomplete="off"></label>
    <div class="cats">${CATEGORIES.map(([name, icon]) => `<button type="button" class="cat ${state.category === name ? "on" : ""}" data-cat="${name}">${ic(icon)}<span>${name}</span></button>`).join("")}</div>
    <div class="sec-head"><h2>In deiner Nähe</h2></div>
    ${cards ? `<div class="rgrid">${cards}</div>` : `<div class="empty"><b>Keine Restaurants gefunden</b>Probiere eine andere Kategorie oder Suche.</div>`}
  </div>${tabbar("home")}`;

  bindCommon();
  app.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => { state.mode = b.dataset.mode; render(); }));
  app.querySelectorAll("[data-cat]").forEach(b => b.addEventListener("click", () => { state.category = b.dataset.cat; render(); }));
  const search = document.getElementById("home-search");
  search.addEventListener("input", () => {
    state.query = search.value;
    const pos = search.selectionStart;
    renderHome();
    const s = document.getElementById("home-search");
    s.focus(); s.setSelectionRange(pos, pos);
  });
  app.querySelectorAll("[data-open]").forEach(el => el.addEventListener("click", e => {
    if (e.target.closest("[data-fav]") || e.target.closest("a")) return;
    e.stopPropagation();
    if (state.mode === "reserve") { const r = restaurantByPublicID(el.dataset.open); if (r) location.href = reservationURL(r); return; }
    go(`/r/${el.dataset.open}`);
  }));
  app.querySelectorAll("[data-fav]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); toggleFavorite(b.dataset.fav); }));
}

async function toggleFavorite(restaurantID) {
  try {
    const isFav = await rpc("toggle_my_guest_favorite_restaurant", { p_restaurant_id: restaurantID });
    allRestaurants().filter(r => r.restaurantID === restaurantID).forEach(r => { r.isFavorite = Boolean(isFav); });
    render();
  } catch (e) { toast(e.message); }
}

// ---------------------------------------------------------------------------
// Restaurant mit Speisekarte
// ---------------------------------------------------------------------------
async function renderRestaurant(publicID) {
  if (!publicID) return go("/");
  const known = restaurantByPublicID(publicID);
  if (!state.restaurant || state.restaurant.publicID !== publicID) {
    state.restaurant = known || { publicID, name: new URLSearchParams(location.search).get("name") || "Restaurant", info: {} };
    state.menu = null;
    state.menuQuery = "";
  }
  if (!state.menu) {
    app.innerHTML = `<div class="screen"><div class="spinner"></div></div>`;
    try {
      const [menu, points] = await Promise.all([
        rpc("direct_pickup_menu", { p_public_id: publicID }),
        rpc("get_my_haviko_points").catch(() => null)
      ]);
      state.menu = menu || { menu: [] };
      state.points = typeof points === "number" ? points : (state.overview?.havikoPoints ?? 0);
    } catch (e) {
      state.menu = { menu: [], error: e.message };
    }
    if (route()[0] !== "r") return;
  }
  paintRestaurant();
}

function paintRestaurant() {
  const r = state.restaurant;
  const menu = state.menu;
  setHavikiContext(r.restaurantID || menu?.restaurant_id, r.name);
  const items = menuItems();
  const q = state.menuQuery.trim().toLowerCase();
  const visible = items.filter(i => !q || `${i.name} ${i.description || ""}`.toLowerCase().includes(q));
  const popularIDs = new Set(menu.popular_ids || []);
  const popular = visible.filter(i => popularIDs.has(i.id)).slice(0, 4);
  const categories = [...new Set(visible.map(i => i.category || "Weitere"))];
  const os = openStatus(r);
  const prep = Number(menu.prep_minutes || 0);
  const subtitle = [typeLabel(r), r.info?.address, os?.short].filter(Boolean).join(" · ");
  const price = i => (i.sizes || []).length ? `ab ${money.format(Math.min(...i.sizes.map(s => Number(s.price))))}` : money.format(Number(i.price));
  const control = i => {
    const n = itemQty(i.id);
    return n ? `<span class="stepper"><button type="button" data-dec="${esc(i.id)}" aria-label="Weniger">${ic("minus")}</button>${n}<button type="button" data-add="${esc(i.id)}" aria-label="Mehr">${ic("plus")}</button></span>`
      : `<button type="button" class="add" data-add="${esc(i.id)}" aria-label="${esc(i.name)} hinzufügen">${ic("plus")}</button>`;
  };
  const popHTML = popular.length ? `
    <div class="m-sec" id="sec-pop"><h2>Beliebt</h2><span>am häufigsten bestellt</span></div>
    <div class="pop-grid">${popular.map(i => { const t = tileFor(i); return `<div class="pop" data-item="${esc(i.id)}"><div class="tile" style="background:${t.color}">${t.inner}${control(i)}</div><div class="t"><b>${esc(i.name)}</b><span>${price(i)}</span></div></div>`; }).join("")}</div>` : "";
  const secHTML = categories.map((c, idx) => {
    const list = visible.filter(i => (i.category || "Weitere") === c);
    return `<div class="m-sec" id="sec-${idx}"><h2>${esc(c)}</h2><span>${list.length} Artikel</span></div>
      ${list.map(i => { const t = tileFor(i); return `<div class="item" data-item="${esc(i.id)}">
        <div class="t"><div class="n">${esc(i.name)}${popularIDs.has(i.id) ? '<span class="badge-pop">Beliebt</span>' : ""}</div>
          ${i.description ? `<div class="d">${esc(i.description)}</div>` : ""}
          ${i.allergens?.length ? `<div class="d">Allergene: ${esc(i.allergens.join(", "))}</div>` : ""}
          <div class="p">${price(i)}</div></div>
        <div class="tile"><div class="bg" style="background:${t.color}">${t.inner}</div>${control(i)}</div>
      </div>`; }).join("")}`;
  }).join("");

  const count = state.cartPublicID === r.publicID ? cartCount() : 0;
  const total = cartTotal();
  app.innerHTML = `<div class="screen">
    <div class="rp-cover">${coverHTML(r)}
      <div class="rp-top">
        <button type="button" class="round white" data-go="/" aria-label="Schließen">${ic("x")}</button>
        <span class="spacer"></span>
        ${r.restaurantID ? `<button type="button" class="round white heart ${r.isFavorite ? "on" : ""}" data-fav aria-label="Favorit" style="color:var(--forest)">${ic("heart")}</button>` : ""}
        <button type="button" class="round white" data-share aria-label="Teilen">${ic("share")}</button>
        <button type="button" class="round white" data-more aria-label="Mehr">${ic("more")}</button>
      </div>
      <div class="rp-logo">${logoHTML(r)}</div>
    </div>
    <div class="rp-head"><h1>${esc(r.name)}</h1>${subtitle ? `<p>${esc(subtitle)}</p>` : ""}</div>
    <div class="stats">
      <div><b>${ic("star")} ${r.ratingAverage ? Number(r.ratingAverage).toFixed(1).replace(".", ",") : "–"}</b><span>${r.ratingCount || 0} Bewertungen</span></div>
      <div><b>${prep ? `${prep}–${prep + 5} Min.` : "–"}</b><span>Abholung</span></div>
      <div><b>${money.format((menu.minimum_order_cents || 0) / 100).replace(",00", "")}</b><span>Mindestwert</span></div>
    </div>
    <div class="points-banner"><span class="coin">H</span> 1 Punkt pro Euro · 100 Punkte = 1 € Rabatt</div>
    <div class="chips-bar" id="chips-bar">
      <div class="compact-head">
        <button type="button" class="round" data-go="/" aria-label="Schließen">${ic("x")}</button>
        <span class="mini-logo">${logoHTML(r)}</span>
        <span class="t"><b>${esc(r.name)}</b><span>Abholung${prep ? ` · ${prep}–${prep + 5} Min.` : ""}</span></span>
      </div>
      <div class="chips">
        <button type="button" class="chip icon ${state.menuQuery ? "on" : ""}" data-menu-search aria-label="Speisekarte durchsuchen">${ic("search")}</button>
        ${popular.length ? `<button type="button" class="chip on" data-jump="sec-pop">Beliebt</button>` : ""}
        ${categories.map((c, idx) => `<button type="button" class="chip ${!popular.length && idx === 0 ? "on" : ""}" data-jump="sec-${idx}">${esc(c)}</button>`).join("")}
      </div>
    </div>
    <div id="menu-search-wrap" class="${state.menuQuery ? "" : "hidden"}"><label class="searchbox menu-search">${ic("search")}<input id="menu-search" type="search" placeholder="In der Speisekarte suchen" value="${esc(state.menuQuery)}"></label></div>
    ${menu.error ? `<div class="err">${esc(menu.error)}</div>` : ""}
    ${!items.length && !menu.error ? `<div class="empty"><b>Gerade keine Online-Bestellung</b>Dieses Restaurant nimmt im Moment keine Abholbestellungen an. Du kannst aber einen Tisch reservieren.</div>` : ""}
    ${popHTML}${secHTML}
  </div>
  ${count ? `<button type="button" class="cartbar" data-go="/warenkorb"><span class="count">${count}</span><span class="lbl"><b>Warenkorb ansehen</b><small>+${Math.floor(total)} haviko.-Punkte</small></span><span class="sum">${money.format(total)}</span></button>` : ""}`;

  bindCommon();
  const findItem = id => items.find(i => i.id === id);
  app.querySelectorAll("[data-add]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); addItem(findItem(b.dataset.add)); }));
  app.querySelectorAll("[data-dec]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); decItem(findItem(b.dataset.dec)); }));
  app.querySelectorAll("[data-item]").forEach(el => el.addEventListener("click", () => openItemSheet(findItem(el.dataset.item))));
  app.querySelectorAll("[data-jump]").forEach(b => b.addEventListener("click", () => {
    app.querySelectorAll("[data-jump]").forEach(x => x.classList.toggle("on", x === b));
    document.getElementById(b.dataset.jump)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }));
  app.querySelector("[data-menu-search]").addEventListener("click", () => {
    const wrap = document.getElementById("menu-search-wrap");
    wrap.classList.toggle("hidden");
    if (!wrap.classList.contains("hidden")) document.getElementById("menu-search").focus();
  });
  const ms = document.getElementById("menu-search");
  ms.addEventListener("input", () => { state.menuQuery = ms.value; const p = ms.selectionStart; paintRestaurant(); const n = document.getElementById("menu-search"); n.focus(); n.setSelectionRange(p, p); });
  app.querySelector("[data-fav]")?.addEventListener("click", () => toggleFavorite(r.restaurantID));
  app.querySelectorAll("[data-share]").forEach(b => b.addEventListener("click", async () => {
    const url = `https://gastportal.haviko.de/#/r/${r.publicID}`;
    try { if (navigator.share) await navigator.share({ title: r.name, url }); else { await navigator.clipboard.writeText(url); toast("Link kopiert"); } } catch {}
  }));
  app.querySelector("[data-more]")?.addEventListener("click", () => openInfoSheet(r));
  const bar = document.getElementById("chips-bar");
  const onScroll = () => { if (!document.body.contains(bar)) return window.removeEventListener("scroll", onScroll); bar.classList.toggle("stuck", bar.getBoundingClientRect().top <= 0 && window.scrollY > 200); };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

function openSizeSheet(item) {
  openSheet(`<h2>${esc(item.name)}</h2><p class="sub">Wähle eine Größe</p>
    ${item.sizes.map(s => `<button type="button" class="size-opt" data-size="${esc(s.name)}"><span>${esc(s.name)}</span><b>${money.format(Number(s.price))}</b></button>`).join("")}
    <button type="button" class="btn-ghost" data-close>Abbrechen</button>`, sheet => {
    sheet.querySelectorAll("[data-size]").forEach(b => b.addEventListener("click", () => { closeSheet(); addItem(item, b.dataset.size); }));
  });
}
function openItemSheet(item) {
  if (!item) return;
  const t = tileFor(item);
  openSheet(`<div class="tile" style="height:180px;border-radius:20px;background:${t.color};margin-bottom:14px">${t.inner}</div>
    <h2>${esc(item.name)}</h2>
    ${item.description ? `<p class="sub">${esc(item.description)}</p>` : ""}
    ${item.allergens?.length ? `<p class="sub">Allergene: ${esc(item.allergens.join(", "))}</p>` : ""}
    ${(item.sizes || []).length
      ? item.sizes.map(s => `<button type="button" class="size-opt" data-size="${esc(s.name)}"><span>${esc(s.name)}</span><b>${money.format(Number(s.price))}</b></button>`).join("")
      : `<button type="button" class="cta" data-add-one><span>Hinzufügen</span><span>${money.format(Number(item.price))}</span></button>`}`, sheet => {
    sheet.querySelectorAll("[data-size]").forEach(b => b.addEventListener("click", () => { closeSheet(); addItem(item, b.dataset.size); }));
    sheet.querySelector("[data-add-one]")?.addEventListener("click", () => { closeSheet(); addItem(item); });
  });
}
function openInfoSheet(r) {
  const days = r.info?.dayAvailability || [];
  const names = ["", "Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  const order = [2, 3, 4, 5, 6, 7, 1];
  const hours = order.map(id => days.find(d => d.id === id)).filter(Boolean).map(d => `<div class="sum-row"><span>${names[d.id]}</span><span>${d.isOpen && d.windows?.length ? d.windows.map(w => `${minutesText(w.startMinutes)}–${minutesText(w.endMinutes)}`).join(", ") : "geschlossen"}</span></div>`).join("");
  openSheet(`<h2>${esc(r.name)}</h2>
    ${r.info?.address ? `<p class="sub">${esc(r.info.address)}</p>` : ""}
    ${hours ? `<div class="box sum-box" style="margin:0 0 12px">${hours}</div>` : (r.info?.openingHoursText ? `<p class="sub">${esc(r.info.openingHoursText)}</p>` : "")}
    <div class="list" style="margin:0">
      ${r.info?.phone ? `<a class="row" href="tel:${esc(r.info.phone.replace(/[^0-9+]/g, ""))}">${ic("phone")}<span class="t">${esc(r.info.phone)}</span>${ic("chev", "chev")}</a>` : ""}
      ${r.info?.website ? `<a class="row" href="${esc(r.info.website.startsWith("http") ? r.info.website : "https://" + r.info.website)}" target="_blank" rel="noopener">${ic("globe")}<span class="t">Webseite</span>${ic("chev", "chev")}</a>` : ""}
      <a class="row" href="${esc(reservationURL(r))}">${ic("calendar")}<span class="t">Tisch reservieren</span>${ic("chev", "chev")}</a>
      ${r.restaurantID ? `<a class="row" href="#" data-reviews>${ic("chatStar")}<span class="t">Bewertungen</span>${ic("chev", "chev")}</a>
      <a class="row danger" href="#" data-report>${ic("alert")}<span class="t">Restaurant melden</span>${ic("chev", "chev")}</a>` : ""}
    </div>`, sheet => {
    sheet.querySelector("[data-reviews]")?.addEventListener("click", e => { e.preventDefault(); openReviews(r); });
    sheet.querySelector("[data-report]")?.addEventListener("click", e => { e.preventDefault(); openReport(r); });
  });
}

// ---------------------------------------------------------------------------
// Warenkorb (1:1 App)
// ---------------------------------------------------------------------------
function renderCart() {
  const r = state.restaurant;
  const lines = cartLines();
  if (!r || !lines.length) return go(r ? `/r/${r.publicID}` : "/");
  const total = cartTotal();
  const disc = discountEuro();
  const inCart = new Set(lines.map(l => l.item.id));
  const upsell = menuItems().filter(i => !inCart.has(i.id)).sort((a, b) => ((state.menu.popular_ids || []).includes(b.id) ? 1 : 0) - ((state.menu.popular_ids || []).includes(a.id) ? 1 : 0)).slice(0, 6);
  const min = (state.menu.minimum_order_cents || 0) / 100;
  app.innerHTML = `<div class="screen" style="padding-bottom:120px">
    <div class="sheet-head"><button type="button" class="round" data-go="/r/${esc(r.publicID)}" aria-label="Zurück">${ic("back")}</button><div><h1>Warenkorb</h1><p>${esc(r.name)} · Abholung</p></div></div>
    <div class="group-title">Deine Artikel</div>
    <div class="box">${lines.map(l => `<div class="cart-line">${letterTile(l.item.name)}
      <div class="t"><b>${esc(l.item.name)}</b><span>${l.size ? esc(l.size) + " · " : ""}${money.format(l.price)}</span></div>
      <div class="r"><b>${money.format(l.price * l.quantity)}</b><span class="qty"><button type="button" data-minus="${esc(l.key)}" aria-label="Weniger">${ic(l.quantity === 1 ? "trash" : "minus")}</button>${l.quantity}<button type="button" data-plus="${esc(l.key)}" aria-label="Mehr">${ic("plus")}</button></span></div>
    </div>`).join("")}</div>
    ${upsell.length ? `<div class="group-title">Passt dazu</div><div class="upsell">${upsell.map(i => `<div class="up">${letterTile(i.name)}<b>${esc(i.name)}</b><span>${(i.sizes || []).length ? "ab " + money.format(Math.min(...i.sizes.map(s => Number(s.price)))) : money.format(Number(i.price))}</span><button type="button" data-up="${esc(i.id)}">${ic("plus")} Hinzufügen</button></div>`).join("")}</div>` : ""}
    <div class="group-title">Notiz für das Restaurant</div>
    <textarea class="note" id="note" maxlength="300" placeholder="Zum Beispiel: Pizza bitte gut durch">${esc(state.note)}</textarea>
    ${state.points >= 100 ? `<div class="redeem" data-redeem><span class="coin">H</span><span class="t">haviko.-Punkte einlösen<br><small>${state.points} Punkte · bis zu ${money.format(Math.floor(state.points / 100))}</small></span><span class="switch ${state.redeem ? "on" : ""}"></span></div>` : ""}
    <div class="group-title">Zusammenfassung</div>
    <div class="box sum-box">
      <div class="sum-row"><span>Zwischensumme</span><span>${money.format(total)}</span></div>
      <div class="sum-row"><span>Servicegebühr</span><span>${money.format(0)}</span></div>
      ${disc ? `<div class="sum-row"><span>haviko.-Punkte</span><span class="green">−${money.format(disc)}</span></div>` : ""}
      <div class="sum-row total"><span>Gesamt</span><span>${money.format(total - disc)}</span></div>
      <div class="earn"><span class="coin">H</span>Du sammelst <b>+${Math.floor(total - disc)} Punkte</b></div>
    </div>
    ${min && total < min ? `<div class="err">Mindestbestellwert: ${money.format(min)}</div>` : ""}
  </div>
  <div class="bottom-cta"><button type="button" class="cta" data-go="/kasse" ${min && total < min ? "disabled" : ""}><span>Zur Kasse</span><span>${money.format(total - disc)}</span></button></div>`;
  bindCommon();
  app.querySelectorAll("[data-plus]").forEach(b => b.addEventListener("click", () => { state.cart[b.dataset.plus] += 1; renderCart(); }));
  app.querySelectorAll("[data-minus]").forEach(b => b.addEventListener("click", () => { state.cart[b.dataset.minus] -= 1; if (!state.cart[b.dataset.minus]) delete state.cart[b.dataset.minus]; renderCart(); }));
  app.querySelectorAll("[data-up]").forEach(b => b.addEventListener("click", () => { const i = menuItems().find(x => x.id === b.dataset.up); if ((i.sizes || []).length) openSizeSheet(i); else { state.cart[i.id] = (state.cart[i.id] || 0) + 1; renderCart(); } }));
  document.getElementById("note").addEventListener("input", e => { state.note = e.target.value; });
  app.querySelector("[data-redeem]")?.addEventListener("click", () => { state.redeem = !state.redeem; renderCart(); });
}

// ---------------------------------------------------------------------------
// Kasse (1:1 App)
// ---------------------------------------------------------------------------
async function loadDeliveryRules(publicID) {
  state.deliveryRules = state.deliveryRules || {};
  if (publicID in state.deliveryRules) return state.deliveryRules[publicID];
  try { state.deliveryRules[publicID] = await rpc("direct_delivery_public_rules", { p_public_id: publicID }); }
  catch { state.deliveryRules[publicID] = { enabled: false }; }
  return state.deliveryRules[publicID];
}
function deliveryFee(rules, subtotal) {
  if (!rules?.enabled) return 0;
  if (rules.free_delivery_from != null && subtotal >= Number(rules.free_delivery_from)) return 0;
  return Number(rules.delivery_fee || 0);
}

function renderCheckout(error = "") {
  const r = state.restaurant;
  if (!r || !cartLines().length) return go("/");
  if (!state.deliveryRules || !(r.publicID in state.deliveryRules)) {
    loadDeliveryRules(r.publicID).then((loaded) => { if (loaded?.enabled && document.getElementById("place")) renderCheckout(error); });
  }
  if (!state.deliveryAddress) { try { state.deliveryAddress = JSON.parse(localStorage.getItem("haviko.gast.address") || "null"); } catch {} }
  state.onlinePay = state.onlinePay || {};
  if (!(r.publicID in state.onlinePay)) {
    state.onlinePay[r.publicID] = false;
    rpc("restaurant_online_payment", { p_public_id: r.publicID }, { auth: false })
      .then((ok) => { state.onlinePay[r.publicID] = ok === true; if (ok === true && document.getElementById("place")) renderCheckout(error); })
      .catch(() => {});
  }
  const online = state.onlinePay[r.publicID] === true && state.payOnline !== false;
  const rules = state.deliveryRules?.[r.publicID] || { enabled: false };
  const delivery = rules.enabled && state.fulfillment === "delivery";
  const p = state.overview?.profile || {};
  const subtotal = cartTotal();
  const fee = delivery ? deliveryFee(rules, subtotal) : 0;
  const total = subtotal + fee;
  const disc = discountEuro();
  const addr = state.deliveryAddress || {};
  const minMissing = delivery && subtotal < Number(rules.minimum_order || 0);
  const name = state.checkoutName ?? (p.displayName || state.overview?.name || "");
  const phone = state.checkoutPhone ?? (p.phone || "");
  app.innerHTML = `<div class="screen" style="padding-bottom:140px">
    <div class="sheet-head"><button type="button" class="round" data-go="/warenkorb" aria-label="Zurück">${ic("back")}</button><div><h1>Kasse</h1><p>${delivery ? "Lieferung" : "Abholung"} · Zahlung ${delivery ? "an der Tür" : "vor Ort"}</p></div></div>
    ${rules.enabled ? `<div class="fulfill"><button type="button" class="${delivery ? "" : "on"}" data-fulfill="pickup">${ic("takeout")}<span>Abholen</span></button><button type="button" class="${delivery ? "on" : ""}" data-fulfill="delivery">${ic("bike")}<span>Liefern</span></button></div>` : ""}
    <div class="group-title">Deine Angaben</div>
    <div class="box">
      <label class="field-row">${ic("user")}<input id="co-name" autocomplete="name" placeholder="Name" value="${esc(name)}"></label>
      <label class="field-row">${ic("phone")}<input id="co-phone" type="tel" autocomplete="tel" placeholder="Telefon" value="${esc(phone)}"></label>
    </div>
    ${delivery ? `<div class="group-title">Lieferadresse</div>
    <div class="box">
      <label class="field-row">${ic("home")}<input id="co-street" autocomplete="street-address" placeholder="Straße und Hausnummer" value="${esc(addr.street || "")}"></label>
      <label class="field-row"><span style="width:22px"></span><input id="co-postal" inputmode="numeric" maxlength="5" autocomplete="postal-code" placeholder="PLZ" value="${esc(addr.postal || "")}" style="max-width:110px"><input id="co-city" autocomplete="address-level2" placeholder="Ort" value="${esc(addr.city || "")}"></label>
    </div>
    <p class="fine" style="margin:6px 4px 0">Wir liefern in: ${esc((rules.postal_codes || []).join(", "))}${Number(rules.minimum_order) ? ` · Mindestbestellwert ${money.format(rules.minimum_order)}` : ""}</p>` : ""}
    <div class="group-title">${delivery ? "Lieferzeit" : "Abholzeit"}</div>
    <div class="box"><div class="field-row" style="height:54px">${ic("clock")}<span style="font-size:18px">${delivery && rules.minutes ? `ca. ${rules.minutes} Minuten` : "So schnell wie möglich"}</span></div></div>
    <div class="group-title">Zahlungsart</div>
    <div class="box">
      ${state.onlinePay?.[r.publicID] ? `<div class="pay" data-paymode="online"><span class="ic" style="background:#0a8f70">${ic("card")}</span><span class="t"><b>Jetzt online bezahlen</b><span>Karte, Apple Pay oder Google Pay</span></span><span class="radio ${online ? "on" : ""}"></span></div>` : ""}
      <div class="pay" data-paymode="later"><span class="ic" style="background:var(--action)">${ic("cash")}</span><span class="t"><b>${delivery ? "Bei Lieferung bezahlen" : "Vor Ort bezahlen"}</b><span>${delivery ? "Bar oder Karte an der Tür" : "Bar oder Karte bei Abholung"}</span></span><span class="radio ${online ? "" : "on"}"></span></div>
    </div>
    <div class="group-title">Zusammenfassung</div>
    <div class="box sum-box">
      <div class="sum-row"><span>Zwischensumme</span><span>${money.format(subtotal)}</span></div>
      ${delivery ? `<div class="sum-row"><span>Liefergebühr</span><span>${fee ? money.format(fee) : "kostenlos"}</span></div>` : ""}
      ${disc ? `<div class="sum-row"><span>haviko.-Punkte</span><span class="green">−${money.format(disc)}</span></div>` : ""}
      <div class="sum-row total"><span>${online ? "Gesamt" : delivery ? "Zu zahlen bei Lieferung" : "Zu zahlen vor Ort"}</span><span>${money.format(total - disc)}</span></div>
      <div class="earn"><span class="coin">H</span>Du sammelst <b>+${Math.floor(subtotal - disc)} Punkte</b></div>
    </div>
    ${minMissing ? `<div class="err">Mindestbestellwert für Lieferung: ${money.format(rules.minimum_order)}</div>` : ""}
    ${error ? `<div class="err">${esc(error)}</div>` : ""}
  </div>
  <div class="bottom-cta"><button type="button" class="cta" id="place" ${minMissing ? "disabled" : ""}><span>Zahlungspflichtig bestellen</span><span>${money.format(total - disc)}</span></button>
    <p class="fine">Mit der Bestellung akzeptierst du die <a href="https://haviko.de/nutzungsbedingungen/" target="_blank" rel="noopener">Nutzungsbedingungen</a> und die <a href="https://haviko.de/datenschutz/" target="_blank" rel="noopener">Datenschutzhinweise</a>.</p></div>`;
  bindCommon();
  document.getElementById("co-name").addEventListener("input", e => { state.checkoutName = e.target.value; });
  document.getElementById("co-phone").addEventListener("input", e => { state.checkoutPhone = e.target.value; });
  document.getElementById("place").addEventListener("click", placeOrder);
  document.querySelectorAll("[data-paymode]").forEach(b => b.addEventListener("click", () => { saveAddressInputs(); state.payOnline = b.dataset.paymode === "online"; renderCheckout(); }));
  document.querySelectorAll("[data-fulfill]").forEach(b => b.addEventListener("click", () => { saveAddressInputs(); state.fulfillment = b.dataset.fulfill; renderCheckout(); }));
  ["co-street", "co-postal", "co-city"].forEach(id => document.getElementById(id)?.addEventListener("input", saveAddressInputs));
}
function saveAddressInputs() {
  if (!document.getElementById("co-street")) return;
  state.deliveryAddress = {
    street: document.getElementById("co-street").value,
    postal: document.getElementById("co-postal").value,
    city: document.getElementById("co-city").value
  };
  try { localStorage.setItem("haviko.gast.address", JSON.stringify(state.deliveryAddress)); } catch {}
}

const TQ_ACTIVE_KEY = "haviko_table_qr_active";

async function stripePay(body) {
  const r = await fetch(`${SUPABASE_URL}/functions/v1/stripe-pay`, {
    method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body)
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || "payment_failed");
  return data;
}

async function placeOrder() {
  const btn = document.getElementById("place");
  const name = document.getElementById("co-name").value.trim();
  const phone = document.getElementById("co-phone").value.trim();
  if (!name || phone.replace(/\D/g, "").length < 6) return renderCheckout("Bitte gib deinen Namen und eine Telefonnummer an.");
  const rules = state.deliveryRules?.[state.restaurant.publicID];
  const delivery = rules?.enabled && state.fulfillment === "delivery";
  saveAddressInputs();
  const addr = state.deliveryAddress || {};
  if (delivery) {
    if ((addr.street || "").trim().length < 3 || !/^\d{5}$/.test((addr.postal || "").trim()) || (addr.city || "").trim().length < 2) return renderCheckout("Bitte gib eine vollständige Lieferadresse an.");
    if (!(rules.postal_codes || []).includes((addr.postal || "").trim())) return renderCheckout("Leider liefert das Restaurant nicht an diese Postleitzahl.");
  }
  btn.disabled = true;
  btn.firstElementChild.textContent = "Wird gesendet …";
  const r = state.restaurant;
  const lines = cartLines();
  const disc = discountEuro();
  const requestID = state.requestID;
  try {
    const params = {
      p_public_id: r.publicID, p_request_id: requestID, p_name: name, p_phone: phone,
      p_cart: lines.map(l => ({ id: l.item.id, quantity: l.quantity, displayed_price: l.price, ...(l.size ? { size: l.size } : {}) })),
      p_note: state.note.trim(), p_redeem_points: disc * 100
    };
    const status = delivery
      ? await rpc("create_direct_delivery_order", { ...params, p_street: addr.street.trim(), p_postal_code: addr.postal.trim(), p_city: addr.city.trim() })
      : await rpc("create_direct_pickup_order_with_points", params);
    const order = {
      id: status.id, requestID, publicID: r.publicID, restaurantName: r.name, logo: r.info?.logoData || null,
      fulfillment: delivery ? "delivery" : "pickup",
      deliveryAddress: delivery ? `${addr.street.trim()}, ${addr.postal.trim()} ${addr.city.trim()}` : null,
      createdAt: new Date().toISOString(), status: status.status || "pending", total: Number(status.total ?? cartTotal() - disc),
      itemsText: lines.map(l => (l.quantity > 1 ? `${l.quantity}× ` : "") + l.item.name + (l.size ? ` (${l.size})` : "")).join(", "),
      items: lines.map(l => ({ id: l.item.id, quantity: l.quantity, size: l.size }))
    };
    applyStatus(order, status);
    upsertOrder(order);
    state.cart = {}; state.note = ""; state.redeem = false; state.requestID = crypto.randomUUID();
    if (disc) state.points = Math.max(0, (state.points || 0) - disc * 100);
    if (state.onlinePay?.[r.publicID] && state.payOnline !== false) {
      btn.firstElementChild.textContent = "Weiter zur Zahlung …";
      try {
        const pay = await stripePay({ action: "order_checkout", orderID: order.id, requestID });
        if (pay.url) { location.href = pay.url; return; }
      } catch {}
      order.payError = true; upsertOrder(order);
    }
    go(`/bestellung/${order.id}`);
  } catch (e) {
    renderCheckout(e.message);
  }
}

// ---------------------------------------------------------------------------
// Live-Status
// ---------------------------------------------------------------------------
function liveCard(o) {
  const failed = o.status === "rejected" || o.status === "cancelled";
  const step = { pending: 0, accepted: 1, preparing: 2, ready: 3, completed: 3 }[o.status] ?? 0;
  const due = o.dueAt ? new Date(o.dueAt) : null;
  const icon = failed ? "x" : (step >= 3 ? "check" : step === 2 ? "flame" : "hourglass");
  return `<div class="live ${failed ? "failed" : ""}" data-track="${esc(o.id)}">
    <div class="top"><div class="t"><small>${o.fulfillment === "delivery" ? "Lieferung" : "Abholung"} · ${esc(o.restaurantName)}</small><h3>${esc(STATUS_TITLES[o.status] || "Bestellung erfasst")}</h3>
      ${due && !failed && step < 3 ? `<div class="eta">Fertig ca. um ${due.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })} Uhr</div>` : ""}</div>
      <span class="ring">${ic(icon)}</span></div>
    ${failed ? "" : `<div class="bars"><i class="${step >= 1 ? "on" : ""}" style="${step === 0 ? "background:var(--gold)" : ""}"></i><i class="${step >= 2 ? "on" : ""}"></i><i class="${step >= 3 ? "on" : ""}"></i></div>
    <div class="lbls"><span>Bestätigt</span><span>Zubereitung</span><span>${o.fulfillment === "delivery" ? "Unterwegs" : "Abholbereit"}</span></div>`}
  </div>`;
}
function renderTracking(id) {
  const o = storedOrders().find(x => x.id === id);
  if (!o) return go("/bestellungen");
  setTimeout(() => document.getElementById("pay-now")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const pay = await stripePay({ action: "order_checkout", orderID: o.id, requestID: o.requestID });
      if (!pay.url) throw new Error();
      location.href = pay.url;
    } catch {
      btn.disabled = false;
      toast("Online-Bezahlung ist gerade nicht möglich. Du kannst vor Ort bezahlen.", 4500);
    }
  }), 0);
  setTimeout(() => document.getElementById("pay-check")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const res = await stripePay({ action: "order_confirm", orderID: o.id, requestID: o.requestID });
      o.paid = !!res.paid; o.payError = !res.paid; o.payCheck = false; upsertOrder(o); renderTracking(id);
    } catch {
      btn.disabled = false;
      toast("Die Zahlung ist noch nicht bestätigt. Versuch es gleich noch einmal.", 4500);
    }
  }), 0);
  app.innerHTML = `<div class="screen">
    <div class="sheet-head"><button type="button" class="round" data-go="/bestellungen" aria-label="Zurück">${ic("back")}</button><div><h1>Deine Bestellung</h1><p>${esc(o.restaurantName)} · ${o.fulfillment === "delivery" ? "Lieferung" : "Abholung"}</p></div></div>
    <div style="height:10px"></div>
    ${liveCard(o)}
    ${o.paid ? `<div class="box" style="margin-top:12px"><div class="field-row" style="height:50px">${ic("check")}<span style="font-size:16px;font-weight:600;color:var(--action)">Online bezahlt</span></div></div>`
      : o.payCheck && !["rejected", "cancelled"].includes(o.status) ? `<div class="box" style="margin-top:12px;padding:12px 14px"><b>Zahlung wird geprüft</b><p style="margin:4px 0 10px;color:var(--muted, #8e8e93)">Wir konnten deine Zahlung noch nicht bestätigen. Prüfe es gleich noch einmal.</p><button type="button" class="btn-soft" id="pay-check" style="width:100%">${ic("check")} Zahlung prüfen</button></div>`
      : o.payError && !["rejected", "cancelled", "completed"].includes(o.status) ? `<div class="box" style="margin-top:12px;padding:12px 14px"><b>Zahlung nicht abgeschlossen</b><p style="margin:4px 0 10px;color:var(--muted, #8e8e93)">Du kannst jetzt online bezahlen oder vor Ort.</p><button type="button" class="cta" id="pay-now" style="width:100%"><span>Jetzt online bezahlen</span><span>${money.format(Number(o.total || 0))}</span></button></div>` : ""}
    <div class="group-title">Bestellung</div>
    <div class="box sum-box">
      <div class="sum-row" style="color:var(--muted)"><span>${esc(o.itemsText || "")}</span></div>
      <div class="sum-row total"><span>Zu zahlen vor Ort</span><span>${money.format(Number(o.total || 0))}</span></div>
      ${o.pointsEarned ? `<div class="earn"><span class="coin">H</span>Gesammelt <b>+${o.pointsEarned} Punkte</b></div>` : ""}
    </div>
    ${o.receiptToken ? `<div style="margin:14px 16px"><a class="btn-soft" href="#/beleg/${encodeURIComponent(o.receiptToken)}">${ic("receipt")} Rechnung ansehen</a></div>` : ""}
  </div>${tabbar("bestellungen")}`;
  bindCommon();
  if (!FINAL.includes(o.status)) {
    state.pollTimer = setInterval(async () => {
      try {
        const s = await rpc("direct_pickup_order_status", { p_id: o.id, p_request_id: o.requestID });
        if (!s || route()[0] !== "bestellung") return;
        applyStatus(o, s); upsertOrder(o); renderTracking(id);
      } catch {}
    }, 8000);
  }
}

// ---------------------------------------------------------------------------
// Bestellungen-Tab
// ---------------------------------------------------------------------------
async function renderOrders(skipRefresh = false) {
  let list = storedOrders();
  const groups = { all: list, active: list.filter(o => !FINAL.includes(o.status)), done: list.filter(o => o.status === "completed"), cancelled: list.filter(o => o.status === "rejected" || o.status === "cancelled") };
  const shown = groups[state.orderFilter] || list;
  const live = groups.active[0];
  const byMonth = {};
  shown.forEach(o => { const k = new Date(o.createdAt).toLocaleDateString("de-DE", { month: "long", year: "numeric" }); (byMonth[k] ||= []).push(o); });
  const card = o => {
    const cls = o.status === "completed" ? "done" : (o.status === "rejected" || o.status === "cancelled") ? "bad" : "";
    const when = new Date(o.createdAt).toLocaleString("de-DE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const logo = imgSrc(o.logo);
    return `<div class="ocard" data-track="${esc(o.id)}">
      <div class="h"><span class="logo-sm">${logo ? `<img src="${esc(logo)}" alt="">` : ic("utensils")}</span><span class="t"><b>${esc(o.restaurantName)}</b><span>Abholung · ${esc(when)}</span></span><span class="st ${cls}">${esc(STATUS_TITLES[o.status] || "Erfasst")}</span></div>
      <div class="items">${esc(o.itemsText || "")}</div>
      <div class="f"><b>${money.format(Number(o.total || 0))}</b><button type="button" class="again" data-again="${esc(o.id)}">${ic("refresh")} Nochmal</button></div>
    </div>`;
  };
  const chip = (key, label) => `<button type="button" class="chip outline ${state.orderFilter === key ? "on" : ""}" data-filter="${key}">${label} <small>${groups[key].length}</small></button>`;
  app.innerHTML = `<div class="screen">
    <div class="titlebar"><h1>Bestellungen</h1><div class="actions"><button type="button" class="round" data-receipts aria-label="Belege">${ic("receipt")}</button><button type="button" class="round" data-bell aria-label="Mitteilungen">${ic("bell")}</button></div></div>
    ${devBanner()}
    <div style="height:14px"></div>
    ${live ? liveCard(live) : ""}
    <div class="chips">${chip("all", "Alle")}${chip("active", "Aktiv")}${chip("done", "Abgeschlossen")}${chip("cancelled", "Storniert")}</div>
    ${shown.length ? Object.entries(byMonth).map(([m, os]) => `<div class="month">${esc(m)}</div>${os.map(card).join("")}`).join("")
      : `<div class="empty"><b>Noch keine Bestellungen</b>Bestelle bei einem Restaurant zur Abholung - hier siehst du dann den Live-Status.</div>`}
  </div>${tabbar("bestellungen")}`;
  bindCommon();
  app.querySelectorAll("[data-filter]").forEach(b => b.addEventListener("click", () => { state.orderFilter = b.dataset.filter; renderOrders(true); }));
  app.querySelectorAll("[data-track]").forEach(el => el.addEventListener("click", e => { if (e.target.closest("[data-again]")) return; go(`/bestellung/${el.dataset.track}`); }));
  app.querySelectorAll("[data-again]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); reorder(b.dataset.again); }));
  app.querySelector("[data-receipts]").addEventListener("click", openReceipts);
  if (!skipRefresh && groups.active.length) {
    await refreshOrders();
    if (route()[0] === "bestellungen") renderOrders(true);
  }
}
async function reorder(id) {
  const o = storedOrders().find(x => x.id === id);
  if (!o?.publicID) return;
  const known = restaurantByPublicID(o.publicID);
  state.restaurant = known || { publicID: o.publicID, name: o.restaurantName, info: { logoData: o.logo } };
  state.menu = null;
  await renderRestaurant(o.publicID);
  state.cart = {}; state.cartPublicID = o.publicID;
  (o.items || []).forEach(i => { if (menuItems().some(m => m.id === i.id)) { const k = i.size ? `${i.id}::${i.size}` : i.id; state.cart[k] = (state.cart[k] || 0) + i.quantity; } });
  go("/warenkorb");
}

// ---------------------------------------------------------------------------
// Wallet
// ---------------------------------------------------------------------------
async function renderWallet() {
  const pts = Number(state.points ?? state.overview?.havikoPoints ?? 0);
  const [tier, next, lo, hi] = pts < 1000 ? ["Bronze", "Silber", 0, 1000] : pts < 2000 ? ["Silber", "Gold", 1000, 2000] : ["Gold", null, 2000, 2000];
  const progress = next ? Math.max(0, Math.min(1, (pts - lo) / (hi - lo))) : 1;
  const stamps = allRestaurants().filter(r => r.loyalty).map(r => stampCard(r)).join("");
  app.innerHTML = `<div class="screen">
    <div class="titlebar"><h1>Wallet</h1><div class="actions"><button type="button" class="round" data-bell aria-label="Mitteilungen">${ic("bell")}</button></div></div>
    ${devBanner()}
    <div style="height:14px"></div>
    <div class="pcard"><small>haviko.-Punkte</small>
      <div class="bal"><span class="coin big">H</span>${pts.toLocaleString("de-DE")}</div>
      <p>entspricht ${money.format(Math.floor(pts / 100))} Guthaben · in allen haviko.-Restaurants</p>
      <div class="tier">${tier}${next ? ` · noch ${(hi - pts).toLocaleString("de-DE")} Punkte bis ${next}` : " · höchste Stufe"}</div>
      <div class="prog"><i style="width:${(progress * 100).toFixed(1)}%"></i></div>
    </div>
    <div class="wbtns">
      <button type="button" data-qr>${ic("qr")}Code zeigen</button>
      <button type="button" data-rewards>${ic("gift")}Prämien</button>
      <button type="button" data-receipts>${ic("history")}Verlauf</button>
    </div>
    <div class="group-title">Zahlungsarten</div>
    <div class="box">
      <div class="pay"><span class="ic" style="background:var(--action)">${ic("cash")}</span><span class="t"><b>Vor Ort bezahlen</b><span>Bar oder Karte im Restaurant</span></span><span class="tag">Standard</span></div>
      <div class="pay"><span class="ic" style="background:#0a8f70">${ic("card")}</span><span class="t"><b>Online bezahlen</b><span>Karte, Apple Pay oder Google Pay an der Kasse, wenn das Restaurant es anbietet</span></span></div>
    </div>
    <div class="sec-head" style="padding-top:22px"><h2 style="font-family:var(--rounded);font-size:21px;color:var(--forest)">Stempelkarten</h2></div>
    ${stamps || `<div class="empty"><b>Noch keine Stempelkarten</b>Sammle Stempel bei jedem Besuch in einem haviko.-Restaurant.</div>`}
  </div>${tabbar("wallet")}`;
  bindCommon();
  app.querySelector("[data-rewards]").addEventListener("click", () => openSheet(`<h2>Prämien</h2><p class="sub">100 haviko.-Punkte = 1 € Rabatt. Löse deine Punkte im Warenkorb ein.</p>${stamps || '<p class="sub">Noch keine Stempelkarten.</p>'}`));
  app.querySelector("[data-receipts]").addEventListener("click", openReceipts);
  if (state.points == null) {
    const p = await rpc("get_my_haviko_points").catch(() => null);
    if (typeof p === "number") { state.points = p; if (route()[0] === "wallet") renderWallet(); }
  }
}
function stampCard(r) {
  const l = r.loyalty;
  const need = Math.max(1, l.visitsRequired || 5);
  const have = l.stampsIntoCurrentCard || 0;
  return `<div class="stamp"><b>${esc(r.name)}</b><small>${have} von ${need} Besuchen${l.rewardsEarned ? ` · ${l.rewardsEarned} Prämie bereit` : ""}</small>
    <div class="dots">${Array.from({ length: need }, (_, i) => `<i class="${i < have ? "on" : ""}"></i>`).join("")}</div>
    ${l.voucherCode ? `<div class="code">${esc(l.voucherCode)}</div>` : ""}</div>`;
}

// ---------------------------------------------------------------------------
// Profil
// ---------------------------------------------------------------------------
function renderProfile() {
  const o = state.overview;
  const name = o.profile?.displayName || o.name || "Gast";
  const initials = name.split(" ").filter(Boolean).slice(0, 2).map(s => s[0].toUpperCase()).join("") || "G";
  const row = (icon, label, attr, cls = "") => `<button type="button" class="row ${cls}" ${attr}>${ic(icon)}<span class="t">${label}</span>${ic("chev", "chev")}</button>`;
  app.innerHTML = `<div class="screen">
    <div class="titlebar"><h1>Profil</h1><div class="actions"><button type="button" class="round" data-bell aria-label="Mitteilungen">${ic("bell")}</button></div></div>
    ${devBanner()}
    <div class="group-title">haviko. ID</div>
    <div class="list">
      <div class="acct" data-edit><span class="avatar hid-av">${state.hid ? hidAvatar() : esc(initials)}</span><span class="t"><b>${esc(name)}</b><span>${esc(o.email)}</span>${state.hid?.haviko_id ? `<span class="hid-no">${ic("idkey")}${esc(state.hid.haviko_id)}</span>` : ""}</span>${ic("chev", "chev")}</div>
      <a class="row" href="${HV_ID_URL}">${ic("idkey")}<span class="t">haviko. ID verwalten</span>${ic("chev", "chev")}</a>
      <a class="row" href="${HV_ID_URL}#apps">${ic("apps")}<span class="t">Verbundene Apps</span>${ic("chev", "chev")}</a>
      <a class="row" href="https://id.haviko.de/?from=business">${ic("store")}<span class="t">Mein Restaurant</span>${ic("chev", "chev")}</a>
    </div>
    <p class="hid-note">Dein Gastkonto ist deine haviko. ID. Damit meldest du dich auch im Website Builder, bei Domains und in allen weiteren haviko.-Apps an.</p>
    <div class="group-title">Meine Aktivitäten</div>
    <div class="list">
      ${row("file", "Digitale Belege", "data-receipts")}
      ${row("seal", "Stempelkarten und Vorteile", 'data-go="/wallet"')}
      ${row("chatStar", "Bewertungen", "data-myreviews")}
      ${row("chat", "Haviki fragen", "data-chat")}
    </div>
    <div class="group-title">App</div>
    <div class="list">
      <a class="row" href="https://apps.apple.com/app/id6794772408" target="_blank" rel="noopener">${ic("phoneApp")}<span class="t">Unsere Apps</span>${ic("chev", "chev")}</a>
      ${row("info", "Über die App", "data-about")}
      <a class="row" href="https://support.haviko.de/" target="_blank" rel="noopener">${ic("help")}<span class="t">Hilfe</span>${ic("chev", "chev")}</a>
      <a class="row" href="https://haviko.de/datenschutz/" target="_blank" rel="noopener">${ic("file")}<span class="t">Datenschutz</span>${ic("chev", "chev")}</a>
      <a class="row" href="https://haviko.de/nutzungsbedingungen/" target="_blank" rel="noopener">${ic("file")}<span class="t">Nutzungsbedingungen</span>${ic("chev", "chev")}</a>
      <a class="row" href="https://haviko.de/impressum/" target="_blank" rel="noopener">${ic("info")}<span class="t">Impressum</span>${ic("chev", "chev")}</a>
    </div>
    <div class="group-title">Sitzung</div>
    <div class="list">
      ${row("logout", "Abmelden", "data-logout", "danger")}
      ${row("trash", "Konto löschen", "data-delete", "danger")}
    </div>
  </div>${tabbar("profil")}`;
  bindCommon();
  app.querySelector("[data-edit]").addEventListener("click", openProfileEditor);
  app.querySelector("[data-receipts]").addEventListener("click", openReceipts);
  app.querySelector("[data-about]").addEventListener("click", () => openSheet(`<h2>haviko. Gastportal</h2><p class="sub">Bestellen, reservieren und haviko.-Punkte sammeln - im Web genauso wie in der App.</p><a class="cta center" href="https://apps.apple.com/app/id6794772408" target="_blank" rel="noopener">App laden</a>`));
  app.querySelector("[data-myreviews]").addEventListener("click", openMyReviews);
  app.querySelector("[data-chat]").addEventListener("click", openChat);
  app.querySelector("[data-delete]").addEventListener("click", openDeleteAccount);
  app.querySelector("[data-logout]").addEventListener("click", async () => { await sessionApi("logout"); Session.clear(); state.overview = null; state.hid = null; state.login = { stage: "email", intent: "login", email: "", error: "", busy: false }; location.hash = ""; render(); });
}
function openProfileEditor() {
  const p = state.overview.profile || {};
  openSheet(`<h2>Persönliche Daten</h2><p class="sub">Name und Telefon helfen Restaurants, deine Bestellung und Reservierung schneller zuzuordnen.</p>
    <form class="form" id="pf">
      <label>Name<input name="name" value="${esc(p.displayName || state.overview.name || "")}" required></label>
      <label>Telefon<input name="phone" type="tel" value="${esc(p.phone || "")}"></label>
      <label>Straße<input name="street" value="${esc(p.street || "")}"></label>
      <label>Hausnummer<input name="house" value="${esc(p.houseNumber || "")}"></label>
      <label>PLZ<input name="zip" value="${esc(p.postalCode || "")}"></label>
      <label>Ort<input name="city" value="${esc(p.city || "")}"></label>
      <div id="pf-err"></div>
      <button class="cta center" type="submit">Speichern</button>
    </form>`, sheet => {
    sheet.querySelector("#pf").addEventListener("submit", async e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const payload = { p_display_name: f.get("name"), p_phone: f.get("phone"), p_street: f.get("street"), p_house_number: f.get("house"), p_postal_code: f.get("zip"), p_city: f.get("city"), p_dietary_notes: p.dietaryNotes || "" };
      try {
        await rpc("update_my_guest_account", payload);
        state.overview.profile = { ...p, displayName: payload.p_display_name, phone: payload.p_phone, street: payload.p_street, houseNumber: payload.p_house_number, postalCode: payload.p_postal_code, city: payload.p_city };
        closeSheet(); toast("Gespeichert"); render();
      } catch (err) { sheet.querySelector("#pf-err").innerHTML = `<div class="err" style="margin:0">${esc(err.message)}</div>`; }
    });
  });
}

// ---------------------------------------------------------------------------
// Sheets: Code, Belege, Mitteilungen
// ---------------------------------------------------------------------------
function openSheet(html, bind) {
  closeSheet();
  const back = document.createElement("div");
  back.className = "backdrop";
  back.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  back.addEventListener("click", e => { if (e.target === back || e.target.closest("[data-close]")) closeSheet(); });
  document.body.appendChild(back);
  bind?.(back.querySelector(".sheet"));
}
function closeSheet() { document.querySelectorAll(".backdrop").forEach(b => b.remove()); }

async function openWalletCode() {
  openSheet(`<h2>Dein haviko.-Code</h2><p class="sub">Zeig den Code im Restaurant, um Stempel und Punkte zu sammeln.</p><div class="qr-box" id="qr"><div class="spinner" style="margin:40px"></div></div>`);
  try {
    const code = await rpc("get_my_guest_wallet_code");
    const box = document.getElementById("qr");
    if (!box) return;
    const value = typeof code === "string" ? code : (code?.code || JSON.stringify(code));
    if (window.QRCode?.toDataURL) {
      const url = await window.QRCode.toDataURL(value, { margin: 1, width: 460, color: { dark: "#094038", light: "#ffffff" } });
      box.innerHTML = `<img src="${url}" alt="Dein QR-Code">`;
    } else box.innerHTML = `<p class="sub" style="font-family:ui-monospace,monospace">${esc(value)}</p>`;
  } catch (e) {
    const box = document.getElementById("qr");
    if (box) box.innerHTML = `<div class="err" style="margin:0">${esc(e.message)}</div>`;
  }
}
function openReceipts() {
  const list = (state.overview.receipts || []).slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  openSheet(`<h2>Digitale Belege</h2>${list.length ? `<div class="list" style="margin:8px 0 0">${list.map(r => `<a class="row" href="#/beleg/${encodeURIComponent(r.token)}" data-close>${ic("receipt")}<span class="t">${esc(r.restaurantName || r.invoiceNumber || "Beleg")}<br><small style="color:var(--muted)">${r.createdAt ? new Date(r.createdAt).toLocaleDateString("de-DE") : ""} · ${money.format(Number(r.grossAmount || 0))}</small></span>${ic("chev", "chev")}</a>`).join("")}</div>` : '<div class="empty"><b>Noch keine digitalen Belege</b></div>'}`);
}
async function openNotifications() {
  openSheet(`<h2>Mitteilungen</h2><div id="nl"><div class="spinner" style="margin:30px auto"></div></div>`);
  try {
    const list = await rpc("list_my_guest_notifications");
    const el = document.getElementById("nl");
    if (!el) return;
    el.innerHTML = (list || []).length ? list.map(n => `<div class="notif"><span class="dot">${ic("bell")}</span><span><b>${esc(n.title || "Mitteilung")}</b><span>${esc(n.body || n.message || "")}</span></span></div>`).join("") : '<div class="empty"><b>Keine neuen Mitteilungen</b></div>';
  } catch (e) {
    const el = document.getElementById("nl");
    if (el) el.innerHTML = `<div class="err" style="margin:0">${esc(e.message)}</div>`;
  }
}

// ---------------------------------------------------------------------------
// Beleg, Bewertungen, Melden, Haviki, Konto löschen (statt alter Seite)
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Bestellen am Tisch (QR-Code am Tisch: ?r=<publicID>&table=<tableID>)
// ---------------------------------------------------------------------------
const tableCartKey = (pid, tid) => `haviko.tablecart.${pid}.${tid}`.toLowerCase();

async function renderTableOrder(publicID, tableID) {
  clearInterval(state.pollTimer);
  app.innerHTML = `<div class="screen narrow"><div class="spinner" style="margin:80px auto"></div></div>`;
  let menu;
  try {
    menu = await rpc("get_table_qr_menu", { p_public_id: publicID, p_table_id: tableID }, { auth: false });
  } catch (e) {
    app.innerHTML = `<div class="screen narrow"><div class="empty" style="margin-top:80px"><b>Tisch nicht gefunden</b>${esc(e.message)}</div></div>`;
    return;
  }
  const key = tableCartKey(publicID, tableID);
  const cart = JSON.parse(localStorage.getItem(key) || "{}");
  const save = () => localStorage.setItem(key, JSON.stringify(cart));
  const products = (menu.products || []).map(p => ({ ...p, price: Number(p.price || 0) }));
  const byID = Object.fromEntries(products.map(p => [String(p.id).toLowerCase(), p]));
  Object.keys(cart).forEach(id => { if (!byID[id]) delete cart[id]; });
  const cats = [...(menu.categories || []), ...new Set(products.map(p => p.category))].filter((c, i, a) => c && a.indexOf(c) === i && products.some(p => p.category === c));
  const enabled = menu.orderingEnabled;
  const draw = () => {
    const count = Object.values(cart).reduce((a, n) => a + n, 0);
    const total = Object.entries(cart).reduce((a, [id, n]) => a + (byID[id]?.price || 0) * n, 0);
    const control = i => {
      const id = String(i.id).toLowerCase(), n = cart[id] || 0;
      if (!enabled) return "";
      return n ? `<span class="stepper"><button type="button" data-dec="${esc(id)}" aria-label="Weniger">${ic("minus")}</button>${n}<button type="button" data-add="${esc(id)}" aria-label="Mehr">${ic("plus")}</button></span>`
        : `<button type="button" class="add" data-add="${esc(id)}" aria-label="${esc(i.name)} hinzufügen">${ic("plus")}</button>`;
    };
    app.innerHTML = `<div class="screen narrow">
      <div class="sheet-head"><span class="round" style="background:var(--forest);color:#fff">${ic("utensils")}</span><div><h1>${esc(menu.table?.name || "Tisch")}</h1><p>${esc(menu.restaurantName || "")}${menu.table?.area ? ` · ${esc(menu.table.area)}` : ""}</p></div></div>
      ${enabled ? `<div class="tq-hint">${ic("bell")}<span>Wähle aus und schick die Bestellung ab. Das Personal bestätigt sie und bringt alles an deinen Tisch.</span></div>`
        : `<div class="tq-hint">${ic("utensils")}<span>Hier siehst du die Speisekarte. Zum Bestellen wende dich bitte an das Personal.</span></div>`}
      ${cats.length > 1 ? `<div class="tq-cats">${cats.map((c, i) => `<a href="#" data-jump="tq-${i}">${esc(c)}</a>`).join("")}</div>` : ""}
      ${cats.map((c, idx) => {
        const list = products.filter(p => p.category === c);
        return `<div class="m-sec" id="tq-${idx}"><h2>${esc(c)}</h2><span>${list.length} Artikel</span></div>
          ${list.map(i => { const t = tileFor(i); return `<div class="item">
            <div class="t"><div class="n">${esc(i.name)}</div>
              ${i.description ? `<div class="d">${esc(i.description)}</div>` : ""}
              ${i.allergens?.length ? `<div class="d">Allergene: ${esc(i.allergens.join(", "))}</div>` : ""}
              <div class="p">${money.format(i.price)}</div></div>
            <div class="tile"><div class="bg" style="background:${t.color}">${t.inner}</div>${control(i)}</div>
          </div>`; }).join("")}`;
      }).join("") || '<div class="empty"><b>Noch keine Speisekarte</b>Das Restaurant hat noch keine Produkte freigegeben.</div>'}
      <div style="height:110px"></div>
    </div>
    ${count ? `<button type="button" class="cartbar" data-review><span class="count">${count}</span><span class="lbl"><b>Bestellung prüfen</b><small>an ${esc(menu.table?.name || "deinen Tisch")}</small></span><span class="sum">${money.format(total)}</span></button>` : ""}`;
    app.querySelectorAll("[data-add]").forEach(b => b.addEventListener("click", () => { cart[b.dataset.add] = (cart[b.dataset.add] || 0) + 1; save(); draw(); }));
    app.querySelectorAll("[data-dec]").forEach(b => b.addEventListener("click", () => { cart[b.dataset.dec] -= 1; if (cart[b.dataset.dec] <= 0) delete cart[b.dataset.dec]; save(); draw(); }));
    app.querySelectorAll("[data-jump]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); document.getElementById(a.dataset.jump)?.scrollIntoView({ behavior: "smooth", block: "start" }); }));
    app.querySelector("[data-review]")?.addEventListener("click", review);
  };
  const review = () => {
    const lines = Object.entries(cart).map(([id, n]) => ({ p: byID[id], n })).filter(l => l.p);
    const total = lines.reduce((a, l) => a + l.p.price * l.n, 0);
    openSheet(`<h2>Deine Bestellung</h2><p class="sub">${esc(menu.table?.name || "Tisch")} · ${esc(menu.restaurantName || "")}</p>
      <div class="box sum-box">${lines.map(l => `<div class="sum-row"><span>${l.n}× ${esc(l.p.name)}</span><span>${money.format(l.p.price * l.n)}</span></div>`).join("")}
        <div class="sum-row total"><span>Gesamt</span><span>${money.format(total)}</span></div></div>
      <label class="tq-field"><span>Dein Name (optional)</span><input id="tq-name" maxlength="60" autocomplete="given-name"></label>
      <label class="tq-field"><span>Hinweis an die Küche (optional)</span><textarea id="tq-note" maxlength="300" rows="2" placeholder="z. B. ohne Zwiebeln"></textarea></label>
      <p class="sub" id="tq-err" style="color:#c83d4d"></p>
      <button type="button" class="cta" id="tq-send"><span>Bestellung abschicken</span><span>${money.format(total)}</span></button>
      <p class="sub" style="text-align:center;margin-top:8px">Bezahlen kannst du nach der Bestätigung online oder wie gewohnt beim Personal.</p>`, sheet => {
      sheet.querySelector("#tq-send").addEventListener("click", async () => {
        const btn = sheet.querySelector("#tq-send");
        btn.disabled = true; btn.firstElementChild.textContent = "Wird gesendet …";
        try {
          const res = await rpc("submit_table_qr_order", {
            p_public_id: publicID, p_table_id: tableID,
            p_items: lines.map(l => ({ id: l.p.id, quantity: l.n })),
            p_note: sheet.querySelector("#tq-note").value.trim(),
            p_guest_name: sheet.querySelector("#tq-name").value.trim()
          }, { auth: false });
          Object.keys(cart).forEach(k => delete cart[k]); save();
          closeSheet();
          localStorage.setItem(TQ_ACTIVE_KEY, JSON.stringify({ id: res.id, total: res.total, route: location.hash }));
          trackOrder(res.id, res.total);
        } catch (e) {
          sheet.querySelector("#tq-err").textContent = e.message;
          btn.disabled = false; btn.firstElementChild.textContent = "Bestellung abschicken";
        }
      });
    });
  };
  const trackOrder = (orderID, total) => {
    const paint = async status => {
      const s = { pending: ["hourglass", "Wartet auf Bestätigung", "Das Personal sieht deine Bestellung und bestätigt sie gleich."],
        accepted: ["check", "Bestellung angenommen", "Deine Bestellung ist in der Küche. Guten Appetit!"],
        declined: ["x", "Bestellung abgelehnt", "Bitte wende dich direkt an das Personal."] }[status] || ["hourglass", "Wird geprüft", ""];
      let pay = null;
      if (status === "accepted") { try { pay = await rpc("get_table_qr_order_payment", { p_order_id: orderID }, { auth: false }); } catch {} }
      const paid = pay?.payment_status === "paid";
      app.innerHTML = `<div class="screen narrow"><div class="tq-done ${status}">
        <span class="tq-icon">${ic(s[0])}</span><h1>${s[1]}</h1><p>${s[2]}</p><b>${money.format(Number(total || 0))}</b>
        ${paid ? `<p class="tq-paid">${ic("check")} Online bezahlt. Danke!</p>` : ""}
        ${pay?.can_pay ? `<button type="button" class="cta" id="tq-pay"><span>Jetzt online bezahlen</span><span>${money.format(Number(total || 0))}</span></button><p class="sub" id="tq-payerr" style="color:#c83d4d"></p>` : ""}
        <button type="button" class="btn-soft" id="tq-more">${ic("plus")} Weiter bestellen</button></div></div>`;
      app.querySelector("#tq-more").addEventListener("click", () => { clearInterval(state.pollTimer); localStorage.removeItem(TQ_ACTIVE_KEY); draw(); });
      app.querySelector("#tq-pay")?.addEventListener("click", async e => {
        const btn = e.currentTarget; btn.disabled = true; btn.firstElementChild.textContent = "Weiter zu Stripe …";
        try {
          const res = await stripePay({ action: "table_checkout", orderID });
          if (!/^https:\/\/checkout\.stripe\.com\//.test(res.url || "")) throw new Error();
          location.href = res.url;
        } catch { btn.disabled = false; btn.firstElementChild.textContent = "Jetzt online bezahlen"; app.querySelector("#tq-payerr").textContent = "Online-Bezahlung gerade nicht möglich. Bitte beim Personal bezahlen."; }
      });
    };
    paint("pending");
    let polls = 0;
    state.pollTimer = setInterval(async () => {
      polls += 1;
      try { const st = await rpc("get_table_qr_order_status", { p_order_id: orderID }, { auth: false }); if (st && st !== "pending") { clearInterval(state.pollTimer); paint(st); } } catch {}
      if (polls > 120) clearInterval(state.pollTimer);
    }, 5000);
  };
  try {
    const active = JSON.parse(localStorage.getItem(TQ_ACTIVE_KEY) || "null");
    if (active?.id && active.route === location.hash) return trackOrder(active.id, active.total);
  } catch {}
  draw();
}

async function renderReceipt(token) {
  const back = state.overview ? "/profil" : "/";
  app.innerHTML = `<div class="screen narrow">
    <div class="sheet-head"><button type="button" class="round" data-go="${back}" aria-label="Zurück">${ic("back")}</button><div><h1>Digitale Rechnung</h1><p id="rc-sub">Wird geladen …</p></div></div>
    <div id="rc"><div class="spinner" style="margin:40px auto"></div></div>
  </div>`;
  bindCommon();
  const el = document.getElementById("rc");
  try {
    const r = await rpc("get_public_receipt", { p_token: token }, { auth: false });
    if (!r || !r.invoiceNumber) throw new Error("Dieser Rechnungslink ist nicht mehr verfügbar.");
    const items = (Array.isArray(r.items) ? r.items : []).map(i => {
      const q = Number(i.quantity ?? i.count ?? 1), u = Number(i.unit_price ?? i.unitPrice ?? i.price ?? 0);
      return { name: i.name ?? i.productName ?? "Position", q, total: q * u };
    });
    const fiscal = [["Kassen-Ser.-Nr.", r.cashRegisterSerialNumber], ["TSE-Ser.-Nr.", r.tseSerialNumber], ["Transaktion Nr.", r.tseTransactionNumber], ["Signaturzähler", r.tseSignatureCounter], ["Signatur", r.tseSignature]].filter(([, v]) => v != null && String(v).trim() !== "");
    document.getElementById("rc-sub").textContent = r.restaurantName || "haviko.-Restaurant";
    const contact = [r.restaurantAddress, r.restaurantPhone, r.restaurantEmail].filter(v => v && String(v).trim()).map(esc).join(" · ");
    el.innerHTML = `
      <div class="box sum-box">
        <div class="rc-head"><b>${esc(r.restaurantName || "haviko.-Restaurant")}</b>${contact ? `<small>${contact}</small>` : ""}</div>
        <div class="sum-row" style="color:var(--muted)"><span>Rechnung ${esc(r.invoiceNumber)}</span><span>${r.createdAt ? new Date(r.createdAt).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" }) : ""}</span></div>
        <div class="sum-row" style="color:var(--muted)"><span>${esc(r.sourceName || "Direktverkauf")}</span><span>${esc(r.paymentMethodName || "Zahlung")}</span></div>
        <div class="rc-sep"></div>
        ${items.map(i => `<div class="sum-row"><span>${i.q}× ${esc(i.name)}</span><span>${money.format(i.total)}</span></div>`).join("") || '<div class="sum-row"><span>Keine Positionen hinterlegt</span></div>'}
        <div class="sum-row total"><span>Gesamt</span><span>${money.format(Number(r.grossAmount || 0))}</span></div>
      </div>
      ${fiscal.length || r.qrCodeData ? `<div class="group-title">Fiskalisierung</div><div class="box sum-box">${fiscal.map(([l, v]) => `<div class="sum-row"><span>${esc(l)}</span><span class="mono">${esc(String(v))}</span></div>`).join("")}${r.qrCodeData ? '<div class="qr-box" id="rc-qr"></div>' : ""}</div>` : ""}
      <div style="display:grid;gap:10px;margin:16px">
        <button type="button" class="cta center" data-print>${ic("receipt")} Beleg speichern oder drucken</button>
        ${/^https:\/\//i.test(r.tipLinkURL || "") ? `<a class="btn-soft" href="${esc(r.tipLinkURL)}" target="_blank" rel="noopener">${ic("heart")} Trinkgeld geben</a>` : ""}
      </div>`;
    el.querySelector("[data-print]").addEventListener("click", () => window.print());
    if (r.qrCodeData && window.QRCode?.toDataURL) {
      const url = await window.QRCode.toDataURL(r.qrCodeData, { margin: 1, width: 360, color: { dark: "#094038", light: "#ffffff" } });
      document.getElementById("rc-qr").innerHTML = `<img src="${url}" alt="Fiskalischer QR-Code">`;
    }
  } catch (e) {
    document.getElementById("rc-sub").textContent = "Nicht verfügbar";
    el.innerHTML = `<div class="empty"><b>Rechnung nicht verfügbar</b>${esc(e.message)}</div>`;
  }
}

const stars = n => Array.from({ length: 5 }, (_, i) => `<span class="${i < Math.round(n) ? "on" : ""}">${ic("star")}</span>`).join("");
function visitedRestaurants() {
  const res = state.overview?.reservations || [];
  const ids = [...new Set(res.filter(x => x.status === "completed").map(x => x.restaurantID))];
  return allRestaurants().filter(r => ids.includes(r.restaurantID));
}
function openMyReviews() {
  const list = visitedRestaurants();
  const all = list.length ? list : allRestaurants().filter(r => r.restaurantID);
  openSheet(`<h2>Bewertungen</h2><p class="sub">${list.length ? "Bewerte Restaurants, die du besucht hast." : "Sieh dir an, was andere Gäste sagen."}</p>
    <div class="list" style="margin:0">${all.map(r => `<button type="button" class="row" data-rv="${esc(r.restaurantID)}">${ic("store")}<span class="t">${esc(r.name)}</span>${ic("chev", "chev")}</button>`).join("") || '<p class="sub">Noch keine Restaurants.</p>'}</div>`, sheet => {
    sheet.querySelectorAll("[data-rv]").forEach(b => b.addEventListener("click", () => openReviews(all.find(r => r.restaurantID === b.dataset.rv))));
  });
}
async function openReviews(r) {
  openSheet(`<h2>${esc(r.name)}</h2><p class="sub">Bewertungen</p><div id="rv"><div class="spinner" style="margin:30px auto"></div></div>`);
  const el = () => document.getElementById("rv");
  try {
    const [list, sum] = await Promise.all([
      rpc("list_public_guest_reviews", { p_restaurant_id: r.restaurantID }),
      rpc("get_public_review_summary", { p_restaurant_id: r.restaurantID, p_days: 90 })
    ]);
    const reviews = Array.isArray(list) ? list : [];
    const avg = Number(sum?.average_rating ?? sum?.averageRating ?? r.ratingAverage ?? 0);
    const visit = (state.overview?.reservations || []).filter(x => x.restaurantID === r.restaurantID && x.status === "completed").sort((a, b) => new Date(b.startsAt || 0) - new Date(a.startsAt || 0))[0];
    if (!el()) return;
    el().innerHTML = `
      <div class="rv-sum"><b>${avg ? avg.toFixed(1).replace(".", ",") : "–"}</b><div><div class="stars">${stars(avg)}</div><small>${reviews.length} Bewertungen</small></div></div>
      ${visit ? `<form class="rv-compose" id="rvf"><b>Deinen Besuch bewerten</b><div class="stars pick">${[1,2,3,4,5].map(n => `<button type="button" data-star="${n}">${ic("star")}</button>`).join("")}</div><textarea name="c" rows="3" maxlength="1000" placeholder="Wie war dein Besuch?"></textarea><div id="rvf-err"></div><button class="cta center" type="submit">Bewertung senden</button></form>` : ""}
      ${reviews.map(v => `<article class="rv-card"><div class="rv-top"><b>${esc(v.guest_name || "Gast")}</b><div class="stars">${stars(v.rating)}</div></div><small>${v.is_verified ? "Verifizierter Besuch" : "Gastbewertung"}${v.created_at ? " · " + new Date(v.created_at).toLocaleDateString("de-DE") : ""}</small><p>${esc(v.comment || "")}</p>${v.public_reply ? `<div class="rv-reply"><b>Antwort des Restaurants</b>${esc(v.public_reply)}</div>` : ""}<button type="button" class="rv-help ${v.is_helpful ? "on" : ""}" data-help="${esc(v.id)}">Hilfreich · ${Number(v.helpful_count || 0)}</button></article>`).join("") || '<p class="sub">Noch keine Bewertungen.</p>'}`;
    el().querySelectorAll("[data-help]").forEach(b => b.addEventListener("click", async () => { try { await rpc("toggle_guest_review_helpful", { p_review_id: b.dataset.help }); openReviews(r); } catch (e) { toast(e.message); } }));
    const f = document.getElementById("rvf");
    if (f) {
      let rating = 0;
      f.querySelectorAll("[data-star]").forEach(b => b.addEventListener("click", () => { rating = +b.dataset.star; f.querySelectorAll("[data-star]").forEach(x => x.classList.toggle("on", +x.dataset.star <= rating)); }));
      f.addEventListener("submit", async e => {
        e.preventDefault();
        const err = f.querySelector("#rvf-err");
        if (!rating) { err.innerHTML = '<div class="err" style="margin:0">Bitte wähle 1 bis 5 Sterne.</div>'; return; }
        try {
          await rpc("submit_guest_review", { p_confirmation_code: visit.confirmationCode, p_rating: rating, p_comment: f.c.value, p_contact_requested: false });
          toast("Danke für deine Bewertung"); openReviews(r);
        } catch (x) { err.innerHTML = `<div class="err" style="margin:0">${esc(String(x.message).includes("duplicate") ? "Für diesen Besuch gibt es schon eine Bewertung." : x.message)}</div>`; }
      });
    }
  } catch (e) { if (el()) el().innerHTML = `<div class="err" style="margin:0">${esc(e.message)}</div>`; }
}
function openReport(r) {
  const reasons = ["Falsche oder irreführende Angaben", "Verdacht auf Betrug / Fake-Restaurant", "Unangemessenes Verhalten", "Sonstiges"];
  openSheet(`<h2>Restaurant melden</h2><p class="sub">${esc(r.name)} · Wir prüfen jede Meldung vertraulich.</p>
    <form class="form" id="rp">
      <div class="radios">${reasons.map((x, i) => `<label class="radio-row"><input type="radio" name="reason" value="${esc(x)}" ${i ? "" : "checked"}><span>${esc(x)}</span></label>`).join("")}</div>
      <label>Details (optional)<textarea name="d" rows="3" placeholder="Beschreibe kurz, was passiert ist"></textarea></label>
      <div id="rp-err"></div>
      <button class="cta center" type="submit">Meldung senden</button>
    </form>`, sheet => sheet.querySelector("#rp").addEventListener("submit", async e => {
      e.preventDefault();
      const f = new FormData(e.target);
      try { await rpc("create_restaurant_report", { p_restaurant_id: r.restaurantID, p_reason: f.get("reason"), p_details: f.get("d") }); closeSheet(); toast("Danke, deine Meldung wurde übermittelt"); }
      catch (x) { sheet.querySelector("#rp-err").innerHTML = `<div class="err" style="margin:0">${esc(x.message)}</div>`; }
    }));
}
async function invokeFn(name, body) {
  let s = Session.read();
  const call = t => fetch(`${SUPABASE_URL}/functions/v1/${name}`, { method: "POST", headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${t}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  let r = await call(s?.accessToken);
  if (r.status === 401 && s?.refreshToken) { s = await refreshSession(); if (s) r = await call(s.accessToken); }
  return r;
}
const CHAT_KEY = "haviko_gast_chat";
function openChat() {
  let history = [];
  try { history = JSON.parse(localStorage.getItem(CHAT_KEY) || "[]"); } catch {}
  const bubbles = () => history.map(m => `<div class="bubble ${m.role}">${esc(m.content)}</div>`).join("") || `<div class="bubble assistant">Hallo, ich bin Haviki. Frag mich zu Restaurants, Bestellungen, Reservierungen oder haviko.-Punkten.</div>`;
  openSheet(`<div class="chat-head"><h2>Haviki</h2><button type="button" class="round" data-clear aria-label="Verlauf löschen">${ic("trash")}</button></div>
    <div class="chat" id="chat">${bubbles()}</div>
    <form class="chat-input" id="chf"><input name="m" placeholder="Nachricht an Haviki" autocomplete="off"><button type="submit" aria-label="Senden">${ic("arrow")}</button></form>`, sheet => {
    const box = sheet.querySelector("#chat"), f = sheet.querySelector("#chf");
    const paint = () => { box.innerHTML = bubbles(); box.scrollTop = box.scrollHeight; };
    paint();
    sheet.querySelector("[data-clear]").addEventListener("click", () => { history = []; localStorage.removeItem(CHAT_KEY); paint(); });
    f.addEventListener("submit", async e => {
      e.preventDefault();
      const text = f.m.value.trim(); if (!text || f.dataset.busy) return;
      f.m.value = ""; f.dataset.busy = "1";
      history.push({ role: "user", content: text }); paint();
      box.insertAdjacentHTML("beforeend", '<div class="bubble assistant typing"><i></i><i></i><i></i></div>'); box.scrollTop = box.scrollHeight;
      let reply;
      try {
        const r = await invokeFn("haviko-chat", { messages: history.map(m => ({ role: m.role, content: m.content })), restaurantName: null, audience: "guest" });
        const j = await r.json().catch(() => ({}));
        reply = r.ok ? (j.reply || "Haviki konnte nicht antworten.") : "Haviki konnte nicht antworten. Bitte versuche es später erneut.";
      } catch { reply = "Haviki konnte nicht antworten. Bitte versuche es später erneut."; }
      history.push({ role: "assistant", content: reply });
      localStorage.setItem(CHAT_KEY, JSON.stringify(history.slice(-40)));
      delete f.dataset.busy; paint();
    });
  });
}
function openDeleteAccount() {
  openSheet(`<h2>Konto löschen</h2>
    <p class="sub">Dein Konto und deine Kontaktdaten werden vollständig entfernt. Deine Reservierungen bleiben beim Restaurant anonymisiert erhalten.</p>
    <label class="radio-row"><input type="checkbox" id="del-cancel"><span>Zukünftige Reservierungen ebenfalls stornieren</span></label>
    <div id="del-err"></div>
    <button type="button" class="cta center danger-cta" id="del-go" disabled>Konto endgültig löschen (3)</button>`, sheet => {
    const btn = sheet.querySelector("#del-go");
    let n = 3;
    const t = setInterval(() => { n--; btn.textContent = n > 0 ? `Konto endgültig löschen (${n})` : "Konto endgültig löschen"; if (n <= 0) { btn.disabled = false; clearInterval(t); } }, 1000);
    btn.addEventListener("click", async () => {
      if (!confirm("Konto wirklich unwiderruflich löschen?")) return;
      btn.disabled = true;
      try {
        const r = await invokeFn("delete-guest-account", { cancelUpcoming: sheet.querySelector("#del-cancel").checked });
        if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || "Das Konto konnte nicht gelöscht werden."); }
        Session.clear(); state.overview = null; closeSheet(); location.hash = ""; render();
      } catch (e) { sheet.querySelector("#del-err").innerHTML = `<div class="err" style="margin:0">${esc(e.message)}</div>`; btn.disabled = false; }
    });
  });
}

// ---------------------------------------------------------------------------
// Login (1:1 GastportalLoginView)
// ---------------------------------------------------------------------------
function renderLogin() {
  const L = state.login;
  let body = "";
  if (L.stage === "email") {
    body = `<div><h2>${L.intent === "login" ? "Mit haviko. ID anmelden" : "haviko. ID erstellen"}</h2><p>${L.intent === "login" ? "Melde dich mit deiner E-Mail-Adresse an, um zu bestellen, zu reservieren und Punkte zu sammeln. Dieselbe haviko. ID gilt auch für Websites und alle haviko.-Dienste." : "Erstelle deine kostenlose haviko. ID mit deiner E-Mail-Adresse. Damit nutzt du das Gastportal und alle weiteren haviko.-Dienste."}</p></div>
      <input id="email" type="email" inputmode="email" autocomplete="email" placeholder="du@beispiel.de" value="${esc(L.email)}">
      <button type="button" class="btn-white" id="next" ${L.busy ? "disabled" : ""}>${L.busy ? "Bitte warten …" : "Weiter"} ${ic("arrow")}</button>
      <div class="or">oder</div>
      <button type="button" class="btn-outline" id="switch">${L.intent === "login" ? "Konto erstellen" : "Ich habe bereits ein Konto"}</button>`;
  } else if (L.stage === "notRegistered") {
    body = `<div><h2>Kein Konto gefunden</h2><p>Es ist noch kein Konto mit dieser E-Mail-Adresse verbunden. Registriere dich jetzt mit ${esc(L.email)}.</p></div>
      <button type="button" class="btn-white" id="register">Konto erstellen ${ic("arrow")}</button>
      <button type="button" class="btn-outline" id="back">Zurück</button>`;
  } else if (L.stage === "code") {
    body = `<div><h2>Bestätigungscode</h2><p>Wir haben einen Code an ${esc(L.email)} gesendet.</p></div>
      <input id="code" class="code-input" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="••••••">
      <button type="button" class="btn-white" id="verify" ${L.busy ? "disabled" : ""}>${L.busy ? "Wird geprüft …" : "Bestätigen"}</button>
      <button type="button" class="link-white" id="other">Andere E-Mail-Adresse verwenden</button>`;
  } else if (L.stage === "details") {
    body = `<div><h2>Persönliche Daten</h2><p>Name und Telefon helfen Restaurants, deine Bestellung schneller zu bestätigen.</p></div>
      <input id="d-name" autocomplete="name" placeholder="Name">
      <input id="d-phone" type="tel" autocomplete="tel" placeholder="Telefon (optional)">
      <button type="button" class="btn-white" id="save" ${L.busy ? "disabled" : ""}>Weiter ${ic("arrow")}</button>`;
  }
  app.innerHTML = `<div class="login">
    <div class="login-brand"><span class="cap"></span>${ic("qr")}<div class="wm"><b>haviko.</b><span>Gastportal</span></div><div class="welcome">Willkommen</div></div>
    <div class="login-card">${body}${L.error ? `<div class="login-err">${ic("alert")}${esc(L.error)}</div>` : ""}</div>
    <div class="legal-links"><a href="https://haviko.de/nutzungsbedingungen/">Nutzungsbedingungen</a><a href="https://haviko.de/datenschutz/">Datenschutz</a><a href="https://haviko.de/impressum/">Impressum</a><a href="https://support.haviko.de/">Hilfe</a></div>
  </div>`;
  const set = patch => { Object.assign(state.login, patch); renderLogin(); };
  const email = () => (document.getElementById("email")?.value || L.email).trim().toLowerCase();
  document.getElementById("email")?.addEventListener("keydown", e => { if (e.key === "Enter") document.getElementById("next").click(); });
  document.getElementById("code")?.addEventListener("keydown", e => { if (e.key === "Enter") document.getElementById("verify").click(); });
  document.getElementById("code")?.focus();
  document.getElementById("switch")?.addEventListener("click", () => set({ intent: L.intent === "login" ? "register" : "login", error: "", email: email() }));
  document.getElementById("back")?.addEventListener("click", () => set({ stage: "email", error: "" }));
  document.getElementById("other")?.addEventListener("click", () => set({ stage: "email", error: "" }));
  document.getElementById("register")?.addEventListener("click", () => sendCode(L.email, "register"));
  document.getElementById("next")?.addEventListener("click", async () => {
    const e = email();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return set({ email: e, error: "Bitte gib eine gültige E-Mail-Adresse ein." });
    set({ email: e, busy: true, error: "" });
    if (L.intent === "login") {
      const exists = await rpc("guest_email_exists", { p_email: e }, { auth: false }).catch(() => true);
      if (!exists) return set({ busy: false, stage: "notRegistered" });
    }
    sendCode(e, L.intent);
  });
  document.getElementById("verify")?.addEventListener("click", async () => {
    const code = document.getElementById("code").value.replace(/\s/g, "");
    if (code.length < 6) return set({ error: "Bitte gib den Code aus der E-Mail ein." });
    set({ busy: true, error: "" });
    try {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/verify`, { method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ type: "email", email: L.email, token: code }) });
      const j = await r.json();
      if (!r.ok || !j.access_token) throw new Error("Der Code ist ungültig oder abgelaufen. Bitte fordere einen neuen an.");
      Session.save({ accessToken: j.access_token, refreshToken: j.refresh_token });
      rpc("touch_haviko_app", { p_app: "gastportal" }).catch(() => {});
      notifyHavikoSignIn(j.access_token);
      if (L.intent === "register") return set({ busy: false, stage: "details" });
      await loadOverview();
    } catch (e) { set({ busy: false, error: e.message }); }
  });
  document.getElementById("save")?.addEventListener("click", async () => {
    const name = document.getElementById("d-name").value.trim();
    if (!name) return set({ error: "Bitte gib deinen Namen ein." });
    set({ busy: true, error: "" });
    try {
      await rpc("update_my_guest_account", { p_display_name: name, p_phone: document.getElementById("d-phone").value.trim(), p_street: "", p_house_number: "", p_postal_code: "", p_city: "", p_dietary_notes: "" });
      await loadOverview();
    } catch (e) { set({ busy: false, error: e.message }); }
  });
}
async function sendCode(email, intent) {
  Object.assign(state.login, { busy: true, error: "", email, intent });
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/otp`, { method: "POST", headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email, create_user: intent === "register" }) });
    if (!r.ok) throw new Error("Der Code konnte gerade nicht gesendet werden. Bitte versuche es gleich noch einmal.");
    Object.assign(state.login, { busy: false, stage: "code" });
  } catch (e) { Object.assign(state.login, { busy: false, error: e.message }); }
  renderLogin();
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
async function loadOverview() {
  state.overview = await rpc("get_my_guest_portal_overview");
  if (!state.overview) throw new Error("Dein Konto konnte nicht geladen werden.");
  state.points = state.overview.havikoPoints ?? null;
  checkConsent();
  render();
  loadHavikoID();
}
// Das Gastkonto ist die HAVIKO ID: Nummer, Profilbild und genutzte Apps kommen aus der HAVIKO ID.
async function loadHavikoID() {
  try {
    state.hid = await rpc("my_haviko_id");
    if (!sessionStorage.getItem("hv-touch-gastportal")) { sessionStorage.setItem("hv-touch-gastportal", "1"); rpc("touch_haviko_app", { p_app: "gastportal" }).catch(() => {}); }
    const name = state.overview?.profile?.displayName || state.overview?.name;
    // Beim Anlegen setzt der Server den Teil vor dem @ als Namen: der gilt als "kein Name".
    const local = String(state.hid?.email || "").split("@")[0].toLowerCase();
    const current = String(state.hid?.display_name || "").trim();
    if (state.hid && name && (!current || current.toLowerCase() === local)) {
      rpc("update_my_haviko_profile", { p_display_name: name, p_avatar_url: state.hid.avatar_url || null })
        .then(() => { state.hid.display_name = name; }).catch(() => {});
    }
    const [page] = route();
    if (!page || page === "profil") render();
  } catch { state.hid = null; }
}
const HV_ID_URL = "https://id.haviko.de/";
/* Sicherheitsmail "Neue Anmeldung" (nur direkt nach dem Code, nur an die eigene Adresse) */
function notifyHavikoSignIn(token) {
  fetch(`${SUPABASE_URL}/functions/v1/haviko-id-notify`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ event: "new_sign_in", app: "gastportal", client: "web" })
  }).catch(() => {});
}
function hidAvatar(size = "") {
  const name = state.hid?.display_name || state.overview?.profile?.displayName || state.overview?.name || "Gast";
  const ini = name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "G";
  const url = state.hid?.avatar_url;
  return url && /^https:\/\//.test(url) ? `<img src="${esc(url)}" alt="">` : esc(ini);
}
async function checkConsent() {
  try {
    const s = await rpc("get_guest_legal_consent_status");
    if (!s?.requires_acceptance) return;
    openSheet(`<h2>Aktualisierte Bedingungen</h2><p class="sub">Bitte stimme den aktuellen Nutzungsbedingungen und der Datenschutzerklärung zu, um das Gastportal weiter zu nutzen.</p>
      <p class="sub"><a style="color:var(--action);font-weight:700" href="https://haviko.de/nutzungsbedingungen/" target="_blank" rel="noopener">Nutzungsbedingungen</a> · <a style="color:var(--action);font-weight:700" href="https://haviko.de/datenschutz/" target="_blank" rel="noopener">Datenschutz</a></p>
      <div id="c-err"></div><button type="button" class="cta center" id="accept">Zustimmen</button>`, sheet => {
      sheet.parentElement.onclick = null;
      sheet.querySelector("#accept").addEventListener("click", async () => {
        try { await rpc("accept_current_guest_legal_documents", { p_terms_version: s.terms_version, p_privacy_version: s.privacy_version }); closeSheet(); }
        catch (e) { sheet.querySelector("#c-err").innerHTML = `<div class="err" style="margin:0 0 10px">${esc(e.message)}</div>`; }
      });
    });
  } catch {}
}

(async function boot() {
  loadDevBannerStatus();
  const params = new URLSearchParams(location.search);
  const paidTable = params.get("paid_table_order");
  if (paidTable && /^[0-9a-f-]{36}$/i.test(paidTable)) {
    let active = null;
    try { active = JSON.parse(localStorage.getItem(TQ_ACTIVE_KEY) || "null"); } catch {}
    if (params.get("paid") === "1") {
      try { await stripePay({ action: "table_confirm", orderID: paidTable }); }
      catch { setTimeout(() => toast("Deine Zahlung ist noch nicht bestätigt. Bitte gib dem Personal kurz Bescheid.", 6000), 400); }
    }
    history.replaceState({}, "", "/" + (active?.id === paidTable && /^#\/tisch\//.test(active.route || "") ? active.route : ""));
  }
  const paidOrder = params.get("paid_order");
  if (paidOrder && /^[0-9a-f-]{36}$/i.test(paidOrder)) {
    history.replaceState({}, "", `/#/bestellung/${paidOrder}`);
    const o = storedOrders().find(x => x.id === paidOrder);
    if (o && params.get("paid") === "1") {
      stripePay({ action: "order_confirm", orderID: o.id, requestID: o.requestID })
        .then(res => { o.paid = !!res.paid; o.payError = !res.paid; o.payCheck = false; upsertOrder(o); if (location.hash.includes(o.id)) render(); })
        .catch(() => { o.payCheck = true; upsertOrder(o); if (location.hash.includes(o.id)) render(); });
    } else if (o) { o.payError = true; upsertOrder(o); }
  }
  const order = params.get("order");
  if (order && /^[0-9a-f-]{36}$/i.test(order)) {
    history.replaceState({}, "", `/${params.get("name") ? "?name=" + encodeURIComponent(params.get("name")) : ""}#/r/${order}`);
  }
  // Magic-Link aus der E-Mail
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get("access_token")) {
    Session.save({ accessToken: hash.get("access_token"), refreshToken: hash.get("refresh_token") });
    history.replaceState({}, "", location.pathname);
  }
  // Bestehende Anmeldung aus der alten Seite übernehmen
  if (!Session.read()) {
    try { const legacy = JSON.parse(sessionStorage.getItem(LEGACY_SESSION_KEY) || "null"); if (legacy?.accessToken) Session.save(legacy); } catch {}
  }
  // Anmeldung mit HAVIKO ID von id.haviko.de oder haviko.de übernehmen
  if (!Session.read()) { const shared = readIdCookie(); if (shared) Session.save(shared); }
  if (!Session.read()) return ["beleg", "tisch"].includes(route()[0]) ? render() : renderLogin();
  try { await loadOverview(); rpc("touch_haviko_app", { p_app: "gastportal" }).catch(() => {}); }
  catch (e) { Session.clear(); state.login.error = e.message; renderLogin(); }
})();
