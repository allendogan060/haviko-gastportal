// Haviki: KI-Assistent unten rechts in den haviko.-Web-Apps (08.12.2026, Kompaktmodus seit 09.12.2026).
// Nur chatten (HAVIKI_PROTOKOLL.md 2.4: compact, Verlauf nur im Speicher), Aktionskarten mit Bestätigung, Kontext je Seite.
// Der volle Verlauf, Ziele, Ideen, Bibliothek und Verbindungen leben in der Haviki-App (https://ai.haviko.de/).
// Einbinden (eine Zeile, Modul, gleiche Adresse wie die Seite; sync-haviki.sh kopiert die Dateien):
//   haviko. Apps:      <script type="module" src="/tools/haviki.js?v=6"></script>                       (Weg über /api/haviki)
//   Studio, haviko. ID: <script type="module" src="./haviki.js?v=6&m=direct&t=light"></script>
//   Business-Web:      <script type="module" src="./haviki.js?v=6&m=direct&t=light&app=business"></script>
//   Gastportal-Web:    <script type="module" src="./haviki.js?v=6&m=direct&app=gastportal"></script>      (vorbereitet)
//   Team-Web:          <script type="module" src="./haviki.js?v=6&m=direct&app=team"></script>            (vorbereitet)
// Dazu <link rel="stylesheet" href="./haviki.css?v=6">. Parameter: m=api|direct, t=auto|light, app=Schlüssel (sonst aus der Seite).
// Kontext: <html data-haviki-restaurant="uuid" data-haviki-screen="Bereich" data-haviki-place="Restaurantname"> hat Vorrang und
// wird live beobachtet (Wechsel des Restaurants beginnt einen neuen Chat). Business-Web liest das zuletzt geöffnete Restaurant selbst.
// Gastportal und Kiosk: Knopf nur, solange ein Restaurant gesetzt ist; nur öffentliche Infos, keine Aktionen, Anmeldung nötig.
// Team: nur eigene Schichten und Abwesenheiten, keine Aktionen (Server prüft das, HAVIKI_PROTOKOLL.md 1.1).
// Nach einer bestätigten Aktion: window-Ereignis "haviki:action-done" ({ kind, restaurantId }).
// Nicht auf Anmeldeseiten, im Website Builder, im Admin, auf öffentlichen Restaurant-Websites und nicht in der Haviki-App selbst.
// Sicherheit: Modell- und Nutzertext nur über textContent/DOM (haviki-render.js, haviki-kit.js).
import { openHavikiClient, APP_WORK, appName, loginUrl, reasonText } from "./haviki-core.js?v=4";
import { renderMessage, messageText } from "./haviki-render.js?v=4";
import { stampQuota, quotaOf, quotaTicker, exhaustedText } from "./haviki-quota.js?v=1";
import { ic, el, btn, avatar, createActionKit, illustrationInto } from "./haviki-kit.js?v=1";

const P = new URL(import.meta.url).searchParams;
const MODE = P.get("m") === "direct" ? "direct" : "api";
const HOST = location.hostname;
const LOCAL_HOST = new URLSearchParams(location.search).get("host") || "";
const BLOCKED = /^(login|builder|admin|sites|www)\.haviko\.de$|^haviko\.de$/;
const AI_URL = "https://ai.haviko.de/";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function detectApp() {
  const a = P.get("app") || document.getElementById("tool")?.dataset.tool;
  if (a && /^[a-z]{2,20}$/.test(a)) return a;
  const sub = (LOCAL_HOST || HOST).replace(/\.haviko\.de$/, "").split(".")[0];
  return { id: "account", dashboard: "business", gast: "gastportal", localhost: "studio", "127": "studio" }[sub] || (/^[a-z]{2,20}$/.test(sub) ? sub : "studio");
}
const APP = detectApp();
// Kontext-App laut Protokoll 1.1; Werkzeuge gehören zum Studio
const CTX_APP = { business: "business", team: "team", kurier: "kurier", gastportal: "gastportal", kiosk: "kiosk" }[APP] || "studio";
// Ohne Aktionen (Protokoll 1.1) und Knopf nur mit Restaurant
const NO_ACTIONS = new Set(["team", "gastportal", "kiosk"]).has(CTX_APP);
const NEEDS_RESTAURANT = CTX_APP === "gastportal" || CTX_APP === "kiosk";
const LS = {
  get(k) { try { return localStorage.getItem(`haviki.${k}`); } catch { return null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(`haviki.${k}`); else localStorage.setItem(`haviki.${k}`, v); } catch { /* gesperrt */ } }
};
const today = () => new Date().toLocaleDateString("sv-SE");
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const narrow = () => matchMedia("(max-width: 640px)").matches;

/* ---------- Kontext der Seite ---------- */
function restaurantId() {
  const d = document.documentElement.dataset.havikiRestaurant;
  if (UUID.test(d || "")) return d;
  if (APP === "business") { try { const v = localStorage.getItem("servora-web-restaurant"); if (UUID.test(v || "")) return v; } catch { /* gesperrt */ } }
  return null;
}
function screenName() {
  const d = document.documentElement.dataset.havikiScreen;
  if (d) return d.slice(0, 60);
  if (APP === "business") {
    const sel = document.querySelector(".nav-button.selected, nav [aria-current=\"page\"]");
    const t = (sel?.textContent || "").replace(/\s+/g, " ").trim();
    return (t.replace(/\d+$/, "").trim() || "Übersicht").slice(0, 60);
  }
  if (CTX_APP === "studio" && APP !== "studio" && APP !== "account") return appName(APP);
  return (document.title || "").replace(/^haviko\.\s*/i, "").replace(/\s*[·|–-]\s*haviko\..*$/i, "").trim().slice(0, 60) || appName(APP);
}
const context = () => ({ app: CTX_APP, screen: screenName(), restaurantId: restaurantId() });
// Knopf nur, wenn die Seite bereit ist: Gastportal mit Restaurant, Business-Web erst nach der Anmeldung (nicht auf dem Anmeldebildschirm)
function pageReady() {
  if (NEEDS_RESTAURANT && !restaurantId()) return false;
  const shell = APP === "business" ? document.getElementById("app-shell") : null;
  return !(shell && shell.classList.contains("hidden"));
}

/* ---------- Vorschläge für den Start ---------- */
// send: sofort senden; fill: ins Eingabefeld, der Nutzer ergänzt; doc: Seiteninhalt einbeziehen
const FOR_APP = {
  business: [
    { icon: "sun", title: "Wie läuft mein Restaurant heute?", send: "Wie läuft mein Restaurant heute? Zeig mir die wichtigsten Zahlen als Kennzahlen." },
    { icon: "eyeoff", title: "Welche Gerichte sind ausverkauft?", send: "Welche Gerichte sind gerade ausverkauft?" },
    { icon: "star", title: "Auf die neueste Bewertung antworten", send: "Entwirf eine Antwort auf meine neueste Bewertung ohne Antwort." },
    { icon: "calendarx", title: "Einen Tag für Reservierungen sperren", fill: "Sperr für Online-Reservierungen den " }
  ],
  team: [
    { icon: "clock", title: "Wann ist meine nächste Schicht?", send: "Wann ist meine nächste Schicht?" },
    { icon: "calendar", title: "Wie beantrage ich Urlaub?", send: "Wie beantrage ich Urlaub in haviko. Team?" }
  ],
  gastportal: [
    { icon: "food", title: "Was steht auf der Speisekarte?", send: "Was steht auf der Speisekarte?" },
    { icon: "info", title: "Welche Gerichte sind vegetarisch?", send: "Welche Gerichte sind vegetarisch?" },
    { icon: "clock", title: "Wann ist heute geöffnet?", send: "Wann ist heute geöffnet?" },
    { icon: "alert", title: "Allergene nachschauen", fill: "Welche Allergene sind in " }
  ],
  docs: [{ icon: "summary", title: "Dieses Dokument zusammenfassen", send: "Fasse dieses Dokument kurz zusammen.", doc: true }, { icon: "plan", title: "Gliederung vorschlagen", send: "Schlag mir eine Gliederung für mein Dokument vor." }],
  resume: [{ icon: "user", title: "Lebenslauf stärker formulieren", send: "Formuliere die Punkte aus meinem Lebenslauf wirkungsvoller.", doc: true }, { icon: "mail", title: "Anschreiben entwerfen", fill: "Hilf mir mit einem Anschreiben für die Stelle: " }],
  sheets: [{ icon: "chart", title: "Zahlen als Diagramm zeigen", send: "Zeig die Zahlen aus meiner Tabelle als Diagramm und erklär kurz, was auffällt.", doc: true }, { icon: "summary", title: "Formel erklären", fill: "Erklär mir diese Formel Schritt für Schritt: " }],
  slides: [{ icon: "plan", title: "Präsentation gliedern", fill: "Gliedere eine Präsentation zum Thema: " }],
  notes: [{ icon: "check", title: "Notizen in eine Checkliste", send: "Mach aus meinen Notizen eine Checkliste.", doc: true }],
  tasks: [{ icon: "plan", title: "Woche planen", send: "Hilf mir, meine Woche zu planen, und zeig danach einen Zeitplan.", doc: true }]
};
const GENERAL = [
  { icon: "text", title: "Text verbessern", fill: "Verbessere diesen Text, mach ihn klarer und freundlicher:\n\n" },
  { icon: "mail", title: "E-Mail schreiben", send: "Ich möchte eine E-Mail schreiben. Frag mich die wichtigsten Angaben bitte mit einem kurzen Formular ab." },
  { icon: "bulb", title: "Ideen sammeln", fill: "Sammle Ideen zu: " },
  { icon: "grid", title: "Welche haviko.-App passt?", send: "Welche haviko.-App passt zu meinem Vorhaben? Frag mich kurz mit einem Formular danach." }
];
function suggestions() {
  const own = FOR_APP[APP] || [];
  if (["team", "gastportal", "kurier", "kiosk"].includes(CTX_APP)) return own.slice(0, 4);
  return [...own, ...GENERAL].slice(0, 4);
}

/* ---------- Ton ---------- */
let actx = null;
function unlockAudio() { if (LS.get("sound") === "off") return; try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); actx.resume?.(); } catch { actx = null; } }
function bing() {
  if (!actx || LS.get("sound") === "off") return;
  try {
    const t = actx.currentTime;
    [[987.8, 0], [1318.5, 0.085]].forEach(([f, d]) => {
      const o = actx.createOscillator(), g = actx.createGain(); o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.05, t + d + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.32);
      o.connect(g); g.connect(actx.destination); o.start(t + d); o.stop(t + d + 0.36);
    });
  } catch { /* egal */ }
}

/* ---------- Seiteninhalt nur auf ausdrücklichen Wunsch ---------- */
function docScope() { return document.getElementById("tool") || document.getElementById("view") || document.querySelector("main"); }
function docText(root) {
  const scope = docScope();
  if (!scope) return "";
  const parts = [...scope.querySelectorAll('[contenteditable="true"], textarea')].filter((e) => !root.contains(e)).map((e) => (e.value ?? e.innerText ?? "").trim()).filter(Boolean);
  let t = parts.join("\n\n");
  if (t.length < 40) t = scope.innerText || "";
  return t.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 6000);
}
const DOC_APPS = new Set(["docs", "sheets", "slides", "notes", "tasks", "resume", "learn", "quiz", "sign", "design", "forms", "polls", "text", "code"]);

/* ================================================================ */
async function init() {
  const client = await openHavikiClient({ mode: MODE });
  const root = el("div", `hvk-root hvk-app-${APP}${P.get("t") === "light" ? "" : " hvk-auto"}`);
  root.setAttribute("data-haviki", "");
  if (!pageReady()) root.classList.add("is-hidden");
  const state = { status: null, statusAt: 0, messages: [], busy: false, view: "start", lastKey: 0, doc: false, lastFocus: null, ctrl: null, restaurants: null };
  const kit = createActionKit({
    client,
    onDone: (b) => { try { window.dispatchEvent(new CustomEvent("haviki:action-done", { detail: { kind: b.kind, restaurantId: b.restaurant?.id || null } })); } catch { /* egal */ } }
  });

  /* Knopf und Tipp */
  const fab = btn("hvk-fab", "Haviki öffnen, dein KI-Assistent");
  fab.append(avatar("hvk-av-fab"));
  fab.setAttribute("aria-haspopup", "dialog"); fab.setAttribute("aria-expanded", "false");
  const tip = el("div", "hvk-tip"); tip.hidden = true;
  const tipText = el("button", "hvk-tip-text"); tipText.type = "button";
  const tipX = btn("hvk-tip-x", "Tipp ausblenden", "close");
  tip.append(tipText, tipX);

  /* Fenster */
  const panel = el("section", "hvk-panel");
  panel.hidden = true;
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-labelledby", "hvk-title");
  const head = el("header", "hvk-head");
  const htxt = el("div", "hvk-ht");
  const h2 = el("h2", null, "Haviki"); h2.id = "hvk-title";
  const sub = el("span", "hvk-sub", "KI-Assistent von haviko.");
  htxt.append(h2, sub);
  const openApp = el("a", "hvk-open-app"); openApp.href = AI_URL; openApp.target = "_blank"; openApp.rel = "noopener";
  openApp.setAttribute("aria-label", "In Haviki öffnen: Verlauf, Ziele, Ideen und Verbindungen"); openApp.title = "Verlauf, Ziele, Ideen und Verbindungen in der Haviki-App";
  openApp.append(ic("external", 15), el("span", null, "In Haviki öffnen"));
  const bNew = btn("hvk-hb", "Neuer Chat", "newchat");
  const bClose = btn("hvk-hb", "Haviki schließen", "close");
  const hacts = el("div", "hvk-hacts"); hacts.append(openApp, bNew, bClose);
  head.append(avatar("hvk-av-head"), htxt, hacts);

  const body = el("div", "hvk-body");
  const vStart = el("div", "hvk-view hvk-start");
  const vLog = el("div", "hvk-view hvk-log"); vLog.setAttribute("role", "log"); vLog.setAttribute("aria-label", "Unterhaltung mit Haviki");
  const vSign = el("div", "hvk-view hvk-sign");
  body.append(vStart, vLog, vSign);
  const sr = el("div", "hvk-vh"); sr.setAttribute("aria-live", "polite"); sr.setAttribute("aria-atomic", "true");

  const foot = el("footer", "hvk-foot");
  const ctxRow = el("div", "hvk-ctx");
  const docLabel = DOC_APPS.has(APP) ? "Dieses Dokument einbeziehen" : "Diese Seite einbeziehen";
  const bDoc = btn("hvk-chip", null, "file", docLabel);
  bDoc.setAttribute("aria-pressed", "false");
  ctxRow.append(bDoc);
  const form = el("form", "hvk-compose");
  const ta = el("textarea"); ta.rows = 1; ta.maxLength = 8000; ta.placeholder = "Frag Haviki etwas ..."; ta.setAttribute("aria-label", "Nachricht an Haviki");
  ta.setAttribute("enterkeyhint", "send");
  const bSend = btn("hvk-send", "Senden", "send"); bSend.type = "submit";
  const bStop = btn("hvk-send", "Antwort stoppen", "stop"); bStop.hidden = true;
  form.append(ta, bSend, bStop);
  const note = el("p", "hvk-note", "Haviki ist eine KI und kann sich irren. Dieser Chat wird nicht gespeichert.");
  foot.append(ctxRow, form, note);
  panel.append(head, body, sr, foot);
  root.append(tip, fab, panel);
  (document.body || document.documentElement).append(root);

  /* ---------- Ansichten ---------- */
  function show(view) {
    state.view = view;
    vStart.hidden = view !== "start"; vLog.hidden = view !== "log"; vSign.hidden = view !== "sign";
    foot.hidden = view === "sign";
    bNew.hidden = view === "sign";
    // Seite einbeziehen nur in den Studio-Apps (nicht in Business, Team, Gastportal)
    ctxRow.hidden = CTX_APP !== "studio" || !docScope();
  }
  async function loadStatus(force = false) {
    if (!force && state.status && Date.now() - state.statusAt < 60000) return state.status;
    try { state.status = stampQuota(await client.status(APP)); } catch { state.status = state.status || { signed_in: client.signedInHint(), offline: true }; }
    state.statusAt = Date.now();
    updateComposer();
    return state.status;
  }
  function quotaBlocked() { const q = quotaOf(state.status); return !!q && q.exhausted && !q.globalFull; }
  function updateComposer() {
    const blocked = quotaBlocked();
    ta.disabled = blocked && !state.busy;
    ta.placeholder = blocked ? exhaustedText(quotaOf(state.status)) : "Frag Haviki etwas ...";
    bSend.disabled = blocked || state.busy;
    form.classList.toggle("is-exhausted", blocked);
  }
  quotaTicker(updateComposer, () => loadStatus(true), () => state.status);

  // Untertitel: wo Haviki gerade hilft (Restaurant im Business-Web, App im Studio)
  async function renderSub() {
    let label = "KI-Assistent von haviko.";
    if (CTX_APP === "business") {
      const rid = restaurantId();
      if (rid && !state.restaurants) { try { state.restaurants = await client.restaurants(); } catch { state.restaurants = []; } }
      const r = (state.restaurants || []).find((x) => x.id === rid);
      label = r ? `Business · ${r.name}` : "Business";
    } else if (CTX_APP === "studio" && APP !== "studio" && APP !== "account") label = `In haviko. ${appName(APP)}`;
    else if (CTX_APP === "team") label = "haviko. Team";
    else if (CTX_APP === "gastportal" || CTX_APP === "kiosk") label = (document.documentElement.dataset.havikiPlace || "").trim().slice(0, 60) || "Fragen zum Restaurant";
    sub.textContent = label;
    return label;
  }

  function renderSign() {
    vSign.replaceChildren();
    const box = el("div", "hvk-signbox");
    const guest = CTX_APP === "gastportal" || CTX_APP === "kiosk";
    box.append(avatar("hvk-av-big"), el("h3", null, "Hallo, ich bin Haviki."),
      el("p", null, guest ? "Ich beantworte deine Fragen zu Speisekarte, Allergenen und Öffnungszeiten. Melde dich dafür mit deiner haviko. ID an."
        : CTX_APP === "team" ? "Ich helfe dir bei Fragen zu deinen Schichten und Abwesenheiten. Melde dich dafür mit deiner haviko. ID an."
          : "Melde dich mit deiner haviko. ID an, dann helfe ich dir beim Schreiben, Planen und Organisieren, in allen haviko.-Apps."));
    // Gastportal: eigene Anmeldung der Seite (gleiche haviko. ID), sonst die zentrale Anmeldung
    const a = el("a", "hvk-primary"); a.href = guest && /\.haviko\.de$/.test(HOST) ? `${location.origin}/` : loginUrl(); a.append(ic("user"), el("span", null, "Mit haviko. ID anmelden"));
    box.append(a); vSign.append(box);
  }
  function renderStart() {
    vStart.replaceChildren();
    const s = state.status || {};
    const hello = el("div", "hvk-hello");
    const art = el("div", "hvk-illu-wrap"); illustrationInto(art, "haviki-new-chat", 128);
    hello.append(art, el("h3", null, s.first_name ? `Hallo ${s.first_name}.` : "Hallo."), el("p", null, "Wie kann ich dir helfen?"));
    vStart.append(hello);
    if (sub.textContent && sub.textContent !== "KI-Assistent von haviko.") {
      const chip = el("span", "hvk-ctxchip"); chip.append(ic(["business", "gastportal", "kiosk"].includes(CTX_APP) ? "store" : "grid", 14), el("span", null, sub.textContent)); hello.append(chip);
    }
    const list = el("div", "hvk-sugglist"); list.setAttribute("aria-label", "Vorschläge");
    suggestions().forEach((t) => {
      const b = el("button", "hvk-sugg-b"); b.type = "button";
      b.append(ic(t.icon, 16), el("span", null, t.title), ic(t.send ? "arrow" : "edit", 15));
      b.addEventListener("click", () => {
        if (t.doc && docScope()) setDoc(true);
        if (t.send) send(t.send);
        else { ta.value = t.fill; autosize(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
      });
      list.append(b);
    });
    vStart.append(list);
  }

  /* ---------- Nachrichten ---------- */
  const scrollEnd = () => { body.scrollTop = body.scrollHeight; };
  const nearEnd = () => body.scrollHeight - body.scrollTop - body.clientHeight < 140;
  function msgUser(text) { const m = el("div", "hvk-m hvk-mu"); m.append(el("div", "hvk-bubble", text)); vLog.append(m); return m; }
  const ACTION_ICON = { open_site: "globe", builder: "edit", analytics: "chart", create_website: "plus", business: "store", business_discover: "store" };
  function msgAssistant(text, { suggestions: sugg = [], links = [], last = false } = {}) {
    vLog.querySelectorAll(".hvk-msugg").forEach((x) => x.remove());
    vLog.querySelectorAll(".hvk-ma.is-last").forEach((x) => x.classList.remove("is-last"));
    const m = el("div", `hvk-m hvk-ma${last ? " is-last" : ""}`);
    const content = el("div", "hvk-content");
    m.append(avatar("hvk-av-msg"), content);
    content.append(renderMessage(text, { onForm: (t) => send(t), action: NO_ACTIONS ? null : (b) => kit.render(b) }));
    if (Array.isArray(links) && links.length) {
      const acts = el("div", "hvk-mlinks");
      links.slice(0, 3).forEach((a) => {
        if (!a || typeof a.url !== "string" || !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\//i.test(a.url)) return;
        const l = el("a", "hvk-mlink"); l.href = a.url; l.target = "_blank"; l.rel = "noopener";
        l.append(ic(ACTION_ICON[a.kind] || "arrow", 15), el("span", null, String(a.label || "Öffnen").slice(0, 40))); acts.append(l);
      });
      if (acts.childNodes.length) m.append(acts);
    }
    const tools = el("div", "hvk-mtools");
    const c = btn("hvk-mt", "Antwort kopieren", "copy");
    c.addEventListener("click", async () => { try { await navigator.clipboard.writeText(messageText(text)); c.replaceChildren(ic("check")); setTimeout(() => c.replaceChildren(ic("copy")), 1400); } catch { /* egal */ } });
    tools.append(c); m.append(tools);
    if (last && Array.isArray(sugg) && sugg.length) {
      const sg = el("div", "hvk-msugg"); sg.setAttribute("aria-label", "Vorschläge");
      sugg.slice(0, 3).forEach((q) => { const b = btn("hvk-chip hvk-chip-q", null, null, String(q).slice(0, 120)); b.addEventListener("click", () => send(String(q))); sg.append(b); });
      m.append(sg);
    }
    vLog.append(m);
    return m;
  }
  function typing() {
    const m = el("div", "hvk-m hvk-ma hvk-typing");
    const dots = el("div", "hvk-dots"); dots.append(el("i"), el("i"), el("i"));
    m.append(avatar("hvk-av-msg hvk-av-busy"), dots, el("span", "hvk-vh", "Haviki schreibt"));
    vLog.append(m); scrollEnd(); return m;
  }
  function streamBubble() {
    const m = el("div", "hvk-m hvk-ma"); const content = el("div", "hvk-content");
    const status = el("p", "hvk-status"); status.hidden = true;
    m.append(avatar("hvk-av-msg hvk-av-busy"), content, status); vLog.append(m);
    let raf = 0, latest = "";
    return {
      remove() { m.remove(); },
      tool(label) { status.hidden = false; status.textContent = `${label} ...`; scrollEnd(); },
      update(t) {
        latest = t; status.hidden = true;
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = 0; content.replaceChildren(renderMessage(latest, { streaming: true })); if (!state.scrolled) scrollEnd(); });
      }
    };
  }
  function msgError(text, retry, reason) {
    const m = el("div", "hvk-m hvk-merr"); m.setAttribute("role", "alert");
    m.append(el("p", null, text));
    const acts = el("div", "hvk-merr-acts");
    if (retry) { const r = btn("hvk-retry", null, "retry", "Erneut senden"); r.addEventListener("click", () => { m.remove(); retry(); }); acts.append(r); }
    if (reason === "connection_off") { const a = el("a", "hvk-retry"); a.href = `${AI_URL}#verbindungen`; a.target = "_blank"; a.rel = "noopener"; a.append(ic("link", 16), el("span", null, "Verbindungen öffnen")); acts.append(a); }
    if (acts.childNodes.length) m.append(acts);
    vLog.append(m); scrollEnd();
  }

  /* ---------- Senden (Kompaktmodus) ---------- */
  function pastTurns() {
    // Nur die laufende Sitzung: höchstens 6 Einträge und 4000 Zeichen (Server prüft ebenso)
    return state.messages.slice(-6).map((x) => ({ role: x.role, content: x.role === "assistant" ? messageText(x.content).slice(0, 1500) : x.content.slice(0, 1500) }));
  }
  function setBusy(on) {
    state.busy = on; if (on) state.scrolled = false;
    bSend.hidden = on; bStop.hidden = !on;
    if (on) form.setAttribute("aria-busy", "true"); else form.removeAttribute("aria-busy");
    updateComposer();
  }
  bStop.addEventListener("click", () => state.ctrl?.abort());
  body.addEventListener("scroll", () => { if (state.busy) state.scrolled = !nearEnd(); }, { passive: true });

  async function send(text) {
    const message = String(text || "").trim();
    if (!message || state.busy) return;
    const st = await loadStatus();
    if (!st?.signed_in) { renderSign(); show("sign"); return; }
    if (quotaBlocked()) { updateComposer(); return; }
    unlockAudio();
    const prior = pastTurns();
    if (state.view !== "log") { show("log"); if (!state.messages.length) vLog.replaceChildren(); }
    ta.value = ""; autosize();
    msgUser(message);
    state.messages.push({ role: "user", content: message });
    setBusy(true);
    const dots = typing();
    let live = null, acc = "";
    const ctrl = new AbortController(); state.ctrl = ctrl;
    const onEvent = (ev) => {
      if (ev.type === "tool") { if (!live) { dots.remove(); live = streamBubble(); } live.tool(String(ev.label || "Schaue nach").slice(0, 60)); }
      else if (ev.type === "delta" && typeof ev.text === "string") { if (!live) { dots.remove(); live = streamBubble(); } acc += ev.text; live.update(acc); }
    };
    try {
      const r = await client.chat({ message, app: APP, pageTitle: document.title, docContext: state.doc ? docText(root) : "", context: context(), compact: true, history: prior, stream: true, onEvent, signal: ctrl.signal });
      dots.remove(); live?.remove();
      if (!NO_ACTIONS) kit.accept(r.actionIds, r.reply);
      state.messages.push({ role: "assistant", content: r.reply });
      if (state.status) { stampQuota(state.status, r); updateComposer(); }
      msgAssistant(r.reply, { suggestions: r.suggestions, links: r.actions, last: true });
      if (!state.scrolled) scrollEnd();
      sr.textContent = `Haviki: ${messageText(r.reply).slice(0, 600)}`;
      bing();
    } catch (e) {
      dots.remove(); live?.remove();
      state.messages.pop();
      vLog.lastElementChild?.classList.contains("hvk-mu") && vLog.lastElementChild.remove();
      if (e.reason === "stopped") { sr.textContent = "Antwort gestoppt."; ta.value = message; autosize(); }
      else if (e.reason === "account") { renderSign(); show("sign"); }
      else {
        msgUser(message).classList.add("is-failed");
        const canRetry = ["provider", "offline", "error", "empty"].includes(e.reason);
        msgError(reasonText(e.reason, e.message), canRetry ? () => { vLog.querySelector(".hvk-mu.is-failed")?.remove(); send(message); } : null, e.reason);
      }
      if (["limit", "limit_low", "global"].includes(e.reason)) loadStatus(true);
    } finally {
      state.ctrl = null; setBusy(false);
      if (!panel.hidden && state.view === "log" && !narrow()) ta.focus();
    }
  }
  function autosize() { ta.style.height = "auto"; ta.style.height = `${Math.min(ta.scrollHeight, 168)}px`; }
  ta.addEventListener("input", autosize);
  ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !narrow()) { e.preventDefault(); send(ta.value); } });
  form.addEventListener("submit", (e) => { e.preventDefault(); send(ta.value); });
  function setDoc(on) { state.doc = on; bDoc.setAttribute("aria-pressed", String(on)); bDoc.classList.toggle("is-on", on); bDoc.replaceChildren(ic(on ? "check" : "file"), el("span", null, docLabel)); }
  bDoc.addEventListener("click", () => setDoc(!state.doc));
  function resetChat() {
    state.ctrl?.abort();
    state.messages = []; vLog.replaceChildren(); setDoc(false);
    renderStart(); show("start");
  }

  /* ---------- Öffnen, Schließen, Fokus ---------- */
  const vv = window.visualViewport;
  function fitViewport() {
    // Handy: Fenster an den sichtbaren Bereich anpassen (Tastatur)
    if (!vv) return;
    root.style.setProperty("--hvk-vh", `${Math.round(vv.height)}px`);
    panel.style.top = narrow() ? `${Math.round(vv.offsetTop)}px` : "";
  }
  async function open() {
    if (!panel.hidden) return;
    hideTip(true);
    state.lastFocus = document.activeElement;
    panel.hidden = false; fab.setAttribute("aria-expanded", "true");
    fitViewport();
    requestAnimationFrame(() => root.classList.add("hvk-open"));
    if (narrow()) document.documentElement.classList.add("hvk-lock");
    if (!state.status) { show("start"); vStart.replaceChildren(el("div", "hvk-skel hvk-skel-big")); }
    const st = await loadStatus(true);
    if (!st?.signed_in) { renderSign(); show("sign"); panel.querySelector(".hvk-primary")?.focus(); return; }
    await renderSub();
    if (state.messages.length) { show("log"); requestAnimationFrame(scrollEnd); if (!narrow()) ta.focus(); return; }
    renderStart(); show("start"); if (!narrow()) ta.focus(); else bClose.focus();
  }
  function close() {
    if (panel.hidden) return;
    root.classList.remove("hvk-open");
    document.documentElement.classList.remove("hvk-lock");
    fab.setAttribute("aria-expanded", "false");
    setTimeout(() => { if (!root.classList.contains("hvk-open")) panel.hidden = true; }, reduced() ? 0 : 260);
    (state.lastFocus && state.lastFocus.isConnected && !root.contains(state.lastFocus) ? state.lastFocus : fab).focus?.({ preventScroll: true });
    schedulePlace();
  }
  fab.addEventListener("click", () => (panel.hidden ? open() : close()));
  bClose.addEventListener("click", close);
  bNew.addEventListener("click", () => { resetChat(); if (!narrow()) ta.focus(); });
  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab") return;
    const f = [...panel.querySelectorAll('button, a[href], input, textarea, select, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  vv?.addEventListener("resize", () => { if (!panel.hidden) fitViewport(); });
  vv?.addEventListener("scroll", () => { if (!panel.hidden && narrow()) fitViewport(); });

  /* ---------- Platz unten rechts: nichts verdecken ---------- */
  // Feste Leisten unten (Tab-Leisten, Navigation) und Bedienelemente darunter: Knopf darüber setzen.
  // Offene Tastatur (Handy) oder offenes Dialogfenster der Seite: Knopf ausblenden.
  const INTERACTIVE = "button, a[href], input, select, textarea, [role=button], [role=tab], [role=switch], summary, label";
  const fixedAncestor = (n) => { for (let x = n; x && x !== document.body && x !== document.documentElement; x = x.parentElement) { const p = getComputedStyle(x).position; if (p === "fixed" || p === "sticky") return x; } return null; };
  const topForeign = (x, y) => { for (const n of document.elementsFromPoint(x, y)) { if (!root.contains(n)) return n; } return null; };
  function foreignModalOpen() {
    for (const d of document.querySelectorAll('dialog[open], [aria-modal="true"], [role="dialog"]:not([hidden])')) {
      if (root.contains(d)) continue;
      const r = d.getBoundingClientRect();
      if (r.width > 40 && r.height > 40 && getComputedStyle(d).visibility !== "hidden" && getComputedStyle(d).display !== "none") return true;
    }
    return false;
  }
  function keyboardOpen() {
    const a = document.activeElement;
    if (!a || root.contains(a) || !(a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return false;
    if (a.tagName === "INPUT" && /^(checkbox|radio|button|submit|range|color|file)$/.test(a.type)) return false;
    return !!vv && matchMedia("(pointer: coarse)").matches && vv.height < window.innerHeight - 120;
  }
  function placeFab() {
    placeTimer = 0;
    if (root.classList.contains("hvk-open")) return;
    const hide = !pageReady() || keyboardOpen() || foreignModalOpen();
    root.classList.toggle("is-hidden", hide);
    if (hide) return;
    const vw = document.documentElement.clientWidth || innerWidth, vh = innerHeight;
    const se = document.scrollingElement || document.documentElement;
    const atEnd = se.scrollHeight <= vh + 4 || se.scrollTop + vh >= se.scrollHeight - 8;
    let bottom = 20;
    const right = 18, size = 58;
    for (let round = 0; round < 4; round++) {
      let lifted = false;
      const top = vh - bottom - size;
      const pts = [[vw - right - size / 2, vh - bottom - size / 2], [vw - right - 6, vh - bottom - 6], [vw - right - size + 6, vh - bottom - 6], [vw - right - 6, top + 6], [vw - right - size + 6, top + 6], [vw - right - size / 2, vh - Math.min(bottom, 24) / 2 - 1]];
      for (const [x, y] of pts) {
        if (x < 0 || y < 0 || y > vh) continue;
        const n = topForeign(x, y); if (!n) continue;
        const bar = fixedAncestor(n);
        const r = bar?.getBoundingClientRect();
        // Feste Leiste am unteren Rand (Navigation): darüber
        if (bar && r.bottom >= vh - 2 && r.top > vh * 0.5 && r.height < vh * 0.4 && vh - r.top + 12 > bottom) { bottom = vh - r.top + 12; lifted = true; break; }
        // Bedienelement unter dem Knopf (in fester Leiste oder am Seitenende): darüber
        const ctl = n.closest(INTERACTIVE);
        if (ctl && !root.contains(ctl) && (bar || atEnd)) {
          const cr = ctl.getBoundingClientRect();
          if (cr.height < 120 && cr.width < vw * 0.6 && cr.top < vh - bottom && vh - cr.top + 10 > bottom) { bottom = vh - cr.top + 10; lifted = true; break; }
        }
      }
      if (!lifted || bottom > vh * 0.45) break;
    }
    bottom = Math.min(Math.round(bottom), Math.round(vh * 0.45));
    root.style.setProperty("--hvk-bottom", `${bottom}px`);
  }
  let placeTimer = 0;
  function schedulePlace(delay = 160) { if (!placeTimer) placeTimer = setTimeout(placeFab, delay); }
  addEventListener("resize", () => schedulePlace(), { passive: true });
  addEventListener("scroll", () => schedulePlace(220), { passive: true, capture: true });
  vv?.addEventListener("resize", () => schedulePlace(80));
  document.addEventListener("focusin", () => schedulePlace(60));
  document.addEventListener("focusout", () => schedulePlace(120));
  new MutationObserver((recs) => { if (recs.some((r) => !root.contains(r.target))) schedulePlace(300); })
    .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open", "hidden", "aria-modal", "class"] });
  setTimeout(placeFab, 400);

  /* ---------- Kontext der Seite ändert sich (anderes Restaurant, andere Ansicht) ---------- */
  state.rid = restaurantId();
  function contextChanged() {
    const rid = restaurantId();
    if (rid !== state.rid) {
      state.rid = rid;
      // Anderes Restaurant: neuer Chat, damit nichts vermischt wird
      if (state.messages.length && !state.busy) resetChat();
      if (!pageReady() && !panel.hidden) close();
      if (!panel.hidden && state.status?.signed_in) renderSub().then(() => { if (state.view === "start") renderStart(); });
    }
    schedulePlace(60);
  }
  // Kurz warten: Seiten setzen den Kontext beim Neuzeichnen oft erst zurück und gleich wieder
  let ctxTimer = 0;
  const ctxSoon = () => { clearTimeout(ctxTimer); ctxTimer = setTimeout(contextChanged, 250); };
  new MutationObserver(ctxSoon).observe(document.documentElement, { attributes: true, attributeFilter: ["data-haviki-restaurant", "data-haviki-place"] });
  window.addEventListener("haviki:context", ctxSoon);

  /* ---------- Tipps ---------- */
  document.addEventListener("keydown", (e) => { if (!root.contains(e.target)) { state.lastKey = Date.now(); hideTip(); } }, true);
  const typingNow = () => { const a = document.activeElement; return Date.now() - state.lastKey < 6000 || (a && !root.contains(a) && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))); };
  let tipTimer = 0;
  const tipKey = `tip.${APP}${location.pathname}`;
  function hideTip(seen) { clearTimeout(tipTimer); if (!tip.hidden) { tip.classList.remove("is-in"); setTimeout(() => { tip.hidden = true; }, 200); } if (seen) LS.set(tipKey, today()); }
  function tipFor(st) {
    const hour = new Date().getHours();
    const greet = hour < 11 ? "Guten Morgen. Was machen wir heute?" : hour >= 18 ? "Guten Abend. Was machen wir heute?" : "Was machen wir heute?";
    if (!st?.signed_in) return greet;
    if (CTX_APP === "business") return "Soll ich dir einen Überblick über heute geben?";
    if (CTX_APP === "gastportal" || CTX_APP === "kiosk") return "Fragen zu Speisekarte oder Allergenen? Frag mich einfach.";
    if (CTX_APP === "team") return "Fragen zu deinen Schichten? Frag mich einfach.";
    const top = st.top_app; const alt = new Date().getDate() % 3 === 0;
    if (top && APP_WORK[top] && top === APP && !alt) return `Weiter an ${APP_WORK[top]} arbeiten?`;
    if (APP_WORK[APP] && alt) return `Soll ich dir bei ${APP_WORK[APP]} helfen?`;
    return greet;
  }
  async function maybeTip(tries = 0) {
    if (LS.get(tipKey) === today() || LS.get("tips") === "off" || !panel.hidden || root.classList.contains("is-hidden") || !pageReady()) return;
    if (typingNow() || document.hidden) { if (tries < 3) tipTimer = setTimeout(() => maybeTip(tries + 1), 20000); return; }
    const st = client.signedInHint() ? await loadStatus() : { signed_in: false };
    if (typingNow() || !panel.hidden) return;
    tipText.textContent = tipFor(st);
    tip.hidden = false; requestAnimationFrame(() => tip.classList.add("is-in"));
    LS.set(tipKey, today());
    tipTimer = setTimeout(() => hideTip(), 14000);
  }
  tipText.addEventListener("click", () => { hideTip(true); open(); });
  tipX.addEventListener("click", () => hideTip(true));
  const seenKey = `seen.${APP}`;
  if (LS.get(seenKey) !== today() && client.signedInHint()) { setTimeout(() => { LS.set(seenKey, today()); loadStatus(); }, 4000); }
  tipTimer = setTimeout(() => maybeTip(), 9000 + Math.floor(Math.random() * 6000));
}

// Nicht in der Haviki-App selbst (ai.haviko.de) und nicht auf ausgeschlossenen Adressen
if (!globalThis.__haviki && !BLOCKED.test(HOST) && APP !== "ai") {
  globalThis.__haviki = true;
  const go = () => init().catch(() => { /* Haviki ist optional, die Seite läuft weiter */ });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go, { once: true });
  else go();
}
