/* Gitmapp v6.105.0 — Yan Bağlantı Paneli
 * Sohbet solda kalır; sağ panelde sağlayıcının sayfası, adımlar ve anahtar alanı birlikte durur.
 * Sağlayıcı sayfaları (hPanel, GitHub…) çerçeve içinde açılmayı güvenlik nedeniyle reddeder;
 * bu yüzden sayfa ekranın sağ yarısına yerleşen ayrı bir pencerede açılır (noopener).
 * Giriş, Cloudflare/insan doğrulaması ve şifre her zaman kullanıcıdadır; Gitmapp yalnız
 * kullanıcının yapıştırdığı anahtarı sunucuya gönderir ve bağlantı durumunu izler.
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
      done: "Depoların, dalların ve PR'ların Gitmapp'e bağlandı."
    }),
    higgsfield: Object.freeze({
      id: "higgsfield", name: "Higgsfield", monogram: "H", icon: "image",
      url: "https://open.higgsfield.ai/",
      place: "open.higgsfield.ai › API Keys",
      endpoint: "/api/connect/higgsfield", field: "key", min: 16,
      placeholder: "Tam Higgsfield API anahtarı",
      steps: [
        "Sağdaki pencerede Higgsfield hesabına giriş yap.",
        "API Keys bölümünde yeni bir anahtar oluştur.",
        "Anahtarı boşluk bırakmadan kopyala ve aşağıya yapıştır."
      ],
      done: "Görsel ve video üretimi Higgsfield bakiyenle çalışmaya hazır."
    })
  });
  const ORDER = ["hostinger", "github", "higgsfield"];

  // Pencereyi ekranın sağ kenarına yerleştir. Dar ekranda (telefon) normal sekme açılır.
  function sideWindowFeatures(screenInfo) {
    const s = screenInfo || {};
    const aw = Math.max(320, Number(s.availWidth) || 1280);
    const ah = Math.max(400, Number(s.availHeight) || 800);
    if (aw < 900) return "noopener,noreferrer";
    const width = Math.round(Math.min(900, Math.max(480, aw * 0.45)));
    const left = Math.round((Number(s.availLeft) || 0) + aw - width);
    const top = Math.round(Number(s.availTop) || 0);
    return `popup=yes,width=${width},height=${ah},left=${left},top=${top},noopener,noreferrer`;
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
      const [windowOpened, setWindowOpened] = useState(false);
      const [justLinked, setJustLinked] = useState("");
      const alive = useRef(true), lock = useRef(false);
      const accountKey = auth?.user?.id || "guest", account = useRef(accountKey);
      account.current = accountKey;
      useEffect(() => () => { alive.current = false; }, []);

      const check = useCallback(async (fresh) => {
        if (!auth?.user) { setItem(null); return; }
        const owner = account.current;
        setChecking(true);
        try {
          const res = await api("GET", "/api/me/connectors?provider=" + id + (fresh ? "&fresh=1" : ""));
          if (!alive.current || owner !== account.current) return;
          setItem((res.items || []).find(x => x.id === id) || null);
        } catch { if (alive.current) setItem(null); }
        finally { if (alive.current) setChecking(false); }
      }, [id, accountKey]);

      // Sağlayıcı değişince formu sıfırla ve durumu oku.
      useEffect(() => { setValue(""); setError(""); setJustLinked(""); setWindowOpened(false); check(false); }, [id, accountKey]);

      // Kullanıcı sağdaki pencereden Gitmapp'e döndüğünde durumu yenile.
      useEffect(() => {
        if (!windowOpened) return;
        const onFocus = () => check(true);
        addEventListener("focus", onFocus);
        return () => removeEventListener("focus", onFocus);
      }, [windowOpened, check]);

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
          auth.patch?.(id === "github" ? { github: res.login } : { [id]: res.last4 });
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

      const connected = !!(item && item.connected && ["connected", "linked", "unknown"].includes(item.status));
      const attention = !!(item && item.connected && !connected);
      const { host, path } = displayUrl(guide.url);
      const stepDone = n => connected || (n === 0 && windowOpened);

      return html`<section class="gm-cp" aria-label=${guide.name + " bağlantısı"}>
        <div class="gm-cp-providers" role="group" aria-label="Bağlanacak hesap">
          ${ORDER.map(pid => html`<button key=${pid} type="button" class="gm-cp-chip" aria-pressed=${pid === id} onClick=${() => onProviderChange?.(pid)}>
            <span class="gm-cp-mono" aria-hidden="true">${CONNECT_GUIDES[pid].monogram}</span>${CONNECT_GUIDES[pid].name}
          </button>`)}
        </div>

        <div class="gm-cp-browser">
          <div class="gm-cp-bar">
            <span class="gm-cp-lock" aria-hidden="true"><${Icon} n="lock" s=${12}/></span>
            <span class="gm-cp-url" title=${guide.url}><b>${host}</b>${path}</span>
            <button type="button" class="gm-cp-ib" title="Adresi kopyala" aria-label="Adresi kopyala" onClick=${() => { try { navigator.clipboard.writeText(guide.url); } catch {} }}><${Icon} n="copy" s=${14}/></button>
            <button type="button" class="gm-cp-ib" title="Sağdaki pencerede aç" aria-label=${guide.name + " sayfasını yan pencerede aç"} onClick=${openSide}><${Icon} n="external" s=${14}/></button>
          </div>
          <div class="gm-cp-view">
            <div class="gm-cp-site"><span class="gm-cp-mono lg" aria-hidden="true">${guide.monogram}</span><div><strong>${host}</strong><small>${guide.place}</small></div></div>
            <p>Bu sayfa güvenlik nedeniyle panelin içinde gösterilemez. Ekranın sağına yerleşen ayrı bir pencerede açılır; giriş, insan doğrulaması ve şifre sende kalır.</p>
            <button type="button" class="gm-cp-primary" onClick=${openSide}>${windowOpened ? "Pencereyi yeniden aç" : guide.name + " sayfasını aç"}</button>
          </div>
        </div>

        ${!auth?.user ? html`<div class="gm-cp-note"><p>Anahtarı hesabına kaydetmek için önce Gitmapp'e giriş yap.</p><button type="button" class="gm-cp-primary" onClick=${() => openAuth?.("Bağlantı kurmak için giriş yap.")}>Giriş yap</button></div>` : html`
        <ol class="gm-cp-steps">
          ${guide.steps.map((s, n) => html`<li key=${n} class=${stepDone(n) ? "done" : ""}><span class="gm-cp-num" aria-hidden="true">${stepDone(n) ? html`<${Icon} n="check" s=${12}/>` : n + 1}</span><span>${s}</span></li>`)}
        </ol>

        ${connected ? html`<div class="gm-cp-ok" role="status">
            <${Icon} n="checkCircle" s=${18}/>
            <div><strong>${guide.name} bağlı${justLinked ? " · " + justLinked : item?.account ? " · " + item.account : ""}</strong><small>${guide.done}</small></div>
          </div>
          <div class="gm-cp-row"><button type="button" class="gm-cp-ghost" onClick=${() => check(true)} disabled=${checking}>${checking ? "Kontrol ediliyor…" : "Yeniden kontrol et"}</button>${onOpenConnectors && html`<button type="button" class="gm-cp-ghost" onClick=${onOpenConnectors}>Tüm bağlantılar</button>`}</div>
          <details class="gm-cp-more"><summary>Anahtarı değiştir</summary>${form()}</details>`
        : html`
          ${attention && html`<p class="gm-cp-warn" role="status"><${Icon} n="alert" s=${14}/> ${item.message || "Bağlantı kontrol edilemedi."}</p>`}
          ${form()}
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
  root.GitmappConnectPane = factory;
})(typeof window !== "undefined" ? window : globalThis);
