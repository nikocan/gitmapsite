/* Gitmapp v6.73.0 — Antigravity Bağlam-Duyarlı Akış Zekâsı (Stream Intelligence)
 * Uygulama, Web Sitesi, Oyun, Sohbet, Plan, Kod İnceleme ve Ajan akışlarında
 * yalnız gerçek SSE olayları ve gelen akış sinyallerinden üretilen şeffaf mühendislik görünümü.
 */
window.GitmappStreamIntelligence = function ({ React, html, Icon, clTime, prettyModel, studioCount, studioStage, studioStatus, studioFailed }) {

  const CONTEXT_PROFILES = {
    app: {
      id: "app",
      badge: "Uygulama",
      icon: "phone",
      accent: "app",
      titleBuild: "Uygulama üretiliyor",
      titleUpdate: "Uygulama güncelleniyor",
      steps: [
        { id: "scope", label: "Kapsam & mimari", icon: "sparkles" },
        { id: "structure", label: "Ekran & bileşenler", icon: "layout" },
        { id: "styles", label: "Tema & mobil uyum", icon: "palette" },
        { id: "scripts", label: "Durum & etkileşim", icon: "code" },
        { id: "verify", label: "Önizleme doğrulama", icon: "shield" },
      ],
    },
    site: {
      id: "site",
      badge: "Web Sitesi",
      icon: "globe",
      accent: "site",
      titleBuild: "Web sitesi tasarlanıyor",
      titleUpdate: "Web sayfası güncelleniyor",
      steps: [
        { id: "scope", label: "Marka & hedef", icon: "sparkles" },
        { id: "structure", label: "Bölüm & SEO iskeleti", icon: "layout" },
        { id: "styles", label: "Tipografi & ızgara", icon: "palette" },
        { id: "scripts", label: "Form & hareketler", icon: "code" },
        { id: "verify", label: "Canlı site önizlemesi", icon: "eye" },
      ],
    },
    game: {
      id: "game",
      badge: "Oyun",
      icon: "rocket",
      accent: "game",
      titleBuild: "Oyun sahnesi geliştiriliyor",
      titleUpdate: "Oyun güncelleniyor",
      steps: [
        { id: "scope", label: "Mekanik & kurallar", icon: "sparkles" },
        { id: "structure", label: "Sahne & HUD", icon: "layout" },
        { id: "styles", label: "Görsel efektler", icon: "palette" },
        { id: "scripts", label: "Oyun döngüsü & skor", icon: "code" },
        { id: "verify", label: "Oynanabilir sahne", icon: "play" },
      ],
    },
    plan: {
      id: "plan",
      badge: "Mimari Plan",
      icon: "compass",
      accent: "plan",
      titleBuild: "Yapım planı kurgulanıyor",
      titleUpdate: "Plan güncelleniyor",
      steps: [
        { id: "scope", label: "Proje & hedef analizi", icon: "search" },
        { id: "decisions", label: "Tasarım kararları", icon: "compass" },
        { id: "ready", label: "Onaylanabilir adımlar", icon: "list" },
      ],
    },
    review: {
      id: "review",
      badge: "Kod İnceleme",
      icon: "shield",
      accent: "review",
      titleBuild: "Kaynak kod denetleniyor",
      titleUpdate: "Kaynak kod denetleniyor",
      steps: [
        { id: "scan", label: "HTML/CSS/JS tarama", icon: "search" },
        { id: "audit", label: "Hata & erişilebilirlik", icon: "shield" },
        { id: "fix", label: "Düzeltme sentezi", icon: "check" },
      ],
    },
    agent: {
      id: "agent",
      badge: "Ajan Akışı",
      icon: "list",
      accent: "agent",
      titleBuild: "Görev adımları çıkarılıyor",
      titleUpdate: "Görev adımları çıkarılıyor",
      steps: [
        { id: "scope", label: "Kapsam ayrıştırma", icon: "search" },
        { id: "order", label: "Öncelik & sıra", icon: "list" },
        { id: "ready", label: "Onaya hazırlık", icon: "check" },
      ],
    },
    chat: {
      id: "chat",
      badge: "Sohbet",
      icon: "chat",
      accent: "chat",
      titleBuild: "Yanıt hazırlanıyor",
      titleUpdate: "Yanıt hazırlanıyor",
      steps: [],
    },
  };

  function resolveProfile(log) {
    const kind = log?.kind || "build";
    if (kind === "chat") return CONTEXT_PROFILES.chat;
    if (kind === "plan") return CONTEXT_PROFILES.plan;
    if (kind === "review") return CONTEXT_PROFILES.review;
    if (kind === "agent") return CONTEXT_PROFILES.agent;
    const tur = log?.req?.tur || "app";
    return CONTEXT_PROFILES[tur] || CONTEXT_PROFILES.app;
  }

  function detectLiveSignals(profileId, liveText, log) {
    const chips = [];
    const src = String(liveText || "");
    const events = log?.events || [];
    const isPatch = log?.execution?.mode === "patch" || /<{3,}\s*SEARCH/i.test(src) || (log?.res?.patched > 0);

    if (isPatch) {
      const patchCount = log?.res?.patched || (src.match(/<{3,}\s*SEARCH/gi) || []).length;
      chips.push({
        id: "patch",
        icon: "edit",
        label: patchCount > 0 ? `${patchCount} nokta yaması` : "Hedefli yama",
      });
    }

    if (profileId === "app" || profileId === "site" || profileId === "game") {
      const titleMatch = src.match(/<title[^>]*>([^<]{2,48})<\/title>/i);
      const docTitle = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : (log?.res?.title || "");
      if (docTitle) {
        chips.push({ id: "title", icon: "file", label: docTitle.slice(0, 32) });
      }

      const sectionCount = (src.match(/<(?:section|nav|header|footer|dialog|main)\b/gi) || []).length;
      if (sectionCount >= 2) {
        chips.push({
          id: "sections",
          icon: "layout",
          label: profileId === "app" ? `${sectionCount} ekran/alan` : `${sectionCount} bölüm`,
        });
      }

      if (/@media\s*\(/i.test(src)) {
        chips.push({ id: "responsive", icon: "phone", label: "Duyarlı düzen" });
      }
      if (/:root\s*\{[^}]*--/i.test(src)) {
        chips.push({ id: "tokens", icon: "palette", label: "Tema değişkenleri" });
      }
      if (profileId === "app" && /localStorage\b/i.test(src)) {
        chips.push({ id: "storage", icon: "save", label: "Yerel kayıt" });
      }
      if (profileId === "site") {
        if (/<meta[^>]+name=["']description["']|og:title/i.test(src)) {
          chips.push({ id: "seo", icon: "globe", label: "SEO meta" });
        }
        if (/@keyframes\b/i.test(src)) {
          chips.push({ id: "motion", icon: "sparkles", label: "Hareket efekti" });
        }
      }
      if (profileId === "game") {
        if (/<canvas\b/i.test(src)) chips.push({ id: "canvas", icon: "monitor", label: "Canvas sahne" });
        if (/requestAnimationFrame\b/i.test(src)) chips.push({ id: "loop", icon: "zap", label: "60fps döngü" });
        if (/AudioContext\b/i.test(src)) chips.push({ id: "audio", icon: "mic", label: "Ses motoru" });
        if (/pointerdown|touchstart|keydown/i.test(src)) chips.push({ id: "controls", icon: "cursor", label: "Kontroller" });
      }
    }

    if (log?.req?.skills?.length > 0) {
      chips.push({ id: "skills", icon: "brain", label: `${log.req.skills.length} beceri aktif` });
    }
    if (log?.images > 0) {
      chips.push({ id: "images", icon: "image", label: `${log.images} görsel referansı` });
    }
    if (events.includes("continuing")) {
      chips.push({ id: "cont", icon: "refresh", label: "Otomatik devam" });
    }
    if (events.includes("saving")) {
      chips.push({ id: "branch", icon: "branch", label: "Dala kaydediliyor" });
    }
    return chips.slice(0, 5);
  }

  function computeSteps(profile, log, liveText) {
    const events = log?.events || [];
    const running = !!log?.running;
    const failed = studioFailed(log || {});
    const isPatch = log?.execution?.mode === "patch" || /<{3,}\s*SEARCH/i.test(String(liveText || ""));

    if (profile.id === "chat") return [];

    // 3-step flows: plan / review / agent
    if (profile.id === "plan" || profile.id === "review" || profile.id === "agent") {
      const doneAll = !running && !failed;
      const reached1 = events.includes("connected") || events.includes("receiving") || doneAll;
      const reached2 = events.includes("receiving") || events.includes("processing") || doneAll;
      const reached3 = events.includes("processing") || events.includes("plan") || events.includes("agent") || events.includes("preview") || doneAll;
      const idx = doneAll ? 3 : reached3 ? 2 : reached2 ? 1 : reached1 ? 0 : 0;
      return profile.steps.map((s, i) => ({
        ...s,
        state: doneAll || i < idx ? "done" : i === idx && running ? "active" : failed && i === idx ? "failed" : "pending",
      }));
    }

    // 5-step build/update flows: app / site / game
    const doneAll = !running && !failed && (events.includes("preview") || events.includes("unchanged") || !!log?.out);
    const hasConnected = events.includes("connected") || !!log?.execution?.actual || events.includes("receiving");
    const hasStruct = events.includes("structure") || (isPatch && events.includes("receiving"));
    const hasStyles = events.includes("styles") || (isPatch && events.includes("receiving") && String(liveText || "").length > 600);
    const hasScripts = events.includes("scripts") || (isPatch && events.includes("receiving") && String(liveText || "").length > 1200);
    const hasVerify = events.includes("processing") || events.includes("saving") || events.includes("preview");

    let activeIdx = 0;
    if (doneAll) activeIdx = 5;
    else if (hasVerify) activeIdx = 4;
    else if (hasScripts) activeIdx = 3;
    else if (hasStyles) activeIdx = 2;
    else if (hasStruct) activeIdx = 1;
    else if (hasConnected) activeIdx = 0;

    return profile.steps.map((s, i) => ({
      ...s,
      state: doneAll || i < activeIdx ? "done" : i === activeIdx && running ? "active" : failed && i === activeIdx ? "failed" : "pending",
    }));
  }

  function buildTelemetry({ log, live, elapsed }) {
    const profile = resolveProfile(log);
    const [stage, rawStageLabel] = studioStage(log || {});
    const events = log?.events || [];
    const bytes = live ? new Blob([live]).size : (log?.kb ? Math.round(parseFloat(log.kb) * 1024) : 0);
    const kbLabel = bytes > 0 ? (bytes / 1024).toLocaleString("tr-TR", { maximumFractionDigits: 1 }) + " KB" : "";

    let stageLabel = rawStageLabel;
    if (profile.id === "chat") {
      if (log?.cancelling) stageLabel = "Durduruluyor…";
      else if (log?.phase === "reconnecting") stageLabel = "Bağlantı yenileniyor…";
      else if (events.includes("receiving")) stageLabel = "Yanıt yazılıyor";
      else if (events.includes("connected") || log?.execution?.actual) stageLabel = "Düşünüyor…";
      else stageLabel = "Bağlam okunuyor…";
    } else if (log?.running && !log?.cancelling && log?.phase !== "reconnecting") {
      if (events.includes("saving")) stageLabel = "Değişiklik dala kaydediliyor";
      else if (events.includes("processing")) {
        stageLabel = profile.id === "review" ? "İnceleme raporu derleniyor"
          : profile.id === "plan" ? "Plan adımları yapılandırılıyor"
          : profile.id === "site" ? "Canlı web önizlemesi doğrulanıyor"
          : profile.id === "game" ? "Oyun sahnesi doğrulanıyor"
          : "Canlı önizleme doğrulanıyor";
      } else if (events.includes("scripts")) {
        stageLabel = profile.id === "game" ? "Oyun döngüsü ve kontroller yazılıyor"
          : profile.id === "site" ? "Sayfa etkileşimleri ve formlar ekleniyor"
          : "Durum ve etkileşim mantığı yazılıyor";
      } else if (events.includes("styles")) {
        stageLabel = profile.id === "site" ? "Tipografi, renkler ve duyarlı ızgara işleniyor"
          : profile.id === "game" ? "Sahne stili ve HUD efektleri çiziliyor"
          : "Tasarım dili ve tema stilleri yazılıyor";
      } else if (events.includes("structure")) {
        stageLabel = profile.id === "site" ? "Sayfa bölümleri ve SEO iskeleti kuruluyor"
          : profile.id === "game" ? "Oyun sahnesi ve arayüz iskeleti kuruluyor"
          : "Ekran ve bileşen iskeleti kuruluyor";
      } else if (events.includes("receiving")) {
        stageLabel = profile.id === "plan" ? "Mimari kararlar ve adımlar yazılıyor"
          : profile.id === "review" ? "Hata ve iyileştirmeler taranıyor"
          : profile.id === "agent" ? "Görev sırası oluşturuluyor"
          : log?.execution?.mode === "patch" ? "Hedefli değişiklikler uygulanıyor"
          : "Kaynak kod akışı başladı";
      } else if (events.includes("connected") || log?.execution?.actual) {
        stageLabel = profile.id === "plan" ? "Kapsam ve mevcut proje inceleniyor"
          : profile.id === "review" ? "Mevcut kod analiz ediliyor"
          : "Model mimariyi kurguluyor…";
      } else {
        stageLabel = "Modele bağlanılıyor…";
      }
    }

    const actual = log?.execution?.actual;
    const modelName = prettyModel ? prettyModel(log?.execution?.reportedModel || actual?.model || log?.model || "") : (actual?.model || "");
    const steps = computeSteps(profile, log, live);
    const chips = detectLiveSignals(profile.id, live, log);
    const doneSteps = steps.filter((s) => s.state === "done").length;

    return {
      profile,
      stage,
      stageLabel,
      bytes,
      kbLabel,
      elapsed: elapsed || 0,
      modelName,
      provider: actual?.provider || "",
      steps,
      doneSteps,
      chips,
      isChat: profile.id === "chat",
    };
  }

  function StreamIntelligenceHeader({
    log,
    live,
    elapsed,
    isOpen,
    flowId,
    onToggle,
    onStop,
    canOpenWorkspace,
    onOpenWorkspace,
    activeStepText,
  }) {
    const t = buildTelemetry({ log, live, elapsed });
    const running = !!log?.running;
    const failed = studioFailed(log || {});

    // Sohbet modu: sıfır karmaşa, Antigravity tarzı sakin tek satırlık düşünce fısıltısı
    if (t.isChat) {
      if (!running && !failed) return null;
      return html`<div class="gm-si-chat" role="status" data-running=${running}>
        <span class="gm-si-pulse" aria-hidden="true"></span>
        <span class=${running ? "gm-si-chat-tx shimmer" : "gm-si-chat-tx"}>${activeStepText || t.stageLabel}</span>
        ${t.elapsed > 0 && html`<time class="gm-si-time">${clTime(t.elapsed)}</time>`}
        ${running && onStop && html`
          <button type="button" class="gm-si-stop quiet" disabled=${!!log?.cancelling} onClick=${onStop} aria-label="Yanıtı durdur">
            ${log?.cancelling ? "Durduruluyor…" : html`Durdur <kbd>Esc</kbd>`}
          </button>
        `}
      </div>`;
    }

    // Tamamlanmış (veya durdurulmuş/hatalı) iş: kompakt, açılabilir Antigravity özet çubuğu
    if (!running) {
      const summary = studioStatus(log);
      const statusIcon = log?.stopped ? "stop" : failed || log?.outcome === "needs_attention" ? "alert" : log?.asked ? "help" : "check";
      return html`<div class="gm-si-done-bar" data-accent=${t.profile.accent} data-state=${failed ? "failed" : log?.stopped ? "stopped" : "done"}>
        <button type="button" class="gm-si-done-btn" aria-expanded=${isOpen} aria-controls=${flowId} onClick=${onToggle}>
          <span class="gm-si-badge" data-accent=${t.profile.accent}><${Icon} n=${t.profile.icon} s=${12}/>${t.profile.badge}</span>
          <span class="gm-si-done-ic"><${Icon} n=${statusIcon} s=${13}/></span>
          <span class="gm-si-done-title">${summary}</span>
          ${t.kbLabel && html`<span class="gm-si-meta-dot">${t.kbLabel}</span>`}
          ${t.chips.slice(0, 2).map((c) => html`<span key=${c.id} class="gm-si-mini-chip">${c.label}</span>`)}
          <time class="gm-si-time">${clTime(t.elapsed)}</time>
          <${Icon} n=${isOpen ? "chevDown" : "chevRight"} s=${14}/>
        </button>
      </div>`;
    }

    // Çalışan iş: Antigravity tarzı akış içi bağlam-duyarlı canlı mühendislik kartı
    const headline = activeStepText || t.stageLabel;
    const pct = t.steps.length ? Math.max(10, Math.min(96, Math.round(((t.doneSteps + 0.45) / t.steps.length) * 100))) : 35;

    return html`<div class="gm-si-card" data-accent=${t.profile.accent} role="status" aria-live="polite">
      <div class="gm-si-rail" aria-hidden="true"><i style=${{ width: pct + "%" }}></i></div>

      <div class="gm-si-head">
        <div class="gm-si-head-l">
          <span class="gm-si-badge" data-accent=${t.profile.accent}>
            <span class="gm-si-pulse" aria-hidden="true"></span>
            <${Icon} n=${t.profile.icon} s=${12}/>
            ${t.profile.badge}
          </span>
          <span class="gm-si-stage shimmer">${headline}</span>
        </div>

        <div class="gm-si-head-r">
          <span class="gm-si-telemetry">
            ${t.modelName && html`<span class="gm-si-model" title=${t.provider || ""}>${t.modelName}</span>`}
            <time>${clTime(t.elapsed)}</time>
            ${t.kbLabel && html`<span class="gm-si-kb">${t.kbLabel}</span>`}
          </span>
          ${canOpenWorkspace && onOpenWorkspace && html`
            <button type="button" class="gm-si-act" onClick=${onOpenWorkspace} title="Çalışma alanını aç">
              <${Icon} n="layout" s=${13}/><span>Sahne</span>
            </button>
          `}
          <button type="button" class="gm-si-act" aria-expanded=${isOpen} aria-controls=${flowId} onClick=${onToggle} title="Teknik ayrıntıları göster veya gizle">
            <span>${isOpen ? "Gizle" : "Ayrıntı"}</span>
            <${Icon} n=${isOpen ? "chevUp" : "chevDown"} s=${12}/>
          </button>
          ${onStop && html`
            <button type="button" class="gm-si-stop" disabled=${!!log?.cancelling} onClick=${onStop} aria-label="İşlemi durdur">
              ${log?.cancelling ? "Durduruluyor…" : html`Durdur <kbd>Esc</kbd>`}
            </button>
          `}
        </div>
      </div>

      ${t.steps.length > 0 && html`
        <ol class="gm-si-steps" aria-label="Geliştirme aşamaları">
          ${t.steps.map((st) => html`
            <li key=${st.id} class="gm-si-step" data-state=${st.state}>
              <span class="gm-si-step-ic" aria-hidden="true">
                ${st.state === "done" ? html`<${Icon} n="check" s=${11} w=${2.6}/>`
                  : st.state === "active" ? html`<i class="gm-si-dot"></i>`
                  : html`<i class="gm-si-dot idle"></i>`}
              </span>
              <span>${st.label}</span>
            </li>
          `)}
        </ol>
      `}

      ${t.chips.length > 0 && html`
        <div class="gm-si-chips" aria-label="Akışta tespit edilen bileşenler">
          ${t.chips.map((c) => html`
            <span key=${c.id} class="gm-si-chip">
              <${Icon} n=${c.icon} s=${11}/>
              <span>${c.label}</span>
            </span>
          `)}
        </div>
      `}
    </div>`;
  }

  return { CONTEXT_PROFILES, resolveProfile, detectLiveSignals, computeSteps, buildTelemetry, StreamIntelligenceHeader };
};
