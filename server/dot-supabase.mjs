import { createHash, randomBytes } from "node:crypto";

const refPattern = /^[a-z0-9]{20}$/;
const nonce = () => randomBytes(32).toString("base64url");
const hash = value => createHash("sha256").update(value).digest("base64url");

export function registerDotSupabase({ db, route, need, encKey, decKey, site, api, clientId, clientSecret, fetcher = fetch, clock = Date.now }) {
  const configured = !!(clientId && clientSecret);
  const base = "https://api.supabase.com";
  const callback = api + "/api/dot/supabase/callback";
  const refreshes = new Map();
  if (configured) db.exec(`
    CREATE TABLE IF NOT EXISTS dot_supabase_oauth (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      state TEXT NOT NULL UNIQUE, verifier TEXT NOT NULL, expires INTEGER NOT NULL, session_version INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS dot_supabase_credentials (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      credential TEXT NOT NULL
    );
  `);
  const prepare = sql => configured ? db.prepare(sql) : null;
  const get = prepare("SELECT credential FROM dot_supabase_credentials WHERE user_id=?");
  const save = prepare("INSERT INTO dot_supabase_credentials VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET credential=excluded.credential");
  const update = prepare("UPDATE dot_supabase_credentials SET credential=? WHERE user_id=? AND credential=?");
  const remove = prepare("DELETE FROM dot_supabase_credentials WHERE user_id=?");
  const pending = prepare("SELECT * FROM dot_supabase_oauth WHERE state=? AND expires>?");
  const removePending = prepare("DELETE FROM dot_supabase_oauth WHERE user_id=?");
  const userVersion = prepare("SELECT session_version FROM users WHERE id=?");

  async function request(path, options) {
    try {
      return await fetcher(base + path, { ...options, redirect: "error", signal: AbortSignal.timeout(5000) });
    } catch {
      need(false, 503, "Supabase yanıt vermiyor. Yeniden dene.");
    }
  }
  async function exchange(params) {
    const response = await request("/v1/oauth/token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: "Basic " + Buffer.from(clientId + ":" + clientSecret).toString("base64")
      },
      body: new URLSearchParams(params)
    });
    const data = await response.json().catch(() => null);
    need(![400, 401, 403].includes(response.status), 412, "Supabase yeniden yetkilendirme istiyor.");
    need(response.ok && typeof data?.access_token === "string" && typeof data.refresh_token === "string" && Number(data.expires_in) > 0,
      response.status === 429 ? 429 : 502, "Supabase oturumu yenilenemedi. Yeniden dene.");
    return { access: data.access_token, refresh: data.refresh_token, expires: clock() + Number(data.expires_in) * 1000 };
  }
  function refresh(uid, row, token) {
    const existing = refreshes.get(uid);
    if (existing?.credential === row.credential) return existing.promise;
    const entry = { credential: row.credential };
    entry.promise = exchange({ grant_type: "refresh_token", refresh_token: token.refresh }).then(fresh => {
      const result = update.run(encKey(JSON.stringify(fresh)), uid, row.credential);
      need(result.changes === 1, 412, "Supabase bağlantısı değişti. Yeniden kontrol et.");
      return fresh;
    }).finally(() => { if (refreshes.get(uid) === entry) refreshes.delete(uid); });
    refreshes.set(uid, entry);
    return entry.promise;
  }
  async function management(uid, path) {
    need(configured, 503, "Supabase OAuth kurulumu gerekiyor.");
    const row = get.get(uid);
    need(row, 412, "Önce Supabase hesabını bağla.");
    let token;
    try { token = JSON.parse(decKey(row.credential)); } catch { need(false, 412, "Supabase bağlantısını yeniden yetkilendir."); }
    const read = access => request(path, { headers: { Accept: "application/json", Authorization: "Bearer " + access } });
    const expiring = token.expires <= clock() + 30000;
    const active = expiring ? await refresh(uid, row, token) : token;
    let response = await read(active.access);
    if (response.status === 401 && !expiring) response = await read((await refresh(uid, row, token)).access);
    need(response.status !== 401, 412, "Supabase bağlantısını yeniden yetkilendir.");
    need(response.status !== 403, 403, "Supabase bu işlem için izin vermedi. Hesap ve proje izinlerini kontrol et.");
    need(response.status !== 404, 404, "Supabase projesi veya anahtarı bulunamadı.");
    need(response.ok, response.status === 429 ? 429 : 502, "Supabase kontrolü tamamlanamadı. Yeniden dene.");
    return response.json().catch(() => need(false, 502, "Supabase yanıtı okunamadı."));
  }

  route("GET", "/api/dot/supabase", ({ user, res }) => {
    need(user, 401, "Giriş yapın");
    res?.setHeader("Cache-Control", "no-store");
    return { configured, connected: !!get?.get(user.id) };
  });
  route("POST", "/api/dot/supabase/authorize", ({ user }) => {
    need(user, 401, "Giriş yapın");
    need(configured, 503, "Supabase OAuth kurulumu gerekiyor.");
    const state = nonce(), verifier = nonce();
    db.prepare(`INSERT INTO dot_supabase_oauth VALUES (?,?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET state=excluded.state,verifier=excluded.verifier,expires=excluded.expires,session_version=excluded.session_version`)
      .run(user.id, hash(state), verifier, clock() + 600000, user.session_version ?? 0);
    const params = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: callback,
      code_challenge_method: "S256", code_challenge: hash(verifier), state });
    return { url: base + "/v1/oauth/authorize?" + params };
  });
  route("GET", "/api/dot/supabase/callback", async ({ url, res }) => {
    const back = result => {
      res.writeHead(302, { Location: site + "/#dot?supabase=" + result, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
      res.end();
      return null;
    };
    const state = url.searchParams.get("state") || "", code = url.searchParams.get("code");
    const row = configured && /^[\w-]{43}$/.test(state) ? pending.get(hash(state), clock()) : null;
    if (!row || userVersion.get(row.user_id)?.session_version !== row.session_version) return back("error");
    if (!code || code.length > 2048) { removePending.run(row.user_id); return back("error"); }
    // Keep the pending row during exchange so a newer consent request or disconnect can invalidate it.
    const claim = db.prepare("UPDATE dot_supabase_oauth SET expires=-expires WHERE state=? AND expires>?");
    if (claim.run(row.state, clock()).changes !== 1) return back("error");
    const consume = db.prepare("DELETE FROM dot_supabase_oauth WHERE state=?");
    try {
      const token = await exchange({ grant_type: "authorization_code", code, redirect_uri: callback, code_verifier: row.verifier });
      if (consume.run(row.state).changes !== 1 || userVersion.get(row.user_id)?.session_version !== row.session_version) return back("error");
      save.run(row.user_id, encKey(JSON.stringify(token)));
      return back("ok");
    } catch {
      consume.run(row.state);
      return back("error");
    }
  });
  route("GET", "/api/dot/supabase/projects", async ({ user, res }) => {
    need(user, 401, "Giriş yapın");
    res?.setHeader("Cache-Control", "no-store");
    const data = await management(user.id, "/v1/projects");
    need(Array.isArray(data), 502, "Supabase proje listesi okunamadı.");
    return { projects: data.filter(p => refPattern.test(p?.ref || p?.id || "")).map(p => ({
      ref: p.ref || p.id, name: String(p.name || p.ref || p.id).slice(0, 120), status: String(p.status || "").slice(0, 40)
    })) };
  });
  route("GET", "/api/dot/supabase/projects/:ref/publishable", async ({ user, params, res }) => {
    need(user, 401, "Giriş yapın");
    res?.setHeader("Cache-Control", "no-store");
    need(refPattern.test(params.ref), 400, "Supabase proje kodu geçersiz.");
    const data = await management(user.id, "/v1/projects/" + params.ref + "/api-keys?reveal=false");
    need(Array.isArray(data), 502, "Supabase anahtarları okunamadı.");
    const key = data.find(item => item?.type === "publishable" && /^sb_publishable_[\w-]+$/.test(item.api_key || ""))?.api_key;
    need(key, 409, "Supabase projesinde erişilebilir bir yayınlanabilir anahtar bulunamadı.");
    return { url: "https://" + params.ref + ".supabase.co", key };
  });
  route("DELETE", "/api/dot/supabase", ({ user }) => {
    need(user, 401, "Giriş yapın");
    if (configured) {
      removePending.run(user.id);
      remove.run(user.id);
    }
    return { connected: false, configured };
  });
}
