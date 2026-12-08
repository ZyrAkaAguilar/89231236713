(function () {
    const cfg = window.REDIRECT_CONFIG || {};
    const targetUrl = cfg.url || "https://zyrisland.net/";
    const durationMs = Number(cfg.delayMs || 3200);

    if (cfg.brandColor) {
        document.documentElement.style.setProperty("--brand-color", cfg.brandColor);
    }
    if (cfg.brandGlow) {
        document.documentElement.style.setProperty("--brand-glow", cfg.brandGlow);
    }

    const app = document.getElementById("redirect-app");
    app.innerHTML = `
        <div class="stage-bg-media" aria-hidden="true"></div>
        <div class="bg-grid" aria-hidden="true"></div>
        <canvas id="redirect-particles" class="stage-particles" aria-hidden="true"></canvas>
        <div class="stage-radial-overlay" aria-hidden="true"></div>
        <div class="ambient-orb orb-left" aria-hidden="true"></div>
        <div class="ambient-orb orb-right" aria-hidden="true"></div>

        <main class="redirect-wrapper">
            <article class="redirect-card" id="redirect-card">
                <header class="card-brand-top">
                    <a href="https://zyrisland.net/" class="zyra-mini-brand" aria-label="Volver a ZyrAkaTV">
                        <img src="https://app.zyrisland.net/assets/icons/zyrakatv-ico.png" alt="Logo ZyrAkaTV">
                        <div class="zyra-mini-title">ZYRAKA<span>TV</span></div>
                    </a>
                    <span class="verified-pill">
                        <span class="verified-dot"></span>
                        ENLACE OFICIAL
                    </span>
                </header>

                <div class="portal-emblem-stage" aria-hidden="true">
                    <div class="orbit-ring-outer"></div>
                    <div class="orbit-ring-inner"></div>
                    <div class="platform-core-badge">
                        <i class="${cfg.iconClass || "fas fa-external-link-alt"}"></i>
                    </div>
                </div>

                <div class="redirect-eyebrow">CONECTANDO CON DESTINO EXTERNO</div>
                <h1 class="redirect-title">${cfg.platform || "ZyrAkaTV"}</h1>
                ${cfg.handle ? `<div class="redirect-handle">${cfg.handle}</div>` : ""}
                <p class="redirect-desc">${cfg.description || "Te estamos redirigiendo automáticamente a nuestro canal oficial."}</p>

                <div class="url-preview-box">
                    <div class="url-preview-left">
                        <i class="fas fa-link"></i>
                        <span class="url-preview-text" title="${targetUrl}">${targetUrl.replace(/^https?:\/\//, "")}</span>
                    </div>
                    <button type="button" class="btn-copy-url" id="btn-copy-dest">
                        <i class="fas fa-copy"></i> Copiar
                    </button>
                </div>

                <div class="progress-section">
                    <div class="progress-meta">
                        <span id="status-label">Redirigiendo automáticamente...</span>
                        <span class="countdown-highlight" id="countdown-text">${(durationMs / 1000).toFixed(1)}s</span>
                    </div>
                    <div class="progress-track">
                        <div class="progress-fill" id="progress-fill"></div>
                    </div>
                </div>

                <div class="action-buttons-row">
                    <a href="${targetUrl}" class="btn-go-now" id="btn-go-now">
                        <span>Abrir ahora</span>
                        <i class="fas fa-arrow-right"></i>
                    </a>
                    <button type="button" class="btn-pause-toggle" id="btn-pause-toggle">
                        <i class="fas fa-pause"></i>
                        <span>Pausar</span>
                    </button>
                </div>

                <footer class="card-footer-back">
                    <a href="https://zyrisland.net/"><i class="fas fa-arrow-left"></i> Volver a zyrisland.net</a>
                    <span>ZyrAkaTV™ 2026</span>
                </footer>
            </article>
        </main>

        <div id="toast" class="toast-banner" role="status" aria-live="polite">
            <i class="fas fa-check-circle"></i>
            <span id="toast-msg">Enlace copiado</span>
        </div>
    `;

    let toastTimer;
    function showToast(msg) {
        const toast = document.getElementById("toast");
        document.getElementById("toast-msg").textContent = msg;
        toast.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
    }

    document.getElementById("btn-copy-dest").addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(targetUrl);
            showToast("Enlace de destino copiado al portapapeles");
        } catch (e) {
            showToast("No se pudo copiar el enlace");
        }
    });

    const card = document.getElementById("redirect-card");
    if (card && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
        card.addEventListener("mousemove", (e) => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            card.style.setProperty("--mouse-x", `${x}px`);
            card.style.setProperty("--mouse-y", `${y}px`);

            const rotateY = ((x / rect.width) - 0.5) * 6;
            const rotateX = ((y / rect.height) - 0.5) * -6;
            card.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
        });

        card.addEventListener("mouseleave", () => {
            card.style.transform = "rotateX(0deg) rotateY(0deg)";
        });
    }

    let isPaused = false;
    let elapsedMs = 0;
    let lastTick = performance.now();
    let redirected = false;

    const fillEl = document.getElementById("progress-fill");
    const countEl = document.getElementById("countdown-text");
    const statusEl = document.getElementById("status-label");
    const pauseBtn = document.getElementById("btn-pause-toggle");

    pauseBtn.addEventListener("click", () => {
        isPaused = !isPaused;
        if (isPaused) {
            statusEl.textContent = "Redirección pausada";
            pauseBtn.innerHTML = `<i class="fas fa-play"></i><span>Reanudar</span>`;
        } else {
            lastTick = performance.now();
            statusEl.textContent = "Redirigiendo automáticamente...";
            pauseBtn.innerHTML = `<i class="fas fa-pause"></i><span>Pausar</span>`;
        }
    });

    function step(now) {
        if (redirected) return;
        const delta = now - lastTick;
        lastTick = now;

        if (!isPaused) {
            elapsedMs = Math.min(durationMs, elapsedMs + delta);
            const pct = (elapsedMs / durationMs) * 100;
            const remainingSec = Math.max(0, (durationMs - elapsedMs) / 1000);

            fillEl.style.width = `${pct}%`;
            countEl.textContent = `${remainingSec.toFixed(1)}s`;

            if (elapsedMs >= durationMs) {
                redirected = true;
                statusEl.textContent = "Abriendo destino...";
                window.location.replace(targetUrl);
                return;
            }
        }
        requestAnimationFrame(step);
    }
    requestAnimationFrame(step);

    const canvas = document.getElementById("redirect-particles");
    if (canvas && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const ctx = canvas.getContext("2d");
        let width = canvas.width = window.innerWidth;
        let height = canvas.height = window.innerHeight;
        const mouse = { x: -9999, y: -9999 };
        const particleColor = cfg.particleRgb || "204, 18, 36";

        window.addEventListener("resize", () => {
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
        }, { passive: true });

        window.addEventListener("mousemove", (e) => {
            mouse.x = e.clientX;
            mouse.y = e.clientY;
        }, { passive: true });

        const count = Math.min(36, Math.floor(width / 32));
        const particles = Array.from({ length: count }, () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            r: Math.random() * 2 + 0.8,
            vx: (Math.random() - 0.5) * 0.3,
            vy: -(Math.random() * 0.38 + 0.14),
            alpha: Math.random() * 0.45 + 0.18
        }));

        function animateParticles() {
            ctx.clearRect(0, 0, width, height);
            for (const p of particles) {
                const dx = p.x - mouse.x;
                const dy = p.y - mouse.y;
                const dist = Math.hypot(dx, dy);
                if (dist < 110 && dist > 0) {
                    const force = (110 - dist) / 110;
                    p.x += (dx / dist) * force * 1.3;
                    p.y += (dy / dist) * force * 1.3;
                }
                p.x += p.vx;
                p.y += p.vy;
                if (p.y < -10) { p.y = height + 10; p.x = Math.random() * width; }
                if (p.x < -10) p.x = width + 10;
                if (p.x > width + 10) p.x = -10;

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(${particleColor}, ${p.alpha})`;
                ctx.shadowBlur = 8;
                ctx.shadowColor = `rgba(${particleColor}, 0.75)`;
                ctx.fill();
            }
            requestAnimationFrame(animateParticles);
        }
        animateParticles();
    }
})();
