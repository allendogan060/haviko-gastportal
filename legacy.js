"use strict";

// SVG-Icons statt Emojis und Zeichen (gleiche Strichstärke wie ORDER_ICONS)
function gpIcon(name, size = 18, filled = false) {
  const P = {
    pizza: '<path d="M3 7.5C8.5 4 15.5 4 21 7.5L12 22z"/><circle cx="10" cy="11" r="1.2"/><circle cx="14" cy="14.5" r="1.2"/>',
    coffee: '<path d="M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 9h1.5a2.5 2.5 0 0 1 0 5H17M8 2v3M12 2v3"/>',
    wine: '<path d="M8 2h8l-.5 6a3.5 3.5 0 0 1-7 0z"/><path d="M12 11.5V20M8 22h8"/>',
    bread: '<path d="M5 11a7 4 0 0 1 14 0v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M9 10v4M15 10v4M12 9v5"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
    cutlery: '<path d="M7 2v9M4 2v5a3 3 0 0 0 6 0V2M7 11v11M17 22V2c-2.5 1.5-4 4-4 8h4"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    alert: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${filled ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-0.15em">${P[name] || ""}</svg>`;
}

// ==========================================================================
// Config
// ==========================================================================
const SUPABASE_URL = "https://dlapwemckfhxklytbqkk.supabase.co";
const SUPABASE_KEY = "sb_publishable_VeeQLARNn-sULZ4snvp3HA_Hd78H5RN";
const SESSION_KEY = "haviko_gastportal_session";
const GASTPORTAL_URL = "https://gastportal.haviko.de/";
const LAST_SEEN_KEY = "haviko_gastportal_last_seen_notifications";
const CHAT_HISTORY_KEY = "haviko_gastportal_chat_history";
const RESEND_COOLDOWN_SECONDS = 30;

const PHONE_COUNTRIES = [
  ["Deutschland", "+49"], ["Österreich", "+43"], ["Schweiz", "+41"], ["Frankreich", "+33"],
  ["Italien", "+39"], ["Spanien", "+34"], ["Niederlande", "+31"], ["Belgien", "+32"],
  ["Polen", "+48"], ["Vereinigtes Königreich", "+44"], ["USA/Kanada", "+1"], ["Türkei", "+90"],
  ["Portugal", "+351"], ["Dänemark", "+45"], ["Schweden", "+46"], ["Norwegen", "+47"],
  ["Griechenland", "+30"], ["Kroatien", "+385"], ["Tschechien", "+420"], ["Ungarn", "+36"]
];

const money = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
const dateTime = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short" });
const statusLabels = {
  pending: "Angefragt",
  expected: "Bestätigt",
  seated: "Vor Ort",
  completed: "Abgeschlossen",
  cancelled: "Storniert",
  no_show: "Nicht erschienen",
  waitlisted: "Warteliste"
};

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>'\"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", "\"": "&quot;" }[char]));
}

function $(id) {
  return document.getElementById(id);
}

function timeOfDayGreeting() {
  const hour = new Date().getHours();
  if (hour < 11) return "Guten Morgen";
  if (hour < 18) return "Guten Tag";
  return "Guten Abend";
}

// ==========================================================================
// Session storage
// ==========================================================================
const Session = {
  save(accessToken, refreshToken) {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ accessToken, refreshToken }));
    } catch {}
  },
  read() {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
    } catch {
      return null;
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {}
  }
};

// ==========================================================================
// Api - single place all Supabase network calls go through. Every
// authenticated call gets the same 401-refresh-and-retry behaviour, so a
// guest never has to re-login just because their access token happened to
// expire while they were filling out a form.
// ==========================================================================
const Api = {
  async refreshSession(refreshToken) {
    if (!refreshToken) return null;
    const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken })
    });
    if (!response.ok) return null;
    const result = await response.json();
    if (!result.access_token) return null;
    return result;
  },

  // Public (anon-key) RPC call - no session required.
  async rpcPublic(name, body = {}) {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.message || payload.hint || "Die Anfrage konnte nicht abgeschlossen werden.");
    }
    if (response.status === 204) return null;
    return response.json().catch(() => null);
  },

  // Authenticated request (RPC or arbitrary REST path) with automatic
  // refresh-and-retry on an expired access token.
  async authed(path, body = {}) {
    let session = Session.read();
    if (!session?.accessToken) throw new Error("Bitte melde dich erneut an.");

    const perform = token => fetch(`${SUPABASE_URL}${path}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    let response = await perform(session.accessToken);
    if (response.status === 401 && session.refreshToken) {
      const refreshed = await this.refreshSession(session.refreshToken);
      if (!refreshed?.access_token) {
        Session.clear();
        throw new Error("Deine Anmeldung ist abgelaufen. Bitte melde dich erneut an.");
      }
      session = {
        accessToken: refreshed.access_token,
        refreshToken: refreshed.refresh_token || session.refreshToken
      };
      Session.save(session.accessToken, session.refreshToken);
      response = await perform(session.accessToken);
    }

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.message || payload.hint || "Die Aktion konnte gerade nicht abgeschlossen werden.");
    }
    if (response.status === 204) return null;
    return response.json().catch(() => null);
  },

  rpc(name, body = {}) {
    return this.authed(`/rest/v1/rpc/${name}`, body);
  },

  async invokeFunction(name, body = {}) {
    const session = Session.read();
    if (!session?.accessToken) throw new Error("Bitte melde dich erneut an.");
    const response = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    return response;
  },

  async sendEmailCode(email) {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/otp`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email, create_user: true, options: { emailRedirectTo: GASTPORTAL_URL } })
    });
    if (!response.ok) throw new Error("Der Code konnte gerade nicht gesendet werden.");
  },

  async verifyEmailCode(email, code) {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ type: "email", email, token: code })
    });
    const result = await response.json();
    if (!response.ok || !result.access_token) {
      throw new Error("Der Code ist ungültig oder abgelaufen. Bitte fordere einen neuen an.");
    }
    return result;
  },

  async overviewWithToken(accessToken) {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_my_guest_portal_overview`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: "{}"
    });
    if (!response.ok) return null;
    return response.json().catch(() => null);
  }
};

// ==========================================================================
// Application state
// ==========================================================================
const state = {
  overview: null,
  notifications: [],
  detailRestaurantID: null,
  activeTab: "start",
  map: { loaded: false, instance: null, filter: "all", markers: [], discovered: [] },
  reviews: { restaurant: null, list: [], summary: null, sort: "recent", filter: "all", typewriterTimer: null },
  pendingEmail: "",
  signup: { email: "", accessToken: "", refreshToken: "" },
  chat: { history: [], sending: false, controller: null },
  startSection: { cancelledExpanded: false, upcomingExpanded: false, pastExpanded: false }
};

function overviewRestaurants() {
  return Array.isArray(state.overview?.restaurants) ? state.overview.restaurants : [];
}

function overviewReservations() {
  return Array.isArray(state.overview?.reservations) ? state.overview.reservations : [];
}

function overviewReceipts() {
  return Array.isArray(state.overview?.receipts) ? state.overview.receipts : [];
}

function restaurantByID(restaurantID) {
  return overviewRestaurants().find(item => item.restaurantID === restaurantID) || null;
}

function fillPhoneCountrySelect(select) {
  if (!select || select.dataset.filled) return;
  select.dataset.filled = "1";
  select.innerHTML = PHONE_COUNTRIES.map(([name, code]) => `<option value="${code}">${escapeHTML(name)} (${code})</option>`).join("");
  select.value = "+49";
}

// ==========================================================================
// Resend-code cooldown helper, shared by login and signup code forms.
// ==========================================================================
function bindResendCooldown(buttonID, onResend) {
  const button = $(buttonID);
  if (!button) return;
  let remaining = 0;
  let timer = null;
  const render = () => {
    if (remaining > 0) {
      button.disabled = true;
      button.textContent = `Code erneut senden (${remaining}s)`;
    } else {
      button.disabled = false;
      button.textContent = "Code erneut senden";
      clearInterval(timer);
    }
  };
  button.addEventListener("click", async () => {
    if (button.disabled) return;
    try {
      await onResend();
      remaining = RESEND_COOLDOWN_SECONDS;
      render();
      timer = setInterval(() => {
        remaining -= 1;
        render();
        if (remaining <= 0) clearInterval(timer);
      }, 1000);
    } catch {}
  });
}

// ==========================================================================
// Deep-link views: digital receipt and table QR page. These are
// self-contained, unauthenticated views separate from the guest-account
// tabs below.
// ==========================================================================
function normalizedReceiptItems(receipt) {
  const items = Array.isArray(receipt.items) ? receipt.items : [];
  return items.map(item => {
    const quantity = Number(item.quantity ?? item.count ?? 1);
    const unitPrice = Number(item.unit_price ?? item.unitPrice ?? item.price ?? 0);
    const taxRate = Number(item.tax_rate ?? item.taxRate ?? 0);
    return {
      name: item.name ?? item.productName ?? "Position",
      quantity,
      unitPrice,
      taxRate,
      total: unitPrice * quantity
    };
  });
}

function receiptTaxBreakdown(items) {
  const byRate = new Map();
  for (const item of items) {
    byRate.set(item.taxRate, (byRate.get(item.taxRate) ?? 0) + item.total);
  }
  return [...byRate.entries()].sort((a, b) => a[0] - b[0]).map(([taxRate, subtotal]) => ({ taxRate, subtotal }));
}

function receiptFiscalDetailsHTML(receipt) {
  const fields = [
    ["Kassen-Ser.-Nr.", receipt.cashRegisterSerialNumber],
    ["TSE-Ser.-Nr.", receipt.tseSerialNumber],
    ["Transaktion Nr.", receipt.tseTransactionNumber],
    ["Signaturzähler", receipt.tseSignatureCounter],
    ["Signatur", receipt.tseSignature]
  ].filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== "");
  if (!fields.length && !receipt.qrCodeData) return "";
  return `
    <div class="section-divider"></div>
    <div class="receipt-meta">
      <strong>Fiskalisierung</strong>
      ${fields.map(([label, value]) => `<span>${escapeHTML(label)}: ${escapeHTML(String(value))}</span>`).join("")}
      ${receipt.qrCodeData ? `<canvas id="receipt-fiscal-qr" aria-label="Fiskalischer QR-Code"></canvas>` : ""}
    </div>`;
}

async function loadReceipt(token) {
  const el = $("receipt");
  $("landing").hidden = true;
  el.classList.add("visible");
  el.innerHTML = '<header><div><p class="eyebrow">Digitale Rechnung</p><h1>Wird geladen…</h1></div></header>';
  try {
    const receipt = await Api.rpcPublic("get_public_receipt", { p_token: token });
    if (!receipt || !receipt.invoiceNumber) throw new Error("Dieser persönliche Rechnungslink ist nicht mehr verfügbar.");
    const items = normalizedReceiptItems(receipt);
    const rows = items.map(item => {
      return `<li><span>${item.quantity}× ${escapeHTML(item.name)}</span><strong>${money.format(item.total)}</strong></li>`;
    }).join("") || '<li><span>Keine Positionen hinterlegt</span></li>';
    const tip = /^https:\/\//i.test(receipt.tipLinkURL || "")
      ? `<a href="${escapeHTML(receipt.tipLinkURL)}" target="_blank" rel="noopener">Trinkgeld geben</a>` : "";
    const restaurantContactLine = [receipt.restaurantAddress, receipt.restaurantPhone, receipt.restaurantEmail]
      .filter(value => value && String(value).trim() !== "")
      .map(escapeHTML)
      .join(" · ");
    el.innerHTML = `
      <header><div><p class="eyebrow">Digitale Rechnung</p><h1>${escapeHTML(receipt.restaurantName || "haviko.-Restaurant")}</h1>${restaurantContactLine ? `<p class="receipt-restaurant-contact">${restaurantContactLine}</p>` : ""}</div><a class="link" href="${GASTPORTAL_URL}">Schließen</a></header>
      <div class="receipt-meta"><span>Rechnung ${escapeHTML(receipt.invoiceNumber)}</span><span>${escapeHTML(receipt.sourceName || "Direktverkauf")} · ${receipt.createdAt ? dateTime.format(new Date(receipt.createdAt)) : ""}</span><span>${escapeHTML(receipt.paymentMethodName || "Zahlung")}</span></div>
      <ul class="receipt-items">${rows}</ul>
      <div class="receipt-total"><span>Gesamt</span><span>${money.format(Number(receipt.grossAmount || 0))}</span></div>
      ${receiptFiscalDetailsHTML(receipt)}
      <div class="receipt-actions"><button type="button" id="receipt-download">Kassenbeleg herunterladen</button>${tip}</div>`;
    if (receipt.qrCodeData && $("receipt-fiscal-qr") && window.QRCode?.toCanvas) {
      QRCode.toCanvas($("receipt-fiscal-qr"), receipt.qrCodeData, { width: 180, margin: 1, color: { dark: "#14211d", light: "#ffffff" } }, () => {});
    }
    $("receipt-download").addEventListener("click", () => downloadReceiptPDF(receipt, items));
  } catch (error) {
    el.innerHTML = `<header><div><p class="eyebrow">Digitale Rechnung</p><h1>Nicht verfügbar</h1></div><a class="link" href="${GASTPORTAL_URL}">Zurück</a></header><div class="receipt-meta">${escapeHTML(error.message || "Der Link konnte nicht geöffnet werden.")}</div>`;
  }
}

// Baut ein vollständiges PDF des Kassenbelegs client-seitig (jsPDF) - mit
// allen gesetzlich vorgeschriebenen Angaben, damit der Gast wirklich eine
// "echte" Rechnung herunterladen kann, nicht nur die Web-Ansicht.
async function downloadReceiptPDF(receipt, items) {
  const button = $("receipt-download");
  if (button) { button.disabled = true; button.textContent = "Wird erstellt…"; }
  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 18;
    let y = 20;

    if (receipt.logoData) {
      try {
        const logoFormat = receipt.logoData.startsWith("/9j/") ? "JPEG" : "PNG";
        doc.addImage(`data:image/${logoFormat.toLowerCase()};base64,${receipt.logoData}`, logoFormat, margin, y, 28, 28, undefined, "FAST");
      } catch (_) { /* Logo unlesbar - Rechnung trotzdem ohne Logo erstellen */ }
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(receipt.restaurantName || "haviko.-Restaurant", pageWidth - margin, y + 6, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    let headerLineY = y + 12;
    if (receipt.companyName) {
      doc.text(receipt.companyName, pageWidth - margin, headerLineY, { align: "right" });
      headerLineY += 5;
    }
    if (receipt.restaurantAddress) {
      doc.text(receipt.restaurantAddress, pageWidth - margin, headerLineY, { align: "right" });
      headerLineY += 5;
    }
    const restaurantReachability = [receipt.restaurantPhone, receipt.restaurantEmail].filter(Boolean).join("  ·  ");
    if (restaurantReachability) {
      doc.text(restaurantReachability, pageWidth - margin, headerLineY, { align: "right" });
      headerLineY += 5;
    }
    y = Math.max(y + 34, headerLineY + 8);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(`Rechnung ${receipt.invoiceNumber}`, margin, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(receipt.createdAt ? dateTime.format(new Date(receipt.createdAt)) : "", margin, y);
    doc.text(receipt.paymentMethodName || "Zahlung", pageWidth - margin, y, { align: "right" });
    y += 10;

    doc.setDrawColor(217, 228, 224);
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;

    doc.setFont("helvetica", "bold");
    doc.text("Position", margin, y);
    doc.text("MwSt.", pageWidth - margin - 45, y, { align: "right" });
    doc.text("Betrag", pageWidth - margin, y, { align: "right" });
    y += 6;
    doc.setFont("helvetica", "normal");
    for (const item of items) {
      doc.text(`${item.quantity}× ${item.name}`, margin, y, { maxWidth: pageWidth - margin * 2 - 55 });
      doc.text(`${item.taxRate}%`, pageWidth - margin - 45, y, { align: "right" });
      doc.text(money.format(item.total), pageWidth - margin, y, { align: "right" });
      y += 6;
    }
    y += 4;
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;

    for (const entry of receiptTaxBreakdown(items)) {
      doc.text(`MwSt. ${entry.taxRate}%`, margin, y);
      doc.text(money.format(entry.subtotal), pageWidth - margin, y, { align: "right" });
      y += 6;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("Gesamt", margin, y);
    doc.text(money.format(Number(receipt.grossAmount || 0)), pageWidth - margin, y, { align: "right" });
    y += 12;

    const tseFields = [
      ["Kassen-Ser.-Nr.", receipt.cashRegisterSerialNumber],
      ["TSE-Ser.-Nr.", receipt.tseSerialNumber],
      ["Transaktion Nr.", receipt.tseTransactionNumber],
      ["Signaturzähler", receipt.tseSignatureCounter],
      ["Signatur", receipt.tseSignature]
    ].filter(([, value]) => value !== null && value !== undefined && value !== "");
    if (tseFields.length > 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text("TSE", margin, y);
      y += 6;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      for (const [label, value] of tseFields) {
        doc.text(`${label}: ${String(value)}`, margin, y, { maxWidth: pageWidth - margin * 2 - 45 });
        y += 5;
      }
    }

    if (receipt.qrCodeData) {
      try {
        const qrDataURL = await QRCode.toDataURL(receipt.qrCodeData, { width: 300, margin: 1, type: "image/png" });
        doc.addImage(qrDataURL, "PNG", pageWidth - margin - 32, y - tseFields.length * 5 - 6, 32, 32);
      } catch (_) { /* QR-Erzeugung fehlgeschlagen - Rechnung trotzdem ohne QR-Code erstellen */ }
    }

    doc.save(`Rechnung-${receipt.invoiceNumber}.pdf`);
  } finally {
    if (button) { button.disabled = false; button.textContent = "Kassenbeleg herunterladen"; }
  }
}

function buildRestaurantInfoParts(restaurant) {
  const info = [];
  if (restaurant.address) info.push(`<div><strong>Adresse</strong>${escapeHTML(restaurant.address)}</div>`);
  if (restaurant.openingHoursText) info.push(`<div><strong>Öffnungszeiten</strong>${escapeHTML(restaurant.openingHoursText)}</div>`);
  if (restaurant.phone) info.push(`<div><strong>Telefon</strong><a href="tel:${encodeURIComponent(restaurant.phone)}">${escapeHTML(restaurant.phone)}</a></div>`);
  if (restaurant.email) info.push(`<div><strong>E-Mail</strong><a href="mailto:${encodeURIComponent(restaurant.email)}">${escapeHTML(restaurant.email)}</a></div>`);
  return info;
}

function renderMenuHTML(menu) {
  const byCategory = new Map();
  menu.forEach(item => {
    const list = byCategory.get(item.category) || [];
    list.push(item);
    byCategory.set(item.category, list);
  });
  const formatPrice = value => money.format(Number(value || 0));
  return [...byCategory.entries()].map(([category, items]) => `
    <div class="menu-category">
      <h3 class="menu-category-title">${escapeHTML(category || "Speisen")}</h3>
      <div class="menu-items">
        ${items.map(item => `
          <div class="menu-item">
            <span class="menu-item-name">${escapeHTML(item.name)}</span>
            <span class="menu-item-dots"></span>
            <span class="menu-item-price">${formatPrice(item.price)}</span>
          </div>`).join("")}
      </div>
    </div>`).join("");
}

async function loadTableView(publicIDValue, tableIDValue) {
  const el = $("table-view");
  $("landing").hidden = true;
  el.classList.add("visible");
  el.innerHTML = '<header><div><p class="eyebrow">Gastportal</p><h1>Wird geladen…</h1></div></header>';
  try {
    const snapshot = await Api.rpcPublic("get_public_booking_snapshot", { p_public_id: publicIDValue });
    const table = (snapshot?.tables || []).find(item => item.id === tableIDValue);
    const restaurant = snapshot?.restaurant || {};
    const settings = restaurant.settings || {};
    const showInfo = settings.tableQRShowsRestaurantInfo !== false;
    const showMenu = settings.tableQRShowsMenu !== false;
    const infoParts = showInfo ? buildRestaurantInfoParts(restaurant) : [];
    const menu = showMenu ? (snapshot?.menu || []) : [];
    el.innerHTML = `
      <header><div><p class="eyebrow">Gastportal</p><h1>${escapeHTML(restaurant.name || "Restaurant")}</h1></div></header>
      <div class="receipt-meta"><strong>${escapeHTML(table ? table.name : "Tisch")}</strong></div>
      ${infoParts.length ? `<div class="table-info-grid">${infoParts.join("")}</div>` : ""}
      ${showMenu ? (menu.length ? `<div class="receipt-meta"><strong>Speisekarte</strong></div><div class="menu-list">${renderMenuHTML(menu)}</div>` : `<div class="receipt-meta">Die Speisekarte ist online noch nicht verfügbar.</div>`) : ""}`;
  } catch (error) {
    el.innerHTML = `<header><div><p class="eyebrow">Gastportal</p><h1>Nicht verfügbar</h1></div></header><div class="receipt-meta">${escapeHTML(error.message || "Dieser Tisch-Link konnte nicht geöffnet werden.")}</div>`;
  }
}

// ==========================================================================
// Login (email + one-time code)
// ==========================================================================
function showEmailMessage(text, isSuccess) {
  const el = $("email-message");
  el.textContent = text;
  el.classList.add("visible");
  el.classList.toggle("success", Boolean(isSuccess));
}

$("email-form").addEventListener("submit", async event => {
  event.preventDefault();
  const email = $("email-input").value.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return showEmailMessage("Bitte gib eine gültige E-Mail-Adresse ein.");
  try {
    await Api.sendEmailCode(email);
    state.pendingEmail = email;
    $("email-form").hidden = true;
    $("code-form").hidden = false;
    $("code-input").focus();
  } catch (error) {
    showEmailMessage(error.message || "Der Code konnte nicht gesendet werden.", false);
  }
});

$("use-other-email").addEventListener("click", () => {
  $("code-form").hidden = true;
  $("email-form").hidden = false;
  $("code-input").value = "";
  const codeMessage = $("code-message");
  codeMessage.textContent = "";
  codeMessage.classList.remove("visible");
});

bindResendCooldown("code-resend-button", () => Api.sendEmailCode(state.pendingEmail));

$("code-form").addEventListener("submit", async event => {
  event.preventDefault();
  const codeMessage = $("code-message");
  codeMessage.classList.remove("visible");
  const code = $("code-input").value.trim();
  if (!code) return;
  const submitButton = event.target.querySelector("button[type=submit]");
  submitButton.disabled = true;
  submitButton.textContent = "Wird geprüft …";
  try {
    const result = await Api.verifyEmailCode(state.pendingEmail, code);
    await loadGuestOverview(result.access_token, result.refresh_token);
  } catch (error) {
    codeMessage.textContent = error.message || "Die Anmeldung ist fehlgeschlagen.";
    codeMessage.classList.add("visible");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Anmelden";
  }
});

function tokenFrom(value) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    const url = new URL(trimmed);
    return url.searchParams.get("receipt") || "";
  } catch (_) {
    return /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(trimmed) ? trimmed : "";
  }
}

$("token-form").addEventListener("submit", event => {
  event.preventDefault();
  const token = tokenFrom($("token-input").value);
  if (!token) {
    const el = $("message");
    el.textContent = "Bitte füge den vollständigen persönlichen Link oder einen gültigen Rechnungs-Code ein.";
    el.classList.add("visible");
    return;
  }
  history.replaceState({}, "", `?receipt=${encodeURIComponent(token)}`);
  loadReceipt(token);
});

function logout() {
  Session.clear();
  window.location.href = GASTPORTAL_URL;
}

// ==========================================================================
// Account creation (signup): email -> code -> optional profile, with a
// duplicate-account check right after the code is verified.
// ==========================================================================
function showSignupStep(step) {
  $("signup-email-form").hidden = step !== 1;
  $("signup-code-form").hidden = step !== 2;
  $("signup-profile-form").hidden = step !== 3;
  [1, 2, 3].forEach(n => {
    const dot = $(`signup-step-dot-${n}`);
    dot.classList.toggle("active", n === step);
    dot.classList.toggle("done", n < step);
  });
}

$("show-account-creation").addEventListener("click", () => {
  $("login-views").hidden = true;
  $("signup-views").hidden = false;
  showSignupStep(1);
  fillPhoneCountrySelect($("signup-phone-country"));
});

$("signup-back-to-login").addEventListener("click", () => {
  $("signup-views").hidden = true;
  $("login-views").hidden = false;
});

function showSignupMessage(id, text, isSuccess) {
  const el = $(id);
  el.textContent = text;
  el.classList.add("visible");
  el.classList.toggle("success", Boolean(isSuccess));
}

$("signup-email-form").addEventListener("submit", async event => {
  event.preventDefault();
  const email = $("signup-email-input").value.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return showSignupMessage("signup-email-message", "Bitte gib eine gültige E-Mail-Adresse ein.");
  const submitButton = event.target.querySelector("button[type=submit]");
  submitButton.disabled = true;
  try {
    await Api.sendEmailCode(email);
    state.signup.email = email;
    showSignupStep(2);
    $("signup-code-input").focus();
  } catch (error) {
    showSignupMessage("signup-email-message", error.message || "Der Code konnte nicht gesendet werden.", false);
  } finally {
    submitButton.disabled = false;
  }
});

bindResendCooldown("signup-code-resend-button", () => Api.sendEmailCode(state.signup.email));

$("signup-code-form").addEventListener("submit", async event => {
  event.preventDefault();
  const messageEl = $("signup-code-message");
  messageEl.classList.remove("visible");
  const code = $("signup-code-input").value.trim();
  if (!code) return;
  const submitButton = event.target.querySelector("button[type=submit]");
  submitButton.disabled = true;
  submitButton.textContent = "Wird geprüft …";
  try {
    const result = await Api.verifyEmailCode(state.signup.email, code);
    const existingOverview = await Api.overviewWithToken(result.access_token);
    const hasExistingAccount = Boolean(
      existingOverview?.profile?.displayName ||
      (existingOverview?.restaurants || []).length ||
      (existingOverview?.reservations || []).length ||
      (existingOverview?.receipts || []).length
    );
    if (hasExistingAccount) {
      showSignupMessage("signup-code-message", "Für diese E-Mail-Adresse existiert bereits ein Gastportal-Konto. Bitte melde dich stattdessen an.", false);
      showSignupStep(1);
      $("signup-code-input").value = "";
      return;
    }
    state.signup.accessToken = result.access_token;
    state.signup.refreshToken = result.refresh_token;
    showSignupStep(3);
    $("signup-name").focus();
  } catch (error) {
    messageEl.textContent = error.message || "Der Code ist ungültig oder abgelaufen.";
    messageEl.classList.add("visible");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Bestätigen";
  }
});

$("signup-profile-form").addEventListener("submit", async event => {
  event.preventDefault();
  const messageEl = $("signup-profile-message");
  messageEl.classList.remove("visible");
  const name = $("signup-name").value.trim();
  const phoneLocal = $("signup-phone").value.trim();
  if (!name) return showSignupMessage("signup-profile-message", "Bitte gib deinen Namen an.");
  if (!phoneLocal) return showSignupMessage("signup-profile-message", "Bitte gib deine Telefonnummer an.");
  const submitButton = event.target.querySelector("button[type=submit]");
  submitButton.disabled = true;
  try {
    Session.save(state.signup.accessToken, state.signup.refreshToken);
    await Api.rpc("update_my_guest_account", {
      p_display_name: name,
      p_phone: `${$("signup-phone-country").value} ${phoneLocal}`,
      p_street: $("signup-street").value,
      p_house_number: $("signup-house-number").value,
      p_postal_code: $("signup-postal-code").value,
      p_city: $("signup-city").value,
      p_dietary_notes: $("signup-dietary").value
    });
    await loadGuestOverview(state.signup.accessToken, state.signup.refreshToken);
  } catch (error) {
    showSignupMessage("signup-profile-message", error.message || "Dein Profil konnte nicht gespeichert werden.");
    submitButton.disabled = false;
  }
});

// ==========================================================================
// Guest overview loading
// ==========================================================================
async function guestPortalErrorMessage(response) {
  const payload = await response.json().catch(() => ({}));
  const detail = String(payload.message || payload.hint || payload.details || "");
  const functionMissing = response.status === 404 ||
    payload.code === "PGRST202" ||
    /get_my_guest_portal_overview|get_guest_portal_visibility/i.test(detail);
  if (functionMissing) {
    return "Das Gastportal wird gerade eingerichtet. Die aktuelle Gastportal-Migration muss noch in Supabase ausgeführt werden.";
  }
  if (response.status === 401 || response.status === 403) {
    return "Deine Anmeldung konnte nicht geprüft werden. Bitte fordere einen neuen Anmeldelink an.";
  }
  return "Dein Profil konnte gerade nicht geladen werden. Bitte versuche es in einem Moment erneut.";
}

function renderGuestPortalError(text) {
  $("guest-overview").innerHTML = `
    <header><div><p class="eyebrow">Gastportal</p><h1>Profil vorübergehend nicht verfügbar</h1></div></header>
    <div class="receipt-meta">${escapeHTML(text)}</div>
    <div class="receipt-actions"><button type="button" id="retry-overview">Erneut versuchen</button></div>`;
  $("retry-overview").addEventListener("click", () => {
    const session = Session.read();
    if (session?.accessToken) loadGuestOverview(session.accessToken, session.refreshToken);
  });
}

async function loadGuestOverview(accessToken, refreshToken) {
  const el = $("guest-overview");
  $("landing").hidden = true;
  el.classList.add("visible");
  el.innerHTML = '<header><div><p class="eyebrow">Gastportal</p><h1>Dein Profil wird geladen…</h1></div></header>';
  try {
    Session.save(accessToken, refreshToken);
    let response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_my_guest_portal_overview`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: "{}"
    });
    if (response.status === 401 && refreshToken) {
      const refreshed = await Api.refreshSession(refreshToken);
      if (!refreshed) throw new Error("Deine Anmeldung ist abgelaufen. Bitte melde dich erneut an.");
      accessToken = refreshed.access_token;
      refreshToken = refreshed.refresh_token || refreshToken;
      Session.save(accessToken, refreshToken);
      response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_my_guest_portal_overview`, {
        method: "POST",
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: "{}"
      });
    }
    if (!response.ok) throw new Error(await guestPortalErrorMessage(response));
    Session.save(accessToken, refreshToken);
    state.overview = await response.json();
    try {
      state.notifications = await Api.rpc("list_my_guest_notifications");
    } catch {
      state.notifications = [];
    }
    $("portal-tabs").hidden = false;
    $("portal-topbar").hidden = false;
    $("chat-fab").hidden = false;
    setActiveTab("start");
    const pendingOrder = sessionStorage.getItem("haviko_pending_order");
    if (pendingOrder) {
      sessionStorage.removeItem("haviko_pending_order");
      const [publicID, name] = JSON.parse(pendingOrder);
      const known = overviewRestaurants().find(item => item.publicID === publicID);
      openOrderPage(publicID, known?.name || name || "Restaurant", known?.restaurantID || "");
    }
    updateNotificationBadge();
    loadSystemStatus();
    checkGuestLegalConsent();
  } catch (error) {
    if (error.message && error.message.includes("abgelaufen")) Session.clear();
    renderGuestPortalError(error.message || "Der Gastzugang konnte nicht geöffnet werden.");
  }
}

// ==========================================================================
// Maintenance / incident / offline banners
// ==========================================================================
async function loadSystemStatus() {
  try {
    const status = await Api.rpc("get_system_status");
    const maintenanceEl = $("maintenance-banner");
    const incidentEl = $("incident-banner");
    if (status?.maintenance_mode) {
      maintenanceEl.textContent = status.maintenance_message || "haviko. führt gerade Wartungsarbeiten durch. Einige Funktionen können vorübergehend eingeschränkt sein.";
      maintenanceEl.hidden = false;
      incidentEl.hidden = true;
      return;
    }
    maintenanceEl.hidden = true;
    const component = (status?.components || []).find(item => item.slug === "guest_portal");
    const message = status?.globalIncidentMessage || (component && !component.isOperational ? component.note : "");
    if (message) {
      incidentEl.innerHTML = `<span>${escapeHTML(message)}</span><button class="banner-dismiss" type="button" aria-label="Ausblenden">×</button>`;
      incidentEl.hidden = false;
      incidentEl.querySelector(".banner-dismiss").addEventListener("click", () => { incidentEl.hidden = true; });
    } else {
      incidentEl.hidden = true;
    }
  } catch {}
}

function updateOfflineBanner() {
  $("offline-banner").hidden = navigator.onLine;
}
window.addEventListener("online", updateOfflineBanner);
window.addEventListener("offline", updateOfflineBanner);

// ==========================================================================
// Notifications: merge server notifications with locally-derived "smart"
// notifications (near-complete stamp card, cancelled/soon reservation,
// feedback request) - mirrors the app's combined notification feed.
// ==========================================================================
function lastSeenNotificationsAt() {
  return Number(localStorage.getItem(LAST_SEEN_KEY) || 0);
}

function markNotificationsSeenNow() {
  try { localStorage.setItem(LAST_SEEN_KEY, String(Date.now())); } catch {}
}

function computeSmartNotifications() {
  const items = [];
  const now = Date.now();
  overviewRestaurants().forEach(restaurant => {
    const loyalty = restaurant.loyalty;
    if (loyalty && Number(loyalty.visitsRequired) > 0 && Number(loyalty.stampsIntoCurrentCard) === Number(loyalty.visitsRequired) - 1) {
      items.push({
        id: `stamp_${restaurant.restaurantID}`,
        kind: "loyalty",
        title: "Fast geschafft!",
        message: `Noch 1 Besuch bis zu deiner Prämie bei ${restaurant.name || "diesem Restaurant"}.`,
        restaurantID: restaurant.restaurantID,
        createdAt: new Date(now).toISOString(),
        server: false
      });
    }
  });
  overviewReservations().forEach(reservation => {
    const restaurant = restaurantByID(reservation.restaurantID);
    const restaurantName = restaurant?.name || reservation.restaurantName || "Restaurant";
    const startsAt = reservation.startsAt ? new Date(reservation.startsAt).getTime() : 0;
    if (reservation.status === "cancelled" && startsAt) {
      items.push({
        id: `cancelled_${reservation.reservationID}`,
        kind: "cancelled",
        title: "Reservierung storniert",
        message: reservation.cancellationNote
          ? `Deine Reservierung bei ${restaurantName} wurde storniert: ${reservation.cancellationNote}`
          : `Deine Reservierung bei ${restaurantName} wurde storniert.`,
        restaurantID: reservation.restaurantID,
        createdAt: reservation.startsAt,
        server: false
      });
    }
    if (reservation.status !== "cancelled" && startsAt && startsAt > now && startsAt - now < 60 * 60 * 1000) {
      items.push({
        id: `soon_${reservation.reservationID}`,
        kind: "soon",
        title: "Reservierung bald",
        message: `Deine Reservierung bei ${restaurantName} beginnt in weniger als einer Stunde.`,
        restaurantID: reservation.restaurantID,
        createdAt: new Date(now).toISOString(),
        server: false
      });
    }
    const daysSince = startsAt ? (now - startsAt) / 86400000 : 999;
    if (reservation.status !== "cancelled" && startsAt && startsAt < now && daysSince <= 14) {
      items.push({
        id: `feedback_${reservation.reservationID}`,
        kind: "feedback",
        title: "Wie war dein Besuch?",
        message: `Bewerte deinen Besuch bei ${restaurantName}.`,
        restaurantID: reservation.restaurantID,
        createdAt: reservation.startsAt,
        server: false
      });
    }
  });
  (state.notifications || []).forEach(notification => {
    items.push({
      id: notification.id,
      kind: notification.kind || "generic",
      title: notification.title || "Neue Mitteilung",
      message: notification.message || "",
      restaurantID: notification.restaurant_id,
      createdAt: notification.created_at || new Date(now).toISOString(),
      server: true,
      readAt: notification.read_at
    });
  });
  return items.sort((left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0));
}

function updateNotificationBadge() {
  const seenAt = lastSeenNotificationsAt();
  const items = computeSmartNotifications();
  const count = items.filter(item => item.server ? !item.readAt : new Date(item.createdAt || 0).getTime() > seenAt).length;
  const badge = $("notif-badge");
  if (count > 0) {
    badge.textContent = String(Math.min(count, 99));
    badge.hidden = false;
  } else {
    badge.hidden = true;
  }
}

// ==========================================================================
// Tabs
// ==========================================================================
function hideAllSections() {
  ["guest-overview", "guest-map", "guest-profile", "guest-page"].forEach(id => $(id).classList.remove("visible"));
}

function setActiveTab(tab) {
  state.activeTab = tab;
  document.querySelectorAll(".portal-tabs .tab-btn").forEach(button => {
    button.classList.toggle("active", button.dataset.tab === tab);
  });
  hideAllSections();
  $("guest-overview").classList.toggle("visible", tab === "start");
  $("guest-map").classList.toggle("visible", tab === "map");
  $("guest-profile").classList.toggle("visible", tab === "profile");
  if (tab === "start") renderStartTab();
  if (tab === "map") renderMapTab();
  if (tab === "profile") renderProfileTab();
}

document.querySelectorAll(".portal-tabs .tab-btn").forEach(button => {
  button.addEventListener("click", () => setActiveTab(button.dataset.tab));
});

function showGuestPage(html) {
  hideAllSections();
  const el = $("guest-page");
  el.classList.add("visible");
  el.innerHTML = html;
  return el;
}

// Lightweight bottom-sheet/pop-up used for things that don't need a full
// page navigation (e.g. Mitteilungen) - backdrop tap or the built-in close
// button dismiss it, nothing else on screen is disturbed.
function openModal(html) {
  const backdrop = $("modal-backdrop");
  const panel = $("modal-panel");
  panel.innerHTML = html;
  backdrop.hidden = false;
  return panel;
}

function closeModal() {
  const backdrop = $("modal-backdrop");
  backdrop.hidden = true;
  $("modal-panel").innerHTML = "";
}

$("modal-backdrop").addEventListener("click", event => {
  if (event.target.id === "modal-backdrop") closeModal();
});

function backToTab(tab) {
  setActiveTab(tab);
}

// ==========================================================================
// Restaurant badges: type/rating/price/open-status, shared by the Start
// tab cards, the map and the restaurant detail header.
// ==========================================================================
function restaurantTypeLabel(info) {
  const text = String(info?.restaurantType || "").toLowerCase();
  if (/caf(e|é)/.test(text)) return "Café";
  if (/bar|pub/.test(text)) return "Bar";
  if (/b[aä]cker/.test(text)) return "Bäckerei";
  if (/imbiss|fast.?food|burger|d[oö]ner|kebab/.test(text)) return "Imbiss";
  if (/pizza/.test(text)) return "Pizzeria";
  return info?.restaurantType || "Restaurant";
}

// Mirrors havikoRestaurantTypePresentation(_:) in the native Gastportal
// app (GuestPortalView.swift) so the same restaurant shows the same kind
// of icon on web and in the app.
function restaurantTypeIcon(type) {
  const lowered = String(type || "").toLowerCase();
  if (lowered.includes("pizza")) return gpIcon("pizza", 20);
  if (lowered.includes("café") || lowered.includes("cafe")) return gpIcon("coffee", 20);
  if (lowered.includes("bar") || lowered.includes("pub") || lowered.includes("cocktail")) return gpIcon("wine", 20);
  if (lowered.includes("bäck") || lowered.includes("back") || lowered.includes("brot")) return gpIcon("bread", 20);
  if (
    lowered.includes("burger") || lowered.includes("imbiss") || lowered.includes("fast")
    || lowered.includes("kebab") || lowered.includes("doner") || lowered.includes("streetfood")
  ) return gpIcon("bag", 20);
  return gpIcon("cutlery", 20);
}

function priceClassLabel(restaurant) {
  let priceClass = Number(restaurant.info?.priceClass || 0);
  if (!priceClass && Array.isArray(restaurant.menu) && restaurant.menu.length) {
    const prices = restaurant.menu.map(item => Number(item.price || 0)).filter(value => value > 0);
    const avg = prices.length ? prices.reduce((sum, value) => sum + value, 0) / prices.length : 0;
    priceClass = avg < 10 ? 1 : avg < 18 ? 2 : avg < 32 ? 3 : 4;
  }
  return priceClass ? "€".repeat(Math.min(4, Math.max(1, priceClass))) : "";
}

function weekdayAvailability(dayAvailability, dateObj) {
  if (!Array.isArray(dayAvailability) || !dayAvailability.length) return null;
  const id = dateObj.getDay() + 1; // JS: 0=Sun..6=Sat -> app: 1=Sun..7=Sat
  return dayAvailability.find(item => Number(item.id) === id) || null;
}

function openStatusPill(info) {
  const day = weekdayAvailability(info?.dayAvailability, new Date());
  if (!day || !day.isOpen || !Array.isArray(day.windows) || !day.windows.length) return "";
  const now = new Date();
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const isOpen = day.windows.some(window => minutesNow >= Number(window.startMinutes) && minutesNow <= Number(window.endMinutes));
  return `<span class="status-pill ${isOpen ? "open" : "closed"}">${isOpen ? "Geöffnet" : "Geschlossen"}</span>`;
}

function restaurantBadgesHTML(restaurant) {
  const label = restaurantTypeLabel(restaurant.info);
  const price = priceClassLabel(restaurant);
  const ratingCount = Number(restaurant.ratingCount || 0);
  const rating = ratingCount > 0 ? `<span class="rating-badge">${gpIcon("star", 12, true)} ${Number(restaurant.ratingAverage || 0).toFixed(1)} (${ratingCount})</span>` : "";
  const openPill = openStatusPill(restaurant.info);
  const unavailablePill = restaurant.isActivated === false
    ? `<span class="status-pill closed" title="${restaurant.suspensionReason ? "Gesperrt" : "Momentan nicht verfügbar"}">${gpIcon("alert", 13)} ${restaurant.suspensionReason ? "Gesperrt" : "Nicht verfügbar"}</span>`
    : "";
  return `<div class="card-badges"><span class="type-badge">${escapeHTML(label)}</span>${price ? `<span class="price-badge">${price}</span>` : ""}${rating}${unavailablePill || openPill}</div>`;
}

function timeRangeForReservationDate(restaurant, dateObj) {
  const day = weekdayAvailability(restaurant?.info?.dayAvailability, dateObj);
  if (!day || !day.isOpen || !Array.isArray(day.windows) || !day.windows.length) return { start: 8 * 60, end: 23 * 60 + 30 };
  const starts = day.windows.map(window => Number(window.startMinutes));
  const ends = day.windows.map(window => Number(window.endMinutes));
  return { start: Math.min(...starts), end: Math.max(...ends) };
}

function minutesToTimeString(minutes) {
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mins = String(minutes % 60).padStart(2, "0");
  return `${hours}:${mins}`;
}

// ==========================================================================
// Reservation rows: shared between the Start tab lists and the restaurant
// detail view. Supports inline edit (date/time/guests/notes) and cancel.
// ==========================================================================
function reservationRowHTML(reservation, options = {}) {
  const restaurant = restaurantByID(reservation.restaurantID);
  const showRestaurantName = Boolean(options.showRestaurantName);
  const isUpcoming = reservation.startsAt ? new Date(reservation.startsAt).getTime() > Date.now() : false;
  const canEdit = isUpcoming && reservation.reservationID && reservation.status !== "cancelled";
  const canCancel = canEdit && reservation.allowsCancellation;
  const title = showRestaurantName ? (restaurant?.name || reservation.restaurantName || "Restaurant") : (reservation.confirmationCode || "Reservierung");
  return `
    <li>
      <div style="width:100%">
        <div class="restaurant-row" style="cursor:default; padding-bottom:4px;">
          <span><strong>${escapeHTML(title)}</strong><br><small>${escapeHTML(reservation.startsAt ? dateTime.format(new Date(reservation.startsAt)) : "")} · ${Number(reservation.guests || 0)} Gäste${reservation.area ? ` · ${escapeHTML(reservation.area)}` : ""}</small></span>
          <strong>${escapeHTML(statusLabels[reservation.status] || reservation.status || "")}</strong>
        </div>
        <div class="reservation-actions-row">
          ${canEdit ? `<button class="text-button link" type="button" data-edit-reservation="${escapeHTML(reservation.reservationID)}">Bearbeiten</button>` : ""}
          ${canCancel ? `<button class="text-button" type="button" data-cancel-reservation="${escapeHTML(reservation.reservationID)}" style="color:var(--orange);">Stornieren</button>` : ""}
        </div>
        ${reservation.status === "cancelled" && reservation.cancellationNote ? `<div class="field-hint">Grund: ${escapeHTML(reservation.cancellationNote)}</div>` : ""}
        <div class="reservation-edit-slot" data-edit-slot="${escapeHTML(reservation.reservationID || "")}"></div>
      </div>
    </li>`;
}

function reservationEditFormHTML(reservation) {
  const restaurant = restaurantByID(reservation.restaurantID);
  const startDate = reservation.startsAt ? new Date(reservation.startsAt) : new Date();
  const range = timeRangeForReservationDate(restaurant, startDate);
  const maxGuests = Math.min(15, Math.max(Number(reservation.guests || 1) + 3, 5));
  const dateValue = startDate.toISOString().slice(0, 10);
  const timeValue = startDate.toTimeString().slice(0, 5);
  return `
    <form class="reservation-edit-form" data-edit-form="${escapeHTML(reservation.reservationID)}">
      <div class="field-grid">
        <label class="field"><span>Datum</span><input type="date" name="date" value="${dateValue}" required></label>
        <label class="field"><span>Uhrzeit</span><input type="time" name="time" value="${timeValue}" min="${minutesToTimeString(range.start)}" max="${minutesToTimeString(range.end)}" step="900" required></label>
      </div>
      <label class="field"><span>Gäste</span>
        <div class="stepper" data-guest-stepper>
          <button type="button" data-step="-1">−</button>
          <span data-guest-value>${Number(reservation.guests || 1)}</span>
          <button type="button" data-step="1">+</button>
        </div>
      </label>
      <input type="hidden" name="guests" value="${Number(reservation.guests || 1)}">
      <label class="field"><span>Notiz</span><textarea name="notes" rows="2">${escapeHTML(reservation.notes || "")}</textarea></label>
      <p class="form-error" data-edit-message role="alert"></p>
      <div class="reservation-actions-row">
        <button class="primary" type="submit">Änderungen speichern</button>
        <button class="secondary" type="button" data-cancel-edit>Abbrechen</button>
      </div>
    </form>`;
}

function bindReservationRowActions(root, onChanged) {
  root.querySelectorAll("[data-edit-reservation]").forEach(button => {
    button.addEventListener("click", () => {
      const reservationID = button.getAttribute("data-edit-reservation");
      const reservation = overviewReservations().find(item => item.reservationID === reservationID);
      const slot = root.querySelector(`[data-edit-slot="${reservationID}"]`);
      if (!reservation || !slot) return;
      if (slot.innerHTML) { slot.innerHTML = ""; return; }
      slot.innerHTML = reservationEditFormHTML(reservation);
      bindReservationEditForm(slot.querySelector("form"), reservation, slot, onChanged);
    });
  });
  root.querySelectorAll("[data-cancel-reservation]").forEach(button => {
    button.addEventListener("click", () => {
      const reservationID = button.getAttribute("data-cancel-reservation");
      if (!reservationID) return;
      if (!confirm("Diese Reservierung wirklich stornieren? Das kann nicht rückgängig gemacht werden.")) return;
      button.disabled = true;
      cancelGuestReservation(reservationID, onChanged);
    });
  });
}

function bindReservationEditForm(form, reservation, slot, onChanged) {
  if (!form) return;
  const stepper = form.querySelector("[data-guest-stepper]");
  const valueEl = stepper.querySelector("[data-guest-value]");
  const hiddenGuests = form.querySelector('input[name="guests"]');
  const maxGuests = Math.min(15, Math.max(Number(reservation.guests || 1) + 3, 5));
  stepper.querySelectorAll("button[data-step]").forEach(stepButton => {
    stepButton.addEventListener("click", () => {
      const delta = Number(stepButton.getAttribute("data-step"));
      const next = Math.min(maxGuests, Math.max(1, Number(valueEl.textContent) + delta));
      valueEl.textContent = String(next);
      hiddenGuests.value = String(next);
    });
  });
  form.querySelector("[data-cancel-edit]").addEventListener("click", () => { slot.innerHTML = ""; });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const messageEl = form.querySelector("[data-edit-message]");
    messageEl.classList.remove("visible");
    const date = form.date.value;
    const time = form.time.value;
    if (!date || !time) return;
    const startsAt = new Date(`${date}T${time}:00`).toISOString();
    const submitButton = form.querySelector("button[type=submit]");
    submitButton.disabled = true;
    try {
      await Api.rpc("update_my_reservation", {
        p_reservation_id: reservation.reservationID,
        p_starts_at: startsAt,
        p_guests: Number(hiddenGuests.value),
        p_notes: form.notes.value
      });
      reservation.startsAt = startsAt;
      reservation.guests = Number(hiddenGuests.value);
      reservation.notes = form.notes.value;
      slot.innerHTML = "";
      if (onChanged) onChanged();
    } catch (error) {
      messageEl.textContent = error.message || "Die Änderungen konnten nicht gespeichert werden.";
      messageEl.classList.add("visible");
      submitButton.disabled = false;
    }
  });
}

async function cancelGuestReservation(reservationID, onChanged) {
  if (!reservationID) return;
  try {
    await Api.rpc("cancel_my_reservation", { p_reservation_id: reservationID });
    const reservation = overviewReservations().find(item => item.reservationID === reservationID);
    if (reservation) reservation.status = "cancelled";
    if (onChanged) onChanged();
  } catch (error) {
    alert(error.message || "Die Reservierung konnte nicht storniert werden.");
  }
}

// ==========================================================================
// Start tab: search, notifications, receipts, restaurants (with badges +
// favorites), nearby Haviko restaurants and grouped reservation lists.
// ==========================================================================
async function toggleFavoriteRestaurant(restaurantID) {
  if (!state.overview || !restaurantID) return;
  try {
    const isFavorite = await Api.rpc("toggle_my_guest_favorite_restaurant", { p_restaurant_id: restaurantID });
    const restaurant = overviewRestaurants().find(item => item.restaurantID === restaurantID);
    if (restaurant) restaurant.isFavorite = Boolean(isFavorite);
    const nearby = (state.overview.nearbyRestaurants || []).find(item => item.restaurantID === restaurantID);
    if (nearby) nearby.isFavorite = Boolean(isFavorite);
    if (state.detailRestaurantID === restaurantID) {
      renderRestaurantDetail(restaurantID);
    } else if (state.activeTab === "start") {
      renderStartTab();
    } else if (state.activeTab === "profile") {
      renderProfileTab();
    }
  } catch {}
}

function bindFavoriteButtons(root) {
  root.querySelectorAll("[data-favorite-toggle]").forEach(button => {
    button.addEventListener("click", async event => {
      event.stopPropagation();
      const restaurantID = button.getAttribute("data-favorite-toggle");
      button.disabled = true;
      try {
        await toggleFavoriteRestaurant(restaurantID);
      } finally {
        button.disabled = false;
      }
    });
  });
}

function reservationListSectionHTML(title, reservations, expanded, sectionKey, maxCollapsed) {
  if (!reservations.length) return "";
  const visible = expanded ? reservations : reservations.slice(0, maxCollapsed);
  const rows = visible.map(reservation => reservationRowHTML(reservation, { showRestaurantName: true })).join("");
  const toggle = reservations.length > maxCollapsed
    ? `<button class="text-button link" type="button" data-toggle-section="${sectionKey}" style="margin:10px 24px 0;">${expanded ? "Weniger anzeigen" : `Alle anzeigen (${reservations.length})`}</button>`
    : "";
  return `
    <div class="section-divider"></div>
    <h2 class="profile-section-title">${escapeHTML(title)}</h2>
    <ul class="receipt-items reservation-block">${rows}</ul>
    ${toggle}`;
}

function renderStartTab() {
  state.detailRestaurantID = null;
  const overview = state.overview || { email: "", restaurants: [] };
  const restaurants = overviewRestaurants();
  const receipts = overviewReceipts();
  const reservations = overviewReservations();
  const restaurantNames = new Map(restaurants.map(item => [item.restaurantID, item.name || "Restaurant"]));

  const now = Date.now();
  const today = new Date().toDateString();
  const cancelledToday = reservations.filter(item => item.status === "cancelled" && item.startsAt && new Date(item.startsAt).toDateString() === today);
  const upcoming = reservations.filter(item => item.status !== "cancelled" && item.startsAt && new Date(item.startsAt).getTime() > now)
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  const past = reservations.filter(item => item.status !== "cancelled" && item.startsAt && new Date(item.startsAt).getTime() <= now)
    .sort((a, b) => new Date(b.startsAt) - new Date(a.startsAt));

  const receiptRows = receipts.slice(0, 3).map(receipt => `
    <li>
      <a class="receipt-link" href="${GASTPORTAL_URL}?receipt=${encodeURIComponent(receipt.token || "")}">
        <span><strong>${escapeHTML(receipt.invoiceNumber || "Rechnung")}</strong><br><small>${escapeHTML(restaurantNames.get(receipt.restaurantID) || "haviko.-Restaurant")} · ${receipt.createdAt ? dateTime.format(new Date(receipt.createdAt)) : ""}</small></span>
        <strong>${money.format(Number(receipt.grossAmount || 0))}</strong>
      </a>
    </li>`).join("");
  const receiptCollection = receipts.length ? `
    <div class="section-divider"></div>
    <h2 class="profile-section-title">Belege</h2>
    <ul class="receipt-items">${receiptRows}</ul>
    ${receipts.length > 3 ? `<button class="text-button link" type="button" id="open-receipts-archive" style="margin:0 24px;">Alle anzeigen (${receipts.length})</button>` : ""}` : "";

  const smartNotifications = computeSmartNotifications();
  const notificationRows = smartNotifications.slice(0, 2).map(notification => `
    <li class="notification-row" data-notification-id="${escapeHTML(notification.id || "")}" data-notification-restaurant="${escapeHTML(notification.restaurantID || "")}" data-notification-server="${notification.server ? "1" : "0"}">
      ${notification.server ? (notification.readAt ? "" : '<span class="notification-dot" aria-label="Neu"></span>') : ""}
      <span><strong>${escapeHTML(notification.title || "Neue Mitteilung")}</strong><br><small>${escapeHTML(notification.message || "")}</small></span>
      <span class="chevron" aria-hidden="true">›</span>
    </li>`).join("");
  const notificationBlock = notificationRows ? `
    <div class="section-divider"></div>
    <h2 class="profile-section-title">Mitteilungen</h2>
    <ul class="receipt-items notification-list">${notificationRows}</ul>
    ${smartNotifications.length > 2 ? `<button class="text-button link" type="button" id="open-notifications-page" style="margin:0 24px;">Alle anzeigen (${smartNotifications.length})</button>` : ""}` : "";

  const loyaltyCount = restaurants.filter(restaurant => !!restaurant.loyalty).length;
  const loyaltySummary = loyaltyCount > 0
    ? `<div class="receipt-meta">Du hast bei ${loyaltyCount} haviko.-Restaurant${loyaltyCount === 1 ? "" : "s"} Stempelkarten.</div>`
    : "";

  const searchValue = String($("restaurant-search")?.value || "").trim().toLowerCase();
  const filteredRestaurants = searchValue
    ? restaurants.filter(item => (item.name || "").toLowerCase().includes(searchValue))
    : restaurants;
  const sortedRestaurants = [...filteredRestaurants].sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite));

  const rows = sortedRestaurants.map(restaurant => `
    <li class="restaurant-row" data-restaurant-id="${escapeHTML(restaurant.restaurantID || "")}">
      <span class="restaurant-type-icon" aria-hidden="true">${restaurantTypeIcon(restaurant.info?.restaurantType)}</span>
      <span style="flex:1; min-width:0;">
        <strong>${escapeHTML(restaurant.name || "Restaurant")}</strong>
        ${restaurantBadgesHTML(restaurant)}
        <small>${restaurant.loyalty ? `Stempelkarte: ${Number(restaurant.loyalty.stampsIntoCurrentCard || 0)}/${Number(restaurant.loyalty.visitsRequired || 0)}` : `${Number(restaurant.completedVisits || 0)} besuchte Reservierungen`}</small>
      </span>
      <button class="favorite-toggle ${restaurant.isFavorite ? "active" : ""}" type="button" data-favorite-toggle="${escapeHTML(restaurant.restaurantID || "")}" aria-label="${restaurant.isFavorite ? "Favorit entfernen" : "Als Favorit merken"}">${gpIcon("heart", 21, restaurant.isFavorite)}</button>
      <span class="chevron" aria-hidden="true">›</span>
    </li>`).join("") || '<li><span>Keine Restaurants gefunden.</span></li>';

  const profile = overview.profile || {};
  const displayName = profile.displayName || overview.name || "";
  const nearby = Array.isArray(overview.nearbyRestaurants) ? overview.nearbyRestaurants : [];
  const nearbyBlock = nearby.length ? `
    <div class="section-divider"></div>
    <div class="receipt-meta"><strong>Andere haviko.-Restaurants in deiner Nähe</strong></div>
    <ul class="receipt-items">
      ${nearby.map(item => `
        <li>
          <span><strong>${escapeHTML(item.name || "Restaurant")}</strong><br><small>${escapeHTML(item.address || "")}</small></span>
          <span style="display:flex;gap:12px;"><a class="link" href="#" data-order-public="${escapeHTML(item.publicID || "")}" data-order-name="${escapeHTML(item.name || "Restaurant")}">Bestellen</a><a class="link" href="https://reservierung.haviko.de/?r=${encodeURIComponent(item.publicID || "")}">Reservieren</a></span>
        </li>`).join("")}
    </ul>` : "";

  const el = $("guest-overview");
  el.innerHTML = `
    <header><div><p class="eyebrow">Gastportal</p><h1>${displayName ? `${timeOfDayGreeting()}, ${escapeHTML(displayName)}` : "Besuchte Restaurants"}</h1></div><a class="link" href="#" id="logout-link">Abmelden</a></header>
    <div class="receipt-meta" style="padding-top:18px">Angemeldet mit ${escapeHTML(overview.email || "deiner E-Mail-Adresse")}</div>
    ${notificationBlock}
    ${receiptCollection}
    ${notificationBlock || receiptCollection ? '<div class="section-divider"></div>' : ""}
    ${ordersSectionHTML()}
    ${loyaltySummary}
    <div class="search-field"><input id="restaurant-search" type="search" placeholder="Restaurant suchen…" value="${escapeHTML(searchValue)}"></div>
    <h2 class="profile-section-title">Restaurants</h2>
    <ul class="receipt-items restaurant-list">${rows}</ul>
    ${nearbyBlock}
    ${reservationListSectionHTML("Stornierte Reservierungen", cancelledToday, state.startSection.cancelledExpanded, "cancelled", 1)}
    ${reservationListSectionHTML("Anstehende Reservierungen", upcoming, state.startSection.upcomingExpanded, "upcoming", 4)}
    ${reservationListSectionHTML("Vergangene Reservierungen", past, state.startSection.pastExpanded, "past", 2)}`;

  $("logout-link").addEventListener("click", event => {
    event.preventDefault();
    logout();
  });

  const searchInput = $("restaurant-search");
  searchInput.addEventListener("input", () => renderStartTab());
  searchInput.focus();
  searchInput.setSelectionRange(searchValue.length, searchValue.length);

  el.querySelectorAll(".restaurant-row[data-restaurant-id]").forEach(row => {
    const id = row.getAttribute("data-restaurant-id");
    if (!id) return;
    row.addEventListener("click", () => renderRestaurantDetail(id));
  });

  bindFavoriteButtons(el);
  bindOrderLinks(el);
  el.querySelectorAll("[data-order-public]").forEach(link => link.addEventListener("click", event => {
    event.preventDefault();
    openOrderPage(link.dataset.orderPublic, link.dataset.orderName, "");
  }));
  bindReservationRowActions(el, () => renderStartTab());

  el.querySelectorAll("[data-toggle-section]").forEach(button => {
    button.addEventListener("click", () => {
      const key = button.getAttribute("data-toggle-section");
      if (key === "cancelled") state.startSection.cancelledExpanded = !state.startSection.cancelledExpanded;
      if (key === "upcoming") state.startSection.upcomingExpanded = !state.startSection.upcomingExpanded;
      if (key === "past") state.startSection.pastExpanded = !state.startSection.pastExpanded;
      renderStartTab();
    });
  });

  const receiptsArchiveButton = $("open-receipts-archive");
  if (receiptsArchiveButton) receiptsArchiveButton.addEventListener("click", () => renderReceiptsArchivePage());
  const notificationsPageButton = $("open-notifications-page");
  if (notificationsPageButton) notificationsPageButton.addEventListener("click", () => renderNotificationsModal());

  el.querySelectorAll(".notification-row[data-notification-id]").forEach(row => {
    row.addEventListener("click", async () => {
      const notificationID = row.getAttribute("data-notification-id");
      const restaurantID = row.getAttribute("data-notification-restaurant");
      const isServer = row.getAttribute("data-notification-server") === "1";
      if (isServer && notificationID) {
        try {
          await Api.rpc("mark_guest_notification_read", { p_notification_id: notificationID });
          const notification = state.notifications.find(item => item.id === notificationID);
          if (notification) notification.read_at = new Date().toISOString();
          updateNotificationBadge();
        } catch {}
      }
      const restaurant = restaurants.find(item => item.restaurantID === restaurantID);
      if (restaurant) openReviews(restaurant);
    });
  });
}

// ==========================================================================
// Profil tab: quick links, favorites shortlist, profile form (incl. phone
// country code + dietary notes), danger zone (account deletion), logout.
// ==========================================================================
function renderProfileTab() {
  const overview = state.overview || { email: "", restaurants: [] };
  const profile = overview.profile || {};
  const restaurants = overviewRestaurants();
  const favoriteRestaurants = restaurants.filter(item => item.isFavorite);
  const favoritesBlock = favoriteRestaurants.length ? `
    <div class="receipt-meta"><strong>Favoriten</strong></div>
    <ul class="receipt-items">
      ${favoriteRestaurants.map(restaurant => `
        <li class="restaurant-row" data-restaurant-id="${escapeHTML(restaurant.restaurantID || "")}">
          <span class="restaurant-type-icon" aria-hidden="true">${restaurantTypeIcon(restaurant.info?.restaurantType)}</span>
          <span style="flex:1; min-width:0;"><strong>${escapeHTML(restaurant.name || "Restaurant")}</strong></span>
          <span class="chevron" aria-hidden="true">›</span>
        </li>`).join("")}
    </ul>
    <div class="section-divider"></div>` : "";

  const existingPhone = String(profile.phone || "");
  const knownCode = PHONE_COUNTRIES.map(item => item[1]).sort((a, b) => b.length - a.length).find(code => existingPhone.startsWith(code));
  const phoneCode = knownCode || "+49";
  const phoneLocal = knownCode ? existingPhone.slice(knownCode.length).trim() : existingPhone;

  const el = $("guest-profile");
  el.innerHTML = `
    <header><div><p class="eyebrow">Gastportal</p><h1>Profil</h1></div></header>
    <div class="receipt-meta" style="padding-top:18px">Angemeldet mit ${escapeHTML(overview.email || "deiner E-Mail-Adresse")}</div>
    <div class="section-divider"></div>
    <div class="quick-links">
      <button class="quick-link" type="button" id="quick-receipts">Deine Rechnungen<span class="chevron">›</span></button>
      <button class="quick-link" type="button" id="quick-loyalty">Stempelkarten und Gutscheine<span class="chevron">›</span></button>
      <button class="quick-link" type="button" id="quick-wallet">Dein QR-Code &amp; Apple Wallet<span class="chevron">›</span></button>
      <button class="quick-link" type="button" id="quick-notifications">Mitteilungen<span class="chevron">›</span></button>
      <button class="quick-link" type="button" id="quick-legal">Rechtliches</button>
    </div>
    <div class="section-divider"></div>
    ${favoritesBlock}
    <div class="receipt-meta" style="padding-bottom:4px"><strong style="margin:0; font-size:17px;">Dein Profil</strong></div>
    <form id="profile-form" style="padding:4px 24px 24px; display:grid; gap:14px;">
      <label class="field">
        <span>Name</span>
        <input id="profile-name" type="text" value="${escapeHTML(profile.displayName || "")}">
      </label>
      <label class="field">
        <span>Telefon</span>
        <div class="phone-field">
          <select id="profile-phone-country" aria-label="Ländervorwahl"></select>
          <input id="profile-phone" type="tel" value="${escapeHTML(phoneLocal)}">
        </div>
      </label>
      <label class="field">
        <span>Straße</span>
        <input id="profile-street" type="text" value="${escapeHTML(profile.street || "")}">
      </label>
      <div class="field-grid">
        <label class="field">
          <span>Hausnummer</span>
          <input id="profile-house-number" type="text" value="${escapeHTML(profile.houseNumber || "")}">
        </label>
        <label class="field">
          <span>Postleitzahl</span>
          <input id="profile-postal-code" type="text" value="${escapeHTML(profile.postalCode || "")}">
        </label>
      </div>
      <label class="field">
        <span>Ort</span>
        <input id="profile-city" type="text" value="${escapeHTML(profile.city || "")}">
      </label>
      <label class="field">
        <span>Allergien &amp; Ernährung</span>
        <textarea id="profile-dietary" rows="2" placeholder="z. B. Nussallergie, vegetarisch …">${escapeHTML(profile.dietaryNotes || "")}</textarea>
      </label>
      <p class="field-hint">Gilt als Vorschlag für neue Reservierungen. Bei jedem Restaurant, bei dem du zum ersten Mal reservierst, entsteht ein eigenes, unabhängiges Profil.</p>
      <p class="form-error" id="profile-message" role="alert"></p>
      <button class="primary full" type="submit">Profil speichern</button>
    </form>
    <div class="section-divider"></div>
    <div style="padding:0 24px 24px;">
      <button class="secondary full" type="button" id="profile-logout-button">Abmelden</button>
    </div>
    <div class="danger-zone">
      <h3>Konto löschen</h3>
      <p>Dein Konto und deine Kontaktdaten werden entfernt. Deine Reservierungshistorie bleibt beim jeweiligen Restaurant erhalten, wird aber anonymisiert.</p>
      <button class="danger-button" type="button" id="open-account-deletion">Konto löschen</button>
    </div>`;

  fillPhoneCountrySelect($("profile-phone-country"));
  $("profile-phone-country").value = phoneCode;

  el.querySelectorAll(".restaurant-row[data-restaurant-id]").forEach(row => {
    const id = row.getAttribute("data-restaurant-id");
    if (!id) return;
    row.addEventListener("click", () => {
      setActiveTab("start");
      renderRestaurantDetail(id);
    });
  });

  $("profile-logout-button").addEventListener("click", () => logout());
  $("quick-receipts").addEventListener("click", () => renderReceiptsArchivePage());
  $("quick-loyalty").addEventListener("click", () => renderLoyaltyOverviewPage());
  $("quick-wallet").addEventListener("click", () => renderWalletPage());
  $("quick-notifications").addEventListener("click", () => renderNotificationsModal());
  $("quick-legal").addEventListener("click", () => renderLegalPage());
  $("open-account-deletion").addEventListener("click", () => renderAccountDeletionPage());

  $("profile-form").addEventListener("submit", async event => {
    event.preventDefault();
    const messageEl = $("profile-message");
    messageEl.classList.remove("visible", "success");
    const phoneCountry = $("profile-phone-country").value;
    const phoneValue = $("profile-phone").value.trim();
    const payload = {
      p_display_name: $("profile-name").value,
      p_phone: phoneValue ? `${phoneCountry} ${phoneValue}` : "",
      p_street: $("profile-street").value,
      p_house_number: $("profile-house-number").value,
      p_postal_code: $("profile-postal-code").value,
      p_city: $("profile-city").value,
      p_dietary_notes: $("profile-dietary").value
    };
    try {
      await Api.rpc("update_my_guest_account", payload);
      if (state.overview) {
        state.overview.profile = {
          displayName: payload.p_display_name,
          phone: payload.p_phone,
          street: payload.p_street,
          houseNumber: payload.p_house_number,
          postalCode: payload.p_postal_code,
          city: payload.p_city,
          dietaryNotes: payload.p_dietary_notes
        };
      }
      messageEl.textContent = "Profil gespeichert.";
      messageEl.classList.add("visible", "success");
    } catch (error) {
      messageEl.textContent = error.message || "Profil konnte nicht gespeichert werden.";
      messageEl.classList.add("visible");
    }
  });
}

// ==========================================================================
// Account deletion page: matches the app's 3-second confirmation delay
// (skippable when "cancel upcoming reservations" is checked).
// ==========================================================================
function renderAccountDeletionPage() {
  const el = showGuestPage(`
    <header><div><p class="eyebrow">Gastportal</p><h1>Konto löschen</h1></div><button class="link" type="button" id="deletion-back">Zurück</button></header>
    <div class="receipt-meta">
      <span>Dein Konto und deine Kontaktdaten werden vollständig entfernt.</span>
      <span>Deine Reservierungshistorie bleibt beim jeweiligen Restaurant erhalten, wird aber anonymisiert ("Anonym").</span>
      <span>Bereits bestehende Gästeregister-Einträge der Restaurants bleiben davon unabhängig unberührt.</span>
    </div>
    <div style="padding:0 24px 8px;">
      <label class="field" style="display:flex; flex-direction:row; align-items:center; gap:10px;">
        <input id="cancel-upcoming-toggle" type="checkbox" style="min-height:auto; flex:none; width:20px; height:20px;">
        <span>Zukünftige Reservierungen ebenfalls stornieren</span>
      </label>
    </div>
    <p class="form-error" id="deletion-message" role="alert" style="margin:0 24px 16px;"></p>
    <div style="padding:0 24px 24px;">
      <button class="danger-button" type="button" id="confirm-deletion" disabled>Konto endgültig löschen (3s)</button>
    </div>`);

  $("deletion-back").addEventListener("click", () => setActiveTab("profile"));

  const confirmButton = $("confirm-deletion");
  const toggle = $("cancel-upcoming-toggle");
  let secondsRemaining = 3;
  const updateButton = () => {
    if (toggle.checked || secondsRemaining <= 0) {
      confirmButton.disabled = false;
      confirmButton.textContent = "Konto endgültig löschen";
    } else {
      confirmButton.disabled = true;
      confirmButton.textContent = `Konto endgültig löschen (${secondsRemaining}s)`;
    }
  };
  const timer = setInterval(() => {
    secondsRemaining -= 1;
    updateButton();
    if (secondsRemaining <= 0) clearInterval(timer);
  }, 1000);
  toggle.addEventListener("change", updateButton);
  updateButton();

  confirmButton.addEventListener("click", async () => {
    if (!confirm("Konto wirklich unwiderruflich löschen?")) return;
    confirmButton.disabled = true;
    const messageEl = $("deletion-message");
    messageEl.classList.remove("visible");
    try {
      const response = await Api.invokeFunction("delete-guest-account", { cancelUpcoming: toggle.checked });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || "Das Konto konnte nicht gelöscht werden.");
      }
      Session.clear();
      window.location.href = GASTPORTAL_URL;
    } catch (error) {
      messageEl.textContent = error.message || "Das Konto konnte nicht gelöscht werden.";
      messageEl.classList.add("visible");
      confirmButton.disabled = false;
    }
  });
}

// ==========================================================================
// Legal documents page.
// ==========================================================================
async function renderLegalPage() {
  const el = showGuestPage('<header><div><p class="eyebrow">Gastportal</p><h1>Rechtliches</h1></div><button class="link" type="button" id="legal-back">Zurück</button></header><div class="receipt-meta">Wird geladen…</div>');
  $("legal-back").addEventListener("click", () => setActiveTab("profile"));
  try {
    const bundle = await Api.rpc("get_current_guest_legal_bundle");
    const documents = Array.isArray(bundle?.documents) ? bundle.documents : [];
    const body = documents.map(doc => `
      <div class="section-divider"></div>
      <div class="receipt-meta"><strong>${escapeHTML(doc.title || doc.documentType || "Dokument")}</strong></div>
      ${(doc.sections || []).map(section => `
        <div class="table-info-grid"><div><strong>${escapeHTML(section.title || "")}</strong>${escapeHTML(section.body || "")}</div></div>`).join("")}`).join("");
    el.innerHTML = `<header><div><p class="eyebrow">Gastportal</p><h1>Rechtliches</h1></div><button class="link" type="button" id="legal-back">Zurück</button></header>${body || '<div class="receipt-meta">Keine Dokumente verfügbar.</div>'}`;
    $("legal-back").addEventListener("click", () => setActiveTab("profile"));
  } catch (error) {
    el.innerHTML = `<header><div><p class="eyebrow">Gastportal</p><h1>Rechtliches</h1></div><button class="link" type="button" id="legal-back">Zurück</button></header><div class="receipt-meta">${escapeHTML(error.message || "Konnte nicht geladen werden.")}</div>`;
    $("legal-back").addEventListener("click", () => setActiveTab("profile"));
  }
}

// ==========================================================================
// Receipts archive: all receipts grouped by restaurant, newest first.
// ==========================================================================
function renderReceiptsArchivePage() {
  const restaurants = overviewRestaurants();
  const receipts = overviewReceipts();
  const byRestaurant = new Map();
  receipts.forEach(receipt => {
    const list = byRestaurant.get(receipt.restaurantID) || [];
    list.push(receipt);
    byRestaurant.set(receipt.restaurantID, list);
  });
  const groups = [...byRestaurant.entries()].map(([restaurantID, list]) => {
    const restaurant = restaurantByID(restaurantID);
    const sorted = list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    const rows = sorted.map(receipt => `
      <li>
        <a class="receipt-link" href="${GASTPORTAL_URL}?receipt=${encodeURIComponent(receipt.token || "")}">
          <span><strong>${escapeHTML(receipt.invoiceNumber || "Rechnung")}</strong><br><small>${receipt.createdAt ? dateTime.format(new Date(receipt.createdAt)) : ""}</small></span>
          <strong>${money.format(Number(receipt.grossAmount || 0))}</strong>
        </a>
      </li>`).join("");
    return `<div class="receipt-meta"><strong>${escapeHTML(restaurant?.name || "Restaurant")}</strong></div><ul class="receipt-items">${rows}</ul>`;
  }).join("<div class=\"section-divider\"></div>");

  const el = showGuestPage(`
    <header><div><p class="eyebrow">Gastportal</p><h1>Deine Rechnungen</h1></div><button class="link" type="button" id="receipts-back">Zurück</button></header>
    ${groups || '<div class="receipt-meta">Noch keine Rechnungen vorhanden.</div>'}`);
  $("receipts-back").addEventListener("click", () => setActiveTab("profile"));
}

// ==========================================================================
// Loyalty overview: a stamp card for every restaurant that has one.
// ==========================================================================
function loyaltyCardHTML(restaurant) {
  const loyalty = restaurant.loyalty;
  if (!loyalty) return "";
  const stamps = Array.from({ length: Number(loyalty.visitsRequired || 0) }, (_, index) => {
    const filled = index < Number(loyalty.stampsIntoCurrentCard || 0);
    return `<i class="${filled ? "filled" : ""}">${filled ? gpIcon("star", 13, true) : ""}</i>`;
  }).join("");
  const rewardReady = Number(loyalty.stampsIntoCurrentCard || 0) === 0 && Number(loyalty.rewardsEarned || 0) > 0;
  const voucherBlock = rewardReady && loyalty.voucherCode ? `
    <div class="voucher-code"><span>${escapeHTML(loyalty.voucherCode)}</span><button class="voucher-copy" type="button" data-copy-voucher="${escapeHTML(loyalty.voucherCode)}">Kopieren</button></div>` : "";
  return `
    <div class="loyalty-card">
      <div class="receipt-meta" style="padding:0 0 8px;"><strong>${escapeHTML(restaurant.name || "Restaurant")}</strong></div>
      <div class="loyalty-progress">${rewardReady ? "Prämie bereit" : `${Number(loyalty.stampsIntoCurrentCard || 0)} von ${Number(loyalty.visitsRequired || 0)} Besuchen`}</div>
      <div class="loyalty-stamps">${stamps}</div>
      <div class="loyalty-reward">${escapeHTML(rewardText(loyalty))}</div>
      ${Number(loyalty.rewardsEarned || 0) > 0 ? `<div class="loyalty-earned">${Number(loyalty.rewardsEarned)} Prämie${loyalty.rewardsEarned === 1 ? "" : "n"} eingelöst</div>` : ""}
      ${voucherBlock}
    </div>`;
}

function bindVoucherCopyButtons(root) {
  root.querySelectorAll("[data-copy-voucher]").forEach(button => {
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(button.getAttribute("data-copy-voucher") || "");
        const original = button.textContent;
        button.textContent = "Kopiert!";
        setTimeout(() => { button.textContent = original; }, 1500);
      } catch {}
    });
  });
}

function renderLoyaltyOverviewPage() {
  const restaurants = overviewRestaurants().filter(item => item.loyalty);
  const el = showGuestPage(`
    <header><div><p class="eyebrow">Gastportal</p><h1>Stempelkarten &amp; Gutscheine</h1></div><button class="link" type="button" id="loyalty-back">Zurück</button></header>
    ${restaurants.length ? restaurants.map(loyaltyCardHTML).join("") : '<div class="receipt-meta">Du hast noch keine Stempelkarten.</div>'}`);
  $("loyalty-back").addEventListener("click", () => setActiveTab("profile"));
  bindVoucherCopyButtons(el);
}

// ==========================================================================
// Wallet / QR page: client-side generated QR code for the guest's wallet
// code, plus an "Add to Apple Wallet" download (works in mobile Safari).
// ==========================================================================
async function renderWalletPage() {
  const el = showGuestPage('<header><div><p class="eyebrow">Gastportal</p><h1>Dein QR-Code</h1></div><button class="link" type="button" id="wallet-back">Zurück</button></header><div class="receipt-meta">Wird geladen…</div>');
  $("wallet-back").addEventListener("click", () => setActiveTab("profile"));
  try {
    const code = await Api.rpc("get_my_guest_wallet_code");
    const restaurants = overviewRestaurants().filter(item => item.loyalty);
    el.innerHTML = `
      <header><div><p class="eyebrow">Gastportal</p><h1>Dein QR-Code</h1></div><button class="link" type="button" id="wallet-back">Zurück</button></header>
      <div class="wallet-code-box">
        <canvas id="wallet-qr-canvas"></canvas>
        <div class="wallet-code-text">${escapeHTML(code || "")}</div>
        <p class="field-hint" style="max-width:360px;">Zeige diesen Code beim Bezahlen als Walk-in, damit der Besuch deinem Gastportal zugeordnet wird.</p>
        <div class="receipt-actions">
          <button type="button" id="wallet-add-button">Zur Apple Wallet hinzufügen</button>
        </div>
        <p class="form-error" id="wallet-message" role="alert"></p>
      </div>
      ${restaurants.length ? '<div class="section-divider"></div>' : ""}
      ${restaurants.map(loyaltyCardHTML).join("")}`;
    $("wallet-back").addEventListener("click", () => setActiveTab("profile"));
    bindVoucherCopyButtons(el);
    if (window.QRCode?.toCanvas && code) {
      QRCode.toCanvas($("wallet-qr-canvas"), code, { width: 220, margin: 1, color: { dark: "#14211d", light: "#ffffff" } }, () => {});
    }
    $("wallet-add-button").addEventListener("click", async () => {
      const messageEl = $("wallet-message");
      messageEl.classList.remove("visible");
      try {
        const response = await Api.invokeFunction("guest-wallet-pass", {});
        if (!response.ok) throw new Error("Die Wallet-Karte konnte nicht erstellt werden.");
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        window.location.href = url;
      } catch (error) {
        messageEl.textContent = error.message || "Die Wallet-Karte konnte nicht erstellt werden.";
        messageEl.classList.add("visible");
      }
    });
  } catch (error) {
    el.innerHTML = `<header><div><p class="eyebrow">Gastportal</p><h1>Dein QR-Code</h1></div><button class="link" type="button" id="wallet-back">Zurück</button></header><div class="receipt-meta">${escapeHTML(error.message || "Der Code konnte nicht geladen werden.")}</div><div class="receipt-actions"><button type="button" id="wallet-retry">Erneut versuchen</button></div>`;
    $("wallet-back").addEventListener("click", () => setActiveTab("profile"));
    $("wallet-retry").addEventListener("click", () => renderWalletPage());
  }
}

// ==========================================================================
// Notifications page: full combined feed, grouped by day.
// ==========================================================================
function dayGroupLabel(dateObj) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (dateObj.toDateString() === today.toDateString()) return "Heute";
  if (dateObj.toDateString() === yesterday.toDateString()) return "Gestern";
  return new Intl.DateTimeFormat("de-DE", { dateStyle: "long" }).format(dateObj);
}

async function renderNotificationsModal() {
  const panel = openModal('<header><div><p class="eyebrow">Gastportal</p><h1>Mitteilungen</h1></div><button class="link" type="button" id="notif-close">Schließen</button></header><div class="receipt-meta">Wird geladen…</div>');
  $("notif-close").addEventListener("click", closeModal);
  try {
    state.notifications = await Api.rpc("list_my_guest_notifications");
  } catch {}
  const items = computeSmartNotifications();
  const groups = new Map();
  items.forEach(item => {
    const label = dayGroupLabel(new Date(item.createdAt || Date.now()));
    const list = groups.get(label) || [];
    list.push(item);
    groups.set(label, list);
  });
  const body = [...groups.entries()].map(([label, list]) => `
    <h2 class="notif-day-title">${escapeHTML(label)}</h2>
    <ul class="receipt-items notification-list">
      ${list.map(item => `
        <li class="notification-row" data-notification-id="${escapeHTML(item.id || "")}" data-notification-restaurant="${escapeHTML(item.restaurantID || "")}" data-notification-server="${item.server ? "1" : "0"}">
          ${item.server && !item.readAt ? '<span class="notification-dot" aria-label="Neu"></span>' : ""}
          <span><strong>${escapeHTML(item.title || "Mitteilung")}</strong><br><small>${escapeHTML(item.message || "")}</small></span>
          <span class="chevron" aria-hidden="true">›</span>
        </li>`).join("")}
    </ul>`).join("");
  panel.innerHTML = `
    <header><div><p class="eyebrow">Gastportal</p><h1>Mitteilungen</h1></div><button class="link" type="button" id="notif-close">Schließen</button></header>
    ${body || '<div class="receipt-meta">Keine Mitteilungen.</div>'}`;
  $("notif-close").addEventListener("click", closeModal);
  markNotificationsSeenNow();
  updateNotificationBadge();
  panel.querySelectorAll(".notification-row[data-notification-id]").forEach(row => {
    row.addEventListener("click", async () => {
      const notificationID = row.getAttribute("data-notification-id");
      const restaurantID = row.getAttribute("data-notification-restaurant");
      const isServer = row.getAttribute("data-notification-server") === "1";
      if (isServer && notificationID) {
        try {
          await Api.rpc("mark_guest_notification_read", { p_notification_id: notificationID });
          const notification = state.notifications.find(item => item.id === notificationID);
          if (notification) notification.read_at = new Date().toISOString();
          updateNotificationBadge();
        } catch {}
      }
      const restaurant = restaurantByID(restaurantID);
      if (restaurant) { closeModal(); openReviews(restaurant); }
    });
  });
}

$("open-notifications").addEventListener("click", () => renderNotificationsModal());
$("open-wallet").addEventListener("click", () => renderWalletPage());

// ==========================================================================
// Karte tab: Leaflet map with own / other Haviko / undiscovered restaurants,
// filterable by "only Haviko", "open now" and restaurant type.
// ==========================================================================
function getGuestLocation() {
  return new Promise(resolve => {
    if (!("geolocation" in navigator)) {
      resolve(null);
      return;
    }
    const timer = setTimeout(() => resolve(null), 4000);
    navigator.geolocation.getCurrentPosition(
      position => {
        clearTimeout(timer);
        resolve({ lat: position.coords.latitude, lon: position.coords.longitude });
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
      { enableHighAccuracy: false, timeout: 4000, maximumAge: 300000 }
    );
  });
}

function averageRestaurantCoordinate() {
  const points = overviewRestaurants().filter(item => Number.isFinite(Number(item.latitude)) && Number.isFinite(Number(item.longitude)));
  if (!points.length) return null;
  const lat = points.reduce((sum, item) => sum + Number(item.latitude), 0) / points.length;
  const lon = points.reduce((sum, item) => sum + Number(item.longitude), 0) / points.length;
  return { lat, lon };
}

async function fetchDiscoveredPlaces(lat, lon) {
  try {
    const rows = await Api.rpcPublic("get_nearby_discovered_places", { p_lat: lat, p_lng: lon, p_radius_km: 10 });
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function placeCategoryKey(categoryLabel) {
  const text = String(categoryLabel || "").toLowerCase();
  if (/caf(e|é)/.test(text)) return "cafe";
  if (/bar|pub/.test(text)) return "bar";
  if (/b[aä]cker/.test(text)) return "bakery";
  if (/imbiss|fast.?food|burger|d[oö]ner|kebab/.test(text)) return "fast_food";
  return "restaurant";
}

function restaurantCategoryKey(restaurant) {
  return placeCategoryKey(restaurant.info?.restaurantType);
}

function matchesMapFilter(filter, isOwn, categoryKey, isOpen) {
  if (filter === "all") return true;
  if (filter === "mine") return isOwn;
  if (filter === "open") return isOpen;
  return categoryKey === filter;
}

function isRestaurantOpenNow(info) {
  const day = weekdayAvailability(info?.dayAvailability, new Date());
  if (!day || !day.isOpen || !Array.isArray(day.windows) || !day.windows.length) return false;
  const now = new Date();
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  return day.windows.some(window => minutesNow >= Number(window.startMinutes) && minutesNow <= Number(window.endMinutes));
}

function applyMapFilter() {
  const filter = state.map.filter;
  state.map.markers.forEach(entry => {
    const visible = matchesMapFilter(filter, entry.isOwn, entry.categoryKey, entry.isOpen);
    if (visible) {
      if (!state.map.instance.hasLayer(entry.marker)) entry.marker.addTo(state.map.instance);
    } else if (state.map.instance.hasLayer(entry.marker)) {
      state.map.instance.removeLayer(entry.marker);
    }
  });
}

document.querySelectorAll("#map-filters .map-filter-btn").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll("#map-filters .map-filter-btn").forEach(other => other.classList.remove("active"));
    button.classList.add("active");
    state.map.filter = button.getAttribute("data-map-filter") || "all";
    if (state.map.instance) applyMapFilter();
  });
});

async function renderMapTab() {
  if (state.map.loaded) return;
  const mapElement = $("leaflet-map");
  if (!mapElement) return;
  state.map.loaded = true;

  const deviceLocation = await getGuestLocation();
  const fallback = averageRestaurantCoordinate();
  const center = deviceLocation || fallback || { lat: 51.1657, lon: 10.4515 };
  const zoom = deviceLocation || fallback ? 13 : 6;

  const map = L.map(mapElement).setView([center.lat, center.lon], zoom);
  state.map.instance = map;
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap-Mitwirkende"
  }).addTo(map);

  overviewRestaurants().forEach(restaurant => {
    const lat = Number(restaurant.latitude);
    const lon = Number(restaurant.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    const marker = L.circleMarker([lat, lon], { radius: 8, color: "#087966", fillColor: "#087966", fillOpacity: 0.9, weight: 2 })
      .bindPopup(`<strong>${escapeHTML(restaurant.name || "Restaurant")}</strong>`);
    state.map.markers.push({ marker, isOwn: true, categoryKey: restaurantCategoryKey(restaurant), isOpen: isRestaurantOpenNow(restaurant.info) });
  });

  const nearbyRestaurants = Array.isArray(state.overview?.nearbyRestaurants) ? state.overview.nearbyRestaurants : [];
  nearbyRestaurants.forEach(restaurant => {
    const lat = Number(restaurant.latitude);
    const lon = Number(restaurant.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    const marker = L.circleMarker([lat, lon], { radius: 7, color: "#2f6fed", fillColor: "#2f6fed", fillOpacity: 0.9, weight: 2 })
      .bindPopup(`<strong>${escapeHTML(restaurant.name || "Restaurant")}</strong><br>${escapeHTML(restaurant.address || "")}<br><a class="link" href="https://reservierung.haviko.de/?r=${encodeURIComponent(restaurant.publicID || "")}">Reservieren</a> · <a class="link" href="?order=${encodeURIComponent(restaurant.publicID || "")}&name=${encodeURIComponent(restaurant.name || "")}">Bestellen</a>`);
    state.map.markers.push({ marker, isOwn: false, categoryKey: restaurantCategoryKey(restaurant), isOpen: isRestaurantOpenNow(restaurant.info) });
  });

  const discoveredPlaces = await fetchDiscoveredPlaces(center.lat, center.lon);
  discoveredPlaces
    .filter(place => !place.claimed_restaurant_id)
    .forEach(place => {
      const lat = Number(place.latitude);
      const lon = Number(place.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      const claimURL = new URL("https://login.haviko.de/");
      claimURL.searchParams.set("mode", "register");
      claimURL.searchParams.set("claimPlaceId", place.id || "");
      claimURL.searchParams.set("claimName", place.name || "");
      claimURL.searchParams.set("claimAddress", place.address || "");
      if (place.phone) claimURL.searchParams.set("claimPhone", place.phone);
      const marker = L.circleMarker([lat, lon], { radius: 6, color: "#9caaa5", fillColor: "#9caaa5", fillOpacity: 0.85, weight: 2 })
        .bindPopup(`<strong>${escapeHTML(place.name || "Restaurant")}</strong><br>${escapeHTML(place.address || place.category_label || "")}<br><a class="link" href="${claimURL.toString()}">Restaurant beanspruchen</a>`);
      state.map.markers.push({ marker, isOwn: false, categoryKey: placeCategoryKey(place.category_label), isOpen: false });
    });

  applyMapFilter();
  setTimeout(() => map.invalidateSize(), 150);
}

// ==========================================================================
// Restaurant detail view (opened from Start or Profil tab).
// ==========================================================================
function rewardText(loyalty) {
  if (!loyalty) return "";
  if (loyalty.rewardKind === "voucher") return `Gutschein im Wert von ${money.format(Number(loyalty.voucherValue || 0))}`;
  if (loyalty.rewardKind === "discount") return `${Number(loyalty.discountPercentage || 0)}% Rabatt`;
  return loyalty.freeProductName || "Prämie";
}

function renderRestaurantDetail(restaurantID) {
  const restaurant = overviewRestaurants().find(item => item.restaurantID === restaurantID);
  if (!restaurant) return renderStartTab();
  state.detailRestaurantID = restaurantID;

  if (restaurant.isActivated === false) {
    const isSuspended = Boolean(restaurant.suspensionReason);
    const phone = restaurant.info?.phone || "";
    const el = $("guest-overview");
    el.innerHTML = `
      <header><div><p class="eyebrow">Gastportal</p><h1>${escapeHTML(restaurant.name || "Restaurant")}</h1></div><a class="link" href="#" id="back-to-restaurants">Zurück</a></header>
      <div style="padding:36px 24px; text-align:center;">
        <div style="width:56px;height:56px;margin:0 auto 16px;display:grid;place-items:center;border-radius:50%;background:${isSuspended ? "#fdecee" : "#fff3e0"};color:${isSuspended ? "#c0374a" : "#b5680a"};">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        </div>
        <h2 style="margin:0 0 8px;font-size:20px;">${escapeHTML(restaurant.name || "Restaurant")} ist ${isSuspended ? "momentan gesperrt" : "momentan nicht verfügbar"}</h2>
        <p style="margin:0 0 20px;color:var(--muted);">${isSuspended ? "Ruf das Restaurant gerne direkt an, falls du Fragen zu einer Reservierung oder Bestellung hast." : "Bitte kontaktiere das Restaurant direkt für weitere Informationen."}</p>
        ${phone ? `<a class="primary" href="tel:${escapeHTML(phone.replace(/[^0-9+]/g, ""))}" style="display:inline-flex;text-decoration:none;">${escapeHTML(phone)}</a>` : ""}
      </div>`;
    $("back-to-restaurants")?.addEventListener("click", (event) => { event.preventDefault(); renderStartTab(); });
    return;
  }
  const reservations = overviewReservations().filter(item => item.restaurantID === restaurantID)
    .sort((a, b) => new Date(b.startsAt || 0) - new Date(a.startsAt || 0));
  const receipts = overviewReceipts().filter(item => item.restaurantID === restaurantID);
  const loyalty = restaurant.loyalty;

  const infoParts = restaurant.info ? buildRestaurantInfoParts(restaurant.info) : [];
  const infoBlock = infoParts.length ? `
    <div class="receipt-meta"><strong>Restaurant-Infos</strong></div>
    <div class="table-info-grid">${infoParts.join("")}</div>` : "";

  const menuBlock = Array.isArray(restaurant.menu) && restaurant.menu.length ? `
    <details class="menu-details">
      <summary>Speisekarte anzeigen</summary>
      <div class="menu-list">${renderMenuHTML(restaurant.menu)}</div>
    </details>` : "";

  const loyaltyBlock = loyalty ? `
    <div class="receipt-meta"><strong>Stempelkarte</strong></div>
    ${loyaltyCardHTML(restaurant)}` : "";

  const receiptRows = receipts.map(receipt => `
    <li>
      <span><strong>${escapeHTML(receipt.invoiceNumber || "Rechnung")}</strong><br><small>${receipt.createdAt ? dateTime.format(new Date(receipt.createdAt)) : ""}</small></span>
      <a class="link" href="${GASTPORTAL_URL}?receipt=${encodeURIComponent(receipt.token)}">${money.format(Number(receipt.grossAmount || 0))}</a>
    </li>`).join("");
  const receiptsBlock = receipts.length ? `
    <div class="receipt-meta"><strong>Digitale Rechnungen</strong></div>
    <ul class="receipt-items">${receiptRows}</ul>` : "";

  const reservationRows = reservations.map(reservation => reservationRowHTML(reservation, { showRestaurantName: false })).join("")
    || '<li><span>Noch keine Reservierungen bei diesem Restaurant.</span></li>';

  const lastReservation = reservations[0];
  const repeatURL = new URL("https://reservierung.haviko.de/");
  repeatURL.searchParams.set("r", restaurant.publicID || "");
  if (lastReservation) {
    repeatURL.searchParams.set("guests", String(lastReservation.guests || 2));
    if (lastReservation.area) repeatURL.searchParams.set("area", lastReservation.area);
  }
  const repeatButton = lastReservation
    ? `<a class="secondary" href="${repeatURL.toString()}">Wie letztes Mal reservieren</a>`
    : "";

  const profile = state.overview.profile || {};
  const fullName = (profile.displayName || state.overview.name || "").trim();
  const nameParts = fullName.split(" ");
  const newBookingURL = new URL("https://reservierung.haviko.de/");
  newBookingURL.searchParams.set("r", restaurant.publicID || "");
  // Profildaten nur im URL-Anker übergeben, nie im Query-String (A-14).
  let prefillBinary = "";
  new TextEncoder().encode(JSON.stringify({
    firstName: nameParts[0] || "",
    lastName: nameParts.slice(1).join(" "),
    email: state.overview.email || "",
    phone: profile.phone || "",
    street: profile.street || "",
    houseNumber: profile.houseNumber || "",
    postalCode: profile.postalCode || "",
    city: profile.city || "",
  })).forEach((byte) => { prefillBinary += String.fromCharCode(byte); });
  newBookingURL.hash = "guest=" + btoa(prefillBinary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

  const restaurantProfileBlock = restaurant.allowsProfileEditing ? `
    <div class="receipt-meta"><strong>Deine Daten bei ${escapeHTML(restaurant.name || "diesem Restaurant")}</strong></div>
    <form id="restaurant-profile-form" style="padding:0 24px 20px; display:grid; gap:12px;">
      <label class="field">
        <span>Name</span>
        <input id="restaurant-profile-name" type="text" value="${escapeHTML(restaurant.guestName || "")}">
      </label>
      <label class="field">
        <span>Telefon</span>
        <input id="restaurant-profile-phone" type="tel" value="${escapeHTML(restaurant.guestPhone || "")}">
      </label>
      <p class="field-hint">Das ändert nur, was bei diesem einen Restaurant zu dir hinterlegt ist (z. B. bei „Zuletzt besucht“) — dein Hauptprofil oben und andere Restaurants bleiben davon unberührt.</p>
      <p class="form-error" id="restaurant-profile-message" role="alert"></p>
      <button class="secondary" type="submit">Speichern</button>
    </form>` : `
    <p class="field-hint" style="padding:0 24px 20px;">Dieses Restaurant erlaubt aktuell keine Profiländerungen — deine dort hinterlegten Daten bleiben wie zuletzt gespeichert. Dein Hauptprofil oben kannst du trotzdem jederzeit ändern.</p>`;

  const el = $("guest-overview");
  el.innerHTML = `
    <header>
      <div><p class="eyebrow">Gastportal</p><h1>${escapeHTML(restaurant.name || "Restaurant")}</h1></div>
      <div style="display:flex; align-items:center; gap:10px;">
        <a class="link" href="#" id="back-to-restaurants">Zurück</a>
        <div style="position:relative;">
          <button type="button" id="restaurant-menu-toggle" class="icon-button" style="width:36px;height:36px;font-size:18px;" aria-label="Mehr Optionen">⋯</button>
          <div id="restaurant-menu" hidden style="position:absolute; right:0; top:42px; z-index:10; background:#fff; border:1px solid var(--line); border-radius:12px; box-shadow:0 12px 30px rgba(6,60,50,.16); min-width:180px; overflow:hidden;">
            <button type="button" id="restaurant-menu-report" style="display:block; width:100%; text-align:left; padding:12px 16px; border:0; background:none; color:#c0374a; font-weight:700;">Restaurant melden</button>
          </div>
        </div>
      </div>
    </header>
    <div class="receipt-meta" style="padding-top:0;">
      ${restaurantBadgesHTML(restaurant)}
      <span>${Number(restaurant.completedVisits || 0)} besuchte Reservierungen</span>
    </div>
    <div class="confirmation-actions" style="margin:16px 24px 22px; display:flex; gap:12px; flex-wrap:wrap; align-items:center;">
      <a class="primary" href="${newBookingURL.toString()}">Neu reservieren</a>
      ${restaurant.publicID ? `<button class="primary" type="button" id="open-order">Online bestellen</button>` : ""}
      ${repeatButton}
      <button class="secondary" id="open-reviews" type="button">Bewertungen</button>
      <button class="favorite-toggle ${restaurant.isFavorite ? "active" : ""}" type="button" data-favorite-toggle="${escapeHTML(restaurantID)}" aria-label="${restaurant.isFavorite ? "Favorit entfernen" : "Als Favorit merken"}">${gpIcon("heart", 21, restaurant.isFavorite)}</button>
    </div>
    <div class="section-divider"></div>
    ${infoBlock}
    ${menuBlock}
    ${infoBlock || menuBlock ? '<div class="section-divider"></div>' : ""}
    ${loyaltyBlock}
    ${loyaltyBlock ? '<div class="section-divider"></div>' : ""}
    ${receiptsBlock}
    ${receiptsBlock ? '<div class="section-divider"></div>' : ""}
    <div class="receipt-meta"><strong>Reservierungen &amp; Besuche</strong></div>
    <ul class="receipt-items reservation-block">${reservationRows}</ul>
    <div class="section-divider"></div>
    ${restaurantProfileBlock}`;

  $("back-to-restaurants").addEventListener("click", event => {
    event.preventDefault();
    renderStartTab();
  });
  $("open-reviews").addEventListener("click", () => openReviews(restaurant));
  $("open-order")?.addEventListener("click", () => openOrderPage(restaurant.publicID, restaurant.name || "Restaurant", restaurantID));

  const menuToggle = $("restaurant-menu-toggle");
  const menu = $("restaurant-menu");
  if (menuToggle && menu) {
    menuToggle.addEventListener("click", event => {
      event.stopPropagation();
      menu.hidden = !menu.hidden;
    });
    document.addEventListener("click", () => { menu.hidden = true; }, { once: true });
    $("restaurant-menu-report")?.addEventListener("click", () => {
      menu.hidden = true;
      openReportRestaurantDialog(restaurant);
    });
  }

  bindFavoriteButtons(el);
  bindVoucherCopyButtons(el);
  bindReservationRowActions(el, () => renderRestaurantDetail(restaurantID));

  const restaurantProfileForm = $("restaurant-profile-form");
  if (restaurantProfileForm) {
    restaurantProfileForm.addEventListener("submit", async event => {
      event.preventDefault();
      const messageEl = $("restaurant-profile-message");
      messageEl.classList.remove("visible", "success");
      try {
        await Api.rpc("update_my_guest_reservation_contact", {
          p_restaurant_id: restaurantID,
          p_name: $("restaurant-profile-name").value,
          p_phone: $("restaurant-profile-phone").value
        });
        restaurant.guestName = $("restaurant-profile-name").value;
        restaurant.guestPhone = $("restaurant-profile-phone").value;
        messageEl.textContent = "Gespeichert.";
        messageEl.classList.add("visible", "success");
      } catch (error) {
        messageEl.textContent = error.message || "Konnte nicht gespeichert werden.";
        messageEl.classList.add("visible");
      }
    });
  }
}

// ==========================================================================
// Reviews dialog
// ==========================================================================
const reviewDialog = $("review-dialog");
const reviewDialogTitle = $("review-dialog-title");
const reviewDialogContent = $("review-dialog-content");

function reviewStars(rating) {
  const value = Math.max(0, Math.min(5, Number(rating || 0)));
  return `${gpIcon("star", 14, true).repeat(value)}${gpIcon("star", 14).repeat(5 - value)}`;
}

function reviewSummaryText(summary) {
  const count = Number(summary?.count || 0);
  if (!summary?.minimumReached || count < 5) {
    return "Sobald mindestens fünf Bewertungen vorliegen, fasst haviko. wiederkehrendes Lob und häufige Kritikpunkte zusammen.";
  }
  const praise = [
    [Number(summary.positiveService || 0), "der aufmerksame Service"],
    [Number(summary.positiveFood || 0), "das Essen"],
    [Number(summary.positiveAtmosphere || 0), "die Atmosphäre"]
  ].sort((a, b) => b[0] - a[0])[0];
  const concern = [
    [Number(summary.waitingConcern || 0), "längere Wartezeiten"],
    [Number(summary.serviceConcern || 0), "der Service"],
    [Number(summary.foodConcern || 0), "einzelne Speisen"]
  ].sort((a, b) => b[0] - a[0])[0];
  const average = Number(summary.average || 0).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const previous = Number(summary.previousAverage || 0);
  const trend = previous > 0
    ? Number(summary.average || 0) > previous + 0.1
      ? " Die Bewertung entwickelt sich gegenüber dem vorherigen Zeitraum positiv."
      : Number(summary.average || 0) < previous - 0.1
        ? " Gegenüber dem vorherigen Zeitraum ist die Bewertung etwas zurückgegangen."
        : " Die Bewertung bleibt gegenüber dem vorherigen Zeitraum stabil."
    : "";
  const concernText = concern[0] > 0
    ? ` Als häufigster Kritikpunkt werden ${concern[1]} genannt.`
    : " Es zeigt sich aktuell kein wiederkehrender Kritikpunkt.";
  return `Aus ${count} Bewertungen ergibt sich ein Durchschnitt von ${average} Sternen. Besonders häufig gelobt wird ${praise[1]}.${concernText}${trend}`;
}

function animateReviewSummary(text, restaurantID) {
  const target = $("review-insight-text");
  if (!target) return;
  clearInterval(state.reviews.typewriterTimer);
  const animationKey = `haviko_review_summary_seen_${restaurantID}`;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || sessionStorage.getItem(animationKey)) {
    target.textContent = text;
    return;
  }
  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
  let index = 0;
  target.textContent = "";
  const appendSentence = () => {
    if (!target || index >= sentences.length) {
      clearInterval(state.reviews.typewriterTimer);
      sessionStorage.setItem(animationKey, "1");
      return;
    }
    target.textContent += `${index ? " " : ""}${sentences[index].trim()}`;
    index += 1;
  };
  appendSentence();
  state.reviews.typewriterTimer = setInterval(appendSentence, 520);
}

function sortedFilteredReviews() {
  const filtered = state.reviews.list.filter(review => {
    const rating = Number(review.rating || 0);
    if (state.reviews.filter === "positive") return rating >= 4;
    if (state.reviews.filter === "critical") return rating <= 3;
    return true;
  });
  return filtered.sort((left, right) => {
    if (state.reviews.sort === "helpful") return Number(right.helpful_count || 0) - Number(left.helpful_count || 0);
    if (state.reviews.sort === "best") return Number(right.rating || 0) - Number(left.rating || 0);
    if (state.reviews.sort === "critical") return Number(left.rating || 0) - Number(right.rating || 0);
    return new Date(right.created_at || 0) - new Date(left.created_at || 0);
  });
}

function reviewDraftKey(restaurantID) {
  return `haviko_review_draft_${restaurantID}`;
}

function readReviewDraft(restaurantID) {
  try {
    return JSON.parse(localStorage.getItem(reviewDraftKey(restaurantID)) || "null") || {};
  } catch {
    return {};
  }
}

function renderReviewCard(review) {
  const reply = review.public_reply ? `
    <div class="review-reply">
      <strong>Antwort der Restaurantleitung</strong>
      <span>${escapeHTML(review.public_reply)}</span>
    </div>` : "";
  const metadata = [
    review.is_verified ? "Verifizierter Besuch" : "Gastbewertung",
    review.is_edited ? "Bearbeitet" : "",
    review.created_at ? dateTime.format(new Date(review.created_at)) : ""
  ].filter(Boolean).join(" · ");
  return `
    <article class="review-card" data-review-id="${escapeHTML(review.id)}">
      <div class="review-card-head">
        <div><strong>${escapeHTML(review.guest_name || "Gast")}</strong><div class="review-meta">${escapeHTML(metadata)}</div></div>
        <span class="review-stars" aria-label="${Number(review.rating || 0)} von 5 Sternen">${reviewStars(review.rating)}</span>
      </div>
      <p>${escapeHTML(review.comment || "Keine zusätzliche Nachricht.")}</p>
      ${reply}
      <div class="review-actions">
        <button class="review-action ${review.is_helpful ? "active" : ""}" type="button" data-review-helpful="${escapeHTML(review.id)}">Hilfreich · ${Number(review.helpful_count || 0)}</button>
      </div>
      <details class="review-report">
        <summary>Bewertung melden</summary>
        <form class="review-report-grid" data-review-report="${escapeHTML(review.id)}">
          <select name="reason" aria-label="Grund">
            <option value="Beleidigung oder Hassrede">Beleidigung oder Hassrede</option>
            <option value="Private Daten">Private Daten</option>
            <option value="Spam oder sachfremder Inhalt">Spam oder sachfremder Inhalt</option>
            <option value="Drohung oder gefährlicher Inhalt">Drohung oder gefährlicher Inhalt</option>
          </select>
          <textarea name="details" rows="3" maxlength="1000" placeholder="Optional genauer beschreiben"></textarea>
          <button class="secondary" type="submit">Zur Prüfung senden</button>
          <p class="form-error" role="status"></p>
        </form>
      </details>
    </article>`;
}

function reviewComposerHTML() {
  const restaurant = state.reviews.restaurant;
  if (!restaurant?.allowsFeedback) return "";
  const reservations = overviewReservations()
    .filter(item => item.restaurantID === restaurant.restaurantID && item.status === "completed")
    .sort((left, right) => new Date(right.startsAt || 0) - new Date(left.startsAt || 0));
  if (!reservations.length) return "";
  const draft = readReviewDraft(restaurant.restaurantID);
  const rating = Number(draft.rating || 0);
  return `
    <form class="review-compose" id="review-compose-form" data-confirmation-code="${escapeHTML(reservations[0].confirmationCode || "")}">
      <h3>Deinen Besuch bewerten</h3>
      <p>Deine Bewertung wird als verifizierter Besuch veröffentlicht.</p>
      <div class="compose-stars" aria-label="Bewertung auswählen">
        ${[1, 2, 3, 4, 5].map(value => `<input id="review-rating-${value}" name="review-rating" type="radio" value="${value}" ${rating === value ? "checked" : ""}><label for="review-rating-${value}" aria-label="${value} Sterne">${gpIcon("star", 21, true)}</label>`).join("")}
      </div>
      <textarea id="review-comment" rows="4" maxlength="2000" placeholder="Was war besonders gut? Was kann besser werden?">${escapeHTML(draft.comment || "")}</textarea>
      <p class="form-error" id="review-compose-message" role="status"></p>
      <button class="primary" type="submit">Bewertung veröffentlichen</button>
    </form>`;
}

function renderReviewDialog() {
  const reviews = sortedFilteredReviews();
  const summaryText = reviewSummaryText(state.reviews.summary || {});
  reviewDialogContent.innerHTML = `
    <section class="review-insight">
      <span class="review-insight-icon" aria-hidden="true">${gpIcon("sparkle", 21, true)}</span>
      <div><strong>Das sagen Gäste</strong><p id="review-insight-text"></p></div>
    </section>
    ${reviewComposerHTML()}
    <div class="review-controls">
      <button class="review-filter ${state.reviews.filter === "all" ? "active" : ""}" type="button" data-review-filter="all">Alle</button>
      <button class="review-filter ${state.reviews.filter === "positive" ? "active" : ""}" type="button" data-review-filter="positive">Positiv</button>
      <button class="review-filter ${state.reviews.filter === "critical" ? "active" : ""}" type="button" data-review-filter="critical">Kritisch</button>
      <select id="review-sort" aria-label="Bewertungen sortieren">
        <option value="recent" ${state.reviews.sort === "recent" ? "selected" : ""}>Neueste zuerst</option>
        <option value="helpful" ${state.reviews.sort === "helpful" ? "selected" : ""}>Am hilfreichsten</option>
        <option value="best" ${state.reviews.sort === "best" ? "selected" : ""}>Beste zuerst</option>
        <option value="critical" ${state.reviews.sort === "critical" ? "selected" : ""}>Kritische zuerst</option>
      </select>
    </div>
    <div class="review-list">${reviews.length ? reviews.map(renderReviewCard).join("") : '<div class="review-empty">Für diese Auswahl liegen noch keine Bewertungen vor.</div>'}</div>`;
  animateReviewSummary(summaryText, state.reviews.restaurant?.restaurantID || "unknown");
  bindReviewDialogActions();
}

function bindReviewDialogActions() {
  reviewDialogContent.querySelectorAll("[data-review-filter]").forEach(button => {
    button.addEventListener("click", () => {
      state.reviews.filter = button.getAttribute("data-review-filter") || "all";
      renderReviewDialog();
    });
  });
  $("review-sort")?.addEventListener("change", event => {
    state.reviews.sort = event.target.value;
    renderReviewDialog();
  });
  reviewDialogContent.querySelectorAll("[data-review-helpful]").forEach(button => {
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        const reviewID = button.getAttribute("data-review-helpful");
        const helpful = await Api.rpc("toggle_guest_review_helpful", { p_review_id: reviewID });
        const review = state.reviews.list.find(item => item.id === reviewID);
        if (review) {
          review.is_helpful = Boolean(helpful);
          review.helpful_count = Math.max(0, Number(review.helpful_count || 0) + (helpful ? 1 : -1));
        }
        renderReviewDialog();
      } catch {
        button.disabled = false;
      }
    });
  });
  reviewDialogContent.querySelectorAll("[data-review-report]").forEach(form => {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const status = form.querySelector(".form-error");
      const submit = form.querySelector("button[type=submit]");
      submit.disabled = true;
      try {
        const reviewID = form.getAttribute("data-review-report");
        const reportID = await Api.rpc("create_guest_review_report", {
          p_review_id: reviewID,
          p_reason: form.elements.reason.value,
          p_details: form.elements.details.value
        });
        const session = Session.read();
        const moderation = await fetch(`${SUPABASE_URL}/functions/v1/review-moderation`, {
          method: "POST",
          headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ reportID })
        });
        if (!moderation.ok) throw new Error("Die Meldung wurde gespeichert und wird geprüft.");
        const result = await moderation.json();
        status.textContent = result.hidden ? "Die Bewertung wurde ausgeblendet." : "Geprüft. Die Bewertung bleibt sichtbar.";
        status.classList.add("visible", "success");
        if (result.hidden) state.reviews.list = state.reviews.list.filter(item => item.id !== reviewID);
      } catch (error) {
        status.textContent = error.message || "Die Meldung wurde gespeichert und wird geprüft.";
        status.classList.add("visible", "success");
      } finally {
        submit.disabled = false;
      }
    });
  });
  const composeForm = $("review-compose-form");
  if (composeForm) {
    const saveDraft = () => {
      const rating = Number(composeForm.querySelector('[name="review-rating"]:checked')?.value || 0);
      const comment = $("review-comment")?.value || "";
      localStorage.setItem(reviewDraftKey(state.reviews.restaurant.restaurantID), JSON.stringify({ rating, comment }));
    };
    composeForm.addEventListener("input", saveDraft);
    composeForm.addEventListener("change", saveDraft);
    composeForm.addEventListener("submit", async event => {
      event.preventDefault();
      const status = $("review-compose-message");
      const rating = Number(composeForm.querySelector('[name="review-rating"]:checked')?.value || 0);
      if (!rating) {
        status.textContent = "Bitte wähle zuerst eine Sternebewertung aus.";
        status.classList.add("visible");
        return;
      }
      const submit = composeForm.querySelector("button[type=submit]");
      submit.disabled = true;
      try {
        await Api.rpc("submit_guest_review", {
          p_confirmation_code: composeForm.getAttribute("data-confirmation-code"),
          p_rating: rating,
          p_comment: $("review-comment").value,
          p_contact_requested: false
        });
        localStorage.removeItem(reviewDraftKey(state.reviews.restaurant.restaurantID));
        await openReviews(state.reviews.restaurant, true);
      } catch (error) {
        status.textContent = String(error.message || "Die Bewertung konnte nicht veröffentlicht werden.").includes("duplicate")
          ? "Für diesen Besuch wurde bereits eine Bewertung abgegeben."
          : error.message || "Die Bewertung konnte nicht veröffentlicht werden.";
        status.classList.add("visible");
        submit.disabled = false;
      }
    });
  }
}

const RESTAURANT_REPORT_REASONS = [
  "Falsche oder irreführende Angaben",
  "Verdacht auf Betrug / Fake-Restaurant",
  "Unangemessenes Verhalten",
  "Sonstiges"
];

function openReportRestaurantDialog(restaurant) {
  const dialog = $("report-dialog");
  const content = $("report-dialog-content");
  content.innerHTML = `
    <form id="report-restaurant-form" style="display:grid; gap:12px;">
      <p style="margin:0; color:var(--muted); font-size:14px;">Melde <strong>${escapeHTML(restaurant.name || "dieses Restaurant")}</strong> bei haviko. Wir prüfen jede Meldung manuell.</p>
      <label class="field">
        <span>Grund</span>
        <select id="report-reason">
          ${RESTAURANT_REPORT_REASONS.map(reason => `<option value="${escapeHTML(reason)}">${escapeHTML(reason)}</option>`).join("")}
        </select>
      </label>
      <label class="field">
        <span>Details (optional)</span>
        <textarea id="report-details" rows="4" placeholder="Beschreibe kurz, was passiert ist …"></textarea>
      </label>
      <p class="form-error" id="report-message" role="alert"></p>
      <button class="primary full" type="submit">Meldung senden</button>
    </form>`;
  dialog.showModal();
  $("close-report-dialog").onclick = () => dialog.close();
  $("report-restaurant-form").addEventListener("submit", async event => {
    event.preventDefault();
    const submit = event.target.querySelector("button[type=submit]");
    const messageEl = $("report-message");
    messageEl.classList.remove("visible", "success");
    submit.disabled = true;
    try {
      await Api.rpc("create_restaurant_report", {
        p_restaurant_id: restaurant.restaurantID,
        p_reason: $("report-reason").value,
        p_details: $("report-details").value
      });
      messageEl.textContent = "Danke, deine Meldung wurde übermittelt.";
      messageEl.classList.add("visible", "success");
      submit.disabled = true;
      setTimeout(() => dialog.close(), 1400);
    } catch (error) {
      messageEl.textContent = error.message || "Meldung konnte nicht gesendet werden.";
      messageEl.classList.add("visible");
      submit.disabled = false;
    }
  });
}

async function openReviews(restaurant, keepDialogOpen = false) {
  state.reviews.restaurant = restaurant;
  state.reviews.sort = "recent";
  state.reviews.filter = "all";
  reviewDialogTitle.textContent = `${restaurant.name || "Restaurant"} · Bewertungen`;
  reviewDialogContent.innerHTML = '<div class="review-empty">Bewertungen werden geladen…</div>';
  if (!keepDialogOpen && !reviewDialog.open) reviewDialog.showModal();
  try {
    const [reviews, summary] = await Promise.all([
      Api.rpc("list_public_guest_reviews", { p_restaurant_id: restaurant.restaurantID }),
      Api.rpc("get_public_review_summary", { p_restaurant_id: restaurant.restaurantID, p_days: 90 })
    ]);
    state.reviews.list = Array.isArray(reviews) ? reviews : [];
    state.reviews.summary = summary || {};
    renderReviewDialog();
  } catch (error) {
    reviewDialogContent.innerHTML = `<div class="review-empty">${escapeHTML(error.message || "Bewertungen konnten nicht geladen werden.")}</div>`;
  }
}

$("close-review-dialog").addEventListener("click", () => reviewDialog.close());
reviewDialog.addEventListener("close", () => clearInterval(state.reviews.typewriterTimer));

// ==========================================================================
// Haviki chat: floating button + dialog, local history, word-by-word reveal.
// ==========================================================================
const chatDialog = $("chat-dialog");
const chatMessagesEl = $("chat-messages");

function loadChatHistory() {
  try {
    state.chat.history = JSON.parse(localStorage.getItem(CHAT_HISTORY_KEY) || "[]");
  } catch {
    state.chat.history = [];
  }
}

function saveChatHistory() {
  try { localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(state.chat.history.slice(-40))); } catch {}
}

function renderChatMessages() {
  if (!state.chat.history.length) {
    chatMessagesEl.innerHTML = '<div class="chat-empty">Hallo, ich bin Haviki! Frag mich zu deinen Reservierungen, Stempelkarten oder dem Gastportal.</div>';
    return;
  }
  chatMessagesEl.innerHTML = state.chat.history.map(message =>
    `<div class="chat-bubble ${message.role === "user" ? "user" : "assistant"}">${escapeHTML(message.content)}</div>`
  ).join("");
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
}

function appendTypingIndicator() {
  const typing = document.createElement("div");
  typing.className = "chat-typing";
  typing.id = "chat-typing-indicator";
  typing.innerHTML = "<span></span><span></span><span></span>";
  chatMessagesEl.appendChild(typing);
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
}

function removeTypingIndicator() {
  $("chat-typing-indicator")?.remove();
}

async function streamAssistantReply(text) {
  const bubble = document.createElement("div");
  bubble.className = "chat-bubble assistant";
  chatMessagesEl.appendChild(bubble);
  const words = text.split(/\s+/);
  for (let index = 0; index < words.length; index += 1) {
    bubble.textContent += `${index ? " " : ""}${words[index]}`;
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    await new Promise(resolve => setTimeout(resolve, 18));
  }
}

$("chat-fab").addEventListener("click", () => {
  loadChatHistory();
  renderChatMessages();
  if (!chatDialog.open) chatDialog.showModal();
  $("chat-input").focus();
});
$("close-chat-dialog").addEventListener("click", () => chatDialog.close());
$("chat-clear").addEventListener("click", () => {
  if (!confirm("Verlauf wirklich löschen?")) return;
  state.chat.history = [];
  saveChatHistory();
  renderChatMessages();
});

$("chat-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (state.chat.sending) return;
  const input = $("chat-input");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  state.chat.history.push({ role: "user", content: text });
  saveChatHistory();
  renderChatMessages();
  appendTypingIndicator();
  state.chat.sending = true;
  try {
    const response = await Api.invokeFunction("haviko-chat", {
      messages: state.chat.history.map(message => ({ role: message.role, content: message.content })),
      restaurantName: null,
      audience: "guest"
    });
    removeTypingIndicator();
    if (!response.ok) throw new Error("Haviki konnte nicht antworten.");
    const result = await response.json();
    const reply = result.reply || result.error || "Haviki konnte nicht antworten.";
    await streamAssistantReply(reply);
    state.chat.history.push({ role: "assistant", content: reply });
    saveChatHistory();
  } catch (error) {
    removeTypingIndicator();
    const message = "Haviki konnte nicht antworten. Bitte versuche es später erneut.";
    await streamAssistantReply(message);
    state.chat.history.push({ role: "assistant", content: message });
    saveChatHistory();
  } finally {
    state.chat.sending = false;
  }
});

// ==========================================================================
// "Still in development" notice - shown everywhere (landing + portal),
// dismissible, remembers the dismissal like the app's home-screen banner.
// ==========================================================================
const DEV_BANNER_DISMISSED_KEY = "haviko_dev_banner_dismissed_v1";
(function setupDevBanner() {
  if (localStorage.getItem(DEV_BANNER_DISMISSED_KEY)) return;
  Api.rpcPublic("get_system_status").then(status => {
    if (!status?.development_banner_enabled) return;
    const banner = $("dev-banner");
    banner.querySelector("span").textContent = status.development_banner_message || "haviko. ist aktuell noch in der Entwicklung.";
    banner.hidden = false;
    $("dev-banner-dismiss").addEventListener("click", () => {
      banner.hidden = true;
      try { localStorage.setItem(DEV_BANNER_DISMISSED_KEY, "1"); } catch {}
    });
  }).catch(() => {});
})();

// ==========================================================================
// Legal re-consent - blocks the portal if Haviko updated the privacy
// policy or terms of use since the guest last accepted them. Mirrors the
// Restaurant app's staff-side consent gate.
// ==========================================================================

// ==========================================================================
// Online-Bestellung (wie in der Gastportal-App): Speisekarte, Größen,
// Warenkorb, Haviko Punkte und Live-Status. Nur mit Konto.
// ==========================================================================
const ORDER_STORE_PREFIX = "haviko_gastportal_orders_";
const ORDER_ICONS = {
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  dish: '<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>'
};
function orderIcon(name, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ORDER_ICONS[name] || ""}</svg>`;
}

const orderState = { publicID: "", restaurantName: "", restaurantID: "", menu: null, cart: {}, category: "", requestID: "", points: null, redeem: false, pollTimer: null };

function orderStorageKey() {
  const email = state.overview?.email || "gast";
  return ORDER_STORE_PREFIX + email.toLowerCase();
}
function storedOrders() {
  try { return JSON.parse(localStorage.getItem(orderStorageKey()) || "[]"); } catch { return []; }
}
function rememberOrder(order) {
  const list = [order, ...storedOrders().filter(item => item.id !== order.id)].slice(0, 40);
  localStorage.setItem(orderStorageKey(), JSON.stringify(list));
}
function orderItemImage(item) {
  const src = item.image_url || (item.imageData ? (item.imageData.startsWith("data:") || item.imageData.startsWith("http") ? item.imageData : `data:image/jpeg;base64,${item.imageData}`) : "");
  return src ? `<img src="${escapeHTML(src)}" alt="" loading="lazy">` : orderIcon("dish", 22);
}
function cartKey(item, size) { return size ? `${item.id}::${size}` : item.id; }
function cartLines() {
  const items = orderState.menu?.menu || [];
  const lines = [];
  for (const [key, quantity] of Object.entries(orderState.cart)) {
    if (!quantity) continue;
    const [id, size] = key.split("::");
    const item = items.find(entry => entry.id === id);
    if (!item) continue;
    const sizeEntry = size ? (item.sizes || []).find(entry => entry.name === size) : null;
    const price = Number(sizeEntry ? sizeEntry.price : item.price);
    lines.push({ key, item, size: size || null, quantity, price });
  }
  return lines;
}
function cartTotal() { return cartLines().reduce((sum, line) => sum + line.price * line.quantity, 0); }
function cartCount() { return cartLines().reduce((sum, line) => sum + line.quantity, 0); }
function pointsDiscount(total) {
  if (!orderState.redeem || !orderState.points) return 0;
  const maxEuro = Math.floor(orderState.points / 100);
  return Math.min(maxEuro, Math.floor(total));
}

async function openOrderPage(publicID, restaurantName, restaurantID) {
  if (!Session.read()?.accessToken) {
    showGuestPage(`<header><div><p class="eyebrow">Bestellen</p><h1>Bitte anmelden</h1></div></header>
      <p class="field-hint" style="padding:0 24px 24px;">Zum Bestellen brauchst du ein haviko.-Konto. Melde dich oben mit deiner E-Mail an.</p>`);
    return;
  }
  clearInterval(orderState.pollTimer);
  if (orderState.publicID !== publicID) {
    Object.assign(orderState, { publicID, restaurantName, restaurantID, menu: null, cart: {}, category: "", requestID: crypto.randomUUID(), redeem: false });
  }
  const el = showGuestPage(`<div class="ord-loading">Speisekarte wird geladen …</div>`);
  try {
    const [menu, points] = await Promise.all([
      Api.rpc("direct_pickup_menu", { p_public_id: publicID }),
      Api.rpc("get_my_haviko_points").catch(() => null)
    ]);
    orderState.menu = menu;
    orderState.points = typeof points === "number" ? points : (state.overview?.havikoPoints ?? null);
  } catch (error) {
    el.innerHTML = `<header><div><p class="eyebrow">Bestellen</p><h1>${escapeHTML(restaurantName)}</h1></div><a class="link" href="#" id="ord-back">Zurück</a></header>
      <p class="field-hint" style="padding:0 24px 24px;">${escapeHTML(error.message || "Die Speisekarte konnte nicht geladen werden.")}</p>`;
    $("ord-back").addEventListener("click", event => { event.preventDefault(); leaveOrderPage(); });
    return;
  }
  if (!orderState.menu || !(orderState.menu.menu || []).length) {
    el.innerHTML = `<header><div><p class="eyebrow">Bestellen</p><h1>${escapeHTML(restaurantName)}</h1></div><a class="link" href="#" id="ord-back">Zurück</a></header>
      <p class="field-hint" style="padding:0 24px 24px;">Dieses Restaurant nimmt gerade keine Online-Bestellungen an.</p>`;
    $("ord-back").addEventListener("click", event => { event.preventDefault(); leaveOrderPage(); });
    return;
  }
  renderOrderMenu();
}

function leaveOrderPage() {
  clearInterval(orderState.pollTimer);
  if (orderState.restaurantID && restaurantByID(orderState.restaurantID)) {
    setActiveTab("start");
    renderRestaurantDetail(orderState.restaurantID);
  } else {
    setActiveTab("start");
  }
}

function renderOrderMenu() {
  const menu = orderState.menu;
  const items = menu.menu || [];
  const categories = [...new Set(items.map(item => item.category || "Weitere"))];
  const popular = new Set(menu.popular_ids || []);
  const popularItems = items.filter(item => popular.has(item.id));
  const sections = [];
  if (popularItems.length) sections.push(["Beliebt", popularItems]);
  categories.forEach(category => sections.push([category, items.filter(item => (item.category || "Weitere") === category)]));

  const itemRow = item => {
    const sizes = item.sizes || [];
    const basePrice = sizes.length ? Math.min(...sizes.map(size => Number(size.price))) : Number(item.price);
    const inCart = Object.entries(orderState.cart).filter(([key]) => key.split("::")[0] === item.id).reduce((sum, [, qty]) => sum + qty, 0);
    return `<li class="ord-item">
      <span class="ord-thumb">${orderItemImage(item)}</span>
      <span class="ord-text"><b>${escapeHTML(item.name)}</b>
        ${item.description ? `<em>${escapeHTML(item.description)}</em>` : ""}
        <small>${sizes.length ? "ab " : ""}${money.format(basePrice)}${item.allergens?.length ? ` · Allergene: ${escapeHTML(item.allergens.join(", "))}` : ""}</small></span>
      <button type="button" class="ord-add ${inCart ? "has" : ""}" data-add-item="${escapeHTML(item.id)}" aria-label="${escapeHTML(item.name)} hinzufügen">${inCart ? inCart : orderIcon("plus", 18)}</button>
    </li>`;
  };

  const el = $("guest-page");
  el.innerHTML = `
    <header>
      <div><p class="eyebrow">Abholung · 0 % Provision</p><h1>${escapeHTML(orderState.restaurantName)}</h1></div>
      <a class="link" href="#" id="ord-back">Zurück</a>
    </header>
    <div class="ord-facts">
      ${menu.prep_minutes ? `<span>${orderIcon("clock", 15)} ca. ${Number(menu.prep_minutes)} Min.</span>` : ""}
      ${menu.minimum_order_cents ? `<span>Mindestbestellwert ${money.format(menu.minimum_order_cents / 100)}</span>` : ""}
      ${orderState.points != null ? `<span class="ord-points">${orderIcon("star", 15)} ${orderState.points} haviko.-Punkte</span>` : ""}
    </div>
    <div class="ord-cats">${sections.map(([title], index) => `<a href="#ord-sec-${index}" class="ord-cat">${escapeHTML(title)}</a>`).join("")}</div>
    ${sections.map(([title, list], index) => `
      <h3 class="ord-sec" id="ord-sec-${index}">${escapeHTML(title)}</h3>
      <ul class="ord-list">${list.map(itemRow).join("")}</ul>`).join("")}
    <div class="ord-spacer"></div>
    ${cartCount() ? `<button type="button" class="ord-cartbar" id="ord-open-cart"><span>${orderIcon("bag", 18)} ${cartCount()} Artikel</span><b>Zur Kasse · ${money.format(cartTotal())}</b></button>` : ""}`;

  $("ord-back").addEventListener("click", event => { event.preventDefault(); leaveOrderPage(); });
  el.querySelectorAll(".ord-cat").forEach(link => link.addEventListener("click", event => {
    event.preventDefault();
    document.querySelector(link.getAttribute("href"))?.scrollIntoView({ behavior: "smooth", block: "start" });
  }));
  el.querySelectorAll("[data-add-item]").forEach(button => button.addEventListener("click", () => {
    const item = items.find(entry => entry.id === button.dataset.addItem);
    if (!item) return;
    if ((item.sizes || []).length) return openSizePicker(item);
    orderState.cart[cartKey(item)] = (orderState.cart[cartKey(item)] || 0) + 1;
    renderOrderMenu();
  }));
  $("ord-open-cart")?.addEventListener("click", renderOrderCart);
}

function openSizePicker(item) {
  const panel = openModal(`
    <div class="ord-sheet">
      <div class="ord-grab"></div>
      <h2>${escapeHTML(item.name)}</h2>
      <p class="field-hint">Wähle eine Größe</p>
      <div class="ord-sizes">${item.sizes.map(size => `
        <button type="button" class="ord-size" data-size="${escapeHTML(size.name)}"><span>${escapeHTML(size.name)}</span><b>${money.format(Number(size.price))}</b></button>`).join("")}</div>
      <button type="button" class="secondary ord-full" id="ord-size-cancel">Abbrechen</button>
    </div>`);
  panel.querySelectorAll("[data-size]").forEach(button => button.addEventListener("click", () => {
    const key = cartKey(item, button.dataset.size);
    orderState.cart[key] = (orderState.cart[key] || 0) + 1;
    closeModal();
    renderOrderMenu();
  }));
  $("ord-size-cancel").addEventListener("click", closeModal);
}

function renderOrderCart() {
  const lines = cartLines();
  if (!lines.length) return renderOrderMenu();
  const profile = state.overview?.profile || {};
  const name = profile.displayName || state.overview?.name || "";
  const total = cartTotal();
  const discount = pointsDiscount(total);
  const minimum = (orderState.menu.minimum_order_cents || 0) / 100;
  const belowMinimum = minimum > 0 && total < minimum;
  const el = $("guest-page");
  el.innerHTML = `
    <header><div><p class="eyebrow">Warenkorb</p><h1>${escapeHTML(orderState.restaurantName)}</h1></div><a class="link" href="#" id="ord-back-menu">Weiter einkaufen</a></header>
    <ul class="ord-list">${lines.map(line => `
      <li class="ord-item">
        <span class="ord-thumb">${orderItemImage(line.item)}</span>
        <span class="ord-text"><b>${escapeHTML(line.item.name)}</b>${line.size ? `<em>${escapeHTML(line.size)}</em>` : ""}<small>${money.format(line.price * line.quantity)}</small></span>
        <span class="ord-stepper">
          <button type="button" data-step="-1" data-key="${escapeHTML(line.key)}" aria-label="Weniger">${orderIcon("minus", 16)}</button>
          <b>${line.quantity}</b>
          <button type="button" data-step="1" data-key="${escapeHTML(line.key)}" aria-label="Mehr">${orderIcon("plus", 16)}</button>
        </span>
      </li>`).join("")}</ul>
    <form id="ord-form" class="ord-form">
      <label class="field"><span>Name für die Abholung</span><input id="ord-name" required value="${escapeHTML(name)}"></label>
      <label class="field"><span>Telefon</span><input id="ord-phone" type="tel" required value="${escapeHTML(profile.phone || "")}"></label>
      <label class="field"><span>Anmerkung (optional)</span><textarea id="ord-note" rows="2" maxlength="300" placeholder="z. B. ohne Zwiebeln"></textarea></label>
      ${orderState.points >= 100 ? `<label class="ord-redeem"><input type="checkbox" id="ord-redeem" ${orderState.redeem ? "checked" : ""}> <span>${orderIcon("star", 16)} haviko.-Punkte einlösen (${orderState.points} Punkte = bis zu ${money.format(Math.floor(orderState.points / 100))})</span></label>` : ""}
      <div class="ord-sum">
        <span>Zwischensumme</span><b>${money.format(total)}</b>
        ${discount ? `<span>haviko.-Punkte</span><b class="ord-green">−${money.format(discount)}</b>` : ""}
        <span class="ord-total">Gesamt</span><b class="ord-total">${money.format(total - discount)}</b>
      </div>
      ${belowMinimum ? `<p class="form-error visible">Mindestbestellwert: ${money.format(minimum)}</p>` : ""}
      <p class="form-error" id="ord-error" role="alert"></p>
      <button class="primary ord-full" type="submit" ${belowMinimum ? "disabled" : ""}>Verbindlich bestellen · ${money.format(total - discount)}</button>
      <p class="field-hint">Du bezahlst bei der Abholung im Restaurant.</p>
    </form>`;
  $("ord-back-menu").addEventListener("click", event => { event.preventDefault(); renderOrderMenu(); });
  el.querySelectorAll("[data-step]").forEach(button => button.addEventListener("click", () => {
    const key = button.dataset.key;
    orderState.cart[key] = Math.max(0, (orderState.cart[key] || 0) + Number(button.dataset.step));
    if (!orderState.cart[key]) delete orderState.cart[key];
    renderOrderCart();
  }));
  $("ord-redeem")?.addEventListener("change", event => { orderState.redeem = event.target.checked; renderOrderCart(); });
  $("ord-form").addEventListener("submit", submitOrder);
}

async function submitOrder(event) {
  event.preventDefault();
  const button = event.target.querySelector("button[type=submit]");
  const errorEl = $("ord-error");
  errorEl.classList.remove("visible");
  button.disabled = true;
  const total = cartTotal();
  const discount = pointsDiscount(total);
  const cart = cartLines().map(line => ({ id: line.item.id, quantity: line.quantity, displayed_price: line.price, ...(line.size ? { size: line.size } : {}) }));
  const body = {
    p_public_id: orderState.publicID,
    p_request_id: orderState.requestID,
    p_name: $("ord-name").value.trim(),
    p_phone: $("ord-phone").value.trim(),
    p_cart: cart,
    p_note: $("ord-note").value.trim(),
    p_redeem_points: discount * 100
  };
  try {
    const status = await Api.rpc("create_direct_pickup_order_with_points", body);
    rememberOrder({ id: status.id, requestID: orderState.requestID, restaurantName: orderState.restaurantName, publicID: orderState.publicID, restaurantID: orderState.restaurantID, createdAt: new Date().toISOString(), total: status.total });
    orderState.cart = {};
    orderState.redeem = false;
    orderState.requestID = crypto.randomUUID();
    renderOrderStatus(status.id, body.p_request_id, status);
  } catch (error) {
    errorEl.textContent = error.message || "Die Bestellung konnte nicht gesendet werden.";
    errorEl.classList.add("visible");
    button.disabled = false;
  }
}

const ORDER_STATUS_TITLES = { pending: "Wartet auf Bestätigung", accepted: "Angenommen", preparing: "In Zubereitung", ready: "Abholbereit", completed: "Abgeschlossen", rejected: "Abgelehnt", cancelled: "Storniert" };
const ORDER_STEPS = ["pending", "accepted", "preparing", "ready", "completed"];

function renderOrderStatus(orderID, requestID, initial) {
  clearInterval(orderState.pollTimer);
  const stored = storedOrders().find(item => item.id === orderID) || {};
  const paint = status => {
    if (!status) return;
    const stepIndex = ORDER_STEPS.indexOf(status.status);
    const failed = status.status === "rejected" || status.status === "cancelled";
    const due = status.preparation_due_at ? new Date(status.preparation_due_at) : null;
    const el = $("guest-page");
    el.innerHTML = `
      <header><div><p class="eyebrow">Deine Bestellung</p><h1>${escapeHTML(stored.restaurantName || orderState.restaurantName || "Bestellung")}</h1></div><a class="link" href="#" id="ord-done">Fertig</a></header>
      <div class="ord-status ${failed ? "failed" : ""}">
        <span class="ord-status-icon">${orderIcon(failed ? "minus" : (status.status === "ready" || status.status === "completed" ? "check" : "clock"), 26)}</span>
        <h2>${escapeHTML(ORDER_STATUS_TITLES[status.status] || "Bestellung erfasst")}</h2>
        ${due && !failed && stepIndex < 3 ? `<p>Fertig ca. um ${due.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })} Uhr</p>` : ""}
        ${!failed ? `<div class="ord-steps">${ORDER_STEPS.slice(0, 4).map((step, index) => `<i class="${index <= stepIndex ? "on" : ""}"></i>`).join("")}</div>` : ""}
      </div>
      ${status.items?.length ? `<ul class="ord-list">${status.items.map(item => `<li class="ord-item"><span class="ord-text"><b>${item.quantity}× ${escapeHTML(item.name)}</b></span>${item.unit_price != null ? `<small>${money.format(Number(item.unit_price) * item.quantity)}</small>` : ""}</li>`).join("")}</ul>` : ""}
      <div class="ord-sum" style="margin:0 24px 24px;">
        ${status.points_discount ? `<span>haviko.-Punkte</span><b class="ord-green">−${money.format(Number(status.points_discount))}</b>` : ""}
        <span class="ord-total">Gesamt</span><b class="ord-total">${money.format(Number(status.total || 0))}</b>
        ${status.points_earned ? `<span>Gesammelt</span><b class="ord-green">+${status.points_earned} Punkte</b>` : ""}
      </div>
      ${status.receipt_token ? `<p style="padding:0 24px 24px;"><a class="secondary" href="${GASTPORTAL_URL}?receipt=${encodeURIComponent(status.receipt_token)}">Rechnung ansehen</a></p>` : ""}`;
    $("ord-done").addEventListener("click", event => { event.preventDefault(); clearInterval(orderState.pollTimer); setActiveTab("start"); });
    if (["completed", "rejected", "cancelled"].includes(status.status)) clearInterval(orderState.pollTimer);
  };
  showGuestPage("");
  paint(initial);
  const poll = async () => {
    try { paint(await Api.rpc("direct_pickup_order_status", { p_id: orderID, p_request_id: requestID })); } catch { /* nächster Versuch */ }
  };
  if (!initial) poll();
  orderState.pollTimer = setInterval(poll, 8000);
}

function ordersSectionHTML() {
  const orders = storedOrders().slice(0, 5);
  if (!orders.length) return "";
  return `<div class="receipt-meta"><strong>Deine Bestellungen</strong></div>
    <ul class="receipt-items">${orders.map(order => `
      <li><span><strong>${escapeHTML(order.restaurantName || "Bestellung")}</strong><br><small>${order.createdAt ? dateTime.format(new Date(order.createdAt)) : ""}</small></span>
      <a class="link" href="#" data-open-order="${escapeHTML(order.id)}">${order.total != null ? money.format(Number(order.total)) : "Status"}</a></li>`).join("")}</ul>
    <div class="section-divider"></div>`;
}
function bindOrderLinks(root) {
  root.querySelectorAll("[data-open-order]").forEach(link => link.addEventListener("click", event => {
    event.preventDefault();
    const order = storedOrders().find(item => item.id === link.dataset.openOrder);
    if (order) { orderState.restaurantName = order.restaurantName; renderOrderStatus(order.id, order.requestID, null); }
  }));
}

(() => {
  const params = new URLSearchParams(location.search);
  const orderPublicID = params.get("order");
  if (orderPublicID && /^[0-9a-f-]{36}$/i.test(orderPublicID)) {
    sessionStorage.setItem("haviko_pending_order", JSON.stringify([orderPublicID, params.get("name") || ""]));
    history.replaceState({}, "", location.pathname);
  }
})();

async function checkGuestLegalConsent() {
  try {
    const status = await Api.rpc("get_guest_legal_consent_status");
    if (!status?.requires_acceptance) return;
    const dialog = $("legal-consent-dialog");
    $("legal-consent-error").hidden = true;
    dialog.showModal();
    $("legal-consent-accept").onclick = async () => {
      $("legal-consent-accept").disabled = true;
      try {
        await Api.rpc("accept_current_guest_legal_documents", {
          p_terms_version: status.terms_version,
          p_privacy_version: status.privacy_version
        });
        dialog.close();
      } catch (error) {
        $("legal-consent-error").textContent = error.message || "Zustimmung konnte nicht gespeichert werden.";
        $("legal-consent-error").hidden = false;
        $("legal-consent-accept").disabled = false;
      }
    };
  } catch {
    // Non-fatal: if the status check fails, don't block the portal.
  }
}

// ==========================================================================
// Bootstrapping - decide which view the URL/session points to.
// ==========================================================================
(function start() {
  updateOfflineBanner();
  const receiptToken = new URLSearchParams(location.search).get("receipt");
  const accessTokenFromHash = new URLSearchParams(location.hash.slice(1)).get("access_token");
  const hashRefreshToken = new URLSearchParams(location.hash.slice(1)).get("refresh_token");
  const tablePublicID = new URLSearchParams(location.search).get("r");
  const tableID = new URLSearchParams(location.search).get("table");

  if (accessTokenFromHash) {
    history.replaceState({}, "", location.pathname + location.search);
    loadGuestOverview(accessTokenFromHash, hashRefreshToken);
  } else if (tablePublicID && tableID) {
    loadTableView(tablePublicID, tableID);
  } else if (receiptToken) {
    loadReceipt(receiptToken);
  } else {
    const session = Session.read();
    if (session && session.accessToken) {
      loadGuestOverview(session.accessToken, session.refreshToken);
    }
  }
})();

