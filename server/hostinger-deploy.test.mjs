import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  registerHostingerDeploy,
  cleanDomain,
  cleanVpsIp,
  resolveAgentUrl,
  hostAllowed
} from "./hostinger-deploy.mjs";

function makeHarness({ allowLocal = false, ghApi, fetchImpl } = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE apps (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      title TEXT NOT NULL,
      slug TEXT,
      html TEXT,
      github_repo TEXT
    );
  `);
  db.prepare("INSERT INTO apps (id, owner_id, title, slug, html) VALUES (?, ?, ?, ?, ?)").run(
    "app-1",
    "u1",
    "Kafe Sipariş",
    "kafe-siparis",
    "<!doctype html><html><body><h1>Merhaba Kafe</h1></body></html>"
  );

  const routes = [];
  const route = (m, p, fn) => routes.push({ m, p, fn });
  class HttpErr extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  }
  const need = (cond, status, msg) => {
    if (!cond) throw new HttpErr(status, msg);
  };
  const ownApp = (u, id) => {
    const a = db.prepare("SELECT * FROM apps WHERE id=?").get(id);
    need(a, 404, "Uygulama bulunamadı");
    need(a.owner_id === u.id || u.admin, 403, "Bu uygulama size ait değil");
    return a;
  };
  const encKey = (s) => "ENC:" + Buffer.from(String(s), "utf8").toString("base64");
  const decKey = (s) => (String(s).startsWith("ENC:") ? Buffer.from(String(s).slice(4), "base64").toString("utf8") : "");
  const slugify = (s) => String(s || "app").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  registerHostingerDeploy({
    db,
    route,
    need,
    ownApp,
    ghApi: ghApi || (async () => ({ ok: true, status: 200, data: { default_branch: "main" } })),
    slugify,
    encKey,
    decKey,
    allowLocal,
    fetchImpl: fetchImpl || (async () => ({ ok: true, headers: new Headers({ "content-type": "application/json" }), json: async () => ({ ok: true, port: 3100, url: "https://uygulamam.com" }) })),
    scriptPath: path.resolve(process.cwd(), "scripts/setup-hostinger-vps.sh")
  });

  async function call(method, routePath, { user = null, body = {}, query = "", res = null } = {}) {
    const hit = routes.find((r) => r.m === method && r.p === routePath);
    assert.ok(hit, `Route bulunamadı: ${method} ${routePath}`);
    const url = new URL("http://test.local" + routePath + (query ? "?" + query : ""));
    return hit.fn({ user, body, params: {}, url, res, cors: {} });
  }

  return { db, call, HttpErr };
}

test("yardımcı doğrulayıcılar ve SSRF koruması çalışır", async () => {
  assert.equal(cleanDomain("https://Uygulamam.com/test"), "uygulamam.com");
  assert.equal(cleanDomain("bad domain!"), null);
  assert.equal(cleanVpsIp("185.22.10.44"), "185.22.10.44");
  assert.equal(cleanVpsIp("vps.markam.com"), "vps.markam.com");
  assert.equal(resolveAgentUrl("", "185.22.10.44"), "http://185.22.10.44:9090/deploy");
  assert.equal(resolveAgentUrl("ftp://185.22.10.44/deploy", ""), null);

  assert.equal(await hostAllowed("127.0.0.1", false), false);
  assert.equal(await hostAllowed("10.0.0.5", false), false);
  assert.equal(await hostAllowed("169.254.169.254", false), false);
  assert.equal(await hostAllowed("localhost", false), false);
  assert.equal(await hostAllowed("185.22.10.44", false), true);
  assert.equal(await hostAllowed("127.0.0.1", true), true);
});

test("yetki kontrolü: girişsiz 401, başkasının projesi 403, sahibi 200", async () => {
  const { call } = makeHarness();
  await assert.rejects(() => call("GET", "/api/deploy/hostinger/config"), (e) => e.status === 401);
  await assert.rejects(() => call("POST", "/api/deploy/hostinger", { body: { appId: "app-1" } }), (e) => e.status === 401);
  await assert.rejects(
    () => call("GET", "/api/deploy/hostinger/config", { user: { id: "u2" }, query: "appId=app-1" }),
    (e) => e.status === 403
  );
  const ok = await call("GET", "/api/deploy/hostinger/config", { user: { id: "u1" }, query: "appId=app-1" });
  assert.equal(ok.config.secretSet, false);

  const scriptRes = await call("GET", "/api/deploy/hostinger/script", { user: { id: "u1" } });
  assert.equal(scriptRes.filename, "setup-hostinger-vps.sh");
  assert.match(scriptRes.script, /caddy/i);
  assert.match(scriptRes.script, /gitmapp-agent\.service/);
});

test("VPS ayarları şifreli saklanır, sırlar düz metin dönmez ve SSRF engellenir", async () => {
  const { db, call } = makeHarness({ allowLocal: false });
  const user = { id: "u1" };

  await assert.rejects(
    () => call("PUT", "/api/deploy/hostinger/config", {
      user,
      body: { appId: "app-1", vpsIp: "127.0.0.1", domain: "uygulamam.com", webhookSecret: "super-secret-123456" }
    }),
    (e) => e.status === 400
  );

  const saved = await call("PUT", "/api/deploy/hostinger/config", {
    user,
    body: {
      appId: "app-1",
      vpsIp: "185.22.10.44",
      domain: "uygulamam.com",
      webhookSecret: "super-secret-token-98765",
      supabaseUrl: "https://demo.supabase.co",
      supabaseAnonKey: "anon-key-sample-123"
    }
  });

  assert.equal(saved.ok, true);
  assert.equal(saved.config.vpsIp, "185.22.10.44");
  assert.equal(saved.config.secretSet, true);
  assert.equal(saved.config.supabaseAnonKeySet, true);
  assert.equal("webhookSecret" in saved.config, false);

  const rawRow = db.prepare("SELECT secret_enc, env_enc FROM hostinger_deploy_configs WHERE user_id='u1'").get();
  assert.ok(rawRow.secret_enc.startsWith("ENC:"));
  assert.ok(!rawRow.secret_enc.includes("super-secret-token-98765"));
  assert.ok(!rawRow.env_enc.includes("anon-key-sample-123"));
});

test("tam deploy akışı: GitHub push + imzalı VPS ajan isteği + canlı SSE log akışı", async () => {
  const ghCalls = [];
  const ghApi = async (_token, method, endpoint, body) => {
    ghCalls.push({ method, endpoint, body });
    if (method === "GET" && endpoint === "/repos/ali/gitmapp-kafe-siparis") {
      return ghCalls.filter((c) => c.method === "POST" && c.endpoint === "/user/repos").length
        ? { ok: true, status: 200, data: { default_branch: "main" } }
        : { ok: false, status: 404, data: {} };
    }
    if (method === "POST" && endpoint === "/user/repos") return { ok: true, status: 201, data: { default_branch: "main" } };
    if (method === "GET" && endpoint.includes("/contents/")) return { ok: false, status: 404, data: {} };
    if (method === "PUT" && endpoint.includes("/contents/")) return { ok: true, status: 201, data: {} };
    return { ok: true, status: 200, data: {} };
  };

  let agentReq = null;
  const secret = "webhook-gizli-anahtar-2026";
  const fetchImpl = async (url, init) => {
    agentReq = { url, headers: init.headers, body: init.body };
    const ssePayload = [
      'data: {"type":"log","line":"Step 1/4 : FROM nginx:alpine"}\n\n',
      'data: {"type":"step","step":2,"status":"done","title":"Adım 2: Docker Build Tamamlandı"}\n\n',
      'data: {"type":"step","step":3,"status":"done","title":"Adım 3: SSL Sertifikası ve Domain Aktif","detail":"https://kafem.com"}\n\n',
      'data: {"type":"done","ok":true,"url":"https://kafem.com","port":3102}\n\n'
    ].join("");
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(ssePayload));
        controller.close();
      }
    });
    return {
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "text/event-stream; charset=utf-8" }),
      body: stream
    };
  };

  const { db, call } = makeHarness({ allowLocal: false, ghApi, fetchImpl });

  const chunks = [];
  const fakeRes = {
    destroyed: false,
    writableEnded: false,
    statusCode: 0,
    headers: {},
    writeHead(code, h) { this.statusCode = code; this.headers = h; },
    write(c) { chunks.push(String(c)); },
    end() { this.writableEnded = true; }
  };

  const user = { id: "u1", github_token: "test-gh-token", github_login: "ali" };
  const ret = await call("POST", "/api/deploy/hostinger", {
    user,
    res: fakeRes,
    body: {
      appId: "app-1",
      vpsIp: "185.22.10.44",
      webhookSecret: secret,
      domain: "kafem.com",
      supabaseUrl: "https://kafe.supabase.co",
      supabaseAnonKey: "test-anon-key"
    }
  });

  assert.equal(ret, null);
  assert.equal(fakeRes.statusCode, 200);
  assert.equal(fakeRes.writableEnded, true);

  // HMAC imzası doğrulaması
  const expectedSig = "sha256=" + crypto.createHmac("sha256", secret).update(agentReq.body).digest("hex");
  assert.equal(agentReq.headers["X-Hub-Signature-256"], expectedSig);
  assert.equal(agentReq.headers["X-Gitmapp-Secret"], secret);
  const parsedAgentBody = JSON.parse(agentReq.body);
  assert.equal(parsedAgentBody.domain, "kafem.com");
  assert.equal(parsedAgentBody.env.NEXT_PUBLIC_SUPABASE_URL, "https://kafe.supabase.co");

  // GitHub'a hem index.html hem Dockerfile yüklendi
  assert.ok(ghCalls.some((c) => c.method === "PUT" && c.endpoint.endsWith("/contents/index.html")));
  assert.ok(ghCalls.some((c) => c.method === "PUT" && c.endpoint.endsWith("/contents/Dockerfile")));

  // SSE çıktısında 3 adım + canlı URL var
  const sseText = chunks.join("");
  assert.match(sseText, /Adım 1: GitHub Repo Oluşturuldu/);
  assert.match(sseText, /FROM nginx:alpine/);
  assert.match(sseText, /Adım 3: SSL Sertifikası ve Domain Aktif/);
  assert.match(sseText, /https:\/\/kafem\.com/);

  // Veritabanı kayıtları güncellendi
  const run = db.prepare("SELECT * FROM hostinger_deploy_runs WHERE app_id='app-1'").get();
  assert.equal(run.status, "ok");
  assert.equal(run.live_url, "https://kafem.com");
});
