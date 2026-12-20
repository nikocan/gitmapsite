import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import vm from "node:vm";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

import {
  normalizeRepoId,
  normalizeWorkspaceRepo,
  extractFingerprintFromFiles,
  scoreReposHeuristically,
  parseRepoRoutingReply,
  registerMultiRepo,
} from "./multi-repo.mjs";
import { registerDot } from "./dot.mjs";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const SAMPLE_PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
};

function findChrome() {
  return process.env.GIT8_CHROMIUM || [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/opt/google/chrome/chrome",
  ].find((p) => existsSync(p));
}

test("normalizeRepoId ve normalizeWorkspaceRepo GitHub URL, sahip/depo ve app:<id> biçimlerini normalize eder", () => {
  assert.equal(normalizeRepoId("nikocan/gitmapsite"), "nikocan/gitmapsite");
  assert.equal(normalizeRepoId("https://github.com/nikocan/eczab2b.git"), "nikocan/eczab2b");
  assert.equal(normalizeRepoId("https://github.com/nikocan/order-os-flow/pulls"), "nikocan/order-os-flow");
  assert.equal(normalizeRepoId("app:proj_abc123"), "app:proj_abc123");
  assert.equal(normalizeRepoId("../bad/path"), "");
  assert.equal(normalizeRepoId("invalid"), "");

  const entry = normalizeWorkspaceRepo({
    full_name: "nikocan/eczab2b",
    default_branch: "main",
    branch: "feat/urun-karti",
    description: "Eczane B2B tedarik ve sepet platformu",
    active: true,
  });
  assert.equal(entry.repo, "nikocan/eczab2b");
  assert.equal(entry.kind, "github");
  assert.equal(entry.branch, "feat/urun-karti");
  assert.equal(entry.defaultBranch, "main");
  assert.equal(entry.isActive, true);
});

test("extractFingerprintFromFiles ve scoreReposHeuristically 3 depo arasında doğru depoyu seçer", () => {
  const eczaFp = extractFingerprintFromFiles({
    repo: "nikocan/eczab2b",
    meta: { description: "Eczane B2B pazaryeri ve kiosk", homepage: "https://eczab2b.com" },
    readmeText: "# EczaB2B\nEczane depoları için ürün kartı, stok, mf, iyzico sepet ve kargo takip akışları.",
    treePaths: ["src/routes/discover.tsx", "src/components/ProductCard.tsx", "src/lib/buybox.ts"],
  });
  const gitmappFp = extractFingerprintFromFiles({
    repo: "nikocan/gitmapsite",
    meta: { description: "Gitmapp Stüdyo ve Oti Orkestra", homepage: "https://gitmapp.com" },
    readmeText: "# Gitmapp\nÇoklu depo, Neon Orkestra, Stüdyo canlı önizleme ve Oti sesli asistan.",
    treePaths: ["spectrum/seven-studio.js", "server/neon-orchestrator.mjs", "index.html"],
  });
  const orderFp = extractFingerprintFromFiles({
    repo: "nikocan/order-os-flow",
    meta: { description: "CRM sipariş ve WhatsApp Meta otomasyonu" },
    readmeText: "# Order OS Flow\nCari hesap, kasa hareketleri ve kargo çıkış kuralları.",
    treePaths: ["supabase/functions/messaging-webhook/index.ts", "src/pages/Orders.tsx"],
  });

  const repos = [
    { repo: "nikocan/gitmapsite", title: "Gitmapp", isActive: true, fingerprint: gitmappFp },
    { repo: "nikocan/eczab2b", title: "EczaB2B", fingerprint: eczaFp },
    { repo: "nikocan/order-os-flow", title: "Order OS Flow", fingerprint: orderFp },
  ];

  const eczaMatch = scoreReposHeuristically({
    text: "Eczane vitrinindeki ürün kartı ve iyzico sepet ayrımını düzelt",
    repos,
    activeRepo: "nikocan/gitmapsite",
  });
  assert.equal(eczaMatch.detectedRepo, "nikocan/eczab2b");
  assert.ok(eczaMatch.confidence >= 0.45);

  const crmMatch = scoreReposHeuristically({
    text: "WhatsApp messaging-webhook cari hesap ve kasa bakiyesini güncelle",
    repos,
    activeRepo: "nikocan/gitmapsite",
  });
  assert.equal(crmMatch.detectedRepo, "nikocan/order-os-flow");

  const parsed = parseRepoRoutingReply(
    '```json\n{"detectedRepo":"nikocan/eczab2b","confidence":0.93,"reason":"Ekran görüntüsünde eczab2b ürün kartı var","visualSummary":"Ürün kartı listesi","evidence":["eczab2b.com başlığı"]}\n```',
    repos
  );
  assert.equal(parsed.detectedRepo, "nikocan/eczab2b");
  assert.equal(parsed.confidence, 0.93);
  assert.equal(parsed.visualSummary, "Ürün kartı listesi");

  const rejectedUnknown = parseRepoRoutingReply('{"detectedRepo":"evil/other-repo","confidence":0.99}', repos);
  assert.equal(rejectedUnknown.detectedRepo, null);
});

test("HTTP + SQLite: sınırsız çoklu depo CRUD, kredi harcamadan Gemini görsel/ses yönlendirme ve Oti /chat entegrasyonu", async (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, email_verified INT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE agent_projects(id TEXT PRIMARY KEY, title TEXT);
  `);
  const userA = { id: "u-multi-1", email: "dev@gitmapp.test", email_verified: 1 };
  const projectA = { id: "proj-1", title: "Stüdyo Projesi" };
  db.prepare("INSERT INTO users VALUES(?,?,?)").run(userA.id, userA.email, 1);
  db.prepare("INSERT INTO agent_projects VALUES(?,?)").run(projectA.id, projectA.title);

  const routes = [];
  const need = (cond, code, message) => {
    if (!cond) throw Object.assign(new Error(message), { statusCode: code, code });
  };
  const route = (method, path, handler) => routes.push({ method, path, handler });

  let creditChargeCount = 0;
  let forceGeminiFail = false;
  let lastChatRt = null;
  let lastDotMessages = null;

  const multiRepo = registerMultiRepo({
    db,
    route,
    need,
    resolveRoute: async (_user, body, _req, op) => ({
      op,
      model: body?.model || "google/gemini-2.5-pro",
      provider: "gitmapp",
      credits: 1,
      orchestrator: { badge: "Görsel Depo Analizi: Gemini · Neon Orkestra" },
    }),
    chatWith: async (rt, msgs) => {
      lastChatRt = rt;
      if (rt.credits > 0) creditChargeCount += rt.credits;
      if (forceGeminiFail) throw new Error("Simulated offline error");
      const lastContent = msgs.at(-1)?.content;
      const isVision = Array.isArray(lastContent);
      return {
        text: JSON.stringify({
          detectedRepo: isVision ? "nikocan/eczab2b" : "nikocan/order-os-flow",
          confidence: isVision ? 0.94 : 0.89,
          reason: isVision ? "Paylaşılan ekran görüntüsünde eczane ürün kartı tespit edildi." : "Sesli komutta CRM sipariş akışı geçti.",
          visualSummary: isVision ? "EczaB2B ürün kartı ve sepet ekranı" : "",
          evidence: [isVision ? "Ürün kartı düzeni" : "CRM akışı"],
          candidates: [],
        }),
        model: "google/gemini-2.5-pro",
      };
    },
    clientIp: () => "127.0.0.1",
  });

  registerDot({
    db,
    route,
    need,
    multiRepo,
    userPrefix: "/api/dot",
    keys: () => ["test-key"],
    model: () => "gpt-realtime-2.1",
    interval: 0,
    isAdmin: () => false,
    encKey: (v) => "enc:" + v,
    decKey: (v) => v.slice(4),
    chatDot: async (_owner, msgList) => {
      lastDotMessages = msgList;
      return JSON.stringify({
        reply: "**nikocan/eczab2b** deposu üzerinde devam ediyorum; ürün kartı ayrımı netleşti.",
        tone: "teknik",
        proposal: null,
        blueprint: null,
        suggestions: [],
        uiActions: [],
      });
    },
    codeAgent: { project: (id) => (id === projectA.id ? projectA : null), sessions: { list: () => [], get: () => null } },
  });

  const server = http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url || "/", "http://127.0.0.1");
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const rawBody = Buffer.concat(chunks).toString("utf8");
    let body = {};
    if (rawBody) {
      try { body = JSON.parse(rawBody); } catch {}
    }
    const authHeader = String(req.headers.authorization || "");
    const user = authHeader === "Bearer tok-a" ? userA : null;
    const match = routes.find((r) => r.method === req.method && r.path === parsedUrl.pathname);
    if (!match) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not found" }));
      return;
    }
    try {
      const out = await match.handler({ req, res, url: parsedUrl, user, body });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(out));
    } catch (err) {
      const code = err.statusCode || err.code || 500;
      res.writeHead(Number.isInteger(code) ? code : 500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const reqJson = async (method, path, payload, auth = true) => {
    const res = await fetch(baseUrl + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { Authorization: "Bearer tok-a" } : {}),
      },
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
    });
    return { status: res.status, data: await res.json() };
  };

  // 1. Auth guard (401)
  const unauthGet = await reqJson("GET", "/api/me/workspace/repos", undefined, false);
  assert.equal(unauthGet.status, 401);

  // 2. Sınırsız (5+) çoklu depo kaydı
  const fiveRepos = [
    { repo: "nikocan/gitmapsite", branch: "main", title: "Gitmapp", isActive: true },
    { repo: "nikocan/eczab2b", branch: "main", title: "EczaB2B", description: "Eczane B2B" },
    { repo: "nikocan/order-os-flow", branch: "main", title: "Order OS Flow", description: "CRM" },
    { repo: "nikocan/repo-four", branch: "dev", title: "Repo Four" },
    { repo: "app:proj-1", kind: "gitmapp", title: "Stüdyo Projesi" },
  ];
  const putRes = await reqJson("PUT", "/api/me/workspace/repos", { repos: fiveRepos, activeRepo: "nikocan/gitmapsite" });
  assert.equal(putRes.status, 200);
  assert.equal(putRes.data.repos.length, 5);
  assert.equal(putRes.data.activeRepo, "nikocan/gitmapsite");

  // 3. Ekran görüntüsü ile Gemini · Neon Orkestra arka plan yönlendirmesi (0 kredi!)
  const visionRes = await reqJson("POST", "/api/ai/workspace/resolve-repo", {
    text: "Bu bölüm iyi değil ürün kartı ekle kısmı ve ayrım yok tasarımı iyileştir",
    images: [SAMPLE_PNG],
    channel: "text",
    autoSwitch: true,
  });
  assert.equal(visionRes.status, 200);
  assert.equal(visionRes.data.detectedRepo, "nikocan/eczab2b");
  assert.equal(visionRes.data.method, "gemini-vision");
  assert.equal(visionRes.data.engine, "Gemini · Neon Orkestra");
  assert.equal(visionRes.data.switched, true);
  assert.equal(visionRes.data.activeRepo, "nikocan/eczab2b");
  assert.equal(creditChargeCount, 0, "Arka plan depo algılama kredi harcamamalı");
  assert.equal(lastChatRt.credits, 0);

  // 4. Sesli komut yönlendirmesi + otomatik aktif depo değişimi
  const voiceRes = await reqJson("POST", "/api/ai/workspace/resolve-repo", {
    text: "Şu siparişi CRM akışında kontrol et",
    channel: "voice",
    autoSwitch: true,
  });
  assert.equal(voiceRes.status, 200);
  assert.equal(voiceRes.data.detectedRepo, "nikocan/order-os-flow");
  assert.equal(voiceRes.data.method, "gemini-voice");
  assert.equal(voiceRes.data.switched, true);

  // 5. Gemini hata verirse heuristic fallback sessizce çalışır
  forceGeminiFail = true;
  const fallbackRes = await reqJson("POST", "/api/ai/workspace/resolve-repo", {
    text: "eczab2b stok ekranını aç",
    images: [SAMPLE_PNG],
    autoSwitch: true,
  });
  assert.equal(fallbackRes.status, 200);
  assert.equal(fallbackRes.data.fallback, true);
  assert.equal(fallbackRes.data.detectedRepo, "nikocan/eczab2b");
  forceGeminiFail = false;

  // 6. Oti /api/dot/chat görsel + multi-repo yönlendirme ve dot_messages.meta kalıcılığı
  const dotRes = await reqJson("POST", "/api/dot/chat", {
    id: "msg_multi_0001",
    text: "Bu ekran görüntüsündeki ürün kartını düzelt",
    images: [SAMPLE_PNG],
    workspaceRepos: fiveRepos,
  });
  assert.equal(dotRes.status, 200);
  assert.equal(dotRes.data.repoRouting?.detectedRepo, "nikocan/eczab2b");
  assert.ok(Array.isArray(lastDotMessages.at(-1).content), "Oti multimodal görsel iletisini modele iletmeli");

  const dotState = await reqJson("GET", "/api/dot/state");
  assert.equal(dotState.status, 200);
  const replyRow = dotState.data.messages.find((m) => m.id === "reply-msg_multi_0001");
  assert.equal(replyRow?.repoRouting?.detectedRepo, "nikocan/eczab2b");

  // 7. Depo silme kontrolü
  const delRes = await reqJson("DELETE", "/api/me/workspace/repos?repo=nikocan/repo-four");
  assert.equal(delRes.status, 200);
  assert.equal(delRes.data.repos.length, 4);
});

test("Frontend VM ve statik sözdizimi/K2b/K7 kontrolleri: multi-repo.js, Spectrum dosyaları ve multi-repo.css", () => {
  const jsFiles = [
    "spectrum/multi-repo.js",
    "spectrum/workspace-context-bar.js",
    "spectrum/seven-pages.js",
    "spectrum/seven-studio.js",
    "spectrum/seven-tools.js",
    "spectrum/antigravity-flow.js",
    "spectrum/dot.js",
  ];
  for (const rel of jsFiles) {
    const src = readFileSync(join(ROOT, rel), "utf8");
    new Function(src);
  }

  const css = readFileSync(join(ROOT, "spectrum/multi-repo.css"), "utf8");
  assert.doesNotMatch(
    css,
    /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/i,
    "K2b: multi-repo.css içinde >= 2px sol/inline-start kenarlık olmamalı"
  );
  assert.doesNotMatch(
    css,
    /border-(?:bottom|top|block-end|block-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px|outline\s*:\s*[1-9]\d*(?:\.\d+)?px\s+solid\s+(?!Highlight|CanvasText)/i,
    "K2c: multi-repo.css içinde durum çizgisi veya renkli odak çerçevesi olmamalı"
  );
  assert.doesNotMatch(
    css,
    /\.gm-flow-repo-/,
    "Tekrarlayan .gm-flow-repo-* stilleri kaldırılmış olmalı"
  );
  const studioSrc = readFileSync(join(ROOT, "spectrum/seven-studio.js"), "utf8");
  assert.doesNotMatch(
    studioSrc,
    /StudioFlowRepoStrip|StudioFlowStrip/,
    "seven-studio.js içinde tekrarlayan StudioFlowRepoStrip render edilmemeli"
  );

  // VM ile window.GitmappMultiRepo testi
  const storage = new Map();
  const dispatched = [];
  const sandbox = {
    window: {
      dispatchEvent: (ev) => dispatched.push(ev),
    },
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
    },
    CustomEvent: function (name, opts) { return { type: name, detail: opts?.detail }; },
    navigator: { onLine: true },
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(readFileSync(join(ROOT, "spectrum/multi-repo.js"), "utf8"), sandbox);
  const mr = sandbox.window.GitmappMultiRepo;
  assert.ok(mr && mr.store);

  const sum0 = mr.formatTopBarSummary([]);
  assert.equal(sum0.joined, "Depo seç");

  const sum4 = mr.formatTopBarSummary([
    { repo: "nikocan/gitmapsite", branch: "main", isActive: true },
    { repo: "nikocan/eczab2b", branch: "main" },
    { repo: "nikocan/order-os-flow", branch: "main" },
    { repo: "nikocan/ek-depo", branch: "main" },
  ]);
  assert.equal(sum4.joined, "nikocan/gitmapsite+nikocan/eczab2b");
  assert.equal(sum4.overflowCount, 2);

  // extractPastedImages: hem clipboardData.files hem items tarar, tekilleştirir
  const f1 = { name: "ekran.png", size: 1234, type: "image/png" };
  const f2 = { name: "pasted.webp", size: 555, type: "image/webp" };
  const pasted = mr.extractPastedImages({
    files: [f1],
    items: [
      { kind: "file", type: "image/png", getAsFile: () => f1 },
      { kind: "file", type: "image/webp", getAsFile: () => f2 },
      { kind: "string", type: "text/plain", getAsFile: () => null },
    ],
  });
  assert.equal(pasted.length, 2);
});

const chrome = findChrome();
test("v9.27.0 Chrome E2E: çoklu depo üst çubuğu, Portal açılır pencere, görsel yapıştırma ile otomatik algılama ve taşmasız responsive yerleşim", { skip: !chrome, timeout: 120000 }, async (t) => {
  let savedRepos = [
    { repo: "nikocan/gitmapsite", branch: "main", title: "Gitmapp", isActive: true },
    { repo: "nikocan/eczab2b", branch: "main", title: "EczaB2B", description: "Eczane B2B" },
    { repo: "nikocan/order-os-flow", branch: "main", title: "Order OS Flow", description: "CRM" },
    { repo: "nikocan/depo-4", branch: "main", title: "Depo 4" },
  ];
  let resolveCalls = 0;

  const web = http.createServer(async (req, res) => {
    const rawUrl = req.url || "/";
    const clean = rawUrl.split("?")[0];
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const bodyText = Buffer.concat(chunks).toString("utf8");
    let body = {};
    try { if (bodyText) body = JSON.parse(bodyText); } catch {}

    const json = (obj, code = 200) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(obj));
    };

    if (clean === "/config.js") {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end(`window.GMS_CONFIG = { api: "http://127.0.0.1:${web.address().port}" };`);
      return;
    }
    if (clean === "/api/health") return json({ ok: true, ai: true, providers: { gitmapp: true } });
    if (clean === "/api/auth/me") return json({ user: { id: "u-e2e", email: "can@gitmapp.test", name: "Can", credits: 25, github: "nikocan", email_verified: 1 } });
    if (clean === "/api/models") return json({ models: [{ id: "antigravity/neon-orchestrator", label: "Neon Orkestra" }], defaultProvider: "gitmapp" });
    if (clean === "/api/me/github/repos") {
      return json({
        repos: savedRepos.filter((r) => r.repo.includes("/")).map((r) => ({ full_name: r.repo, default_branch: r.branch || "main", description: r.description || "", private: false })),
      });
    }
    if (clean === "/api/me/workspace/repos") {
      if (req.method === "PUT" && Array.isArray(body.repos)) savedRepos = body.repos;
      const active = savedRepos.find((r) => r.isActive)?.repo || savedRepos[0]?.repo || "";
      return json({ ok: true, repos: savedRepos, activeRepo: active });
    }
    if (clean === "/api/me/workspace/repos/active") {
      const target = String(body.repo || "");
      savedRepos = savedRepos.map((r) => ({ ...r, isActive: r.repo === target }));
      return json({ ok: true, activeRepo: target, branch: "main", repos: savedRepos });
    }
    if (clean === "/api/ai/workspace/resolve-repo") {
      resolveCalls += 1;
      savedRepos = savedRepos.map((r) => ({ ...r, isActive: r.repo === "nikocan/eczab2b" }));
      return json({
        ok: true,
        detectedRepo: "nikocan/eczab2b",
        branch: "main",
        confidence: 0.94,
        method: "gemini-vision",
        engine: "Gemini · Neon Orkestra",
        badge: "Görsel Depo Analizi: Gemini · Neon Orkestra",
        reason: "Yapıştırılan ekran görüntüsünde eczab2b ürün kartı saptandı.",
        visualSummary: "Ürün kartı düzeni",
        evidence: ["Ürün kartı ve eczane vitrini"],
        candidates: [],
        ambiguous: false,
        switched: true,
        activeRepo: "nikocan/eczab2b",
        selectedRepos: savedRepos.map((r) => r.repo),
      });
    }
    if (clean.startsWith("/api/")) return json({ apps: [], items: [], models: [], user: { id: "u-e2e" } });

    const rel = clean === "/" ? "index.html" : clean.replace(/^\/+/, "");
    const fp = resolve(ROOT, rel);
    if (!fp.startsWith(ROOT) || !existsSync(fp)) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[extname(fp)] || "application/octet-stream" });
    res.end(readFileSync(fp));
  });
  await new Promise((r) => web.listen(0, "127.0.0.1", r));

  const profile = mkdtempSync(join(tmpdir(), "gm-v927-chrome-"));
  const proc = spawn(chrome, [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--remote-debugging-port=0",
    "--user-data-dir=" + profile,
    "about:blank",
  ], { stdio: "ignore" });

  let ws;
  t.after(async () => {
    try { ws?.close(); } catch {}
    try { proc.kill("SIGTERM"); } catch {}
    web.closeAllConnections?.();
    web.close();
    await Promise.race([once(proc, "exit"), wait(800)]);
    if (proc.exitCode === null) { try { proc.kill("SIGKILL"); } catch {} }
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch {}
  });

  let devPort;
  for (let i = 0; i < 200 && !devPort && proc.exitCode === null; i++) {
    await wait(100);
    try { devPort = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]); } catch {}
  }
  assert.ok(devPort, "Chromium başlatılmalı");
  const tabs = await (await fetch("http://127.0.0.1:" + devPort + "/json/list")).json();
  ws = new WebSocket(tabs.find((tb) => tb.type === "page").webSocketDebuggerUrl);
  await once(ws, "open");
  const pending = new Map();
  const errors = [];
  let seq = 0;
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === "Runtime.exceptionThrown") {
      errors.push(m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text || "Runtime exception");
    }
    if (pending.has(m.id)) {
      const cb = pending.get(m.id);
      pending.delete(m.id);
      cb(m);
    }
  };
  const cdp = (method, params = {}) => new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, (msg) => (msg.error ? rej(new Error(msg.error.message)) : res(msg.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evalJs = async (expression) => {
    const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r?.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r?.result?.value;
  };
  const until = async (expr, ms = 8000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await evalJs(`Boolean(${expr})`)) return true;
      await wait(120);
    }
    throw new Error(`Koşul zamanında sağlanmadı: ${expr} | errors=${JSON.stringify(errors)}`);
  };

  await cdp("Page.enable");
  await cdp("Runtime.enable");
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  const origin = `http://127.0.0.1:${web.address().port}`;
  await cdp("Page.navigate", { url: origin + "/#ana" });
  await until(`document.readyState === "complete"`);
  await evalJs(`(() => {
    localStorage.setItem("gms_tok", JSON.stringify("tok-e2e"));
    localStorage.setItem("token", "tok-e2e");
    localStorage.setItem("gmToken", "tok-e2e");
    localStorage.setItem("gmMultiRepos:u-e2e", JSON.stringify({
      activeRepo: "nikocan/gitmapsite",
      autoDetect: true,
      repos: ${JSON.stringify(savedRepos)}
    }));
  })()`);
  await cdp("Page.navigate", { url: origin + "/#ana" });
  await until(`document.querySelector(".gm-repo-crumb") && document.querySelector(".home-reference-composer textarea")`);
  await until(`(document.querySelector(".gm-repo-crumb-joined")?.textContent || "").includes("+")`);

  // 1. Üst çubukta joined depolar + +2 rozeti ve Portal açılır pencere doğrulaması
  const topState = await evalJs(`(() => {
    const crumb = document.querySelector(".gm-repo-crumb");
    const joined = document.querySelector(".gm-repo-crumb-joined")?.textContent?.trim() || "";
    const more = document.querySelector(".gm-repo-crumb-more")?.textContent?.trim() || "";
    return { exists: !!crumb, joined, more };
  })()`);
  assert.equal(topState.exists, true, "Üst çubukta çoklu depo seçici görünmeli");
  assert.equal(topState.joined, "nikocan/gitmapsite+nikocan/eczab2b");
  assert.equal(topState.more, "+2");

  await evalJs(`document.querySelector(".gm-repo-crumb")?.click()`);
  await until(`document.querySelector(".gm-mrepo-popover")`);
  const popCheck = await evalJs(`(() => {
    const pop = document.querySelector(".gm-mrepo-popover");
    const inBody = pop?.parentElement === document.body;
    const rect = pop?.getBoundingClientRect();
    const count = document.querySelectorAll(".gm-mrepo-item").length;
    const hasActiveCard = !!document.querySelector(".gm-mrepo-active-card");
    const hasHeroArt = !!document.querySelector(".gm-mrepo-hero-art");
    const hasBranchPill = !!document.querySelector(".gm-mrepo-active-card .gm-mrepo-branch");
    const chipCount = document.querySelectorAll(".gm-mrepo-selected-strip .gm-mrepo-chip").length;
    return { open: !!pop, inBody, width: rect?.width || 0, height: rect?.height || 0, top: rect?.top || 0, left: rect?.left || 0, count, hasActiveCard, hasHeroArt, hasBranchPill, chipCount };
  })()`);
  assert.equal(popCheck.open, true);
  assert.equal(popCheck.inBody, true, "Popover overflow:hidden dışına Portal ile render edilmeli");
  assert.ok(popCheck.height > 150 && popCheck.width > 240);
  assert.ok(popCheck.count >= 4);
  assert.equal(popCheck.hasActiveCard, true, "Aktif çalışma kartı görünmeli");
  assert.equal(popCheck.hasHeroArt, true, "SVG bağlantı grafiği görünmeli");
  assert.equal(popCheck.hasBranchPill, true, "Aktif dal rozeti görünmeli");
  assert.ok(popCheck.chipCount >= 3, "Diğer seçili depolar için hızlı geçiş şeridi görünmeli");
  await evalJs(`document.querySelector(".gm-mrepo-close")?.click()`);
  await until(`!document.querySelector(".gm-mrepo-popover")`);
  const dupOnStudio = await evalJs(`(async () => {
    location.hash = "#studio";
    await new Promise(r => setTimeout(r, 250));
    const n = document.querySelectorAll(".gm-flow-repo-strip").length;
    location.hash = "#ana";
    await new Promise(r => setTimeout(r, 200));
    return n;
  })()`);
  assert.equal(dupOnStudio, 0, "Stüdyo içinde tekrarlayan .gm-flow-repo-strip olmamalı");
  await until(`document.querySelector(".home-reference-composer textarea")`);

  // 2. Sentetik PNG yapıştırma (paste) ile Gemini · Neon Orkestra otomatik depo tespiti
  await evalJs(`(() => {
    const b = Uint8Array.from(atob("${SAMPLE_PNG.split(",")[1]}"), c => c.charCodeAt(0));
    const file = new File([b], "urun-karti.png", { type: "image/png" });
    const dt = new DataTransfer();
    dt.items.add(file);
    const ev = new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: dt });
    const target = document.querySelector(".home-reference-composer textarea") || document.querySelector(".home-reference-composer");
    target.dispatchEvent(ev);
  })()`);
  await until(`(document.querySelector(".gm-route-pill")?.textContent || "").includes("nikocan/eczab2b")`);

  const afterPaste = await evalJs(`(() => ({
    joined: document.querySelector(".gm-repo-crumb-joined")?.textContent?.trim() || "",
    routeText: document.querySelector(".gm-route-pill")?.textContent?.trim() || ""
  }))()`);
  assert.ok(resolveCalls >= 1, "Görsel yapıştırınca /api/ai/workspace/resolve-repo çağrılmalı");
  assert.ok(afterPaste.joined.startsWith("nikocan/eczab2b+"), "Otomatik algılamadan sonra aktif depo ilk sıraya geçmeli: " + afterPaste.joined);
  assert.match(afterPaste.routeText, /nikocan\/eczab2b/);

  // 3. Responsive taşma ve iPad .ios hizalama kontrolleri (koyu + açık tema)
  for (const [label, vp, addIos] of [
    ["1440x900", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false }, false],
    ["1024x768-ios", { width: 1024, height: 768, deviceScaleFactor: 2, mobile: true }, true],
    ["390x844", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, false],
    ["360x780", { width: 360, height: 780, deviceScaleFactor: 2, mobile: true }, false],
  ]) {
    await cdp("Emulation.setDeviceMetricsOverride", vp);
    await evalJs(`document.documentElement.classList.toggle("ios", ${addIos})`);
    await wait(250);
    const geom = await evalJs(`(() => {
      const overflow = document.documentElement.scrollWidth - window.innerWidth;
      const topBtn = document.querySelector(".gm-top-menu-btn")?.getBoundingClientRect();
      const navBtn = document.querySelector("#workspace-navigation .thread-head button")?.getBoundingClientRect();
      return {
        overflow,
        topDiff: topBtn && navBtn && topBtn.width > 0 && navBtn.width > 0 ? Math.abs(topBtn.top - navBtn.top) : 0,
      };
    })()`);
    assert.ok(geom.overflow <= 2, `${label} yatay taşma olmamalı (overflow=${geom.overflow})`);
    if (addIos) {
      assert.ok(geom.topDiff <= 4, `1024x768 .ios üst hizalama farkı <= 4px olmalı (${geom.topDiff})`);
    }
  }

  // Açık tema kontrolü
  await evalJs(`document.documentElement.dataset.spectrum = "light"`);
  await wait(200);
  const lightOverflow = await evalJs(`document.documentElement.scrollWidth - window.innerWidth`);
  assert.ok(lightOverflow <= 2);
  assert.deepEqual(errors, [], "Chrome konsol/runtime hatası olmamalı: " + errors.join("; "));
});
