// Haviki: lokaler Demo-Modus (09.12.2026). Greift nur auf localhost/127.0.0.1 mit ?demo (siehe isDemo in haviki-core.js),
// nie in Produktion. Beispieldaten ohne Server, ohne KI-Aufruf, ohne Kosten: Chats, Aktionskarten, Briefing, Verbindungen,
// Bewertungen, Speisekarte per Foto. Dieselbe Schnittstelle wie createHavikiClient().
import { HavikiError, isDemo } from "./haviki-core.js?v=4";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const uuid = () => crypto.randomUUID();
const iso = (msAgo) => new Date(Date.now() - msAgo).toISOString();
const H = 3600000, D = 86400000;
const RID = "5b1c7f0e-2d4a-4c8e-9a1b-7e3f00a1b2c3";
const RESTAURANT = { id: RID, name: "Trattoria Roma" };

function action(kind, extra = {}) {
  return { type: "action", id: uuid(), kind, restaurant: RESTAURANT, expires_at: new Date(Date.now() + 15 * 60000).toISOString(), state: "pending", message: null, ...extra };
}
const block = (b) => "```haviki\n" + JSON.stringify(b) + "\n```";

export function createDemoClient() {
  if (!isDemo()) throw new Error("Demo nur lokal");
  const actions = new Map();
  const keep = (a) => { actions.set(a.id, a); return a; };
  const priceAction = keep(action("product_price", { title: "Preis ändern", summary: "Pizza Margherita kostet künftig 11,50 €.", changes: [{ label: "Preis", from: "10,90 €", to: "11,50 €" }], note: "Gilt für Kasse, Tisch-QR und Online-Bestellungen.", confirm_label: "Preis ändern" }));
  const oldAction = keep(action("product_availability", { title: "Als ausverkauft markieren", summary: "Tiramisu ist heute ausverkauft.", changes: [{ label: "Verfügbar", from: "Ja", to: "Nein" }], confirm_label: "Ausverkauft setzen", state: "done", message: "Tiramisu ist jetzt als ausverkauft markiert." }));
  const threads = new Map();
  const addThread = (title, ago, messages, extra = {}) => { const id = uuid(); threads.set(id, { id, title, app: "ai", created_at: iso(ago), updated_at: iso(ago), messages, pinned: false, ...extra }); return id; };
  let mid = 100;
  const m = (role, content) => ({ id: ++mid, role, content });
  addThread("Preis der Pizza Margherita", 0.4 * H, [m("user", "Erhöhe den Preis der Pizza Margherita auf 11,50 €."), m("assistant", `Gern. Hier ist der Vorschlag, bestätige ihn, dann gilt der neue Preis sofort:\n\n${block(priceAction)}`)]);
  addThread("Tiramisu ausverkauft", 2 * H, [m("user", "Setz das Tiramisu auf ausverkauft."), m("assistant", `Erledigt, sobald du bestätigst:\n\n${block(oldAction)}`)]);
  addThread("Wochenplan fürs Team", 26 * H, [m("user", "Plane die Schichten für nächste Woche."), m("assistant", "Gern. Hier ist ein Vorschlag:\n\n```haviki\n{\"type\":\"steps\",\"title\":\"Schichtplan\",\"items\":[{\"title\":\"Montag bis Donnerstag\",\"text\":\"Zwei Personen im Service, eine in der Küche.\"},{\"title\":\"Freitag und Samstag\",\"text\":\"Drei im Service, zwei in der Küche.\"}]}\n```")]);
  addThread("Instagram-Beitrag Weihnachtsmenü", 3 * D, [m("user", "Schreib einen Beitrag zum Weihnachtsmenü."), m("assistant", "Hier ist ein Vorschlag für deinen Beitrag: **Unser Weihnachtsmenü ist da.** Drei Gänge, regionale Zutaten, ab dem 1. Dezember.")], { pinned: true });
  addThread("Speisekarte Winter", 5 * D, [m("user", "Ideen für die Winterkarte?"), m("assistant", "- Kürbisrisotto\n- Ossobuco\n- Maronen-Tiramisu")]);
  addThread("Ideen für den Valentinstag", 24 * D, [m("user", "Was machen wir am Valentinstag?"), m("assistant", "Ein Menü für zwei mit Aperitif und Dessert zum Teilen.")]);
  const items = new Map();
  let used = 18;
  const conn = { master: true, items: [
    { key: "restaurants", title: "Restaurants", detail: "Speisekarte, Öffnungszeiten, Bewertungen und Aktionen", enabled: true, examples: ["Welche Gerichte sind gerade ausverkauft?", "Setz die Lasagne auf ausverkauft."] },
    { key: "reservations", title: "Reservierungen", detail: "Reservierungen und Sperrzeiten", enabled: true, examples: ["Wie viele Gäste kommen heute?", "Sperr den 24.12. für Online-Reservierungen."] },
    { key: "statistics", title: "Statistik", detail: "Umsatz und Kennzahlen deiner Restaurants", enabled: true, examples: ["Wie war der Umsatz gestern?"] },
    { key: "team", title: "Team", detail: "Schichten, Abwesenheiten und Anfragen", enabled: false, examples: ["Wer arbeitet heute Abend?"] },
    { key: "website", title: "Website", detail: "Status und Besucher deiner Website", enabled: true, examples: ["Wie viele Besucher hatte meine Website?"] },
    { key: "studio_files", title: "Studio-Dateien", detail: "Dokumente, Tabellen und Notizen", enabled: true, examples: ["Fasse mein letztes Dokument zusammen."] },
    { key: "goals_ideas", title: "Ziele und Ideen", detail: "Deine Ziele und Ideen in Haviki", enabled: true, examples: ["Woran arbeite ich gerade?"] }
  ] };
  const quota = () => ({ percent: used, basePercent: used, plusPercent: null, resetIn: Math.max(60, Math.round((new Date().setHours(24, 0, 0, 0) - Date.now()) / 1000)) });

  function reply(text, compact) {
    const t = text.toLowerCase();
    if (/preis|kostet|teurer/.test(t)) { const a = keep(action("product_price", { title: "Preis ändern", summary: "Lasagne kostet künftig 14,50 €.", changes: [{ label: "Preis", from: "13,90 €", to: "14,50 €" }], note: "Gilt für Kasse, Tisch-QR und Online-Bestellungen.", confirm_label: "Preis ändern" })); return { text: `Hier ist der Vorschlag. Erst wenn du bestätigst, ändert sich etwas:\n\n${block(a)}`, ids: [a.id] }; }
    if (/ausverkauft/.test(t)) { const a = keep(action("product_availability", { title: "Als ausverkauft markieren", summary: "Lasagne ist heute ausverkauft.", changes: [{ label: "Verfügbar", from: "Ja", to: "Nein" }], note: "Gäste sehen das Gericht online als nicht verfügbar.", confirm_label: "Ausverkauft setzen" })); return { text: `Mache ich, sobald du bestätigst:\n\n${block(a)}`, ids: [a.id] }; }
    if (/gutschein|rabatt|code/.test(t)) { const a = keep(action("coupon_create", { title: "Rabattcode anlegen", summary: "WINTER10 gibt 10 % auf Online-Bestellungen bis 31.12.2026.", changes: [{ label: "Code", to: "WINTER10" }, { label: "Rabatt", to: "10 %" }, { label: "Gültig bis", to: "31.12.2026" }], confirm_label: "Code anlegen" })); return { text: `Hier ist der Rabattcode:\n\n${block(a)}`, ids: [a.id] }; }
    if (/sperr|ruhetag|geschlossen/.test(t)) { const a = keep(action("booking_block", { title: "Ruhetag eintragen", summary: "Am 24.12.2026 sind keine Online-Reservierungen möglich.", changes: [{ label: "Datum", to: "Mittwoch, 24.12.2026" }, { label: "Zeit", to: "ganzer Tag" }], note: "Der Text der Öffnungszeiten auf deiner Website bleibt gleich.", confirm_label: "Tag sperren" })); return { text: `Gern. So sieht die Sperre aus:\n\n${block(a)}`, ids: [a.id] }; }
    if (/umsatz|zahlen|kennzahl/.test(t)) return { text: "So lief es gestern:\n\n```haviki\n{\"type\":\"kpi\",\"title\":\"Gestern\",\"items\":[{\"label\":\"Umsatz\",\"value\":\"1.240 €\",\"change\":\"+13 %\",\"trend\":\"up\",\"note\":\"Vorwoche 1.100 €\"},{\"label\":\"Bestellungen\",\"value\":\"86\",\"change\":\"-4 %\",\"trend\":\"down\"}]}\n```", ids: [] };
    return { text: compact ? "Gern. Hier sind drei Ideen:\n\n- Ein Mittagsmenü unter der Woche\n- Ein Stammgast-Abend mit kleinem Aperitif\n- Ein Hinweis auf deiner Website zu den Feiertagen" : "Gern. So würde ich vorgehen:\n\n```haviki\n{\"type\":\"steps\",\"title\":\"Nächste Schritte\",\"items\":[{\"title\":\"Ziel festlegen\",\"text\":\"Was soll am Ende der Woche fertig sein?\"},{\"title\":\"Aufgaben sammeln\",\"text\":\"Alles aufschreiben, was dafür nötig ist.\"},{\"title\":\"Reihenfolge planen\",\"text\":\"Das Wichtigste zuerst.\"}]}\n```", ids: [] };
  }

  return {
    mode: "demo",
    signedInHint: () => true,
    async status() { await wait(120); return { signed_in: true, used, limit: 100, percent: used, base_percent: used, plus_percent: null, reset_in: quota().resetIn, resets_at: new Date(new Date().setHours(24, 0, 0, 0)).toISOString(), plus: false, available: true, global_full: false, photos: true, top_app: "docs", first_name: "Alex" }; },
    async me() { return { name: "Alex Beispiel", initials: "AB", havikoId: "HV-DEMO-2026", avatar: null, plus: false }; },
    async threads() { await wait(150); return [...threads.values()].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map(({ messages, ...t }) => ({ ...t, messages: messages.length })); },
    async thread(id) { await wait(150); const t = threads.get(id); return t ? { ...t, messages: t.messages.map((x) => ({ ...x })) } : null; },
    async rename(id, title) { const t = threads.get(id); if (t) t.title = title; return true; },
    async remove(id) { return threads.delete(id); },
    async removeAll() { const n = threads.size; threads.clear(); return n; },
    async items(kind) { await wait(100); return [...items.values()].filter((i) => !kind || i.kind === kind); },
    async saveItem(x) { const id = x.id || uuid(); items.set(id, { id, kind: x.kind, title: x.title, content: x.content || "", done: !!x.done, due: x.due || null, progress: x.progress ?? 0, tags: x.tags || [], thread_id: x.threadId || null, updated_at: new Date().toISOString() }); return { id }; },
    async deleteItem(id) { return items.delete(id); },
    async models() { return [{ key: "haviki", label: "Haviki" }]; },
    async photo() { return null; },
    async search(q) { const t = String(q).toLowerCase(); return [...threads.values()].filter((x) => x.title.toLowerCase().includes(t) || x.messages.some((y) => y.content.toLowerCase().includes(t))).map((x) => ({ id: x.id, title: x.title, app: x.app, updated_at: x.updated_at, snippet: x.messages[0]?.content.slice(0, 100) || "" })); },
    async setThread(id, { pinned }) { const t = threads.get(id); if (t && typeof pinned === "boolean") t.pinned = pinned; return true; },
    async profile() { return { about: "", style: "", use_data: conn.master }; },
    async saveProfile() { return { ok: true }; },
    async cleanup() { return true; },
    async chat({ threadId, message, compact, stream, onEvent, signal }) {
      const msg = String(message || "");
      if (/kontingent leer/i.test(msg)) { await wait(300); throw new HavikiError("Dein Tageskontingent ist aufgebraucht. Morgen geht es weiter.", "limit", 429); }
      if (/verbindung aus/i.test(msg)) { await wait(300); throw new HavikiError("Diese Verbindung ist ausgeschaltet. Du kannst sie unter „Verbindungen“ einschalten.", "connection_off", 403); }
      const r = reply(msg, compact);
      let t = null;
      if (!compact) {
        t = threads.get(threadId);
        if (!t) { const id = addThread(msg.replace(/\s+/g, " ").slice(0, 60) || "Neuer Chat", 0, []); t = threads.get(id); }
      }
      used = Math.min(100, used + 3);
      const done = { type: "done", reply: r.text, actionIds: r.ids, threadId: t?.id || null, title: t?.title || null, created: t ? t.messages.length === 0 : false,
        questionId: t ? ++mid : null, replyId: t ? ++mid : null, ...quota(), used, limit: 100, suggestions: ["Was ist der nächste Schritt?", "Kannst du das kürzer fassen?"],
        actions: /website/i.test(msg) ? [{ kind: "open_site", label: "Website öffnen", url: "https://websites.haviko.de/" }] : [], stopped: false };
      if (t) { t.messages.push({ id: done.questionId, role: "user", content: msg }, { id: done.replyId, role: "assistant", content: r.text }); t.updated_at = new Date().toISOString(); }
      if (stream && onEvent) {
        onEvent({ type: "meta", threadId: done.threadId, title: done.title, created: done.created });
        await wait(350);
        if (r.ids.length) { onEvent({ type: "tool", label: "Schaue in dein Restaurant" }); await wait(500); }
        for (const part of r.text.match(/[\s\S]{1,18}/g) || []) {
          if (signal?.aborted) throw new HavikiError("Gestoppt.", "stopped");
          await wait(18); onEvent({ type: "delta", text: part });
        }
      } else await wait(700);
      return done;
    },
    async restaurants() { await wait(80); return [{ id: RID, name: RESTAURANT.name, code: "ROMA", role: "owner", can_act: true, guarded: false }]; },
    async actionsGet(ids) { await wait(120); return ids.map((id) => actions.get(id)).filter(Boolean).map((a) => (a.state === "pending" && Date.parse(a.expires_at) < Date.now() ? { ...a, state: "expired" } : { ...a })); },
    async actionConfirm(id, options) {
      await wait(700);
      const a = actions.get(id);
      if (!a) return { type: "action_result", id, state: "failed", message: "Diese Aktion gibt es nicht mehr.", reason: "not_found" };
      if (a.state !== "pending") return { type: "action_result", id, state: a.state, message: a.message, reason: "already_decided" };
      const skipped = Array.isArray(options?.skip) ? options.skip.length : 0;
      a.state = "done";
      a.message = a.kind === "menu_import" ? `${(a.items?.length || 0) - skipped} Gerichte sind jetzt auf deiner Speisekarte.` : a.kind === "product_price" ? "Erledigt. Der neue Preis gilt ab sofort." : a.kind === "review_reply" ? "Deine Antwort ist veröffentlicht." : "Erledigt.";
      return { type: "action_result", id, state: "done", message: a.message, reason: null };
    },
    async actionDiscard(id) { await wait(300); const a = actions.get(id); if (a) { a.state = "discarded"; a.message = "Verworfen. Es wurde nichts geändert."; } return { type: "action_result", id, state: "discarded", message: "Verworfen. Es wurde nichts geändert.", reason: null }; },
    async briefing() {
      await wait(250);
      return { cached: true, day: new Date().toLocaleDateString("sv-SE"), restaurant: RESTAURANT, role: "owner", greeting: new Date().getHours() < 11 ? "Guten Morgen" : new Date().getHours() < 18 ? "Guten Tag" : "Guten Abend", sentence: null,
        sections: [
          { key: "reservations", title: "Reservierungen heute", value: "8", detail: "26 Gäste, erste um 12:00 Uhr", icon: "calendar" },
          { key: "revenue", title: "Umsatz gestern", value: "1.240,00 €", detail: "Vorwoche (Di): 1.100,00 €", trend: "up", change: "+13 %", icon: "chart.line.uptrend.xyaxis" },
          { key: "reviews", title: "Neue Bewertungen", value: "2", detail: "Schnitt 4,5, 1 ohne Antwort", icon: "star" },
          { key: "requests", title: "Offene Anfragen", value: "3", detail: "2 Urlaubsanträge, 1 Schichttausch", icon: "tray" },
          { key: "sold_out", title: "Ausverkauft", value: "2", detail: "Tiramisu, Lasagne", icon: "xmark.circle" }
        ], hidden: conn.items.filter((i) => !i.enabled).map((i) => i.key) };
    },
    async briefingSentence() { await wait(900); used = Math.min(100, used + 1); return { sentence: "Heute wird es voll: 26 Gäste, und der Umsatz lag gestern 13 % über der Vorwoche. Eine Bewertung wartet noch auf deine Antwort.", cached: false, ...quota() }; },
    async connections() { await wait(200); return JSON.parse(JSON.stringify(conn)); },
    async connectionSet(key, enabled) {
      await wait(200);
      if (key === "master") conn.master = enabled;
      else { const it = conn.items.find((i) => i.key === key); if (it) it.enabled = enabled; if (enabled && !conn.master) { conn.master = true; conn.items.forEach((i) => { i.enabled = i.key === key; }); } }
      return JSON.parse(JSON.stringify(conn));
    },
    async menuPhoto() {
      await wait(1400);
      used = Math.min(100, used + 6);
      const its = [["Bruschetta", 6.5, "Tomate, Basilikum, Knoblauch", "Vorspeisen"], ["Pizza Margherita", 10.9, "Tomate, Mozzarella", "Pizza"], ["Pizza Diavola", 12.5, "Scharfe Salami", "Pizza"], ["Lasagne", 13.9, "Hausgemacht", "Pasta"], ["Panna Cotta", 6.9, "Mit Beeren", "Desserts"]];
      const a = keep(action("menu_import", { title: "Gerichte übernehmen", summary: "5 Gerichte aus deinem Foto, 1 neue Kategorie.", note: "Steuersatz wie die übrigen Gerichte derselben Kategorie. Bilder kannst du später in der Business-App ergänzen.", confirm_label: "Gerichte übernehmen",
        items: its.map(([name, price, description, category], index) => ({ index, name, price: price.toLocaleString("de-DE", { style: "currency", currency: "EUR" }), price_value: price, description, category, new_category: category === "Desserts", duplicate: name === "Pizza Margherita" })) }));
      return { items: its.map(([name, price, description, category]) => ({ name, price, description, category })), action: a, message: "Ich habe 5 Gerichte erkannt. Prüfe die Liste und bestätige.", ...quota() };
    },
    async reviews() {
      await wait(300);
      return [
        { id: uuid(), rating: 5, comment: "Beste Pizza der Stadt, super freundlicher Service. Wir kommen wieder!", date: new Date(Date.now() - 1 * D).toISOString().slice(0, 10), has_reply: false, reply: null },
        { id: uuid(), rating: 3, comment: "Essen gut, aber wir mussten fast 40 Minuten warten.", date: new Date(Date.now() - 3 * D).toISOString().slice(0, 10), has_reply: false, reply: null },
        { id: uuid(), rating: 4, comment: "Schöner Abend, die Lasagne war ausgezeichnet.", date: new Date(Date.now() - 9 * D).toISOString().slice(0, 10), has_reply: true, reply: "Vielen Dank, wir freuen uns auf Ihren nächsten Besuch." }
      ];
    },
    async reviewDraft(reviewId, tone) {
      await wait(1000);
      used = Math.min(100, used + 2);
      const draft = tone === "sachlich" ? "Vielen Dank für Ihre Bewertung. Wir prüfen die Wartezeiten und verbessern die Abläufe." : tone === "herzlich" ? "Wie schön, dass es Ihnen bei uns gefallen hat! Wir freuen uns riesig auf Ihren nächsten Besuch." : "Vielen Dank für Ihre freundlichen Worte! Wir freuen uns, Sie bald wieder bei uns zu begrüßen.";
      const a = keep(action("review_reply", { title: "Antwort veröffentlichen", summary: "Deine Antwort erscheint öffentlich unter der Bewertung.", changes: [{ label: "Antwort", to: draft }], confirm_label: "Veröffentlichen" }));
      return { draft, review: { id: reviewId, has_reply: false }, action: a, ...quota() };
    }
  };
}
