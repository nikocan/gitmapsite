import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  normalizeDomain,
  isServiceRoleKey,
  scanPublishSecurity,
  buildDnsRecords,
  registerPublishHosting
} from "./publish-hosting.mjs";

function makeHarness(overrides = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE apps(
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      title TEXT,
      slug TEXT,
      description TEXT DEFAULT '',
      category TEXT DEFAULT 'diger',
      emoji TEXT DEFAULT '✨',
      color TEXT DEFAULT '#4f8cff',
      html TEXT DEFAULT '',
      status TEXT DEFAULT 'draft',
      listed INTEGER DEFAULT 0,
      price INTEGER DEFAULT 0,
      github_repo TEXT,
      pages_url TEXT,
      published_at TEXT,
      updated TEXT
    );
    CREATE TABLE app_data(slug TEXT, k TEXT, v TEXT, updated TEXT);
    INSERT INTO apps(id,owner_id,title,slug,html,status) VALUES
      ('app1','u1','Salon Elif','salon-elif','<!doctype html><html><head><title>Salon Elif</title><meta name="viewport" content="width=device-width"></head><body><h1>Merhaba</h1><script>const x=1;</script></body></html>','published'),
      ('app2','u2','Diğer Proje','diger','<p>x</p>','draft');`);

  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const rx = new RegExp("^" + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return "([^/]+)"; }) + "$");
    routes.push({ method, rx, keys, handler });
  };
  const need = (cond, status, message) => {
    if (!cond) throw Object.assign(new Error(message), { status });
  };
  const ownApp = (u, id) => {
    const a = db.prepare("SELECT * FROM apps WHERE id=?").get(id);
    need(a, 404, "Uygulama bulunamadı");
    need(a.owner_id === u.id, 403, "Bu uygulama size ait değil");
    return a;
  };
  const encKey = (s) => "enc:" + Buffer.from(String(s)).toString("base64");
  const decKey = (s) => Buffer.from(String(s).replace(/^enc:/, ""), "base64").toString("utf8");
  const slugify = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "app";

  const api = registerPublishHosting({
    db, route, need, ownApp, encKey, decKey,
    readKey: overrides.readKey || (() => null),
    slugify,
    appHost: "app.gitmapp.com",
    publicIp: "69.62.117.217",
    base: (id) => `https://mock.${id}.test`,
    fetchFn: overrides.fetchFn || (async () => ({ ok: true, status: 200, json: async () => ({}) })),
    dnsResolver: overrides.dnsResolver || {
      resolve4: async () => [],
      resolveCname: async () => [],
      resolveTxt: async () => []
    },
    supabaseOAuthConfigured: overrides.supabaseOAuthConfigured ?? false
  });

  async function call(method, rawUrl, { user = null, body = {} } = {}) {
    const url = new URL("https://api.gitmapp.test" + rawUrl);
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = r.rx.exec(url.pathname);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      try {
        const data = await r.handler({ user, body, params, url });
        return { status: 200, data };
      } catch (err) {
        return { status: err.status || 500, data: { error: err.message } };
      }
    }
    return { status: 404, data: { error: "Yol bulunamadı" } };
  }

  return { db, call, api };
}

test("normalizeDomain geçersiz adresleri, IP ve gitmapp alt alan adlarını reddeder", () => {
  assert.equal(normalizeDomain("https://WWW.Markam.com/test"), "www.markam.com");
  assert.equal(normalizeDomain("app.markam.com"), "app.markam.com");
  assert.equal(normalizeDomain("192.168.1.1"), "");
  assert.equal(normalizeDomain("localhost"), "");
  assert.equal(normalizeDomain("test.gitmapp.com"), "");
  assert.equal(normalizeDomain("teklabel"), "");
});

test("scanPublishSecurity gizli anahtar sızıntısı, SEO ve Supabase RLS denetimini yapar", () => {
  const clean = scanPublishSecurity(
    '<!doctype html><html><head><title>OK</title><meta name="viewport" content="width=device-width"><meta name="description" content="Açıklama"></head><body><script>const ok=true;</script></body></html>'
  );
  assert.equal(clean.status, "ok");
  assert.equal(clean.failCount, 0);

  const svcHeader = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const svcPayload = Buffer.from(JSON.stringify({ role: "service_role", ref: "demo" })).toString("base64url");
  const leakedJwt = `${svcHeader}.${svcPayload}.sig12345678901234567890`;
  const leaked = scanPublishSecurity(`<script>const k="${leakedJwt}";</script>`);
  assert.equal(leaked.status, "block");
  assert.ok(leaked.failCount >= 1);
  assert.equal(isServiceRoleKey(leakedJwt), true);

  const supaCheck = scanPublishSecurity(
    '<!doctype html><html><head><title>A</title><meta name="viewport" content="width=device-width"><script>window.GM_SUPABASE={};</script></head></html>'
  );
  assert.ok(supaCheck.checks.some((c) => c.id === "supabase-rls"));
});

test("hosting uç noktaları kimliksiz 401, başkasının projesine 403 döner", async () => {
  const { call } = makeHarness();
  const u1 = { id: "u1" };
  const u2 = { id: "u2" };

  assert.equal((await call("GET", "/api/apps/app1/hosting")).status, 401);
  assert.equal((await call("POST", "/api/apps/app1/domains", { body: { domain: "ornek.com" } })).status, 401);
  assert.equal((await call("PUT", "/api/apps/app1/backend", { body: { mode: "gitmapp_cloud" } })).status, 401);

  assert.equal((await call("GET", "/api/apps/app1/hosting", { user: u2 })).status, 403);
  assert.equal((await call("POST", "/api/apps/app1/domains", { user: u2, body: { domain: "ornek.com" } })).status, 403);
  assert.equal((await call("PUT", "/api/apps/app1/seo", { user: u2, body: { title: "X" } })).status, 403);

  const ok = await call("GET", "/api/apps/app1/hosting", { user: u1 });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.app.slug, "salon-elif");
  assert.equal(ok.data.publicIp, "69.62.117.217");
  assert.equal(ok.data.security.status, "ok");
});

test("özel alan adı ekleme, canlı DNS doğrulama ve kök yönlendirme çalışır", async () => {
  const dnsState = { a: [], cname: [], txt: [] };
  const { call, api } = makeHarness({
    dnsResolver: {
      resolve4: async () => dnsState.a,
      resolveCname: async () => dnsState.cname,
      resolveTxt: async () => dnsState.txt
    }
  });
  const u1 = { id: "u1" };

  const added = await call("POST", "/api/apps/app1/domains", { user: u1, body: { domain: "salonelif.com" } });
  assert.equal(added.status, 200);
  const dom = added.data.domain;
  assert.equal(dom.isPrimary, true);
  assert.equal(dom.status, "pending_dns");
  const records = buildDnsRecords("salonelif.com", dom.verifyToken, "69.62.117.217", "app.gitmapp.com");
  assert.ok(records.some((r) => r.type === "A" && r.value === "69.62.117.217"));
  assert.ok(records.some((r) => r.type === "CNAME" && r.host === "www"));
  assert.ok(records.some((r) => r.type === "TXT" && r.host === "_gitmapp"));

  // Yinelenen alan adı engellenmeli
  assert.equal((await call("POST", "/api/apps/app1/domains", { user: u1, body: { domain: "salonelif.com" } })).status, 409);

  // Farklı IP → needs_attention
  dnsState.a = ["1.2.3.4"];
  const wrong = await call("POST", `/api/apps/app1/domains/${dom.id}/verify`, { user: u1 });
  assert.equal(wrong.data.domain.status, "needs_attention");
  assert.equal(api.resolveDomainApp("salonelif.com"), null);

  // Yalnız TXT → verifying
  dnsState.a = [];
  dnsState.txt = [["gitmapp-verify=" + dom.verifyToken]];
  const half = await call("POST", `/api/apps/app1/domains/${dom.id}/verify`, { user: u1 });
  assert.equal(half.data.domain.status, "verifying");

  // Doğru A + TXT → active ve resolveDomainApp hem apex hem www için uygulamayı döndürür
  dnsState.a = ["69.62.117.217"];
  const verified = await call("POST", `/api/apps/app1/domains/${dom.id}/verify`, { user: u1 });
  assert.equal(verified.data.domain.status, "active");
  assert.equal(verified.data.domain.sslStatus, "ready");
  assert.equal(api.resolveDomainApp("salonelif.com")?.id, "app1");
  assert.equal(api.resolveDomainApp("www.salonelif.com")?.id, "app1");

  // Silme sonrası temizlenir
  const del = await call("DELETE", `/api/apps/app1/domains/${dom.id}`, { user: u1 });
  assert.equal(del.status, 200);
  assert.equal(api.resolveDomainApp("salonelif.com"), null);
});

test("Hostinger otomatik DNS yazımı açık onay gerektirir ve güvenli bölge isteği yollar", async () => {
  let putUrl = "", putBody = null;
  const { call } = makeHarness({
    readKey: (uid, prov) => prov === "hostinger" ? { key: "host-tok-123", last4: "123" } : null,
    fetchFn: async (url, opts) => {
      putUrl = url;
      putBody = JSON.parse(opts.body);
      return { ok: true, status: 200, json: async () => ({}) };
    }
  });
  const u1 = { id: "u1" };
  const added = await call("POST", "/api/apps/app1/domains", { user: u1, body: { domain: "app.markam.com.tr" } });
  const did = added.data.domain.id;

  // Onaysız reddedilir
  assert.equal((await call("POST", `/api/apps/app1/domains/${did}/hostinger-dns`, { user: u1, body: {} })).status, 400);

  // Onaylı uygulanır
  const res = await call("POST", `/api/apps/app1/domains/${did}/hostinger-dns`, { user: u1, body: { confirm: true } });
  assert.equal(res.status, 200);
  assert.ok(putUrl.endsWith("/api/dns/v1/zones/markam.com.tr"));
  assert.equal(putBody.overwrite, false);
  assert.equal(putBody.zone[0].name, "app");
  assert.equal(putBody.zone[0].type, "A");
  assert.equal(putBody.zone[1].name, "_gitmapp.app");
  assert.equal(putBody.zone[1].type, "TXT");
});

test("Supabase bağlantısı service_role engeller, HTML'e enjekte eder ve canlı bağlantı testi yapar", async () => {
  let probedUrl = "", probedKey = "";
  const { call, db } = makeHarness({
    fetchFn: async (url, opts) => {
      probedUrl = url;
      probedKey = opts?.headers?.apikey || "";
      return { ok: true, status: 200, json: async () => ({}) };
    }
  });
  const u1 = { id: "u1" };

  const svcJwt = [
    Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url"),
    Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url"),
    "sig12345678901234567890"
  ].join(".");
  const rejected = await call("PUT", "/api/apps/app1/backend", {
    user: u1,
    body: { mode: "supabase", supabaseUrl: "https://abcdefghijklmnopqrst.supabase.co", anonKey: svcJwt }
  });
  assert.equal(rejected.status, 400);

  const anonJwt = [
    Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url"),
    Buffer.from(JSON.stringify({ role: "anon" })).toString("base64url"),
    "sig12345678901234567890"
  ].join(".");
  const saved = await call("PUT", "/api/apps/app1/backend", {
    user: u1,
    body: {
      mode: "supabase",
      supabaseUrl: "https://abcdefghijklmnopqrst.supabase.co",
      supabaseName: "Klinik DB",
      anonKey: anonJwt,
      injectIntoHtml: true
    }
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.data.injected, true);
  assert.ok(saved.data.html.includes("window.GM_SUPABASE"));
  assert.equal(saved.data.backend.supabase.injectedInHtml, true);
  assert.ok(db.prepare("SELECT html FROM apps WHERE id='app1'").get().html.includes("GM_SUPABASE"));

  const tested = await call("POST", "/api/apps/app1/backend/test", { user: u1 });
  assert.equal(tested.status, 200);
  assert.equal(tested.data.ok, true);
  assert.equal(probedUrl, "https://abcdefghijklmnopqrst.supabase.co/rest/v1/");
  assert.equal(probedKey, anonJwt);
});
