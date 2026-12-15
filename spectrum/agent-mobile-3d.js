/* Gitmapp v7.2.0 — Mobil 3B Reaktif Sahne, A2UI 3B Kart Destesi, İhtiyaç Sihirbazı,
 * Kurulumda Şekillenen Hazır Paketler ve OpenAI Kimlik Stüdyosu.
 * Sıfır harici bağımlılık: React 18 + htm ile çalışır.
 */
(function (root) {
  "use strict";

  const tl = (k) => ((Number(k) || 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";

  const ATMOSPHERE_PALETTE = {
    aurora: { c1: "#38bdf8", c2: "#818cf8", c3: "#c084fc", label: "Aurora" },
    safir: { c1: "#2563eb", c2: "#60a5fa", c3: "#0ea5e9", label: "Safir" },
    amber: { c1: "#f59e0b", c2: "#fb923c", c3: "#fde047", label: "Amber" },
    minimal: { c1: "#94a3b8", c2: "#cbd5e1", c3: "#64748b", label: "Minimal" }
  };

  function buildLocalMascotSvg(name, preset = "mascot3d", atmosphere = "aurora") {
    const pal = ATMOSPHERE_PALETTE[atmosphere] || ATMOSPHERE_PALETTE.aurora;
    const ch = String(name || "G").trim().charAt(0).toUpperCase() || "G";
    const safeChar = ch.replace(/[^A-Z0-9ÇĞİÖŞÜ]/gi, "") || "G";
    const rx = preset === "appicon" ? 116 : preset === "sticker" ? 140 : 256;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
      `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#090d18"/><stop offset="100%" stop-color="#172033"/></linearGradient>` +
      `<radialGradient id="orb" cx="38%" cy="32%" r="65%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/><stop offset="35%" stop-color="${pal.c1}"/><stop offset="75%" stop-color="${pal.c2}"/><stop offset="100%" stop-color="${pal.c3}" stop-opacity="0.75"/></radialGradient></defs>` +
      `<rect width="512" height="512" rx="${rx}" fill="url(#bg)"/>` +
      `<circle cx="256" cy="256" r="174" fill="none" stroke="${pal.c1}" stroke-opacity="0.28" stroke-width="4" stroke-dasharray="14 10"/>` +
      `<circle cx="256" cy="256" r="132" fill="url(#orb)"/>` +
      `<ellipse cx="222" cy="198" rx="46" ry="26" fill="#ffffff" fill-opacity="0.28" transform="rotate(-24 222 198)"/>` +
      `<text x="256" y="278" font-family="system-ui,-apple-system,sans-serif" font-size="112" font-weight="800" fill="#061224" text-anchor="middle">${safeChar}</text>` +
      `</svg>`;
    const bytes = new TextEncoder().encode(svg);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return "data:image/svg+xml;base64," + btoa(bin);
  }

  function reducedMotion() {
    try { return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches); }
    catch { return false; }
  }

  root.GitmappAgentMobile3D = function ({ React, html, Icon, api, toast, go }) {
    const { useState, useEffect, useRef } = React;

    // 1) Prosedürel 3B Akışkan Ses Küresi + Bağdaştırıcı Sinir Hatları
    function LivingOrbCanvas({ atmosphere = "aurora", mode = "idle", level = 0, connectors = {}, compact = false, avatarUrl = "" }) {
      const canvasRef = useRef(null);
      const [audioSnap, setAudioSnap] = useState(() => root.GitmappDotAudio?.getState?.() || { level: 0, listening: false, thinking: false, speaking: false });

      useEffect(() => {
        const unsub = root.GitmappDotAudio?.onChange?.((st) => setAudioSnap(st));
        return () => { if (typeof unsub === "function") unsub(); };
      }, []);

      const activeMode = audioSnap.listening ? "listening" : audioSnap.thinking ? "thinking" : audioSnap.speaking ? "speaking" : mode;
      const activeLevel = Math.max(Number(level) || 0, Number(audioSnap.level) || 0);

      useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const pal = ATMOSPHERE_PALETTE[atmosphere] || ATMOSPHERE_PALETTE.aurora;
        const nodes = [
          { key: "google", label: "Google", on: !!connectors?.google, angle: -2.4 },
          { key: "crm", label: "CRM", on: !!connectors?.crm, angle: -0.7 },
          { key: "erp", label: "ERP", on: !!connectors?.erp, angle: 0.7 },
          { key: "webPublish", label: "Web", on: !!connectors?.webPublish, angle: 2.4 }
        ];

        let raf = 0;
        let phase = 0;

        const drawFrame = (t) => {
          const w = canvas.width;
          const h = canvas.height;
          const cx = w * 0.5;
          const cy = h * 0.5;
          const baseR = Math.min(w, h) * (compact ? 0.27 : 0.25);
          const amp = activeMode === "listening" || activeMode === "speaking"
            ? Math.max(0.22, activeLevel)
            : activeMode === "thinking" ? 0.16 : 0.05;
          const r = baseR * (1 + Math.sin(t * 2.1) * 0.04 + amp * 0.18);

          ctx.clearRect(0, 0, w, h);

          // Bağlı servis düğümlerine akan ince sinir hatları
          const orbitRx = w * 0.36;
          const orbitRy = h * 0.33;
          nodes.forEach((nd, idx) => {
            const nx = cx + Math.cos(nd.angle + Math.sin(t * 0.4 + idx) * 0.04) * orbitRx;
            const ny = cy + Math.sin(nd.angle + Math.cos(t * 0.35 + idx) * 0.04) * orbitRy;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            const mx = (cx + nx) * 0.5 + Math.sin(t + idx) * 10;
            const my = (cy + ny) * 0.5 - 12;
            ctx.quadraticCurveTo(mx, my, nx, ny);
            ctx.strokeStyle = nd.on ? pal.c1 + "66" : "rgba(148,163,184,0.16)";
            ctx.lineWidth = nd.on ? 1.6 : 1;
            ctx.stroke();

            if (nd.on) {
              const p = (t * 0.55 + idx * 0.25) % 1;
              const px = (1 - p) * (1 - p) * cx + 2 * (1 - p) * p * mx + p * p * nx;
              const py = (1 - p) * (1 - p) * cy + 2 * (1 - p) * p * my + p * p * ny;
              ctx.beginPath();
              ctx.arc(px, py, 2.8, 0, Math.PI * 2);
              ctx.fillStyle = pal.c2;
              ctx.fill();
            }

            ctx.beginPath();
            ctx.arc(nx, ny, nd.on ? 5.5 : 4, 0, Math.PI * 2);
            ctx.fillStyle = nd.on ? pal.c1 : "rgba(148,163,184,0.35)";
            ctx.fill();

            ctx.font = "600 10.5px system-ui, -apple-system, sans-serif";
            ctx.fillStyle = nd.on ? "#e2e8f0" : "rgba(148,163,184,0.65)";
            ctx.textAlign = nx >= cx ? "left" : "right";
            ctx.fillText(nd.label, nx + (nx >= cx ? 9 : -9), ny + 3);
          });

          // Dış yörünge halkaları
          for (let ring = 0; ring < 2; ring++) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(t * (ring === 0 ? 0.32 : -0.24) + ring);
            ctx.scale(1.16 + amp * 0.14, 0.72);
            ctx.beginPath();
            ctx.arc(0, 0, r * (1.28 + ring * 0.16), 0, Math.PI * 2);
            ctx.strokeStyle = ring === 0 ? pal.c1 + "45" : pal.c3 + "35";
            ctx.lineWidth = 1.25;
            ctx.stroke();
            ctx.restore();
          }

          // Dış parıltı halesi
          const halo = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 1.65);
          halo.addColorStop(0, pal.c1 + "44");
          halo.addColorStop(0.55, pal.c2 + "1c");
          halo.addColorStop(1, "rgba(0,0,0,0)");
          ctx.beginPath();
          ctx.arc(cx, cy, r * 1.65, 0, Math.PI * 2);
          ctx.fillStyle = halo;
          ctx.fill();

          // Ana 3B cam küre gövdesi
          const grad = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.32, r * 0.1, cx, cy, r);
          grad.addColorStop(0, "#ffffffcc");
          grad.addColorStop(0.28, pal.c1);
          grad.addColorStop(0.72, pal.c2);
          grad.addColorStop(1, pal.c3 + "aa");
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();

          // İç akışkan dalga çizgileri
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
          ctx.clip();
          for (let wIdx = 0; wIdx < 2; wIdx++) {
            ctx.beginPath();
            for (let x = cx - r; x <= cx + r; x += 4) {
              const norm = (x - cx) / r;
              const wave = Math.sin(norm * 3.4 + t * (2.2 + wIdx) + wIdx) * (6 + amp * 16) * (1 - norm * norm);
              const y = cy + wave + (wIdx === 0 ? -4 : 6);
              if (x === cx - r) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = wIdx === 0 ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.28)";
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
          ctx.restore();
        };

        drawFrame(0.6);
        if (reducedMotion()) return undefined;

        const loop = () => {
          if (!document.hidden) {
            phase += 0.025;
            drawFrame(phase);
          }
          raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
      }, [atmosphere, activeMode, activeLevel, connectors?.google, connectors?.crm, connectors?.erp, connectors?.webPublish, compact]);

      return html`<div class=${"am3-canvas-wrap" + (compact ? " is-compact" : "")}>
        <canvas ref=${canvasRef} class="am3-canvas" width="380" height=${compact ? 210 : 240} aria-hidden="true"></canvas>
        ${avatarUrl && html`<div class="am3-avatar-badge" title="Ajan Görsel Kimliği"><img src=${avatarUrl} alt="Ajan avatarı"/></div>`}
      </div>`;
    }

    // 2) A2UI v1.0 Tekil Kart Çizici
    function A2UICardView({ card, onAction, onApprove, onReject, onToggleRecord }) {
      if (!card) return null;
      const isApproval = (card.type === "approval" && card.requiresApproval !== false) || !!card.requiresApproval;
      const badgeCls = "am3-card-badge" + (card.type === "approval" ? " is-warn" : card.type === "preview_publish" || card.type === "visual" ? " is-ok" : "");

      return html`<article class="am3-card" aria-label=${card.title || "Ajan Kartı"}>
        <div class="am3-card-head">
          <span class=${badgeCls}><${Icon} n=${card.type === "mail_summary" ? "mail" : card.type === "preview_publish" ? "rocket" : card.type === "approval" ? "shield" : card.type === "visual" ? "image" : "sparkles"} s=${12}/> ${card.badge || "A2UI"}</span>
          ${card.meta?.version && html`<span class="am3-card-badge">v${card.meta.version}</span>`}
        </div>

        <div>
          <h3>${card.title}</h3>
          ${card.subtitle && html`<p class="am3-card-sub">${card.subtitle}</p>`}
        </div>

        ${card.visual?.url && html`<div class="am3-visual-box">
          <img src=${card.visual.url} alt=${card.visual.alt || card.title}/>
          ${card.visual.caption && html`<div class="am3-visual-cap">${card.visual.caption}</div>`}
        </div>`}

        ${Array.isArray(card.kpis) && card.kpis.length > 0 && html`<div class="am3-kpis">
          ${card.kpis.map((k, idx) => html`<div key=${idx} class="am3-kpi"><small>${k.label}</small><strong>${k.value}</strong></div>`)}
        </div>`}

        ${Array.isArray(card.items) && card.items.length > 0 && html`<div class="am3-items">
          ${card.items.map((it, idx) => html`<div key=${it.id || idx} class="am3-item">
            <div class="am3-item-text">
              <b>${it.title}</b>
              ${(it.subtitle || it.amountKurus) && html`<small>${it.subtitle || ""}${it.amountKurus ? (it.subtitle ? " · " : "") + tl(it.amountKurus) : ""}</small>`}
            </div>
            ${it.id && onToggleRecord ? html`<button type="button" class=${"am3-btn " + (it.status === "tamamlandi" ? "success" : "ghost-dark")} onClick=${() => onToggleRecord(it)}>
              ${it.status === "tamamlandi" ? "Tamam ✓" : "Tamamla"}
            </button>` : it.badge ? html`<span class=${"am3-card-badge" + (it.tone === "warn" ? " is-warn" : it.tone === "ok" ? " is-ok" : "")}>${it.badge}</span>` : null}
          </div>`)}
        </div>`}

        ${isApproval && html`<div class="am3-card-actions" role="group" aria-label="İnsan onayı işlemleri">
          <button type="button" class="am3-btn success" onClick=${() => onApprove?.(card)}><${Icon} n="check" s=${14}/> ${card.type === "preview_publish" ? "Onayla ve Yayınla" : "Onayla"}</button>
          <button type="button" class="am3-btn danger" onClick=${() => onReject?.(card)}><${Icon} n="x" s=${14}/> ${card.type === "preview_publish" ? "Taslağı İptal Et" : "Reddet"}</button>
        </div>`}

        ${!isApproval && Array.isArray(card.actions) && card.actions.length > 0 && html`<div class="am3-card-actions">
          ${card.actions.map((act) => html`<button type="button" key=${act.id} class=${"am3-btn " + (act.tone === "primary" ? "primary" : "ghost-dark")} onClick=${() => onAction?.(act, card)}>
            ${act.label}
          </button>`)}
        </div>`}
      </article>`;
    }

    // 3) 3B Perspektifli Kart Destesi (Z1)
    function A2UICardDeck({ cards = [], activeIndex = 0, onSelect, onDismissToOrb, onAction, onApprove, onReject, onToggleRecord }) {
      const list = Array.isArray(cards) ? cards.filter(Boolean) : [];
      if (!list.length) return null;
      const idx = Math.max(0, Math.min(list.length - 1, activeIndex));
      const front = list[idx];
      const back1 = list.length > 1 ? list[(idx + 1) % list.length] : null;
      const back2 = list.length > 2 ? list[(idx + 2) % list.length] : null;

      return html`<section class="am3-deck" aria-label="A2UI 3B Kart Destesi">
        <div class="am3-deck-bar">
          <div style=${{ display: "flex", alignItems: "center", gap: "6px" }}>
            ${list.length > 1 && html`
              <button type="button" class="am3-btn ghost-dark" aria-label="Önceki kart" onClick=${() => onSelect?.((idx - 1 + list.length) % list.length)}><${Icon} n="arrowLeft" s=${14}/></button>
              <span style=${{ fontSize: "12px", color: "#cbd5e1", fontWeight: 600 }}>${idx + 1} / ${list.length}</span>
              <button type="button" class="am3-btn ghost-dark" aria-label="Sonraki kart" onClick=${() => onSelect?.((idx + 1) % list.length)}><${Icon} n="arrowRight" s=${14}/></button>
            `}
          </div>
          ${onDismissToOrb && html`<button type="button" class="am3-btn ghost-dark" onClick=${onDismissToOrb}><${Icon} n="minus" s=${14}/> Sade 3B Görünüme Dön</button>`}
        </div>
        <div class="am3-deck-stack" aria-live="polite">
          ${back2 && html`<div class="am3-card-back-2" aria-hidden="true">${back2.badge} · ${back2.title}</div>`}
          ${back1 && html`<div class="am3-card-back-1" aria-hidden="true">${back1.badge} · ${back1.title}</div>`}
          <${A2UICardView} card=${front} onAction=${onAction} onApprove=${onApprove} onReject=${onReject} onToggleRecord=${onToggleRecord}/>
        </div>
      </section>`;
    }

    // 4) OpenAI Karakter & İkon Stüdyosu
    function AgentImageStudio({ prompt, setPrompt, stylePreset, setStylePreset, avatarUrl, onGenerated, auth, openAuth, agentName = "Ajanım", atmosphere = "aurora" }) {
      const [model, setModel] = useState("auto");
      const [catalogue, setCatalogue] = useState(null);
      useEffect(() => {
        const controller = new AbortController(); setCatalogue(null); setModel("auto");
        if (auth?.user) api("GET", "/api/media/openai-image/models?provider=gitmapp", undefined, controller.signal)
          .then(result => { if (!controller.signal.aborted) setCatalogue(window.GitmappOpenAIWorkspace.imageCatalog(result)); })
          .catch(error => { if (!controller.signal.aborted) setCatalogue({ available: false, models: [], error: error.message }); });
        return () => controller.abort();
      }, [auth?.user?.id]);
      const [busy, setBusy] = useState(false);

      const PRESETS = [
        ["mascot3d", "3B Maskot"],
        ["sticker", "Rozet"],
        ["appicon", "Uygulama İkonu"],
        ["atmosphere", "Atmosfer"]
      ];

      const generateRemote = async () => {
        if (!auth?.user) { openAuth?.("OpenAI ile karakter görseli üretmek için giriş yap."); return; }
        const text = String(prompt || "").trim();
        if (text.length < 3) { toast?.("Görseli en az 3 karakterle tarif et."); return; }
        setBusy(true);
        try {
          const r = await api("POST", "/api/media/openai-image", {
            prompt: text, provider: "gitmapp",
            model,
            aspect: "1:1",
            style: stylePreset
          });
          const img = r?.images?.[0]?.data;
          if (img) {
            onGenerated?.(img, stylePreset);
            if (Number.isFinite(r.remainingCredits)) dispatchEvent(new CustomEvent("gm:credits", { detail: { credits: r.remainingCredits, spent: r.credits } }));
            toast?.(`${r.label || "OpenAI"} görseli hazır!`);
          }
        } catch (err) {
          toast?.(err.message || "Görsel üretilemedi; ücretsiz stilize maskot seçeneğini kullanabilirsin.");
        } finally {
          setBusy(false);
        }
      };

      const generateLocalMascot = () => {
        const svgUrl = buildLocalMascotSvg(agentName, stylePreset, atmosphere);
        onGenerated?.(svgUrl, stylePreset);
        toast?.("Özel 3B maskot simgesi oluşturuldu");
      };

      return html`<div class="am3-nb-box" aria-label="OpenAI Kimlik Stüdyosu">
        <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <b><${Icon} n="sparkles" s=${14}/> OpenAI Kimlik & İkon Stüdyosu</b>
          <select class="fs-select" style=${{ width: "auto", minHeight: "36px" }} aria-label="OpenAI görsel modeli" value=${model} onChange=${(e) => setModel(e.target.value)}>
            <option value="auto">Otomatik OpenAI modeli</option>
            ${(catalogue?.models || []).map(item => html`<option key=${item.id} value=${item.id}>${item.label || item.id}${Number.isFinite(item.credits) ? " · " + item.credits + " kredi" : ""}</option>`)}
          </select>
        </div>

        ${catalogue?.error && html`<p role="status">${catalogue.error}</p>`}
        <div class="am3-chip-row" role="group" aria-label="Görsel stil ön ayarı">
          ${PRESETS.map(([id, label]) => html`<button type="button" key=${id} class=${"am3-chip" + (stylePreset === id ? " on" : "")} onClick=${() => setStylePreset?.(id)}>${label}</button>`)}
        </div>

        <div class="am3-nb-preview">
          <div class="am3-nb-thumb">
            ${avatarUrl ? html`<img src=${avatarUrl} alt="Üretilen ajan kimliği"/>` : html`<${Icon} n="sparkles" s=${26}/>`}
          </div>
          <div style=${{ flex: 1, minWidth: "180px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <input class="fs-input" aria-label="OpenAI görsel tarifi" value=${prompt} onInput=${(e) => setPrompt?.(e.target.value)} placeholder="Örn. camgöbeği 3B küre maskot..."/>
            <div class="am3-chip-row">
              <button type="button" class="am3-btn primary" disabled=${busy || !catalogue?.available} onClick=${generateRemote}><${Icon} n="image" s=${14}/> ${busy ? "Üretiliyor…" : "OpenAI ile Üret"}</button>
              <button type="button" class="am3-btn" onClick=${generateLocalMascot}><${Icon} n="bolt" s=${14}/> Hızlı Stilize Maskot (Ücretsiz)</button>
            </div>
          </div>
        </div>
      </div>`;
    }

    // 5) 4 Adımlı İhtiyaç Belirleme Sihirbazı
    function AgentDiscoveryWizard({ catalog, auth, openAuth, onCreated, onCancel }) {
      const [step, setStep] = useState(1);
      const [goal, setGoal] = useState("");
      const [answers, setAnswers] = useState({ priority: "", rhythm: "sabah-aksam", tone: "enerjik" });
      const [plan, setPlan] = useState(null);
      const [name, setName] = useState("Kişisel Ajanım");
      const [roleTitle, setRoleTitle] = useState("Kişisel Yapay Zekâ Asistanı");
      const [persona, setPersona] = useState("");
      const [atmosphere, setAtmosphere] = useState("aurora");
      const [stylePreset, setStylePreset] = useState("mascot3d");
      const [avatarUrl, setAvatarUrl] = useState("");
      const [nanoPrompt, setNanoPrompt] = useState("Playful translucent 3D glowing AI orb mascot, studio rim light");
      const [connectors, setConnectors] = useState({ google: true, crm: true, erp: false, webPublish: true });
      const [busy, setBusy] = useState(false);

      const QUICK_GOALS = [
        "Müşteri CRM, teklif ve satış takibi",
        "Sipariş, stok ve günlük kâr özeti",
        "Yönetici e-posta özeti ve toplantı notları",
        "Kişisel odak planı ve günlük sesli koç",
        "OpenAI görselleri ve hızlı web sayfası"
      ];

      const runDiscover = async (nextGoal = goal, nextAnswers = answers) => {
        setBusy(true);
        try {
          const res = await api("POST", "/api/dot-factory/discover", { goal: nextGoal, answers: nextAnswers });
          setPlan(res);
          const rec = res.recommended || {};
          if (rec.name) setName(rec.name);
          if (rec.roleTitle) setRoleTitle(rec.roleTitle);
          if (rec.persona) setPersona(rec.persona);
          if (rec.atmosphere) setAtmosphere(rec.atmosphere);
          if (rec.stylePreset) setStylePreset(rec.stylePreset);
          if (rec.nanoPrompt) setNanoPrompt(rec.nanoPrompt);
          if (rec.connectors) setConnectors(rec.connectors);
        } catch (err) {
          toast?.(err.message);
        } finally {
          setBusy(false);
        }
      };

      useEffect(() => { runDiscover("", answers); }, []);

      const selectAnswer = (qid, val) => {
        const next = { ...answers, [qid]: val };
        setAnswers(next);
        runDiscover(goal, next);
      };

      const finishCreate = async () => {
        if (!auth?.user) { openAuth?.("Kişisel ajanını bulutta başlatmak için giriş yap."); return; }
        setBusy(true);
        try {
          const res = await api("POST", "/api/dot-factory/agents", {
            packId: plan?.recommended?.packId || undefined,
            name,
            roleTitle,
            persona,
            category: plan?.recommended?.category || "ozel",
            atmosphere,
            stylePreset,
            avatarUrl,
            voiceStyle: answers.tone,
            connectors,
            starterModules: plan?.recommended?.starterModules,
            onboardingDone: true
          });
          toast?.(`${res.agent.name} bulutta oluşturuldu!`);
          onCreated?.(res.agent);
        } catch (err) {
          toast?.(err.message);
        } finally {
          setBusy(false);
        }
      };

      const previewCard = {
        id: "wiz-prev",
        type: "briefing",
        badge: `${(ATMOSPHERE_PALETTE[atmosphere] || ATMOSPHERE_PALETTE.aurora).label} · Canlı Önizleme`,
        title: name || "Kişisel Ajanım",
        subtitle: plan?.summary || roleTitle,
        kpis: [
          { label: "Modül", value: String(plan?.recommended?.starterModules?.length || 2) },
          { label: "Bağlı Servis", value: String(Object.values(connectors).filter(Boolean).length) }
        ],
        items: (plan?.recommended?.starterModules || []).map((m) => ({ title: m.title, subtitle: m.description, badge: m.kind.toUpperCase(), tone: "info" }))
      };

      return html`<section class="am3-wizard" aria-label="4 Adımlı Kişisel Ajan Sihirbazı">
        <div class="am3-panel">
          <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <h2 style=${{ margin: 0, fontSize: "19px" }}>İhtiyacına Göre Kişisel Ajan Tasarla</h2>
            ${onCancel && html`<button type="button" class="am3-btn" onClick=${onCancel}>Kapat</button>`}
          </div>

          <div class="am3-step-pills" role="tablist" aria-label="Sihirbaz adımları">
            ${[[1, "1. İhtiyaç"], [2, "2. Karakter"], [3, "3. Bağdaştırıcı"], [4, "4. Sına & Başlat"]].map(([n, label]) => html`
              <button type="button" key=${n} role="tab" aria-selected=${step === n} class=${"am3-step-pill" + (step === n ? " on" : "")} onClick=${() => setStep(n)}>
                <span class="num">${n}</span><span>${label.slice(3)}</span>
              </button>
            `)}
          </div>

          ${step === 1 && html`
            <div class="fs-field">
              <label for="am3-goal-input">Ajanın senin için neyi otomatikleştirsin?</label>
              <textarea id="am3-goal-input" aria-label="Kişisel ajan ihtiyacını tarif et" class="fs-textarea" value=${goal} onInput=${(e) => setGoal(e.target.value)} placeholder="Örn. Butik pastanem için her akşam siparişleri ve eksik malzemeleri özetleyen enerjik bir ajan istiyorum..."></textarea>
            </div>
            <div class="am3-chip-row">
              ${QUICK_GOALS.map((qg) => html`<button type="button" key=${qg} class="am3-chip" onClick=${() => { setGoal(qg); runDiscover(qg, answers); }}>${qg}</button>`)}
            </div>
            <div>
              <button type="button" class="am3-btn primary" disabled=${busy} onClick=${() => runDiscover(goal, answers)}><${Icon} n="sparkles" s=${14}/> ${busy ? "Analiz ediliyor…" : "İhtiyacı Analiz Et"}</button>
            </div>
            ${plan?.questions?.length > 0 && html`<div style=${{ display: "flex", flexDirection: "column", gap: "12px" }}>
              ${plan.questions.map((q) => html`<div key=${q.id} style=${{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <b style=${{ fontSize: "13px" }}>${q.prompt}</b>
                <div class="am3-chip-row">
                  ${q.options.map((opt) => {
                    const val = typeof opt === "string" ? opt : opt.id;
                    const label = typeof opt === "string" ? opt : opt.label;
                    const on = answers[q.id] === val;
                    return html`<button type="button" key=${val} class=${"am3-chip" + (on ? " on" : "")} onClick=${() => selectAnswer(q.id, val)}>${label}</button>`;
                  })}
                </div>
              </div>`)}
            </div>`}
            <div style=${{ display: "flex", justifyContent: "flex-end" }}>
              <button type="button" class="am3-btn primary" onClick=${() => setStep(2)}>Devam Et: Karakter & OpenAI →</button>
            </div>
          `}

          ${step === 2 && html`
            <div class="fs-grid2">
              <div class="fs-field"><label for="am3-wiz-name">Ajan Adı</label><input id="am3-wiz-name" aria-label="Ajan adı" class="fs-input" value=${name} onInput=${(e) => setName(e.target.value)}/></div>
              <div class="fs-field"><label for="am3-wiz-role">Görev Unvanı</label><input id="am3-wiz-role" aria-label="Görev unvanı" class="fs-input" value=${roleTitle} onInput=${(e) => setRoleTitle(e.target.value)}/></div>
              <div class="fs-field"><label for="am3-wiz-tone">Ses ve Konuşma Tonu</label><select id="am3-wiz-tone" aria-label="Ses ve konuşma tonu" class="fs-select" value=${answers.tone} onChange=${(e) => selectAnswer("tone", e.target.value)}>
                <option value="enerjik">Samimi & Enerjik</option>
                <option value="yonetici">Kısa & Yönetici Netliği</option>
                <option value="sakin">Sakin & Rehber</option>
                <option value="yaratici">Yaratıcı & İlham Veren</option>
              </select></div>
            </div>
            <div class="fs-field">
              <label>3B Canlı Atmosfer</label>
              <div class="am3-atmo-row">
                ${(catalog?.atmospheres || Object.entries(ATMOSPHERE_PALETTE).map(([id, v]) => ({ id, name: v.label, colors: [v.c1, v.c2] }))).map((at) => html`
                  <button type="button" key=${at.id} class=${"am3-atmo-dot" + (atmosphere === at.id ? " on" : "")} onClick=${() => setAtmosphere(at.id)}>
                    <span class="am3-atmo-orb" style=${{ background: `linear-gradient(135deg, ${at.colors[0]}, ${at.colors[1]})` }}></span>
                    <span>${at.name}</span>
                  </button>
                `)}
              </div>
            </div>
            <${AgentImageStudio} prompt=${nanoPrompt} setPrompt=${setNanoPrompt} stylePreset=${stylePreset} setStylePreset=${setStylePreset} avatarUrl=${avatarUrl} onGenerated=${(url) => setAvatarUrl(url)} auth=${auth} openAuth=${openAuth} agentName=${name} atmosphere=${atmosphere}/>
            <div style=${{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
              <button type="button" class="am3-btn" onClick=${() => setStep(1)}>← Geri</button>
              <button type="button" class="am3-btn primary" onClick=${() => setStep(3)}>Devam Et: Bağdaştırıcılar →</button>
            </div>
          `}

          ${step === 3 && html`
            <b style=${{ fontSize: "14px" }}>Otomatik Bağdaştırıcılar</b>
            <div class="am3-conn-list">
              ${[
                ["google", "Google (Gmail, Takvim, Drive)", "E-postaları özetler, toplantıları ve dosyaları bağlar"],
                ["crm", "CRM & Müşteri Takibi", "Fırsatları, görüşme notlarını ve teklifleri yönetir"],
                ["erp", "ERP & Nakit Akışı", "Gelir, gider, tahsilat ve stok hareketlerini izler"],
                ["webPublish", "Anlık Web Yayın & Önizleme", "Sorun anında web/teklif sayfası taslağı üretir (onaylı)"]
              ].map(([k, label, desc]) => html`<label key=${k} class="am3-conn-row">
                <div><b style=${{ display: "block", fontSize: "13.5px" }}>${label}</b><small style=${{ color: "var(--muted)", fontSize: "12px" }}>${desc}</small></div>
                <input type="checkbox" aria-label=${label} checked=${!!connectors[k]} onChange=${(e) => setConnectors({ ...connectors, [k]: e.target.checked })}/>
              </label>`)}
            </div>
            <div class="am3-nb-box">
              <b>Kilitli Güvenlik Kalkanı</b>
              <small style=${{ color: "var(--muted)" }}>Dışarıya e-posta gönderme, ödeme/havale, veri silme ve canlı web yayını her zaman senin tek dokunuş onayını bekler.</small>
            </div>
            <div style=${{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
              <button type="button" class="am3-btn" onClick=${() => setStep(2)}>← Geri</button>
              <button type="button" class="am3-btn primary" onClick=${() => setStep(4)}>Devam Et: Canlı Sınama →</button>
            </div>
          `}

          ${step === 4 && html`
            <b>Her Şey Hazır · Canlı Özeti Onayla</b>
            <p style=${{ margin: 0, color: "var(--muted)", fontSize: "13.5px" }}>
              “${name}” ${plan?.recommended?.starterModules?.length || 1} başlangıç modülü, ${(ATMOSPHERE_PALETTE[atmosphere] || ATMOSPHERE_PALETTE.aurora).label} 3B atmosferi ve seçtiğin bağdaştırıcılarla oluşturulacak.
            </p>
            <div style=${{ display: "flex", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
              <button type="button" class="am3-btn" onClick=${() => setStep(3)}>← Geri</button>
              <button type="button" class="am3-btn primary" disabled=${busy} onClick=${finishCreate}><${Icon} n="rocket" s=${15}/> ${busy ? "Oluşturuluyor…" : "Kişisel Ajanımı Başlat"}</button>
            </div>
          `}
        </div>

        <aside class="am3-phone-shell" aria-label="Canlı 3B Ajan Önizlemesi">
          <div class="am3-stage" data-atmosphere=${atmosphere}>
            <div class="am3-top-row">
              <span class="am3-top-pill"><span class="am3-live-dot"></span> Canlı Önizleme · ${plan?.domainLabel || "Kişisel"}</span>
            </div>
            <${LivingOrbCanvas} atmosphere=${atmosphere} mode="idle" connectors=${connectors} compact=${true} avatarUrl=${avatarUrl}/>
            <${A2UICardView} card=${previewCard}/>
          </div>
        </aside>
      </section>`;
    }

    // 6) Hazır Paket İndir & Kurulumda Şekillenme Sihirbazı
    function AdaptivePackInstaller({ pack, catalog, auth, openAuth, onClose, onInstalled }) {
      const [step, setStep] = useState(1);
      const [name, setName] = useState(pack?.name || "Kişisel Ajanım");
      const [atmosphere, setAtmosphere] = useState(pack?.atmosphere || "aurora");
      const [connectors, setConnectors] = useState(pack?.connectors || { google: true, crm: true, erp: false, webPublish: false });
      const [stylePreset, setStylePreset] = useState(pack?.stylePreset || "mascot3d");
      const [avatarUrl, setAvatarUrl] = useState("");
      const [nanoPrompt, setNanoPrompt] = useState(pack?.nanoPrompt || "Translucent 3D glowing AI orb mascot");
      const [busy, setBusy] = useState(false);

      if (!pack) return null;

      const finishInstall = async () => {
        if (!auth?.user) { openAuth?.("Paketi kurup şekillendirmek için giriş yap."); return; }
        setBusy(true);
        try {
          const res = await api("POST", "/api/dot-factory/agents", {
            packId: pack.id,
            name,
            atmosphere,
            stylePreset,
            avatarUrl,
            connectors,
            onboardingDone: true
          });
          toast?.(`${res.agent.name} kuruldu ve şekillendi!`);
          onInstalled?.(res.agent);
        } catch (err) {
          toast?.(err.message);
        } finally {
          setBusy(false);
        }
      };

      return html`<div class="am3-installer-backdrop" role="presentation" onClick=${onClose}>
        <div class="am3-installer-dialog" role="dialog" aria-modal="true" aria-label="Kurulumda Şekillenen Ajan" onClick=${(e) => e.stopPropagation()}>
          <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
            <div>
              <span class="fs-badge info">Kurulum · Adım ${step} / 3</span>
              <h2 style=${{ margin: "6px 0 0", fontSize: "19px" }}>Ajanın Şekilleniyor</h2>
            </div>
            <button type="button" class="am3-btn" aria-label="Kurulumu kapat" onClick=${onClose}><${Icon} n="x" s=${15}/></button>
          </div>

          ${step === 1 && html`
            <div class="am3-phone-shell">
              <div class="am3-stage" data-atmosphere=${atmosphere} style=${{ minHeight: "220px" }}>
                <div class="am3-top-row"><span class="am3-top-pill"><span class="am3-live-dot is-listening"></span> ${pack.name}</span></div>
                <${LivingOrbCanvas} atmosphere=${atmosphere} mode="listening" connectors=${connectors} compact=${true} avatarUrl=${avatarUrl}/>
              </div>
            </div>
            <div class="fs-field"><label for="am3-inst-name">Ajanının Adı</label><input id="am3-inst-name" aria-label="Kurulacak ajan adı" class="fs-input" value=${name} onInput=${(e) => setName(e.target.value)}/></div>
            <div class="am3-atmo-row">
              ${(catalog?.atmospheres || Object.entries(ATMOSPHERE_PALETTE).map(([id, v]) => ({ id, name: v.label, colors: [v.c1, v.c2] }))).map((at) => html`
                <button type="button" key=${at.id} class=${"am3-atmo-dot" + (atmosphere === at.id ? " on" : "")} onClick=${() => setAtmosphere(at.id)}>
                  <span class="am3-atmo-orb" style=${{ background: `linear-gradient(135deg, ${at.colors[0]}, ${at.colors[1]})` }}></span>
                  <span>${at.name}</span>
                </button>
              `)}
            </div>
            <button type="button" class="am3-btn primary" onClick=${() => setStep(2)}>Devam Et: Otomatik Bağdaştırıcılar →</button>
          `}

          ${step === 2 && html`
            <b>Otomatik Bağdaştırıcılar</b>
            <p style=${{ margin: 0, color: "var(--muted)", fontSize: "13px" }}>Seçtiğin servisler kurulum tamamlanır tamamlanmaz ajanın modülleriyle otomatik eşleşir.</p>
            <div class="am3-conn-list">
              ${[
                ["google", "Google (Gmail, Takvim, Drive)", "Bağlandı / OAuth hazır"],
                ["crm", "CRM & Müşteri Takibi", "Otomatik Modül Kurulur"],
                ["erp", "ERP & Nakit Akışı", "Hazır"],
                ["webPublish", "Anlık Web Yayın & Önizleme", "Onaylı Yayın Hattı"]
              ].map(([k, label, tag]) => html`<label key=${k} class="am3-conn-row">
                <div><b style=${{ display: "block", fontSize: "13.5px" }}>${label}</b><small style=${{ color: "var(--muted)", fontSize: "12px" }}>${tag}</small></div>
                <input type="checkbox" aria-label=${label} checked=${!!connectors[k]} onChange=${(e) => setConnectors({ ...connectors, [k]: e.target.checked })}/>
              </label>`)}
            </div>
            <div style=${{ display: "flex", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
              <button type="button" class="am3-btn" onClick=${() => setStep(1)}>← Geri</button>
              <button type="button" class="am3-btn" onClick=${() => { onClose?.(); go?.("baglantilar"); }}><${Icon} n="plug" s=${14}/> Google Bağlantılarını Aç</button>
              <button type="button" class="am3-btn primary" onClick=${() => setStep(3)}>Devam Et: Kimlik & Başlat →</button>
            </div>
          `}

          ${step === 3 && html`
            <${AgentImageStudio} prompt=${nanoPrompt} setPrompt=${setNanoPrompt} stylePreset=${stylePreset} setStylePreset=${setStylePreset} avatarUrl=${avatarUrl} onGenerated=${(url) => setAvatarUrl(url)} auth=${auth} openAuth=${openAuth} agentName=${name} atmosphere=${atmosphere}/>
            <div style=${{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
              <button type="button" class="am3-btn" onClick=${() => setStep(2)}>← Geri</button>
              <button type="button" class="am3-btn primary" disabled=${busy} onClick=${finishInstall}><${Icon} n="rocket" s=${15}/> ${busy ? "Kuruluyor…" : "Ajanımı Başlat"}</button>
            </div>
          `}
        </div>
      </div>`;
    }

    // 7) Girişsiz Canlı 3B Tanıtım Simülatörü
    function InteractiveMobilePromoDemo({ catalog, onPickPack, onStartWizard }) {
      const packs = catalog?.packs || [];
      const [atmo, setAtmo] = useState("aurora");
      const [scenarioIdx, setScenarioIdx] = useState(0);
      const [cardIdx, setCardIdx] = useState(0);
      const [orbMode, setOrbMode] = useState("listening");
      const [showCards, setShowCards] = useState(true);

      const SCENARIOS = [
        {
          cmd: "Sabah maillerimi ve CRM fırsatlarımı özetle",
          packId: "yonetici-mail",
          connectors: { google: true, crm: true, erp: false, webPublish: false },
          cards: [
            packs[0]?.demoCards?.[0] || {
              id: "pr-1", type: "mail_summary", badge: "Sabah Özeti · CRM & Gmail", title: "Bugünün Öncelikleri",
              subtitle: "4 yeni fırsat ve 1 acil müşteri maili hazır.",
              kpis: [{ label: "Yeni Fırsat", value: "4" }, { label: "Teklif Hacmi", value: "68.500 ₺" }],
              items: [{ title: "Acil: Anadolu Klinik Sözleşme Onayı", subtitle: "Ön sipariş detayı bekliyor", badge: "Acil", tone: "warn" }]
            },
            { id: "pr-1b", type: "note", badge: "Notlar", title: "Toplantı Kararları", subtitle: "Saat 14:30 ürün sunumu hazırlanacak." }
          ]
        },
        {
          cmd: "Yeni ürünüm için OpenAI görseli ve teklif sayfası hazırla",
          packId: "kreator-web",
          connectors: { google: true, crm: true, erp: false, webPublish: true },
          cards: [
            {
              id: "pr-2", type: "preview_publish", badge: "OpenAI × Anlık Web", title: "Yeni Ürün Lansman & Teklif Sayfası",
              subtitle: "Görsel üretildi, mobil uyumlu sayfa ve talep formu bağlandı.",
              visual: { url: "brand/ecosystem/dot-ecosystem-hero.jpg", alt: "OpenAI Örnek Ürün Görseli", caption: "OpenAI görseli otomatik yerleştirildi" },
              kpis: [{ label: "Mobil Uyum", value: "100%" }, { label: "Yayın", value: "Onay Bekliyor" }],
              requiresApproval: true
            }
          ]
        },
        {
          cmd: "Google Takvim ve ERP giderlerimi otomatik bağla",
          packId: "kobi-crm-erp",
          connectors: { google: true, crm: true, erp: true, webPublish: true },
          cards: [
            {
              id: "pr-3", type: "connector_setup", badge: "Otomatik Bağdaştırıcılar", title: "4 Sistem Canlı Senkronda",
              subtitle: "Google Workspace, CRM ve ERP gider takibi aktif.",
              items: [
                { title: "Google (Gmail, Takvim, Drive)", subtitle: "Otomatik sabah brifingi bağlı", badge: "Bağlı", tone: "ok" },
                { title: "ERP Nakit Akışı & CRM", subtitle: "Sesle kayıt + anlık KPI hazır", badge: "Hazır", tone: "info" }
              ]
            }
          ]
        },
        {
          cmd: "Proaktif öneri ve akıllı not kartını aç",
          packId: "kisisel-koc",
          connectors: { google: true, crm: false, erp: false, webPublish: false },
          cards: [
            {
              id: "pr-4", type: "suggestion", badge: "Proaktif Öneri", title: "Tekrarlayan Görevleri Otomatikleştirelim mi?",
              subtitle: "Haftalık rapor notlarını her Cuma 17:00’de otomatik özetleyebilirim.",
              items: [{ title: "Cuma 17:00 otomatik özet kuralı önerisi", badge: "Hazır", tone: "info" }],
              actions: [{ id: "try", label: "Sihirbazla Kur", kind: "command", tone: "primary" }]
            }
          ]
        }
      ];

      const cur = SCENARIOS[scenarioIdx] || SCENARIOS[0];
      const matchedPack = packs.find((p) => p.id === cur.packId) || packs[0];

      return html`<section class="am3-promo" aria-label="Canlı 3B Mobil Kişisel Ajan Simülatörü">
        <div style=${{ display: "flex", flexDirection: "column", gap: "12px", minWidth: 0 }}>
          <span class="fs-badge info">Google Ajanları × Gitmapp 3B Mobil Deneyimi</span>
          <h2 style=${{ margin: 0, fontSize: "clamp(20px, 2.4vw, 26px)", lineHeight: 1.2 }}>Sesle Konuş, 3B Kartlar Aksın, Tek Dokunuşla Kur</h2>
          <p style=${{ margin: 0, color: "var(--muted)", fontSize: "14px", lineHeight: 1.55 }}>
            Aşağıdaki canlı senaryolardan birine dokun: 3B reaktif kürenin sese, bağdaştırıcılara ve A2UI kart destesine nasıl anında tepki verdiğini dene.
          </p>

          <div class="am3-chip-row" role="group" aria-label="Canlı örnek komutlar">
            ${SCENARIOS.map((sc, i) => html`
              <button type="button" key=${sc.cmd} class=${"am3-chip" + (scenarioIdx === i ? " on" : "")} onClick=${() => { setScenarioIdx(i); setCardIdx(0); setShowCards(true); setOrbMode("speaking"); }}>
                “${sc.cmd}”
              </button>
            `)}
          </div>

          <div style=${{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <small style=${{ color: "var(--muted)", fontWeight: 600 }}>3B Atmosfer:</small>
            ${Object.entries(ATMOSPHERE_PALETTE).map(([id, p]) => html`
              <button type="button" key=${id} class=${"am3-chip" + (atmo === id ? " on" : "")} onClick=${() => setAtmo(id)}>${p.label}</button>
            `)}
          </div>

          <div class="fs-actions">
            ${matchedPack && onPickPack && html`<button type="button" class="am3-btn primary" onClick=${() => onPickPack(matchedPack)}><${Icon} n="download" s=${15}/> Bu Ajanı İndir & Şekillendir</button>`}
            ${onStartWizard && html`<button type="button" class="am3-btn" onClick=${onStartWizard}><${Icon} n="sparkles" s=${15}/> İhtiyaç Sihirbazıyla Sıfırdan Kur</button>`}
          </div>
        </div>

        <div class="am3-phone-shell">
          <div class="am3-stage" data-atmosphere=${atmo}>
            <div class="am3-top-row">
              <span class="am3-top-pill"><span class=${"am3-live-dot " + (orbMode === "listening" ? "is-listening" : "is-thinking")}></span> Bulut Aktif · ${cur.connectors.google ? "Google Bağlı" : "Hazır"}</span>
            </div>
            <button type="button" class="am3-proactive-pill" onClick=${() => setShowCards(true)}>
              <span><${Icon} n="sparkles" s=${13}/> 3 yeni sinyal ve 1 proaktif öneri hazır</span>
              <span>Aç</span>
            </button>
            <${LivingOrbCanvas} atmosphere=${atmo} mode=${orbMode} level=${0.32} connectors=${cur.connectors} compact=${showCards}/>
            ${showCards && html`<${A2UICardDeck} cards=${cur.cards} activeIndex=${cardIdx} onSelect=${setCardIdx} onDismissToOrb=${() => setShowCards(false)} onAction=${() => onStartWizard?.()} onApprove=${() => toast?.("Demo onayı simüle edildi — kendi ajanında gerçek yayın/işlem onaylanır")} onReject=${() => toast?.("İşlem iptal edildi")}/>`}
            <div class="am3-dock">
              <button type="button" class="am3-dock-btn" aria-label="Örnek görsel senaryosu" onClick=${() => { setScenarioIdx(1); setCardIdx(0); setShowCards(true); }}><${Icon} n="camera" s=${16}/></button>
              <button type="button" class=${"am3-orb-btn" + (orbMode === "listening" ? " is-live" : "")} aria-label="Canlı ses modunu değiştir" onClick=${() => setOrbMode((m) => m === "listening" ? "thinking" : "listening")}><${Icon} n="mic" s=${20}/></button>
              <button type="button" class="am3-dock-btn" aria-label="Kart destesini aç veya gizle" onClick=${() => setShowCards((v) => !v)}><${Icon} n="layers" s=${16}/></button>
            </div>
          </div>
        </div>
      </section>`;
    }

    return {
      ATMOSPHERE_PALETTE,
      buildLocalMascotSvg,
      LivingOrbCanvas,
      A2UICardView,
      A2UICardDeck,
      AgentImageStudio,
      AgentDiscoveryWizard,
      AdaptivePackInstaller,
      InteractiveMobilePromoDemo
    };
  };
})(typeof window !== "undefined" ? window : globalThis);
