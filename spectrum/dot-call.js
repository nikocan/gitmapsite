(function () {
  "use strict";

  // Route explicit, reversible requests only. Leave edits, deletes, and publish approvals to Copilot / confirmation drawers.
  function command(input) {
    const text = String(input || "").trim().replace(/[.!?]+$/, "").replace(/^(?:(?:oti|dot)[, ]+|git,\s+|lütfen\s+)+/iu, "");
    const key = text.toLocaleLowerCase("tr-TR").replace(/’/g, "'");
    if (!key || /\b(?:sil|kaldır|iptal et|yayınla|açma)\b/.test(key)) return null;
    const search = /^(?:google(?:'da|da)?|web(?:'de|de)?|internette)\s+(.+?)\s+(?:ara|araştır|arayalım|araştıralım)$/.exec(key);
    if (search) return { query: search[1] };

    // Nano Banana 3 hands-free visual generation
    const nbCmd = /^(?:nano\s*banana(?:\s*3)?|nb3)\s*(?:ile|üzerinden)\s+(.+?)\s+(?:üret|oluştur|çiz|tasarla|hazırla|yap)$/.exec(key) ||
      /^(şeffaf(?:\s+zemin(?:li|le))?\s+.+?)\s+(?:görseli|ikonu|logosu|ikon|logo|sahne|grafik)\s+(?:üret|oluştur|çiz|tasarla|hazırla)$/.exec(key);
    if (nbCmd) {
      const transparent = /şeffaf/.test(key);
      const is4k = /\b4k\b/.test(key);
      const isSvg = /\bsvg\b|katman/.test(key);
      const cleanPrompt = nbCmd[1].replace(/\s+/g, " ").trim();
      if (cleanPrompt.length >= 3) {
        return {
          spatial: true,
          layout: "wide",
          window: "design",
          focus: true,
          nb3: {
            prompt: cleanPrompt,
            model: "auto",
            background: transparent ? "TRANSPARENT" : "AUTO",
            resolution: is4k ? "4K" : "2K",
            task: isSvg ? "SVG_LAYERING" : "GENERATE",
            style: "spatial"
          },
          message: "OpenAI geniş sahnede görseli hazırlıyor."
        };
      }
    }

    // Frameless widescreen / split / orbit spatial layouts
    if (/^(?:geniş|çerçevesiz|3b|uzamsal)\s+(?:sahne(?:yi)?|görünüm(?:ü)?|stüdyo(?:yu)?)\s+(?:aç|göster|açalım|geç|büyüt)$/.test(key)) {
      return { spatial: true, layout: "wide", focus: true, message: "Çerçevesiz geniş sahneyi açıyorum." };
    }
    if (/^(?:yan yana|bölünmüş)\s+(?:görünüm(?:ü|e)?|sahne(?:yi|ye)?)(?:\s+(?:aç|göster|açalım|geç|geçelim))?$/.test(key)) {
      return { spatial: true, layout: "split", message: "Yan yana çalışma sahnesine geçiyorum." };
    }
    if (/^(?:yörünge|3b yörünge)\s+(?:görünüm(?:ü|üne)?|sahne(?:si|sine)?)(?:\s+(?:aç|dön|dönelim|geç|geçelim))?$/.test(key)) {
      return { spatial: true, layout: "orbit", message: "3B yörünge görünümüne dönüyorum." };
    }

    // Specific 3D spatial cards / windows
    const spatialCard = /^(mail|e-posta|eposta|bağlantı(?:lar)?|mcp|beceri(?:ler)?|envanter|sunum|fabrika|dot fabrikası|inşa(?: akışı)?|tasarım|önizleme)\s+(?:kartını|kartı|penceresini|pencereyi|sahnesini)\s+(?:aç|göster|büyüt|odakla|açalım|geç)$/.exec(key);
    if (spatialCard) {
      const raw = spatialCard[1];
      const map = [
        ["mail", "mail", "Mail Kutusu"], ["e-posta", "mail", "Mail Kutusu"], ["eposta", "mail", "Mail Kutusu"],
        ["bağlantı", "mcp", "MCP & Bağlantılar"], ["mcp", "mcp", "MCP & Bağlantılar"],
        ["beceri", "skills", "Beceriler"], ["envanter", "stage", "Envanter & Sunum"], ["sunum", "stage", "Envanter & Sunum"],
        ["fabrika", "factory", "Kişisel Ajanlar"], ["dot fabrikası", "factory", "Kişisel Ajanlar"],
        ["inşa", "code", "İnşa Akışı"], ["tasarım", "design", "Tasarım"], ["önizleme", "preview", "Canlı Önizleme"]
      ].find(([prefix]) => raw.startsWith(prefix));
      if (map) {
        return { spatial: true, layout: "wide", window: map[1], focus: true, message: map[2] + " penceresini geniş sahnede açıyorum." };
      }
    }

    // Safe connector routing (opens Connections panel without touching keys)
    const connector = /^(github|supabase|hostinger|canva|openai)(?:'(?:[ıiuaü]|n[ıi]|y[ıiuü]))?\s+(?:bağla|bağlantısını aç|bağlantısını kontrol et|ayarlarını aç|yönet|kontrol et)$/.exec(key);
    if (connector) {
      const provider = connector[1];
      const names = { github: "GitHub", supabase: "Supabase", hostinger: "Hostinger", canva: "Canva", openai: "OpenAI" };
      return {
        spatial: true,
        layout: "wide",
        window: "mcp",
        focus: true,
        connector: provider,
        message: (names[provider] || provider) + " bağlantısı için Bağlantılar panelini açıyorum."
      };
    }

    const page = /^(önizleme(?:yi)?|kod(?:u|ları)?|tasarım(?:ı)?|web(?: sayfası(?:nı)?| gezgini(?:ni)?)?|projeler(?:im|imi|i)?|bağlantılar(?:ı)?|keşfet|ana sayfa|beceriler(?:i)?|beceri kütüphanesi(?:ni)?|şablonlar(?:ı)?|ayarlar(?:ı)?|ajanlar(?:ı)?|yönetim|dot fabrikası(?:nı)?|saha)(?: sekmesi(?:ni|ne)?| sayfası(?:nı|na)?| ekranı(?:nı|na)?| kütüphanesi(?:ni|ne)?)? (?:aç(?:ar mısın|abilir misin)?|göster(?:ir misin|ebilir misin)?|açalım|geç(?:er misin|elim)?|açıp birlikte bakalım)$/.exec(key);
    if (page) {
      const [, tab, target, message] = [
        ["önizleme", "preview", null, "Önizlemeye geçiyorum."], ["kod", "code", null, "Kodu gösteriyorum."],
        ["tasarım", "design", null, "Tasarıma geçiyorum."], ["web", "web", null, "Web gezginini açıyorum."],
        ["proje", null, "uygulamalarim", "Projelerini açıyorum."], ["bağlantı", null, "baglantilar", "Bağlantılara geçiyorum."],
        ["keşfet", null, "magaza", "Keşfet’i açıyorum."], ["ana", null, "ana", "Ana sayfaya dönüyorum."],
        ["beceri", null, "beceriler", "Beceriler sayfasını açıyorum."], ["şablon", null, "sablonlar", "Şablonlar sayfasını açıyorum."],
        ["ayar", null, "ayarlar", "Ayarlar sayfasını açıyorum."], ["ajan", null, "ajanlar", "Ajanlar sayfasını açıyorum."],
        ["yönetim", null, "yonetim", "Yönetim ekranını açıyorum."], ["dot", null, "yonetim", "Kişisel ajanları açıyorum."],
        ["saha", null, "studio", "Çalışma sahasını açıyorum."]
      ].find(([prefix]) => key.startsWith(prefix));
      return { tab, page: target, message };
    }
    const address = /^(?:(?:yeni bir |bir )?web sayfası[,. ]+|(?:yeni bir )?web sayfası açalım[,. ]+)*(https?:\/\/[^\s'’]+|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s'’]*)?|google)(?:['’](?:a|e|ya|ye|ı|i|u|ü))?\s+(?:git|gidelim|gir|girelim|aç|açalım)(?:[,. ]+(?:bir )?orada (?:bir )?araştırma yapalım)?$/iu.exec(text);
    if (!address) return null;
    try {
      const raw = /^google$/i.test(address[1]) ? "www.google.com" : address[1];
      const url = new URL(/^https?:/i.test(raw) ? raw : "https://" + raw);
      if (url.username || url.password || !url.hostname.includes(".") || url.search || url.hash) return null;
      return { tab: "web", url: url.href, message: url.hostname + " yükleniyor." };
    } catch { return null; }
  }

  function spoken(text) {
    const clean = String(text || "").replace(/#[\da-f]{6,8}\b/gi,"").replace(/\s+/g," ").trim();
    if (clean.length <= 320) return clean;
    const sentences = clean.slice(0, 290).match(/[^.!?]+[.!?](?=\s|$)/g);
    return (sentences?.slice(0, 2).join("").trim() || clean.slice(0, 235).replace(/\s+\S*$/, "") + "…") + " Devamı ekranda.";
  }

  function isEcho(last, text, now) {
    if (!last || now - last.at > 2200) return false;
    const normalize = value => value.toLocaleLowerCase("tr-TR").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    const heard = normalize(text), said = normalize(last.text);
    return !!heard && (heard === said || (heard.length >= 14 && (" " + said + " ").includes(" " + heard + " ")));
  }
  window.GitmappDotTurns = { command, spoken, isEcho };

  window.GitmappDotCall = function ({ React, html, Icon, api }) {
    const { useState, useEffect, useRef } = React;

    function DotConnections({ account, openAccount, openConnector, showDomain, returnStatus }) {
      const [snapshot, setSnapshot] = useState({});
      const [supabase, setSupabase] = useState({});
      const [loading, setLoading] = useState(false);
      const [error, setError] = useState("");
      const [checkingDomain, setCheckingDomain] = useState(false);
      const [domain, setDomain] = useState("");
      const [domainResult, setDomainResult] = useState(null);
      const [domainError, setDomainError] = useState("");
      const request = useRef(null);
      const controls = useRef(null);
      const domainRequest = useRef(null);

      async function reconnect(fresh = false) {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setLoading(true);
        const check = (path) => api("GET", path, null, controller.signal);
        const [providers, database] = await Promise.allSettled([
          check("/api/me/connectors" + (fresh ? "?fresh=1" : "")),
          check("/api/dot/supabase").then(async state => {
            if (!state.configured || !state.connected) return state;
            try {
              const result = await check("/api/dot/supabase/projects");
              return { ...state, verified: true, projects: result.projects };
            } catch (cause) {
              return { ...state, reconnect: cause.status === 412, message: cause.message };
            }
          })
        ]);
        if (controller.signal.aborted) return;
        setSnapshot(Object.fromEntries((providers.value?.items || []).map(item => [item.id, item])));
        setSupabase(database.value || {});
        setError(providers.status === "rejected" || database.status === "rejected" ? "Bazı bağlantılar kontrol edilemedi." : "");
        setLoading(false);
      }
      useEffect(() => {
        if (!account) return;
        reconnect();
        const recover = () => reconnect(true);
        window.addEventListener("online", recover);
        window.addEventListener("gm:conns", recover);
        return () => {
          request.current?.abort();
          controls.current?.abort();
          domainRequest.current?.abort();
          window.removeEventListener("online", recover);
          window.removeEventListener("gm:conns", recover);
        };
      }, [account]);

      async function authorize() {
        const controller = new AbortController();
        controls.current?.abort();
        controls.current = controller;
        setLoading(true);
        try {
          const result = await api("POST", "/api/dot/supabase/authorize", {}, controller.signal);
          if (!controller.signal.aborted) location.assign(result.url);
        } catch (cause) {
          if (!controller.signal.aborted) { setError(cause.message); setLoading(false); }
        }
      }
      async function search(event) {
        event.preventDefault();
        if (checkingDomain) return;
        const controller = new AbortController();
        domainRequest.current = controller;
        setCheckingDomain(true);
        setDomainError("");
        setDomainResult(null);
        try {
          const result = await api("GET", "/api/domain/check?" + new URLSearchParams({ name: domain.trim() }), null, controller.signal);
          if (!controller.signal.aborted) setDomainResult(result.results);
        } catch (cause) {
          if (!controller.signal.aborted) setDomainError(cause.message);
        } finally {
          if (!controller.signal.aborted) setCheckingDomain(false);
        }
      }

      return html`<div class="gm-dot-connections">
        ${returnStatus === "error" && html`<p role="alert">Supabase yetkilendirmesi tamamlanamadı. Yeniden bağlanabilirsin.</p>`}
        ${account ? html`
          <button type="button" class="gm-dot-button gm-dot-primary" onClick=${() => reconnect(true)} disabled=${loading}>
            <${Icon} n="plug" s=${18}/> ${loading ? "Bağlantılar kontrol ediliyor…" : "Yeniden bağlan"}
          </button>
          <div role="status">${error}</div>
          <ul>
            ${[["github", "GitHub", "github"], ["supabase", "Supabase", "bolt"], ["hostinger", "Hostinger", "server"]].map(([id, name, icon]) => {
              const item = snapshot[id];
              const database = id === "supabase";
              const message = database ? supabase.message || (supabase.verified ? supabase.projects.length + " proje doğrulandı." :
                supabase.configured === false ? "Sunucuda OAuth kurulumu gerekiyor." : supabase.configured ? "Hesap yetkilendirmesi gerekiyor." : "Doğrulama bekleniyor.") :
                item?.message || "Doğrulama bekleniyor.";
              const action = database ? supabase.configured && (!supabase.connected || supabase.reconnect) ? authorize : null :
                () => openConnector(id);
              const actionLabel = database ? supabase.reconnect ? "Yetkiyi yenile" : "Bağla" : item?.connected ? "Yönet" : "Bağla";
              return html`<li key=${id}><${Icon} n=${icon} s=${20}/><div><b>${name}</b><p>${message}</p></div>
                ${action && html`<button type="button" class="gm-dot-button" disabled=${loading} onClick=${action} aria-label=${name + " · " + actionLabel}>${actionLabel}</button>`}
              </li>`;
            })}
          </ul>` : html`<button type="button" class="gm-dot-button gm-dot-primary" onClick=${openAccount}>Bağlantılar için giriş yap</button>`}
        ${showDomain && html`<form class="gm-dot-domains" onSubmit=${search}>
          <label htmlFor="gm-dot-domain">Alan adı sorgula</label>
          <div class="gm-dot-input"><input id="gm-dot-domain" value=${domain} placeholder="ör. ornek.com" onChange=${event => setDomain(event.target.value)} required minLength="2" maxLength="80" autoCapitalize="none" spellCheck=${false}/>
            <button type="submit" class="gm-dot-button" disabled=${checkingDomain}>${checkingDomain ? "Sorgulanıyor…" : "Sorgula"}</button></div>
          ${domainError && html`<p role="alert">${domainError}</p>`}
          ${domainResult && html`<div aria-live="polite">${domainResult.length ? html`<ul>${domainResult.map(item => html`
              <li key=${item.domain}><b>${item.domain}</b><span>${item.available ? item.premium ? "Premium" : "Müsait" : "Alınmış veya kısıtlı"}</span></li>`)}</ul>`
            : "Alan adı için sonuç bulunamadı."}</div>`}
        </form>`}
      </div>`;
    }

    const spatialApi = typeof window !== "undefined" && typeof window.GitmappDotSpatial === "function"
      ? window.GitmappDotSpatial({ React, html, Icon, api })
      : null;

    function DotCall({ Dialog, mobile, initialPanel, mini, collapse, expand, cut, error, returnStatus, close, voice, phase, toggleVoice, stopReply, canHear,
      audioStream = null,
      reply, request, transcript, scrollRef, actionCard, activity, rawActivities, activeSkills, capTools,
      project, readPreview, text, setText, send, onBuild, onPublish, onVerify,
      pending, account, isAdmin, openAccount, openConnector, showDomain, openRealtime, openStage, openFactory,
      initialAdvanced = false, initialLayout = "orbit", initialWindow = "", initialFocus = false,
      pendingNb3 = null, onConsumeNb3 = null,
      wakeEnabled = false, wakeSupported = false, onToggleWake }) {
      const [panel, setPanel] = useState(initialPanel);
      const [writing, setWriting] = useState(!canHear || !!text);
      const textInput = useRef(null);
      const output = !!project?.hasDocument;
      const [more, setMore] = useState(false);
      const [advanced, setAdvanced] = useState(!!initialAdvanced || !!pendingNb3);
      const [layout, setLayout] = useState(() => (pendingNb3 ? "wide" : (initialLayout || "orbit")));
      useEffect(() => {
        if (initialAdvanced) setAdvanced(true);
      }, [initialAdvanced]);
      useEffect(() => {
        if (initialLayout) setLayout(initialLayout);
      }, [initialLayout]);
      useEffect(() => {
        if (pendingNb3) {
          setLayout("wide");
          setAdvanced(true);
        }
      }, [pendingNb3]);
      useEffect(() => {
        if (initialWindow && advanced) {
          window.dispatchEvent(new CustomEvent("gm:dot-spatial-window", { detail: { id: initialWindow, focus: !!initialFocus, layout } }));
        }
      }, [initialWindow, initialFocus, advanced, layout]);
      const follow = useRef(true);
      const label = phase === "listening" ? "Dinliyorum" : phase === "speaking" ? "Oti konuşuyor" :
        phase === "working" ? "Yanıt hazırlanıyor" : project?.busy ? "Proje geliştiriliyor" :
        voice ? "Görüşme açık" : "Konuş veya yaz";
      const interrupt = phase === "speaking" || (phase === "working" && !pending);
      const wave = html`<span class="dot-wave" aria-hidden="true"><i/><i/><i/><i/><i/></span>`;
      const hangup = html`<button type="button" class="gm-dot-button gm-dot-icon gm-dot-end" title="Görüşmeyi bitir" aria-label="Görüşmeyi bitir" onClick=${close}>
        <svg class="gm-call-glyph gm-call-glyph-end" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.2 14.9c-.6-1.1-.4-2.5.6-3.3 2.5-2 5.3-3.1 8.2-3.1s5.7 1.1 8.2 3.1c1 .8 1.2 2.2.6 3.3l-.9 1.6a1.5 1.5 0 0 1-1.9.65l-2.3-.95a1.5 1.5 0 0 1-.92-1.38v-1.25a9.4 9.4 0 0 0-5.56 0v1.25a1.5 1.5 0 0 1-.92 1.38l-2.3.95a1.5 1.5 0 0 1-1.9-.65l-.9-1.6Z" fill="currentColor" fillOpacity="0.22"/></svg>
      </button>`;
      const mic = html`<button type="button" class="gm-dot-button gm-dot-mic" aria-pressed=${voice} disabled=${!canHear || pending && !voice}
        aria-label=${voice ? "Mikrofonu kapat" : "Oti’yi ara"} onClick=${toggleVoice}>${voice
          ? html`<svg class="gm-call-glyph gm-call-glyph-mic" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="2.8" width="6" height="10.4" rx="3" fill="currentColor" fillOpacity="0.18"/><path d="M5.5 10.6v1.2a6.5 6.5 0 0 0 13 0v-1.2M12 18.3V21.2M8.8 21.2h6.4"/></svg>`
          : html`<svg class="gm-call-glyph gm-call-glyph-start" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5.4 4.2h2.7a1.5 1.5 0 0 1 1.45 1.15l.65 2.65a1.5 1.5 0 0 1-.42 1.44l-1.55 1.48a12.5 12.5 0 0 0 4.85 4.85l1.48-1.55a1.5 1.5 0 0 1 1.44-.42l2.65.65A1.5 1.5 0 0 1 19.8 15.9v2.7a1.8 1.8 0 0 1-1.96 1.79A15.6 15.6 0 0 1 3.61 6.16 1.8 1.8 0 0 1 5.4 4.2Z" fill="currentColor" fillOpacity="0.2"/><path d="M14.5 5.6a4.8 4.8 0 0 1 3.9 3.9" strokeWidth="1.85"/><path d="M14.5 2.5a8 8 0 0 1 7 7" strokeWidth="1.7" opacity="0.86"/></svg>`}<span>${voice ? "Mikrofonu kapat" : "Oti’yi Ara"}</span></button>`;
      useEffect(() => {
        if (writing && !mini && panel==="call") textInput.current?.focus({preventScroll:true});
      }, [writing, mini, panel, advanced]);
      useEffect(() => {
        const el = scrollRef.current;
        if (el && follow.current && panel === "call") el.scrollTop = el.scrollHeight;
      }, [transcript, request, reply, mini, panel, writing]);
      if (mini) {
        const target = document.getElementById("dot-controls");
        const compact = html`<div class="dot-mini" data-phase=${phase} role="group" aria-label="Oti görüşmesi">
          <button type="button" class="gm-dot-trigger" aria-label=${"Oti’ye dön · " + label} title=${label} onClick=${expand}>${wave}Oti<span class="dot-mini-state">${label}</span></button>
          ${voice && mic}${hangup}
        </div>`;
        return ReactDOM.createPortal(compact, target || document.body);
      }
      const history = !!(transcript || request || reply || actionCard);
      const footerNode = html`<footer class="gm-dot-footer">
        ${(!canHear || error) && html`<p class="gm-dot-note" role="status">${error || "Bu tarayıcı ses girişini desteklemiyor. Yazarak devam edebilirsin."}</p>`}
        ${history && html`<div class="dot-line" role="status">${wave}${label}</div>`}
        ${writing && html`<form class="gm-dot-input" onSubmit=${event=>{event.preventDefault();follow.current=true;send()}}>
          <input ref=${textInput} aria-label="Oti’ye mesaj" value=${text} onChange=${e=>setText(e.target.value)} placeholder="Oti’ye yaz…"/>
          <button type="submit" class="gm-dot-button gm-dot-icon" aria-label="Mesajı gönder" disabled=${pending||!text.trim()}><${Icon} n="arrowUp" s=${20}/></button>
        </form>`}
        <div class="gm-dot-controls">
          <button type="button" class="gm-dot-button gm-dot-icon" aria-label="Yazarak devam et" aria-pressed=${writing} onClick=${()=>{setPanel("call");setWriting(!writing)}}><${Icon} n="edit" s=${19}/></button>
          ${canHear && mic}
          ${interrupt && html`<button class="gm-dot-button" onClick=${cut}>Söz al</button>`}
          ${pending && html`<button type="button" class="gm-dot-button gm-dot-icon" aria-label="Yanıtı durdur" onClick=${stopReply}><${Icon} n="stop" s=${18}/></button>`}
          ${hangup}
        </div>
      </footer>`;
      if (!advanced || !spatialApi) {
        return html`<${Dialog} label="Oti" width="100%" className="gm-dot-dialog dot-focus-call" close=${close}>
          <section class="dot-conversation" data-phase=${phase} data-history=${history}>
            <header>
              <button type="button" class="gm-dot-button dot-return" onClick=${panel==="connections" ? ()=>setPanel("call") : collapse}>
                <${Icon} n="chevDown" s=${18}/>${panel==="connections" ? "Görüşmeye dön" : "Çalışmayı göster"}
              </button>
              <strong>Sesli Görüşme</strong>
              <div class="dot-header-actions">
                ${spatialApi && html`<button type="button" class="gm-dot-button dot-stage-pill" aria-label="Çerçevesiz 3B geniş sahneyi aç" title="Çerçevesiz 3B geniş sahne"
                  onClick=${()=>{setLayout("wide");setAdvanced(true)}}>
                  <${Icon} n="layers" s=${16}/><span>Geniş Sahne</span>
                </button>`}
                <button type="button" class="gm-dot-button gm-dot-icon" aria-expanded=${more} aria-label="Diğer seçenekler" onClick=${()=>setMore(!more)}><${Icon} n="more" s=${20}/></button>
              </div>
              ${more && html`<div class="dot-options" onClick=${()=>setMore(false)}>
                <button type="button" onClick=${()=>setPanel("connections")}>Bağlantılar</button>
                ${onVerify && output && html`<button type="button" disabled=${pending || project?.busy} onClick=${onVerify}>Projeyi kontrol et</button>`}
                ${openRealtime && html`<button type="button" onClick=${openRealtime}>${isAdmin ? "Git koordinasyonu ve hatırlatmalar" : "Kod ajanı ve hatırlatmalar"}</button>`}
                ${wakeSupported && onToggleWake && html`<button type="button" onClick=${onToggleWake}>${wakeEnabled ? "“Hey Oti” uyandırmayı kapat" : "“Hey Oti” uyandırmayı aç"}</button>`}
                ${spatialApi && html`<button type="button" onClick=${()=>{setLayout("wide");setAdvanced(true)}}>Gelişmiş sahne (Geniş)</button>`}
              </div>`}
            </header>
            ${panel==="connections" ? html`<div class="dot-thread"><${DotConnections} account=${account} openAccount=${openAccount} openConnector=${openConnector} showDomain=${showDomain} returnStatus=${returnStatus}/></div>`
            : html`<div class="dot-thread" ref=${scrollRef} onClick=${()=>setMore(false)} onScroll=${e=>{const el=e.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<72}}>
              <div class="dot-reading">
                ${!history && html`<div class="dot-intro"><div class="dot-orbit">${wave}</div><h2>${voice ? label : "Nasıl yardımcı olayım?"}</h2>
                  <p>${project?.title || "Gitmapp"} · ${canHear ? "Sesli veya yazılı devam et" : "Yazarak devam et"}</p></div>`}
                ${transcript}
                ${request && html`<p class="gm-dot-request">${request}</p>`}
                ${reply && html`<div class="gm-dot-answer">${reply}</div>`}
                ${activity}${actionCard}
                ${onBuild && !pending && !project?.busy && html`<button type="button" class="gm-dot-button" onClick=${onBuild}><${Icon} n="code" s=${16}/>Bu istekle geliştir</button>`}
              </div>
            </div>`}
            ${footerNode}
          </section>
        <//>`;
      }
      const source = output ? readPreview() : "";
      const DotSpatialStage = spatialApi.DotSpatialStage;
      const connectionsNode = html`<${DotConnections} account=${account} openAccount=${openAccount} openConnector=${openConnector}
          showDomain=${showDomain} returnStatus=${returnStatus}/>`;
      return html`<${Dialog} label="Oti" width="100%" className=${"gm-dot-dialog gm-dot-spatial-dialog" + (mobile ? " gm-dot-mobile" : "")} close=${()=>setAdvanced(false)}>
          <${DotSpatialStage}
            mobile=${mobile}
            initialPanel=${initialPanel}
            initialLayout=${layout}
            pendingNb3=${pendingNb3}
            onConsumeNb3=${onConsumeNb3}
            onReturnToChat=${()=>setAdvanced(false)}
            phase=${phase}
            voice=${voice}
            audioStream=${audioStream}
            label=${label}
            project=${project}
            transcript=${transcript}
            request=${request}
            reply=${reply}
            activity=${activity}
            actionCard=${actionCard}
            rawActivities=${rawActivities}
            activeSkills=${activeSkills}
            capTools=${capTools}
            previewSource=${source}
            connectionsNode=${connectionsNode}
            onVerify=${onVerify}
            onPublish=${onPublish}
            onBuild=${onBuild}
            openRealtime=${openRealtime}
            openStage=${openStage}
            openFactory=${openFactory}
            account=${account}
            isAdmin=${isAdmin}
            pending=${pending}
            canHear=${canHear}
            scrollRef=${scrollRef}
            close=${()=>setAdvanced(false)}
            footerNode=${footerNode}
          />
        </${Dialog}>`;
    }
    return { DotCall };
  };
})();
