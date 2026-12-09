// Haviki: sichere Darstellung von Antworten (08.12.2026).
// Text mit Markdown-Teilmenge (fett, kursiv, Code, Listen, Überschriften, Tabellen, Links) und Formen aus ```haviki-Blöcken:
// steps, checklist, table, cards, chart (Balken/Linie), kpi (Kennzahlen), diagram (Ablauf als SVG), frame (Layout-Skizze),
// form, timeline/plan. Codeblöcke mit Knopf zum Kopieren. Beim Streamen wird ein noch offener Block als Platzhalter gezeigt.
// Nur DOM-APIs und textContent. Niemals innerHTML mit Modell- oder Nutzertext. Ungültige Blöcke werden still als Text gezeigt.
// Wiederverwendbar: der Assistent unten rechts (haviki.js) und die Haviki-App (ai.haviko.de) nutzen dieselbe Datei.
// 09.12.2026: Block "action" (Aktion mit Bestätigung) zeichnet der Client selbst über ctx.action(block); ohne Rückgabe
// erscheint nichts (unbekannte Aktions-IDs bekommen nie eine Bestätigung, HAVIKI_PROTOKOLL.md 3.1).
//   renderMessage(text, { onForm(text), streaming, action(block) }) -> DocumentFragment
//   messageText(text) -> Klartext (Kopieren, Vorlesen)

const SVGNS = "http://www.w3.org/2000/svg";
let uid = 0;
const nextId = (p) => `hvk-${p}-${++uid}`;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const svg = (tag, attrs = {}, text) => { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, String(attrs[k])); if (text != null) e.textContent = text; return e; };
const str = (v, max = 400) => (typeof v === "string" ? v.slice(0, max) : typeof v === "number" && Number.isFinite(v) ? String(v) : "");
const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const fmt = (n, unit = "") => `${Number(n).toLocaleString("de-DE", { maximumFractionDigits: 1 })}${unit ? (unit.length > 2 ? " " : "") + unit : ""}`;

/* ---------- Inline: **fett**, *kursiv*, `Code`, [Text](https://...) ---------- */
const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\[[^\]\n]{1,200}\]\(https:\/\/[^\s)]{1,500}\))|(\*[^*\n]+\*)|((?<![\w])_[^_\n]+_(?![\w]))/g;
export function inline(parent, text) {
  const s = String(text ?? "");
  let last = 0;
  for (const m of s.matchAll(INLINE)) {
    if (m.index > last) parent.append(s.slice(last, m.index));
    const t = m[0];
    if (m[1]) parent.append(el("code", "hvk-code", t.slice(1, -1)));
    else if (m[2]) parent.append(el("strong", null, t.slice(2, -2)));
    else if (m[3]) {
      const label = t.slice(1, t.indexOf("]("));
      const href = t.slice(t.indexOf("](") + 2, -1);
      let ok = false;
      try { ok = new URL(href).protocol === "https:"; } catch { ok = false; }
      if (ok) { const a = el("a", "hvk-link", label); a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer nofollow"; parent.append(a); }
      else parent.append(label);
    } else parent.append(el("em", null, t.slice(1, -1)));
    last = m.index + t.length;
  }
  if (last < s.length) parent.append(s.slice(last));
  return parent;
}

/* ---------- Blöcke ---------- */
function frame(b, cls) {
  const box = el("div", `hvk-b ${cls}`);
  const title = str(b.title, 120);
  if (title) box.append(el("p", "hvk-bt", title));
  return box;
}
const itemTitle = (it) => (typeof it === "string" ? it : str(it?.title, 200) || str(it?.text, 300) || str(it?.label, 200));
const itemText = (it) => (typeof it === "object" && it && str(it.title) ? str(it.text, 600) : "");

const BLOCKS = {
  steps(b) {
    const items = list(b.items, 12).filter((x) => itemTitle(x));
    if (!items.length) return null;
    const box = frame(b, "hvk-steps");
    const ol = el("ol");
    items.forEach((it, i) => {
      const li = el("li"); li.append(el("span", "hvk-num", String(i + 1)));
      const body = el("div"); inline(body.appendChild(el("strong")), itemTitle(it));
      const t = itemText(it); if (t) inline(body.appendChild(el("p")), t);
      li.append(body); ol.append(li);
    });
    box.append(ol); return box;
  },
  checklist(b) {
    const items = list(b.items, 16).map((x) => itemTitle(x)).filter(Boolean);
    if (!items.length) return null;
    const box = frame(b, "hvk-check");
    const ul = el("ul");
    items.forEach((t) => {
      const li = el("li"), lab = el("label"), cb = el("input");
      cb.type = "checkbox";
      lab.append(cb, inline(el("span"), t)); li.append(lab); ul.append(li);
    });
    box.append(ul); return box;
  },
  table(b) {
    const cols = list(b.columns, 8).map((c) => str(c, 80));
    const rows = list(b.rows, 30).filter(Array.isArray);
    if (!cols.length || !rows.length) return null;
    const box = frame(b, "hvk-table");
    const wrap = el("div", "hvk-tw"); wrap.tabIndex = 0; wrap.setAttribute("role", "region"); wrap.setAttribute("aria-label", str(b.title, 120) || "Tabelle");
    const table = el("table"), thead = el("thead"), tr = el("tr");
    cols.forEach((c) => { const th = el("th", null, c); th.scope = "col"; tr.append(th); });
    thead.append(tr);
    const tbody = el("tbody");
    rows.forEach((r) => { const row = el("tr"); cols.forEach((_, i) => row.append(inline(el("td"), str(r[i], 300)))); tbody.append(row); });
    table.append(thead, tbody); wrap.append(table); box.append(wrap); return box;
  },
  cards(b) {
    const items = list(b.items, 9).filter((x) => itemTitle(x));
    if (!items.length) return null;
    const box = frame(b, "hvk-cardsb");
    const grid = el("div", "hvk-cgrid");
    items.forEach((it) => {
      const c = el("div", "hvk-ccard");
      const tag = typeof it === "object" ? str(it.tag, 40) : "";
      if (tag) c.append(el("span", "hvk-tag", tag));
      inline(c.appendChild(el("strong")), itemTitle(it));
      const t = itemText(it); if (t) inline(c.appendChild(el("p")), t);
      grid.append(c);
    });
    box.append(grid); return box;
  },
  chart(b) {
    const labels = list(b.labels, 16).map((l) => str(l, 24));
    let series = list(b.series, 2).map((s) => ({ name: str(s?.name, 40), values: list(s?.values, 16).map(Number) }));
    if (!series.length && Array.isArray(b.values)) series = [{ name: "", values: list(b.values, 16).map(Number) }];
    series = series.filter((s) => s.values.length && s.values.every(Number.isFinite));
    const n = Math.min(labels.length || 16, ...series.map((s) => s.values.length));
    if (!series.length || n < 1) return null;
    const unit = str(b.unit, 8), line = b.kind === "line" && n > 1;
    const all = series.flatMap((s) => s.values.slice(0, n));
    const max = Math.max(0, ...all), min = Math.min(0, ...all);
    const step = niceStep((max - min) / 4 || 1);
    const top = Math.ceil(max / step) * step || step, bottom = Math.floor(min / step) * step;
    const W = 340, H = 210, L = 44, R = 10, T = 14, B = 30, pw = W - L - R, ph = H - T - B;
    const y = (v) => T + ph - ((v - bottom) / (top - bottom)) * ph;
    const box = frame(b, "hvk-chart");
    const g = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", class: "hvk-svg" });
    const summary = series.map((s) => `${s.name ? s.name + ": " : ""}${labels.slice(0, n).map((l, i) => `${l || i + 1} ${fmt(s.values[i], unit)}`).join(", ")}`).join("; ");
    g.setAttribute("aria-label", `${str(b.title, 120) || "Diagramm"}. ${summary}`);
    for (let v = bottom; v <= top + step / 2; v += step) {
      g.append(svg("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: v === 0 ? "hvk-axis" : "hvk-grid" }));
      g.append(svg("text", { x: L - 6, y: y(v) + 3.5, "text-anchor": "end", class: "hvk-tick" }, fmt(v)));
    }
    const slot = pw / n;
    labels.slice(0, n).forEach((l, i) => g.append(svg("text", { x: L + slot * i + slot / 2, y: H - 10, "text-anchor": "middle", class: "hvk-tick" }, l.length > 7 ? l.slice(0, 6) + "." : l)));
    series.forEach((s, si) => {
      if (line) {
        const pts = s.values.slice(0, n).map((v, i) => [L + slot * i + slot / 2, y(v)]);
        g.append(svg("polyline", { points: pts.map((p) => p.join(",")).join(" "), class: `hvk-line hvk-s${si}` }));
        pts.forEach(([px, py], i) => {
          g.append(svg("circle", { cx: px, cy: py, r: 3.5, class: `hvk-dot hvk-s${si}` }));
          if (n <= 8 && series.length === 1) g.append(svg("text", { x: px, y: py - 8, "text-anchor": "middle", class: "hvk-val" }, fmt(s.values[i])));
        });
      } else {
        const bw = Math.max(4, (slot * 0.62) / series.length);
        s.values.slice(0, n).forEach((v, i) => {
          const x = L + slot * i + (slot - bw * series.length) / 2 + bw * si;
          const y0 = y(Math.max(v, 0)), h = Math.max(1, Math.abs(y(v) - y(0)));
          g.append(svg("rect", { x, y: y0, width: bw, height: h, rx: Math.min(4, bw / 3), class: `hvk-bar hvk-s${si}` }));
          if (n <= 8) g.append(svg("text", { x: x + bw / 2, y: y0 - 4, "text-anchor": "middle", class: "hvk-val" }, fmt(v)));
        });
      }
    });
    box.append(g);
    if (series.length > 1 || unit) {
      const leg = el("div", "hvk-legend");
      series.forEach((s, si) => { if (s.name) { const it = el("span"); it.append(el("i", `hvk-sw hvk-s${si}`), s.name); leg.append(it); } });
      if (unit) leg.append(el("span", "hvk-unit", `Angaben in ${unit}`));
      box.append(leg);
    }
    return box;
  },
  diagram(b) {
    const nodes = list(b.nodes, 14).map((nd, i) => ({ id: str(nd?.id, 40) || `n${i}`, label: str(nd?.label, 80) || str(nd?.id, 40) })).filter((nd) => nd.label);
    const ids = new Set(nodes.map((nd) => nd.id));
    const edges = list(b.edges, 24).map((e) => ({ from: str(e?.from, 40), to: str(e?.to, 40), label: str(e?.label, 30) })).filter((e) => ids.has(e.from) && ids.has(e.to) && e.from !== e.to);
    if (nodes.length < 2) return null;
    const right = b.direction === "right";
    // Ebenen: längster Weg von den Startknoten (Kreise werden aufgebrochen)
    const rank = new Map(nodes.map((nd) => [nd.id, 0]));
    for (let pass = 0; pass < nodes.length; pass++) {
      let changed = false;
      edges.forEach((e) => { if (rank.get(e.to) < rank.get(e.from) + 1 && rank.get(e.from) + 1 < nodes.length) { rank.set(e.to, rank.get(e.from) + 1); changed = true; } });
      if (!changed) break;
    }
    const levels = [];
    nodes.forEach((nd) => { const r = rank.get(nd.id); (levels[r] ||= []).push(nd); });
    const packed = levels.filter(Boolean);
    const NW = right ? 118 : 136, GAPX = right ? 46 : 18, GAPY = right ? 16 : 40, LH = 14;
    const wrap = (t) => { const words = t.split(/\s+/), out = []; let cur = ""; words.forEach((w) => { if ((cur + " " + w).trim().length > (right ? 16 : 19) && cur) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }); if (cur) out.push(cur); return out.slice(0, 3); };
    const pos = new Map();
    let W = 0, Hh = 0;
    packed.forEach((lv, li) => {
      lv.forEach((nd, i) => {
        const lines = wrap(nd.label), h = 16 + lines.length * LH;
        nd.lines = lines; nd.h = h;
        if (right) { nd.x = 10 + li * (NW + GAPX); nd.y = 10 + i * (52 + GAPY); }
        else { nd.x = 10 + i * (NW + GAPX); nd.y = 10 + li * (58 + GAPY); }
        pos.set(nd.id, nd);
      });
    });
    // Ebenen mittig ausrichten
    const span = (lv) => (right ? lv.length * (52 + GAPY) - GAPY : lv.length * (NW + GAPX) - GAPX);
    const widest = Math.max(...packed.map(span));
    packed.forEach((lv) => { const off = (widest - span(lv)) / 2; lv.forEach((nd) => { if (right) nd.y += off; else nd.x += off; }); });
    nodes.forEach((nd) => { W = Math.max(W, nd.x + NW + 10); Hh = Math.max(Hh, nd.y + nd.h + 10); });
    const box = frame(b, "hvk-diagram");
    const g = svg("svg", { viewBox: `0 0 ${W} ${Hh}`, role: "img", class: "hvk-svg hvk-dsvg" });
    g.setAttribute("aria-label", `${str(b.title, 120) || "Ablauf"}: ${edges.length ? edges.map((e) => `${pos.get(e.from).label} zu ${pos.get(e.to).label}`).join(", ") : nodes.map((nd) => nd.label).join(", ")}`);
    const mid = nextId("arrow");
    const defs = svg("defs"), marker = svg("marker", { id: mid, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
    marker.append(svg("path", { d: "M0 0L10 5L0 10z", class: "hvk-arrowhead" })); defs.append(marker); g.append(defs);
    const labels = [];
    edges.forEach((e) => {
      const a = pos.get(e.from), c = pos.get(e.to);
      const skip = rank.get(e.to) - rank.get(e.from) > 1;
      let d, lx, ly;
      if (right) {
        const x1 = a.x + NW, y1 = a.y + a.h / 2, x2 = c.x - 2, y2 = c.y + c.h / 2, mx = (x1 + x2) / 2;
        d = x2 > x1 ? `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}` : `M${a.x + NW / 2} ${a.y + a.h}C${a.x + NW / 2} ${Math.max(a.y, c.y) + 70} ${c.x + NW / 2} ${Math.max(a.y, c.y) + 70} ${c.x + NW / 2} ${c.y + c.h + 2}`;
        lx = mx; ly = (y1 + y2) / 2 - 4;
      } else {
        const x1 = a.x + NW / 2, y1 = a.y + a.h, x2 = c.x + NW / 2, y2 = c.y - 2, my = (y1 + y2) / 2;
        if (y2 > y1 && !skip) { d = `M${x1} ${y1}C${x1} ${my} ${x2} ${my} ${x2} ${y2}`; lx = (x1 + x2) / 2 + 4; ly = my + 4; }
        else {
          // Rückweg oder Sprung über Ebenen: seitlich vorbei, damit die Linie keine Knoten kreuzt
          const sx = Math.max(a.x, c.x) + NW + 44;
          d = `M${a.x + NW} ${a.y + a.h / 2}C${sx} ${a.y + a.h / 2} ${sx} ${c.y + c.h / 2} ${c.x + NW + 2} ${c.y + c.h / 2}`;
          lx = sx - 8; ly = (a.y + a.h / 2 + c.y + c.h / 2) / 2 + 4; W = Math.max(W, sx + 30);
        }
      }
      const p = svg("path", { d, class: "hvk-edge" }); p.setAttribute("marker-end", `url(#${mid})`); g.append(p);
      if (e.label) labels.push([lx, ly, e.label]);
    });
    // Beschriftungen nach allen Linien, damit keine Linie durch den Text läuft
    labels.forEach(([lx, ly, t]) => {
      const w = t.length * 6 + 10;
      g.append(svg("rect", { x: lx - w / 2, y: ly - 11, width: w, height: 15, rx: 7, class: "hvk-elbg" }));
      g.append(svg("text", { x: lx, y: ly, "text-anchor": "middle", class: "hvk-elabel" }, t));
    });
    nodes.forEach((nd, i) => {
      const start = i === 0 || !edges.some((e) => e.to === nd.id);
      g.append(svg("rect", { x: nd.x, y: nd.y, width: NW, height: nd.h, rx: 12, class: start ? "hvk-node hvk-node-start" : "hvk-node" }));
      nd.lines.forEach((ln, li) => g.append(svg("text", { x: nd.x + NW / 2, y: nd.y + 8 + LH * (li + 1) - 3, "text-anchor": "middle", class: start ? "hvk-ntext hvk-ntext-start" : "hvk-ntext" }, ln)));
    });
    g.setAttribute("viewBox", `0 0 ${W} ${Hh}`);
    const scroller = el("div", "hvk-dwrap"); scroller.append(g); box.append(scroller);
    return box;
  },
  form(b, ctx) {
    const fields = list(b.fields, 8).map((f, i) => ({
      name: str(f?.name, 40) || `feld${i + 1}`, label: str(f?.label, 120) || str(f?.name, 40), type: ["text", "textarea", "number", "date", "select", "checkbox", "email"].includes(f?.type) ? f.type : "text",
      options: list(f?.options, 12).map((o) => str(o, 80)).filter(Boolean), placeholder: str(f?.placeholder, 120), required: f?.required === true
    })).filter((f) => f.label && (f.type !== "select" || f.options.length));
    if (!fields.length) return null;
    const title = str(b.title, 120) || "Formular";
    const box = frame(b, "hvk-formb");
    if (str(b.intro, 400)) inline(box.appendChild(el("p", "hvk-intro")), str(b.intro, 400));
    const form = el("form", "hvk-form"); form.noValidate = false;
    const fs = el("fieldset");
    const legend = el("legend", "hvk-vh", title); fs.append(legend);
    fields.forEach((f) => {
      const id = nextId("f"), row = el("div", `hvk-field hvk-field-${f.type}`);
      let input;
      if (f.type === "textarea") { input = el("textarea"); input.rows = 3; }
      else if (f.type === "select") { input = el("select"); const o0 = el("option", null, "Bitte wählen"); o0.value = ""; input.append(o0); f.options.forEach((o) => { const op = el("option", null, o); op.value = o; input.append(op); }); }
      else { input = el("input"); input.type = f.type; if (f.type === "number") input.step = "any"; }
      input.id = id; input.name = f.name; input.maxLength = 2000;
      if (f.placeholder && f.type !== "select" && f.type !== "checkbox") input.placeholder = f.placeholder;
      if (f.required && f.type !== "checkbox") input.required = true;
      const lab = el("label", null, f.label + (f.required ? " *" : "")); lab.htmlFor = id;
      if (f.type === "checkbox") row.append(input, lab); else row.append(lab, input);
      fs.append(row);
    });
    const send = el("button", "hvk-fsubmit", str(b.submit, 40) || "Absenden"); send.type = "submit";
    fs.append(send); form.append(fs); box.append(form);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const lines = fields.map((f) => {
        const inp = form.elements.namedItem(f.name);
        const v = f.type === "checkbox" ? (inp.checked ? "Ja" : "Nein") : String(inp.value || "").trim();
        return v ? `- ${f.label}: ${v}` : null;
      }).filter(Boolean);
      if (!lines.length) return;
      fs.disabled = true; send.textContent = "Gesendet";
      ctx?.onForm?.(`${title}\n${lines.join("\n")}`);
    });
    return box;
  },
  timeline(b) {
    const items = list(b.items, 12).filter((x) => itemTitle(x));
    if (!items.length) return null;
    const box = frame(b, "hvk-tl");
    const ol = el("ol");
    items.forEach((it) => {
      const li = el("li");
      const when = typeof it === "object" ? str(it.when, 40) || str(it.date, 40) : "";
      if (when) li.append(el("span", "hvk-when", when));
      inline(li.appendChild(el("strong")), itemTitle(it));
      const t = itemText(it); if (t) inline(li.appendChild(el("p")), t);
      ol.append(li);
    });
    box.append(ol); return box;
  }
};
// Aktion mit Bestätigung: Darstellung und Knöpfe liefert der Client (haviki-kit.js), hier nur die Weiterleitung
BLOCKS.action = (b, ctx) => {
  if (typeof ctx?.action !== "function") return document.createDocumentFragment();
  let node = null;
  try { node = ctx.action(b); } catch { node = null; }
  return node || document.createDocumentFragment();
};
const TREND = { up: "M4 15l6-6 4 4 6-6M14 7h6v6", down: "M4 9l6 6 4-4 6 6M14 17h6v-6" };
function trendIcon(t) {
  const g = svg("svg", { viewBox: "0 0 24 24", width: 13, height: 13, fill: "none", stroke: "currentColor", "stroke-width": 2.4, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" });
  g.append(svg("path", { d: TREND[t] })); return g;
}
// Kennzahlen als Karten: Wert, Veränderung mit Richtung, kurze Notiz
BLOCKS.kpi = (b) => {
  const items = list(b.items, 8).filter((x) => x && typeof x === "object" && str(x.label) && str(x.value, 40));
  if (!items.length) return null;
  const box = frame(b, "hvk-kpi");
  const grid = el("div", "hvk-kgrid");
  items.forEach((it) => {
    const c = el("div", "hvk-k");
    c.append(el("span", "hvk-kl", str(it.label, 60)), el("b", "hvk-kv", str(it.value, 40)));
    const ch = str(it.change, 30);
    if (ch) { const t = ["up", "down", "flat"].includes(it.trend) ? it.trend : /^[+]/.test(ch) ? "up" : /^[-−]/.test(ch) ? "down" : "flat"; const k = el("span", `hvk-kc hvk-k-${t}`); if (TREND[t]) k.append(trendIcon(t)); k.append(ch); c.append(k); }
    const n = str(it.note, 120); if (n) c.append(el("span", "hvk-kn", n));
    grid.append(c);
  });
  box.append(grid); return box;
};
// Layout-Skizze (Wireframe): Abschnitte von oben nach unten in einem Geräterahmen, nur graue Flächen und Beschriftungen
const FRAME_KINDS = { header: "Kopfzeile", hero: "Startbereich", text: "Text", image: "Bild", cards: "Karten", gallery: "Galerie", menu: "Speisekarte", form: "Formular", button: "Knopf", map: "Karte", footer: "Fußzeile" };
BLOCKS.frame = (b) => {
  const secs = list(b.sections, 10).filter((x) => x && typeof x === "object" && Object.prototype.hasOwnProperty.call(FRAME_KINDS, x.kind));
  if (!secs.length) return null;
  const box = frame(b, "hvk-frame");
  const dev = el("div", `hvk-fdev hvk-fdev-${b.device === "mobile" ? "mobile" : "desktop"}`);
  const bar = el("div", "hvk-fbar"); bar.append(el("i"), el("i"), el("i")); dev.append(bar);
  const lines = (n) => { const w = el("div", "hvk-flines"); for (let i = 0; i < n; i++) w.append(el("i")); return w; };
  secs.forEach((x) => {
    const sec = el("div", `hvk-fs hvk-fs-${x.kind}`);
    sec.append(el("span", "hvk-fk", FRAME_KINDS[x.kind]));
    const title = str(x.title, 80), text = str(x.text, 160), button = str(x.button, 30), items = list(x.items, 6).map((i) => str(i, 40)).filter(Boolean);
    if (x.kind === "header") { const h = el("div", "hvk-fhead"); h.append(el("b", null, title || "Logo")); const nv = el("div", "hvk-fnav"); (items.length ? items : ["Start", "Über uns", "Kontakt"]).forEach((i) => nv.append(el("span", null, i))); h.append(nv); sec.append(h); }
    else if (x.kind === "image" || x.kind === "map") { const ph = el("div", "hvk-fimg"); ph.append(el("span", null, title || FRAME_KINDS[x.kind])); sec.append(ph); }
    else if (x.kind === "cards" || x.kind === "gallery") { const g = el("div", `hvk-fgrid${x.kind === "gallery" ? " is-gallery" : ""}`); (items.length ? items : ["", "", ""]).slice(0, 6).forEach((i) => { const c = el("div", "hvk-fcard"); if (x.kind === "cards") c.append(el("i", "hvk-fthumb")); if (i) c.append(el("span", null, i)); g.append(c); }); if (title) sec.append(el("b", "hvk-ft", title)); sec.append(g); }
    else if (x.kind === "menu") { if (title) sec.append(el("b", "hvk-ft", title)); (items.length ? items : ["Gericht", "Gericht", "Gericht"]).forEach((i) => { const r = el("div", "hvk-fmenu"); r.append(el("span", null, i), el("i")); sec.append(r); }); }
    else if (x.kind === "form") { if (title) sec.append(el("b", "hvk-ft", title)); (items.length ? items : ["Name", "E-Mail", "Nachricht"]).forEach((i) => { const f = el("div", "hvk-ffield"); f.append(el("span", null, i)); sec.append(f); }); sec.append(el("span", "hvk-fbtn", button || "Senden")); }
    else if (x.kind === "footer") { sec.append(el("span", "hvk-ffoot", title || text || items.join(" · ") || "Impressum · Datenschutz")); }
    else { if (title) sec.append(el("b", x.kind === "hero" ? "hvk-fhero" : "hvk-ft", title)); if (text) sec.append(el("p", "hvk-fp", text)); else if (x.kind === "text" || x.kind === "hero") sec.append(lines(x.kind === "hero" ? 2 : 3)); if (button || x.kind === "button") sec.append(el("span", "hvk-fbtn", button || title || "Mehr erfahren")); }
    dev.append(sec);
  });
  box.append(dev); return box;
};
BLOCKS.wireframe = BLOCKS.frame;
BLOCKS.plan = BLOCKS.timeline;
BLOCKS.flow = BLOCKS.diagram;
BLOCKS.list = BLOCKS.checklist;

function niceStep(raw) {
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}

export function renderBlock(raw, ctx) {
  let b = null;
  try { b = JSON.parse(raw); } catch { b = null; }
  const fn = b && typeof b === "object" && !Array.isArray(b) && Object.prototype.hasOwnProperty.call(BLOCKS, b.type) ? BLOCKS[b.type] : null;
  let node = null;
  if (fn) { try { node = fn(b, ctx); } catch { node = null; } }
  if (node) return node;
  // Rückfall: lesbarer Text statt kaputter Form
  const text = b && typeof b === "object" ? blockText(b) : String(raw || "").trim();
  return text ? textBlocks(text, ctx) : document.createDocumentFragment();
}

/* ---------- Code mit Kopierknopf ---------- */
function codeBlock(code, lang) {
  const wrap = el("div", "hvk-code");
  const head = el("div", "hvk-codeh");
  head.append(el("span", null, str(lang, 20) || "Code"));
  const b = el("button", "hvk-codecp", "Kopieren"); b.type = "button"; b.setAttribute("aria-label", "Code kopieren");
  b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(code); b.textContent = "Kopiert"; setTimeout(() => { b.textContent = "Kopieren"; }, 1500); } catch { /* gesperrt */ } });
  head.append(b);
  const pre = el("pre", "hvk-pre"); pre.append(el("code", null, code));
  wrap.append(head, pre); return wrap;
}

/* ---------- Markdown-Teilmenge ---------- */
function textBlocks(text, ctx) {
  const frag = document.createDocumentFragment();
  const lines = String(text).replace(/\r/g, "").split("\n");
  let i = 0;
  const isUl = (l) => /^\s*[-*•]\s+/.test(l), isOl = (l) => /^\s*\d{1,3}[.)]\s+/.test(l);
  const isTable = (l) => /^\s*\|.*\|\s*$/.test(l);
  while (i < lines.length) {
    const line = lines[i];
    const fence = line.match(/^\s*```\s*([\w-]*)\s*$/);
    if (fence) {
      const body = []; i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) body.push(lines[i++]);
      i++;
      if (fence[1].toLowerCase() === "haviki" || fence[1].toLowerCase() === "json" && /"type"\s*:/.test(body.join(""))) frag.append(renderBlock(body.join("\n"), ctx));
      else frag.append(codeBlock(body.join("\n"), fence[1]));
      continue;
    }
    if (!line.trim()) { i++; continue; }
    const hd = line.match(/^\s*(#{1,4})\s+(.*)$/);
    if (hd) { inline(frag.appendChild(el("p", `hvk-h hvk-h${hd[1].length}`)), hd[2].replace(/\s*#+\s*$/, "")); i++; continue; }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { frag.append(el("hr", "hvk-hr")); i++; continue; }
    if (isTable(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const head = cells(line); i += 2;
      const rows = [];
      while (i < lines.length && isTable(lines[i])) rows.push(cells(lines[i++]));
      frag.append(BLOCKS.table({ columns: head, rows }) || el("p", null, line));
      continue;
    }
    if (isUl(line) || isOl(line)) {
      const ordered = isOl(line), listEl = el(ordered ? "ol" : "ul", "hvk-list");
      while (i < lines.length && (ordered ? isOl(lines[i]) : isUl(lines[i]))) {
        const li = el("li");
        inline(li, lines[i].replace(ordered ? /^\s*\d{1,3}[.)]\s+/ : /^\s*[-*•]\s+/, ""));
        i++;
        // Fortsetzungszeilen (eingerückt) gehören zum Punkt
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !isUl(lines[i]) && !isOl(lines[i])) { li.append(el("br")); inline(li, lines[i].trim()); i++; }
        listEl.append(li);
      }
      frag.append(listEl);
      continue;
    }
    const p = el("p", "hvk-p");
    let first = true;
    while (i < lines.length && lines[i].trim() && !/^\s*```/.test(lines[i]) && !/^\s*#{1,4}\s/.test(lines[i]) && !isUl(lines[i]) && !isOl(lines[i]) && !isTable(lines[i])) {
      if (!first) p.append(el("br"));
      inline(p, lines[i]); first = false; i++;
    }
    if (first) { inline(p, lines[i]); i++; }
    frag.append(p);
  }
  return frag;
}

export function renderMessage(text, ctx = {}) {
  let t = String(text ?? "").slice(0, 20000);
  if (ctx.streaming) {
    // Noch offener Codeblock: Formen erst zeigen, wenn sie vollständig sind
    const fences = [...t.matchAll(/^\s*```\s*([\w-]*)\s*$/gm)];
    if (fences.length % 2 === 1) {
      const last = fences[fences.length - 1];
      if (/^(haviki|json)$/i.test(last[1])) {
        const frag = textBlocks(t.slice(0, last.index), ctx);
        const ph = el("div", "hvk-b hvk-pending"); ph.append(el("span", null, "Haviki zeichnet ...")); frag.append(ph);
        return frag;
      }
      t += "\n```";
    }
  }
  return textBlocks(t, ctx);
}

/* ---------- Klartext ---------- */
function blockText(b) {
  const out = [];
  if (b.type === "action") return [str(b.title, 120), str(b.summary, 400)].filter(Boolean).join(": ");
  if (str(b.title)) out.push(str(b.title, 120));
  if (str(b.intro)) out.push(str(b.intro, 400));
  list(b.items, 16).forEach((it, i) => {
    const t = itemTitle(it), x = itemText(it), w = typeof it === "object" && it ? str(it.when, 40) : "";
    if (t) out.push(`${b.type === "steps" ? `${i + 1}.` : "-"} ${w ? w + ": " : ""}${t}${x ? ` – ${x}` : ""}`);
  });
  if (Array.isArray(b.columns)) { out.push(list(b.columns, 8).map((c) => str(c, 80)).join(" | ")); list(b.rows, 30).forEach((r) => Array.isArray(r) && out.push(r.map((c) => str(c, 200)).join(" | "))); }
  if (Array.isArray(b.series)) list(b.series, 2).forEach((s) => out.push(`${str(s?.name, 40) || "Werte"}: ${list(s?.values, 16).map((v, i) => `${str(list(b.labels, 16)[i], 24) || i + 1} ${v}`).join(", ")}`));
  if (Array.isArray(b.sections)) list(b.sections, 10).forEach((x) => x && typeof x === "object" && out.push(`- ${FRAME_KINDS[x.kind] || "Abschnitt"}${str(x.title) ? ": " + str(x.title, 80) : ""}`));
  if (b.type === "kpi") { out.length = str(b.title) ? 1 : 0; list(b.items, 8).forEach((it) => it && out.push(`- ${str(it.label, 60)}: ${str(it.value, 40)}${str(it.change) ? ` (${str(it.change, 30)})` : ""}`)); }
  if (Array.isArray(b.nodes)) out.push(list(b.nodes, 14).map((nd) => str(nd?.label, 80)).filter(Boolean).join(" → "));
  if (Array.isArray(b.fields)) list(b.fields, 8).forEach((f) => str(f?.label) && out.push(`- ${str(f.label, 120)}`));
  return out.join("\n");
}

export function messageText(text) {
  return String(text ?? "").replace(/```haviki\s*\n([\s\S]*?)```/g, (_, raw) => {
    try { return blockText(JSON.parse(raw)) + "\n"; } catch { return raw; }
  }).replace(/\*\*([^*]+)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").trim();
}
