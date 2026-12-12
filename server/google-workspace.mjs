import { createHash, randomBytes } from "node:crypto";

export const GOOGLE_PRODUCT_SCOPES = Object.freeze({
  gmail: Object.freeze([
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/gmail.send"
  ]),
  drive: Object.freeze([
    "https://www.googleapis.com/auth/drive.readonly",
    "https://www.googleapis.com/auth/drive.file"
  ]),
  sheets: Object.freeze([
    "https://www.googleapis.com/auth/spreadsheets"
  ]),
  calendar: Object.freeze([
    "https://www.googleapis.com/auth/calendar.readonly",
    "https://www.googleapis.com/auth/calendar.events"
  ])
});

const RETURN_ALLOW = new Set(["baglantilar", "studio", "posta", "gunluk", "ana"]);
const EXPORT_MIMES = new Set(["text/html", "text/plain", "text/markdown", "application/json", "text/csv"]);
const DOC_EXPORT_MIMES = Object.freeze({
  "application/vnd.google-apps.document": "text/plain",
  "application/vnd.google-apps.spreadsheet": "text/csv"
});
const MAX_READ_BYTES = 200 * 1024;
const MAX_EXPORT_BYTES = 500 * 1024;

const nonce = () => randomBytes(32).toString("base64url");
const sha256 = (v) => createHash("sha256").update(v).digest("base64url");
const clip = (s, n = 400) => String(s ?? "").trim().slice(0, n);

function productFlags(scopes = []) {
  const set = new Set(Array.isArray(scopes) ? scopes : []);
  const has = (...vals) => vals.some((v) => set.has(v));
  return {
    gmail: has("https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/gmail.send", "https://mail.google.com/"),
    drive: has("https://www.googleapis.com/auth/drive.readonly", "https://www.googleapis.com/auth/drive.file", "https://www.googleapis.com/auth/drive"),
    sheets: has("https://www.googleapis.com/auth/spreadsheets", "https://www.googleapis.com/auth/spreadsheets.readonly"),
    calendar: has("https://www.googleapis.com/auth/calendar.readonly", "https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/calendar")
  };
}

export function registerGoogleWorkspace({
  db, route, need, encKey, decKey, site, api,
  getGoogleConfig, workspaceConnectors = null, dotMail = null,
  fetcher = fetch, clock = Date.now, apiBase = null
}) {
  const q = (sql) => db.prepare(sql);
  const endpoints = {
    oauthAuth: apiBase?.oauthAuth || "https://accounts.google.com/o/oauth2/v2/auth",
    oauthToken: apiBase?.oauthToken || "https://oauth2.googleapis.com/token",
    userinfo: apiBase?.userinfo || "https://openidconnect.googleapis.com/v1/userinfo",
    drive: apiBase?.drive || "https://www.googleapis.com/drive/v3",
    driveUpload: apiBase?.driveUpload || "https://www.googleapis.com/upload/drive/v3",
    sheets: apiBase?.sheets || "https://sheets.googleapis.com/v4",
    calendar: apiBase?.calendar || "https://www.googleapis.com/calendar/v3"
  };

  db.exec(`
    CREATE TABLE IF NOT EXISTS google_workspace_oauth (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      state TEXT NOT NULL UNIQUE,
      verifier TEXT NOT NULL,
      products TEXT NOT NULL DEFAULT '[]',
      return_to TEXT NOT NULL DEFAULT 'baglantilar',
      expires INTEGER NOT NULL,
      session_version INTEGER NOT NULL
    );
  `);

  const cfgNow = () => (typeof getGoogleConfig === "function" ? getGoogleConfig() : null) || { id: "", secret: "" };
  const callbackUri = () => api + "/api/me/google/callback";

  function readCred(userId) {
    const row = q("SELECT enc FROM user_keys WHERE user_id=? AND provider='google_workspace'").get(userId);
    if (!row?.enc) return null;
    try {
      const parsed = JSON.parse(decKey(row.enc));
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  }

  function writeCred(userId, cred) {
    const email = clip(cred.email || "", 160);
    const shortTag = email ? (email.split("@")[0].slice(-4) || "gws") : "gws";
    q(`INSERT INTO user_keys(user_id,provider,enc,last4) VALUES(?,'google_workspace',?,?)
       ON CONFLICT(user_id,provider) DO UPDATE SET enc=excluded.enc, last4=excluded.last4, created=datetime('now')`)
      .run(userId, encKey(JSON.stringify(cred)), shortTag);
  }

  async function ensureToken(userId, requiredScopes = []) {
    const cred = readCred(userId);
    need(cred && cred.access, 412, "Önce Google Workspace hesabını bağla.");
    const granted = new Set(Array.isArray(cred.scopes) ? cred.scopes : []);
    if (requiredScopes.length) {
      const permitted = requiredScopes.some((s) => granted.has(s));
      need(permitted, 403, "Bu işlem için Google Workspace bağlantında ilgili ürün iznini etkinleştir.");
    }
    if (Number(cred.expires || 0) > clock() + 30000) return cred.access;
    const cfg = cfgNow();
    need(cred.refresh && cfg.id && cfg.secret, 412, "Google Workspace oturumunun süresi doldu; yeniden bağla.");
    const res = await fetcher(endpoints.oauthToken, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: cfg.id,
        client_secret: cfg.secret,
        refresh_token: cred.refresh,
        grant_type: "refresh_token"
      }),
      signal: AbortSignal.timeout(12000)
    }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    need(res?.ok && data?.access_token, 412, "Google Workspace oturumu yenilenemedi; yeniden bağla.");
    const freshScopes = data.scope
      ? [...new Set([...granted, ...String(data.scope).split(/\s+/).filter(Boolean)])]
      : [...granted];
    const updated = {
      ...cred,
      access: data.access_token,
      refresh: data.refresh_token || cred.refresh,
      expires: clock() + (Number(data.expires_in) || 3500) * 1000,
      scopes: freshScopes
    };
    writeCred(userId, updated);
    workspaceConnectors?.invalidate?.(userId);
    return updated.access;
  }

  function mapGoogleError(res, fallback) {
    if (!res) throw Object.assign(new Error("Google hizmetine ulaşılamadı, tekrar dene."), { code: 504 });
    if (res.status === 401) throw Object.assign(new Error("Google erişim oturumu geçersiz; yeniden bağla."), { code: 412 });
    if (res.status === 403) throw Object.assign(new Error("Google bu işlem için izin vermedi. Ürün izinlerini kontrol et."), { code: 403 });
    if (res.status === 404) throw Object.assign(new Error("İstenen Google kaynağı bulunamadı."), { code: 404 });
    if (res.status === 429) throw Object.assign(new Error("Google API istek sınırına ulaştı. Biraz bekleyip yeniden dene."), { code: 429 });
    throw Object.assign(new Error(fallback), { code: 502 });
  }

  // 1. Durum & OAuth Akışı
  route("GET", "/api/me/google/status", ({ user }) => {
    need(user, 401, "Giriş yapın");
    const cfg = cfgNow();
    const cred = readCred(user.id);
    const scopes = Array.isArray(cred?.scopes) ? cred.scopes : [];
    return {
      configured: !!(cfg.id && cfg.secret),
      linkedSignIn: !!user.google_sub,
      connected: !!cred?.access,
      email: cred?.email || null,
      products: productFlags(scopes),
      scopes,
      expiresAt: cred?.expires || null,
      needsReconnect: !!(cred && !cred.refresh && Number(cred.expires || 0) <= clock())
    };
  });

  route("POST", "/api/me/google/connect", ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const cfg = cfgNow();
    need(cfg.id && cfg.secret, 503, "Google bağlantısı bu sunucuda henüz yapılandırılmadı. Yönetici Google & Workspace ekranından kurulumu tamamlamalı.");
    const rawProducts = Array.isArray(body.products) && body.products.length ? body.products : ["gmail", "drive", "sheets", "calendar"];
    const products = [...new Set(rawProducts.map((x) => String(x || "").trim().toLowerCase()).filter((k) => Object.hasOwn(GOOGLE_PRODUCT_SCOPES, k)))];
    need(products.length > 0, 400, "En az bir Google ürünü seçmelisin.");
    const returnTo = RETURN_ALLOW.has(body.returnTo) ? body.returnTo : "baglantilar";
    const scopes = new Set(["openid", "email", "profile"]);
    for (const p of products) for (const s of GOOGLE_PRODUCT_SCOPES[p]) scopes.add(s);

    const state = nonce();
    const verifier = nonce();
    q(`INSERT INTO google_workspace_oauth(user_id,state,verifier,products,return_to,expires,session_version) VALUES(?,?,?,?,?,?,?)
       ON CONFLICT(user_id) DO UPDATE SET state=excluded.state, verifier=excluded.verifier, products=excluded.products, return_to=excluded.return_to, expires=excluded.expires, session_version=excluded.session_version`)
      .run(user.id, sha256(state), verifier, JSON.stringify(products), returnTo, clock() + 600000, user.session_version ?? 0);

    const params = new URLSearchParams({
      client_id: cfg.id,
      redirect_uri: callbackUri(),
      response_type: "code",
      access_type: "offline",
      include_granted_scopes: "true",
      prompt: "consent",
      scope: [...scopes].join(" "),
      code_challenge_method: "S256",
      code_challenge: sha256(verifier),
      state
    });
    return { url: endpoints.oauthAuth + "?" + params.toString(), products };
  });

  route("GET", "/api/me/google/callback", async ({ url, res }) => {
    const back = (hash) => {
      res.writeHead(302, { Location: `${site}/#${hash}`, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
      res.end();
      return null;
    };
    const cfg = cfgNow();
    const state = url.searchParams.get("state") || "";
    const code = url.searchParams.get("code") || "";
    const row = cfg.id && cfg.secret && /^[\w-]{43}$/.test(state)
      ? q("SELECT * FROM google_workspace_oauth WHERE state=? AND expires>?").get(sha256(state), clock())
      : null;
    const u = row ? q("SELECT id, session_version, google_sub, email FROM users WHERE id=?").get(row.user_id) : null;
    if (!row || !code || !u || (u.session_version ?? 0) !== row.session_version) {
      if (row) q("DELETE FROM google_workspace_oauth WHERE state=?").run(row.state);
      return back("google-workspace-hata");
    }
    q("DELETE FROM google_workspace_oauth WHERE state=?").run(row.state);
    try {
      const tr = await fetcher(endpoints.oauthToken, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: cfg.id,
          client_secret: cfg.secret,
          code,
          code_verifier: row.verifier,
          redirect_uri: callbackUri(),
          grant_type: "authorization_code"
        }),
        signal: AbortSignal.timeout(12000)
      });
      const tok = await tr.json().catch(() => null);
      if (!tr.ok || !tok?.access_token) return back("google-workspace-hata");
      const uiRes = await fetcher(endpoints.userinfo, {
        headers: { Authorization: "Bearer " + tok.access_token },
        signal: AbortSignal.timeout(10000)
      }).catch(() => null);
      const info = uiRes?.ok ? await uiRes.json().catch(() => ({})) : {};
      const oldCred = readCred(u.id);
      let requestedProducts = [];
      try { requestedProducts = JSON.parse(row.products || "[]"); } catch { }
      const fallbackScopes = requestedProducts.flatMap((p) => GOOGLE_PRODUCT_SCOPES[p] || []);
      const returnedScopes = tok.scope ? String(tok.scope).split(/\s+/).filter(Boolean) : fallbackScopes;
      const mergedScopes = [...new Set([...(Array.isArray(oldCred?.scopes) ? oldCred.scopes : []), ...returnedScopes])];
      const email = clip(info.email || oldCred?.email || u.email || "", 160);
      const expires = clock() + (Number(tok.expires_in) || 3500) * 1000;
      const refresh = tok.refresh_token || oldCred?.refresh || "";
      const cred = {
        access: tok.access_token,
        refresh,
        expires,
        scopes: mergedScopes,
        email,
        sub: info.sub || oldCred?.sub || "",
        connectedAt: clock()
      };
      writeCred(u.id, cred);

      if (!u.google_sub && info.sub && info.email_verified !== false) {
        const other = q("SELECT id FROM users WHERE google_sub=? AND id<>?").get(info.sub, u.id);
        if (!other) q("UPDATE users SET google_sub=? WHERE id=?").run(info.sub, u.id);
      }
      if (productFlags(mergedScopes).gmail && dotMail?.upsertGmailAccount && email) {
        try { dotMail.upsertGmailAccount(u.id, { email, access: tok.access_token, refresh, expires }); } catch { }
      }
      workspaceConnectors?.invalidate?.(u.id);
      return back("google-workspace-ok?to=" + encodeURIComponent(RETURN_ALLOW.has(row.return_to) ? row.return_to : "baglantilar"));
    } catch {
      return back("google-workspace-hata");
    }
  });

  route("DELETE", "/api/me/google/disconnect", ({ user }) => {
    need(user, 401, "Giriş yapın");
    q("DELETE FROM user_keys WHERE user_id=? AND provider='google_workspace'").run(user.id);
    workspaceConnectors?.invalidate?.(user.id);
    return { ok: true };
  });

  // 2. Drive & Docs (statik /export rotasını :id parametreli rotadan önce tanımla)
  route("GET", "/api/me/google/drive/files", async ({ user, url }) => {
    need(user, 401, "Giriş yapın");
    const token = await ensureToken(user.id, [
      "https://www.googleapis.com/auth/drive.readonly",
      "https://www.googleapis.com/auth/drive.file",
      "https://www.googleapis.com/auth/drive"
    ]);
    const type = String(url.searchParams.get("type") || "all").toLowerCase();
    const queryText = clip(url.searchParams.get("q") || "", 100).replace(/['\\]/g, "");
    const parts = ["trashed = false"];
    if (type === "doc") parts.push("mimeType = 'application/vnd.google-apps.document'");
    else if (type === "sheet") parts.push("mimeType = 'application/vnd.google-apps.spreadsheet'");
    else parts.push("(mimeType = 'application/vnd.google-apps.document' or mimeType = 'application/vnd.google-apps.spreadsheet' or mimeType = 'text/plain' or mimeType = 'text/csv' or mimeType = 'application/json')");
    if (queryText) parts.push(`name contains '${queryText}'`);

    const params = new URLSearchParams({
      q: parts.join(" and "),
      pageSize: "20",
      orderBy: "modifiedTime desc",
      fields: "files(id,name,mimeType,modifiedTime,webViewLink,size)"
    });
    const r = await fetcher(endpoints.drive + "/files?" + params.toString(), {
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
      signal: AbortSignal.timeout(12000)
    }).catch(() => null);
    if (!r?.ok) mapGoogleError(r, "Google Drive dosyaları listelenemedi.");
    const data = await r.json().catch(() => ({}));
    const files = Array.isArray(data?.files) ? data.files.map((f) => ({
      id: String(f.id || ""),
      name: clip(f.name || "Adsız dosya", 180),
      mimeType: String(f.mimeType || ""),
      modifiedTime: f.modifiedTime || null,
      webViewLink: f.webViewLink || "",
      size: f.size ? Number(f.size) : null
    })).filter((f) => f.id) : [];
    return { files };
  });

  route("POST", "/api/me/google/drive/export", async ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const token = await ensureToken(user.id, [
      "https://www.googleapis.com/auth/drive.file",
      "https://www.googleapis.com/auth/drive"
    ]);
    const name = clip(body.name, 140);
    need(name.length >= 1, 400, "Dosya adı gerekli.");
    const content = typeof body.content === "string" ? body.content : "";
    need(content.length >= 1 && Buffer.byteLength(content, "utf8") <= MAX_EXPORT_BYTES, 400, "Dosya içeriği boş olmamalı ve en fazla 500 KB olmalı.");
    const mimeType = EXPORT_MIMES.has(body.mimeType) ? body.mimeType : "text/html";
    const boundary = "gm_" + randomBytes(12).toString("hex");
    const metaPart = JSON.stringify({ name, mimeType });
    const multipartBody = [
      `--${boundary}`,
      "Content-Type: application/json; charset=UTF-8",
      "",
      metaPart,
      `--${boundary}`,
      `Content-Type: ${mimeType}; charset=UTF-8`,
      "",
      content,
      `--${boundary}--`
    ].join("\r\n");

    const r = await fetcher(endpoints.driveUpload + "/files?uploadType=multipart&fields=id,name,webViewLink", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": `multipart/related; boundary=${boundary}`
      },
      body: multipartBody,
      signal: AbortSignal.timeout(15000)
    }).catch(() => null);
    if (!r?.ok) mapGoogleError(r, "Dosya Google Drive'a kaydedilemedi.");
    const out = await r.json().catch(() => ({}));
    return {
      id: out.id || "",
      name: out.name || name,
      webViewLink: out.webViewLink || (out.id ? `https://drive.google.com/file/d/${encodeURIComponent(out.id)}/view` : "")
    };
  });

  route("GET", "/api/me/google/drive/files/:id/content", async ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const fileId = String(params.id || "");
    need(/^[A-Za-z0-9_-]{4,128}$/.test(fileId), 400, "Geçersiz Drive dosya kimliği.");
    const token = await ensureToken(user.id, [
      "https://www.googleapis.com/auth/drive.readonly",
      "https://www.googleapis.com/auth/drive.file",
      "https://www.googleapis.com/auth/drive"
    ]);
    const metaRes = await fetcher(`${endpoints.drive}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size`, {
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
      signal: AbortSignal.timeout(10000)
    }).catch(() => null);
    if (!metaRes?.ok) mapGoogleError(metaRes, "Drive dosyası bulunamadı.");
    const meta = await metaRes.json().catch(() => ({}));
    const exportMime = DOC_EXPORT_MIMES[meta.mimeType];
    const targetUrl = exportMime
      ? `${endpoints.drive}/files/${encodeURIComponent(fileId)}/export?mimeType=${encodeURIComponent(exportMime)}`
      : `${endpoints.drive}/files/${encodeURIComponent(fileId)}?alt=media`;
    const fileRes = await fetcher(targetUrl, {
      headers: { Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(15000)
    }).catch(() => null);
    if (!fileRes?.ok) mapGoogleError(fileRes, "Drive dosya içeriği okunamadı.");

    let content = "";
    let truncated = false;
    if (fileRes.body?.getReader) {
      const reader = fileRes.body.getReader();
      const decoder = new TextDecoder();
      let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const remaining = MAX_READ_BYTES - size;
        if (value.length > remaining) {
          content += decoder.decode(value.subarray(0, remaining), { stream: false });
          truncated = true;
          await reader.cancel().catch(() => { });
          break;
        }
        size += value.length;
        content += decoder.decode(value, { stream: true });
      }
      if (!truncated) content += decoder.decode();
    } else {
      const text = await fileRes.text();
      if (Buffer.byteLength(text, "utf8") > MAX_READ_BYTES) {
        content = Buffer.from(text, "utf8").subarray(0, MAX_READ_BYTES).toString("utf8");
        truncated = true;
      } else {
        content = text;
      }
    }
    return {
      id: meta.id || fileId,
      name: clip(meta.name || "Drive dosyası", 180),
      mimeType: exportMime || meta.mimeType || "text/plain",
      content,
      truncated
    };
  });

  // 3. Google Sheets Önizleme & Şema Çıkarımı
  route("GET", "/api/me/google/sheets/:id/preview", async ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const sheetId = String(params.id || "");
    need(/^[A-Za-z0-9_-]{4,128}$/.test(sheetId), 400, "Geçersiz E-Tablo kimliği.");
    const token = await ensureToken(user.id, [
      "https://www.googleapis.com/auth/spreadsheets",
      "https://www.googleapis.com/auth/spreadsheets.readonly",
      "https://www.googleapis.com/auth/drive.readonly",
      "https://www.googleapis.com/auth/drive"
    ]);
    const metaRes = await fetcher(`${endpoints.sheets}/spreadsheets/${encodeURIComponent(sheetId)}?fields=spreadsheetId,properties.title,sheets.properties(title,sheetId)`, {
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
      signal: AbortSignal.timeout(12000)
    }).catch(() => null);
    if (!metaRes?.ok) mapGoogleError(metaRes, "E-Tablo bilgileri alınamadı.");
    const meta = await metaRes.json().catch(() => ({}));
    const sheets = Array.isArray(meta.sheets) ? meta.sheets.map((s) => s?.properties?.title).filter(Boolean) : [];
    const firstSheet = sheets[0] || "Sheet1";
    const range = encodeURIComponent(`${firstSheet}!A1:Z25`);
    const valRes = await fetcher(`${endpoints.sheets}/spreadsheets/${encodeURIComponent(sheetId)}/values/${range}`, {
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
      signal: AbortSignal.timeout(12000)
    }).catch(() => null);
    if (!valRes?.ok) mapGoogleError(valRes, "E-Tablo satırları okunamadı.");
    const valJson = await valRes.json().catch(() => ({}));
    const values = Array.isArray(valJson.values) ? valJson.values : [];
    const headers = Array.isArray(values[0]) ? values[0].map((v) => clip(v, 80)) : [];
    const rows = values.slice(1, 21).map((r) => Array.isArray(r) ? r.slice(0, Math.max(headers.length, r.length)).map((c) => clip(c, 180)) : []);
    const title = clip(meta.properties?.title || "Google E-Tablo", 140);
    const sampleLine = rows[0] ? `Örnek satır: ${rows[0].slice(0, 6).join(" | ")}` : "";
    const studioSchemaHint = `Google E-Tablo "${title}" (${sheets.join(", ") || firstSheet}): Sütunlar [${headers.join(", ")}]. ${rows.length} örnek satır alındı. ${sampleLine}`.trim();
    return { id: sheetId, title, sheets, headers, rows, studioSchemaHint };
  });

  // 4. Google Takvim
  route("GET", "/api/me/google/calendar/events", async ({ user }) => {
    need(user, 401, "Giriş yapın");
    const token = await ensureToken(user.id, [
      "https://www.googleapis.com/auth/calendar.readonly",
      "https://www.googleapis.com/auth/calendar.events",
      "https://www.googleapis.com/auth/calendar"
    ]);
    const nowMs = clock();
    const params = new URLSearchParams({
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "20",
      timeMin: new Date(nowMs).toISOString(),
      timeMax: new Date(nowMs + 14 * 86400000).toISOString()
    });
    const r = await fetcher(`${endpoints.calendar}/calendars/primary/events?${params.toString()}`, {
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
      signal: AbortSignal.timeout(12000)
    }).catch(() => null);
    if (!r?.ok) mapGoogleError(r, "Google Takvim etkinlikleri alınamadı.");
    const data = await r.json().catch(() => ({}));
    const events = Array.isArray(data.items) ? data.items.map((ev) => ({
      id: String(ev.id || ""),
      summary: clip(ev.summary || "(Başlıksız etkinlik)", 180),
      start: ev.start?.dateTime || ev.start?.date || "",
      end: ev.end?.dateTime || ev.end?.date || "",
      location: clip(ev.location || "", 180),
      description: clip(ev.description || "", 500),
      htmlLink: ev.htmlLink || ""
    })).filter((ev) => ev.id) : [];
    return { events };
  });

  route("POST", "/api/me/google/calendar/events", async ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const token = await ensureToken(user.id, [
      "https://www.googleapis.com/auth/calendar.events",
      "https://www.googleapis.com/auth/calendar"
    ]);
    const summary = clip(body.summary, 160);
    need(summary.length >= 2, 400, "Etkinlik başlığı en az 2 karakter olmalı.");
    const startMs = Date.parse(body.start || "");
    const endMs = Date.parse(body.end || "");
    need(Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs, 400, "Başlangıç ve bitiş tarih/saati geçersiz.");
    const payload = {
      summary,
      start: { dateTime: new Date(startMs).toISOString() },
      end: { dateTime: new Date(endMs).toISOString() },
      ...(body.description ? { description: clip(body.description, 2000) } : {}),
      ...(body.location ? { location: clip(body.location, 200) } : {})
    };
    const r = await fetcher(`${endpoints.calendar}/calendars/primary/events`, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000)
    }).catch(() => null);
    if (!r?.ok) mapGoogleError(r, "Google Takvim etkinliği oluşturulamadı.");
    const ev = await r.json().catch(() => ({}));
    return {
      event: {
        id: String(ev.id || ""),
        summary: clip(ev.summary || summary, 180),
        start: ev.start?.dateTime || ev.start?.date || payload.start.dateTime,
        end: ev.end?.dateTime || ev.end?.date || payload.end.dateTime,
        location: clip(ev.location || "", 180),
        description: clip(ev.description || "", 500),
        htmlLink: ev.htmlLink || ""
      }
    };
  });

  return { readCred, ensureToken, productFlags };
}
