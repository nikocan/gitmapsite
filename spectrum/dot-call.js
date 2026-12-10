(function () {
  "use strict";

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

    function DotCall({ Dialog, mobile, initialPanel, returnStatus, close, voice, phase, toggleVoice, stopReply, canHear,
      reply, request, transcript, scrollRef, actionCard, activity, rawActivities, activeSkills, capTools,
      project, readPreview, text, setText, send, onBuild, onPublish, onVerify,
      pending, account, isAdmin, openAccount, openConnector, showDomain, openRealtime, openStage, openFactory }) {
      const [panel, setPanel] = useState(initialPanel);
      const [writing, setWriting] = useState(false);
      const textInput = useRef(null);
      const output = !!project?.hasDocument;
      const ready = useRef(null);
      const useSpatial = !!spatialApi?.DotSpatialStage;
      const source = output && (useSpatial || panel === "preview") ? readPreview() : "";
      useEffect(() => {
        if (writing && (useSpatial || panel === "call")) textInput.current?.focus({ preventScroll: true });
      }, [writing, panel, useSpatial]);
      useEffect(() => {
        // Auto-open only a result that finished while this call was following the build.
        if (!project?.scope) return;
        if (ready.current?.scope !== project.scope) ready.current = { scope: project.scope, busy: !!project.busy };
        if (ready.current.busy && !project.busy && output && !project.error && panel === "call") setPanel("preview");
        ready.current.busy = !!project.busy;
      }, [project?.scope, project?.busy, project?.error, output, panel]);

      const label = phase === "listening" ? "Dinliyorum" : phase === "speaking" ? "Dot konuşuyor" :
        phase === "working" ? "Yanıt hazırlanıyor" : project?.busy ? "Proje geliştiriliyor" : voice ? "Görüşme açık" : "Sesli geliştirme";
      const switchTo = (next) => {
        setPanel(next);
      };

      const footerNode = html`<footer class="gm-dot-footer">
        ${writing && (useSpatial || panel === "call") && html`<form class="gm-dot-input" onSubmit=${event => { event.preventDefault(); send(); }}>
          <input ref=${textInput} aria-label="Dot’a mesaj" value=${text} onChange=${event => setText(event.target.value)} placeholder="Fikrini yaz"/>
          <button type="submit" class="gm-dot-button gm-dot-icon" aria-label="Mesajı gönder" disabled=${pending || !text.trim()}><${Icon} n="arrowUp" s=${20}/></button>
        </form>`}
        <div class="gm-dot-controls">
          <button type="button" class="gm-dot-button gm-dot-icon" aria-label="Yazarak devam et" aria-pressed=${writing && (useSpatial || panel === "call")}
            onClick=${() => { if (useSpatial || panel === "call") setWriting(!writing); else { setPanel("call"); setWriting(true); } }}><${Icon} n="edit" s=${20}/></button>
          <button type="button" class=${"gm-dot-button gm-dot-primary gm-dot-mic" + (voice ? " active" : "")} aria-pressed=${voice} disabled=${!canHear || pending && !voice}
            onClick=${toggleVoice}><${Icon} n="mic" s=${20}/> ${voice ? "Sesi kapat" : "Konuş"}</button>
          ${pending && html`<button type="button" class="gm-dot-button gm-dot-icon" aria-label="Yanıtı durdur" onClick=${stopReply}><${Icon} n="stop" s=${18}/></button>`}
          <button type="button" class="gm-dot-button gm-dot-icon gm-dot-end" aria-label="Görüşmeyi kapat" onClick=${close}><${Icon} n="phone" s=${20}/></button>
        </div>
      </footer>`;

      if (useSpatial) {
        const DotSpatialStage = spatialApi.DotSpatialStage;
        const connectionsNode = html`<${DotConnections} account=${account} openAccount=${openAccount} openConnector=${openConnector}
          showDomain=${showDomain} returnStatus=${returnStatus}/>`;
        return html`<${Dialog} label="Dot" width="100%" className=${"gm-dot-dialog gm-dot-spatial-dialog" + (mobile ? " gm-dot-mobile" : "")} close=${close}>
          <${DotSpatialStage}
            mobile=${mobile}
            initialPanel=${initialPanel}
            phase=${phase}
            voice=${voice}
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
            close=${close}
            footerNode=${footerNode}
          />
        </${Dialog}>`;
      }

      return html`<${Dialog} label="Dot" width="620px" className=${"gm-dot-dialog" + (mobile ? " gm-dot-mobile" : "")} close=${close}>
        <section class="gm-dot-shell">
          <header class="gm-dot-header">
            <button type="button" class="gm-dot-button gm-dot-icon" aria-label="Dot'u kapat" onClick=${close}><${Icon} n="x" s=${20}/></button>
            <div><strong>Dot</strong>${project?.title && html`<small title=${project.title}>${project.title}</small>`}</div>
            <button type="button" class="gm-dot-button gm-dot-icon" aria-label="Bağlantılar" aria-pressed=${panel === "connections"}
              onClick=${() => switchTo(panel === "connections" ? "call" : "connections")}><${Icon} n="plug" s=${20}/></button>
          </header>
          <nav class="gm-dot-nav" aria-label="Dot görünümleri">
            ${[["call", "Görüşme"], ["preview", "Önizleme"]].map(([id, tab]) => html`<button type="button" key=${id}
              class="gm-dot-button" aria-pressed=${panel === id} onClick=${() => switchTo(id)}>${tab}</button>`)}
          </nav>
          <div class="gm-dot-content" ref=${scrollRef} data-panel=${panel}>
            ${panel === "connections" ? html`<${DotConnections} account=${account} openAccount=${openAccount} openConnector=${openConnector}
              showDomain=${showDomain} returnStatus=${returnStatus}/>` : panel === "preview" ? html`
              ${source ? html`<iframe title="Dot proje önizlemesi" sandbox="allow-scripts allow-forms" referrerPolicy="no-referrer" srcDoc=${source}></iframe>`
                : html`<p class="gm-dot-empty">${project?.busy ? "Proje hazırlanıyor…" : "Önizleme proje hazır olduğunda açılır."}</p>`}
              ${output && html`<div class="gm-dot-preview-actions"><button type="button" class="gm-dot-button" disabled=${pending || project?.busy} onClick=${onVerify}>Kontrol et</button>
                <button type="button" class="gm-dot-button gm-dot-primary" disabled=${pending || project?.busy} onClick=${onPublish}>Yayınla</button></div>`}
              ${project?.error && html`<p role="alert">${project.error}</p>`}
            ` : html`<div class="gm-dot-focus">
              <div class="gm-dot-orb" data-state=${phase} aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
              <p class="gm-dot-status" role="status">${label}</p>
              ${transcript}
              ${request && html`<p class="gm-dot-request">${request}</p>`}
              ${reply && html`<div class="gm-dot-answer">${reply}</div>`}
              ${project?.error && html`<p role="alert">${project.error}</p>`}
              ${activity}
              ${actionCard}
              ${onBuild && html`<button type="button" class="gm-dot-button" disabled=${pending || project?.busy} onClick=${onBuild}>Bu istekle geliştir</button>`}
              ${openRealtime && html`<button type="button" class="gm-dot-button" onClick=${openRealtime}><${Icon} n="bell" s=${17}/> Canlı ses ve hatırlatmalar</button>`}
              ${!canHear && html`<p class="gm-dot-note">Bu tarayıcıda ses girişi kullanılamıyor. Yazarak devam edebilirsin.</p>`}
            </div>`}
          </div>
          ${footerNode}
        </section>
      </${Dialog}>`;
    }
    return { DotCall };
  };
})();
