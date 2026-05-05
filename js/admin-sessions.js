// front/js/admin-sessions.js
import { CONFIG } from "./config.js";

const API_BASE = CONFIG.API_BASE || "https://rkbeauty-api.onrender.com";
const qs = (id) => document.getElementById(id);
const esc = (v) => String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const state = {
  formations: [],
  services: [],
};

function badge(id, msg, ok = true) {
  const el = qs(id);
  if (!el) return;
  el.textContent = msg;
  el.className = "badge " + (ok ? "ok" : "err");
}

function getToken() {
  const t = (qs("adminToken")?.value || "").trim();
  if (!t) throw new Error("Token admin manquant.");
  return t;
}

function headers() {
  return {
    "Content-Type": "application/json",
    "x-admin-token": getToken(),
  };
}

async function api(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, options);
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  if (!res.ok) throw new Error(data?.message || `Erreur HTTP ${res.status}`);
  return data;
}

function val(id) { return (qs(id)?.value || "").trim(); }
function num(id, fallback = 0) {
  const n = Number(val(id));
  return Number.isFinite(n) ? n : fallback;
}

function money(v) {
  const n = Number(v);
  return Number.isFinite(n) ? `${n.toFixed(2)}€` : "—";
}

function dateFR(value) {
  const d = String(value || "").slice(0, 10);
  if (!d) return "—";
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}

function slotLabel(slot) {
  return slot === "morning" ? "Matin" : slot === "afternoon" ? "Après-midi" : "—";
}

// ═══════════════════════════════════════════════════════════
// FORMATIONS CATALOGUE
// ═══════════════════════════════════════════════════════════
function formationPayloadFromForm() {
  return {
    code: val("cfCode"),
    title: val("cfTitle"),
    description: val("cfDescription"),
    price_eur: num("cfPrice"),
    days_count: num("cfDays", 1),
    duration_label: val("cfDuration"),
    category: val("cfCategory") || "autre",
    kit_included: val("cfKit") === "1",
    image_url: val("cfImage"),
    status: val("cfStatus") || "draft",
    sort_order: num("cfSort", 0),
  };
}

function formationRow(f) {
  return `
    <tr data-id="${esc(f.id)}">
      <td>${esc(f.id)}</td>
      <td><input class="cfCode" value="${esc(f.code)}"></td>
      <td><input class="cfTitle" value="${esc(f.title)}"></td>
      <td><input class="cfPrice" type="number" min="0" step="1" value="${esc(f.price_eur)}"></td>
      <td><input class="cfDays" type="number" min="1" max="365" value="${esc(f.days_count)}"></td>
      <td><select class="cfCategory">
        ${["auto","perfectionnement","intensif","promo","professionnelle","autre"].map(c => `<option value="${c}" ${f.category===c?"selected":""}>${c}</option>`).join("")}
      </select></td>
      <td><select class="cfStatus">
        ${["draft","published","archived"].map(s => `<option value="${s}" ${f.status===s?"selected":""}>${s}</option>`).join("")}
      </select></td>
      <td><textarea class="cfDescription">${esc(f.description || "")}</textarea><input class="cfDuration" placeholder="Durée affichée" value="${esc(f.duration_label || "")}" style="margin-top:6px"></td>
      <td><select class="cfKit"><option value="0" ${!f.kit_included?"selected":""}>Non</option><option value="1" ${f.kit_included?"selected":""}>Oui</option></select></td>
      <td><input class="cfSort" type="number" value="${esc(f.sort_order ?? 0)}"><input class="cfImage" placeholder="Image URL" value="${esc(f.image_url || "")}" style="margin-top:6px"></td>
      <td style="white-space:nowrap"><button class="btn-admin cfSave" type="button">💾</button> <button class="btn-ghost btn-danger cfDel" type="button">🗑️</button></td>
    </tr>`;
}

async function loadFormations() {
  badge("cfStatusMsg", "Chargement...");
  const rows = await api("/admin/formations", { headers: headers() });
  state.formations = rows;
  qs("cfTableBody").innerHTML = rows.map(formationRow).join("");
  fillFormationSelect();
  badge("cfStatusMsg", `OK (${rows.length} formation(s))`, true);
}

function fillFormationSelect() {
  const sel = qs("fsFormationCode");
  if (!sel) return;
  const publishedFirst = [...state.formations].sort((a, b) => {
    if (a.status === "published" && b.status !== "published") return -1;
    if (a.status !== "published" && b.status === "published") return 1;
    return (a.sort_order ?? 0) - (b.sort_order ?? 0);
  });
  sel.innerHTML = `<option value="">-- Choisir une formation --</option>` + publishedFirst.map(f => `
    <option value="${esc(f.code)}" data-title="${esc(f.title)}" data-price="${esc(f.price_eur)}" data-days="${esc(f.days_count)}" data-status="${esc(f.status)}">
      ${esc(f.code)} — ${esc(f.title)} (${esc(f.price_eur)}€${f.status !== "published" ? " — " + esc(f.status) : ""})
    </option>`).join("");
}

async function createFormation() {
  await api("/admin/formations", { method: "POST", headers: headers(), body: JSON.stringify(formationPayloadFromForm()) });
  badge("cfStatusMsg", "Formation créée ✅");
  await loadFormations();
}

async function saveFormationRow(tr) {
  const id = tr.dataset.id;
  const payload = {
    code: tr.querySelector(".cfCode").value,
    title: tr.querySelector(".cfTitle").value,
    description: tr.querySelector(".cfDescription").value,
    price_eur: Number(tr.querySelector(".cfPrice").value),
    days_count: Number(tr.querySelector(".cfDays").value),
    duration_label: tr.querySelector(".cfDuration").value,
    category: tr.querySelector(".cfCategory").value,
    kit_included: tr.querySelector(".cfKit").value === "1",
    image_url: tr.querySelector(".cfImage").value,
    status: tr.querySelector(".cfStatus").value,
    sort_order: Number(tr.querySelector(".cfSort").value || 0),
  };
  await api(`/admin/formations/${id}`, { method: "PATCH", headers: headers(), body: JSON.stringify(payload) });
  badge("cfStatusMsg", `Formation ${id} mise à jour ✅`);
  await loadFormations();
}

async function deleteFormationRow(tr) {
  const id = tr.dataset.id;
  if (!confirm(`Supprimer/archiver la formation ${id} ?`)) return;
  const r = await api(`/admin/formations/${id}`, { method: "DELETE", headers: headers() });
  badge("cfStatusMsg", r?.message || `Formation ${id} supprimée/archivée ✅`);
  await loadFormations();
}

// ═══════════════════════════════════════════════════════════
// SERVICES CATALOGUE
// ═══════════════════════════════════════════════════════════
function servicePayloadFromForm() {
  return {
    code: val("csCode"),
    name: val("csName"),
    description: val("csDescription"),
    price_eur: num("csPrice"),
    duration_label: val("csDuration"),
    image_url: val("csImage"),
    status: val("csStatus") || "draft",
    sort_order: num("csSort", 0),
  };
}

function serviceRow(s) {
  return `
    <tr data-id="${esc(s.id)}">
      <td>${esc(s.id)}</td>
      <td><input class="csCode" value="${esc(s.code)}"></td>
      <td><input class="csName" value="${esc(s.name)}"></td>
      <td><input class="csPrice" type="number" min="0" step="1" value="${esc(s.price_eur)}"></td>
      <td><input class="csDuration" value="${esc(s.duration_label || "")}"></td>
      <td><select class="csStatus">${["draft","published","archived"].map(v => `<option value="${v}" ${s.status===v?"selected":""}>${v}</option>`).join("")}</select></td>
      <td><textarea class="csDescription">${esc(s.description || "")}</textarea><input class="csImage" placeholder="Image URL" value="${esc(s.image_url || "")}" style="margin-top:6px"></td>
      <td><input class="csSort" type="number" value="${esc(s.sort_order ?? 0)}"></td>
      <td style="white-space:nowrap"><button class="btn-admin csSave" type="button">💾</button> <button class="btn-ghost btn-danger csDel" type="button">🗑️</button></td>
    </tr>`;
}

async function loadServices() {
  badge("csStatusMsg", "Chargement...");
  const rows = await api("/admin/services", { headers: headers() });
  state.services = rows;
  qs("csTableBody").innerHTML = rows.map(serviceRow).join("");
  badge("csStatusMsg", `OK (${rows.length} prestation(s))`, true);
}

async function createService() {
  await api("/admin/services", { method: "POST", headers: headers(), body: JSON.stringify(servicePayloadFromForm()) });
  badge("csStatusMsg", "Prestation créée ✅");
  await loadServices();
}

async function saveServiceRow(tr) {
  const id = tr.dataset.id;
  const payload = {
    code: tr.querySelector(".csCode").value,
    name: tr.querySelector(".csName").value,
    description: tr.querySelector(".csDescription").value,
    price_eur: Number(tr.querySelector(".csPrice").value),
    duration_label: tr.querySelector(".csDuration").value,
    image_url: tr.querySelector(".csImage").value,
    status: tr.querySelector(".csStatus").value,
    sort_order: Number(tr.querySelector(".csSort").value || 0),
  };
  await api(`/admin/services/${id}`, { method: "PATCH", headers: headers(), body: JSON.stringify(payload) });
  badge("csStatusMsg", `Prestation ${id} mise à jour ✅`);
  await loadServices();
}

async function deleteServiceRow(tr) {
  const id = tr.dataset.id;
  if (!confirm(`Supprimer la prestation ${id} ?`)) return;
  await api(`/admin/services/${id}`, { method: "DELETE", headers: headers() });
  badge("csStatusMsg", `Prestation ${id} supprimée ✅`);
  await loadServices();
}

// ═══════════════════════════════════════════════════════════
// SESSIONS FORMATION
// ═══════════════════════════════════════════════════════════
function sessionRow(s) {
  return `
    <tr data-id="${esc(s.id)}">
      <td>${esc(s.id)}</td>
      <td>${esc(s.formation_code)}</td>
      <td><input class="fsStart" type="date" value="${esc(String(s.start_date).slice(0, 10))}"></td>
      <td><input class="fsDays" type="number" min="1" max="365" value="${esc(s.days_count)}"></td>
      <td><input class="fsCap" type="number" min="1" value="${esc(s.capacity)}"></td>
      <td>${esc(s.reserved ?? 0)}</td>
      <td>${esc(s.holds ?? 0)}</td>
      <td>${esc(s.remaining ?? 0)}</td>
      <td><select class="fsStatus"><option value="draft" ${s.status==="draft"?"selected":""}>draft</option><option value="published" ${s.status==="published"?"selected":""}>published</option><option value="closed" ${s.status==="closed"?"selected":""}>closed</option></select></td>
      <td><input class="fsNote" value="${esc(s.note || "")}"></td>
      <td style="white-space:nowrap"><button class="btn-admin fsSave" type="button">💾</button> <button class="btn-ghost btn-danger fsDel" type="button">🗑️</button></td>
    </tr>`;
}

async function loadSessions() {
  badge("fsStatusMsg", "Chargement...");
  const rows = await api("/admin/formation-sessions", { headers: headers() });
  qs("fsTableBody").innerHTML = rows.map(sessionRow).join("");
  badge("fsStatusMsg", `OK (${rows.length} session(s))`, true);
}

function syncSelectedFormation() {
  const sel = qs("fsFormationCode");
  const opt = sel?.options?.[sel.selectedIndex];
  qs("fsLabel").value = opt?.dataset?.title || "";
  qs("fsPrice").value = opt?.dataset?.price || "";
  qs("fsDays").value = opt?.dataset?.days || "";
}

async function createSession() {
  const code = val("fsFormationCode");
  if (!code) throw new Error("Choisis une formation du catalogue.");
  const payload = {
    formation_code: code,
    formation_label: val("fsLabel"),
    price_eur: num("fsPrice"),
    days_count: num("fsDays", 1),
    start_date: val("fsStartDate"),
    capacity: num("fsCapacity", 6),
    slot_policy: val("fsSlotPolicy") || "both",
    status: val("fsStatus") || "draft",
    note: val("fsNote") || null,
  };
  if (!payload.start_date) throw new Error("Date début requise.");
  await api("/admin/formation-sessions", { method: "POST", headers: headers(), body: JSON.stringify(payload) });
  badge("fsStatusMsg", "Session créée ✅");
  await loadSessions();
}

async function saveSessionRow(tr) {
  const id = tr.dataset.id;
  const payload = {
    start_date: tr.querySelector(".fsStart").value,
    days_count: Number(tr.querySelector(".fsDays").value),
    capacity: Number(tr.querySelector(".fsCap").value),
    status: tr.querySelector(".fsStatus").value,
    note: tr.querySelector(".fsNote").value.trim() || null,
  };
  await api(`/admin/formation-sessions/${id}`, { method: "PATCH", headers: headers(), body: JSON.stringify(payload) });
  badge("fsStatusMsg", `Session ${id} mise à jour ✅`);
  await loadSessions();
}

async function deleteSessionRow(tr) {
  const id = tr.dataset.id;
  if (!confirm(`Supprimer la session ${id} ?`)) return;
  await api(`/admin/formation-sessions/${id}`, { method: "DELETE", headers: headers() });
  badge("fsStatusMsg", `Session ${id} supprimée ✅`);
  await loadSessions();
}


// ═══════════════════════════════════════════════════════════
// DASHBOARD + RÉSERVATIONS
// ═══════════════════════════════════════════════════════════
function upcomingItem(r) {
  return `<div class="mini-item"><div><b>${esc(r.label || "RKbeauty")}</b><br><small>${esc(r.customer?.name || "Client")} — ${esc(r.type)}</small></div><div><small>${dateFR(r.date)}<br>${slotLabel(r.slot)}</small></div></div>`;
}

async function loadDashboard() {
  badge("dashStatusMsg", "Chargement...");
  const data = await api("/admin/dashboard", { headers: headers() });
  if (qs("statToday")) qs("statToday").textContent = data.today_reservations ?? "0";
  if (qs("statRevenue")) qs("statRevenue").textContent = money(data.month_revenue_eur ?? 0);
  if (qs("statFormations")) qs("statFormations").textContent = data.formations_published ?? "0";
  if (qs("statServices")) qs("statServices").textContent = data.services_published ?? "0";
  if (qs("statSessions")) qs("statSessions").textContent = data.sessions_open ?? "0";
  const up = qs("dashUpcoming");
  if (up) up.innerHTML = Array.isArray(data.upcoming) && data.upcoming.length ? data.upcoming.map(upcomingItem).join("") : '<p class="muted">Aucune réservation à venir.</p>';
  badge("dashStatusMsg", "Tableau de bord chargé ✅", true);
}

function reservationRow(r) {
  return `<tr>
    <td>${esc(r.id)}</td>
    <td>${dateFR(r.date)}</td>
    <td>${esc(r.type)}</td>
    <td>${esc(r.label || "RKbeauty")}</td>
    <td>${esc(r.customer?.name || "—")}<br><small>${esc(r.customer?.email || "")}${r.customer?.phone ? " — " + esc(r.customer.phone) : ""}</small></td>
    <td>${slotLabel(r.slot)}</td>
    <td>${money(r.amount_paid_eur)}</td>
    <td>${esc(r.status)}</td>
  </tr>`;
}

async function loadAdminReservations() {
  badge("raStatusMsg", "Chargement...");
  const q = new URLSearchParams();
  if (val("raType")) q.set("type", val("raType"));
  if (val("raFrom")) q.set("date_from", val("raFrom"));
  if (val("raTo")) q.set("date_to", val("raTo"));
  q.set("limit", val("raLimit") || "80");
  const rows = await api(`/admin/reservations?${q.toString()}`, { headers: headers() });
  const body = qs("raTableBody");
  if (body) body.innerHTML = rows.length ? rows.map(reservationRow).join("") : '<tr><td colspan="8">Aucune réservation trouvée.</td></tr>';
  badge("raStatusMsg", `OK (${rows.length} réservation(s))`, true);
}

// ═══════════════════════════════════════════════════════════
// HOOKS
// ═══════════════════════════════════════════════════════════
function hookButtons() {
  qs("cfCreateBtn")?.addEventListener("click", async () => { try { await createFormation(); } catch(e) { badge("cfStatusMsg", e.message || "Erreur", false); } });
  qs("cfReloadBtn")?.addEventListener("click", async () => { try { await loadFormations(); } catch(e) { badge("cfStatusMsg", e.message || "Erreur", false); } });
  qs("csCreateBtn")?.addEventListener("click", async () => { try { await createService(); } catch(e) { badge("csStatusMsg", e.message || "Erreur", false); } });
  qs("csReloadBtn")?.addEventListener("click", async () => { try { await loadServices(); } catch(e) { badge("csStatusMsg", e.message || "Erreur", false); } });
  qs("fsCreateBtn")?.addEventListener("click", async () => { try { await createSession(); } catch(e) { badge("fsStatusMsg", e.message || "Erreur", false); } });
  qs("fsReloadBtn")?.addEventListener("click", async () => { try { await loadSessions(); } catch(e) { badge("fsStatusMsg", e.message || "Erreur", false); } });
  qs("dashReloadBtn")?.addEventListener("click", async () => { try { await loadDashboard(); } catch(e) { badge("dashStatusMsg", e.message || "Erreur", false); } });
  qs("raLoadBtn")?.addEventListener("click", async () => { try { await loadAdminReservations(); } catch(e) { badge("raStatusMsg", e.message || "Erreur", false); } });
  qs("fsFormationCode")?.addEventListener("change", syncSelectedFormation);

  qs("cfTableBody")?.addEventListener("click", async (e) => {
    const btn = e.target.closest("button"); if (!btn) return;
    const tr = e.target.closest("tr"); if (!tr) return;
    try {
      if (btn.classList.contains("cfSave")) await saveFormationRow(tr);
      if (btn.classList.contains("cfDel")) await deleteFormationRow(tr);
    } catch(err) { badge("cfStatusMsg", err.message || "Erreur", false); }
  });

  qs("csTableBody")?.addEventListener("click", async (e) => {
    const btn = e.target.closest("button"); if (!btn) return;
    const tr = e.target.closest("tr"); if (!tr) return;
    try {
      if (btn.classList.contains("csSave")) await saveServiceRow(tr);
      if (btn.classList.contains("csDel")) await deleteServiceRow(tr);
    } catch(err) { badge("csStatusMsg", err.message || "Erreur", false); }
  });

  qs("fsTableBody")?.addEventListener("click", async (e) => {
    const btn = e.target.closest("button"); if (!btn) return;
    const tr = e.target.closest("tr"); if (!tr) return;
    try {
      if (btn.classList.contains("fsSave")) await saveSessionRow(tr);
      if (btn.classList.contains("fsDel")) await deleteSessionRow(tr);
    } catch(err) { badge("fsStatusMsg", err.message || "Erreur", false); }
  });
}

async function main() {
  hookButtons();
  try { await loadFormations(); } catch {}
  try { await loadServices(); } catch {}
  try { await loadSessions(); } catch {}
  try { await loadDashboard(); } catch {}
  try { await loadAdminReservations(); } catch {}
}

main();
