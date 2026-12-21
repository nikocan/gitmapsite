/* User-submitted connection requests and the shared conversation timeline. */
(function (root) {
  "use strict";

  const providers = {
    openai: { name: "OpenAI API", icon: "cpu", match: /\bopen\s?ai\b/, keyUrl: "https://platform.openai.com/api-keys", keyMin: 16 },
    github: { name: "GitHub", icon: "github", match: /\bgithub\b/, keyMin: 20 },
    canva: { name: "Canva", icon: "palette", match: /\bcanva\b/ },
    hostinger: { name: "Hostinger", icon: "server", match: /\bhostinger\b/, keyMin: 20 },
    google: { name: "Google", icon: "user", match: /\bgoogle\b/ },
    drive: { name: "Google Drive", icon: "drive", match: /\b(?:google\s+drive|drive)\b/ }
  };
  const keyPaths = { openai: "/api/keys/openai", hostinger: "/api/connect/hostinger" };
  const oauthPaths = { github: "/api/auth/oauth/github/start", google: "/api/auth/oauth/google/start", canva: "/api/auth/canva/start" };
  const providerSites = { openai: "https://openai.com", github: "https://github.com", canva: "https://www.canva.com", higgsfield: "https://higgsfield.ai", hostinger: "https://www.hostinger.com", google: "https://www.google.com", drive: "https://drive.google.com" };
  const fold = text => text.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
  const compact = text => String(text || "").replace(/\s+/g, " ").trim();
  const secret = /(?:-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----|\b(?:sk-(?:proj-)?[\w-]{16,}|ghp_[\w-]{20,}|github_pat_[\w-]{20,}|sbp_[\w-]{16,}|sb_secret_[\w-]{16,}|gfa_[\w-]{16,}|EAA[A-Za-z0-9]{40,})(?=$|[^\w-]))/g;

  function webAddress(value) {
    if (typeof value !== "string" || !/^https?:\/\//i.test(value) || value.length > 2048 || /[\s\\]/.test(value)) return null;
    try {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url : null;
    } catch { return null; }
  }

  function request(value) {
    const line = String(value || "").trim();
    if (!line || /^["'`>#\/]/.test(line) || /[\r\n]/.test(line)) return null;
    const address = line.match(/https?:\/\/[^\s<>"']+/i)?.[0]?.replace(/[.,;!?]+$/, "");
    if (address) {
      const url = webAddress(address);
      const rest = fold(line.replace(address, "").replace(/<\s*>/, "")).replace(/[.!?;,]/g, "").trim();
      if (url && (!rest || /^(?:(?:su|bu)\s+)?(?:(?:web\s+)?(?:sayfayi|sayfayi yeni sekmede|siteyi|adresi|linki|baglantiyi)\s+)?(?:yeni sekmede\s+)?(?:ac|goster)(?:abilir misin)?$/.test(rest))) {
        return { kind: "web", url: url.href };
      }
      return null;
    }
    if (line.length > 320) return null;
    const text = fold(line).replace(/['’]/g, " ").replace(/\s+/g, " ");
    const ids = Object.keys(providers).filter(id => providers[id].match.test(text) && !(id === "google" && providers.drive.match.test(text)));
    if (ids.length !== 1 || /\b(?:nasil|nedir|istemiyorum|baglama|ekleme|baglantiyi kes|baglantisini kes|cikar|kaldir|ornegin|ornegi|cumlesini|simule|yazma|paylas)\b/.test(text)) return null;
    const id = ids[0];
    if (id === "google" && /\b(?:gmail|takvim|calendar|docs|sheets|analytics|maps)\b/.test(text)) return null;
    if (id === "drive" && /\b(?:dosya\w*|belge\w*|drive)\b.*\b(?:sec|aktar|ice aktar|ac|ekle|bagla)(?:abilir misin)?[.!?\s]*$/.test(text)) return { kind: "service", id, mode: "use" };
    if (/\b(?:bagli mi|etkin mi|aktif mi|calisiyor mu|baglanmis mi|acik mi|baglanti\w* durum\w*|baglanti\w* kontrol et|durumunu kontrol et|anahtar(?:i|im)? var mi)\b/.test(text)) return { kind: "service", id, mode: "status" };
    if (/\b(?:bagla(?:mak istiyorum|yabilir misin)?|baglan(?:mak istiyorum|abilir misin)?|(?:anahtar\w*|hesab\w*|entegrasyon\w*|baglanti\w*) (?:olustur|ekle|kur)(?:mek istiyorum|mak istiyorum|yabilir misin)?)(?:[.!?\s]*$)/.test(text)) {
      if (id !== "drive") return { kind: "service", id, mode: "setup" };
    }
    return null;
  }

  const withoutCredentials = text => String(text || "").replace(secret, "");
  const hasCredentials = text => withoutCredentials(text) !== text;

  function localTurn(text) {
    const scrubbed = withoutCredentials(text).trim();
    const tool = request(scrubbed);
    if (!tool) return null;
    return {
      userText: scrubbed === text ? text : scrubbed,
      reply: {
        role: "assistant", tool,
        content: tool.kind === "web" ? "Web bağlantısı hazır." : providers[tool.id].name + " bağlantı kartı hazır."
      }
    };
  }

  function readService(tool, connectionState, models) {
    if (tool?.kind !== "service" || !Object.hasOwn(providers, tool.id)) return null;
    if (tool.id === "openai") {
      const account = models?.byok?.find(item => item.provider === "openai");
      return account ? { status: account.connected ? "saved" : "disconnected", setup: true, method: "api_key" } : null;
    }
    const connector = connectionState?.items?.find(item => item.id === tool.id);
    const action = connector?.actions?.find(item => ["connect", "reconnect"].includes(item.id) && item.enabled);
    return connector ? { status: connector.status, message: connector.message, setup: !!action, method: action?.kind } : null;
  }

  function pending(tool, services, models, signedIn) {
    if (tool?.mode !== "setup") return false;
    const service = readService(tool, services, models);
    return !signedIn || !!service?.setup && !["connected", "linked", "saved"].includes(service.status);
  }

  function turns(messages, isPending = () => false, running = false) {
    const items = [];
    for (const [index, message] of messages.entries()) {
      if (message.role === "user") {
        items.push({ index, title: compact(message.content).slice(0, 110) || "Ekli dosya", preview: "", state: "" });
      } else if (items.length) {
        const item = items.at(-1);
        if (message.content) item.preview = compact(message.content).slice(0, 200);
        item.state = message.log?.running || message.st?.includes("run") ? "running"
          : message.err || message.st?.includes("failed") ? "error"
          : isPending(message.tool) || message.st?.some(state => ["ask", "waiting_connection", "waiting_approval"].includes(state)) ? "waiting"
          : message.stopped || message.log?.stopped ? "stopped" : message.tool ? "ready" : "done";
      }
    }
    if (running && items.length) items.at(-1).state = "running";
    return items;
  }

  function create({ React, html, Icon, api, GhTokenForm, onEvent }) {
    const { useEffect, useRef, useState } = React;
    const { SourceCard, PublisherMark } = root.GitmappSourceCards.create({ React, html, Icon });
    const previews = new Map();
    function WebCard({ url, auth }) {
      const [metadata, setMetadata] = useState(null);
      useEffect(() => {
        let alive = true;
        setMetadata(null);
        if (!auth?.user) return;
        // Only a user-submitted URL is inspected. The existing authenticated endpoint
        // applies its request budget and public-network restrictions.
        const key = auth.user.id + ":" + url.href;
        if (!previews.has(key)) {
          if (previews.size >= 48) previews.delete(previews.keys().next().value);
          previews.set(key, api("POST", "/api/research/web", { query: url.href }).catch(() => null));
        }
        previews.get(key).then(result => {
          if (!alive || !result?.sources?.[0]) return;
          const source = result.sources[0];
          const cover = result.images?.find(image => image.sourceUrl === source.url);
          setMetadata({ ...source, imageUrl: source.imageUrl || cover?.thumbnail || cover?.url });
        });
        return () => { alive = false; };
      }, [auth?.user?.id, url.href]);
      return html`<div class="gm-tool-web" data-conversation-tool="web"><${SourceCard}
        item=${metadata || { url: url.href, title: url.hostname + (url.pathname !== "/" ? url.pathname : ""), description: "Web bağlantısı" }} compact=${true}>
        <button type="button" onClick=${() => { root.dispatchEvent(new CustomEvent("gm:magic-panel", { detail: { tab: "web", url: url.href } })); onEvent?.("web_preview"); }}>Önizle <${Icon} n="external" s=${14}/></button>
      </${SourceCard}></div>`;
    }
    const statusLabels = {
      connected: "Erişim doğrulandı", linked: "Giriş hesabı bağlı", saved: "Anahtar kayıtlı", disconnected: "Bağlı değil",
      unconfigured: "Kurulum gerekiyor", expired: "Yeniden bağla", limited: "Erişim sınırlı", rate_limited: "İstek sınırına ulaşıldı",
      error: "Kontrol edilemedi", unknown: "Henüz doğrulanmadı", waiting: "Girdi gerekiyor"
    };

    function CredentialForm({ id, onSaved }) {
      const provider = providers[id];
      const [value, setValue] = useState("");
      const [state, setState] = useState("idle");
      const lock = useRef(false);
      const controller = useRef(null);
      useEffect(() => () => controller.current?.abort(), []);

      async function save(event) {
        event.preventDefault();
        const key = value.trim();
        if (lock.current || key.length < provider.keyMin || /\s/.test(key)) return;
        lock.current = true;
        controller.current = new AbortController();
        const signal = controller.current.signal;
        setState("busy");
        try {
          const result = await api("PUT", keyPaths[id], id === "hostinger" ? { token: key } : { key }, signal);
          if (signal.aborted) return;
          setValue("");
          setState("saved");
          onSaved(result);
        } catch {
          if (!signal.aborted) setState("error");
        } finally {
          lock.current = false;
        }
      }

      if (state === "saved") return html`<p role="status" class="gm-tool-confirm"><${Icon} n="check" s=${15}/> Anahtar kaydedildi.</p>`;
      return html`<form class="gm-tool-form" onSubmit=${save}>
        <label><span>API anahtarı</span><input type="password" class="in" autoComplete="off" spellCheck=${false} required maxLength=${400} value=${value} onInput=${event => setValue(event.target.value)} /></label>
        <small>Anahtar Gitmapp hesabında şifreli saklanır.</small>
        ${state === "error" && html`<p role="alert">Anahtar doğrulanamadı. Anahtarı ve hizmet erişimini kontrol edip tekrar dene.</p>`}
        <div class="gm-tool-actions">
          <button type="submit" class="btn s" disabled=${state === "busy" || value.trim().length < provider.keyMin || /\s/.test(value.trim())}>${state === "busy" ? "Doğrulanıyor…" : "Doğrula ve bağla"}</button>
          ${provider.keyUrl && html`<a class="btn g s" href=${provider.keyUrl} target="_blank" rel="noopener noreferrer">Anahtar sayfasını aç <${Icon} n="external" s=${14}/></a>`}
        </div>
      </form>`;
    }

    function Card({ tool, auth, services, models, health, openAuth, refresh, onOAuth, onDrive, onManage, onUse, inline = false }) {
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState("");
      const oauthLock = useRef(false);
      const controller = useRef(null);
      useEffect(() => () => controller.current?.abort(), []);

      if (tool?.kind === "web") {
        const url = webAddress(tool.url);
        if (!url) return null;
        return html`<${WebCard} url=${url} auth=${auth}/>`;
      }
      if (tool?.kind !== "service" || !Object.hasOwn(providers, tool.id)) return null;
      const id = tool.id, provider = providers[id], signedIn = !!auth.user;
      const drive = id === "drive";
      const service = readService(tool, services, models?.data);
      const loadError = id === "openai" ? models?.data?.catalogFailed : services?.error;
      const awaiting = pending(tool, services, models?.data, signedIn);
      const hasAccount = ["connected", "linked", "saved"].includes(service?.status);
      const canUse = id === "github" || id === "canva";
      const label = drive ? health?.drivePicker ? "Dosya seçilebilir" : "Kurulum gerekiyor"
        : awaiting ? statusLabels.waiting : !signedIn ? "Giriş gerekiyor"
        : service ? statusLabels[service.status] : loadError ? "Kontrol edilemedi" : "Durum kontrol ediliyor";

      async function authorize() {
        if (oauthLock.current || !Object.hasOwn(oauthPaths, id)) return;
        oauthLock.current = true;
        controller.current = new AbortController();
        const signal = controller.current.signal;
        setBusy(true);
        setError("");
        try {
          const result = await api("POST", "/api/auth/link", undefined, signal);
          if (signal.aborted) return;
          if (!result.link) throw new Error();
          onEvent("authorize", id);
          onOAuth(id, oauthPaths[id] + "?link=" + encodeURIComponent(result.link));
        } catch {
          if (!signal.aborted) setError("Yetkilendirme başlatılamadı. Bağlantını kontrol edip tekrar dene.");
        } finally {
          oauthLock.current = false;
          if (!signal.aborted) setBusy(false);
        }
      }
      function saved(result) {
        if (id !== "openai" && result?.last4) auth.patch({ [id]: result.last4 });
        onEvent("credential_saved", id);
        refresh(id);
      }

      return html`<details open class="gm-tool-card" data-conversation-tool=${id}>
        <summary>
          <${PublisherMark} url=${providerSites[id]} name=${provider.name} showName=${false}/>
          <span class="gm-tool-heading"><strong>${provider.name}</strong><small>${drive ? "Dosya aktarımı" : "Hesap bağlantısı"}</small></span>
          <span class="gm-tool-state" data-state=${awaiting ? "waiting" : hasAccount ? "ready" : label === "Durum kontrol ediliyor" ? "running" : "idle"} role="status"><i aria-hidden="true"></i>${label}</span>
          <${Icon} n="chevDown" s=${16}/>
        </summary>
        <div class="gm-tool-body">
          <p>${drive ? health?.drivePicker ? "Bir Drive dosyası seç ve bu sohbete ekle." : "Google Drive dosya seçici bu ortamda yapılandırılmamış."
            : !signedIn ? "Bu bağlantıyı yönetmek için Gitmapp hesabına giriş yap."
            : service?.message || (service ? id === "openai" ? "OpenAI hesabındaki API anahtarıyla GPT modellerini kullanabilirsin." : "" : loadError ? "Bağlantı durumunu yeniden kontrol edebilirsin." : "Hesap bilgileri alınıyor.")}</p>
          ${drive ? health?.drivePicker && html`<button type="button" class="btn s" onClick=${onDrive}>Drive’dan dosya seç</button>`
            : !signedIn ? html`<button type="button" class="btn s" onClick=${() => openAuth("Bağlantılarını yönetmek için giriş yap.")}>Giriş yap</button>`
            : awaiting && service?.method === "api_key" && id === "github" ? html`<${GhTokenForm} auth=${auth} onDone=${saved}/>`
            : awaiting && service?.method === "api_key" && Object.hasOwn(keyPaths, id) ? html`<${CredentialForm} id=${id} onSaved=${saved}/>`
            : html`<div class="gm-tool-actions">
              ${awaiting && service?.method === "oauth" && html`<button type="button" class="btn s" disabled=${busy} onClick=${authorize}>${busy ? "Hazırlanıyor…" : provider.name + " ile yetkilendir"} <${Icon} n="external" s=${14}/></button>`}
              ${hasAccount && canUse && html`<button type="button" class="btn s" onClick=${() => onUse(id)}>Stüdyo’da aç</button>`}
              ${(service || loadError) && !awaiting && html`<button type="button" class="btn g s" onClick=${() => onManage(id)}>${inline ? "Durumu yenile" : id === "openai" ? "API anahtarlarım" : "Bağlantıyı yönet"}</button>`}
              ${(loadError || service && ["error", "unknown", "rate_limited"].includes(service.status)) && html`<button type="button" class="btn g s" disabled=${services?.loading} onClick=${() => refresh(id, true)}>Yeniden kontrol et</button>`}
            </div>`}
          ${error && html`<p role="alert">${error}</p>`}
        </div>
      </details>`;
    }

    const turnLabels = { running: "Sürüyor", waiting: "Girdi gerekiyor", error: "Tamamlanamadı", stopped: "Durduruldu", ready: "Kart hazır", done: "Tamamlandı" };
    function Timeline({ messages, scrollRef, running, isPending, visible = true }) {
      const items = turns(messages, isPending, running);
      const [current, setCurrent] = useState(null);
      const disclosure = useRef(null);
      const targetOf = index => scrollRef.current?.querySelector('[data-conversation-turn="' + index + '"]');
      useEffect(() => {
        const box = scrollRef.current;
        if (!visible || !box || items.length < 2) return;
        let frame;
        function update() {
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(() => {
            const top = box.getBoundingClientRect().top + 72;
            const active = items.findLast(({ index }) => targetOf(index)?.getBoundingClientRect().top <= top) || items[0];
            setCurrent(active.index);
          });
        }
        update();
        box.addEventListener("scroll", update, { passive: true });
        return () => { box.removeEventListener("scroll", update); cancelAnimationFrame(frame); };
      }, [visible, items.length, messages.length]);
      if (!visible || items.length < 2) return null;
      function jump(index) {
        const target = targetOf(index);
        if (!target) return;
        if (disclosure.current) disclosure.current.open = false;
        target.focus({ preventScroll: true });
        const box = scrollRef.current;
        box.scrollTo({ top: box.scrollTop + target.getBoundingClientRect().top - box.getBoundingClientRect().top - 48, behavior: document.documentElement.classList.contains("rm") || matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
        setCurrent(index);
      }
      const track = items.slice(Math.max(0, Math.min(items.findIndex(item => item.index === current) - 3, items.length - 7))).slice(0, 7);
      function button(item, marker) {
        return html`<button type="button" key=${item.index} class=${marker ? "gm-turn-marker" : "gm-turn-row"} aria-current=${current === item.index ? "location" : undefined} aria-label=${item.title + (turnLabels[item.state] ? " · " + turnLabels[item.state] : "")} data-state=${item.state} onClick=${() => jump(item.index)}>
          ${marker && html`<i aria-hidden="true"></i>`}<span class=${marker ? "gm-turn-preview" : "gm-turn-copy"} aria-hidden="true"><strong>${item.title}</strong>${item.preview && html`<span>${item.preview}</span>`} ${item.state && html`<small>${turnLabels[item.state]}</small>`}</span>
        </button>`;
      }
      return html`<nav class="gm-conversation-map" aria-label="Sohbet akışı">
        <details ref=${disclosure} class="gm-turn-index">
          <summary aria-label="Sohbet gezinti listesi" title="Sohbet akışı"><${Icon} n="list" s=${17}/></summary>
          <div class="gm-turn-list">${items.map(item => button(item, false))}</div>
        </details>
        <div class="gm-turn-markers">${track.map(item => button(item, true))}</div>
      </nav>`;
    }
    return { Card, Timeline };
  }

  // A request to inspect approvals is never permission to execute one.
  function openInlineRequest(text) {
    const input = fold(compact(text)).replace(/^oti[, ]+/, "").replace(/[.!?]+$/, "");
    const match = /^(?:bekleyen )?(onaylar|izinler|baglantilar)(?:i|im|imi)?(?: ac| goster| kontrol et)?$/.exec(input);
    if (!match) return false;
    const detail = match[1] === "baglantilar" ? { connection: "list" } : { approvals: true };
    root.dispatchEvent(new CustomEvent("gm:dot-open", { detail }));
    return true;
  }

  root.GM_CONVERSATION_TOOLS = { openInlineRequest, localTurn, withoutCredentials, hasCredentials, pending, turns, create };
})(typeof window === "undefined" ? globalThis : window);
