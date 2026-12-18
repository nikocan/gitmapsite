import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const SERVER = fileURLToPath(new URL("server.mjs", import.meta.url));

const FORBIDDEN_RE = /chatgpt|openai|\bgpt[-_/ .0-9]|\bgpt\b|dall-?e|\bwhisper\b|\bsora\b|\bcodex\b/i;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".json": "application/json; charset=utf-8",
};

const MODIFIED_SPECTRUM_JS = [
  "spectrum/ai-workspace.js",
  "spectrum/gemini-live-client.js",
  "spectrum/dot-audio.js",
  "spectrum/dot.js",
  "spectrum/seven-workspace.js",
  "spectrum/seven-tools.js",
  "spectrum/seven-studio.js",
  "spectrum/seven-catalog.js",
  "spectrum/seven-pages.js",
  "spectrum/studio-seven.js",
  "spectrum/info-help.js",
  "spectrum/store-pro.js",
  "spectrum/connect-pane.js",
  "spectrum/antigravity-flow.js",
  "spectrum/dot-factory.js",
  "spectrum/top-menu-drawer.js",
  "spectrum/magic-prompt.js",
  "spectrum/personal-assistant.js",
  "spectrum/assistant-creator.js",
  "spectrum/server-workspace.js",
];

function walkFiles(relDir) {
  const full = join(ROOT, relDir);
  if (!existsSync(full)) return [];
  const results = [];
  for (const entry of readdirSync(full, { withFileTypes: true })) {
    const rel = relDir + "/" + entry.name;
    if (entry.isDirectory()) {
      results.push(...walkFiles(rel));
    } else if (/\.(html|js|mjs|css|json|md|txt|svg|yml|yaml|conf|sh)$/i.test(entry.name)) {
      results.push(rel);
    }
  }
  return results;
}

function findChrome() {
  return process.env.GIT8_CHROMIUM || [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/opt/google/chrome/chrome",
  ].find((p) => existsSync(p));
}

test("v9.27.0 statik sözleşme: ChatGPT/OpenAI/GPT kalıntısı yok, sürüm 9.27.0 ve JS sözdizimi sağlam", () => {
  const idx = readFileSync(join(ROOT, "index.html"), "utf8");
  assert.match(idx, /const VERSION="9\.(?:2[7-9]|[3-9]\d)\.\d+";/);
  assert.match(idx, /\{v:"9\.27\.0",date:"2026-12-18",items:\[\s*"[^"]{20,}"/);

  for (const rel of MODIFIED_SPECTRUM_JS) {
    const full = join(ROOT, rel);
    if (!existsSync(full)) continue;
    const src = readFileSync(full, "utf8");
    new Function(src);
    assert.ok(src.length > 0, rel);
  }

  const singleFiles = ["index.html", "README.md", "brand/design-system/tokens.json", "sw.js"];
  const dirs = ["spectrum", "kurumsal", "yasal", "kilavuz", "indir", "catalog", "deploy", "skills"];
  const scanList = [...singleFiles.filter((f) => existsSync(join(ROOT, f))), ...dirs.flatMap(walkFiles)];

  const unexpected = [];
  for (const rel of scanList) {
    const lines = readFileSync(join(ROOT, rel), "utf8").split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!FORBIDDEN_RE.test(line)) continue;
      if (rel === "spectrum/ai-workspace.js") continue;
      if (/codex-stage-dot-(?:night|day)\b/.test(line)) continue;
      unexpected.push(`${rel}:${i + 1}: ${line.trim().slice(0, 140)}`);
    }
  }
  assert.deepEqual(unexpected, [], "Beklenmeyen ChatGPT/OpenAI/GPT eşleşmeleri bulundu:\n" + unexpected.join("\n"));
});

test("v9.27.0 sunucu kapısı: OpenAI/ChatGPT uçları ve modelleri 410 döner, model listesi yalnız yöneticiye açılır", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-v927-api-"));
  const upstream = http.createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    if ((req.url || "").endsWith("/models")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        data: [
          { id: "gemini-2.5-flash" },
          { id: "gemini-2.5-pro" },
          { id: "gpt-5.4" },
          { id: "openai/gpt-4o" },
        ],
      }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      model: "gemini-2.5-pro",
      choices: [{ message: { role: "assistant", content: "OK" } }],
      usage: { prompt_tokens: 4, completion_tokens: 2, total_tokens: 6 },
    }));
  });
  await new Promise((r) => upstream.listen(0, "127.0.0.1", r));

  const env = {
    ...process.env,
    PORT: "0",
    DB_PATH: join(dir, "db"),
    SECRET: randomBytes(32).toString("hex"),
    ADMIN_EMAIL: "adm@gitmapp.test",
    GEMINI_API_KEY: "AIzaSyTestFixture123456789",
    TEST_GEMINI_BASE: "http://127.0.0.1:" + upstream.address().port,
    OPENROUTER_API_KEY: "",
    OPENAI_API_KEY: "",
    AI_KEY: "",
    AI_BASE: "",
    AI_MODELS: "",
    GITHUB_CLIENT_ID: "",
    GOOGLE_CLIENT_ID: "",
    HELPER_MODEL: "off",
  };
  const adminPassword = execFileSync(process.execPath, [SERVER, "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [SERVER], { env, stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  child.stderr.on("data", (d) => { stderr += d; });

  t.after(async () => {
    if (child.exitCode === null) {
      const exited = once(child, "exit");
      child.kill();
      await exited;
    }
    upstream.closeAllConnections?.();
    await new Promise((r) => upstream.close(r));
    rmSync(dir, { recursive: true, force: true });
  });

  const ready = await new Promise((resolveReady, rejectReady) => {
    let out = "";
    const timer = setTimeout(() => rejectReady(new Error("Sunucu başlamadı: " + stderr)), 15000);
    child.stdout.on("data", (buf) => {
      out += buf.toString();
      const m = out.match(/API :(\d+)/);
      if (m) { clearTimeout(timer); resolveReady(m[1]); }
    });
    child.once("exit", () => { clearTimeout(timer); rejectReady(new Error("Sunucu kapandı: " + stderr)); });
  });

  const base = "http://127.0.0.1:" + ready;
  const req = async (method, path, body, token) => {
    const res = await fetch(base + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch {}
    return { status: res.status, json, text };
  };

  const memberLogin = await req("POST", "/api/auth/register", { email: "uye@gitmapp.test", password: "uzun-uye-sifresi-123" });
  assert.equal(memberLogin.status, 200);
  const memberTok = memberLogin.json.token;

  const adminLogin = await req("POST", "/api/auth/login", { email: "adm@gitmapp.test", password: adminPassword });
  assert.equal(adminLogin.status, 200);
  const adminTok = adminLogin.json.token;

  // 410 kapanan OpenAI / ChatGPT uç noktaları ve modelleri
  assert.equal((await req("GET", "/api/chatgpt/status")).status, 410);
  assert.equal((await req("GET", "/api/chatgpt/callback")).status, 410);
  assert.equal((await req("GET", "/api/media/openai-image/models")).status, 401);
  assert.equal((await req("GET", "/api/media/openai-image/models", undefined, memberTok)).status, 410);
  assert.equal((await req("POST", "/api/media/openai-image", { prompt: "Deneme" }, memberTok)).status, 410);
  assert.equal((await req("PUT", "/api/keys/openai", { key: "sk-proj-test12345678901234567890" }, memberTok)).status, 410);
  assert.equal((await req("PUT", "/api/admin/ai", { name: "OPENAI_API_KEY", value: "sk-proj-test12345678901234567890" }, adminTok)).status, 410);
  assert.equal((await req("POST", "/api/ai/tts", { text: "Merhaba", provider: "openai" })).status, 410);
  assert.equal((await req("POST", "/api/ai/copilot", { provider: "openai", messages: [{ role: "user", content: "Selam" }] }, memberTok)).status, 410);
  assert.equal((await req("POST", "/api/ai/models/test", { provider: "gitmapp", model: "gpt-5.4" }, adminTok)).status, 410);

  // Model listesi normal kullanıcı ve misafire gizli, yöneticiye filtrelenmiş Gemini olarak açık
  const guestModels = await req("GET", "/api/ai/models");
  assert.equal(guestModels.status, 200);
  assert.equal(guestModels.json.admin, false);
  assert.deepEqual(guestModels.json.platform, []);
  assert.deepEqual(guestModels.json.antigravityModels, []);

  const memberModels = await req("GET", "/api/ai/models", undefined, memberTok);
  assert.equal(memberModels.status, 200);
  assert.equal(memberModels.json.admin, false);
  assert.deepEqual(memberModels.json.platform, []);
  assert.deepEqual(memberModels.json.antigravityModels, []);

  const adminModels = await req("GET", "/api/ai/models", undefined, adminTok);
  assert.equal(adminModels.status, 200);
  assert.equal(adminModels.json.admin, true);
  assert.deepEqual(adminModels.json.platform.map((m) => m.id), ["gemini-2.5-flash", "gemini-2.5-pro"]);

  const imgModels = await req("GET", "/api/media/gemini-image/models", undefined, memberTok);
  assert.equal(imgModels.status, 200);
});

const chrome = findChrome();
test("v9.27.0 Chrome E2E: #ana, #studio, #hesabim ve #modeller temiz; model ve sağlayıcı seçimi yalnız #yapay-zeka içinde", { skip: !chrome && !process.env.GITHUB_ACTIONS, timeout: 120000 }, async (t) => {
  assert.ok(chrome, "GitHub Actions veya kurulu Chrome bulunamadı");
  let authMeSeen = 0;
  const web = http.createServer((req, res) => {
    const clean = (req.url || "/").split("?")[0];
    const authHdr = String(req.headers.authorization || "");
    const isAdminReq = authHdr === "Bearer admin-tok";
    if (clean === "/config.js") {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end("window.GMS_CONFIG = { api: window.location.origin };\n");
      return;
    }
    if (clean === "/api/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, ai: true, tts: true, geminiLive: true, providers: ["gemini", "openrouter"], build: "9.27.0" }));
      return;
    }
    if (clean === "/api/auth/me") {
      authMeSeen++;
      res.writeHead(200, { "Content-Type": "application/json" });
      if (isAdminReq) {
        res.end(JSON.stringify({ user: { id: "adm-1", email: "adm@gitmapp.test", name: "Yönetici", verified: true, admin: true, credits: 999999, prefs: {} } }));
      } else if (authHdr === "Bearer user-tok") {
        res.end(JSON.stringify({ user: { id: "usr-1", email: "uye@gitmapp.test", name: "Üye", verified: true, admin: false, credits: 100, prefs: {} } }));
      } else {
        res.end(JSON.stringify({ user: null }));
      }
      return;
    }
    if (clean === "/api/ai/models") {
      res.writeHead(200, { "Content-Type": "application/json" });
      if (isAdminReq) {
        res.end(JSON.stringify({
          ready: true, managed: true, admin: true, displayBrand: "Gopilot", engineName: "Neon Orkestra",
          defaultProfile: "antigravity/neon-orchestrator", activeProviders: ["gemini", "openrouter"],
          platform: [{ id: "gemini-2.5-pro", providerLabel: "Google Gemini" }],
          antigravityModels: [{ id: "antigravity/neon-orchestrator", label: "Neon Orkestra" }],
          byok: [], byokProviders: ["gemini", "openrouter"], tiers: {}, default: "gemini-2.5-pro", auto: {},
        }));
      } else {
        res.end(JSON.stringify({
          ready: true, managed: true, admin: false, displayBrand: "Antigravity", engineName: "Neon Orkestra",
          defaultProfile: "antigravity/neon-orchestrator", activeProviders: [],
          platform: [], antigravityModels: [], byok: [], byokProviders: [], tiers: {}, default: null, auto: {},
        }));
      }
      return;
    }
    if (clean === "/api/admin/ai") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        note: "Antigravity · Neon Orkestra yalnızca Google Gemini ve OpenRouter kullanır.",
        activeProviders: ["Google Gemini", "OpenRouter"],
        models: [{ id: "gemini-2.5-pro" }, { id: "google/gemini-2.5-flash" }],
        fields: [
          { name: "GEMINI_API_KEY", set: true, last4: "6789", source: "sunucu" },
          { name: "OPENROUTER_API_KEY", set: false, last4: "", source: "" },
          { name: "AI_MODEL", value: "antigravity/neon-orchestrator" },
        ],
      }));
      return;
    }
    if (clean === "/api/media/gemini-image/models") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ available: true, models: [{ id: "auto", label: "Antigravity Otomatik" }] }));
      return;
    }
    if (clean.startsWith("/api/")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        ok: true,
        apps: [], items: [], rows: [], projects: [], messages: [], notifications: [],
        payments: [], log: [], packs: [], running: [], done: [], count: 0,
        stats: { pending: 0 }, settings: {}, work: null,
      }));
      return;
    }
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
  const pageErrors = [];
  let seq = 0;
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === "Runtime.exceptionThrown") {
      const ed = m.params?.exceptionDetails || {};
      const f = ed.stackTrace?.callFrames?.[0];
      const loc = f ? ` @ ${f.url}:${f.lineNumber + 1}:${f.columnNumber + 1}` : "";
      pageErrors.push((ed.exception?.description || ed.text || "Runtime exception") + loc);
    }
    if (pending.has(m.id)) {
      const cb = pending.get(m.id);
      pending.delete(m.id);
      cb(m);
    }
  };
  const cdp = (method, params = {}) => new Promise((ok, bad) => {
    pending.set(++seq, (m) => m.error ? bad(Error(m.error.message)) : ok(m.result));
    ws.send(JSON.stringify({ method, params, id: seq }));
  });
  const js = async (expr) => {
    const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (expr, msg = expr) => {
    for (let i = 0; i < 160; i++) {
      if (await js("Boolean(" + expr + ")")) return;
      await wait(100);
    }
    throw Error("Koşul sağlanmadı: " + msg + " | errors=" + JSON.stringify(pageErrors));
  };

  await cdp("Runtime.enable");
  await cdp("Page.enable");
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 860, mobile: false, deviceScaleFactor: 1 });
  const siteUrl = `http://127.0.0.1:${web.address().port}`;

  // Normal kullanıcı token'ını yerel depolamaya yaz ve #ana yükle
  const seenBefore = authMeSeen;
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: 'if (!localStorage.getItem("gms_tok")) localStorage.setItem("gms_tok", JSON.stringify("user-tok"));' });
  await cdp("Page.navigate", { url: `${siteUrl}/#ana` });
  await until("document.getElementById('home-reference-title')");
  for (let i = 0; i < 60 && authMeSeen <= seenBefore; i++) await wait(50);
  assert.ok(authMeSeen > seenBefore, "Üye /api/auth/me çağrısı tamamlanmalı");
  await wait(150);

  const checkCleanView = async (label) => {
    const snap = await js(`({
      hash: location.hash,
      text: document.body.innerText || "",
      modelPickers: document.querySelectorAll('.model-choice-button').length
    })`);
    assert.equal(snap.modelPickers, 0, `${label}: kullanıcı görünümünde .model-choice-button olmamalı`);
    assert.doesNotMatch(snap.text, FORBIDDEN_RE, `${label}: görünür metinde ChatGPT/OpenAI/GPT kalmamalı`);
    return snap;
  };

  await checkCleanView("Üye #ana");

  // #studio
  await js("document.querySelector('.gm-top-tabs button[data-mode=\"studio\"]').click()");
  await until("document.querySelector('.studio-room-start textarea.gta')");
  await checkCleanView("Üye #studio");

  // #hesabim
  await js("location.hash = '#hesabim'");
  await until("location.hash === '#hesabim'");
  await wait(250);
  await checkCleanView("Üye #hesabim");

  // #modeller normal kullanıcıda yönlendirilir ve model kataloğu göstermez
  await cdp("Page.navigate", { url: `${siteUrl}/#modeller` });
  await until("document.getElementById('home-reference-title')");
  await checkCleanView("Üye #modeller yönlendirmesi");

  // Yönetici kullanıcısı ile #yapay-zeka kontrolü
  const seenBeforeAdmin = authMeSeen;
  await js('localStorage.setItem("gms_tok", JSON.stringify("admin-tok")); history.replaceState(null, "", "/#ana");');
  await cdp("Page.reload", { ignoreCache: true });
  for (let i = 0; i < 80 && authMeSeen <= seenBeforeAdmin; i++) await wait(50);
  assert.ok(authMeSeen > seenBeforeAdmin, "Yönetici /api/auth/me çağrısı tamamlanmalı");
  await until("document.getElementById('home-reference-title')");
  await wait(200);
  await js("location.hash = '#yapay-zeka'");
  await until("document.querySelector('section.ai-card h1')?.textContent?.includes('Yapay zekâ sağlayıcıları')");
  const adminSnap = await js("document.querySelector('section.ai-card')?.innerText || ''");
  assert.match(adminSnap, /Google Gemini/);
  assert.match(adminSnap, /OpenRouter/);
  assert.match(adminSnap, /Antigravity/);
  assert.doesNotMatch(adminSnap, FORBIDDEN_RE, "Yönetim panelinde ChatGPT/OpenAI bulunmamalı");

  assert.deepEqual(pageErrors, [], "Tarayıcıda çalışma zamanı hatası olmamalı");
});
