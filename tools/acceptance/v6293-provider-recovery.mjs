// Actual Chromium UI, pinned local assets and intercepted provider fixtures only.
// GIT8_CHROMIUM=/tmp/chromium GIT8_CDN_DIR=/tmp/gm-ui node tools/acceptance/v6293-provider-recovery.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8793";
const vendor = process.env.GIT8_CDN_DIR;
if (!vendor) throw new Error("Pinned local React, ReactDOM and htm assets are required.");
const baseFixture = fs.readFileSync(path.join(root, "tools/acceptance/v6279-fixture.js"), "utf8");
const output = process.env.GIT8_RECOVERY_SCREEN_DIR;
if (output) fs.mkdirSync(output, { recursive: true });
const MESSAGE = "Google Gemini şu anda yoğun veya geçici olarak kullanılamıyor. “gemma-test” ile biraz sonra tekrar dene.";

function providerFixture(scenario, message) {
  const oldFetch = window.fetch;
  const project = JSON.parse(localStorage.getItem("gms_studio:qa-workspace"));
  const prefs = { ...JSON.parse(localStorage.getItem("gms_studioPrefs") || "{}"), mode: scenario.legacy ? "hizli" : "ajan", autoMode: false, provider: "gemini", model: "gemma-test" };
  if (!scenario.legacy) project.billingRoute = { provider: "gemini", model: "gemma-test", selection: "user" };
  else delete project.billingRoute;
  project.composerMode = "build";
  Object.assign(GM_WORKSPACE_QA.project, project);
  localStorage.setItem("gms_studio:qa-workspace", JSON.stringify(project));
  localStorage.setItem("gms_studioPrefs", JSON.stringify(prefs));
  const requests = [], requestsAll = [], qa = window.GM_RECOVERY_QA = { requests, requestsAll, external: [] };
  const json = value => Promise.resolve(Response.json(value));
  const stream = events => Promise.resolve(new Response(events.map(value => "data: " + JSON.stringify(value) + "\n\n").join(""), { headers: { "Content-Type": "text/event-stream" } }));
  window.fetch = (input, options = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url, location.href);
    if (url.origin !== location.origin) { qa.external.push(url.origin); return Promise.reject(new Error("External fixture fetch blocked")); }
    let body = {}; try { body = JSON.parse(options.body || "{}"); } catch {}
    requestsAll.push({ path: url.pathname, method: options.method || "GET" });
    if (url.pathname === "/api/ai/models") return json({ platform: [], byok: [{ provider: "gemini", label: "Google Gemini API hesabım", connected: true }, { provider: "openai", label: "OpenAI API hesabım", connected: true }] });
    if (url.pathname === "/api/keys/openai/models") return json({ default: "gpt-6.2-sol", models: [{ id: "gpt-6.2-sol", tier: "dengeli", family: "gpt" }] });
    if (url.pathname === "/api/keys/gemini/models") return json({ default: "gemma-test", models: [{ id: "gemma-test", tier: "dengeli", family: "gemini" }] });
    if (url.pathname === "/api/ai/todos") return json({ todos: [{ title: "Satın al", detail: "Satın al düğmesini mevcut mağazaya ekle." }], per: 0, model: body.model, spent: 0 });
    if (url.pathname === "/api/ai/generate") {
      requests.push(body);
      const runId = body.jobId || "fixture-" + requests.length;
      const activity = (id, seq, kind, status, text, tool) => ({ t: "activity", event: { id: runId + ":" + id, runId, seq, kind, status, text, tool, at: Date.now() } });
      const header = [{ t: "job", id: runId }, activity("model-connection", 1, "tool", "running", "Seçilen modele bağlanıyorum.", "model")];
      if (body.provider === "openai") {
        return stream([...header, activity("model-connection", 2, "tool", "completed", "Model bağlantısı kuruldu.", "model"), { t: "phase", phase: "connected" }, { t: "done", html: project.html.replaceAll("Yeni sezon, yeni başlangıç.", "Yeni sonuç hazır."), summary: "İstenen adım hazır.", model: "gpt-6.2-sol", provider: "OpenAI", spent: 0, execution: { requested: body.model, routed: { provider: "openai", model: body.model }, actual: { provider: "OpenAI", model: "gpt-6.2-sol" }, attempts: [] } }]);
      }
      const raw = 'Yapay zekâ hatası (503): [{ "error": { "code": 503, "message": "This model is currently experiencing high demand.", "status": "UNAVAILABLE" } }]';
      return stream([...header, ...(scenario.partial ? [{ t: "delta", d: "<!doctype html><html><body>Yarım yanıt" }] : []), activity("model-connection", 2, "tool", "failed", "Tamamlanamadı: Seçilen modele bağlanıyorum.", "model"), activity("outcome", 3, "commentary", "failed", raw), { t: "error", error: message, status: 503, upstreamStatus: 503, retryable: !scenario.partial, provider: "gemini", model: "gemma-test" }]);
    }
    return oldFetch(input, options);
  };
  const Socket = window.WebSocket;
  window.WebSocket = class extends Socket {
    constructor(url, protocols) {
      if (!["127.0.0.1", "localhost"].includes(new URL(url, location.href).hostname)) throw new Error("External fixture socket blocked");
      super(url, protocols);
    }
  };
}

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
const results = [];
try {
  for (const scenario of [{ name: "legacy-openai", legacy: true }, { name: "gemini-retry-openai" }, { name: "cancel-retry-phone", cancel: true, phone: true }, { name: "partial-no-retry", partial: true }]) {
    const context = await browser.newContext({ viewport: scenario.phone ? { width: 390, height: 844 } : { width: 1194, height: 702 }, hasTouch: true, serviceWorkers: "block" });
    const blocked = [], errors = [], checks = [];
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)), contentType: "application/javascript" });
      if (url.origin !== origin) { blocked.push(url.origin); return route.abort(); }
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: baseFixture + "\n(" + providerFixture.toString() + ")(" + JSON.stringify(scenario) + "," + JSON.stringify(MESSAGE) + ");" });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 503, json: { error: "Unexpected local network request" } });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on("pageerror", error => { errors.push(error.message); console.error(scenario.name + ": " + error.message); });
    try {
      await page.goto(origin + "/#studio");
      await page.locator("select.workspace-mode-picker:visible").first().selectOption("code");
      await page.waitForFunction(() => window.__gmStudio?.acik && window.GM_WORKSPACE_QA?.project);
      await page.evaluate(() => GM_WORKSPACE_QA.open());
      const expected = scenario.legacy ? "openai" : "gemini";
      await page.waitForFunction(provider => window.__gmStudio?.baslik === "Forma mağaza" && window.__gmStudio?.provider === provider && window.__gmStudio?.model, expected);
      const initialHtml = await page.evaluate(() => JSON.parse(localStorage.getItem("gms_studio:qa-workspace")).html);
      checks.push(scenario.legacy ? "legacy-preferences-use-openai" : "saved-gemini-route-preserved");
      const input = page.locator("textarea.gta:visible");
      await input.fill("Mağazadaki satın al düğmesini çalışır hale getir.");
      await input.press("Enter");
      if (scenario.legacy) {
        await page.waitForFunction(() => GM_RECOVERY_QA.requests.length === 1 && !window.__gmStudio.calisiyor);
        assert.deepEqual(await page.evaluate(() => GM_RECOVERY_QA.requests.map(request => [request.provider, request.model])), [["openai", "gpt-6.2-sol"]]);
        checks.push("actual-openai-generation-payload");
      } else {
        await page.getByRole("button", { name: "Geliştirmeyi başlat", exact: true }).waitFor();
        await input.fill("Bu yeni istek taslakta kalsın");
        await page.getByRole("button", { name: "Geliştirmeyi başlat", exact: true }).click();
        if (!scenario.partial) {
          const cancel = page.getByRole("button", { name: "Yeniden denemeyi iptal et", exact: true });
          await cancel.waitFor();
          assert.match(await page.locator(".todo").innerText(), /Yeniden deneme bekleniyor · 1\/1 · aynı hesapla/);
          assert.equal(await page.evaluate(() => GM_RECOVERY_QA.requests.length), 1);
          checks.push("visible-single-retry-wait");
          if (scenario.cancel) { await cancel.click(); checks.push("retry-wait-cancel-action"); }
          else if (output) await page.screenshot({ path: path.join(output, scenario.name + "-waiting.png") });
        }
        await page.getByRole("button", { name: "Başarısız adımdan devam et", exact: true }).waitFor();
        await page.waitForFunction(() => !window.__gmStudio.calisiyor);
        if (scenario.cancel || scenario.partial) await page.waitForTimeout(2700);
        const attempts = scenario.cancel || scenario.partial ? 1 : 2;
        assert.deepEqual(await page.evaluate(() => GM_RECOVERY_QA.requests.map(request => [request.provider, request.model])), Array.from({ length: attempts }, () => ["gemini", "gemma-test"]));
        checks.push(scenario.partial ? "no-retry-after-partial-output" : scenario.cancel ? "cancel-prevents-second-post" : "one-retry-same-account-model");
        assert.equal(await page.locator(".studio-error:visible").count(), 1);
        assert.equal(await page.locator(".studio-error:visible").innerText(), MESSAGE);
        const text = await page.locator("body").innerText();
        assert.doesNotMatch(text, /high demand|UNAVAILABLE|Tamamlanamadı: Seçilen modele bağlanıyorum/);
        checks.push("single-short-error-no-raw-json");
        assert.equal(await page.locator('.conversation-activity-step[data-state="running"]:visible').count(), 0);
        assert.equal(await page.locator(".gsend.stop:visible").count(), 0);
        assert.equal(await page.locator(".todo-r.err").count(), 1);
        checks.push("terminal-controls-and-failed-step");
        assert.equal(await input.inputValue(), "Bu yeni istek taslakta kalsın");
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("gms_studio:qa-workspace")).html), initialHtml);
        checks.push("draft-and-existing-project-preserved");
        if (output) await page.screenshot({ path: path.join(output, scenario.name + "-failed.png") });
        if (!scenario.cancel && !scenario.partial) {
          await page.getByRole("button", { name: "Model değiştir", exact: true }).click();
          const dialog = page.getByRole("dialog", { name: "Dil modeli seç", exact: true });
          await dialog.locator(".mp-m").first().waitFor();
          assert.equal((await dialog.locator(".mp-tabs button.on").innerText()).trim(), "OpenAI API hesabım");
          checks.push("failure-opens-connected-openai-tab");
          await dialog.locator(".mp-m").first().click();
          await page.waitForFunction(() => window.__gmStudio.provider === "openai" && window.__gmStudio.model === "gpt-6.2-sol");
          assert.equal(await page.evaluate(() => GM_RECOVERY_QA.requests.length), 2);
          checks.push("model-change-needs-explicit-resume");
          await page.getByRole("button", { name: "Başarısız adımdan devam et", exact: true }).click();
          await page.waitForFunction(() => GM_RECOVERY_QA.requests.length === 3 && !window.__gmStudio.calisiyor);
          assert.deepEqual(await page.evaluate(() => { const request = GM_RECOVERY_QA.requests.at(-1); return [request.provider, request.model]; }), ["openai", "gpt-6.2-sol"]);
          assert.equal(await page.locator(".todo-r.done").count(), 1);
          assert.equal(await input.inputValue(), "Bu yeni istek taslakta kalsın");
          checks.push("manual-resume-uses-new-model-and-finishes");
          if (output) await page.screenshot({ path: path.join(output, scenario.name + "-recovered.png") });
        }
      }
      assert.deepEqual(errors, []); assert.deepEqual(await page.evaluate(() => GM_WORKSPACE_QA.errors), []);
      checks.push("no-page-or-promise-errors");
      assert.deepEqual(await page.evaluate(() => GM_RECOVERY_QA.external), []);
      checks.push("provider-calls-stay-in-local-fixture");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      checks.push("no-horizontal-overflow");
      results.push({ scenario: scenario.name, passed: true, checks, blockedExternalResources: [...new Set(blocked)], requests: await page.evaluate(() => GM_RECOVERY_QA.requests.map(request => ({ provider: request.provider, model: request.model }))) });
      console.log(scenario.name + ": " + checks.length + " browser checks passed");
    } catch (error) {
      if (output) await page.screenshot({ path: path.join(output, scenario.name + "-failure.png") });
      console.error((await page.locator("body").innerText()).slice(-4500));
      console.error(await page.evaluate(() => ({ studio: window.__gmStudio, requests: window.GM_RECOVERY_QA?.requests, fixtureErrors: window.GM_WORKSPACE_QA?.errors })));
      throw error;
    } finally { await context.close(); }
  }
} finally {
  if (output) fs.writeFileSync(path.join(output, "provider-recovery-results.json"), JSON.stringify(results, null, 2) + "\n");
  await browser.close();
}
