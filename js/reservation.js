import { CONFIG } from "./config.js";

const API_BASE = CONFIG.API_BASE;

function $(id) {
  return document.getElementById(id);
}

async function apiGet(path) {
  const res = await fetch(`${API_BASE}${path}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Erreur HTTP ${res.status}`);
  return data;
}

async function apiPost(path, payload) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Erreur paiement");
  return data;
}

function fmtDateFR(yyyyMMdd) {
  const [y, m, d] = String(yyyyMMdd).slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

function toSQLDate(value) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

function setHelp(msg, ok = true) {
  const el = $("session-help");
  if (!el) return;
  el.textContent = msg || "";
  el.style.color = ok ? "" : "crimson";
}

function setSlotInfo(msg, isError = false) {
  const el = $("slotInfo");
  if (!el) return;
  el.textContent = msg || "";
  el.style.color = isError ? "crimson" : "";
}

function canPay() {
  return Boolean(
    formationSelect?.value &&
    sessionSelect?.value &&
    slotSelect?.value &&
    $("acceptCGV")?.checked
  );
}

function updatePayState() {
  const btn = $("payBtn");
  if (btn) btn.disabled = !canPay();
}

function setPayEnabled() {
  updatePayState();
}

const formationSelect = $("formation-select");
const sessionSelect = $("session-select");
const slotSelect = $("slot");
const payBtn = $("payBtn");

function updateFormationFields() {
  const opt = formationSelect?.options?.[formationSelect.selectedIndex];
  const code = formationSelect?.value || "";
  const label = opt?.dataset?.label || opt?.textContent?.trim() || "";
  const price = opt?.dataset?.prix || "";

  const formationInput = $("formation");
  const prixInput = $("prix");
  const summary = $("formationSummary");
  const fsName = $("fsName");
  const fsPrice = $("fsPrice");

  if (formationInput) formationInput.value = code;
  if (prixInput) prixInput.value = price ? `${price}€` : "";

  if (summary && fsName && fsPrice) {
    if (code) {
      summary.classList.add("visible");
      fsName.textContent = label;
      fsPrice.textContent = price ? `${price}€` : "";
    } else {
      summary.classList.remove("visible");
      fsName.textContent = "";
      fsPrice.textContent = "";
    }
  }
}

function updateRecap() {
  const opt = formationSelect?.options?.[formationSelect.selectedIndex];
  const sessOpt = sessionSelect?.options?.[sessionSelect.selectedIndex];
  const label = opt?.dataset?.label || opt?.textContent?.trim() || "—";
  const price = opt?.dataset?.prix || "";
  const date = sessOpt?.dataset?.start ? fmtDateFR(sessOpt.dataset.start) : "—";
  const slot = slotSelect?.value === "morning" ? "Matin — 11h30 à 14h30" : slotSelect?.value === "afternoon" ? "Après-midi — 15h30 à 18h30" : "—";
  if ($("fsName")) $("fsName").textContent = formationSelect?.value ? label : "—";
  if ($("fsSession")) $("fsSession").textContent = sessionSelect?.value ? date : "—";
  if ($("fsSlot")) $("fsSlot").textContent = slot;
  if ($("fsPrice")) $("fsPrice").textContent = price ? `${price}€` : "—";
  if ($("formationSummary")) $("formationSummary").classList.toggle("visible", Boolean(formationSelect?.value));
  updatePayState();
}

function resetSlots() {
  if (!slotSelect) return;
  const optMorning = slotSelect.querySelector('option[value="morning"]');
  const optAfternoon = slotSelect.querySelector('option[value="afternoon"]');
  if (optMorning) optMorning.disabled = false;
  if (optAfternoon) optAfternoon.disabled = false;
  slotSelect.value = "";
  setPayEnabled(false);
  setSlotInfo("");
}

function applySlotPolicy(slotPolicy) {
  if (!slotSelect) return;
  const optMorning = slotSelect.querySelector('option[value="morning"]');
  const optAfternoon = slotSelect.querySelector('option[value="afternoon"]');

  if (optMorning) optMorning.disabled = false;
  if (optAfternoon) optAfternoon.disabled = false;

  if (slotPolicy === "morning") {
    if (optAfternoon) optAfternoon.disabled = true;
    slotSelect.value = "morning";
    setPayEnabled(true);
    return;
  }

  if (slotPolicy === "afternoon") {
    if (optMorning) optMorning.disabled = true;
    slotSelect.value = "afternoon";
    setPayEnabled(true);
    return;
  }

  slotSelect.value = "";
  setPayEnabled(false);
}

async function loadSessions(code) {
  if (!sessionSelect) return;

  sessionSelect.innerHTML = `<option value="">Chargement...</option>`;
  resetSlots();
  setHelp("");

  if (!code) {
    sessionSelect.innerHTML = `<option value="">— Sélectionnez une formation d'abord —</option>`;
    return;
  }

  const sessions = await apiGet(`/formation-sessions?formation_code=${encodeURIComponent(code)}`);

  if (!Array.isArray(sessions) || sessions.length === 0) {
    sessionSelect.innerHTML = `<option value="">Aucune session disponible</option>`;
    setHelp("Aucune session publiée pour cette formation. Créez une session dans l'espace admin.", false);
    return;
  }

  sessionSelect.innerHTML =
    `<option value="">— Choisir une date —</option>` +
    sessions
      .map((s) => {
        const label = `${fmtDateFR(s.start_date)} — ${s.remaining} place(s) restante(s)`;
        return `<option value="${s.id}" data-start="${String(s.start_date).slice(0, 10)}" data-slot-policy="${s.slot_policy}" data-remaining="${s.remaining}">${label}</option>`;
      })
      .join("");

  setHelp("Choisissez une session publiée par RKbeauty.");
}

function escapeHtml(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function loadFormations() {
  if (!formationSelect) return;
  formationSelect.innerHTML = `<option value="">Chargement des formations...</option>`;
  try {
    const formations = await apiGet("/formations");
    if (!Array.isArray(formations) || formations.length === 0) {
      formationSelect.innerHTML = `<option value="">Aucune formation publiée</option>`;
      setHelp("Aucune formation n'est publiée dans l'espace admin.", false);
      return;
    }

    formationSelect.innerHTML =
      `<option value="">-- Sélectionnez une formation --</option>` +
      formations.map((f) => {
        const code = f.formation_code || f.code || "";
        const label = f.formation_label || f.title || code;
        const price = f.price_eur ?? "";
        const days = f.days_count ?? "";
        return `<option value="${escapeHtml(code)}" data-label="${escapeHtml(label)}" data-prix="${escapeHtml(price)}" data-days="${escapeHtml(days)}">${escapeHtml(label)} — ${escapeHtml(price)}€</option>`;
      }).join("");
  } catch (e) {
    console.error(e);
    formationSelect.innerHTML = `<option value="">Erreur chargement formations</option>`;
    setHelp("Impossible de charger les formations. Vérifiez l'API.", false);
  }
}

function applyFormationCodeFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const code = (params.get("formation_code") || "").trim();
  if (!code || !formationSelect) return;
  const opt = [...formationSelect.options].find((o) => (o.value || "").trim() === code);
  if (!opt) return;
  formationSelect.value = opt.value;
  updateFormationFields();
  loadSessions(code).then(updateRecap).catch((e) => setHelp(e.message || "Erreur chargement sessions", false));
}

function collectPayload() {
  const prenom = $("prenom")?.value.trim() || "";
  const nom = $("nom")?.value.trim() || "";
  const email = $("email")?.value.trim() || "";
  const phone = $("telephone")?.value.trim() || "";
  const optFormation = formationSelect?.options?.[formationSelect.selectedIndex];
  const sessionOpt = sessionSelect?.options?.[sessionSelect.selectedIndex];

  return {
    formation_session_id: Number(sessionSelect?.value),
    start_date: toSQLDate(sessionOpt?.dataset?.start || ""),
    slot: slotSelect?.value || "",
    customer: {
      name: `${prenom} ${nom}`.trim(),
      email,
      phone,
    },
    formation: optFormation?.dataset?.label || optFormation?.textContent?.trim() || formationSelect?.value || "",
    totalPriceEUR: optFormation?.dataset?.prix || "",
    message: "",
  };
}

function bindLegalModal() {
  const modal = $("legalModal");
  if (!modal) return;

  function showTab(name) {
    modal.querySelectorAll("[data-legal-tab]").forEach((btn) => btn.classList.toggle("active", btn.dataset.legalTab === name));
    modal.querySelectorAll("[data-legal-panel]").forEach((panel) => panel.classList.toggle("active", panel.dataset.legalPanel === name));
  }

  function openLegal(name) {
    showTab(name);
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeLegal() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  $("openCGV")?.addEventListener("click", () => openLegal("cgv"));
  $("openMentions")?.addEventListener("click", () => openLegal("mentions"));
  $("openPrivacy")?.addEventListener("click", () => openLegal("privacy"));
  $("openCancel")?.addEventListener("click", () => openLegal("cancel"));
  modal.querySelectorAll("[data-legal-tab]").forEach((btn) => btn.addEventListener("click", () => showTab(btn.dataset.legalTab)));
  document.querySelectorAll("[data-close-legal]").forEach((el) => el.addEventListener("click", closeLegal));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeLegal();
  });
}


formationSelect?.addEventListener("change", async () => {
  updateFormationFields();
  updateRecap();
  try {
    await loadSessions(formationSelect.value);
    updateRecap();
  } catch (e) {
    setHelp(e.message || "Erreur chargement sessions", false);
  }
});

sessionSelect?.addEventListener("change", () => {
  resetSlots();
  updateRecap();
  if (!sessionSelect.value) return;
  const opt = sessionSelect.options[sessionSelect.selectedIndex];
  applySlotPolicy(opt?.dataset?.slotPolicy || "both");
  if (opt?.dataset?.remaining != null) {
    setSlotInfo(`${opt.dataset.remaining} place(s) restante(s) pour cette session`);
  }
  updateRecap();
});

slotSelect?.addEventListener("change", () => {
  const value = slotSelect.value;
  const opt = slotSelect.querySelector(`option[value="${value}"]`);
  if (!value || opt?.disabled) {
    slotSelect.value = "";
    setPayEnabled(false);
    setSlotInfo("Ce créneau n'est pas disponible.", true);
    return;
  }
  updateRecap();
});

document.addEventListener("DOMContentLoaded", async () => {
  bindLegalModal();
  await loadFormations();
  updateFormationFields();
  resetSlots();
  applyFormationCodeFromUrl();
  $("acceptCGV")?.addEventListener("change", updateRecap);
  updateRecap();

  $("reservationForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (!$("acceptCGV")?.checked) {
      alert("Vous devez accepter les Conditions Générales de Vente avant de payer.");
      return;
    }

    const payload = collectPayload();

    if (!Number.isFinite(payload.formation_session_id) || !payload.formation_session_id) {
      alert("Choisissez une date de session.");
      return;
    }
    if (!payload.start_date) {
      alert("Date de session invalide.");
      return;
    }
    if (!payload.slot) {
      alert("Choisissez un créneau.");
      return;
    }
    if (!payload.customer.name.replace(/\s/g, "") || !payload.customer.email || !payload.customer.phone) {
      alert("Remplissez prénom, nom, email et téléphone.");
      return;
    }
    if (!payload.formation || !payload.totalPriceEUR) {
      alert("Sélectionnez une formation.");
      return;
    }

    payBtn.disabled = true;
    payBtn.classList.add("loading");
    payBtn.textContent = "Redirection vers Stripe…";

    try {
      const { url } = await apiPost("/payments/create-checkout-session", payload);
      window.location.href = url;
    } catch (err) {
      alert(err.message || "Erreur paiement Stripe");
      payBtn.disabled = false;
      payBtn.classList.remove("loading");
      payBtn.textContent = "Procéder au paiement";
    }
  });
});
