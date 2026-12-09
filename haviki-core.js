// Haviki: Verbindung und gemeinsame Angaben (08.12.2026, Teil 3: Streaming, Fotos, Suche, Anheften, Über mich). Wiederverwendbar für den Assistenten (haviki.js) und die Haviki-App.
// 09.12.2026 (HAVIKI_PROTOKOLL.md Version 1): Kontext je Aufruf, Kompaktmodus mit Verlauf im Speicher, Aktionen mit Bestätigung,
// Briefing, Verbindungen, Restaurants, Speisekarte per Foto, Bewertungen. Fehler über reason (reasonText).
// Lokaler Demo-Modus (nur localhost/127.0.0.1 mit ?demo): openHavikiClient() lädt haviki-demo.js statt echter Aufrufe.
// Zwei Wege, gleiche Schnittstelle:
//   mode "api":    HAVIKO Apps (docs.haviko.de usw.). Anfragen an /api/haviki/* auf derselben Adresse (Worker, src/haviki-api.js);
//                  die Seite sieht kein Token, die Content-Security-Policy bleibt bei connect-src 'self'.
//   mode "direct": Studio, HAVIKO ID, Business-Web. Token aus dem gemeinsamen Cookie der HAVIKO ID (haviko_id_session),
//                  bei Bedarf über den Sitzungsdienst id.haviko.de/session erneuert (Refresh-Token im HttpOnly-Cookie, wie
//                  haviko-id-chip.js; nicht erreichbar: wie bisher selbst), Aufrufe direkt an Supabase (RPC und Function haviko-chat).
// Ohne Anmeldung: status() liefert { signed_in: false }, KI-Aufrufe finden nicht statt.
const SUPABASE = "https://dlapwemckfhxklytbqkk.supabase.co";
const KEY = "sb_publishable_VeeQLARNn-sULZ4snvp3HA_Hd78H5RN";
const COOKIE = "haviko_id_session";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const APP_NAMES = {
  studio: "Studio", account: "haviko. ID", business: "Business", ai: "Haviki", docs: "Docs", sheets: "Sheets", slides: "Slides",
  notes: "Notes", tasks: "Tasks", resume: "Resume", design: "Design", forms: "Forms", polls: "Polls", learn: "Learn", quiz: "Quiz",
  sign: "Sign", images: "Images", colors: "Colors", cards: "Cards", signature: "Signature", qr: "QR", short: "Short", links: "Links",
  events: "Events", pdf: "PDF", convert: "Convert", calc: "Calc", timer: "Timer", wheel: "Wheel", text: "Text", password: "Password",
  code: "Code", office: "Office", creative: "Creative", web: "Web", education: "Education", essentials: "Essentials"
};
// "Weiter an ... arbeiten?" / "bei ... helfen" (Dativ)
export const APP_WORK = {
  business: "deinem Business", resume: "deinem Lebenslauf", docs: "deinem Dokument", sheets: "deiner Tabelle", slides: "deiner Präsentation",
  notes: "deinen Notizen", tasks: "deinen Aufgaben", design: "deinem Design", forms: "deinem Formular", polls: "deiner Umfrage",
  learn: "deinen Lernkarten", quiz: "deinem Quiz", cards: "deiner Visitenkarte", signature: "deiner E-Mail-Signatur",
  links: "deiner Linkseite", events: "deiner Veranstaltung", sign: "deinem Vertrag", code: "deinem Code"
};
export const appName = (k) => APP_NAMES[k] || (k ? k.charAt(0).toUpperCase() + k.slice(1) : "haviko.");
export const appUrl = (k) => (k === "business" ? "https://business.haviko.de/" : k === "studio" ? "https://studio.haviko.de/" : k === "account" ? "https://id.haviko.de/konto" : `https://${k}.haviko.de/`);
export const loginUrl = () => {
  // HAVIKO Apps: dieselbe Anmeldeadresse wie oben rechts (Worker setzt sie passend zur Seite)
  const slot = document.querySelector(".aacc[data-login]")?.dataset.login;
  if (slot && /^https:\/\/login\.haviko\.de\//.test(slot)) return slot;
  const here = /\.haviko\.de$/.test(location.hostname) ? location.origin + location.pathname : "https://studio.haviko.de/";
  return `https://login.haviko.de/id/?from=studio&next=${encodeURIComponent(here)}`;
};

export class HavikiError extends Error {
  constructor(message, reason = "error", status = 0, extra = null) { super(message); this.reason = reason; this.status = status; this.extra = extra; }
}
const OFFLINE = "Keine Verbindung. Bitte prüfe dein Internet und versuche es erneut.";
// Freundliche Texte je reason (HAVIKI_PROTOKOLL.md Abschnitt 9). Der Server schickt eigene Texte (error/message); diese hier nur als Rückfall.
export const REASONS = {
  limit: "Dein Tageskontingent ist aufgebraucht. Morgen geht es weiter.",
  limit_low: "Dein restliches Kontingent reicht für diese Anfrage nicht mehr.",
  limit_photo: "Für ein Foto reicht dein restliches Kontingent heute nicht mehr.",
  global: "Haviki ist heute sehr gefragt. Bitte versuche es später noch einmal.",
  rate: "Das waren gerade sehr viele Anfragen. Warte bitte einen Moment.",
  account: "Bitte melde dich mit deiner haviko. ID an.",
  forbidden: "Dafür fehlt dir die Berechtigung.",
  second_factor: "Für dieses Restaurant ist ein zusätzlicher Schutz aktiv. Diese Änderung geht nur in der Business-App.",
  connection_off: "Diese Verbindung ist ausgeschaltet. Du kannst sie unter „Verbindungen“ einschalten.",
  expired: "Dieser Vorschlag ist abgelaufen. Frag Haviki einfach noch einmal.",
  not_found: "Das wurde nicht gefunden.",
  invalid: "Die Anfrage war unvollständig. Bitte versuche es noch einmal.",
  disabled: "Haviki macht gerade eine kurze Pause. Bitte versuche es später noch einmal.",
  blocked: "Dein Zugang zu Haviki ist gesperrt.",
  photo_invalid: "Dieses Foto kann nicht verarbeitet werden. Bitte wähle ein anderes.",
  photo_rejected: "Dieses Foto kann Haviki nicht verwenden. Bitte wähle ein anderes.",
  photo_unchecked: "Das Foto konnte gerade nicht geprüft werden. Bitte versuche es gleich noch einmal.",
  menu_empty: "Auf dem Foto wurden keine Gerichte erkannt. Versuche es mit einem schärferen Foto der Speisekarte.",
  provider: "Haviki hat gerade nicht geantwortet. Es wurde nichts berechnet. Bitte versuche es noch einmal.",
  empty: "Haviki hat gerade nicht geantwortet. Es wurde nichts berechnet. Bitte versuche es noch einmal.",
  offline: OFFLINE,
  error: "Haviki ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal."
};
export const reasonText = (reason, text) => (typeof text === "string" && text.trim().length > 12 ? text.trim() : REASONS[reason] || REASONS.error);
const reasonOf = (status, body) => (typeof body?.reason === "string" && body.reason) || (status === 401 ? "account" : status === 403 ? "forbidden" : status === 404 ? "not_found" : status === 410 ? "expired" : status === 429 ? "rate" : status === 400 ? "invalid" : "error");
const UUIDS = (v) => (Array.isArray(v) ? v.filter((x) => UUID.test(x || "")).slice(0, 50) : []);
const ctxOf = (c) => (c && typeof c === "object" ? { app: /^[a-z]{2,20}$/.test(c.app || "") ? c.app : "haviki", screen: String(c.screen || "").slice(0, 60), restaurantId: UUID.test(c.restaurantId || "") ? c.restaurantId : null } : undefined);
function historyOf(h) {
  if (!Array.isArray(h)) return [];
  let left = 4000; const out = [];
  for (const m of h.slice(-6)) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string" || left <= 0) continue;
    const content = m.content.slice(0, left); left -= content.length; out.push({ role: m.role, content });
  }
  return out;
}

// Lokaler Demo-Modus: nur auf dem eigenen Rechner (localhost) und nur mit ?demo in der Adresse. Nie in Produktion.
export const isDemo = () => {
  try { return ["localhost", "127.0.0.1"].includes(location.hostname) && (new URLSearchParams(location.search).has("demo") || sessionStorage.getItem("haviki.demo") === "1"); } catch { return false; }
};
export async function openHavikiClient(opts = {}) {
  if (isDemo()) {
    try { sessionStorage.setItem("haviki.demo", "1"); } catch { /* egal */ }
    const m = await import("./haviki-demo.js?v=1");
    return m.createDemoClient(opts);
  }
  return createHavikiClient(opts);
}

/* ---------- Sitzung (direct) ---------- */
function readCookie() {
  const hit = document.cookie.split(";").map((v) => v.trim()).find((v) => v.startsWith(COOKIE + "="));
  try { const s = hit ? JSON.parse(decodeURIComponent(hit.slice(COOKIE.length + 1))) : null; return s && (s.access_token || s.refresh_token) ? s : null; } catch { return null; }
}
// Sitzungsdienst (08.12.2026): einfache Anfrage (text/plain), also ohne CORS-Vorabfrage; auf studio/id unter derselben Adresse.
// null = nicht erreichbar oder nicht auf haviko.de
async function serviceToken() {
  if (location.protocol !== "https:" || !/\.haviko\.de$/.test(location.hostname)) return null;
  const url = ["studio.haviko.de", "id.haviko.de"].includes(location.hostname) ? "/session/token" : "https://id.haviko.de/session/token";
  try {
    const r = await fetch(url, { method: "POST", credentials: "include", headers: { "Content-Type": "text/plain" }, body: '{"kind":"id"}' });
    const v = await r.json().catch(() => null);
    return v ? { status: r.status, v } : null;
  } catch { return null; }
}
function writeCookie(s) {
  const dom = /\.haviko\.de$/.test(location.hostname) ? "; Domain=.haviko.de" : "";
  document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(s))}; Max-Age=2592000; Path=/${dom}; Secure; SameSite=Lax`;
}
let refreshing = null;
async function idToken() {
  const s = readCookie();
  if (!s) return null;
  if (s.access_token && s.expires_at && s.expires_at * 1000 - Date.now() > 60000) return s.access_token;
  if (!refreshing) {
    refreshing = (async () => {
      const api = await serviceToken();
      if (api?.status === 200 && api.v?.access_token) return api.v.access_token;
      if (api?.status === 401 || !s.refresh_token) return null;
      const r = await fetch(`${SUPABASE}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: s.refresh_token }) });
      if (!r.ok) {
        // Eine andere Seite hat inzwischen erneuert: deren Cookie nehmen
        const c = readCookie();
        return c && c.refresh_token !== s.refresh_token && c.expires_at * 1000 - Date.now() > 60000 ? c.access_token : null;
      }
      const f = await r.json();
      const slim = { access_token: f.access_token, refresh_token: f.refresh_token, expires_at: Math.floor(Date.now() / 1000) + Number(f.expires_in || 3600), token_type: "bearer" };
      writeCookie(slim);
      return slim.access_token;
    })().catch(() => null).finally(() => { setTimeout(() => { refreshing = null; }, 0); });
  }
  return refreshing;
}

/* ---------- Client ---------- */
export function createHavikiClient({ mode = "api" } = {}) {
  async function viaApi(path, { method = "GET", body } = {}, retried = false) {
    let r;
    try {
      r = await fetch(`/api/haviki/${path}`, { method, headers: { "X-Haviko": "1", ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined, credentials: "same-origin", cache: "no-store" });
    } catch { throw new HavikiError(OFFLINE, "offline"); }
    let v = null; try { v = await r.json(); } catch { v = null; }
    if (!retried && v?.retry) { await new Promise((res) => setTimeout(res, 900)); return viaApi(path, { method, body }, true); }
    return { status: r.status, ok: r.ok, body: v };
  }
  async function viaRpc(name, body = {}) {
    const token = await idToken();
    if (!token) return { status: 401, ok: false, body: { error: "auth" } };
    try {
      const r = await fetch(`${SUPABASE}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
      let v = null; try { v = await r.json(); } catch { v = null; }
      return { status: r.status, ok: r.ok, body: v };
    } catch { throw new HavikiError(OFFLINE, "offline"); }
  }
  async function viaFunction(body) {
    const token = await idToken();
    if (!token) return { status: 401, ok: false, body: { error: "Bitte melde dich mit deiner haviko. ID an.", reason: "account" } };
    try {
      const r = await fetch(`${SUPABASE}/functions/v1/haviko-chat`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ audience: "web", ...body }) });
      let v = null; try { v = await r.json(); } catch { v = null; }
      return { status: r.status, ok: r.ok, body: v };
    } catch { throw new HavikiError(OFFLINE, "offline"); }
  }
  // Server-Sent Events der Function haviko-chat (meta, delta, tool, done, error)
  async function readEvents(r, onEvent) {
    const reader = r.body.getReader(); const dec = new TextDecoder();
    let buf = "", done = null, err = null;
    for (;;) {
      const { value, done: end } = await reader.read();
      if (end) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n\n")) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        const line = chunk.split("\n").find((l) => l.startsWith("data:"));
        if (!line) continue;
        let ev = null; try { ev = JSON.parse(line.slice(5).trim()); } catch { ev = null; }
        if (!ev || typeof ev !== "object") continue;
        if (ev.type === "done") done = ev; else if (ev.type === "error") err = ev;
        try { onEvent?.(ev); } catch { /* Darstellung */ }
      }
    }
    return { done, err };
  }
  async function streamChat(body, { onEvent, signal }) {
    let r;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (direct) {
          const token = await idToken();
          if (!token) throw new HavikiError("Bitte melde dich mit deiner haviko. ID an.", "account", 401);
          r = await fetch(`${SUPABASE}/functions/v1/haviko-chat`, { method: "POST", signal, headers: { apikey: KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ audience: "web", ...body }) });
        } else {
          r = await fetch("/api/haviki/chat", { method: "POST", signal, headers: { "X-Haviko": "1", "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin", cache: "no-store" });
        }
      } catch (e) {
        if (e instanceof HavikiError) throw e;
        if (e?.name === "AbortError") throw new HavikiError("Gestoppt.", "stopped");
        throw new HavikiError(OFFLINE, "offline");
      }
      if ((r.headers.get("Content-Type") || "").includes("text/event-stream")) break;
      let v = null; try { v = await r.json(); } catch { v = null; }
      if (!direct && attempt === 0 && v?.retry) { await new Promise((res) => setTimeout(res, 900)); continue; }
      return must({ status: r.status, ok: r.ok, body: v });
    }
    let res;
    try { res = await readEvents(r, onEvent); } catch (e) {
      if (e?.name === "AbortError") throw new HavikiError("Gestoppt.", "stopped");
      throw new HavikiError("Die Verbindung wurde unterbrochen. Bitte versuche es noch einmal.", "offline");
    }
    if (res.done) return res.done;
    if (res.err) throw new HavikiError(reasonText(res.err.reason || "provider", res.err.error), res.err.reason || "provider", 502, res.err);
    if (signal?.aborted) throw new HavikiError("Gestoppt.", "stopped");
    throw new HavikiError("Die Verbindung wurde unterbrochen. Bitte versuche es noch einmal.", "offline");
  }
  const direct = mode === "direct";
  const must = (r) => {
    if (r.status === 401) throw new HavikiError(REASONS.account, "account", 401);
    if (!r.ok) { const reason = reasonOf(r.status, r.body); throw new HavikiError(reasonText(reason, r.body?.error), reason, r.status, r.body); }
    return r.body;
  };
  return {
    mode,
    signedInHint: () => (direct ? !!readCookie() : true),
    async status(app) {
      if (direct && !readCookie()) return { signed_in: false };
      const p = /^[a-z]{2,20}$/.test(app || "") ? app : null;
      const r = direct ? await viaRpc("haviki_status", { p_app: p }) : await viaApi(`status${p ? `?app=${p}` : ""}`);
      if (r.status === 401) return { signed_in: false };
      return must(r) || { signed_in: false };
    },
    async threads() { const v = must(direct ? await viaRpc("haviki_threads_list", { p_limit: 100 }) : await viaApi("threads")); return Array.isArray(v) ? v : []; },
    async thread(id) { if (!UUID.test(id || "")) return null; return must(direct ? await viaRpc("haviki_thread_get", { p_thread: id }) : await viaApi(`thread?id=${id}`)); },
    async rename(id, title) { return must(direct ? await viaRpc("haviki_thread_rename", { p_thread: id, p_title: String(title).slice(0, 120) }) : await viaApi("rename", { method: "POST", body: { id, title: String(title).slice(0, 120) } })); },
    async remove(id) { return must(direct ? await viaRpc("haviki_thread_delete", { p_thread: id }) : await viaApi("delete", { method: "POST", body: { id } })); },
    async removeAll() { return must(direct ? await viaRpc("haviki_threads_delete_all", {}) : await viaApi("delete-all", { method: "POST", body: {} })); },
    // Ideen ("idea"), Ziele ("goal"), Bibliothek ("saved") der Haviki-App
    async items(kind) { const k = ["idea", "goal", "saved"].includes(kind) ? kind : null; const v = must(direct ? await viaRpc("haviki_items_list", { p_kind: k }) : await viaApi(`items${k ? `?kind=${k}` : ""}`)); return Array.isArray(v) ? v : []; },
    async saveItem({ id = null, kind, title, content = "", done = false, due = null, threadId = null, progress = null, tags = null, photo = null }) {
      const b = { p_id: UUID.test(id || "") ? id : null, p_kind: kind, p_title: String(title || "").slice(0, 160), p_content: String(content || "").slice(0, 20000), p_done: !!done, p_due: /^\d{4}-\d{2}-\d{2}$/.test(due || "") ? due : null, p_thread: UUID.test(threadId || "") ? threadId : null };
      if (Number.isFinite(progress)) b.p_progress = Math.max(0, Math.min(100, Math.round(progress)));
      if (Array.isArray(tags)) b.p_tags = tags.map((t) => String(t).trim().slice(0, 30)).filter(Boolean).slice(0, 8);
      if (UUID.test(photo || "")) b.p_photo = photo;
      return must(direct ? await viaRpc("haviki_item_save", b) : await viaApi("item-save", { method: "POST", body: b }));
    },
    async deleteItem(id) { return must(direct ? await viaRpc("haviki_item_delete", { p_id: id }) : await viaApi("item-delete", { method: "POST", body: { id } })); },
    async models() { const v = must(direct ? await viaFunction({ action: "models" }) : await viaApi("models", { method: "POST", body: {} })); return v?.models || []; },
    async chat({ threadId, message, app, pageTitle, docContext, model, photo = null, regenerate = false, editFrom = null, stream = false, onEvent, signal, context = null, compact = false, history = null }) {
      const body = { action: "chat", threadId: compact ? null : UUID.test(threadId || "") ? threadId : null, message: String(message || "").slice(0, 8000), app, pageTitle: String(pageTitle || "").slice(0, 120), docContext: docContext ? String(docContext).slice(0, 6000) : "", model: model || undefined };
      const c = ctxOf(context); if (c) body.context = c;
      if (compact) { body.compact = true; body.history = historyOf(history); }
      if (!compact && typeof photo === "string" && photo.startsWith("data:image/jpeg;base64,")) body.photo = photo;
      if (!compact && regenerate) body.regenerate = true;
      if (!compact && Number.isSafeInteger(editFrom) && editFrom > 0) body.editFrom = editFrom;
      if (stream && typeof ReadableStream !== "undefined") return streamChat({ ...body, stream: true }, { onEvent, signal });
      return must(direct ? await viaFunction(body) : await viaApi("chat", { method: "POST", body }));
    },
    // Foto eines Chats (nur eigene, geprüfte Fotos): data-URL oder null (gelöscht)
    async photo(id) {
      if (!UUID.test(id || "")) return null;
      const r = direct ? await viaFunction({ action: "photo", photoId: id }) : await viaApi(`photo?id=${id}`);
      if (r.status === 404) return null;
      const v = must(r);
      return v?.type === "image/jpeg" && typeof v.data === "string" ? `data:image/jpeg;base64,${v.data}` : null;
    },
    async search(q) { const t = String(q || "").trim().slice(0, 80); if (t.length < 2) return []; const v = must(direct ? await viaRpc("haviki_threads_search", { p_query: t, p_limit: 30 }) : await viaApi(`search?q=${encodeURIComponent(t)}`)); return Array.isArray(v) ? v : []; },
    async setThread(id, { pinned = null, folder = null } = {}) {
      const b = { p_thread: id, p_pinned: typeof pinned === "boolean" ? pinned : null, p_folder: typeof folder === "string" ? folder.slice(0, 40) : null };
      return must(direct ? await viaRpc("haviki_thread_set", b) : await viaApi("thread-set", { method: "POST", body: b }));
    },
    async profile() { return must(direct ? await viaRpc("haviki_profile_get", {}) : await viaApi("profile")) || {}; },
    async saveProfile({ about = "", style = "", useData = null }) {
      const b = { p_about: String(about || "").slice(0, 1500), p_style: String(style || "").slice(0, 600), p_use_data: typeof useData === "boolean" ? useData : null };
      return must(direct ? await viaRpc("haviki_profile_save", b) : await viaApi("profile-save", { method: "POST", body: b }));
    },
    // Profil für die Seitenleiste (nur Weg über /api, Studio-Seiten lesen es selbst): Name, Initialen, haviko. ID, Bild
    async me() {
      if (direct) return null;
      try {
        const r = await fetch("/api/me?app=ai", { headers: { "X-Haviko": "1" }, credentials: "same-origin", cache: "no-store" });
        const v = await r.json();
        return v?.signedIn ? { name: String(v.name || ""), initials: String(v.initials || ""), havikoId: String(v.havikoId || ""), avatar: v.avatar ? `/api/avatar?v=${encodeURIComponent(v.avatar)}` : null, plus: !!v.plus } : null;
      } catch { return null; }
    },
    /* ---- Haviki erledigt Dinge (HAVIKI_PROTOKOLL.md 3 bis 8) ---- */
    async restaurants() { const v = must(direct ? await viaRpc("haviki_my_restaurants", {}) : await viaApi("restaurants")); return Array.isArray(v) ? v : []; },
    async actionsGet(ids) { const list = UUIDS(ids); if (!list.length) return []; const v = must(direct ? await viaRpc("haviki_actions_get", { p_ids: list }) : await viaApi(`actions?ids=${list.join(",")}`)); return Array.isArray(v) ? v : []; },
    async actionConfirm(id, options = null) {
      const skip = Array.isArray(options?.skip) ? options.skip.filter((n) => Number.isInteger(n) && n >= 0).slice(0, 60) : null;
      const opt = skip && skip.length ? { skip } : null;
      return must(direct ? await viaRpc("haviki_action_confirm", { p_id: id, p_options: opt }) : await viaApi("action-confirm", { method: "POST", body: { id, options: opt } }));
    },
    async actionDiscard(id) { return must(direct ? await viaRpc("haviki_action_discard", { p_id: id }) : await viaApi("action-discard", { method: "POST", body: { id } })); },
    async briefing(restaurantId = null) { const r = UUID.test(restaurantId || "") ? restaurantId : null; return must(direct ? await viaRpc("haviki_briefing", { p_restaurant_id: r }) : await viaApi(`briefing${r ? `?r=${r}` : ""}`)) || {}; },
    async briefingSentence(context) { return must(direct ? await viaFunction({ action: "briefing_sentence", context: ctxOf(context) }) : await viaApi("briefing-sentence", { method: "POST", body: { context: ctxOf(context) } })) || {}; },
    async connections() { return must(direct ? await viaRpc("haviki_connections", {}) : await viaApi("connections")) || { master: false, items: [] }; },
    async connectionSet(key, enabled) { return must(direct ? await viaRpc("haviki_connection_set", { p_key: key, p_enabled: !!enabled }) : await viaApi("connection-set", { method: "POST", body: { key, enabled: !!enabled } })) || { master: false, items: [] }; },
    async menuPhoto(photo, context) {
      if (typeof photo !== "string" || !photo.startsWith("data:image/jpeg;base64,")) throw new HavikiError(REASONS.photo_invalid, "photo_invalid", 400);
      return must(direct ? await viaFunction({ action: "menu_photo", photo, context: ctxOf(context) }) : await viaApi("menu-photo", { method: "POST", body: { photo, context: ctxOf(context) } }));
    },
    async reviews(restaurantId) { if (!UUID.test(restaurantId || "")) return []; const v = must(direct ? await viaRpc("haviki_reviews", { p_restaurant_id: restaurantId }) : await viaApi(`reviews?r=${restaurantId}`)); return Array.isArray(v) ? v : []; },
    async reviewDraft(reviewId, tone, context) {
      const t = ["freundlich", "sachlich", "herzlich"].includes(tone) ? tone : "freundlich";
      return must(direct ? await viaFunction({ action: "review_draft", reviewId, tone: t, context: ctxOf(context) }) : await viaApi("review-draft", { method: "POST", body: { reviewId, tone: t, context: ctxOf(context) } }));
    },
    // Fotos gelöschter Chats sofort aus der Ablage entfernen (sonst nachts)
    async cleanup() { try { if (direct) await viaFunction({ action: "cleanup" }); else await viaApi("cleanup", { method: "POST", body: {} }); } catch { /* nachts */ } }
  };
}
