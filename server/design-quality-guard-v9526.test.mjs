import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import {
  auditArtifactWithSupervisors,
  healArtifactMarkup,
  resolveAntigravityModel,
} from "./antigravity-agent.mjs";
import { selectOrchestrationPlan } from "./neon-orchestrator.mjs";
import { GEN_SYSTEM } from "./prompts.mjs";
import {
  buildRuntimeRepairPrompt,
  findChromeBinary,
  verifyArtifactRuntime,
} from "./runtime-verifier.mjs";
import {
  buildDotSovereignPrompt,
  buildDotSystemContext,
  sanitizeStudioState,
} from "./dot-brain.mjs";

const HAS_CHROME = Boolean(findChromeBinary());

test("resolveAntigravityModel skips lite/nano/exp/preview when stable models exist", () => {
  const catalog = [
    "gemini-2.5-pro",
    "gemini-2.5-pro-preview-06-05",
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash-exp",
  ];
  const neon = resolveAntigravityModel("antigravity/gemini-4-neon", catalog);
  assert.equal(neon.resolvedModel, "gemini-2.5-pro");

  const hydrogen = resolveAntigravityModel("antigravity/gemini-4-hydrogen", catalog);
  assert.equal(hydrogen.resolvedModel, "gemini-2.5-flash");

  const onlyLiteFallback = ["gemini-2.5-flash-lite"];
  assert.equal(resolveAntigravityModel("antigravity/gemini-4-hydrogen", onlyLiteFallback).resolvedModel, "gemini-2.5-flash-lite");

  const newerCatalog = [
    "gemini-2.5-flash",
    "gemini-3-flash",
    "gemini-3.1-flash-lite-preview",
  ];
  assert.equal(resolveAntigravityModel("antigravity/gemini-4-hydrogen", newerCatalog).resolvedModel, "gemini-3-flash");
});

test("selectOrchestrationPlan routes design and designHeavy edits to Neon plannerModel", () => {
  const catalog = ["google/gemini-2.5-pro", "google/gemini-2.5-flash"];

  const designOp = selectOrchestrationPlan({
    availableIds: catalog,
    operation: "design",
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(designOp.strategy, "design-planner");
  assert.equal(designOp.activeRole, "planner");
  assert.equal(designOp.activeModel, "google/gemini-2.5-pro");
  assert.equal(designOp.creditTier, "dengeli");

  const designBuildEdit = selectOrchestrationPlan({
    availableIds: catalog,
    operation: "build",
    hasExistingHtml: true,
    isPatch: true,
    designHeavy: true,
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(designBuildEdit.strategy, "design-planner");
  assert.equal(designBuildEdit.activeRole, "planner");
  assert.equal(designBuildEdit.activeModel, "google/gemini-2.5-pro");
  assert.match(designBuildEdit.badge, /Neon/);

  const plainPatch = selectOrchestrationPlan({
    availableIds: catalog,
    operation: "build",
    hasExistingHtml: true,
    isPatch: true,
    designHeavy: false,
    resolveProfile: resolveAntigravityModel,
  });
  assert.equal(plainPatch.strategy, "execute-only");
  assert.equal(plainPatch.activeModel, "google/gemini-2.5-flash");
});

test("GEN_SYSTEM prohibits external Tailwind CDN and requires explicit SVG sizing and single nav", () => {
  assert.match(GEN_SYSTEM, /cdn\.tailwindcss\.com.*KULLANMA/i);
  assert.match(GEN_SYSTEM, /width ve height öznitelikleri/i);
  assert.match(GEN_SYSTEM, /tek bir <nav>/i);
});

test("healArtifactMarkup bounds unsized control SVGs and supervisors warn on unguarded CDN/SVGs", () => {
  const raw = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Test</title><script src="https://cdn.tailwindcss.com"></script></head><body><button type="button" aria-label="Menü"><svg viewBox="0 0 24 24"><path d="M3 6h18"/></svg></button></body></html>`;

  const unhealedAudit = auditArtifactWithSupervisors(raw, { kind: "app" });
  const uxChecks = unhealedAudit.supervisors.find((s) => s.id === "ux_security").checks;
  assert.ok(uxChecks.some((c) => c.id === "offline-css" && c.status === "warn"));
  assert.ok(uxChecks.some((c) => c.id === "svg-sizing" && c.status === "warn"));

  const { html: healedHtml, healed } = healArtifactMarkup(raw, { kind: "app" });
  assert.match(healedHtml, /button svg:not\(\[width\]\):not\(\[height\]\)/);
  assert.ok(healed.some((m) => /SVG/i.test(m)));
});

test("atomic patch rejection returns 502 and preserves credits when any patch block misses", { timeout: 30000 }, async (t) => {
  const cur = "<!doctype html><html><head><meta name=\"viewport\" content=\"width=device-width\"><title>Atom</title><style>body{color:#111}</style></head><body><h1>Eski Başlık</h1>" + "<p>satir</p>\n".repeat(320) + "<p>Son</p></body></html>";
  const mockAi = http.createServer(async (req, res) => {
    for await (const _ of req) {}
    const json = (o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (req.url.endsWith("/models")) return json({ data: [{ id: "gpt-5.4" }] });
    const halfPatch = "<!-- ÖZET: Kısmi yama -->\n<<<ARA\n<h1>Eski Başlık</h1>\n===\n<h1>Yeni Başlık</h1>\n>>>YAZ\n<<<ARA\n<div id=\"olmayan-blok\">x</div>\n===\n<div>y</div>\n>>>YAZ";
    json({ choices: [{ message: { content: halfPatch }, finish_reason: "stop" }], usage: { total_tokens: 40 } });
  });
  await new Promise((r) => mockAi.listen(0, "127.0.0.1", r));
  t.after(() => mockAi.close());

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-atomic-patch-"));
  const port = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on("error", reject);
  });
  const child = spawn(process.execPath, [new URL("./server.mjs", import.meta.url).pathname], {
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: path.join(dir, "atomic.sqlite"),
      HOST: "127.0.0.1",
      SITE_URL: "http://127.0.0.1",
      SECRET: "atomic-secret-key-0123456789abcdef0123456",
      SIGNUP_CREDITS: "25",
      NODE_ENV: "test",
      AI_BASE: `http://127.0.0.1:${mockAi.address().port}/v1`,
      AI_KEY: "sk-proj-testfixture123456789",
      AI_MODEL: "gpt-5.4",
      AI_MODELS: "gpt-5.4",
      AI_PROFILE_AUTO: "0",
      GEMINI_API_KEY: "",
      OPENAI_API_KEY: "",
      OPENROUTER_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => {
    child.kill("SIGTERM");
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  });

  await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("Sunucu başlamadı: " + out)), 10000);
    child.stdout.on("data", (d) => {
      out += d.toString();
      if (out.includes(`:${port}`) || /dinliyor|hazır|listening/i.test(out)) { clearTimeout(timer); resolve(); }
    });
    child.stderr.on("data", (d) => { out += d.toString(); });
    child.on("exit", (code) => { clearTimeout(timer); reject(new Error("Sunucu çıktı " + code + ": " + out)); });
  });

  const regRes = await fetch(`http://127.0.0.1:${port}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "atomic@example.test", password: "Password123!", name: "Atom" }),
  });
  const reg = await regRes.json();
  const tok = reg.token;
  const creditsBefore = reg.user.credits;

  const genRes = await fetch(`http://127.0.0.1:${port}/api/ai/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + tok },
    body: JSON.stringify({ prompt: "Başlığı güncelle", html: cur, model: "gpt-5.4", modelLocked: true }),
  });
  const genData = await genRes.json();
  assert.equal(genRes.status, 502);
  assert.match(String(genData.error || ""), /yarım yama uygulanmadı/i);

  const meRes = await fetch(`http://127.0.0.1:${port}/api/auth/me`, {
    headers: { Authorization: "Bearer " + tok },
  });
  const me = await meRes.json();
  assert.equal(me.user.credits, creditsBefore, "Yarım yama reddinde kredi düşmemeli");
});

test("Headless Chrome mobile 390px audit catches broken Nocturne Bar patterns", { skip: !HAS_CHROME }, async () => {
  const brokenNocturne = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nocturne Bar</title>
    <style>
      body{margin:0;background:#101c30;color:#e5eefb;font-family:system-ui,sans-serif;width:520px}
      .fab{position:absolute;top:70px;left:12px;width:44px;height:44px;border-radius:999px;background:#fff4d6;color:#111}
      .low{color:#182438;background:#101c30;padding:8px}
      nav a{display:inline-flex;align-items:center;gap:6px;color:#e5eefb;margin-right:8px}
    </style></head><body>
    <h1>Nocturne Bar</h1>
    <nav><a href="#akis"><svg viewBox="0 0 24 24" style="width:84px;height:84px"><rect width="20" height="20"/></svg>Akış</a><a href="#kutuphane">Kütüphane</a><a href="#duzenleyici">Düzenleyici</a></nav>
    <button type="button" class="fab">+</button>
    <button type="button" class="low">Yeni</button>
    <nav style="margin-top:80px"><a href="#akis">Akış</a><a href="#kutuphane">Kütüphane</a><a href="#duzenleyici">Düzenleyici</a></nav>
  </body></html>`;

  const report = await verifyArtifactRuntime(brokenNocturne, { kind: "app" });
  assert.equal(report.ran, true);
  assert.equal(report.passed, false);
  assert.ok(report.layout.overflowPx > 8, "Mobil yatay taşma yakalanmalı");
  assert.ok(report.layout.oversizedSvgs > 0, "Dev SVG yakalanmalı");
  assert.ok(report.layout.duplicateNav, "Çift <nav> yakalanmalı");
  assert.ok(report.layout.overlappingControls > 0, "Üst üste binen düğme yakalanmalı");
  assert.ok(report.layout.lowContrastControls > 0, "Aşırı düşük kontrast yakalanmalı");

  const repair = buildRuntimeRepairPrompt(report, { kind: "app" });
  assert.match(repair, /yatay taşma/i);
  assert.match(repair, /dev SVG/i);
  assert.match(repair, /iki ayrı <nav>/i);
  assert.match(repair, /üst üste biniyor/i);
  assert.match(repair, /düşük kontrast/i);
});

test("sanitizeStudioState and buildDotSovereignPrompt pass previewQa and enforce visual honesty", () => {
  const sanitized = sanitizeStudioState({
    busy: false,
    previewQa: {
      settled: true,
      w: 390,
      h: 844,
      errors: ["TypeError: boom"],
      issues: [{ k: "svg", t: "2 simge düğmesinde dev SVG (48 px üstü)" }],
    },
  });
  assert.equal(sanitized.previewQa.settled, true);
  assert.equal(sanitized.previewQa.width, 390);
  assert.equal(sanitized.previewQa.errorCount, 1);
  assert.equal(sanitized.previewQa.issueCount, 1);
  assert.equal(sanitized.previewQa.issues.length, 2);

  const ctx = buildDotSystemContext({
    db: null,
    user: { id: "u1" },
    studio: { title: "Nocturne Bar", live: { busy: false, previewQa: sanitized.previewQa } },
  });
  assert.equal(ctx.studio.previewQa.issueCount, 1);
  const prompt = buildDotSovereignPrompt({ channel: "text", timing: "şimdi", context: ctx, studio: true });
  assert.match(prompt, /GÖRSEL DOĞRULAMA DÜRÜSTLÜĞÜ/);
  assert.match(prompt, /previewQa/);
});
