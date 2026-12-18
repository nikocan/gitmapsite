import { createHash } from "node:crypto";

// Hesabın bağlı olması, sağlayıcının yanıt vermesi ve bir işlem için yetki verilmesi
// ayrı bilgilerdir. Bu katalog yalnız bu sunucuda uygulanmış bağlantıları tanımlar.
const IDS = ["github", "google", "canva", "higgsfield", "hostinger"];
const CATALOG = {
  github: { name: "GitHub", category: "development", description: "Depolarını aç, değişiklikleri incele ve projeni bir dalda kaydet.", manage: "https://github.com/settings/applications", limitation: "Anahtarın erişebildiği depolar ve yazma izinleri GitHub tarafından belirlenir. Hesap kontrolü, her depoda yayın yetkisi olduğunu göstermez." },
  google: { name: "Google", category: "identity", description: "Gitmapp hesabına Google ile giriş yap.", manage: "https://myaccount.google.com/connections", limitation: "Bu bağlantı yalnızca giriş içindir. Drive dosyaları, Gmail ve Takvim için erişim izni veya işlem bağlantısı sağlamaz." },
  canva: { name: "Canva", category: "design", description: "Tasarım oluştur, Canva'da düzenle ve PNG olarak projene al.", manage: "https://www.canva.com/", limitation: "Gitmapp şu anda tasarım oluşturma ve PNG dışa aktarma akışını destekler. Hesabındaki tüm Canva araçları bu bağlantıya taşınmaz." },
  higgsfield: { name: "Higgsfield (eski kayıt)", category: "media", description: "Önceki bağlantını incele veya kaldır.", manage: "https://open.higgsfield.ai/", limitation: "Gitmapp yeni üretimlerde yalnızca Antigravity ve Google Gemini kullanır. Bu kayıt önceki işleri izlemek ve bağlantıyı kaldırmak için korunur; yeni üretim veya yeni anahtar bağlantısı açmaz." },
  hostinger: { name: "Hostinger", category: "hosting", description: "Hesap bağlantını ve barındırma planlarının durumunu kontrol et.", manage: "https://hpanel.hostinger.com/", limitation: "Kişisel anahtar şu anda plan kontrolünde kullanılır; bu bağlantı dosya yüklemez veya alan adı satın almaz. Alan adı araması Gitmapp'in sunucu bağlantısını kullanır." },
};
const LABELS = { connected: "Doğrulandı", linked: "Giriş bağlı", disconnected: "Bağlı değil", unconfigured: "Kurulum gerekiyor", expired: "Yeniden bağlan", limited: "Sınırlı", rate_limited: "İstek sınırı", error: "Kontrol başarısız", unknown: "Henüz doğrulanmadı" };
const CANVA_SCOPES = ["design:content:write", "design:content:read", "design:meta:read", "asset:read", "asset:write"];
const GH_SCOPES = new Set(["repo", "public_repo", "read:user", "user", "user:email", "read:org", "workflow"]);
const TTL = 60000;

function retrySeconds(response, now) {
  const value = response?.headers?.get("retry-after");
  const reset = response?.headers?.get("x-ratelimit-reset");
  const delay = value && /^\d+$/.test(value) ? +value : value && Number.isFinite(Date.parse(value)) ? (Date.parse(value) - now) / 1000 : reset && /^\d+$/.test(reset) ? +reset - now / 1000 : 60;
  return Math.min(86400, Math.max(1, Math.ceil(delay)));
}

function remoteFailure(id, response, now) {
  const name = CATALOG[id].name;
  if (!response) return { status: "error", cause: "network", message: name + " şu an yanıt vermiyor. Biraz sonra yeniden dene.", fix: "retry", retryAfter: 30 };
  if (response.status === 401) return { status: "expired", cause: "token", message: name + " bağlantısı kabul edilmedi. İzin kaldırılmış veya oturumun süresi dolmuş olabilir; yeniden bağla.", fix: "reconnect" };
  if (response.status === 429 || (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0")) return { status: "rate_limited", cause: "rate", message: name + " istek sınırına ulaştı. Bekleyip yeniden dene.", fix: "retry", retryAfter: retrySeconds(response, now) };
  if (response.status === 403) return { status: "limited", cause: "permission", message: name + " bu kontrol için izin vermedi. Hesap izinlerini kontrol et veya yeniden bağla.", fix: "reconnect" };
  if (response.status === 402) return { status: "limited", cause: "balance", message: name + " hesabında kullanılabilir bakiye gerekiyor. Hesabını kontrol et.", fix: "billing" };
  if (!response.ok) return { status: "error", cause: "provider", message: name + " kontrolü tamamlanamadı. Biraz sonra yeniden dene.", fix: "retry", retryAfter: response.status >= 500 ? 30 : 60 };
  return null;
}

function canvaToken(key) {
  try { const value = JSON.parse(key); return value && typeof value === "object" && !Array.isArray(value) ? value : null; } catch { return null; }
}

export function registerWorkspaceConnectors({ route, need, readKey, configuration, probe, base, clock = Date.now }) {
  const cache = new Map();
  const inFlight = new Map();
  const invalidate = uid => {
    cache.delete(uid);
    for (const id of IDS) inFlight.delete(uid + ":" + id);
  };
  const invalidateAll = () => { cache.clear(); inFlight.clear(); };

  function credentials(user) {
    let googleWs = null;
    try {
      const wsRow = readKey(user.id, "google_workspace");
      if (wsRow?.key) googleWs = JSON.parse(wsRow.key);
    } catch { }
    const hasWs = !!(googleWs && typeof googleWs === "object" && googleWs.access);
    const out = {
      github: { connected: !!user.github_token, key: user.github_token || "", account: user.github_login ? "@" + String(user.github_login).slice(0, 100) : null },
      google: { connected: !!(user.google_sub || hasWs), key: user.google_sub || (hasWs ? (googleWs.sub || "ws") : ""), account: hasWs && googleWs.email ? String(googleWs.email).slice(0, 160) : null, workspace: hasWs ? googleWs : null }
    };
    for (const id of ["canva", "higgsfield", "hostinger"]) {
      try {
        const row = readKey(user.id, id);
        out[id] = { connected: !!row, key: row?.key || "", account: row ? id === "canva" ? "Canva hesabı" : "Anahtar •••• " + String(row.last4 || "").slice(-4) : null };
      } catch { out[id] = { connected: true, key: "", unreadable: true, account: null }; }
    }
    return out;
  }

  async function checkProvider(id, credential) {
    const name = CATALOG[id].name;
    if (!credential.connected) return { status: "disconnected", message: name + " hesabını bağlayarak başlayabilirsin.", fix: "connect" };
    if (credential.unreadable || !credential.key) return { status: "expired", cause: "token", message: name + " bağlantısı okunamadı. Yeniden bağla.", fix: "reconnect" };
    if (id === "google") {
      const ws = credential.workspace;
      if (!ws) return { status: "linked", cause: "identity", message: "Google ile giriş hesabına bağlı. Drive, Gmail ve Takvim erişimi verilmedi." };
      const wsScopes = Array.isArray(ws.scopes) ? ws.scopes : [];
      if (Number.isFinite(ws.expires) && clock() >= ws.expires) {
        return {
          status: "expired",
          cause: ws.refresh ? "refresh_pending" : "token",
          message: ws.refresh ? "Google Workspace erişim oturumunun süresi doldu. Kullanıldığında yenilenecek veya yeniden bağlayabilirsin." : "Google Workspace oturumunun süresi doldu. Yeniden bağla.",
          fix: "reconnect",
          refreshable: !!ws.refresh,
          scopes: wsScopes
        };
      }
      return {
        status: "connected",
        verifiedAt: new Date(ws.connectedAt || clock()).toISOString(),
        message: "Google Workspace bağlantısı etkin. Drive, E-Tablo, Gmail ve Takvim izinleri kullanılabilir.",
        scopes: wsScopes
      };
    }
    let token;
    if (id === "canva") {
      token = canvaToken(credential.key);
      if (!token?.access || !Number.isFinite(token.exp)) return { status: "expired", cause: "token", message: "Canva oturum bilgisi geçersiz. Yeniden bağla.", fix: "reconnect" };
      if (clock() >= token.exp) return { status: "expired", cause: token.refresh ? "refresh_pending" : "token", message: token.refresh ? "Canva erişim oturumunun süresi doldu. İlk kullanımda yenileme denenecek; henüz doğrulanmadı." : "Canva oturumunun süresi doldu. Yeniden bağla.", fix: "reconnect", refreshable: !!token.refresh, scopes: Array.isArray(token.scopes) ? token.scopes.filter(x => CANVA_SCOPES.includes(x)) : null };
    }
    const path = { github: "/user", hostinger: "/api/billing/v1/subscriptions", higgsfield: "/requests/00000000-0000-0000-0000-000000000000/status", canva: "/users/me" }[id];
    const response = await probe(base(id) + path, { Authorization: (id === "higgsfield" ? "Key " : "Bearer ") + (id === "canva" ? token.access : credential.key) });
    // Olmayan bir işin 404 yanıtı, sağlayıcının önce anahtarı doğruladığını kanıtlamaz.
    if (id === "higgsfield" && response?.status === 404) return { status: "unknown", cause: "unverified", message: "Anahtar kaydedildi. Kontrol isteği iş bulamadı; anahtarın üretim yetkisi henüz doğrulanmadı.", fix: "retry" };
    const failure = remoteFailure(id, response, clock());
    if (failure) return failure;
    const verifiedAt = new Date(clock()).toISOString();
    if (id === "github") {
      const scopeHeader = response.headers.get("x-oauth-scopes");
      const scopes = scopeHeader === null ? null : scopeHeader.split(",").map(x => x.trim()).filter(x => GH_SCOPES.has(x));
      const detail = { verifiedAt, scopes };
      if (Array.isArray(scopes) && !scopes.some(x => x === "repo" || x === "public_repo")) return { ...detail, status: "limited", cause: "scope", message: "GitHub hesabı doğrulandı; depo yazma izni görünmüyor. Gerekli depolar için yeniden bağla.", fix: "reconnect" };
      const remaining = response.headers.get("x-ratelimit-remaining");
      if (remaining !== null && /^\d+$/.test(remaining) && +remaining < 100) return { ...detail, status: +remaining === 0 ? "rate_limited" : "limited", cause: +remaining === 0 ? "rate" : "rate_low", message: +remaining === 0 ? "GitHub hesabı doğrulandı ancak istek hakkın doldu. Bekleyip yeniden dene." : `GitHub hesabı doğrulandı; ${+remaining} istek hakkı kaldı.`, fix: "retry", retryAfter: retrySeconds(response, clock()) };
      return { ...detail, status: "connected", message: "GitHub hesabına erişim doğrulandı. Depoya özel izinler işlem sırasında ayrıca kontrol edilir." };
    }
    if (id === "hostinger") {
      const data = await response.json().catch(() => null);
      const plans = Array.isArray(data) ? data.length : Array.isArray(data?.data) ? data.data.length : null;
      if (plans === null) return { status: "error", cause: "response", message: "Hostinger plan yanıtı okunamadı. Yeniden dene.", fix: "retry" };
      return plans === 0 ? { status: "limited", cause: "plan", verifiedAt, message: "Anahtar doğrulandı; hesapta barındırma planı görünmüyor.", fix: "manage" } : { status: "connected", verifiedAt, message: `Anahtar doğrulandı; ${plans} plan görünüyor.` };
    }
    if (id === "canva") return { status: "connected", verifiedAt, message: "Canva oturumuna erişim doğrulandı. Tasarım izinleri işlem sırasında ayrıca kontrol edilir.", scopes: Array.isArray(token.scopes) ? token.scopes.filter(x => CANVA_SCOPES.includes(x)) : null };
    return { status: "connected", verifiedAt, message: "Higgsfield kontrolü kabul edildi. Üretim ve bakiye işlem sırasında ayrıca kontrol edilir." };
  }

  async function checked(user, id, credential, force) {
    const fingerprint = createHash("sha256").update(JSON.stringify([credential.connected, credential.unreadable, credential.key, credential.workspace?.expires || null, credential.workspace?.scopes || null])).digest("hex");
    const previous = cache.get(user.id)?.get(id);
    const tokenExpiry = id === "canva" ? canvaToken(credential.key)?.exp : id === "google" ? credential.workspace?.expires : null;
    const expiredSinceCheck = Number.isFinite(tokenExpiry) && clock() >= tokenExpiry && previous?.result.status !== "expired";
    if (!force && !expiredSinceCheck && previous?.fingerprint === fingerprint && clock() - previous.at < TTL) return { ...previous, cached: true };
    const key = user.id + ":" + id;
    const active = inFlight.get(key);
    if (active?.fingerprint === fingerprint) return { ...await active.promise, cached: false };
    const record = { fingerprint };
    record.promise = Promise.resolve().then(() => checkProvider(id, credential)).catch(() => ({ status: "error", cause: "network", message: CATALOG[id].name + " kontrolü tamamlanamadı. Yeniden dene.", fix: "retry", retryAfter: 30 })).then(result => {
      const value = { fingerprint, at: clock(), result };
      // Bağlantı değişirken devam eden eski kontrol, yeni bağlantının önbelleğini dolduramaz.
      if (inFlight.get(key) === record) {
        const bucket = cache.get(user.id) || new Map();
        bucket.set(id, value); cache.set(user.id, bucket); inFlight.delete(key);
        if (cache.size > 5000) cache.delete(cache.keys().next().value);
      }
      return value;
    });
    inFlight.set(key, record);
    return { ...await record.promise, cached: false };
  }

  function itemFor(user, id, credential, check, config) {
    const info = CATALOG[id];
    const configured = id === "google" ? !!config.googleOAuth : id === "canva" ? !!config.canvaOAuth : true;
    const oauth = id === "canva" || id === "google" || id === "github" && !!config.githubOAuth;
    const authType = id === "github" && config.githubOAuth ? "oauth_or_api_key" : oauth ? "oauth" : "api_key";
    const connectTarget = oauth ? id === "canva" ? "/api/auth/canva/start" : `/api/auth/oauth/${id}/start` : "/api/connect/" + (id === "github" ? "github-token" : id);
    const result = !configured ? { ...check.result, status: "unconfigured", verifiedAt: null, message: `${info.name} bağlantısı için sunucu kurulumu gerekiyor. Yönetici bağlantı ayarlarını tamamlamalı.`, fix: "configure" } : check.result;
    const status = result.status;
    const usable = configured && credential.connected && (["connected", "linked", "unknown"].includes(status) || result.cause === "rate_low" || result.cause === "plan" || result.cause === "scope" || result.cause === "refresh_pending");
    const verified = !!result.verifiedAt;
    const scopes = { requested: id === "google" ? (credential.workspace ? ["openid", "email", "profile", "gmail", "drive", "sheets", "calendar"] : ["openid", "email", "profile"]) : id === "canva" ? [...CANVA_SCOPES] : id === "github" && oauth ? ["read:user", "user:email", "public_repo"] : [], granted: result.scopes || null, verified: verified && Array.isArray(result.scopes) };
    const capability = (capId, label, kind, implemented = true, options = {}) => {
      const permitted = !options.scope || !Array.isArray(scopes.granted) || scopes.granted.includes(options.scope);
      const available = implemented && (options.platform ? !!config.domainLookup : usable) && permitted;
      return { id: capId, label, kind, available, verified: available && !options.platform && verified && (!options.scope || !!scopes.granted?.includes(options.scope)), ...options.prompt && { prompt: options.prompt }, ...(!available ? { reason: options.reason || (!configured ? "Sunucu bağlantısı henüz kurulmadı." : !credential.connected ? "Önce hesabını bağla." : !permitted ? "Bu işlem için gereken izin doğrulanmadı." : result.message) } : !verified && !options.platform ? { reason: "Bağlantı kaydı var; bu işlem için sağlayıcı doğrulaması henüz tamamlanmadı." } : {}) };
    };
    let capabilities;
    if (id === "github") {
      capabilities = [capability("repositories", "Depoları ve değişiklikleri oku", "read", true, { prompt: "GitHub depomdaki uygulamayı ve değişiklikleri incelemek istiyorum." }), capability("repository_write", "Dal ve değişiklik kaydet", "write", result.cause !== "scope", { prompt: "Projemin GitHub değişikliklerini inceleyip bir dalda kaydetmek istiyorum.", reason: result.cause === "scope" ? "Depo yazma izni görünmüyor; yeniden bağla." : undefined })];
      capabilities[1].verified = capabilities[1].available && verified && !!scopes.granted?.some(x => x === "repo" || x === "public_repo");
      if (capabilities[1].available && !capabilities[1].verified) capabilities[1].reason = "Anahtarın seçili depoya yazma izni işlem sırasında kontrol edilir.";
    } else if (id === "google") {
      if (!credential.workspace) {
        capabilities = [capability("sign_in", "Google ile giriş", "read"), ...[["drive", "Drive dosyaları"], ["gmail", "Gmail"], ["calendar", "Google Takvim"]].map(([capId, label]) => capability(capId, label, "read", false, { reason: "Google ile giriş bu izni vermez; bu bağlantıda henüz uygulanmadı." }))];
      } else {
        const wsScopes = Array.isArray(scopes.granted) ? scopes.granted : [];
        const hasAny = (...urls) => urls.some((u) => wsScopes.includes(u));
        const hasDrive = hasAny("https://www.googleapis.com/auth/drive.readonly", "https://www.googleapis.com/auth/drive.file", "https://www.googleapis.com/auth/drive");
        const hasSheets = hasAny("https://www.googleapis.com/auth/spreadsheets", "https://www.googleapis.com/auth/spreadsheets.readonly");
        const hasGmail = hasAny("https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/gmail.send", "https://mail.google.com/");
        const hasCal = hasAny("https://www.googleapis.com/auth/calendar.readonly", "https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/calendar");
        capabilities = [
          capability("sign_in", "Google ile giriş", "read"),
          capability("drive", "Drive dosyaları", "read", hasDrive, { prompt: "Google Drive dokümanlarımdan birini temel alarak web uygulaması oluşturmak istiyorum.", reason: hasDrive ? undefined : "Google Workspace bağlantısında Drive izni verilmedi." }),
          capability("sheets", "Google E-Tablolar", "read", hasSheets || hasDrive, { prompt: "Google E-Tablo sütunlarımla uyumlu bir yönetim paneli tasarlamak istiyorum.", reason: (hasSheets || hasDrive) ? undefined : "Google Workspace bağlantısında E-Tablo izni verilmedi." }),
          capability("gmail", "Gmail", "read", hasGmail, { prompt: "Gmail gelen kutumdaki müşteri taleplerini özetleyen bir akış oluşturmak istiyorum.", reason: hasGmail ? undefined : "Google Workspace bağlantısında Gmail izni verilmedi." }),
          capability("calendar", "Google Takvim", "read", hasCal, { prompt: "Google Takvim etkinliklerime uygun bir randevu ve ajanda uygulaması yapmak istiyorum.", reason: hasCal ? undefined : "Google Workspace bağlantısında Takvim izni verilmedi." })
        ];
        for (const cap of capabilities) if (cap.available && verified) cap.verified = true;
      }
    }
    else if (id === "canva") capabilities = [capability("create_design", "Tasarım oluştur ve düzenle", "write", true, { scope: "design:content:write", prompt: "Projem için Canva'da düzenleyebileceğim bir tasarım oluşturmak istiyorum." }), capability("export_design", "Tasarımı PNG olarak al", "read", true, { scope: "design:content:read", prompt: "Canva tasarımımı PNG olarak projeme almak istiyorum." })];
    else if (id === "higgsfield") capabilities = [capability("generate_image", "Eski görsel üretimi", "charge", false, { reason: "Yeni görseller Antigravity görsel motoru ile üretilir." }), capability("generate_video", "Eski video üretimi", "charge", false, { reason: "Bu model sağlayıcısı devre dışı. Mevcut videolarını kullanabilirsin." })];
    else capabilities = [capability("subscriptions", "Plan durumunu kontrol et", "read"), capability("domain_lookup", "Alan adı sorgula", "read", true, { platform: true, prompt: "Projem için alan adı sorgulamak istiyorum.", reason: "Gitmapp sunucusunda alan adı sorgusu henüz kurulmadı." }), capability("personal_deploy", "Kişisel barındırmaya yükle", "write", false, { reason: "Bu kişisel bağlantıda dosya yükleme uygulanmadı." }), capability("domain_purchase", "Alan adı satın al", "charge", false, { reason: "Bu bağlantı satın alma işlemi yapmaz." })];
    const connect = { id: credential.connected ? "reconnect" : "connect", label: credential.connected ? "Yeniden bağla" : "Bağla", kind: oauth ? "oauth" : "api_key", target: connectTarget, method: oauth ? "GET" : "PUT", enabled: configured, ...oauth && { linkRequired: true } };
    const actions = id === "higgsfield" ? [] : [connect];
    if (credential.connected && id !== "google") actions.push({ id: "retry", label: "Yeniden kontrol et", kind: "request", method: "GET", target: `/api/me/connectors?fresh=1&provider=${id}`, enabled: true });
    actions.push({ id: "manage", label: "Hesabı aç", kind: "external", target: info.manage, enabled: true });
    if (result.cause === "balance") actions.push({ id: "billing", label: "Bakiyeyi kontrol et", kind: "external", target: info.manage, enabled: true });
    if (credential.connected) {
      const canDisconnect = id === "github" ? !!(user.pass || user.google_sub) : id === "google" ? !!(user.pass || user.github_login) : true;
      actions.push({ id: "disconnect", label: "Bağlantıyı kes", kind: "request", target: "/api/connect/" + id, method: "DELETE", enabled: canDisconnect, ...!canDisconnect && { reason: "Önce başka bir giriş yolu ekle." } });
    }
    return { id, name: info.name, description: info.description, category: info.category, authType, configured, connected: credential.connected, account: credential.account, status, statusLabel: LABELS[status], message: result.message, verifiedAt: result.verifiedAt || null, checkedAt: new Date(check.at).toISOString(), capabilities, actions, scopes, limitation: info.limitation, ...result.cause && { cause: result.cause }, ...result.retryAfter && { retryAfter: result.retryAfter }, ...result.refreshable && { refreshable: true } };
  }

  async function snapshot({ user, url, res }) {
    res?.setHeader("Cache-Control", "no-store");
    need(user, 401, "Giriş yapın");
    const provider = url.searchParams.get("provider");
    need(!provider || IDS.includes(provider), 400, "Bilinmeyen bağlantı");
    const all = credentials(user);
    const config = configuration();
    const checks = await Promise.all(IDS.map(id => checked(user, id, all[id], url.searchParams.get("fresh") === "1" && (!provider || id === provider))));
    return { items: IDS.map((id, i) => itemFor(user, id, all[id], checks[i], config)), checkedAt: new Date(Math.max(...checks.map(c => c.at))).toISOString(), cached: checks.every(c => c.cached) };
  }

  route("GET", "/api/me/connectors", snapshot);
  route("GET", "/api/me/connectors/health", async context => {
    const result = await snapshot(context);
    // Eski istemcilerin id/name/status/msg/fix ve sıralama sözleşmesini koru.
    const items = result.items.filter(item => item.connected || ["github", "google"].includes(item.id)).map(item => ({ id: item.id, name: item.name, status: ["connected", "linked"].includes(item.status) ? "ok" : ["disconnected", "unconfigured"].includes(item.status) && !item.connected ? "off" : ["expired", "error"].includes(item.status) ? "error" : "warn", msg: item.message, fix: item.status === "disconnected" || !item.connected ? "connect" : ["expired", "limited"].includes(item.status) && ["token", "scope", "permission", "refresh_pending"].includes(item.cause) ? "reconnect" : item.cause === "balance" ? "billing" : ["unknown", "error", "rate_limited"].includes(item.status) ? "retry" : null, verifiedAt: item.verifiedAt, ...item.cause && { cause: item.cause }, ...item.scopes.granted && { scopes: item.scopes.granted }, ...item.retryAfter && { retryAfter: item.retryAfter } }));
    const ways = [context.user.pass && "şifre", context.user.github_login && "GitHub", context.user.google_sub && "Google"].filter(Boolean);
    if (ways.length === 1 && !context.user.pass) items.push({ id: "login", name: "Giriş yolu", status: "warn", msg: `Hesabına yalnızca ${ways[0]} ile girilebiliyor. İkinci bir giriş yolu ekle.`, fix: "connect", cause: "single" });
    const order = { error: 0, warn: 1, off: 2, ok: 3 };
    items.sort((a, b) => order[a.status] - order[b.status]);
    return { at: result.checkedAt, items, cached: result.cached };
  });
  return { invalidate, invalidateAll };
}
