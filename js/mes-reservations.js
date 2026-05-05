import { CONFIG } from "./config.js";

const API = CONFIG.API_BASE;
const $ = (id) => document.getElementById(id);

function escapeHtml(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function dateFR(value) {
  const d = String(value || "").slice(0, 10);
  if (!d) return "—";
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}

function money(v) {
  const n = Number(v);
  return Number.isFinite(n) ? `${n.toFixed(2)}€` : "—";
}

function slotLabel(slot) {
  if (slot === "morning") return "Matin — 11h30 à 14h30";
  if (slot === "afternoon") return "Après-midi — 15h30 à 18h30";
  return "—";
}

function renderReservation(r) {
  const period = r.details?.date_start && r.details?.date_end && String(r.details.date_start).slice(0,10) !== String(r.details.date_end).slice(0,10)
    ? `${dateFR(r.details.date_start)} au ${dateFR(r.details.date_end)}`
    : dateFR(r.date);
  return `<article class="reservation-item">
    <h3>${escapeHtml(r.label || "RKbeauty")}</h3>
    <div class="reservation-grid">
      <div><span>Type</span>${escapeHtml(r.type)}</div>
      <div><span>Date / période</span>${escapeHtml(period)}</div>
      <div><span>Créneau</span>${escapeHtml(slotLabel(r.slot))}</div>
      <div><span>Montant payé</span>${money(r.amount_paid_eur)}</div>
      <div><span>Statut</span>${escapeHtml(r.status)}</div>
      <div><span>Client</span>${escapeHtml(r.customer?.name || "—")}</div>
    </div>
  </article>`;
}

$("lookupForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("lookupEmail")?.value.trim();
  const status = $("lookupStatus");
  const list = $("reservationList");
  const btn = $("lookupBtn");
  if (!email) return;

  status.textContent = "Recherche en cours…";
  list.innerHTML = "";
  btn.disabled = true;
  try {
    const res = await fetch(`${API}/reservations/lookup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json().catch(() => ([]));
    if (!res.ok) throw new Error(data.message || "Erreur recherche");
    const total = Array.isArray(data) ? data.length : 0;
    status.textContent = total ? `${total} réservation(s) trouvée(s).` : "";
    list.innerHTML = total ? data.map(renderReservation).join("") : '<p class="muted">Aucune réservation payée trouvée pour cet email.</p>';
  } catch (err) {
    status.textContent = err.message || "Erreur recherche";
  } finally {
    btn.disabled = false;
  }
});