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
  resolveHealthUrl,
  cleanGithubRepo,
  cleanBranchName,
  hostAllowed
} from "./hostinger-deploy.mjs";

function makeHarness({ allowLocal = false, ghApi, fetchImpl, apiUrl = "https://api.gitmapp.test" } = {}) {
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
    CREATE TABLE user_mail_configs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      server_id TEXT DEFAULT '',
      label TEXT NOT NULL,
      provider TEXT DEFAULT 'hostinger',
      domain TEXT DEFAULT '',
      smtp_host TEXT NOT NULL,
      smtp_port INTEGER DEFAULT 465,
      smtp_user TEXT DEFAULT '',
      smtp_pass_enc TEXT DEFAULT '',
      smtp_pass_set INTEGER DEFAULT 0,
      from_addr TEXT DEFAULT '',
      imap_host TEXT DEFAULT '',
      imap_port INTEGER DEFAULT 993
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
  const route = (m, p, fn) => {
    const keys = [];
    const rx = new RegExp("^" + p.replace(/:(\w+)/g, (_, k) => { keys.push(k); return "([^/]+)"; }) + "$");
    routes.push({ m, p, rx, keys, fn });
  };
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
    apiUrl,
    allowLocal,
    fetchImpl: fetchImpl || (async () => ({ ok: true, headers: new Headers({ "content-type": "application/json" }), json: async () => ({ ok: true, port: 3100, url: "https://uygulamam.com" }) })),
    scriptPath: path.resolve(process.cwd(), "scripts/setup-hostinger-vps.sh")
  });

  async function call(method, routePath, { user = null, body = {}, query = "", res = null } = {}) {
    const url = new URL("http://test.local" + routePath + (query ? "?" + query : ""));
    const hit = routes.find((r) => r.m === method && r.rx.test(url.pathname));
    assert.ok(hit, `Route bulunamadı: ${method} ${routePath}`);
    const m = hit.rx.exec(url.pathname);
    const params = {};
    hit.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
    return hit.fn({ user, body, params, url, res, cors: {} });
  }

  return { db, call, HttpErr, encKey };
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

test("doğrudan GitHub reposu canlıya alma ve mail .env aktarımı çalışır (appId olmadan, push atlayarak)", async () => {
  const ghCalls = [];
  let agentBody = null;
  const { db, call, encKey } = makeHarness({
    allowLocal: false,
    ghApi: async (_tok, method, endpoint) => {
      ghCalls.push({ method, endpoint });
      if (method === "GET" && endpoint === "/repos/acme/web-portal") {
        return { ok: true, status: 200, data: { default_branch: "main" } };
      }
      return { ok: false, status: 404, data: {} };
    },
    fetchImpl: async (_url, init) => {
      agentBody = JSON.parse(init.body);
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ ok: true, port: 3105, url: "https://portal.acme.com" })
      };
    }
  });

  // Mail profilleri (u1'e ait + u2'ye ait)
  db.prepare(`
    INSERT INTO user_mail_configs (id, user_id, label, provider, domain, smtp_host, smtp_port, smtp_user, smtp_pass_enc, smtp_pass_set, from_addr, imap_host, imap_port)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run("ml_u1test1", "u1", "Hostinger Destek", "hostinger", "acme.com", "smtp.hostinger.com", 465, "destek@acme.com", encKey("super-smtp-pass-777"), 1, "Acme <destek@acme.com>", "imap.hostinger.com", 993);

  db.prepare(`
    INSERT INTO user_mail_configs (id, user_id, label, provider, domain, smtp_host, smtp_port, smtp_user, smtp_pass_enc, smtp_pass_set)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run("ml_u2test2", "u2", "Başka Mail", "hostinger", "b.com", "smtp.hostinger.com", 465, "b@b.com", encKey("other-pass"), 1);

  assert.equal(cleanGithubRepo("https://github.com/acme/web-portal.git")?.slug, "acme/web-portal");
  assert.equal(cleanGithubRepo("acme/web-portal")?.repoUrl, "https://github.com/acme/web-portal");
  assert.equal(cleanGithubRepo("../bad/repo"), null);
  assert.equal(cleanBranchName("feat/deploy-v2"), "feat/deploy-v2");
  assert.equal(cleanBranchName("bad..branch"), null);
  assert.equal(resolveHealthUrl("http://185.22.10.44:9090/deploy", ""), "http://185.22.10.44:9090/health");

  const u1 = { id: "u1", github_token: "test-gh-token", github_login: "acme" };

  // Başka kullanıcının mail profili reddedilmeli (403)
  await assert.rejects(
    () => call("POST", "/api/deploy/hostinger", {
      user: u1,
      body: {
        source: "github_repo",
        repo: "acme/web-portal",
        vpsIp: "185.22.10.44",
        webhookSecret: "webhook-gizli-anahtar-2026",
        domain: "portal.acme.com",
        mailConfigId: "ml_u2test2",
        stream: false
      }
    }),
    (e) => e.status === 403
  );

  const res = await call("POST", "/api/deploy/hostinger", {
    user: u1,
    body: {
      source: "github_repo",
      repo: "https://github.com/acme/web-portal.git",
      branch: "release",
      vpsIp: "185.22.10.44",
      webhookSecret: "webhook-gizli-anahtar-2026",
      domain: "portal.acme.com",
      containerPort: 8080,
      mailConfigId: "ml_u1test1",
      extraEnv: "SMTP_PORT=587\nAPP_ENV=prod",
      stream: false
    }
  });

  assert.equal(res.ok, true);
  assert.equal(res.liveUrl, "https://portal.acme.com");
  assert.equal(res.branch, "release");
  // GitHub'a hiç PUT yapılmadı (mevcut depo üzerine yazılmadı)
  assert.equal(ghCalls.some((c) => c.method === "PUT" || c.method === "POST"), false);
  // Ajana giden payload kontrolü
  assert.equal(agentBody.repoUrl, "https://github.com/acme/web-portal.git");
  assert.equal(agentBody.branch, "release");
  assert.equal(agentBody.containerPort, 8080);
  assert.equal(agentBody.gitToken, "test-gh-token");
  assert.equal(agentBody.env.SMTP_HOST, "smtp.hostinger.com");
  assert.equal(agentBody.env.SMTP_PASS, "super-smtp-pass-777");
  assert.equal(agentBody.env.SMTP_PORT, "587"); // extraEnv override
  assert.equal(agentBody.env.APP_ENV, "prod");
  assert.equal(agentBody.env.IMAP_HOST, "imap.hostinger.com");
  // Günlüklerde parola asla görünmemeli
  assert.ok(!JSON.stringify(res.logs).includes("super-smtp-pass-777"));
  // Kayıt hostinger_deploy_configs'e mail şifresini kopyalamaz
  const cfg = await call("GET", "/api/deploy/hostinger/config", { user: u1, query: "repo=acme/web-portal" });
  assert.equal(cfg.config.domain, "portal.acme.com");
  assert.ok(!cfg.config.envKeys.includes("SMTP_PASS"));
  assert.equal(cfg.runs[0].app_id, "repo:acme/web-portal");
});

test("tek kullanımlık bootstrap token ve VPS ajan /health testi güvenli çalışır", async () => {
  const { db, call } = makeHarness({
    allowLocal: false,
    apiUrl: "https://api.gitmapp.test",
    fetchImpl: async (url) => {
      assert.equal(url, "http://185.22.10.44:9090/health");
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, service: "gitmapp-agent", version: "2.0", apps: 2 })
      };
    }
  });
  const u1 = { id: "u1" };

  await assert.rejects(() => call("POST", "/api/deploy/hostinger/bootstrap-token"), (e) => e.status === 401);
  const boot = await call("POST", "/api/deploy/hostinger/bootstrap-token", {
    user: u1,
    body: { repo: "acme/web-portal", vpsIp: "185.22.10.44", domain: "portal.acme.com" }
  });
  assert.equal(boot.ok, true);
  assert.equal(boot.secretSet, true);
  assert.match(boot.command, /^curl -fsSL https:\/\/api\.gitmapp\.test\/api\/deploy\/hostinger\/bootstrap\/[0-9a-f]{48} \| sudo bash$/);
  assert.equal("webhookSecret" in boot, false);

  const token = boot.scriptUrl.split("/").pop();
  // İlk çekim başarılı, enjekte edilen sır + v2.0 + SPA fallback içerir
  const script1 = await call("GET", `/api/deploy/hostinger/bootstrap/${token}`);
  assert.equal(script1.ok, true);
  assert.match(script1.script, /^#!\/usr\/bin\/env bash\nexport GITMAPP_WEBHOOK_SECRET="[0-9a-f]{64}"/);
  assert.match(script1.script, /2 aşamalı Dockerfile/);
  assert.match(script1.script, /version: "2\.0"/);

  // İkinci kullanım 410 dönmeli
  await assert.rejects(() => call("GET", `/api/deploy/hostinger/bootstrap/${token}`), (e) => e.status === 410);

  // Süresi dolmuş token 410 dönmeli
  const boot2 = await call("POST", "/api/deploy/hostinger/bootstrap-token", { user: u1, body: { repo: "acme/web-portal" } });
  const tok2 = boot2.scriptUrl.split("/").pop();
  const h2 = crypto.createHash("sha256").update(tok2).digest("hex");
  db.prepare("UPDATE hostinger_bootstrap_tokens SET expires_at=? WHERE token_hash=?").run(Date.now() - 1000, h2);
  await assert.rejects(() => call("GET", `/api/deploy/hostinger/bootstrap/${tok2}`), (e) => e.status === 410);

  // Sağlık kontrolü: 401, SSRF 400, 200 ok
  await assert.rejects(() => call("POST", "/api/deploy/hostinger/health", { body: { vpsIp: "185.22.10.44" } }), (e) => e.status === 401);
  await assert.rejects(() => call("POST", "/api/deploy/hostinger/health", { user: u1, body: { vpsIp: "127.0.0.1" } }), (e) => e.status === 400);
  const hl = await call("POST", "/api/deploy/hostinger/health", { user: u1, body: { vpsIp: "185.22.10.44" } });
  assert.equal(hl.ok, true);
  assert.equal(hl.version, "2.0");
  assert.equal(hl.apps, 2);
});
