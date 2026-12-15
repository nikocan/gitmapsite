import test from "node:test";
import assert from "node:assert/strict";
import { registerWorkspaceConnectors } from "./workspace-connectors.mjs";

const response = (status, data = {}, headers = {}) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...headers } });
function fixture(options = {}) {
  const routes = new Map(), keys = new Map(), calls = [];
  let time = Date.UTC(2026, 11, 1);
  const config = { githubOAuth: true, googleOAuth: true, canvaOAuth: true, domainLookup: false, ...options.config };
  const user = { id: "first", pass: "password-hash", ...options.user };
  const api = registerWorkspaceConnectors({
    route: (method, path, fn) => routes.set(method + " " + path, fn),
    need: (condition, code, message) => { if (!condition) throw Object.assign(new Error(message), { code }); },
    readKey: (uid, id) => keys.get(uid + ":" + id), configuration: () => config, clock: () => time,
    base: id => "https://provider.invalid/" + id,
    probe: async (url, headers) => { const id = new URL(url).pathname.split("/")[1]; calls.push({ id, headers }); return options.probe ? options.probe(id, headers, calls.length) : response(200, id === "hostinger" ? [{ id: 1 }] : {}); },
  });
  const call = async (query = "", account = user, legacy = false) => {
    const headers = {};
    const out = await routes.get("GET /api/me/connectors" + (legacy ? "/health" : ""))({ user: account, url: new URL("https://local/api/me/connectors" + query), res: { setHeader: (key, value) => { headers[key] = value; } } });
    return { ...out, headers };
  };
  return { call, calls, keys, user, config, api, advance: ms => { time += ms; }, now: () => time };
}
const by = (out, id) => out.items.find(item => item.id === id);

test("bağlantı kataloğu: giriş şart, no-store, kurulum ve kullanıcı hesabı ayrı", async () => {
  const f = fixture({ config: { githubOAuth: false, googleOAuth: false, canvaOAuth: false } });
  await assert.rejects(f.call("", null), { code: 401 });
  await assert.rejects(f.call("?provider=unknown"), { code: 400 });
  const out = await f.call();
  assert.equal(out.headers["Cache-Control"], "no-store");
  assert.deepEqual(out.items.map(item => item.id), ["github", "google", "canva", "higgsfield", "hostinger"]);
  assert.equal(by(out, "github").configured, true, "PAT akışı OAuth kurulumu olmadan kullanılabilir");
  assert.equal(by(out, "github").authType, "api_key");
  assert.equal(by(out, "github").actions[0].target, "/api/connect/github-token");
  assert.equal(by(out, "canva").status, "unconfigured");
  assert.equal(by(out, "canva").connected, false);
  assert.equal(by(out, "canva").actions[0].enabled, false);
  assert.equal(by(out, "higgsfield").status, "disconnected");
  assert.equal(f.calls.length, 0);
});

test("Google giriş bağlantısı Drive/Gmail izni ya da doğrulanmış canlı sağlık değildir", async () => {
  const f = fixture({ user: { google_sub: "private-google-subject" } });
  const item = by(await f.call(), "google");
  assert.equal(item.connected, true);
  assert.equal(item.status, "linked");
  assert.equal(item.verifiedAt, null);
  assert.deepEqual(item.scopes.requested, ["openid", "email", "profile"]);
  assert.equal(item.scopes.granted, null);
  assert.equal(item.capabilities.find(cap => cap.id === "sign_in").available, true);
  assert.ok(item.capabilities.filter(cap => cap.id !== "sign_in").every(cap => !cap.available));
  assert.doesNotMatch(JSON.stringify(item), /private-google-subject/);
  assert.equal(f.calls.length, 0);
});

test("Higgsfield 404 yalnızca kaydı gösterir; 401, 429 ve 503 sağlıklı sayılmaz", async () => {
  let status = 404;
  const f = fixture({ probe: () => response(status, { detail: "upstream-private-error" }, { "Retry-After": "91" }) });
  f.keys.set("first:higgsfield", { key: "private-higgsfield-key", last4: "-key" });
  let item = by(await f.call(), "higgsfield");
  assert.equal(item.connected, true);
  assert.equal(item.status, "unknown");
  assert.equal(item.verifiedAt, null);
  assert.ok(item.capabilities.every(cap => cap.kind === "charge" && !cap.available && !cap.verified));
  assert.equal(item.actions.some(action => /^(re)?connect$/.test(action.id)), false);
  assert.equal(item.actions.some(action => action.id === "disconnect"), true);
  status = 401;
  item = by(await f.call("?fresh=1&provider=higgsfield"), "higgsfield");
  assert.equal(item.status, "expired");
  assert.equal(item.connected, true, "geçersiz olsa da kullanıcı hesabında kayıt durur");
  assert.ok(item.capabilities.every(cap => !cap.available));
  status = 429;
  item = by(await f.call("?fresh=1&provider=higgsfield"), "higgsfield");
  assert.equal(item.status, "rate_limited");
  assert.equal(item.retryAfter, 91);
  status = 503;
  item = by(await f.call("?fresh=1&provider=higgsfield"), "higgsfield");
  assert.equal(item.status, "error");
  assert.equal(item.verifiedAt, null);
  assert.doesNotMatch(JSON.stringify(item), /private-higgsfield-key|upstream-private-error/);
});

test("GitHub eksik hız başlığı sıfır sayılmaz; yazma izni varsayılmaz", async () => {
  let headers = {};
  const f = fixture({ user: { github_login: "example", github_token: "private-github-token" }, probe: () => response(200, { login: "example" }, headers) });
  let item = by(await f.call(), "github");
  assert.equal(item.status, "connected");
  assert.ok(item.verifiedAt);
  assert.equal(item.account, "@example");
  assert.equal(item.scopes.granted, null);
  assert.equal(item.capabilities.find(cap => cap.kind === "write").verified, false);
  headers = { "x-oauth-scopes": "read:user, user:email" };
  item = by(await f.call("?fresh=1&provider=github"), "github");
  assert.equal(item.status, "limited");
  assert.equal(item.capabilities.find(cap => cap.kind === "write").available, false);
  headers = { "x-oauth-scopes": "repo, read:user", "x-ratelimit-remaining": "200" };
  item = by(await f.call("?fresh=1&provider=github"), "github");
  assert.equal(item.status, "connected");
  assert.equal(item.capabilities.find(cap => cap.kind === "write").verified, true);
  assert.doesNotMatch(JSON.stringify(item), /private-github-token/);
});

test("GitHub açıkça boş veya ilgisiz OAuth kapsamı depo yazma izni sağlamaz", async () => {
  let scopes = "";
  const f = fixture({ user: { github_login: "example", github_token: "private-github-token" }, probe: () => response(200, { login: "example" }, { "x-oauth-scopes": scopes }) });
  for (const value of ["", "admin:org_hook"]) {
    scopes = value;
    const item = by(await f.call("?fresh=1&provider=github"), "github");
    assert.equal(item.status, "limited");
    assert.equal(item.cause, "scope");
    assert.deepEqual(item.scopes.granted, []);
    assert.equal(item.capabilities.find(cap => cap.id === "repository_write").available, false);
    assert.equal(item.capabilities.find(cap => cap.id === "repositories").available, true);
  }
});

test("Canva oturumu dolduğunda yenileme vaadi sağlık doğrulaması yerine geçmez", async () => {
  const f = fixture();
  f.keys.set("first:canva", { key: JSON.stringify({ access: "private-canva-access", refresh: "private-canva-refresh", exp: f.now() - 1000 }) });
  let item = by(await f.call(), "canva");
  assert.equal(item.connected, true);
  assert.equal(item.status, "expired");
  assert.equal(item.cause, "refresh_pending");
  assert.equal(item.verifiedAt, null);
  assert.equal(f.calls.length, 0, "okuma kontrolü tek kullanımlık yenileme anahtarını tüketmez");
  assert.doesNotMatch(JSON.stringify(item), /private-canva-access|private-canva-refresh/);
  f.keys.set("first:canva", { key: JSON.stringify({ access: "new-access", exp: f.now() + 10000, scopes: ["design:content:read"] }) });
  item = by(await f.call(), "canva");
  assert.equal(item.status, "connected");
  assert.equal(item.capabilities.find(cap => cap.id === "create_design").available, false);
  assert.equal(item.capabilities.find(cap => cap.id === "export_design").available, true);
});

test("Canva süresi dolan oturum yenileme beklerken bilinen kapsam kısıtını korur", async () => {
  const f = fixture();
  f.keys.set("first:canva", { key: JSON.stringify({ access: "private-canva-access", refresh: "private-canva-refresh", exp: f.now() - 1000, scopes: ["design:content:read"] }) });
  const item = by(await f.call(), "canva");
  assert.equal(item.cause, "refresh_pending");
  assert.deepEqual(item.scopes.granted, ["design:content:read"]);
  assert.equal(item.scopes.verified, false);
  assert.equal(item.capabilities.find(cap => cap.id === "create_design").available, false);
  assert.equal(item.capabilities.find(cap => cap.id === "export_design").available, true);
  assert.ok(item.capabilities.every(cap => !cap.verified));
  assert.equal(f.calls.length, 0);
});

test("Canva bilinen oturum süresi sağlık önbelleği dolmadan sona erer", async () => {
  const f = fixture();
  f.keys.set("first:canva", { key: JSON.stringify({ access: "private-canva-access", refresh: "private-canva-refresh", exp: f.now() + 10000, scopes: ["design:content:read"] }) });
  assert.equal(by(await f.call(), "canva").status, "connected");
  assert.equal(f.calls.length, 1);
  f.advance(10000);
  const out = await f.call();
  assert.equal(by(out, "canva").status, "expired");
  assert.equal(by(out, "canva").verifiedAt, null);
  assert.equal(by(out, "canva").scopes.verified, false);
  assert.equal(f.calls.length, 1, "bilinen süre dolduğunda sağlayıcıya tekrar sorulmaz");
  assert.equal((await f.call()).cached, true, "süresi dolmuş durum da kısa süreli önbelleklenir");
});

test("Hostinger plan kontrolü kişisel yayın veya satın alma yeteneği üretmez", async () => {
  const f = fixture({ config: { domainLookup: true } });
  f.keys.set("first:hostinger", { key: "private-hostinger-key", last4: "-key" });
  const item = by(await f.call(), "hostinger");
  assert.equal(item.status, "connected");
  assert.equal(item.capabilities.find(cap => cap.id === "subscriptions").available, true);
  assert.equal(item.capabilities.find(cap => cap.id === "domain_lookup").available, true);
  assert.equal(item.capabilities.find(cap => cap.id === "personal_deploy").available, false);
  assert.equal(item.capabilities.find(cap => cap.id === "domain_purchase").available, false);
});

test("sağlık ve katalog önbelleği ortak; tek sağlayıcı yenilemesi, TTL ve hesaplar birbirinden bağımsız", async () => {
  const f = fixture({ user: { github_token: "first-private-github" } });
  f.keys.set("first:hostinger", { key: "first-private-hostinger" });
  await f.call();
  assert.equal(f.calls.length, 2);
  assert.equal((await f.call("", f.user, true)).cached, true);
  assert.equal(f.calls.length, 2);
  await f.call("?fresh=1&provider=hostinger");
  assert.equal(f.calls.length, 3);
  assert.equal(f.calls.at(-1).id, "hostinger");
  const second = { id: "second", pass: "different-hash" };
  const own = await f.call("", second);
  assert.equal(by(own, "github").connected, false);
  assert.equal(by(own, "hostinger").connected, false);
  assert.doesNotMatch(JSON.stringify(own), /first-private/);
  assert.equal(f.calls.length, 3);
  f.advance(60001);
  await f.call();
  assert.equal(f.calls.length, 5);
  f.api.invalidate("first");
  await f.call();
  assert.equal(f.calls.length, 7);
});

test("kesme ve yeniden bağlama sırasında eski kontrol önbelleği geri getiremez", async () => {
  let release;
  const oldResponse = new Promise(resolve => { release = resolve; });
  const f = fixture({ probe: (id, headers) => headers.Authorization === "Bearer old-key" ? oldResponse : response(200, [{ id: 1 }]) });
  f.keys.set("first:hostinger", { key: "old-key" });
  const old = f.call();
  await Promise.resolve(); await Promise.resolve();
  f.api.invalidate("first");
  f.keys.set("first:hostinger", { key: "new-key" });
  assert.equal(by(await f.call(), "hostinger").status, "connected");
  release(response(401));
  await old;
  const current = await f.call();
  assert.equal(current.cached, true);
  assert.equal(by(current, "hostinger").status, "connected");
  assert.equal(f.calls.filter(call => call.id === "hostinger").length, 2);
});

test("tek OAuth giriş yolu kesilemez ve eski sağlık sözleşmesinde uyarı korunur", async () => {
  const f = fixture({ user: { pass: null, google_sub: "subject" } });
  const item = by(await f.call(), "google");
  assert.equal(item.actions.find(action => action.id === "disconnect").enabled, false);
  const legacy = await f.call("", f.user, true);
  assert.equal(by(legacy, "google").status, "ok");
  assert.equal(by(legacy, "google").verifiedAt, null);
  assert.equal(by(legacy, "login").status, "warn");
});

test("google_workspace anahtarı varken Drive, Sheets, Gmail ve Takvim yetenekleri açılır", async () => {
  const f = fixture({ user: { google_sub: "subject-2" } });
  f.keys.set("first:google_workspace", {
    key: JSON.stringify({
      access: "ya29.mock",
      refresh: "1//mock",
      expires: f.now() + 3600000,
      email: "dev@gmail.com",
      scopes: [
        "openid",
        "email",
        "https://www.googleapis.com/auth/drive.readonly",
        "https://www.googleapis.com/auth/spreadsheets",
        "https://www.googleapis.com/auth/gmail.readonly",
        "https://www.googleapis.com/auth/calendar.events"
      ]
    })
  });
  const item = by(await f.call(), "google");
  assert.equal(item.status, "connected");
  assert.equal(item.connected, true);
  assert.ok(Array.isArray(item.scopes.granted) && item.scopes.granted.includes("https://www.googleapis.com/auth/drive.readonly"));
  assert.equal(item.capabilities.find(c => c.id === "drive")?.available, true);
  assert.equal(item.capabilities.find(c => c.id === "sheets")?.available, true);
  assert.equal(item.capabilities.find(c => c.id === "gmail")?.available, true);
  assert.equal(item.capabilities.find(c => c.id === "calendar")?.available, true);
});
