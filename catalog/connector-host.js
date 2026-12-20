/* Account connections share one host flow; application addons keep their existing configuration. */
(function (global) {
  "use strict";
  global.GM_CONNECTOR_HOST = function ({React, html, Icon, UiDialog, DriveImport, api, LS, API, GhTokenForm, AppIntegrationsPage, GoogleWorkspacePanel}) {
    const {useState, useEffect, useRef, useCallback} = React;
    const GwsPanel = GoogleWorkspacePanel || global.__gmGoogleWorkspacePanel;
    const Center = global.GM_CONNECTOR_CENTER({React, Icon});
    const paths = {github: "/api/connect/github-token", hostinger: "/api/connect/hostinger", higgsfield: "/api/connect/higgsfield"};
    function KeyDialog({provider, auth, close, onSaved}) {
      const [value, setValue] = useState("");
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState("");
      const alive = useRef(true), lock = useRef(false), owner = useRef(auth.user?.id);
      const account = useRef(auth.user?.id); account.current = auth.user?.id;
      useEffect(() => () => {alive.current = false;}, []);
      const valid = () => alive.current && owner.current === account.current;
      async function save(event) {
        event.preventDefault(); if (lock.current || !valid() || !paths[provider.id]) return;
        lock.current = true; setBusy(true); setError("");
        try {
          const body = provider.id === "higgsfield" ? {key: value.trim()} : {token: value.trim()};
          const result = await api("PUT", paths[provider.id], body);
          if (!valid()) return;
          auth.patch({[provider.id]: result.last4}); setValue(""); await onSaved();
        } catch (e) {if (valid()) setError(e.message || "Bağlantı kurulamadı. Anahtarı kontrol edip tekrar dene.");}
        finally {lock.current = false; if (valid()) setBusy(false);}
      }
      return html`<${UiDialog} label=${provider.name + " hesabını bağla"} width="520px" close=${close}>
        <div class="adapter-dialog connector-key-dialog"><h2>${provider.name} hesabını bağla</h2>
          ${provider.id === "github" ? html`<${GhTokenForm} auth=${auth} onDone=${onSaved}/>` : html`
          <p class="sub">${provider.id === "higgsfield" ? "Hesabındaki API anahtarını gir. Görsel ve video üretimi Higgsfield bakiyeni kullanır." : "Hesabındaki API anahtarını gir. Bu bağlantı mevcut Hostinger aboneliklerinin erişimini denetler."}</p>
          <form onSubmit=${save}><label class="fl2"><span>API anahtarı</span><input class="in" type="password" autoComplete="off" autoFocus required value=${value} onInput=${e => setValue(e.target.value)} placeholder=${provider.id === "higgsfield" ? "Tam Higgsfield API anahtarı" : "Hostinger API anahtarı"}/></label>
            <p class="sub">Anahtar yalnız sunucuya gönderilir ve şifreli saklanır.</p>
            ${error && html`<p class="connector-form-error" role="alert">${error}</p>`}
            <div class="connector-form-actions"><button type="submit" class="btn" disabled=${busy || value.trim().length < 10}>${busy ? "Bağlanıyor…" : "Hesabı bağla"}</button><button type="button" class="btn g" onClick=${close}>Vazgeç</button></div>
          </form>`}
        </div>
      <//>`;
    }
    return function ConnectorsPage({auth, toast, go, openAuth, onPrompt, onUseProvider, onEvent, initialProvider, providerRequest, driveConfig, returnToStudio}) {
      const [section, setSection] = useState("accounts"), [keyProvider, setKeyProvider] = useState(null);
      const [driveOpen, setDriveOpen] = useState(false);
      useEffect(() => {setDriveOpen(initialProvider === "drive");}, [initialProvider, providerRequest]);
      const [refreshKey, setRefreshKey] = useState(0), [actionError, setActionError] = useState("");
      const accountKey = auth.user?.id || "guest", account = useRef(accountKey), alive = useRef(true);
      account.current = accountKey;
      useEffect(() => () => {alive.current = false;}, []);
      useEffect(() => {setKeyProvider(null); setActionError("");}, [accountKey]);
      useEffect(() => {const bump = () => {if (alive.current) setRefreshKey(n => n + 1);}; global.addEventListener("gm:connectors-changed", bump); return () => global.removeEventListener("gm:connectors-changed", bump);}, []);
      const loadConnectors = useCallback(({fresh, provider, signal}) => {const query=new URLSearchParams();if(fresh)query.set("fresh","1");if(provider)query.set("provider",provider);return api("GET", "/api/me/connectors" + (query.size ? "?"+query : ""), null, signal)}, [accountKey]);
      async function saved() {
        const owner = account.current; setKeyProvider(null);
        try{await auth.refresh()}catch{if(alive.current&&owner===account.current)toast("Hesap yenilenemedi. Bağlantı durumunu tekrar kontrol et.")}
        if (!alive.current || owner !== account.current) return;
        setRefreshKey(n => n + 1); toast("Hesap bilgisi kaydedildi; bağlantı durumu yeniden denetleniyor.");
      }
      async function action({connector, action: selected}) {
        if (!auth.user) {openAuth("Bağlantılarını yönetmek için giriş yap."); return {refresh: false};}
        const owner = account.current, id = connector.id;
        setActionError("");
        if (!["github", "google", "canva", "higgsfield", "hostinger"].includes(id)) throw new Error("Bu sağlayıcı için henüz hesap bağlantısı yok.");
        if (selected.enabled === false || selected.disabled) throw new Error(selected.reason || "Bu işlem şu anda kullanılamıyor.");
        if (selected.id === "disconnect") {
          if (!global.confirm(connector.name + " bağlantısı kaldırılsın mı? Bu hesabın araçlarına yeniden bağlanana kadar erişilemez.")) return {refresh: false};
          const result = await api("DELETE", "/api/connect/" + id);
          if (!alive.current || owner !== account.current) return {refresh: false};
          if (result.user) auth.patch(result.user);
          else auth.patch({[id]: id === "canva" || id === "google" ? false : null});
          await auth.refresh(); return;
        }
        if (selected.id === "retry") return;
        if (selected.id === "manage") {
          if(selected.kind === "external"){
            const destinations={github:"https://github.com/settings/applications",google:"https://myaccount.google.com/connections",canva:"https://www.canva.com/",higgsfield:"https://open.higgsfield.ai/",hostinger:"https://hpanel.hostinger.com/"};
            global.open(destinations[id],"_blank","noopener,noreferrer");return {refresh:false};
          }
          if (["canva", "higgsfield", "github"].includes(id)) {if (await onUseProvider(id) === false) return false;}
          else if (id === "hostinger") setKeyProvider(connector);
          else go("hesabim");
          return {refresh: false};
        }
        if (selected.id === "billing") {
          const destinations = {higgsfield: "https://open.higgsfield.ai/", canva: "https://www.canva.com/", hostinger: "https://hpanel.hostinger.com/"};
          if (destinations[id]) global.open(destinations[id], "_blank", "noopener,noreferrer");
          return {refresh: false};
        }
        if (selected.id !== "connect" && selected.id !== "reconnect") throw new Error("İşlem tanınmadı. Bağlantı durumunu yenileyip tekrar dene.");
        if (selected.kind === "api_key" || id === "higgsfield" || id === "hostinger") {
          // v6.106.0: anahtarla bağlanan hesaplar sağ paneldeki Bağlan sekmesinde, sağlayıcı sayfası yan pencerede açık ilerler.
          if (global.GitmappConnectPane && (global.innerWidth || 0) >= 720) {global.dispatchEvent(new CustomEvent("gm:magic-panel", {detail: {tab: "connect", provider: id}})); onEvent?.("side_connect", {provider: id}); return {refresh: false};}
          setKeyProvider(connector); return {refresh: false};
        }
        if (!["github", "google", "canva"].includes(id)) throw new Error("Bu hesap bağlantı türünü desteklemiyor.");
        // v6.106.0: yönlendirmeli bağlantı da sağ paneldeki Bağlan sekmesinde, onay sayfası yan pencerede yürür.
        if (global.GitmappConnectPane && (global.innerWidth || 0) >= 720) {global.dispatchEvent(new CustomEvent("gm:magic-panel", {detail: {tab: "connect", provider: id}})); onEvent?.("side_connect", {provider: id}); return {refresh: false};}
        const result = await api("POST", "/api/auth/link");
        if (!alive.current || owner !== account.current) return {refresh: false};
        LS.set("afterLink", "baglantilar");
        const start = id === "canva" ? "/api/auth/canva/start" : "/api/auth/oauth/" + id + "/start";
        global.location.assign(API + start + "?link=" + encodeURIComponent(result.link));
        return {refresh: false};
      }
      function prompt(text, context) {
        if (["canva", "higgsfield"].includes(context?.connectorId)) return onUseProvider(context.connectorId, text, context.capabilityId);
        return onPrompt(text, context);
      }
      const [mcpData, setMcpData] = useState({ presets: [], servers: [], loading: false, error: "" });
      const [mcpModal, setMcpModal] = useState(null);
      const [mcpBusyId, setMcpBusyId] = useState("");
      const loadMcp = useCallback(async () => {
        if (!auth.user) { setMcpData({ presets: [], servers: [], loading: false, error: "" }); return; }
        setMcpData(prev => ({ ...prev, loading: true, error: "" }));
        try {
          const res = await api("GET", "/api/me/mcp-servers");
          if (alive.current && account.current === accountKey) {
            setMcpData({ presets: res.presets || [], servers: res.servers || [], loading: false, error: "" });
          }
        } catch (err) {
          if (alive.current && account.current === accountKey) {
            setMcpData(prev => ({ ...prev, loading: false, error: err?.message || "MCP sunucuları yüklenemedi." }));
          }
        }
      }, [accountKey, !!auth.user]);
      useEffect(() => { loadMcp(); }, [loadMcp]);

      async function testMcpServer(srv) {
        if (mcpBusyId) return;
        setMcpBusyId(srv.id);
        try {
          const res = await api("POST", "/api/me/mcp-servers/" + encodeURIComponent(srv.id) + "/test", {});
          toast(res.probe?.message || (res.probe?.ok ? srv.name + " doğrulandı." : srv.name + " kontrolü tamamlandı."));
          await loadMcp();
        } catch (e) { toast(e.message || "MCP testi tamamlanamadı."); }
        finally { if (alive.current) setMcpBusyId(""); }
      }
      async function toggleMcpServer(srv) {
        if (mcpBusyId) return;
        setMcpBusyId(srv.id);
        try {
          await api("PATCH", "/api/me/mcp-servers/" + encodeURIComponent(srv.id), { enabled: !srv.enabled });
          toast(srv.name + (!srv.enabled ? " etkinleştirildi." : " duraklatıldı."));
          await loadMcp();
        } catch (e) { toast(e.message || "Durum güncellenemedi."); }
        finally { if (alive.current) setMcpBusyId(""); }
      }
      async function deleteMcpServer(srv) {
        if (mcpBusyId || !global.confirm(srv.name + " MCP bağlantısı kaldırılsın mı?")) return;
        setMcpBusyId(srv.id);
        try {
          await api("DELETE", "/api/me/mcp-servers/" + encodeURIComponent(srv.id));
          toast(srv.name + " kaldırıldı.");
          await loadMcp();
        } catch (e) { toast(e.message || "Kaldırılamadı."); }
        finally { if (alive.current) setMcpBusyId(""); }
      }

      function McpDialog({ initial, close, onSaved }) {
        const preset = initial?.presetObj || null;
        const editing = initial?.server || null;
        const [name, setName] = useState(editing?.name || preset?.name || "");
        const [url, setUrl] = useState(editing?.url || preset?.defaultUrl || "");
        const [token, setToken] = useState("");
        const [busy, setBusy] = useState(false);
        const [err, setErr] = useState("");
        async function submit(e) {
          e.preventDefault();
          if (busy) return;
          setBusy(true); setErr("");
          try {
            if (editing) {
              await api("PATCH", "/api/me/mcp-servers/" + encodeURIComponent(editing.id), {
                name: name.trim(), url: url.trim(), ...(token.trim() ? { token: token.trim() } : {})
              });
              const tested = await api("POST", "/api/me/mcp-servers/" + encodeURIComponent(editing.id) + "/test", {});
              toast(tested.probe?.message || "MCP sunucusu güncellendi.");
            } else {
              const res = await api("POST", "/api/me/mcp-servers", {
                preset: preset?.id || "custom", name: name.trim(), url: url.trim(),
                ...(token.trim() ? { token: token.trim() } : {}), autoTest: true
              });
              toast(res.probe?.message || name.trim() + " MCP bağlantısı kaydedildi.");
            }
            onSaved();
          } catch (ex) { setErr(ex.message || "MCP bağlantısı kaydedilemedi."); }
          finally { setBusy(false); }
        }
        return html`<${UiDialog} label=${editing ? editing.name + " MCP ayarları" : (preset ? preset.name + " bağla" : "MCP sunucusu ekle")} width="560px" close=${close}>
          <div class="adapter-dialog connector-key-dialog">
            <h2>${editing ? editing.name + " · MCP Ayarları" : (preset ? preset.name + " Bağla" : "Yeni MCP Sunucusu")}</h2>
            <p class="sub">${preset?.description || "Streamable HTTP (JSON-RPC 2.0) destekleyen MCP sunucusunu ekle. Kaydettiğinde araçlar otomatik keşfedilir ve Stüdyo akışlarına bağlanır."}</p>
            ${preset?.flows?.length > 0 && html`<div class="gcc-mcp-flows" aria-label="Gitmapp akışları">${preset.flows.map(f => html`<span key=${f}><${Icon} n="check" s=${12}/> ${f}</span>`)}</div>`}
            <form onSubmit=${submit}>
              <label class="fl2"><span>Sunucu adı</span><input class="in" aria-label="MCP sunucu adı" required maxLength="80" value=${name} onInput=${e => setName(e.target.value)} placeholder="Ör: Canva MCP veya Şirket Araçları"/></label>
              <label class="fl2"><span>MCP uç nokta adresi (https)</span><input class="in" aria-label="MCP uç nokta adresi" type="url" required maxLength="500" value=${url} onInput=${e => setUrl(e.target.value)} placeholder="https://mcp.canva.com/mcp"/></label>
              <label class="fl2"><span>Erişim belirteci / API anahtarı ${editing?.hasAuth ? "(değiştirmek için gir · kayıtlı ••••" + editing.last4 + ")" : "(opsiyonel)"}</span>
                <input class="in" aria-label="MCP erişim belirteci veya API anahtarı" type="password" autoComplete="off" value=${token} onInput=${e => setToken(e.target.value)} placeholder=${preset?.authHint || "Bearer belirteci veya API anahtarı"}/></label>
              <p class="sub">Belirteç yalnızca sunucuda şifreli saklanır; tarayıcıya veya proje koduna asla yazılmaz.${preset?.docsUrl ? html` <a href=${preset.docsUrl} target="_blank" rel="noopener noreferrer">Kurulum belgesi ↗</a>` : ""}</p>
              ${err && html`<p class="connector-form-error" role="alert">${err}</p>`}
              <div class="connector-form-actions">
                <button type="submit" class="btn" disabled=${busy || name.trim().length < 2 || !/^https:\/\//i.test(url.trim())}>${busy ? "Bağlanıyor ve test ediliyor…" : "Kaydet ve Bağlantıyı Test Et"}</button>
                <button type="button" class="btn g" onClick=${close}>Vazgeç</button>
              </div>
            </form>
          </div>
        <//>`;
      }

      const mcpPresets = mcpData.presets.length ? mcpData.presets : [
        { id: "canva", name: "Canva MCP", monogram: "C", defaultUrl: "https://mcp.canva.com/mcp", description: "Canva tasarımlarını MCP ile bağla; oluştur, dışa aktar ve Gitmapp Stüdyo ile Tasarım Sahnesi'ne aktar.", flows: ["Tasarım oluştur & düzenle", "Mevcut tasarımları al", "Tasarım Sahnesi'ne aktar"] },
        { id: "higgsfield", name: "Higgsfield MCP", monogram: "H", defaultUrl: "https://mcp.higgsfield.ai/mcp", description: "Higgsfield görsel ve video üretimini MCP ile bağla; çıktılar doğrudan Stüdyo ve Önizleme'ye aksın.", flows: ["Görsel üret", "Video üret", "Projeye AI ile yerleştir"] },
        { id: "figma", name: "Figma MCP", monogram: "F", defaultUrl: "https://mcp.figma.com/mcp", description: "Figma tasarım çerçevelerini ve renk/yazı tokenlarını doğrudan koda aktar.", flows: ["Çerçeve oku", "Token çıkar"] },
        { id: "github", name: "GitHub MCP", icon: "github", defaultUrl: "https://api.githubcopilot.com/mcp/", description: "Depo, dal ve inceleme bağlamını MCP ile sorgula.", flows: ["Depo ve dallar", "İnceleme bağlamı"] },
        { id: "supabase", name: "Supabase MCP", monogram: "S", defaultUrl: "https://mcp.supabase.com/mcp", description: "Tablo şemaları ve Auth yapılarını MCP ile uygulamana bağla.", flows: ["Şema oku", "Auth bağla"] },
        { id: "custom", name: "Özel MCP Sunucusu", icon: "server", defaultUrl: "", description: "Herhangi bir HTTPS MCP sunucusunu ekle, araçlarını keşfet ve ajan akışına kat.", flows: ["Araç keşfi", "Güvenli çağrı"] }
      ];
      const mcpStatusLabel = s => ({ connected: "Doğrulandı", auth_required: "Yetki gerekiyor", error: "Ulaşılamadı", saved: "Kayıtlı" })[s] || "Kayıtlı";

      return html`<div class="connector-workspace">
        ${returnToStudio && html`<div class="connector-back-row"><button type="button" class="btn g" onClick=${returnToStudio}><${Icon} n="arrowLeft" s=${16}/>Stüdyo’ya dön</button></div>`}
        ${section === "accounts" ? html`<${Center} key=${accountKey} accountKey=${accountKey} initialProvider=${initialProvider} providerRequest=${providerRequest} signedIn=${!!auth.user} loadConnectors=${loadConnectors} refreshKey=${refreshKey} onAction=${action} onEvent=${onEvent} onPrompt=${prompt} onSignIn=${() => openAuth("Bağlantılarını görmek için giriş yap.")} onOpenIntegrations=${() => setSection("integrations")} onManageCustom=${() => { if (!auth.user) openAuth("MCP sunucusu eklemek için giriş yap."); else setMcpModal({ presetObj: mcpPresets.find(p => p.id === "custom") }); }}/>` : html`
          <div class="connector-back-row"><button type="button" class="btn g" onClick=${() => setSection("accounts")}><${Icon} n="arrowLeft" s=${16}/>Bağlantılara dön</button><span>Uygulama eklentileri</span></div>
          <${AppIntegrationsPage} auth=${auth} toast=${toast} go=${go}/>`}
        ${section === "accounts" && html`<section class="gcc-mcp-hub" aria-labelledby="gcc-mcp-heading">
          <div class="gcc-mcp-head">
            <div>
              <h2 id="gcc-mcp-heading"><${Icon} n="server" s=${18}/> MCP Sunucuları ve Tasarım Köprüleri</h2>
              <p>Canva MCP, Higgsfield MCP, Figma MCP ve özel MCP sunucularını tek tıkla bağla. Keşfedilen araçlar ve üretilen tasarımlar doğrudan Gitmapp Stüdyo, Tasarım Sahnesi ve Sohbet akışlarına aktarılır.</p>
            </div>
            <button type="button" class="btn s" onClick=${() => { if (!auth.user) openAuth("MCP sunucusu eklemek için giriş yap."); else setMcpModal({ presetObj: mcpPresets.find(p => p.id === "custom") }); }}><${Icon} n="plus" s=${15}/> Özel MCP Ekle</button>
          </div>
          ${mcpData.error && html`<p class="connector-form-error" role="alert">${mcpData.error}</p>`}
          ${mcpData.servers.length > 0 && html`<div class="gcc-mcp-connected" aria-label="Bağlı MCP sunucuları">
            <h3>Bağlı MCP Sunucuların (${mcpData.servers.length})</h3>
            <ul class="gcc-mcp-list">
              ${mcpData.servers.map(srv => html`<li key=${srv.id} class=${"gcc-mcp-item" + (!srv.enabled ? " is-paused" : "")}>
                <div class="gcc-mcp-item-top">
                  <span class="gcc-mcp-title"><strong>${srv.name}</strong><code title=${srv.url}>${srv.url}</code></span>
                  <span class=${"gcc-status gcc-status-" + (srv.status === "connected" ? "ready" : srv.status === "saved" ? "neutral" : "attention")}>${mcpStatusLabel(srv.status)}${srv.toolCount ? " · " + srv.toolCount + " araç" : ""}</span>
                </div>
                ${srv.statusMessage && html`<p class="gcc-mcp-msg">${srv.statusMessage}</p>`}
                ${srv.tools?.length > 0 && html`<div class="gcc-mcp-tools" aria-label="Keşfedilen MCP araçları">${srv.tools.slice(0, 8).map(t => html`<code key=${t.name} title=${t.description || t.name}>${t.name}</code>`)}${srv.tools.length > 8 && html`<span>+${srv.tools.length - 8} araç</span>`}</div>`}
                <div class="gcc-mcp-actions">
                  ${(srv.preset === "canva" || srv.preset === "higgsfield") && html`<button type="button" class="btn s" onClick=${() => onUseProvider(srv.preset, "")}><${Icon} n="sparkles" s=${14}/> Stüdyo Akışında Aç</button>`}
                  <button type="button" class="btn g s" disabled=${mcpBusyId === srv.id} onClick=${() => testMcpServer(srv)}><${Icon} n="refresh" s=${14}/> ${mcpBusyId === srv.id ? "Test ediliyor…" : "Bağlantıyı Test Et"}</button>
                  <button type="button" class="btn g s" disabled=${mcpBusyId === srv.id} onClick=${() => setMcpModal({ server: srv, presetObj: mcpPresets.find(p => p.id === srv.preset) })}>Düzenle</button>
                  <button type="button" class="btn g s" disabled=${mcpBusyId === srv.id} onClick=${() => toggleMcpServer(srv)}>${srv.enabled ? "Duraklat" : "Etkinleştir"}</button>
                  <button type="button" class="btn g s" disabled=${mcpBusyId === srv.id} onClick=${() => deleteMcpServer(srv)}>Kaldır</button>
                </div>
              </li>`)}
            </ul>
          </div>`}
          <div class="gcc-mcp-presets" role="list" aria-label="Hazır MCP kurulumları">
            ${mcpPresets.map(p => {
              const linked = mcpData.servers.some(s => s.preset === p.id && s.enabled);
              return html`<div key=${p.id} role="listitem" class="gcc-mcp-preset">
                <div class="gcc-mcp-preset-top">
                  <span class=${"gcc-brand" + (p.id === "canva" ? " gcc-brand-canva" : "")} aria-hidden="true">${p.monogram || html`<${Icon} n=${p.icon || "server"} s=${20}/>`}</span>
                  <div><strong>${p.name}</strong><small>${linked ? "Bağlı · Akışta etkin" : "Tek tıkla kurulum"}</small></div>
                </div>
                <p>${p.description}</p>
                ${p.flows?.length > 0 && html`<div class="gcc-mcp-flows">${p.flows.slice(0, 3).map(f => html`<span key=${f}>${f}</span>`)}</div>`}
                <div class="gcc-mcp-preset-foot">
                  <button type="button" class=${linked ? "btn g s" : "btn s"} onClick=${() => { if (!auth.user) openAuth(p.name + " bağlamak için giriş yap."); else setMcpModal({ presetObj: p }); }}><${Icon} n="plug" s=${14}/> ${linked ? "Yeni uç ekle" : p.name + " Bağla"}</button>
                  ${(p.id === "canva" || p.id === "higgsfield") && html`<button type="button" class="btn g s" onClick=${() => onUseProvider(p.id, "")}>Stüdyo'da aç</button>`}
                </div>
              </div>`;
            })}
          </div>
        </section>`}
        ${section === "accounts" && html`<section class="gcc-integrations"><div><h2>Google Drive</h2><p>Doküman veya tablo seçip içeriğini Stüdyo taslağına ekle.</p></div><button type="button" class="btn g s" onClick=${()=>setDriveOpen(true)}>Drive’dan dosya seç</button></section>`}
        ${section === "accounts" && (GwsPanel || global.__gmGoogleWorkspacePanel) && html`<${GwsPanel || global.__gmGoogleWorkspacePanel} auth=${auth} onPrompt=${onPrompt} go=${go} onOpenDrivePicker=${() => setDriveOpen(true)}/>`}
        ${driveOpen && html`<${DriveImport} config=${driveConfig} close=${()=>setDriveOpen(false)} onFile=${async file=>{
          const draft=file.name+"\n"+file.content;
          if(draft.length>4000)throw new Error("Dosya adı ve içerik toplamı 4000 karakteri geçiyor. Daha kısa bir dosya seç.");
          if(await onPrompt(draft)===false)throw new Error("Dosya taslağa eklenemedi. Tekrar dene.");
        }}/>`}
        ${actionError && html`<p role="alert">${actionError}</p>`}
        ${keyProvider && html`<${KeyDialog} key=${accountKey + keyProvider.id} provider=${keyProvider} auth=${auth} close=${() => setKeyProvider(null)} onSaved=${saved}/>`}
        ${mcpModal && html`<${McpDialog} key=${accountKey + (mcpModal.server?.id || mcpModal.presetObj?.id || "new")} initial=${mcpModal} close=${() => setMcpModal(null)} onSaved=${() => { setMcpModal(null); loadMcp(); }}/>`}
      </div>`;
    };
  };
})(window);
