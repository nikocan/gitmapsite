/* Gitmapp v6.106.0 — Yan Bağlantı Paneli
 * Sohbet solda kalır; sağ panelde sağlayıcının sayfası, adımlar ve anahtar alanı birlikte durur.
 * Sağlayıcı sayfaları (hPanel, GitHub…) çerçeve içinde açılmayı güvenlik nedeniyle reddeder;
 * bu yüzden sayfa ekranın sağ yarısına yerleşen ayrı bir pencerede açılır (noopener).
 * Giriş, Cloudflare/insan doğrulaması ve şifre her zaman kullanıcıdadır; Gitmapp yalnız
 * kullanıcının yapıştırdığı anahtarı sunucuya gönderir ve bağlantı durumunu izler.
 * GitHub, Google ve Canva yönlendirmeli (OAuth) bağlantısı da yan pencerede yürür.
 * Pencere Gitmapp'e döndüğünde "gm-connect" kanalıyla panele haber verir ve kendini kapatır.
 *
 * const { ConnectPane, CONNECT_GUIDES, sideWindowFeatures } = window.GitmappConnectPane({ React, html, Icon, api, track });
 */
(function (root) {
  "use strict";

  const CONNECT_GUIDES = Object.freeze({
    hostinger: Object.freeze({
      id: "hostinger", name: "Hostinger", monogram: "H", icon: "server",
      url: "https://hpanel.hostinger.com/profile/api",
      place: "hPanel › Profil › API",
      endpoint: "/api/connect/hostinger", field: "token", min: 20,
      placeholder: "Hostinger API anahtarı",
      steps: [
        "Sağdaki pencerede hPanel'e giriş yap. İnsan doğrulamasını ve şifreni sen gir.",
        "Profil › API sayfasında “Yeni anahtar oluştur”a bas, süresini seç.",
        "Oluşan anahtarı kopyala ve aşağıdaki alana yapıştır."
      ],
      done: "Hosting planların, alan adı sorgusu ve yayın seçenekleri Gitmapp'te açıldı."
    }),
    github: Object.freeze({
      id: "github", name: "GitHub", monogram: "G", icon: "github",
      url: "https://github.com/settings/tokens/new?scopes=repo,read:user&description=Gitmapp",
      place: "GitHub › Ayarlar › Erişim anahtarları",
      endpoint: "/api/connect/github-token", field: "token", min: 20,
      placeholder: "ghp_… ya da github_pat_…",
      steps: [
        "Sağdaki pencerede GitHub'a giriş yap.",
        "Açılan sayfada repo ve read:user izinleri seçili gelir; süreyi seçip “Generate token”a bas.",
        "ghp_ ile başlayan anahtarı kopyala ve aşağıya yapıştır."
      ],
      done: "Depoların, dalların ve PR'ların Gitmapp'e bağlandı.",
      oauthUrl: "https://github.com/login/oauth/authorize",
      oauthPlace: "GitHub › Uygulama izni",
      oauthSteps: [
        "“GitHub ile bağlan”a bas; sağda GitHub'ın onay penceresi açılır.",
        "Gerekirse GitHub'a giriş yap ve Gitmapp'e verilecek izinleri onayla.",
        "Onaydan sonra pencere kapanır, bağlantı burada görünür."
      ]
    }),
    google: Object.freeze({
      id: "google", name: "Google", monogram: "G", icon: "user", oauth: true,
      url: "https://myaccount.google.com/connections",
      place: "Google hesabı › Bağlantılar",
      steps: [
        "“Google ile bağlan”a bas; sağda Google'ın hesap seçme penceresi açılır.",
        "Hesabını seç ve izinleri onayla. Şifre ve doğrulama Google'da kalır.",
        "Onaydan sonra pencere kapanır, bağlantı burada görünür."
      ],
      done: "Gitmapp'e Google hesabınla da girebilirsin."
    }),
    canva: Object.freeze({
      id: "canva", name: "Canva", monogram: "C", icon: "image", oauth: true,
      url: "https://www.canva.com/",
      place: "Canva › İzin onayı",
      steps: [
        "“Canva ile bağlan”a bas; sağda Canva'nın onay penceresi açılır.",
        "Canva'ya giriş yap ve tasarım izinlerini onayla.",
        "Onaydan sonra pencere kapanır, bağlantı burada görünür."
      ],
      done: "Projen için Canva'da tasarım oluşturup PNG olarak geri alabilirsin."
    }),
    openai: Object.freeze({
      id: "openai", name: "OpenAI API", monogram: "O", icon: "cpu",
      url: "https://platform.openai.com/api-keys", place: "OpenAI Platform › API keys",
      endpoint: "/api/keys/openai", field: "key", min: 16, placeholder: "OpenAI API anahtarı",
      steps: ["OpenAI Platform hesabında API anahtarı oluştur.", "ChatGPT aboneliği API ücretlerini kapsamaz; API faturalandırmanı kontrol et.", "Anahtarı aşağıdaki gizli alana yapıştır. Anahtar sunucuda şifreli saklanır."],
      done: "Kişisel OpenAI API hesabın hazır. Model menüsünden bu ödeme hesabını seçebilirsin."
    })
  });
  const ORDER = ["openai", "hostinger", "github", "google", "canva"];
  const CHANNEL = "gm-connect", MARKER = "gm_side_oauth";

  // Pencereyi ekranın sağ kenarına yerleştir. Dar ekranda (telefon) normal sekme açılır.
  // keepRef: yönlendirmeli bağlantıda pencereyi Gitmapp adresine biz yönlendiririz; opener açılır açılmaz kesilir.
  function sideWindowFeatures(screenInfo, keepRef) {
    const s = screenInfo || {};
    const aw = Math.max(320, Number(s.availWidth) || 1280);
    const ah = Math.max(400, Number(s.availHeight) || 800);
    const tail = keepRef ? "" : "noopener,noreferrer";
    if (aw < 900) return tail;
    const width = Math.round(Math.min(900, Math.max(480, aw * 0.45)));
    const left = Math.round((Number(s.availLeft) || 0) + aw - width);
    const top = Math.round(Number(s.availTop) || 0);
    return `popup=yes,width=${width},height=${ah},left=${left},top=${top}` + (tail ? "," + tail : "");
  }

  // Yönlendirme Gitmapp'e döndüğünde (#github-baglandi vb.) çağrılır; yalnız yan pencere işaretliyse haber verir.
  const LANDINGS = Object.freeze({
    "github-baglandi": ["github", true], "google-baglandi": ["google", true], "canva-baglandi": ["canva", true],
    "github-anahtar": ["github", false, "GitHub yönlendirmeli bağlantısı bu sunucuda kapalı. Anahtarla bağlanabilirsin."],
    "baglanti-kapali": ["", false, "Bu bağlantı bu sunucuda henüz açılmadı."],
    "oturum-sona-erdi": ["", false, "Bağlantı için oturum süresi doldu. Tekrar dene."],
    "google-baska-hesap": ["google", false, "Bu Google hesabı başka bir Gitmapp hesabına bağlı. Farklı bir hesapla dene."]
  });
  function landingResult(hash, marker, now) {
    const v = String(hash || "").replace(/^#/, "").split("?")[0];
    const hit = LANDINGS[v];
    if (!hit || !marker || typeof marker.p !== "string" || !(now - Number(marker.at) < 10 * 60 * 1000)) return null;
    const provider = hit[0] || marker.p;
    if (provider !== marker.p) return null;
    return { provider, ok: hit[1], message: hit[2] || "" };
  }
  function handleSideLanding(win) {
    let marker = null;
    try { marker = JSON.parse(win.localStorage.getItem(MARKER) || "null"); } catch {}
    const result = landingResult(win.location.hash, marker, Date.now());
    if (!result) return false;
    try { win.localStorage.removeItem(MARKER); } catch {}
    try { const ch = new win.BroadcastChannel(CHANNEL); ch.postMessage(result); ch.close(); } catch {}
    // Yalnız betikle açılmış pencere kapanır; ana sekmede bu çağrı etkisizdir ve uygulama normal açılır.
    try { win.close(); } catch {}
    return true;
  }

  function displayUrl(raw) {
    try { const u = new URL(raw); return { host: u.hostname, path: (u.pathname + u.search).replace(/\/$/, "") }; }
    catch { return { host: "", path: "" }; }
  }

  function factory({ React, html, Icon, api, track }) {
    const { useState, useEffect, useRef, useCallback } = React;
    const signal = (name, meta) => { try { track && track(name, meta); } catch {} };

    function ConnectPane({ provider, auth, openAuth, onProviderChange, onOpenConnectors }) {
      const id = CONNECT_GUIDES[provider] ? provider : "hostinger";
      const guide = CONNECT_GUIDES[id];
      const [value, setValue] = useState("");
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState("");
      const [item, setItem] = useState(null);
      const [checking, setChecking] = useState(false);
      const [query, setQuery] = useState("");
      const [unavailable, setUnavailable] = useState(false);
      const request = useRef(0);
      const [windowOpened, setWindowOpened] = useState(false);
      const [justLinked, setJustLinked] = useState("");
      const alive = useRef(true), lock = useRef(false);
      const accountKey = auth?.user?.id || "guest", account = useRef(accountKey);
      account.current = accountKey;
      useEffect(() => { alive.current = true; return () => { alive.current = false; request.current++; }; }, []);

      const check = useCallback(async (fresh) => {
        const ticket = ++request.current;
        setUnavailable(false);
        if (!auth?.user) { setItem(null); setChecking(false); return; }
        const owner = account.current;
        setChecking(true);
        try {
          const res = await api("GET", id === "openai" ? "/api/ai/models" : "/api/me/connectors?provider=" + id + (fresh ? "&fresh=1" : ""));
          if (!alive.current || ticket !== request.current || owner !== account.current) return;
          const openaiAccount = id === "openai" ? res.byok?.find(x => x.provider === "openai") : null;
          setItem(id === "openai" ? {id,status:openaiAccount?.connected?"connected":"disconnected",connected:!!openaiAccount?.connected,account:openaiAccount?.last4?"••••"+openaiAccount.last4:null} : (res.items || []).find(x => x.id === id) || null);
        } catch {
          if (alive.current && ticket === request.current) { setItem(null); setUnavailable(true); }
        } finally { if (alive.current && ticket === request.current) setChecking(false); }
      }, [id, accountKey]);

      // Sağlayıcı değişince formu sıfırla ve durumu oku.
      useEffect(() => { setValue(""); setError(""); setJustLinked(""); setWindowOpened(false); setItem(null); check(false); }, [id, accountKey]);

      // Kullanıcı sağdaki pencereden Gitmapp'e döndüğünde durumu yenile.
      useEffect(() => {
        if (!windowOpened) return;
        const onFocus = () => check(true);
        addEventListener("focus", onFocus);
        return () => removeEventListener("focus", onFocus);
      }, [windowOpened, check]);

      // Yan pencereden gelen "bağlandı / olmadı" haberi.
      useEffect(() => {
        if (typeof BroadcastChannel === "undefined") return;
        const ch = new BroadcastChannel(CHANNEL);
        ch.onmessage = async (e) => {
          const d = e.data || {};
          if (!alive.current || d.provider !== id) return;
          setBusy(false);
          if (d.ok) {
            setError(""); setJustLinked("");
            dispatchEvent(new CustomEvent("gm:connectors-changed", { detail: { provider: id } }));
            signal("connect_pane", { query: "linked:" + id });
            try { await auth?.refresh?.(); } catch {}
            check(true);
          } else { setError(d.message || "Bağlantı tamamlanamadı. Tekrar dene."); signal("connect_pane", { query: "error:" + id }); }
        };
        return () => ch.close();
      }, [id, check]);

      async function startOauth() {
        if (lock.current || !auth?.user) return;
        if (!oauthTarget) { setError(item && item.configured === false ? guide.name + " bağlantısı bu sunucuda henüz açılmadı. Yönetici ayarladığında kullanılabilir." : "Bağlantı bilgisi alınamadı. Yeniden kontrol edip tekrar dene."); return; }
        lock.current = true; setBusy(true); setError("");
        // Pencereyi tıklamayla aynı anda aç (engelleyiciye takılmaz), sonra adresini ver.
        const w = window.open("about:blank", "gm-connect-oauth", sideWindowFeatures(typeof screen !== "undefined" ? screen : null, true));
        try { if (w) w.opener = null; } catch {}
        const owner = account.current;
        try {
          const res = await api("POST", "/api/auth/link");
          if (!alive.current || owner !== account.current) { try { w && w.close(); } catch {} return; }
          try { localStorage.setItem(MARKER, JSON.stringify({ p: id, at: Date.now() })); } catch {}
          const base = String(((typeof window !== "undefined" && window.GMS_CONFIG) || {}).api || "").replace(/\/$/, "");
          const target = base + oauthTarget + "?link=" + encodeURIComponent(res.link);
          setWindowOpened(true);
          signal("connect_pane", { query: "oauth:" + id });
          if (w && !w.closed) w.location.href = target; else window.location.assign(target);
        } catch (e) {
          try { w && w.close(); } catch {}
          if (alive.current) { setBusy(false); setError(e?.message || "Bağlantı başlatılamadı. Tekrar dene."); }
        } finally { lock.current = false; }
      }

      function openSide() {
        const features = sideWindowFeatures(typeof screen !== "undefined" ? screen : null);
        window.open(guide.url, "gm-connect-" + id, features);
        setWindowOpened(true);
        signal("connect_pane", { query: "open:" + id });
      }

      async function save(event) {
        event.preventDefault();
        if (lock.current || !auth?.user) return;
        const clean = value.trim();
        if (clean.length < guide.min || /\s/.test(clean)) { setError("Anahtar eksik ya da boşluk içeriyor. Tamamını tekrar kopyala."); return; }
        const owner = account.current;
        lock.current = true; setBusy(true); setError("");
        try {
          const res = await api("PUT", guide.endpoint, { [guide.field]: clean });
          if (!alive.current || owner !== account.current) return;
          setValue("");
          if(id !== "openai")auth.patch?.(id === "github" ? { github: res.login } : { [id]: res.last4 });
          if(id === "openai")dispatchEvent(new Event("gm:models"));
          setJustLinked(id === "github" ? (res.login || "") : (res.last4 ? "••••" + res.last4 : ""));
          dispatchEvent(new CustomEvent("gm:connectors-changed", { detail: { provider: id } }));
          signal("connect_pane", { query: "linked:" + id });
          try { await auth.refresh?.(); } catch {}
          await check(true);
        } catch (e) {
          if (alive.current && owner === account.current) setError(e?.message || "Bağlantı kurulamadı. Anahtarı kontrol edip tekrar dene.");
          signal("connect_pane", { query: "error:" + id });
        } finally { lock.current = false; if (alive.current) setBusy(false); }
      }

      const connected = !!(item && item.connected && ["connected", "linked"].includes(item.status));
      const attention = !!(item && item.connected && !connected);
      const connectAction = (item?.actions || []).find(a => a.id === "connect" || a.id === "reconnect");
      const oauthTarget = connectAction && connectAction.kind === "oauth" && connectAction.enabled !== false ? connectAction.target : "";
      const useOauth = !!oauthTarget || !!guide.oauth;
      const steps = useOauth && guide.oauthSteps ? guide.oauthSteps : guide.steps;
      const shownUrl = useOauth && guide.oauthUrl ? guide.oauthUrl : guide.url;
      const place = useOauth && guide.oauthPlace ? guide.oauthPlace : guide.place;
      const { host, path } = displayUrl(shownUrl);
      const stepDone = n => connected || (n === 0 && windowOpened);

      const matches = ORDER.filter(pid => CONNECT_GUIDES[pid].name.toLowerCase().includes(query.trim().toLowerCase()));
      return html`<section class="gm-cp" aria-label=${guide.name + " bağlantısı"}>
        <label class="gm8-find"><${Icon} n="search" s=${17}/>
          <input type="search" placeholder="Bağlantı ara" aria-label="Bağlantı ara" value=${query} onInput=${e=>setQuery(e.target.value)}/>
        </label>
        ${!matches.length && html`<p role="status">Hizmet bulunamadı. <button type="button" class="gm-cp-ghost" onClick=${()=>setQuery("")}>Tümünü göster</button></p>`}
        <div class="gm-cp-providers" role="group" aria-label="Bağlanacak hesap">
          ${matches.map(pid => html`<button key=${pid} type="button" class="gm-cp-chip" aria-pressed=${pid === id} disabled=${busy} onClick=${() => {setQuery("");onProviderChange?.(pid)}}>
            <span class="gm-cp-mono" aria-hidden="true">${CONNECT_GUIDES[pid].monogram}</span>${CONNECT_GUIDES[pid].name}
          </button>`)}
        </div>

        ${id==="google" && html`<p class="gm8-note">Google ile giriş, Gmail okuma izni vermez. Posta için Gmail erişimini ayrıca onayla.</p>`}
        ${(unavailable || attention) && html`<div class="gm-cp-warn" role="status">${item?.message || "Bağlantı doğrulanamadı."}
          <button type="button" class="gm-cp-ghost" disabled=${checking} onClick=${()=>check(true)}>Tekrar dene</button>
        </div>`}
        <div class="gm-cp-browser">
          <div class="gm-cp-bar">
            <span class="gm-cp-lock" aria-hidden="true"><${Icon} n="lock" s=${12}/></span>
            <span class="gm-cp-url" title=${shownUrl}><b>${host}</b>${path}</span>
            <button type="button" class="gm-cp-ib" title="Adresi kopyala" aria-label="Adresi kopyala" onClick=${() => { try { navigator.clipboard.writeText(shownUrl); } catch {} }}><${Icon} n="copy" s=${14}/></button>
            <button type="button" class="gm-cp-ib" title="Sağdaki pencerede aç" aria-label=${guide.name + " sayfasını yan pencerede aç"} onClick=${openSide}><${Icon} n="external" s=${14}/></button>
          </div>
          <div class="gm-cp-view">
            <div class="gm-cp-site"><span class="gm-cp-mono lg" aria-hidden="true">${guide.monogram}</span><div><strong>${host}</strong><small>${place}</small></div></div>
            <p>${useOauth ? "Onay sayfası ekranın sağına yerleşen ayrı bir pencerede açılır. Giriş ve izin onayı sende kalır; bitince pencere kendiliğinden kapanır." : "Bu sayfa güvenlik nedeniyle panelin içinde gösterilemez. Ekranın sağına yerleşen ayrı bir pencerede açılır; giriş, insan doğrulaması ve şifre sende kalır."}</p>
            ${useOauth
              ? html`<button type="button" class="gm-cp-primary" onClick=${startOauth} disabled=${busy || connected}>${busy ? "Onay bekleniyor…" : connected ? guide.name + " bağlı" : guide.name + " ile bağlan"}</button>`
              : html`<button type="button" class="gm-cp-primary" onClick=${openSide}>${windowOpened ? "Pencereyi yeniden aç" : guide.name + " sayfasını aç"}</button>`}
          </div>
        </div>

        ${!auth?.user ? html`<div class="gm-cp-note"><p>Anahtarı hesabına kaydetmek için önce Gitmapp'e giriş yap.</p><button type="button" class="gm-cp-primary" onClick=${() => openAuth?.("Bağlantı kurmak için giriş yap.")}>Giriş yap</button></div>` : html`
        <details class="gm8-guide"><summary>Nasıl bağlanırım?</summary><ol class="gm-cp-steps">
          ${steps.map((s, n) => html`<li key=${n} class=${stepDone(n) ? "done" : ""}><span class="gm-cp-num" aria-hidden="true">${stepDone(n) ? html`<${Icon} n="check" s=${12}/>` : n + 1}</span><span>${s}</span></li>`)}
        </ol></details>

        ${connected ? html`<div class="gm-cp-ok" role="status">
            <${Icon} n="checkCircle" s=${18}/>
            <div><strong>${guide.name} bağlı${justLinked ? " · " + justLinked : item?.account ? " · " + item.account : ""}</strong><small>${guide.done}</small></div>
          </div>
          <div class="gm-cp-row"><button type="button" class="gm-cp-ghost" onClick=${() => check(true)} disabled=${checking}>${checking ? "Kontrol ediliyor…" : "Yeniden kontrol et"}</button>${onOpenConnectors && html`<button type="button" class="gm-cp-ghost" onClick=${onOpenConnectors}>Tüm bağlantılar</button>`}</div>
          ${guide.endpoint && html`<details class="gm-cp-more"><summary>Anahtarı değiştir</summary>${form()}</details>`}`
        : html`
          ${guide.endpoint && (useOauth ? html`<details class="gm-cp-more"><summary>Bunun yerine anahtarla bağlan</summary>${form()}</details>` : form())}
          ${useOauth && error && html`<p class="gm-cp-err" role="alert">${error}</p>`}
          <p class="gm-cp-status" aria-live="polite">${checking ? "Bağlantı durumu kontrol ediliyor…" : windowOpened ? "Pencereden döndüğünde durum kendiliğinden yenilenir." : "Henüz bağlı değil."}</p>`}
        `}
      </section>`;

      function form() {
        return html`<form class="gm-cp-form" onSubmit=${save}>
          <label class="gm-cp-label" for=${"gm-cp-key-" + id}>API anahtarı</label>
          <div class="gm-cp-input">
            <input id=${"gm-cp-key-" + id} class="in" type="password" autocomplete="off" spellcheck="false" value=${value} onInput=${e => setValue(e.target.value)} placeholder=${guide.placeholder}/>
            <button type="submit" class="gm-cp-primary" disabled=${busy || value.trim().length < guide.min}>${busy ? "Doğrulanıyor…" : "Bağla"}</button>
          </div>
          <small class="gm-cp-hint">Anahtar yalnız Gitmapp sunucusuna gönderilir, şifreli saklanır ve bir daha gösterilmez.</small>
          ${error && html`<p class="gm-cp-err" role="alert">${error}</p>`}
        </form>`;
      }
    }

    return { ConnectPane, CONNECT_GUIDES, sideWindowFeatures };
  }

  factory.CONNECT_GUIDES = CONNECT_GUIDES;
  factory.sideWindowFeatures = sideWindowFeatures;
  factory.landingResult = landingResult;
  factory.handleSideLanding = handleSideLanding;
  if (root.location && root.localStorage) handleSideLanding(root);
  root.GitmappConnectPane = factory;
})(typeof window !== "undefined" ? window : globalThis);
