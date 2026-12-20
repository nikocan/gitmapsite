// Medya stüdyosu vekil rotaları ve Canva Connect OAuth (v9.52.11 — server/server.mjs'ten ayrıldı)
import crypto from "node:crypto";

export function registerMediaCanva({ q, route, need, HttpErr, rid, encKey, decKey, verify, authBack, CFG, E, getWorkspaceConnectors = () => null }) {
  const HF = E.TEST_CONN_BASE ? E.TEST_CONN_BASE + "/higgsfield" : "https://api.higgsfield.ai";
  const MEDIA_URLS = new Map(); // kullanıcı → bu sunucunun döndürdüğü çıktı adresleri (yalnızca bunlar vekille indirilebilir)
  const rememberMedia = (uid, url) => {
    if (!url) return;
    const set = MEDIA_URLS.get(uid) || new Set();
    set.add(url);
    if (set.size > 60) set.delete(set.values().next().value);
    MEDIA_URLS.set(uid, set);
  };
  const hfKey = (user) => { const row = q("SELECT enc FROM user_keys WHERE user_id=? AND provider='higgsfield'").get(user.id); need(row, 400, "Önce Higgsfield API anahtarını bağla"); return decKey(row.enc); };
  const hfFetch = (key, path, opt = {}) => fetch(HF + path, { ...opt, headers: { Authorization: "Key " + key, "Content-Type": "application/json", Accept: "application/json", ...(opt.headers || {}) }, signal: AbortSignal.timeout(30000) });
  route("PUT", "/api/connect/higgsfield", ({ user }) => {
    need(user, 401, "Giriş yapın");
    need(false, 410, "Yeni görseller yalnızca OpenAI ile üretiliyor. Hesabım bölümünden OpenAI bağlantısını kullan.");
  });
  route("GET", "/api/media/higgsfield/:id", async ({ user, params }) => {
    need(user, 401, "Giriş yapın"); need(/^[\w-]{8,80}$/.test(params.id), 400, "Geçersiz iş");
    const r = await hfFetch(hfKey(user), "/requests/" + params.id + "/status"); const j = await r.json().catch(() => ({}));
    need(r.ok, 502, "Higgsfield durumu alınamadı");
    const url = j.images?.[0]?.url || j.video?.url || null; if (url) rememberMedia(user.id, url);
    return { status: j.status, url, kind: j.video?.url ? "video" : "image", error: j.error || null };
  });
  route("POST", "/api/media/higgsfield/:id/cancel", async ({ user, params }) => { need(user, 401, "Giriş yapın"); need(/^[\w-]{8,80}$/.test(params.id), 400, "Geçersiz iş"); await hfFetch(hfKey(user), "/requests/" + params.id + "/cancel", { method: "POST" }).catch(() => null); return { ok: true }; });

  // Üretilen görseli uygulamaya gömülebilir veri adresine çevirir (sağlayıcı adresleri birkaç gün sonra silinir)
  route("POST", "/api/media/fetch", async ({ user, body }) => {
    need(user, 401, "Giriş yapın"); const url = String(body.url || "");
    need(/^https:\/\//.test(url) && MEDIA_URLS.get(user.id)?.has(url), 403, "Bu adres medya stüdyosundan gelmiyor");
    const r = await fetch(url, { signal: AbortSignal.timeout(30000) }); need(r.ok, 502, "Görsel indirilemedi");
    const type = (r.headers.get("content-type") || "").split(";")[0]; need(/^image\/(png|jpeg|webp|gif)$/.test(type), 415, "Yalnızca görseller uygulamaya gömülebilir");
    const buf = Buffer.from(await r.arrayBuffer()); need(buf.length <= 6_000_000, 413, "Görsel çok büyük");
    return { data: "data:" + type + ";base64," + buf.toString("base64") };
  });
  // Kurgu (Kreatör): üretilen görsel/videoyu aynı kökenden ham bayt olarak verir; tarayıcı tuvalde işleyip dışa aktarabilsin.
  route("POST", "/api/media/blob", async ({ user, body, res, cors }) => {
    need(user, 401, "Giriş yapın"); const url = String(body.url || "");
    need(/^https:\/\//.test(url) && MEDIA_URLS.get(user.id)?.has(url), 403, "Bu adres medya stüdyosundan gelmiyor");
    const r = await fetch(url, { signal: AbortSignal.timeout(60000) }); need(r.ok, 502, "Medya indirilemedi");
    const type = (r.headers.get("content-type") || "").split(";")[0];
    need(/^(image\/(png|jpeg|webp|gif)|video\/(mp4|webm|quicktime))$/.test(type), 415, "Kurguya yalnızca görsel ve video alınabilir");
    const buf = Buffer.from(await r.arrayBuffer()); need(buf.length <= 80_000_000, 413, "Medya çok büyük (en fazla 80 MB)");
    res.writeHead(200, { "Content-Type": type, "Content-Length": buf.length, "Cache-Control": "no-store", ...cors }); res.end(buf); return null;
  });

  // Canva Connect: OAuth (PKCE) → tasarım oluştur → Canva'da düzenle → geri dön → PNG dışa aktar
  const CANVA = E.TEST_CONN_BASE ? E.TEST_CONN_BASE + "/canva" : "https://api.canva.com/rest/v1";
  const CANVA_PKCE = new Map();
  const CANVA_REFRESH = new Map();
  const b64url = (b) => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  route("GET", "/api/auth/canva/start", ({ url, res }) => {
    if (!(CFG.canva.id && CFG.canva.secret)) return authBack(res, "baglanti-kapali?p=canva");
    const t = verify(url.searchParams.get("link")); const account = t?.purpose === "link" && q("SELECT session_version FROM users WHERE id=?").get(t.uid);
    if (!(account && account.session_version === (t.version ?? 0))) return authBack(res, "oturum-sona-erdi");
    const verifier = b64url(crypto.randomBytes(48)); const nonce = rid(12); CANVA_PKCE.set(nonce, { verifier, uid: t.uid, version: account.session_version, at: Date.now() });
    for (const [k, v] of CANVA_PKCE) if (Date.now() - v.at > 600000) CANVA_PKCE.delete(k);
    const challenge = b64url(crypto.createHash("sha256").update(verifier).digest());
    const loc = "https://www.canva.com/api/oauth/authorize?" + new URLSearchParams({ client_id: CFG.canva.id, response_type: "code", redirect_uri: CFG.api + "/api/auth/canva/callback", scope: "design:content:write design:content:read design:meta:read asset:read asset:write", state: nonce, code_challenge: challenge, code_challenge_method: "s256" });
    res.writeHead(302, { Location: loc }); res.end(); return null;
  });
  async function canvaTokens(body) {
    const r = await fetch(CANVA + "/oauth/token", { method: "POST", headers: { Authorization: "Basic " + Buffer.from(CFG.canva.id + ":" + CFG.canva.secret).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body), signal: AbortSignal.timeout(20000) });
    const j = await r.json().catch(() => ({})); need(r.ok && j.access_token, 502, "Canva oturumu alınamadı; yeniden bağla"); return { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + ((j.expires_in || 3600) - 60) * 1000, scopes: typeof j.scope === "string" ? j.scope.split(/\s+/).filter(Boolean) : null };
  }
  const saveCanva = (uid, tok) => {
    q("INSERT INTO user_keys(user_id,provider,enc,last4) VALUES(?,?,?,?) ON CONFLICT(user_id,provider) DO UPDATE SET enc=excluded.enc,last4=excluded.last4,created=datetime('now')").run(uid, "canva", encKey(JSON.stringify(tok)), "oauth");
    getWorkspaceConnectors()?.invalidate(uid);
  };
  route("GET", "/api/auth/canva/callback", async ({ url, res }) => {
    const back = (h) => { res.writeHead(302, { Location: CFG.site + "/#" + h }); res.end(); return null; };
    const nonce = url.searchParams.get("state") || "", st = CANVA_PKCE.get(nonce);
    if (!st || st.used) return back("auth-hata");
    st.used = true;
    if (Date.now() - st.at >= 600000 || !url.searchParams.get("code") || !q("SELECT 1 FROM users WHERE id=? AND session_version=?").get(st.uid, st.version)) { CANVA_PKCE.delete(nonce); return back("auth-hata"); }
    try {
      const tokens = await canvaTokens({ grant_type: "authorization_code", code: url.searchParams.get("code"), code_verifier: st.verifier, redirect_uri: CFG.api + "/api/auth/canva/callback" });
      if (CANVA_PKCE.get(nonce) !== st || Date.now() - st.at >= 600000 || !q("SELECT 1 FROM users WHERE id=? AND session_version=?").get(st.uid, st.version)) return back("auth-hata");
      saveCanva(st.uid, tokens); return back("canva-baglandi");
    }
    catch { console.error("Canva bağlantısı tamamlanamadı"); return back("auth-hata"); }
    finally { if (CANVA_PKCE.get(nonce) === st) CANVA_PKCE.delete(nonce); }
  });
  async function canvaFetch(user, path, opt = {}) {
    const row = q("SELECT enc FROM user_keys WHERE user_id=? AND provider='canva'").get(user.id); need(row, 400, "Önce Canva hesabını bağla");
    let tok; try { tok = JSON.parse(decKey(row.enc)); } catch { throw new HttpErr(400, "Canva oturumu okunamadı; yeniden bağla"); }
    need(tok?.access && Number.isFinite(tok.exp), 400, "Canva oturumu geçersiz; yeniden bağla");
    if (Date.now() >= tok.exp) {
      need(tok.refresh, 400, "Canva oturumu sona erdi; yeniden bağla");
      let pending = CANVA_REFRESH.get(user.id);
      if (!pending || pending.enc !== row.enc) {
        pending = { enc: row.enc };
        pending.promise = canvaTokens({ grant_type: "refresh_token", refresh_token: tok.refresh }).then(next => {
          // Yenileme tek kullanımlıktır. İki eşzamanlı işlem aynı yenilemeyi paylaşır;
          // kesilmiş veya yeniden bağlanmış hesabın üzerine eski oturum yazılmaz.
          need(q("SELECT enc FROM user_keys WHERE user_id=? AND provider='canva'").get(user.id)?.enc === row.enc, 409, "Canva bağlantısı değişti; tekrar dene");
          if (!next.scopes) next.scopes = tok.scopes || null;
          saveCanva(user.id, next); return next;
        }).finally(() => { if (CANVA_REFRESH.get(user.id) === pending) CANVA_REFRESH.delete(user.id); });
        CANVA_REFRESH.set(user.id, pending);
      }
      tok = await pending.promise;
    }
    const r = await fetch(CANVA + path, { ...opt, headers: { Authorization: "Bearer " + tok.access, "Content-Type": "application/json", ...(opt.headers || {}) }, signal: AbortSignal.timeout(30000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) getWorkspaceConnectors()?.invalidate(user.id);
    need(r.ok, r.status === 401 ? 400 : r.status === 429 ? 429 : 502, r.status === 401 ? "Canva oturumu sona erdi; yeniden bağla" : r.status === 403 ? "Canva bu işlem için izin vermedi; bağlantı izinlerini kontrol et" : r.status === 429 ? "Canva istek sınırına ulaştı; biraz sonra tekrar dene" : "Canva isteği tamamlanamadı; biraz sonra tekrar dene"); return j;
  }
  route("GET", "/api/media/canva/designs", async ({ user, url }) => {
    need(user, 401, "Giriş yapın");
    const qStr = (url.searchParams.get("query") || "").trim().slice(0, 80);
    const qs = new URLSearchParams({ sort_by: "modified_descending" });
    if (qStr) qs.set("query", qStr);
    const j = await canvaFetch(user, "/designs?" + qs.toString());
    const items = (Array.isArray(j.items) ? j.items : []).slice(0, 20).map(d => ({
      id: d.id,
      title: String(d.title || "Canva tasarımı").slice(0, 120),
      edit_url: d.urls?.edit_url || "",
      view_url: d.urls?.view_url || "",
      thumb: d.thumbnail?.url || "",
      updated: d.updated_at || null
    })).filter(d => d.id);
    return { items };
  });
  route("POST", "/api/media/canva/design", async ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const w = Math.round(+body.width), h = Math.round(+body.height); need(w >= 40 && h >= 40 && w <= 8000 && h <= 8000 && w * h <= 25000000, 400, "Geçersiz boyut");
    const j = await canvaFetch(user, "/designs", { method: "POST", body: JSON.stringify({ design_type: { type: "custom", width: w, height: h }, title: String(body.title || "Gitmapp tasarımı").replace(/[<>]/g, "").slice(0, 120) }) });
    const id = j.design?.id; need(id, 502, "Canva tasarım kimliği döndürmedi");
    const edit = j.design.urls?.edit_url; need(edit, 502, "Canva düzenleme bağlantısı döndürmedi");
    return { id, edit_url: edit + (edit.includes("?") ? "&" : "?") + "correlation_state=" + encodeURIComponent(id.slice(0, 50)) };
  });
  route("POST", "/api/media/canva/export", async ({ user, body }) => {
    need(user, 401, "Giriş yapın"); need(/^[\w-]{4,80}$/.test(body.design_id || ""), 400, "Geçersiz tasarım");
    const j = await canvaFetch(user, "/exports", { method: "POST", body: JSON.stringify({ design_id: body.design_id, format: { type: "png" } }) }); return { id: j.job?.id, status: j.job?.status };
  });
  route("GET", "/api/media/canva/export/:id", async ({ user, params }) => {
    need(user, 401, "Giriş yapın"); need(/^[\w-]{4,80}$/.test(params.id), 400, "Geçersiz iş");
    const j = await canvaFetch(user, "/exports/" + params.id); const url = j.job?.urls?.[0] || null; if (url) rememberMedia(user.id, url);
    return { status: j.job?.status, url, error: j.job?.error?.code || null };
  });
  // Canva'dan geri dönüş (Developer Portal › Return navigation › Return URL bu adres olmalı): açılan pencereyi kapatıp Stüdyo'ya haber verir
  route("GET", "/api/media/canva/return", ({ res }) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<!doctype html><meta charset="utf-8"><title>Canva</title><body style="font-family:system-ui;background:#111;color:#eee;display:grid;place-items:center;height:100vh"><p>Tasarım Gitmapp'e aktarılıyor…</p><script>try{opener&&opener.postMessage({gm:"canva-return"},${JSON.stringify(CFG.site)})}catch(e){}setTimeout(()=>{window.close();location.href=${JSON.stringify(CFG.site + "/#studio")}},600)</script>`);
    return null;
  });

  return { HF, CANVA, CANVA_PKCE, CANVA_REFRESH, rememberMedia, canvaFetch };
}
