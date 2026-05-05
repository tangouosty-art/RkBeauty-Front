import { CONFIG } from "./config.js";

const API = CONFIG.API_BASE;

const state = {
  prestation: null,
  slotDate: null,
  slotTime: null,
};

const SLOT_LABELS = {
  morning: "Matin — 11h30 à 14h30",
  afternoon: "Après-midi — 15h30 à 18h30",
};

function $(id) {
  return document.getElementById(id);
}

function fmtDate(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function money(value) {
  const n = Number(value);
  return Number.isFinite(n) ? `${n.toFixed(2)}€` : "0.00€";
}

async function apiGet(path) {
  const res = await fetch(`${API}${path}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Erreur HTTP ${res.status}`);
  return data;
}

function escapeHtml(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function serviceCard(s) {
  return `
    <div class="prest-card" data-code="${escapeHtml(s.code || "")}" data-name="${escapeHtml(s.name)}" data-price="${escapeHtml(s.price_eur)}" data-dur="${escapeHtml(s.duration_label || "")}" data-deposit="${escapeHtml(s.deposit_percent ?? 50)}">
      <h3 class="prest-name">${escapeHtml(s.name)}</h3>
      <span class="prest-price">${escapeHtml(s.price_eur)}€</span>
      <p class="prest-desc">${escapeHtml(s.description || "Prestation beauté RKbeauty.")}</p>
      <span class="prest-dur">Durée : ${escapeHtml(s.duration_label || "—")}</span>
      <span class="prest-acompte">Acompte : ${escapeHtml(s.deposit_percent ?? 50)}%</span>
    </div>`;
}

async function loadServices() {
  const grid = document.querySelector(".prestation-grid");
  if (!grid) return;
  grid.innerHTML = '<p class="muted">Chargement des prestations…</p>';
  try {
    const services = await apiGet("/services");
    if (!Array.isArray(services) || services.length === 0) {
      grid.innerHTML = '<p class="muted">Aucune prestation publiée pour le moment.</p>';
      return;
    }
    grid.innerHTML = services.map(serviceCard).join("");
  } catch (e) {
    console.error(e);
    grid.innerHTML = '<p class="muted">Impossible de charger les prestations. Vérifiez l’API.</p>';
  }
}

function showStep(n) {
  [1, 2, 3].forEach((i) => {
    const step = $(`step${i}`);
    const nav = $(`sn${i}`);
    if (step) step.style.display = i === n ? "block" : "none";
    if (nav) nav.classList.toggle("active", i === n);
  });
  window.scrollTo({ top: 200, behavior: "smooth" });
}

function normalizeAvailability(data) {
  const slots = data?.slots || data;
  return {
    morning: {
      open: slots?.morning?.open !== false,
      remaining: Number(slots?.morning?.remaining ?? slots?.morning?.quota ?? 0),
    },
    afternoon: {
      open: slots?.afternoon?.open !== false,
      remaining: Number(slots?.afternoon?.remaining ?? slots?.afternoon?.quota ?? 0),
    },
  };
}

async function fetchAvailability(iso) {
  const res = await fetch(`${API}/availability?date=${encodeURIComponent(iso)}&type=service`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Erreur HTTP ${res.status}`);
  return normalizeAvailability(data);
}

function renderCalendarDay({ iso, slots }) {
  const morningOpen = slots.morning.open && slots.morning.remaining > 0;
  const afternoonOpen = slots.afternoon.open && slots.afternoon.remaining > 0;
  const anyOpen = morningOpen || afternoonOpen;

  return `
    <div class="cal-day ${anyOpen ? "" : "disabled"}" data-date="${iso}">
      <div class="cal-day-header">
        <span class="cal-day-date">${fmtDate(iso)}</span>
        <span class="cal-day-status">${anyOpen ? "Disponible" : "Complet"}</span>
      </div>
      <div class="cal-day-body">
        <button class="slot-btn" data-slot="morning" data-date="${iso}" ${!morningOpen ? "disabled" : ""}>
          Matin — ${slots.morning.remaining} place(s)<span class="slot-time">11h30 – 14h30</span>
        </button>
        <button class="slot-btn" data-slot="afternoon" data-date="${iso}" ${!afternoonOpen ? "disabled" : ""}>
          Après-midi — ${slots.afternoon.remaining} place(s)<span class="slot-time">15h30 – 18h30</span>
        </button>
      </div>
    </div>`;
}

async function loadCalendar() {
  const cal = $("calContainer");
  if (!cal) return;

  cal.innerHTML = '<div class="cal-loading">Chargement des disponibilités…</div>';
  state.slotDate = null;
  state.slotTime = null;
  $("step2Next").disabled = true;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const days = [];
  for (let i = 1; i <= 14; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const iso = toISODate(d);

    try {
      const slots = await fetchAvailability(iso);
      days.push({ iso, slots });
    } catch (e) {
      console.error("availability service", iso, e);
      days.push({
        iso,
        slots: {
          morning: { open: false, remaining: 0 },
          afternoon: { open: false, remaining: 0 },
        },
      });
    }
  }

  cal.innerHTML = days.map(renderCalendarDay).join("");

  cal.querySelectorAll(".cal-day-header").forEach((header) => {
    header.addEventListener("click", () => {
      const day = header.closest(".cal-day");
      if (!day || day.classList.contains("disabled")) return;
      day.classList.toggle("open");
    });
  });

  cal.querySelectorAll(".slot-btn:not([disabled])").forEach((btn) => {
    btn.addEventListener("click", () => {
      cal.querySelectorAll(".slot-btn").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      state.slotDate = btn.dataset.date;
      state.slotTime = btn.dataset.slot;
      $("step2Next").disabled = false;
    });
  });
}

function bindStep1() {
  const grid = document.querySelector(".prestation-grid");
  grid?.addEventListener("click", (e) => {
    const card = e.target.closest(".prest-card");
    if (!card) return;
    document.querySelectorAll(".prest-card").forEach((c) => c.classList.remove("selected"));
    card.classList.add("selected");
    state.prestation = {
      code: card.dataset.code || "",
      name: card.dataset.name,
      price: Number(card.dataset.price),
      depositPercent: Number(card.dataset.deposit || 50),
      duration: card.dataset.dur || "",
    };
    $("step1Next").disabled = false;
  });

  $("step1Next")?.addEventListener("click", () => {
    if (!state.prestation) return;
    $("s1-name").textContent = state.prestation.name;
    $("s1-price").textContent = money(state.prestation.price);
    $("s1-dur").textContent = state.prestation.duration;
    showStep(2);
    loadCalendar();
  });
}

function bindStep2() {
  $("step2Back")?.addEventListener("click", () => showStep(1));

  $("step2Next")?.addEventListener("click", () => {
    if (!state.prestation || !state.slotDate || !state.slotTime) return;
    const acompte = Math.round(state.prestation.price * (state.prestation.depositPercent / 100) * 100) / 100;
    $("s2-name").textContent = state.prestation.name;
    $("s2-date").textContent = fmtDate(state.slotDate);
    $("s2-slot").textContent = SLOT_LABELS[state.slotTime];
    $("s2-total").textContent = money(state.prestation.price);
    $("s2-acompte").textContent = money(acompte);
    showStep(3);
    updateServicePayState();
  });
}

function getCustomerForm() {
  return {
    prenom: $("prenom")?.value.trim() || "",
    nom: $("nom")?.value.trim() || "",
    email: $("email")?.value.trim() || "",
    phone: $("tel")?.value.trim() || "",
  };
}

async function createServiceStripeCheckout() {
  const customer = getCustomerForm();
  const depositEUR = Math.round(state.prestation.price * (state.prestation.depositPercent / 100) * 100) / 100;

  const payload = {
    slotDate: state.slotDate,
    slotTime: state.slotTime,
    customer,
    service: {
      code: state.prestation.code,
      name: state.prestation.name,
      totalEUR: state.prestation.price,
      depositEUR,
      duration: state.prestation.duration,
    },
  };

  const res = await fetch(`${API}/payments/create-service-checkout-session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Erreur Stripe");
  if (!data.url) throw new Error("URL Stripe introuvable");
  window.location.href = data.url;
}

function updateServicePayState() {
  const btn = $("payBtn");
  if (!btn) return;
  const customer = getCustomerForm();
  btn.disabled = !(
    state.prestation &&
    state.slotDate &&
    state.slotTime &&
    customer.prenom &&
    customer.nom &&
    customer.email &&
    $("acceptCGVService")?.checked
  );
}

function bindLegalModalService() {
  const modal = $("legalModalService");
  if (!modal) return;
  function showTab(name) {
    modal.querySelectorAll("[data-legal-tab]").forEach((btn) => btn.classList.toggle("active", btn.dataset.legalTab === name));
    modal.querySelectorAll("[data-legal-panel]").forEach((panel) => panel.classList.toggle("active", panel.dataset.legalPanel === name));
  }
  function open(name) {
    showTab(name);
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }
  function close() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }
  $("openCGVService")?.addEventListener("click", () => open("cgv"));
  $("openPrivacyService")?.addEventListener("click", () => open("privacy"));
  $("openCancelService")?.addEventListener("click", () => open("cancel"));
  modal.querySelectorAll("[data-legal-tab]").forEach((btn) => btn.addEventListener("click", () => showTab(btn.dataset.legalTab)));
  modal.querySelectorAll("[data-close-legal-service]").forEach((el) => el.addEventListener("click", close));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
}

function bindStep3() {
  $("step3Back")?.addEventListener("click", () => showStep(2));
  ["prenom", "nom", "email", "tel", "acceptCGVService"].forEach((id) => $(id)?.addEventListener("input", updateServicePayState));
  $("acceptCGVService")?.addEventListener("change", updateServicePayState);
  updateServicePayState();

  $("payBtn")?.addEventListener("click", async () => {
    const customer = getCustomerForm();
    if (!customer.prenom || !customer.nom || !customer.email) {
      alert("Veuillez remplir prénom, nom et email.");
      return;
    }
    if (!state.prestation || !state.slotDate || !state.slotTime) {
      alert("Veuillez sélectionner une prestation et un créneau.");
      return;
    }

    const accept = $("acceptCGVService");
    if (accept && !accept.checked) {
      alert("Veuillez accepter les Conditions Générales de Vente avant de payer.");
      return;
    }

    const btn = $("payBtn");
    btn.disabled = true;
    btn.textContent = "Redirection vers Stripe…";

    try {
      await createServiceStripeCheckout();
    } catch (e) {
      alert(e.message || "Erreur paiement Stripe");
      btn.disabled = false;
      btn.textContent = "Payer l'acompte →";
    }
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  await loadServices();
  bindStep1();
  bindStep2();
  bindStep3();
  bindLegalModalService();
  showStep(1);
});
