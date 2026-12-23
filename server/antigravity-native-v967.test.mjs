import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ANTIGRAVITY_PROFILES, resolveAntigravityModel } from "./antigravity-agent.mjs";
import {
  NEON_ORCHESTRATOR_ID,
  formatOrchestratorBlueprintForExecutor,
  selectOrchestrationPlan,
} from "./neon-orchestrator.mjs";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const serverPath = fileURLToPath(new URL("server.mjs", import.meta.url));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

function findChrome() {
  return process.env.GIT8_CHROMIUM || [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/opt/google/chrome/chrome",
  ].find((p) => existsSync(p));
}

async function mockGemini(t, models, opts = {}) {
  const seen = [];
  const srv = http.createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : null;
    seen.push({ method: req.method, url: req.url, body });

    if (req.url.endsWith("/models")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: models.map((id) => ({ id })) }));
      return;
    }

    const reply = opts.onChat ? opts.onChat(body, seen) : {
      content: JSON.stringify({
        title: "Görev Takip",
        summary: "Antigravity ile üretildi.",
        html: "<!doctype html><html lang=\"tr\"><head><meta charset=\"utf-8\"><title>Görev Takip</title></head><body><h1>Görev Takip</h1><p>Hazır.</p></body></html>",
      }),
      finish_reason: "stop",
    };

    const content = typeof reply === "string" ? reply : (reply.content ?? "");
    const finishReason = typeof reply === "object" && reply.finish_reason ? reply.finish_reason : "stop";
    const model = body?.model || models[0];

    if (body?.stream) {
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      if (content) {
        res.write(`data: ${JSON.stringify({ id: "ag-s1", model, choices: [{ delta: { content }, finish_reason: null }] })}\n\n`);
      }
      res.write(`data: ${JSON.stringify({ id: "ag-s1", model, choices: [{ delta: {}, finish_reason: finishReason }] })}\n\n`);
      res.end("data: [DONE]\n\n");
      return;
    }

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      id: "ag-c1",
      model,
      choices: [{ message: { role: "assistant", content }, finish_reason: finishReason }],
      usage: { prompt_tokens: 20, completion_tokens: content ? 32 : 0 },
    }));
  });
  srv.listen(0, "127.0.0.1");
  await once(srv, "listening");
  t.after(() => srv.close());
  return { base: "http://127.0.0.1:" + srv.address().port + "/v1", seen };
}

async function startServer(t, extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-ag967-"));
  const dbPath = join(dir, "db");
  const env = {
    ...process.env,
    PORT: "0",
    DB_PATH: dbPath,
    ADMIN_EMAIL: "admin@example.test",
    SECRET: randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "",
    GOOGLE_CLIENT_ID: "",
    APP_HOST: "app.test",
    SIGNUP_CREDITS: "50",
    AI_KEY: "",
    AI_BASE: "",
    OPENAI_API_KEY: "",
    GEMINI_API_KEY: "",
    OPENROUTER_API_KEY: "",
    TTS_API_KEY: "",
    ...extra,
  };
  const child = spawn(process.execPath, [serverPath], { env, stdio: ["ignore", "pipe", "pipe"] });
  let errLog = "";
  child.stderr.on("data", (d) => { errLog += d; });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const end = once(child, "exit");
      child.kill();
      await end;
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const ready = await Promise.race([
    once(child.stdout, "data").then(([b]) => b.toString()),
    once(child, "exit").then(() => { throw new Error("API başlamadı: " + errLog); }),
  ]);
  const port = ready.match(/API :(\d+)/)[1];
  const base = "http://127.0.0.1:" + port;
  const call = async (method, path, body, token) => {
    const r = await fetch(base + "/api/" + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: body == null ? undefined : JSON.stringify(body),
    });
    const text = await r.text();
    let json = {};
    try { json = JSON.parse(text); } catch {}
    return { status: r.status, text, ...json };
  };
  return { base, port, call };
}

test("v9.67.0 birim: resolveAntigravityModel -lite/-nano modellerini eler ve kararlı sürümü tercih eder", () => {
  const catalog = [
    "gemini-2.5-flash-lite",
    "gemini-2.5-nano",
    "gemini-2.5-pro-preview",
    "gemini-2.5-pro",
    "gemini-2.5-flash-preview",
    "gemini-2.5-flash",
  ];
  const neon = resolveAntigravityModel("antigravity/gemini-4-neon", catalog);
  const carbon = resolveAntigravityModel("antigravity/gemini-4-carbon", catalog);
  const pro = resolveAntigravityModel("antigravity/gemini-4-pro", catalog);
  const hydrogen = resolveAntigravityModel("antigravity/gemini-4-hydrogen", catalog);
  const flash = resolveAntigravityModel("antigravity/gemini-4-flash", catalog);

  assert.equal(neon.resolvedModel, "gemini-2.5-pro");
  assert.equal(carbon.resolvedModel, "gemini-2.5-pro");
  assert.equal(pro.resolvedModel, "gemini-2.5-pro");
  assert.equal(hydrogen.resolvedModel, "gemini-2.5-flash");
  assert.equal(flash.resolvedModel, "gemini-2.5-flash");
  for (const r of [neon, carbon, pro, hydrogen, flash]) {
    assert.doesNotMatch(r.resolvedModel, /lite|nano|preview/i);
  }
});

test("v9.67.0 birim: selectOrchestrationPlan flagship-build yönlendirmesi, <think> temizliği ve personalChat sağlayıcısı", () => {
  const catalog = ["gemini-2.5-pro", "gemini-2.5-flash"];
  for (const ctx of [
    { operation: "build", hasExistingHtml: false, isPatch: false, complexity: "moderate" },
    { operation: "build", hasExistingHtml: true, isPatch: false, hasApprovedPlan: true, complexity: "moderate" },
    { operation: "build", hasExistingHtml: false, fromTodo: true, complexity: "simple" },
    { operation: "build", hasExistingHtml: true, isPatch: true, complexity: "complex" },
  ]) {
    const plan = selectOrchestrationPlan({
      availableIds: catalog,
      resolveProfile: resolveAntigravityModel,
      ...ctx,
    });
    assert.equal(plan.strategy, "flagship-build");
    assert.equal(plan.activeRole, "planner");
    assert.equal(plan.activeModel, "gemini-2.5-pro");
    assert.equal(plan.runPlanPhase, false);
    assert.match(plan.badge, /Antigravity/);
  }

  const microEdit = selectOrchestrationPlan({
    availableIds: catalog,
    operation: "build",
    hasExistingHtml: true,
    isPatch: true,
    complexity: "simple",
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(microEdit.strategy, "execute-only");
  assert.equal(microEdit.activeRole, "executor");
  assert.equal(microEdit.activeModel, "gemini-2.5-flash");

  const copilotOp = selectOrchestrationPlan({
    availableIds: catalog,
    operation: "copilot",
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(copilotOp.strategy, "execute-only");
  assert.equal(copilotOp.activeModel, "gemini-2.5-flash");

  const bp = formatOrchestratorBlueprintForExecutor(
    "<think>gizli akil yurutme</think>\nMimari özet: çok sayfalı CRM",
    { plannerModel: "gemini-2.5-pro", executorModel: "gemini-2.5-flash" }
  );
  assert.match(bp, /ANTIGRAVITY MİMARİ PLANI/);
  assert.match(bp, /çok sayfalı CRM/);
  assert.doesNotMatch(bp, /gizli akil yurutme/);

  const serverSrc = readFileSync(serverPath, "utf8");
  const pcMatch = serverSrc.match(/personalChat:\s*async[\s\S]{0,220}?\}/);
  assert.ok(pcMatch, "dotFactoryApi.personalChat tanımı bulunmalı");
  assert.match(pcMatch[0], /provider:\s*"gitmapp"/);
  assert.doesNotMatch(pcMatch[0], /provider:\s*"openrouter"/);
});

test("v9.67.0 entegrasyon: normal kullanıcı Antigravity modellerini görür, Neon/Carbon ile üretir ve boş yanıt kurtarılır", async (t) => {
  let emptyRetried = false;
  let copilotMode = false;
  const gemini = await mockGemini(
    t,
    ["gemini-2.5-flash-lite", "gemini-2.5-pro-preview", "gemini-2.5-pro", "gemini-2.5-flash"],
    {
      onChat(body) {
        if (copilotMode) {
          const hasReasoning = Boolean(body?.reasoning_effort || body?.reasoning);
          if (hasReasoning) {
            return { content: "", finish_reason: "length" };
          }
          emptyRetried = true;
          return { content: "Antigravity yeniden denemeyle yanıtladı.", finish_reason: "stop" };
        }
        return {
          content: JSON.stringify({
            title: "Görev Takip",
            summary: "Antigravity ile üretildi.",
            html: "<!doctype html><html lang=\"tr\"><head><meta charset=\"utf-8\"><title>Görev Takip</title></head><body><h1>Görev Takip</h1><main><p>Uygulama hazır.</p></main></body></html>",
          }),
          finish_reason: "stop",
        };
      },
    }
  );

  const { call } = await startServer(t, {
    GEMINI_API_KEY: "AIzaSyTestFixture96700001",
    TEST_GEMINI_BASE: gemini.base,
  });

  const reg = await call("POST", "auth/register", {
    email: "ag967@example.test",
    password: "guvenli-sifre-967",
    name: "Antigravity Üye",
  });
  assert.equal(reg.status, 200);

  const catalog = await call("GET", "ai/models", null, reg.token);
  assert.equal(catalog.status, 200);
  assert.equal(catalog.displayBrand, "Antigravity");
  assert.equal(catalog.engineName, "Antigravity");
  assert.equal(catalog.showModelsToUsers, true);
  assert.deepEqual(catalog.platform, [], "normal kullanıcıya ham platform listesi dönmemeli");
  const ids = catalog.antigravityModels.map((m) => m.id);
  for (const required of [
    NEON_ORCHESTRATOR_ID,
    "antigravity/gemini-4-neon",
    "antigravity/gemini-4-carbon",
    "antigravity/gemini-4-hydrogen",
    "antigravity/claude-code-sonnet",
  ]) {
    assert.ok(ids.includes(required), `Katalogda eksik model: ${required}`);
  }
  assert.equal(catalog.antigravityModels[0].name, "Antigravity");

  const neonGen = await call("POST", "ai/generate", {
    prompt: "Basit bir görev uygulaması yap",
    provider: "gitmapp",
    model: "antigravity/gemini-4-neon",
    autoModel: false,
  }, reg.token);
  assert.equal(neonGen.status, 200, neonGen.error || neonGen.text);

  const carbonGen = await call("POST", "ai/generate", {
    prompt: "Modern bir not uygulaması yap",
    provider: "gitmapp",
    model: "antigravity/gemini-4-carbon",
    autoModel: false,
  }, reg.token);
  assert.equal(carbonGen.status, 200, carbonGen.error || carbonGen.text);

  const chatCalls = gemini.seen.filter((x) => x.body);
  assert.ok(chatCalls.length >= 2, "Her iki üretim Gemini hattına gitmeli");
  assert.equal(chatCalls[0].body.model, "gemini-2.5-pro", "Neon -lite/-preview yerine kararlı pro seçmeli");
  assert.equal(chatCalls[1].body.model, "gemini-2.5-pro", "Carbon -lite/-preview yerine kararlı pro seçmeli");

  copilotMode = true;
  const copilotRes = await call("POST", "ai/copilot", {
    messages: [{ role: "user", content: "Kısa bir öneri ver." }],
    mode: "sohbet",
    provider: "gitmapp",
    model: "antigravity/gemini-4-neon",
    autoModel: false,
    settings: { reasoningEffort: "high" },
  }, reg.token);
  assert.equal(copilotRes.status, 200, copilotRes.error || copilotRes.text);
  assert.equal(emptyRetried, true, "boş yanıt sonrası akıl yürütmesiz tek yeniden deneme yapılmalı");
  assert.match(copilotRes.reply || "", /Antigravity yeniden denemeyle yanıtladı/);
});

const chrome = findChrome();
test("v9.67.0 Chrome E2E: Antigravity model seçici, çift planlama olmadan üretim, canlı durum çubuğu, sohbet modu ve mobil görünüm", { skip: !chrome, timeout: 120000 }, async (t) => {
  let planCalls = 0;
  let copilotCalls = 0;
  const generateBodies = [];
  const sampleHtml = "<!doctype html><html lang=\"tr\"><head><meta charset=\"utf-8\"><title>Antigravity Demo</title></head><body style=\"font-family:sans-serif;padding:24px\"><h1>Antigravity Demo Hazır</h1><p>Canlı önizleme çalışıyor.</p></body></html>";

  const web = http.createServer(async (req, res) => {
    const clean = (req.url || "/").split("?")[0];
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
    if (clean === "/api/auth/me") return json({ user: { id: "u-ag", email: "user@gitmapp.test", name: "Deniz", credits: 40, admin: false, email_verified: 1 } });
    if (clean === "/api/ai/models") {
      return json({
        platform: [],
        byok: [],
        default: NEON_ORCHESTRATOR_ID,
        providerPolicy: "multi-provider",
        displayBrand: "Antigravity",
        engineName: "Antigravity",
        showModelsToUsers: true,
        showModels: false,
        antigravityModels: ANTIGRAVITY_PROFILES.map((p) => ({
          id: p.id,
          name: p.name,
          shortName: p.shortName,
          engine: p.engine,
          badge: p.badge,
          specialty: p.specialty,
          speedHint: p.speedHint,
          credits: p.creditTier === "guclu" ? 6 : p.creditTier === "dengeli" ? 3 : 1,
        })),
      });
    }
    if (clean === "/api/ai/plan") {
      planCalls += 1;
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.end(`data: ${JSON.stringify({ t: "done", plan: { summary: "Plan", items: [] } })}\n\n`);
      return;
    }
    if (clean === "/api/ai/generate") {
      generateBodies.push(body);
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.write(`data: ${JSON.stringify({ t: "phase", phase: "processing" })}\n\n`);
      res.write(`data: ${JSON.stringify({ t: "delta", d: "<!doctype html><html><body>" })}\n\n`);
      await wait(900);
      res.write(`data: ${JSON.stringify({ t: "done", html: sampleHtml, title: "Antigravity Demo", summary: "Uygulama üretildi.", credits: 37 })}\n\n`);
      res.end();
      return;
    }
    if (clean === "/api/ai/copilot") {
      copilotCalls += 1;
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.write(`data: ${JSON.stringify({ t: "delta", d: "Mevcut önizleme korundu; önerim hazır." })}\n\n`);
      res.end(`data: ${JSON.stringify({ t: "done", reply: "Mevcut önizleme korundu; önerim hazır.", spent: 0 })}\n\n`);
      return;
    }
    if (clean.startsWith("/api/")) return json({ apps: [], items: [], models: [], user: { id: "u-ag" } });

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

  const profile = mkdtempSync(join(tmpdir(), "gm-ag967-chrome-"));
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
  const until = async (expr, ms = 10000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await evalJs(`Boolean(${expr})`)) return true;
      await wait(100);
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
    localStorage.setItem("gms_tok", JSON.stringify("tok-ag"));
    localStorage.setItem("token", "tok-ag");
    localStorage.setItem("gmToken", "tok-ag");
  })()`);
  await cdp("Page.reload");
  await until(`document.querySelector(".home-reference-model")`);
  await wait(400);

  // 1. Desktop Home: Antigravity default, no Gopilot, no overflow
  const homeInfo = await evalJs(`(() => ({
    modelLabel: document.querySelector(".home-reference-model")?.textContent?.trim() || "",
    hasGopilot: /\\bgopilot\\b/i.test(document.body.innerText || ""),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
  }))()`);
  assert.match(homeInfo.modelLabel, /Antigravity/);
  assert.equal(homeInfo.hasGopilot, false, "Ana sayfada Gopilot görünmemeli");
  assert.ok(homeInfo.overflow <= 2, `Ana sayfa masaüstü yatay taşma olmamalı (${homeInfo.overflow})`);

  // 2. Open ModelPicker -> select Gemini 4 Neon + Derin + Otomatik
  await evalJs(`document.querySelector(".home-reference-model").click()`);
  await until(`document.querySelector("#ag-model-picker-title")`);
  const pickerDiag = await evalJs(`(() => {
    const el = document.querySelector(".ag-model-popover");
    const t = document.querySelector("#ag-model-picker-title");
    return { titleExists: !!t, exists: !!el, popoverAttr: el?.getAttribute("popover"), popoverOpen: !!el?.matches?.(":popover-open"), role: el?.getAttribute("role"), labelledBy: el?.getAttribute("aria-labelledby"), anc: t?.parentElement?.parentElement?.parentElement?.parentElement?.className || "" };
  })()`);
  assert.equal(pickerDiag.exists, true, "ModelPicker popover DOM'da olmalı: " + JSON.stringify({ pickerDiag, errors }));
  assert.equal(pickerDiag.role, "dialog");
  assert.equal(pickerDiag.labelledBy, "ag-model-picker-title");
  assert.equal(pickerDiag.popoverOpen, true, "ModelPicker popover :popover-open olmalı: " + JSON.stringify({ pickerDiag, errors }));
  await evalJs(`(() => {
    const cards = [...document.querySelectorAll(".ag-model-popover .ag-model-card")];
    const neon = cards.find(c => /Gemini 4 Neon/i.test(c.querySelector("strong")?.textContent?.trim() || ""));
    if (!neon) throw new Error("Gemini 4 Neon kartı bulunamadı: " + JSON.stringify(cards.map(c => c.querySelector("strong")?.textContent?.trim())));
    const pills = [...document.querySelectorAll(".ag-model-popover .ag-seg-pill")];
    pills.find(p => (p.textContent || "").trim() === "Derin")?.click();
    pills.find(p => (p.textContent || "").trim() === "Otomatik")?.click();
    neon.click();
  })()`);
  await until(`!document.querySelector("#ag-model-picker-title")`);
  await until(`(document.querySelector(".home-reference-model")?.textContent || "").includes("Gemini 4 Neon")`);

  // 3. Modeller page renders Antigravity cards for non-admin
  await evalJs(`location.hash = "#modeller"`);
  await until(`document.querySelectorAll(".ag-models-page-grid .ag-model-card").length >= 5`);

  // 4. Studio: submit build prompt -> NO /api/ai/plan, /api/ai/generate uses Gemini 4 Neon, live dock visible while busy
  await evalJs(`location.hash = "#studio"`);
  await until(`document.querySelector("textarea.gta")`);
  await evalJs(`(() => {
    const ta = document.querySelector("textarea.gta");
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setter.call(ta, "Modern görev takip uygulaması üret");
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    ta.closest("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  })()`);
  await until(`document.querySelector(".gm-studio-live-dock")`);
  const dockText = await evalJs(`document.querySelector(".gm-studio-live-dock")?.textContent || ""`);
  assert.match(dockText, /Gemini 4 Neon/, "Canlı durum çubuğu aktif modeli göstermeli: " + dockText);
  await until(`document.querySelector('iframe[title="Önizleme"]')`, 8000);
  await wait(300);

  assert.equal(planCalls, 0, "Varsayılan Otomatik kipte /api/ai/plan çağrılmamalı");
  assert.equal(generateBodies.length, 1, "/api/ai/generate bir kez çağrılmalı");
  assert.equal(generateBodies[0].model, "antigravity/gemini-4-neon");
  assert.equal(generateBodies[0].autoModel, false);

  // 5. Switch to Sohbet mode via Studio ModelPicker -> query /api/ai/copilot, preview preserved
  await evalJs(`document.querySelector(".cmp .model-choice-button, .model-choice-button")?.click()`);
  await until(`document.querySelector("#ag-model-picker-title")`);
  await evalJs(`(() => {
    const pills = [...document.querySelectorAll(".ag-model-popover .ag-seg-pill")];
    const chat = pills.find(p => (p.textContent || "").trim() === "Sohbet");
    if (!chat) throw new Error("Sohbet kipi düğmesi bulunamadı");
    chat.click();
    document.querySelector('.ag-model-popover button[aria-label="Antigravity menüsünü kapat"]')?.click();
  })()`);
  await until(`!document.querySelector("#ag-model-picker-title")`);
  await evalJs(`(() => {
    const ta = document.querySelector("textarea.gta");
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setter.call(ta, "Şimdi ne iyileştirme önerirsin?");
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    ta.closest("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  })()`);
  await until(`document.body.innerText.includes("Mevcut önizleme korundu; önerim hazır.")`, 8000);
  assert.ok(copilotCalls >= 1, "Sohbet kipi /api/ai/copilot çağırmalı");
  const hasPreviewAfterChat = await evalJs(`Boolean(document.querySelector('iframe[title="Önizleme"]'))`);
  assert.equal(hasPreviewAfterChat, true, "Sohbet yanıtından sonra önizleme korunmalı");

  // 6. Mobile 390x844: mode sheet shows Stüdyo & Oti Yan Sohbet, zero overflow
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await evalJs(`location.hash = "#ana"`);
  await wait(350);
  const mobileOverflow = await evalJs(`document.documentElement.scrollWidth - window.innerWidth`);
  assert.ok(mobileOverflow <= 2, `Mobil 390x844 yatay taşma olmamalı (${mobileOverflow})`);
  await until(`document.querySelector(".gm-mobile-brand-pill")`);
  await evalJs(`document.querySelector(".gm-mobile-brand-pill").click()`);
  await until(`document.querySelector(".gm-mob-mode-sheet")`);
  const sheetText = await evalJs(`document.querySelector(".gm-mob-mode-sheet")?.textContent || ""`);
  assert.match(sheetText, /Stüdyo/);
  assert.match(sheetText, /Oti Yan Sohbet/);
  assert.doesNotMatch(sheetText, /Geliştir \(Stüdyo\)|Gopilot/i);

  assert.deepEqual(errors, [], "Chrome runtime hatası olmamalı: " + errors.join("; "));
});
