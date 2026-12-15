(function (global) {
  "use strict";
  const TOPICS = global.GitmappSourceCards.categories;
  const TOPIC_OPTIONS = ["web", "ai", "design", "product", "mobile", "saas", "oss", "devops"];
  const FILTERS = [["all", "Tümü"], ["ai", "Yapay zekâ"], ["web", "Web"], ["design", "Tasarım"], ["product", "Ürün"], ["mobile", "Mobil"], ["oss", "Açık kaynak"], ["devops", "Geliştirme"], ["saas", "İş yazılımları"]];
  const STATUS = { draft: "Taslak", published: "Yayında", review: "İncelemede", building: "Hazırlanıyor", archived: "Arşiv" };
  const safeUrl = global.GitmappSourceCards.webUrl;
  const prettyDay = day => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day || "")) return "GÜNLÜK KEŞİF";
    return new Date(day + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });
  };

  global.GitmappDailyBriefing = function ({ React, html, Icon, api, toast, go }) {
    const { useState, useEffect, useCallback, useRef } = React;
    const { SourceCard, PublisherMark } = global.GitmappSourceCards.create({ React, html, Icon });

    function DailyBriefingPage({ auth, openAuth, go: navGo }) {
      const navigate = navGo || go, signedIn = !!auth?.user;
      const [data, setData] = useState(null), [publicData, setPublicData] = useState(null);
      const [loading, setLoading] = useState(true), [refreshing, setRefreshing] = useState(false);
      const [prefsOpen, setPrefsOpen] = useState(false), [topics, setTopics] = useState(["web", "ai", "design", "product"]);
      const [customTopic, setCustomTopic] = useState(""), [includeGithub, setIncludeGithub] = useState(true);
      const [trendFilter, setTrendFilter] = useState("all"), [doneChecks, setDoneChecks] = useState({}), [err, setErr] = useState("");
      const request = useRef(0), active = useRef(null), refreshLock = useRef(false);
      const checksKey = day => "gm_brief_checks:" + auth?.user?.id + ":" + day;
      const loadDay = useCallback(async (day = "") => {
        active.current?.abort();
        const controller = new AbortController(); active.current = controller;
        const id = ++request.current;
        setLoading(true); setErr("");
        try {
          const path = !auth?.user ? "/api/daily-briefing/public" : day ? "/api/me/daily-briefing/" + encodeURIComponent(day) : "/api/me/daily-briefing";
          const res = await api("GET", path, undefined, controller.signal);
          if (id !== request.current || controller.signal.aborted) return;
          if (!auth?.user) { setPublicData(res); setData(null); }
          else {
            setData(res); setTopics(res?.prefs?.focusTopics || ["web", "ai", "design", "product"]);
            setIncludeGithub(res?.prefs?.includeGithub !== false);
            try { setDoneChecks(JSON.parse(localStorage.getItem("gm_brief_checks:" + auth.user.id + ":" + res.day) || "{}")); } catch { setDoneChecks({}); }
          }
        } catch (e) {
          if (id === request.current && !controller.signal.aborted) setErr(e?.message || "Gündem yüklenemedi. Yeniden deneyebilirsin.");
        } finally { if (id === request.current && !controller.signal.aborted) setLoading(false); }
      }, [auth?.user?.id]);
      useEffect(() => { loadDay(); return () => { request.current++; active.current?.abort(); }; }, [loadDay]);

      const response = signedIn ? data : publicData, b = data?.briefing, gh = b?.github;
      const mediaPending = !!(response?.mediaPending || b?.mediaPending);
      useEffect(() => {
        if (!mediaPending || loading || refreshing) return;
        let cancelled = false, attempts = 0, timer;
        const id = request.current;
        const hydrate = async () => {
          try {
            const path = signedIn ? "/api/me/daily-briefing/" + encodeURIComponent(data.day) : "/api/daily-briefing/public";
            const next = await api("GET", path);
            if (cancelled || request.current !== id) return;
            if (signedIn) setData(next); else setPublicData(next);
            if ((next.mediaPending || next.briefing?.mediaPending) && ++attempts < 2) timer = setTimeout(hydrate, 3500);
          } catch { /* Existing headlines remain usable while a publisher is unavailable. */ }
        };
        timer = setTimeout(hydrate, 3500);
        return () => { cancelled = true; clearTimeout(timer); };
      }, [mediaPending, loading, refreshing, signedIn, data?.day, response?.generatedAt, b?.generatedAt]);

      async function forceRefresh() {
        if (!signedIn) return loadDay();
        if (refreshLock.current) return;
        refreshLock.current = true; setRefreshing(true); setErr("");
        const id = ++request.current; active.current?.abort();
        try {
          const res = await api("POST", "/api/me/daily-briefing/refresh", { forceGlobal: true });
          if (id === request.current) { setData(res); toast?.("Gündem yenilendi"); }
        } catch (e) { if (id === request.current) setErr(e?.message || "Gündem yenilenemedi."); }
        finally { refreshLock.current = false; setRefreshing(false); if (id === request.current) setLoading(false); }
      }
      async function savePrefs(event) {
        event.preventDefault();
        try {
          const list = customTopic.trim() ? [...new Set([...topics, customTopic.trim().toLowerCase()])] : topics;
          const res = await api("PUT", "/api/me/daily-briefing/prefs", { focusTopics: list, includeGithub, autoRefresh: true });
          setTopics(res?.prefs?.focusTopics || list); setCustomTopic(""); setPrefsOpen(false); toast?.("Tercihlerin kaydedildi");
        } catch (e) { toast?.(e?.message || "Tercihler kaydedilemedi."); }
      }
      function toggleCheck(index) {
        const next = { ...doneChecks, [index]: !doneChecks[index] }; setDoneChecks(next);
        try { localStorage.setItem(checksKey(data.day), JSON.stringify(next)); } catch { }
      }
      const ask = source => navigate?.("$asistan", { prompt: "Şu kaynağı incele ve benim için ne anlama geldiğini açıkla. Önce kısa özetle, sonra ilgili kullanım önerilerini sun.\n" + source.title + "\nKaynak: " + source.url });
      const useIdea = source => navigate?.("studio", { prompt: "Bu kaynağı inceleyerek ürünüm için uygulanabilir bir özellik öner ve geliştir. Kaynağın söylediğiyle kendi önerini ayır.\n" + source.title + "\nKaynak: " + source.url });
      const allItems = signedIn ? b?.digestItems || b?.techTrends || [] : publicData?.items || [];
      const trends = allItems.filter(item => trendFilter === "all" || item.category === trendFilter).map(item => ({ ...item,
        description: item.description || item.snippet || (item.summary && !/^\d+ puan/.test(item.summary) ? item.summary : "")
      }));
      const apps = gh?.apps || [], repos = gh?.repos || [];
      const hasGithubData = gh?.dataAvailable === true || repos.length > 0;

      return html`<div class="brief-page" data-spectrum-owned data-feature="editorial-feed">
        <header class="brief-masthead">
          <div><span class="brief-edition">${prettyDay(response?.day)}</span><h1>Gündem<span>.</span></h1><p>Teknolojiyi keşfet. İşine yarayanı birlikte geliştirelim.</p></div>
          <div class="brief-header-tools">
            ${signedIn && html`<button type="button" aria-label="Gündem tercihleri" aria-expanded=${prefsOpen} class="brief-icon-button" onClick=${() => setPrefsOpen(v => !v)}><${Icon} n="sliders" s=${18}/></button>`}
            <button type="button" class="brief-icon-button" aria-label="Gündemi yenile" disabled=${refreshing || loading} onClick=${forceRefresh}><${Icon} n="refresh" s=${18}/></button>
            ${data?.historyDays?.length > 1 && html`<select aria-label="Gündem tarihi" value=${data.day} onChange=${e => loadDay(e.target.value)}>${data.historyDays.map(day => html`<option key=${day.day} value=${day.day}>${prettyDay(day.day)}</option>`)}</select>`}
          </div>
        </header>
        ${prefsOpen && html`<form class="brief-preferences" onSubmit=${savePrefs} aria-label="Gündem tercihleri">
          <div class="brief-section-heading"><h2>İlgi alanların</h2><button type="button" class="brief-icon-button" aria-label="Tercihleri kapat" onClick=${() => setPrefsOpen(false)}><${Icon} n="x" s=${17}/></button></div>
          <div class="brief-topic-options">${TOPIC_OPTIONS.map(topic => html`<button type="button" key=${topic} aria-pressed=${topics.includes(topic)} onClick=${() => setTopics(prev => prev.includes(topic) ? prev.length > 1 ? prev.filter(x => x !== topic) : prev : [...prev, topic])}>${TOPICS[topic]}</button>`)}</div>
          <label class="brief-field">Yeni ilgi alanı<input class="in" placeholder="Örneğin e-ticaret" value=${customTopic} onInput=${e => setCustomTopic(e.target.value)}/></label>
          <label class="brief-check-label"><input type="checkbox" checked=${includeGithub} onChange=${e => setIncludeGithub(e.target.checked)}/> GitHub çalışmalarımı özete ekle</label>
          <button type="submit" class="btn s">Tercihleri kaydet</button>
        </form>`}
        <nav class="brief-categories" aria-label="Haber kategorileri">${FILTERS.map(([value, label]) => html`<button type="button" key=${value} aria-pressed=${trendFilter === value} onClick=${() => setTrendFilter(value)}>${label}</button>`)}</nav>
        ${err && html`<div class="brief-error" role="alert"><p>${err}</p><button type="button" class="btn g s" onClick=${() => loadDay(data?.day || "")}>Yeniden dene</button></div>`}
        ${loading && !response && html`<div class="brief-loading" role="status"><span></span><p>Gündem hazırlanıyor…</p></div>`}
        ${response && html`<div class="brief-layout">
          <section class="brief-news" aria-label="Teknoloji haberleri" aria-busy=${loading || refreshing}>
            <div class="brief-section-heading"><h2>${trendFilter === "all" ? "Öne çıkanlar" : TOPICS[trendFilter]}</h2><span>${trends.length} başlık</span></div>
            ${trends.length ? html`<div class="brief-news-grid">${trends.map((item, i) => html`<${SourceCard} key=${item.url || item.id || item.title} item=${item} featured=${i === 0} compact=${i > 0} onAsk=${ask} onUse=${signedIn ? useIdea : null}/>` )}</div>` : html`<div class="brief-empty"><h3>Bu alanda henüz başlık yok.</h3><p>Diğer konulara göz atabilir veya gündemi yenileyebilirsin.</p><button type="button" class="btn g s" onClick=${() => setTrendFilter("all")}>Tüm başlıkları göster</button></div>`}
          </section>
          <aside class="brief-sidebar" aria-label="Kişisel özet ve çalışmalar">
            ${signedIn && b ? html`
              <section class="brief-note"><span class="brief-eyebrow">OTİ’DEN</span><h2>Bugüne bir bakış</h2><p>${b.executiveSummary}</p>
                ${b.todayChecklist?.length > 0 && html`<details class="brief-checklist"><summary>Günün planı <span>${b.todayChecklist.length}</span></summary><div>${b.todayChecklist.map((text, i) => html`<button type="button" key=${i} aria-pressed=${!!doneChecks[i]} class=${doneChecks[i] ? "done" : ""} onClick=${() => toggleCheck(i)}>${doneChecks[i] ? html`<${Icon} n="checkCircle" s=${17}/>` : html`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.5"/></svg>`}<span>${text}</span></button>`)}</div></details>`}
              </section>
              <section class="brief-projects"><div class="brief-section-heading"><h2>Çalışmaların</h2><${PublisherMark} url="https://github.com" name="GitHub"/></div>
                <div class="brief-project-metrics"><span><b>${apps.length}</b> proje</span>${hasGithubData && html`<span><b>${gh.stats?.repoCount ?? repos.length}</b> depo</span><span><b>${gh.stats?.pushed24h ?? 0}</b> bugün güncel</span>`}</div>
                ${!hasGithubData && html`<p class="brief-muted">${gh?.linked ? includeGithub ? "Depo özeti henüz alınamadı." : "GitHub özeti tercihlerinde kapalı." : "Depo hareketlerini görmek için GitHub’ı bağlayabilirsin."}</p>`}
                <ul class="brief-project-list">${apps.slice(0, 3).map(app => html`<li key=${app.id}><button type="button" onClick=${() => app.slug && app.status === "published" ? navigate?.("app/" + app.slug) : navigate?.("uygulamalarim")}><span>${app.title}</span><small>${STATUS[app.status] || "Proje"}</small></button></li>`)}
                  ${repos.slice(0, 2).map(repo => html`<li key=${repo.fullName}><a href=${safeUrl(repo.url)} target="_blank" rel="noopener noreferrer"><span>${repo.fullName}</span><small>${repo.language || "GitHub"}</small></a></li>`)}
                </ul>
                <button type="button" class="brief-text-button" onClick=${() => navigate?.(gh?.linked || apps.length ? "uygulamalarim" : "baglantilar", { provider: "github" })}>${gh?.linked || apps.length ? "Tüm çalışmalar" : "GitHub’ı bağla"}<${Icon} n="arrowRight" s=${15}/></button>
              </section>
              ${(b.productIdeas || []).length > 0 && html`<section class="brief-ideas"><span class="brief-eyebrow">BİRLİKTE GELİŞTİRELİM</span><h2>Oti’nin önerileri</h2>${b.productIdeas.map((idea, i) => html`<article class="brief-idea" key=${i}><span class="brief-idea-number">${String(i + 1).padStart(2, "0")}</span><div><h3>${idea.title}</h3><p>${idea.whyNow}</p><button type="button" class="brief-text-button" onClick=${() => navigate?.("studio", { prompt: idea.studioPrompt || idea.title })}>Fikri geliştir<${Icon} n="arrowRight" s=${15}/></button></div></article>`)}</section>`}
            ` : html`<section class="brief-note"><span class="brief-eyebrow">SANA ÖZEL</span><h2>Gündemi işine taşı.</h2><p>Projelerin, takip ettiğin konular ve Oti’nin kullanım önerileri burada bir araya gelir.</p><button type="button" class="btn s" onClick=${() => openAuth?.("gunluk")}>Kişisel akışını aç</button></section>`}
            <p class="brief-source-note">Görseller ve simgeler ilgili yayıncıdan alınır. Oti’nin önerileri ayrıca belirtilir.</p>
          </aside>
        </div>`}
      </div>`;
    }

    function HomeBriefingStrip({ auth, go: navGo }) {
      const navigate = navGo || go;
      const [info, setInfo] = useState(null);
      useEffect(() => {
        let alive = true;
        api("GET", auth?.user ? "/api/me/daily-briefing" : "/api/daily-briefing/public").then(res => {
          if (!alive || !res) return;
          const item = res.briefing?.techTrends?.[0] || res.items?.[0] || res.highlights?.[0];
          setInfo(item ? { item, day: res.day } : null);
        }).catch(() => {});
        return () => { alive = false; };
      }, [auth?.user?.id]);
      if (!info) return null;
      return html`<aside class="brief-home-strip" aria-label="Gündemden bir başlık"><div class="brief-home-heading"><span class="brief-eyebrow">GÜNDEM</span><button type="button" class="brief-text-button" onClick=${() => navigate?.("gunluk")}>Tümünü gör<${Icon} n="arrowRight" s=${15}/></button></div><${SourceCard} item=${info.item} compact=${true}/></aside>`;
    }
    return { DailyBriefingPage, HomeBriefingStrip };
  };
})(window);
