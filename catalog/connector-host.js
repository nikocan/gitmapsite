/* Account connections share one host flow; application addons keep their existing configuration. */
(function (global) {
  "use strict";
  global.GM_CONNECTOR_HOST = function ({React, html, Icon, UiDialog, DriveImport, api, LS, API, GhTokenForm, AppIntegrationsPage}) {
    const {useState, useEffect, useRef, useCallback} = React;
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
        if (selected.kind === "api_key" || id === "higgsfield" || id === "hostinger") {setKeyProvider(connector); return {refresh: false};}
        if (!["github", "google", "canva"].includes(id)) throw new Error("Bu hesap bağlantı türünü desteklemiyor.");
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
      return html`<div class="connector-workspace">
        ${returnToStudio && html`<div class="connector-back-row"><button type="button" class="btn g" onClick=${returnToStudio}><${Icon} n="arrowLeft" s=${16}/>Stüdyo’ya dön</button></div>`}
        ${section === "accounts" ? html`<${Center} key=${accountKey} accountKey=${accountKey} initialProvider=${initialProvider} providerRequest=${providerRequest} signedIn=${!!auth.user} loadConnectors=${loadConnectors} refreshKey=${refreshKey} onAction=${action} onEvent=${onEvent} onPrompt=${prompt} onSignIn=${() => openAuth("Bağlantılarını görmek için giriş yap.")} onOpenIntegrations=${() => setSection("integrations")}/>` : html`
          <div class="connector-back-row"><button type="button" class="btn g" onClick=${() => setSection("accounts")}><${Icon} n="arrowLeft" s=${16}/>Bağlantılara dön</button><span>Uygulama eklentileri</span></div>
          <${AppIntegrationsPage} auth=${auth} toast=${toast} go=${go}/>`}
        ${section === "accounts" && html`<section class="gcc-integrations"><div><h2>Google Drive</h2><p>Doküman veya tablo seçip içeriğini Stüdyo taslağına ekle.</p></div><button type="button" class="btn g s" onClick=${()=>setDriveOpen(true)}>Drive’dan dosya seç</button></section>`}
        ${driveOpen && html`<${DriveImport} config=${driveConfig} close=${()=>setDriveOpen(false)} onFile=${async file=>{
          const draft=file.name+"\n"+file.content;
          if(draft.length>4000)throw new Error("Dosya adı ve içerik toplamı 4000 karakteri geçiyor. Daha kısa bir dosya seç.");
          if(await onPrompt(draft)===false)throw new Error("Dosya taslağa eklenemedi. Tekrar dene.");
        }}/>`}
        ${actionError && html`<p role="alert">${actionError}</p>`}
        ${keyProvider && html`<${KeyDialog} key=${accountKey + keyProvider.id} provider=${keyProvider} auth=${auth} close=${() => setKeyProvider(null)} onSaved=${saved}/>`}
      </div>`;
    };
  };
})(window);
