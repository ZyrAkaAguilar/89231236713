const POLL_INTERVAL_MS = 4000;
const FALLBACK_BANNER = "data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1d253d"/><stop offset="100%" stop-color="#0d111c"/></linearGradient></defs><rect width="800" height="400" fill="url(#g)"/></svg>`
);
const FALLBACK_ICON = "data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" rx="24" fill="#232b45"/><text x="50%" y="56%" dominant-baseline="middle" text-anchor="middle" font-size="54" fill="#a994ff" font-family="sans-serif" font-weight="bold">Z</text></svg>`
);

let allInstances = [];
let lastDataHash = "";
let currentFilter = "all";
let searchQuery = "";
let activeInstanceId = null;
let toastTimer = null;

const params = new URLSearchParams(window.location.search);
const isPreviewMode = params.get("preview") === "true";

// Utilidades
function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getMcAvatar(username) {
  const clean = encodeURIComponent((username || "Steve").trim());
  return `https://mc-heads.net/avatar/${clean}/64`;
}

function getMcHead3D(username) {
  const clean = encodeURIComponent((username || "Steve").trim());
  return `https://mc-heads.net/head/${clean}/110`;
}

function showToast(message) {
  const toast = document.getElementById("toast");
  const msgEl = document.getElementById("toast-message");
  const progress = document.getElementById("toast-progress");

  msgEl.textContent = message;
  toast.classList.remove("hidden");

  progress.style.transition = "none";
  progress.style.width = "100%";
  requestAnimationFrame(() => {
    progress.style.transition = "width 3s linear";
    progress.style.width = "0%";
  });

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add("hidden");
  }, 3000);
}

function copyText(text, successMsg = "Copiado al portapapeles") {
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => showToast(successMsg));
}

// Carga y sincronización en vivo de instances.json
async function fetchInstances() {
  try {
    const res = await fetch(`./instances.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error("No se pudo leer instances.json");
    const data = await res.json();
    const list = Array.isArray(data.instancias) ? data.instancias : [];

    // Solo mostramos las que tienen mostrar: true (o todas si ?preview=true)
    const visibleList = list.filter((item) => item.mostrar === true || isPreviewMode);
    const currentHash = JSON.stringify(visibleList);

    if (currentHash !== lastDataHash) {
      lastDataHash = currentHash;
      allInstances = visibleList;
      updateLiveCounter();
      renderCurrentRoute();
    }
  } catch (err) {
    console.error("Error sincronizando instancias:", err);
  }
}

function updateLiveCounter() {
  const onlineCount = allInstances.filter((i) => i.online).length;
  const dot = document.querySelector("#live-summary .pulse-dot");
  const label = document.getElementById("live-count-text");

  if (onlineCount > 0) {
    dot.classList.remove("offline");
    label.textContent =
      onlineCount === 1 ? "1 Servidor En Vivo" : `${onlineCount} Servidores En Vivo`;
  } else {
    dot.classList.add("offline");
    label.textContent = "Sin servidores activos ahora";
  }
}

// Renderizado del Menú Principal (Grid)
function renderHub() {
  const grid = document.getElementById("instances-grid");
  const emptyState = document.getElementById("empty-state");

  const filtered = allInstances.filter((inst) => {
    const matchesFilter =
      currentFilter === "all" ||
      (currentFilter === "online" && inst.online) ||
      (currentFilter === "offline" && !inst.online);

    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      inst.nombre.toLowerCase().includes(q) ||
      (inst.host && inst.host.toLowerCase().includes(q)) ||
      (inst.descripcion_corta && inst.descripcion_corta.toLowerCase().includes(q));

    return matchesFilter && matchesSearch;
  });

  if (filtered.length === 0) {
    grid.innerHTML = "";
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");
  grid.innerHTML = filtered
    .map((inst) => {
      const statusClass = inst.online ? "online" : "offline";
      const statusText = inst.estado_texto || (inst.online ? "EN VIVO" : "OFFLINE");
      const actuales = inst.jugadores?.actuales ?? 0;
      const maximos = inst.jugadores?.maximos ?? 0;
      const accent = inst.accent_color || "#7c5cff";
      const hasIp = Boolean(inst.ip && inst.ip.trim());

      return `
        <article class="instance-card" style="--card-accent: ${escapeHtml(accent)}" data-id="${escapeHtml(inst.id)}">
          <div class="card-banner">
            <img src="${escapeHtml(inst.imagen || FALLBACK_BANNER)}" alt="${escapeHtml(inst.nombre)}" onerror="this.src='${FALLBACK_BANNER}'" />
            <span class="status-pill ${statusClass}">
              <span class="pulse-dot ${inst.online ? "" : "offline"}"></span>
              ${escapeHtml(statusText)}
            </span>
            <span class="players-pill">👥 ${actuales}/${maximos}</span>
          </div>

          <div class="card-body">
            <div class="card-icon-row">
              <img class="server-icon" src="${escapeHtml(inst.icono || FALLBACK_ICON)}" alt="Icono" onerror="this.src='${FALLBACK_ICON}'" />
              ${!inst.mostrar ? '<span class="preview-tag">OCULTO (PREVIEW)</span>' : ""}
            </div>

            <h2 class="card-title">${escapeHtml(inst.nombre)}</h2>
            <p class="card-desc">${escapeHtml(inst.descripcion_corta || "")}</p>

            <div class="card-tags">
              ${(inst.tags || []).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join("")}
            </div>

            <div class="ip-box" data-stop-nav="true">
              <span>${hasIp ? escapeHtml(inst.ip) : "IP oculta / Próximamente"}</span>
              ${
                hasIp
                  ? `<button class="copy-mini-btn" data-copy-ip="${escapeHtml(inst.ip)}">Copiar IP</button>`
                  : ""
              }
            </div>

            <div class="card-footer">
              <div class="host-chip">
                <img class="host-avatar" src="${getMcAvatar(inst.host)}" alt="${escapeHtml(inst.host)}" onerror="this.src='${getMcAvatar("Steve")}'" />
                <div class="host-info-mini">
                  <span class="host-label">Host</span>
                  <span class="host-name">${escapeHtml(inst.host || "ZyrAkaTV")}</span>
                </div>
              </div>
              <span class="open-label">Abrir instancia →</span>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

// Renderizado de Instancia en Pantalla Completa
function renderDetail(id) {
  const inst = allInstances.find((item) => item.id === id);
  if (!inst) {
    navigateToHub(true);
    return;
  }

  const container = document.getElementById("detail-container");
  const statusClass = inst.online ? "online" : "offline";
  const statusText = inst.estado_texto || (inst.online ? "EN VIVO" : "OFFLINE");
  const actuales = inst.jugadores?.actuales ?? 0;
  const maximos = inst.jugadores?.maximos ?? 0;
  const percent = maximos > 0 ? Math.min(100, Math.round((actuales / maximos) * 100)) : 0;
  const hasIp = Boolean(inst.ip && inst.ip.trim());

  const notesHtml =
    Array.isArray(inst.notas) && inst.notas.length > 0
      ? `
        <h3 class="detail-section-title">Información y Requisitos</h3>
        <ul class="notes-list">
          ${inst.notas.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}
        </ul>
      `
      : "";

  container.innerHTML = `
    <div class="detail-hero">
      <img class="detail-hero-bg" src="${escapeHtml(inst.imagen || FALLBACK_BANNER)}" alt="" onerror="this.src='${FALLBACK_BANNER}'" />
      <div class="detail-hero-content">
        <img class="detail-icon" src="${escapeHtml(inst.icono || FALLBACK_ICON)}" alt="Icono" onerror="this.src='${FALLBACK_ICON}'" />
        <div class="detail-title-group">
          <span class="status-pill ${statusClass}" style="position: static;">
            <span class="pulse-dot ${inst.online ? "" : "offline"}"></span>
            ${escapeHtml(statusText)}
          </span>
          <h1>${escapeHtml(inst.nombre)}</h1>
          <p class="detail-subtitle">${escapeHtml(inst.subtitulo || inst.descripcion_corta || "")}</p>
        </div>
      </div>
    </div>

    <div class="detail-body">
      <div>
        <h3 class="detail-section-title">Sobre esta actividad</h3>
        <p class="detail-description">${escapeHtml(inst.descripcion_completa || inst.descripcion_corta || "")}</p>
        ${notesHtml}
      </div>

      <aside class="sidebar-stack">
        <div class="panel-box">
          <h3 class="detail-section-title">Conexión al Servidor</h3>
          <button class="ip-hero-btn" id="detail-copy-ip" ${hasIp ? `data-ip="${escapeHtml(inst.ip)}"` : "disabled"}>
            <span>${hasIp ? escapeHtml(inst.ip) : "IP aún no disponible"}</span>
            <span>${hasIp ? "📋 Copiar" : "🔒"}</span>
          </button>

          <div class="meta-rows">
            <div class="meta-row">
              <span class="meta-key">Estado</span>
              <span class="meta-val" style="color: ${inst.online ? "#5aff9d" : "#fca5a5"}">
                ${inst.online ? "Online" : "Offline"}
              </span>
            </div>
            <div class="meta-row">
              <span class="meta-key">Versión</span>
              <span class="meta-val">${escapeHtml(inst.version || "Java 1.21+")}</span>
            </div>
            <div class="meta-row">
              <span class="meta-key">Cliente / Mods</span>
              <span class="meta-val">${escapeHtml(inst.modpack || "Vanilla")}</span>
            </div>
            <div class="meta-row" style="flex-direction: column; align-items: stretch;">
              <div style="display: flex; justify-content: space-between;">
                <span class="meta-key">Jugadores conectados</span>
                <span class="meta-val">${actuales} / ${maximos}</span>
              </div>
              <div class="player-bar-track">
                <div class="player-bar-fill" style="width: ${percent}%"></div>
              </div>
            </div>
          </div>
        </div>

        <div class="panel-box">
          <h3 class="detail-section-title">Anfitrión / Host</h3>
          <div class="host-showcase">
            <img class="host-head-3d" src="${getMcHead3D(inst.host)}" alt="${escapeHtml(inst.host)}" onerror="this.src='${getMcHead3D("Steve")}'" />
            <div>
              <div class="host-showcase-name">${escapeHtml(inst.host || "ZyrAkaTV")}</div>
              <div class="host-showcase-role">${escapeHtml(inst.host_rol || "Organizador")}</div>
            </div>
          </div>
          ${
            inst.discord_url
              ? `<a href="${escapeHtml(inst.discord_url)}" target="_blank" rel="noopener" class="btn-primary-link">Ir a la comunidad / Discord</a>`
              : ""
          }
        </div>
      </aside>
    </div>
  `;

  const copyBtn = document.getElementById("detail-copy-ip");
  if (copyBtn && hasIp) {
    copyBtn.addEventListener("click", () =>
      copyText(inst.ip, `IP copiada: ${inst.ip}`)
    );
  }
}

// Navegación SPA con soporte para URLs compartibles (?id=...)
function openInstance(id, pushHistory = true) {
  activeInstanceId = id;
  document.getElementById("hub-view").classList.add("hidden");
  document.getElementById("detail-view").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (pushHistory) {
    const url = new URL(window.location);
    url.searchParams.set("id", id);
    window.history.pushState({ id }, "", url);
  }

  renderDetail(id);
}

function navigateToHub(pushHistory = true) {
  activeInstanceId = null;
  document.getElementById("detail-view").classList.add("hidden");
  document.getElementById("hub-view").classList.remove("hidden");

  if (pushHistory) {
    const url = new URL(window.location);
    url.searchParams.delete("id");
    window.history.pushState({}, "", url);
  }

  renderHub();
}

function renderCurrentRoute() {
  const urlId = new URLSearchParams(window.location.search).get("id");
  if (urlId) {
    openInstance(urlId, false);
  } else {
    navigateToHub(false);
  }
}

// Eventos de interfaz
document.getElementById("instances-grid").addEventListener("click", (e) => {
  const copyBtn = e.target.closest("[data-copy-ip]");
  if (copyBtn) {
    e.stopPropagation();
    const ip = copyBtn.getAttribute("data-copy-ip");
    copyText(ip, `IP copiada: ${ip}`);
    return;
  }

  if (e.target.closest("[data-stop-nav]")) return;

  const card = e.target.closest(".instance-card");
  if (card) {
    openInstance(card.getAttribute("data-id"), true);
  }
});

document.getElementById("back-to-hub").addEventListener("click", () => {
  navigateToHub(true);
});

document.getElementById("brand-home").addEventListener("click", (e) => {
  e.preventDefault();
  navigateToHub(true);
});

document.getElementById("share-instance-btn").addEventListener("click", () => {
  copyText(window.location.href, "Enlace directo de la instancia copiado");
});

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentFilter = btn.dataset.filter;
    renderHub();
  });
});

document.getElementById("search-input").addEventListener("input", (e) => {
  searchQuery = e.target.value;
  renderHub();
});

window.addEventListener("popstate", () => {
  renderCurrentRoute();
});

// Arranque inicial
fetchInstances();
setInterval(fetchInstances, POLL_INTERVAL_MS);
