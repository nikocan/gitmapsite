(function (global) {
  "use strict";

  const PRESETS = [
    { id: "default", label: "Varsayılan NB3", imgDark: "brand/home/nb3-hero-dark.webp", imgLight: "brand/home/nb3-hero-light.webp" },
    { id: "prism", label: "Kozmik Prizma", imgDark: "brand/home/nb3-orb-prism.webp", imgLight: "brand/home/nb3-hero-light.webp" }
  ];

  function detectLightTheme() {
    return document.documentElement.getAttribute("data-spectrum") === "light";
  }

  function reducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  global.GitmappHome3D = function ({ React, html, Icon, api, toast, go }) {
    const { useState, useEffect, useRef } = React;

    function Home3DBackdrop({ auth }) {
      const [isLight, setIsLight] = useState(detectLightTheme);
      const [customScene, setCustomScene] = useState(() => {
        try { return localStorage.getItem("gm_nb3_scene") || ""; } catch { return ""; }
      });
      const [presetId, setPresetId] = useState("default");
      const [popOpen, setPopOpen] = useState(false);
      const [remixPrompt, setRemixPrompt] = useState("");
      const [busy, setBusy] = useState(false);

      const stageRef = useRef(null);
      const canvasRef = useRef(null);
      const pointerRef = useRef({ tx: 0, ty: 0, cx: 0, cy: 0 });

      useEffect(() => {
        const obs = new MutationObserver(() => setIsLight(detectLightTheme()));
        obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-spectrum", "data-theme"] });
        return () => obs.disconnect();
      }, []);

      // Interactive 3D perspective wave lattice + parallax motion
      useEffect(() => {
        const stage = stageRef.current;
        const canvas = canvasRef.current;
        if (!canvas || !stage) return;

        const hero = stage.closest(".home-reference-hero");
        const onMove = (e) => {
          if (reducedMotion() || !hero) return;
          const r = hero.getBoundingClientRect();
          if (!r.width || !r.height) return;
          const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
          const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
          pointerRef.current.tx = Math.max(-1, Math.min(1, nx));
          pointerRef.current.ty = Math.max(-1, Math.min(1, ny));
        };
        const onLeave = () => {
          pointerRef.current.tx = 0;
          pointerRef.current.ty = 0;
        };

        if (hero) {
          hero.addEventListener("pointermove", onMove, { passive: true });
          hero.addEventListener("pointerleave", onLeave, { passive: true });
        }

        const ctx = canvas.getContext("2d");
        if (!ctx) return () => {
          hero?.removeEventListener("pointermove", onMove);
          hero?.removeEventListener("pointerleave", onLeave);
        };

        let raf = 0;
        let lastTs = performance.now();
        let phase = 0;

        const resize = () => {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const w = Math.max(320, stage.clientWidth || 960);
          const h = Math.max(220, stage.clientHeight || 420);
          if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        const renderFrame = (ts) => {
          const reduce = reducedMotion();
          if (!document.hidden) {
            const dt = Math.min(0.05, Math.max(0.008, (ts - lastTs) / 1000));
            lastTs = ts;
            if (!reduce) phase += dt * 1.15;

            const p = pointerRef.current;
            p.cx += (p.tx - p.cx) * 0.08;
            p.cy += (p.ty - p.cy) * 0.08;
            if (!reduce) {
              stage.style.setProperty("--px", (p.cx * 12).toFixed(2) + "px");
              stage.style.setProperty("--py", (p.cy * 9).toFixed(2) + "px");
              stage.style.setProperty("--pr", (p.cx * 6).toFixed(2) + "deg");
            }

            resize();
            const w = stage.clientWidth || 960;
            const h = stage.clientHeight || 420;
            ctx.clearRect(0, 0, w, h);

            // Perspective 3D wave ribbon lattice
            const cols = w < 640 ? 18 : 28;
            const rows = 8;
            const fov = 460;
            const light = detectLightTheme();

            for (let r = 0; r < rows; r++) {
              const z = 80 + r * 58;
              const scale = fov / (fov + z);
              const baseY = h * 0.62 + (r - 3) * 24 * scale + p.cy * 14 * scale;
              ctx.beginPath();
              for (let c = 0; c <= cols; c++) {
                const u = c / cols;
                const xWorld = (u - 0.5) * w * 1.38 + p.cx * 26 * (1 - r / rows);
                const wave = Math.sin(u * Math.PI * 3.1 + phase + r * 0.55) * (20 - r * 1.6);
                const px = w * 0.5 + xWorld * scale;
                const py = baseY + wave * scale;
                if (c === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              }
              const alpha = (0.28 - r * 0.025).toFixed(3);
              ctx.strokeStyle = light
                ? `rgba(79, 70, 229, ${alpha})`
                : (r % 2 === 0 ? `rgba(125, 211, 252, ${alpha})` : `rgba(185, 147, 255, ${alpha})`);
              ctx.lineWidth = Math.max(0.8, 1.5 * scale);
              ctx.stroke();
            }

            // Luminous depth nodes
            for (let i = 0; i < 14; i++) {
              const angle = phase * 0.35 + i * 0.72;
              const z = 140 + ((i * 37) % 240);
              const scale = fov / (fov + z);
              const x = w * 0.5 + Math.cos(angle) * w * 0.38 * scale + p.cx * 18 * scale;
              const y = h * 0.42 + Math.sin(angle * 1.3) * h * 0.24 * scale + p.cy * 12 * scale;
              ctx.beginPath();
              ctx.arc(x, y, Math.max(1.2, 2.6 * scale), 0, Math.PI * 2);
              ctx.fillStyle = light ? "rgba(79, 70, 229, 0.25)" : "rgba(244, 250, 56, 0.34)";
              ctx.fill();
            }
          }
          if (!reduce) raf = requestAnimationFrame(renderFrame);
        };

        renderFrame(performance.now());
        const onResize = () => { if (reducedMotion()) renderFrame(performance.now()); };
        window.addEventListener("resize", onResize);

        return () => {
          cancelAnimationFrame(raf);
          window.removeEventListener("resize", onResize);
          hero?.removeEventListener("pointermove", onMove);
          hero?.removeEventListener("pointerleave", onLeave);
        };
      }, []);

      const activePreset = PRESETS.find(x => x.id === presetId) || PRESETS[0];
      const imgSrc = customScene || (isLight ? activePreset.imgLight : activePreset.imgDark);

      const generateNb3Scene = async (e) => {
        e.preventDefault();
        if (!auth?.user) {
          toast?.("Sahne remikslemek için hesabına giriş yap.");
          return;
        }
        if (!remixPrompt.trim() || busy) return;
        setBusy(true);
        try {
          const res = await api("POST", "/api/gemini/image", {
            model: "nano-banana-3",
            style: "spatial",
            aspectRatio: "16:9",
            prompt: "Futuristic luminous 3D glass ribbon waves architectural spatial hero backdrop, clean minimal center: " + remixPrompt.trim()
          });
          if (res?.imageDataUrl) {
            setCustomScene(res.imageDataUrl);
            try { localStorage.setItem("gm_nb3_scene", res.imageDataUrl); } catch { }
            toast?.("Nano Banana 3 sahnesi uygulandı ✓");
            setPopOpen(false);
          } else {
            toast?.("Görsel oluşturulamadı; ön tanımlı sahne korunuyor.");
          }
        } catch (err) {
          toast?.(err?.message || "Nano Banana 3 görsel üretimi şu an kullanılamıyor.");
        } finally {
          setBusy(false);
        }
      };

      const resetScene = () => {
        setCustomScene("");
        setPresetId("default");
        try { localStorage.removeItem("gm_nb3_scene"); } catch { }
        toast?.("Varsayılan Nano Banana 3 sahnesine dönüldü.");
      };

      return html`
        <div class="nb3-stage" ref=${stageRef} aria-hidden="true">
          <img class="nb3-bg-img" src=${imgSrc} alt="" />
          <div class="nb3-scrim"></div>
          <canvas class="nb3-canvas" ref=${canvasRef}></canvas>
          <img class="nb3-orb" src="brand/home/nb3-orb-prism.webp" alt="" />
        </div>
        <div class="nb3-customize-wrap">
          <button type="button" class="nb3-customize-btn" aria-label="Nano Banana 3 sahne özelleştir" aria-expanded=${popOpen} onClick=${() => setPopOpen(v => !v)}>
            <${Icon} n="sparkles" s=${13}/> <span>NB3 3B Sahne</span>
          </button>
          ${popOpen && html`<div class="nb3-popover" role="dialog" aria-label="Nano Banana 3 Sahne Özelleştir">
            <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style=${{ fontSize: "0.88rem" }}>Nano Banana 3 Arka Planı</strong>
              <button type="button" class="ib" aria-label="Sahne penceresini kapat" onClick=${() => setPopOpen(false)}><${Icon} n="x" s=${14}/></button>
            </div>
            <div style=${{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              ${PRESETS.map(p => html`
                <button type="button" key=${p.id} class=${"mail-preset-btn" + (presetId === p.id && !customScene ? " on" : "")} onClick=${() => { setCustomScene(""); setPresetId(p.id); }}>${p.label}</button>
              `)}
            </div>
            <form onSubmit=${generateNb3Scene} style=${{ display: "grid", gap: "6px" }}>
              <input class="in" aria-label="Nano Banana 3 sahne tarifi" placeholder="Sahne tarifi (ör. auroral aurora cam)" value=${remixPrompt} onInput=${e => setRemixPrompt(e.target.value)} />
              <div style=${{ display: "flex", gap: "6px" }}>
                <button type="submit" class="btn s" disabled=${busy || !remixPrompt.trim()}>${busy ? "Üretiliyor…" : "NB3 ile Oluştur"}</button>
                ${customScene && html`<button type="button" class="btn g s" onClick=${resetScene}>Sıfırla</button>`}
              </div>
            </form>
          </div>`}
        </div>
      `;
    }

    function HomeQuickDock({ go: navGo }) {
      const navigate = navGo || go;
      const cards = [
        { id: "posta", icon: "mail", title: "Posta Kutusu", desc: "Gmail & IMAP/SMTP kutun" },
        { id: "gunluk", icon: "radar", title: "Günlük Brifing", desc: "GitHub & ChatGPT özeti" },
        { id: "baglantilar", icon: "globe", title: "Google Workspace", desc: "Drive, Sheets & Takvim" },
        { id: "studio", icon: "sparkles", title: "Stüdyo", desc: "Fikrini anında ürüne çevir" }
      ];

      const onCardMove = (e) => {
        if (reducedMotion()) return;
        const el = e.currentTarget;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const x = ((e.clientX - r.left) / r.width - 0.5) * 2;
        const y = ((e.clientY - r.top) / r.height - 0.5) * 2;
        el.style.setProperty("--rx", (-y * 5).toFixed(2) + "deg");
        el.style.setProperty("--ry", (x * 6).toFixed(2) + "deg");
      };
      const onCardLeave = (e) => {
        e.currentTarget.style.setProperty("--rx", "0deg");
        e.currentTarget.style.setProperty("--ry", "0deg");
      };

      return html`<nav class="nb3-dock" aria-label="Hızlı erişim kartları">
        ${cards.map(c => html`
          <button type="button" key=${c.id} class="nb3-dock-card" onMouseMove=${onCardMove} onMouseLeave=${onCardLeave} onClick=${() => navigate?.(c.id)}>
            <span class="nb3-dock-top"><${Icon} n=${c.icon} s=${16}/><span>${c.title}</span></span>
            <span class="nb3-dock-sub">${c.desc}</span>
          </button>
        `)}
      </nav>`;
    }

    return { Home3DBackdrop, HomeQuickDock };
  };
})(window);
