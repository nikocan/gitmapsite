(function (global) {
  "use strict";

  const ENGINE_LABELS = {
    chatgpt_plan: "ChatGPT Planı",
    openai_key: "OpenAI Anahtarı",
    gitmapp_ai: "Gitmapp AI",
    heuristic: "Hızlı Günlük Özet"
  };

  const TOPIC_OPTIONS = ["web", "ai", "design", "product", "mobile", "saas", "oss", "devops"];

  function formatCountdown(ms) {
    if (!ms) return "Her gün 00:00 TR";
    const diff = Math.max(0, ms - Date.now());
    const hrs = Math.floor(diff / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    return `Yeni brifinge ${hrs} sa ${mins} dk`;
  }

  global.GitmappDailyBriefing = function ({ React, html, Icon, api, toast, go }) {
    const { useState, useEffect, useCallback } = React;

    function DailyBriefingPage({ auth, openAuth, go: navGo }) {
      const navigate = navGo || go;
      const [data, setData] = useState(null);
      const [publicData, setPublicData] = useState(null);
      const [loading, setLoading] = useState(false);
      const [refreshing, setRefreshing] = useState(false);
      const [prefsOpen, setPrefsOpen] = useState(false);
      const [topics, setTopics] = useState(["web", "ai", "design", "product"]);
      const [customTopic, setCustomTopic] = useState("");
      const [includeGithub, setIncludeGithub] = useState(true);
      const [trendFilter, setTrendFilter] = useState("all");
      const [doneChecks, setDoneChecks] = useState({});
      const [err, setErr] = useState("");

      const loadDay = useCallback(async (day = "") => {
        setLoading(true);
        setErr("");
        try {
          if (!auth?.user) {
            const pub = await api("GET", "/api/daily-briefing/public");
            setPublicData(pub);
            setData(null);
          } else {
            const path = day ? `/api/me/daily-briefing/${encodeURIComponent(day)}` : "/api/me/daily-briefing";
            const res = await api("GET", path);
            setData(res);
            setTopics(res?.prefs?.focusTopics || ["web", "ai", "design", "product"]);
            setIncludeGithub(res?.prefs?.includeGithub !== false);
            try {
              const saved = localStorage.getItem("gm_brief_checks:" + (res?.day || ""));
              setDoneChecks(saved ? JSON.parse(saved) : {});
            } catch { setDoneChecks({}); }
          }
        } catch (e) {
          setErr(e?.message || "Günlük brifing yüklenemedi.");
        } finally {
          setLoading(false);
        }
      }, [auth?.user?.id]);

      useEffect(() => { loadDay(); }, [loadDay]);

      const forceRefresh = async () => {
        if (!auth?.user || refreshing) return;
        setRefreshing(true);
        setErr("");
        try {
          const res = await api("POST", "/api/me/daily-briefing/refresh", { forceGlobal: true });
          setData(res);
          toast?.("Günlük brifing yenilendi ✓");
        } catch (e) {
          toast?.(e?.message || "Brifing yenilenemedi.");
        } finally {
          setRefreshing(false);
        }
      };

      const savePrefs = async (e) => {
        e.preventDefault();
        try {
          const list = customTopic.trim()
            ? [...new Set([...topics, customTopic.trim().toLowerCase()])]
            : topics;
          const res = await api("PUT", "/api/me/daily-briefing/prefs", {
            focusTopics: list,
            includeGithub,
            autoRefresh: true
          });
          setTopics(res?.prefs?.focusTopics || list);
          setCustomTopic("");
          setPrefsOpen(false);
          toast?.("Odak tercihleri kaydedildi ✓");
        } catch (e2) {
          toast?.(e2?.message || "Tercihler kaydedilemedi.");
        }
      };

      const toggleCheck = (dayKey, idx) => {
        const next = { ...doneChecks, [idx]: !doneChecks[idx] };
        setDoneChecks(next);
        try { localStorage.setItem("gm_brief_checks:" + dayKey, JSON.stringify(next)); } catch { }
      };

      if (!auth?.user) {
        const items = publicData?.items || [];
        return html`<div class="brief-page">
          <header class="brief-hero">
            <div>
              <h1>Günlük Teknoloji & Ürün Brifingi</h1>
              <div class="brief-meta">
                ${publicData?.day && html`<span class="brief-badge"><${Icon} n="calendar" s=${13}/> ${publicData.day}</span>`}
                <span class="brief-badge"><${Icon} n="clock" s=${13}/> Her gün Türkiye saatine göre yenilenir</span>
              </div>
              <p style=${{ margin: "10px 0 0", color: "var(--fg2)", fontSize: "0.9rem" }}>
                Kişisel GitHub deponu, projelerini ve dünya gündemini birleştiren ChatGPT Özet brifingi için hesabına giriş yap.
              </p>
            </div>
            <div class="brief-actions">
              <button type="button" class="btn" onClick=${() => openAuth?.("gunluk")}>Giriş yap · Kişisel Brifingi Aç</button>
            </div>
          </header>

          ${loading && html`<p role="status">Küresel teknoloji özeti hazırlanıyor…</p>`}
          ${err && html`<p role="alert" style=${{ color: "#f87171" }}>${err}</p>`}

          <section class="brief-card" aria-label="Dünyadaki teknoloji gündemi">
            <h2><${Icon} n="globe" s=${18}/> Dünya Teknoloji ve Ürün Gündemi</h2>
            ${items.length === 0 && !loading ? html`<p class="sub">Gündem başlıkları hazırlanıyor.</p>` : html`<ul class="brief-list">
              ${items.map(it => html`<li key=${it.id} class="brief-item">
                <div class="brief-item-head">
                  <a href=${it.url} target="_blank" rel="noopener noreferrer">${it.title}</a>
                  <span class="brief-badge">${it.source} · ${it.category}</span>
                </div>
                <small style=${{ color: "var(--fg2)" }}>${it.summary}</small>
              </li>`)}
            </ul>`}
          </section>
        </div>`;
      }

      const b = data?.briefing;
      const gh = b?.github;
      const trends = (b?.techTrends || []).filter(t => trendFilter === "all" || t.category === trendFilter);

      return html`<div class="brief-page">
        <header class="brief-hero">
          <div>
            <h1>Günlük GitHub & Teknoloji Brifingi</h1>
            <div class="brief-meta">
              ${data?.day && html`<span class="brief-badge"><${Icon} n="calendar" s=${13}/> ${data.day}</span>`}
              ${b?.engine && html`<span class="brief-badge"><${Icon} n="sparkles" s=${13}/> ${ENGINE_LABELS[b.engine] || b.engine}</span>`}
              <span class="brief-badge"><${Icon} n="clock" s=${13}/> ${formatCountdown(data?.nextRefreshAt)}</span>
            </div>
          </div>
          <div class="brief-actions">
            <button type="button" class="btn g s" onClick=${() => setPrefsOpen(v => !v)}><${Icon} n="sliders" s=${14}/> Tercihler</button>
            <button type="button" class="btn s" disabled=${refreshing} onClick=${forceRefresh}><${Icon} n="refresh" s=${14}/> ${refreshing ? "Yenileniyor…" : "Şimdi Yenile"}</button>
          </div>
        </header>

        ${data?.historyDays?.length > 1 && html`<div class="brief-actions" aria-label="Geçmiş brifing günleri">
          ${data.historyDays.map(d => html`
            <button type="button" key=${d.day} class=${"mail-preset-btn" + (data.day === d.day ? " on" : "")} onClick=${() => loadDay(d.day)}>${d.day}</button>
          `)}
        </div>`}

        ${prefsOpen && html`<form class="brief-card" onSubmit=${savePrefs} aria-label="Günlük brifing odak tercihleri">
          <h2>Odak Konuları ve Tercihler</h2>
          <div class="brief-actions">
            ${TOPIC_OPTIONS.map(t => {
              const on = topics.includes(t);
              return html`<button type="button" key=${t} class=${"mail-preset-btn" + (on ? " on" : "")} aria-pressed=${on} onClick=${() => setTopics(prev => prev.includes(t) ? (prev.length > 1 ? prev.filter(x => x !== t) : prev) : [...prev, t])}>#${t}</button>`;
            })}
          </div>
          <div style=${{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
            <input class="in" aria-label="Ek odak konusu" placeholder="Özel konu ekle (ör. fintech)" value=${customTopic} onInput=${e => setCustomTopic(e.target.value)} style=${{ maxWidth: "240px" }} />
            <label style=${{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "0.86rem" }}>
              <input type="checkbox" aria-label="GitHub raporunu brifinge dahil et" checked=${includeGithub} onChange=${e => setIncludeGithub(e.target.checked)} />
              GitHub depo & etkinlik raporunu dahil et
            </label>
          </div>
          <div class="brief-actions">
            <button type="submit" class="btn s">Kaydet</button>
            <button type="button" class="btn g s" onClick=${() => setPrefsOpen(false)}>Kapat</button>
          </div>
        </form>`}

        ${err && html`<p role="alert" style=${{ color: "#f87171", margin: 0 }}>${err}</p>`}
        ${loading && !b && html`<p role="status">Günlük GitHub ve ChatGPT özeti hazırlanıyor…</p>`}

        ${b && html`
          <section class="brief-card" aria-label="Günün özeti ve kontrol listesi">
            <div style=${{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
              <h2><${Icon} n="bot" s=${18}/> Günün Özeti</h2>
              ${!data.chatgptConnected && html`<button type="button" class="btn g s" onClick=${() => navigate?.("hesabim")}>ChatGPT Planını Bağla</button>`}
            </div>
            <p class="brief-summary">${b.executiveSummary}</p>
            ${b.todayChecklist?.length > 0 && html`<div class="brief-list">
              ${b.todayChecklist.map((item, idx) => html`<button type="button" key=${idx} class=${"brief-check-btn" + (doneChecks[idx] ? " done" : "")} aria-pressed=${!!doneChecks[idx]} onClick=${() => toggleCheck(data.day, idx)}>
                <${Icon} n=${doneChecks[idx] ? "checkCircle" : "target"} s=${16}/>
                <span>${item}</span>
              </button>`)}
            </div>`}
          </section>

          <div class="brief-grid-2">
            <section class="brief-card" aria-label="Günlük GitHub raporu">
              <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                <h2><${Icon} n="github" s=${18}/> Günlük GitHub Raporu</h2>
                ${!gh?.linked && html`<button type="button" class="btn s" onClick=${() => navigate?.("baglantilar", { provider: "github" })}>GitHub Bağla</button>`}
              </div>
              <div class="brief-stats">
                <div class="brief-stat"><b>${gh?.stats?.repoCount ?? 0}</b><small>İzlenen Depo</small></div>
                <div class="brief-stat"><b>${gh?.stats?.pushed24h ?? 0}</b><small>24s Güncel</small></div>
                <div class="brief-stat"><b>${gh?.stats?.openIssues ?? 0}</b><small>Açık Issue</small></div>
                <div class="brief-stat"><b>${gh?.apps?.length ?? 0}</b><small>Gitmapp Proje</small></div>
              </div>
              ${b.githubHighlights?.length > 0 && html`<ul class="brief-list">
                ${b.githubHighlights.map((h, i) => html`<li key=${i} class="brief-item">
                  <b>${h.title}</b>
                  <small style=${{ color: "var(--fg2)" }}>${h.detail}</small>
                </li>`)}
              </ul>`}
              ${gh?.recentEvents?.length > 0 && html`<div style=${{ fontSize: "0.8rem", color: "var(--fg2)" }}>
                Son hareketler: ${gh.recentEvents.slice(0, 3).map(ev => ev.summary).join(" · ")}
              </div>`}
            </section>

            <section class="brief-card" aria-label="Dünyadaki teknoloji ve ürün gündemi">
              <div style=${{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                <h2><${Icon} n="radar" s=${18}/> Dünya Teknoloji Gündemi</h2>
                <div class="brief-actions">
                  ${[["all", "Tümü"], ["ai", "AI"], ["web", "Web"], ["design", "Tasarım"], ["product", "Ürün"]].map(([k, l]) => html`
                    <button type="button" key=${k} class=${"mail-preset-btn" + (trendFilter === k ? " on" : "")} onClick=${() => setTrendFilter(k)}>${l}</button>
                  `)}
                </div>
              </div>
              <ul class="brief-list">
                ${trends.map((t, i) => html`<li key=${i} class="brief-item">
                  <div class="brief-item-head">
                    ${t.url ? html`<a href=${t.url} target="_blank" rel="noopener noreferrer">${t.title}</a>` : html`<b>${t.title}</b>`}
                    <span class="brief-badge">${t.source}</span>
                  </div>
                  <small style=${{ color: "var(--fg2)" }}>${t.impact}</small>
                  <div>
                    <button type="button" class="btn g s" onClick=${() => navigate?.("studio", { prompt: `"${t.title}" (${t.source}) trendini mevcut ürünlerime uyarlayan yenilikçi bir modül geliştir: ${t.impact}` })}>
                      <${Icon} n="sparkles" s=${13}/> Stüdyo'da Fikre Dönüştür
                    </button>
                  </div>
                </li>`)}
              </ul>
            </section>
          </div>

          <section class="brief-card" aria-label="Ürün geliştirme önerileri">
            <h2><${Icon} n="lightbulb" s=${18}/> Ürününü Geliştir · Aksiyon Fikirleri</h2>
            <div class="brief-ideas">
              ${(b.productIdeas || []).map((idea, idx) => html`<article key=${idx} class="brief-idea">
                <div>
                  <div class="brief-actions" style=${{ marginBottom: "8px" }}>
                    <span class="brief-badge">Etki: ${idea.impact}</span>
                    <span class="brief-badge">Efor: ${idea.effort}</span>
                  </div>
                  <h3>${idea.title}</h3>
                  <p>${idea.whyNow}</p>
                </div>
                <button type="button" class="btn s" onClick=${() => navigate?.("studio", { prompt: idea.studioPrompt || idea.title })}>
                  <${Icon} n="rocket" s=${14}/> Stüdyo'da Uygula
                </button>
              </article>`)}
            </div>
          </section>
        `}
      </div>`;
    }

    function HomeBriefingStrip({ auth, go: navGo }) {
      const navigate = navGo || go;
      const [info, setInfo] = useState(null);

      useEffect(() => {
        let alive = true;
        const path = auth?.user ? "/api/me/daily-briefing" : "/api/daily-briefing/public";
        api("GET", path).then(res => {
          if (!alive || !res) return;
          if (auth?.user && res.briefing) {
            setInfo({
              day: res.day,
              headline: res.briefing.techTrends?.[0]?.title || res.briefing.executiveSummary,
              idea: res.briefing.productIdeas?.[0] || null
            });
          } else {
            setInfo({
              day: res.day,
              headline: res.highlights?.[0]?.title || "Günlük küresel teknoloji ve ürün özeti hazır",
              idea: null
            });
          }
        }).catch(() => { });
        return () => { alive = false; };
      }, [auth?.user?.id]);

      if (!info) return null;
      return html`<aside class="brief-home-strip" aria-label="Bugünün teknoloji brifingi">
        <div class="brief-home-copy">
          <b><${Icon} n="sparkles" s=${14}/> Bugünün Brifingi · ${info.day}</b>
          <span>${info.headline}</span>
        </div>
        <div class="brief-actions">
          ${info.idea && html`<button type="button" class="btn g s" onClick=${() => navigate?.("studio", { prompt: info.idea.studioPrompt || info.idea.title })}>Stüdyo'da Uygula</button>`}
          <button type="button" class="btn s" onClick=${() => navigate?.("gunluk")}>Brifingi Aç</button>
        </div>
      </aside>`;
    }

    return { DailyBriefingPage, HomeBriefingStrip };
  };
})(window);
