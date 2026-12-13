// v8.10.2 notu: Cihazın sesli modu (tarayıcı SpeechRecognition/speechSynthesis) kaldırıldı. Bu v8.7.0 betiğinin
// cihaz sesi adımları artık geçerli değil; ses akışı server/dot-live-panel.test.mjs ve server/voice-settings.test.mjs ile sınanır.
// Actual-index WebKit QA. All API calls and browser speech are deterministic local fixtures.
// Usage: GIT8_CDN_DIR=/path/to/pinned-umd DOT_QA_DIR=/path/to/screens node tools/acceptance/v870-dot.mjs
import assert from "node:assert/strict";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { basename, join, resolve, sep } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { webkit } = require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES ? join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES, "playwright") : "playwright");
const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "GIT8_CDN_DIR must contain pinned React 18.3.1, ReactDOM 18.3.1 and htm 3.1.1 UMD files");
const output = resolve(process.env.DOT_QA_DIR || join(root, "../dot-qa"));
mkdirSync(output, { recursive: true });
const origin = "http://127.0.0.1:8870";
// Match persisted /api/dot/state rows: final is added by DotPanel.load(), not stored in these rows.
const restoredHistory = [
  { id: "qa-restored-user-voice", role: "user", channel: "voice", text: "Önceki çalışma durumunu özetler misin?", at: 1797076800000 },
  { id: "qa-restored-assistant-voice", role: "assistant", channel: "voice", text: "Önceki sesli görüşmenin kayıtlı yanıtı burada.", at: 1797076801000 },
  { id: "qa-restored-assistant-text", role: "assistant", channel: "text", text: "Yazılı çalışma notu da korunuyor.", at: 1797076802000 }
];
const browser = await webkit.launch();
const results = [], problems = [];
const matrix = [
  { name: "phone", width: 390, height: 844, touch: true },
  { name: "ipad-portrait", width: 834, height: 1194, touch: true },
  { name: "ipad-landscape", width: 1194, height: 834, touch: true },
  { name: "desktop", width: 1440, height: 900, touch: false }
].flatMap(device => ["dark", "light"].map(theme => ({ ...device, theme })));

async function setup(size) {
  const errors = [], missing = [], apiWrites = [];
  const chatRequests = [], heldReplies = [], stateRequests = [], heldAuth = [];
  let holdChat = false, holdAuth = false;
  const authUser = { id: "local-dot-qa", name: "QA", credits: 100, verified: true, admin: false };
  // The route below returns 404 for /sw.js. Avoid Playwright's service-worker blocker script,
  // which accesses navigator.serviceWorker inside the intentionally sandboxed canvas iframe.
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, hasTouch: size.touch, isMobile: size.touch, colorScheme: size.theme, reducedMotion: "reduce" });
  await context.addInitScript(({ theme }) => {
    if (window.top !== window) return;
    localStorage.setItem("gms_seenVer", JSON.stringify("999"));
    localStorage.setItem("gms_vbarOff", JSON.stringify(new Date().toDateString()));
    localStorage.setItem("gms_nrSeen", "true");
    localStorage.setItem("gms_tok", JSON.stringify("local-dot-qa"));
    localStorage.setItem("gms_workspaceAppearance", JSON.stringify(theme));
    localStorage.setItem("gms_workspaceAppearanceVersion", "3");
    localStorage.setItem("gms_workspaceAppearanceExplicit", "true");
    localStorage.setItem("gmDotDocked", "0");
    localStorage.setItem("gmDotPolicy", "auto");
    sessionStorage.setItem("gmWelcomeGuest", "1");
    const state = window.__dotQA = { spoken: [], starts: 0, active: new Set(), maximum: 0, holdSpeech: false, holdRecognition: false, utterances: [], recognizers: [] };
    class Utterance { constructor(text) { this.text = text; } }
    const listeners = new Map();
    const synth = {
      speaking: false, pending: false, paused: false,
      getVoices: () => [{ name: "Fixture Turkish", lang: "tr-TR", localService: true }],
      addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name),
      resume() { this.paused = false; },
      cancel() {
        this.speaking = false; this.pending = false;
        for (const item of state.utterances) if (!item.done) { item.done = true; item.oncancel?.(); }
      },
      speak(utterance) {
        this.pending = true;
        const item = { utterance, done: false, oncancel: () => queueMicrotask(() => utterance.onerror?.({ error: "canceled" })) };
        state.utterances.push(item); state.spoken.push(utterance.text);
        setTimeout(() => {
          if (item.done) return;
          this.pending = false; this.speaking = true; utterance.onstart?.();
          if (!state.holdSpeech) setTimeout(() => { if (item.done) return; item.done = true; this.speaking = false; utterance.onend?.(); }, 90);
        }, 10);
      }
    };
    window.SpeechSynthesisUtterance = Utterance;
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
    window.SpeechRecognition = window.webkitSpeechRecognition = class Recognition {
      start() {
        if (this.started && !this.ended) throw new Error("duplicate recognizer start");
        this.started = true; this.ended = false;
        state.starts++; state.recognizers.push(this); state.active.add(this); state.maximum = Math.max(state.maximum, state.active.size);
        if (!state.holdRecognition) setTimeout(() => { if (!this.ended) this.onstart?.(); }, 10);
      }
      abort() { this.ended = true; state.active.delete(this); queueMicrotask(() => { this.onerror?.({ error: "aborted" }); this.onend?.(); }); }
      stop() { this.ended = true; state.active.delete(this); queueMicrotask(() => this.onend?.()); }
    };
    const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
    const audioNode = () => ({ connect() {}, disconnect() {} });
    window.AudioContext = window.webkitAudioContext = class AudioContext {
      constructor() { this.state = "running"; this.currentTime = 0; this.sampleRate = 48000; this.destination = {}; }
      resume() { this.state = "running"; return Promise.resolve(); }
      close() { this.state = "closed"; return Promise.resolve(); }
      addEventListener() {} removeEventListener() {}
      createGain() { return { ...audioNode(), gain: param() }; }
      createOscillator() { return { ...audioNode(), frequency: param(), start() {}, stop() {} }; }
      createBuffer(_, length, rate) { return { duration: length / rate, getChannelData: () => new Float32Array(length) }; }
      createBufferSource() { return { ...audioNode(), start() { setTimeout(() => this.onended?.(), 5); }, stop() {} }; }
    };
  }, { theme: size.theme });
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.hostname === "unpkg.com") return route.fulfill({ path: join(vendor, basename(url.pathname)), contentType: "application/javascript" });
    if (url.origin !== origin && url.hostname !== "api.gitmapp.com") return route.fulfill({ status: 200, body: "", contentType: route.request().resourceType() === "stylesheet" ? "text/css" : "text/plain" });
    const json = value => route.fulfill({ json: value });
    if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: "window.GMS_CONFIG={api:location.origin};" });
    if (url.pathname.startsWith("/api/")) {
      if (route.request().method() !== "GET") apiWrites.push({ path: url.pathname, method: route.request().method() });
      if (url.pathname === "/api/auth/me" || url.pathname === "/api/me") {
        if (holdAuth) return new Promise(resolveAuth => heldAuth.push(async (user = authUser) => {
          try { await json({ user }); } finally { resolveAuth(); }
        }));
        return json({ user: authUser });
      }
      if (url.pathname === "/api/health") return json({ ok: true, ai: true, tts: false, voice: false, build: "8.7.2" });
      if (url.pathname.endsWith("/state") && url.pathname.includes("/dot")) {
        stateRequests.push(url.pathname + url.search);
        return json({ messages: restoredHistory, work: null, voice: false, tts: false, voiceProviders: { geminiLive: false, openaiRealtime: false }, reminders: [] });
      }
      if (url.pathname.endsWith("/chat") && url.pathname.includes("/dot")) {
        chatRequests.push(route.request().postDataJSON());
        if (holdChat) return new Promise(resolveReply => heldReplies.push(async payload => {
          try { await json({ id: "held-" + Date.now(), role: "assistant", at: Date.now(), ...payload }); } catch { /* Expected when old fetch was canceled. */ }
          resolveReply();
        }));
        return json({ id: "fixture-reply", text: "Hazırım; birlikte çalışabiliriz.", role: "assistant", at: Date.now() });
      }
      if (url.pathname === "/api/ai/models") return json({ platform: [], byok: [], default: "" });
      return json({ items: [], apps: [], projects: [], messages: [], providers: [], jobs: [], tasks: [], running: [], reminders: [], total: 0 });
    }
    const path = resolve(root, "." + (url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname)));
    if (path.startsWith(root + sep) && !url.pathname.includes("/.git/") && !url.pathname.includes("/.env") && url.pathname !== "/sw.js" && statSync(path, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ path });
    if (["script", "stylesheet"].includes(route.request().resourceType())) missing.push(url.pathname);
    return route.fulfill({ status: 404, body: "" });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(origin + "/#ana", { waitUntil: "domcontentloaded" });
  return { context, page, errors, missing, apiWrites, chatRequests, heldReplies, stateRequests, heldAuth,
    holdChat: value => { holdChat = value; }, holdAuth: value => { holdAuth = value; } };
}

async function assertRestoredVoiceHistory(fixture, phase) {
  const { page } = fixture;
  const panel = page.locator("aside.gm-dot-aurora");
  const voiceReply = panel.locator('.gm-dot-msg.assistant[data-channel="voice"]').filter({ hasText: restoredHistory[1].text });
  await voiceReply.waitFor({ state: "attached" });
  assert.equal(await voiceReply.count(), 1, phase + ": stored voice reply must render exactly once");
  assert.match(await voiceReply.locator(".night-voice").textContent(), /Sesli yanıt/, phase + ": stored reply is finalized");
  assert.equal(await voiceReply.getAttribute("data-live"), "false");
  assert.equal(await panel.locator('.gm-dot-msg.user[data-channel="voice"]').filter({ hasText: restoredHistory[0].text }).count(), 1);
  assert.equal(await panel.locator('.gm-dot-msg.assistant[data-channel="text"]').filter({ hasText: restoredHistory[2].text }).count(), 1);
  assert.equal(await page.locator(".app.work-shell").count(), 1, phase + ": history rendering must not unmount the React application");
  assert.equal(await page.evaluate(text => window.__dotQA.spoken.some(spoken => spoken.includes(text)), restoredHistory[1].text), false,
    phase + ": loading old history must not replay old speech");
  assert.ok(fixture.stateRequests.length > 0, phase + ": history must come through the authenticated state endpoint");
  assert.deepEqual(fixture.errors, [], phase + ": no render errors with nonempty voice history");
}

async function until(predicate, message) {
  const deadline = Date.now() + 10000;
  while (!predicate() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 30));
  assert.ok(predicate(), message);
}

async function assertInViewport(page, locator, name) {
  const box = await locator.boundingBox();
  assert.ok(box && box.width > 0 && box.height > 0, name + " must be visible");
  const view = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  assert.ok(box.x >= -1 && box.y >= -1 && box.x + box.width <= view.width + 1 && box.y + box.height <= view.height + 1,
    `${name} escapes viewport: ${JSON.stringify({ box, view })}`);
  return box;
}

try {
  for (const size of matrix.filter(item => !process.env.DOT_QA_CASE || (item.name + "-" + item.theme).includes(process.env.DOT_QA_CASE))) {
    const key = size.name + "-" + size.theme;
    const fixture = await setup(size);
    const { page } = fixture;
    try {
      await page.locator(".gm-live-trigger").click();
      const panel = page.locator("aside.gm-dot-aurora");
      await panel.waitFor();
      await assertRestoredVoiceHistory(fixture, "initial authenticated open");
      // This fixture has no cloud voice provider. Device speech requires an explicit user choice.
      await panel.getByRole("combobox", { name: "Ses bağlantısı", exact: true }).selectOption("device");
      assert.equal(await panel.getAttribute("aria-modal"), "false", "floating call must leave page navigation available");
      assert.equal(await page.locator("main").evaluate(el => el.inert), false, "floating call must not disable the workspace");
      await page.waitForFunction(() => window.__dotQA.spoken.some(text => text.includes("Buradayım")));
      await page.waitForFunction(() => !window.speechSynthesis.speaking && !window.speechSynthesis.pending);
      assert.equal(await page.locator(".gm-aurora-hero .gm-aurora-orb").count(), 1, "actual call hero must use the Aurora orb");
      assert.equal(await page.locator(".gm-dot-composer-orb .gm-aurora-orb").count(), 1, "actual composer must use the compact Aurora orb");
      await assertInViewport(page, panel, "floating call");
      for (const button of await page.locator(".gm-aurora-controls button").all()) await assertInViewport(page, button, await button.getAttribute("aria-label"));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, "page must not overflow horizontally");
      assert.equal(await page.evaluate(() => document.documentElement.dataset.appearance), size.theme);
      assert.equal(await page.locator(".gm-aurora-flow").first().evaluate(el => getComputedStyle(el).animationName), "none", "reduced motion disables orb ribbon animation");
      await page.screenshot({ path: join(output, key + "-call.png") });

      // Draft survives both view changes and minimizing the actual mounted assistant.
      await panel.getByRole("button", { name: "Sohbeti göster", exact: true }).click();
      const composer = panel.locator(".gm-dot-composer textarea");
      await composer.fill("Kaybolmaması gereken çalışma taslağım.");
      await panel.getByRole("button", { name: "Sesli görüşme görünümünü aç", exact: true }).click();
      await panel.getByRole("button", { name: /panelini simgeye küçült/ }).click();
      await panel.waitFor({ state: "detached" });
      await assertInViewport(page, page.locator(".gm-dot-mini-orb"), "minimized 3D orb");
      await page.locator(".gm-dot-mini-orb").click();
      await panel.waitFor();
      await assertRestoredVoiceHistory(fixture, "minimized session restored");
      await panel.getByRole("button", { name: "Sohbeti göster", exact: true }).click();
      assert.equal(await panel.locator(".gm-dot-composer textarea").inputValue(), "Kaybolmaması gereken çalışma taslağım.");
      await panel.getByRole("button", { name: "Sesli görüşme görünümünü aç", exact: true }).click();

      // Header dragging and keyboard movement are clamped, including oversized pointer movement.
      const header = panel.locator(".gm-dot-head");
      const hb = await header.boundingBox();
      await page.mouse.move(hb.x + 12, hb.y + hb.height / 2);
      await page.mouse.down(); await page.mouse.move(-900, -900, { steps: 4 }); await page.mouse.up();
      await assertInViewport(page, panel, "call after drag");
      await header.focus(); await page.keyboard.press("ArrowLeft"); await page.keyboard.press("ArrowUp");
      await assertInViewport(page, panel, "call after keyboard move");

      await panel.getByRole("button", { name: "Görüşmeyi başlat", exact: true }).click();
      await page.waitForFunction(() => window.__dotQA.active.size === 1);
      await page.waitForFunction(() => document.querySelector("aside.gm-dot-aurora")?.dataset.mood === "listening");
      await panel.getByRole("button", { name: "Görüşmeyi duraklat", exact: true }).click();
      await page.waitForFunction(() => window.__dotQA.active.size === 0);
      const before = await page.evaluate(() => window.__dotQA.starts);
      await page.waitForTimeout(800);
      assert.equal(await page.evaluate(() => window.__dotQA.starts), before, "pause must not restart microphone");
      await panel.getByRole("button", { name: "Görüşmeye devam et", exact: true }).click();
      await page.waitForFunction(() => window.__dotQA.active.size === 1);
      await panel.getByRole("button", { name: "Görüşmeyi bitir", exact: true }).click();
      await page.waitForFunction(() => window.__dotQA.active.size === 0);

      await page.evaluate(() => { window.__dotQA.holdRecognition = true; });
      await panel.getByRole("button", { name: "Görüşmeyi başlat", exact: true }).click();
      await panel.getByRole("button", { name: "Görüşmeyi bitir", exact: true }).click();
      const stopped = await page.evaluate(() => window.__dotQA.starts);
      await page.evaluate(() => {
        const old = window.__dotQA.recognizers.at(-1);
        old.onstart?.(); old.onend?.(); old.onerror?.({ error: "network" });
        window.__dotQA.holdRecognition = false;
      });
      await page.waitForTimeout(900);
      assert.equal(await page.evaluate(() => window.__dotQA.starts), stopped, "late callbacks after Stop cannot restart voice");
      assert.equal(await page.evaluate(() => window.__dotQA.active.size), 0);
      assert.equal(await page.evaluate(() => window.__dotQA.maximum), 1, "only one microphone owner may exist");

      if (size.name === "phone" && size.theme === "dark") {
        fixture.holdChat(true);
        const emitFinal = text => page.evaluate(value => {
          const recognizer = [...window.__dotQA.active][0];
          if (!recognizer) throw new Error("No active recognizer for test speech");
          recognizer.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: value }], { isFinal: true })] });
        }, text);
        await panel.getByRole("button", { name: "Görüşmeyi başlat", exact: true }).click();
        await page.waitForFunction(() => window.__dotQA.active.size === 1);
        const greetings = await page.evaluate(() => window.__dotQA.spoken.filter(text => text.includes("Buradayım")).length);
        await panel.getByRole("button", { name: /panelini simgeye küçült/ }).click();
        await page.locator(".gm-dot-mini-orb").click();
        assert.equal(await page.evaluate(() => window.__dotQA.spoken.filter(text => text.includes("Buradayım")).length), greetings, "reopen while listening must not interrupt the call with another greeting");
        await emitFinal("Birinci sesli sorum için bilgi verir misin");
        await until(() => fixture.chatRequests.length === 1, "first voiced request must reach the chat fixture");
        await panel.getByRole("button", { name: /panelini simgeye küçült/ }).click();
        await page.locator(".gm-dot-mini-orb").click();
        assert.equal(await page.evaluate(() => window.__dotQA.spoken.filter(text => text.includes("Buradayım")).length), greetings, "reopen while thinking must not create another greeting");
        await panel.getByRole("button", { name: "Görüşmeyi bitir", exact: true }).click();
        await panel.getByRole("button", { name: "Görüşmeyi başlat", exact: true }).click();
        await page.waitForFunction(() => window.__dotQA.active.size === 1);
        await emitFinal("İkinci sesli sorum için bilgi verir misin");
        await until(() => fixture.chatRequests.length === 2, "new voiced command must be accepted while old response is still pending");
        const pageBefore = page.url();
        await fixture.heldReplies[0]({ text: "Eski yanıt asla okunmamalı.", uiActions: [{ type: "navigate", view: "magaza" }] });
        await page.waitForTimeout(300);
        assert.equal(page.url(), pageBefore, "canceled response must not navigate");
        assert.equal(await page.evaluate(() => window.__dotQA.spoken.some(text => text.includes("Eski yanıt"))), false, "canceled response must not speak");
        await fixture.heldReplies[1]({ text: "Yeni sesli isteğini aldım." });
        await page.waitForFunction(() => window.__dotQA.spoken.some(text => text.includes("Yeni sesli isteğini aldım")));
        await page.waitForFunction(() => window.__dotQA.active.size === 1);
        await panel.getByRole("button", { name: "Görüşmeyi bitir", exact: true }).click();
        assert.equal(await page.evaluate(() => window.__dotQA.maximum), 1);
        fixture.holdChat(false);

        await page.evaluate(() => {
          Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
          dispatchEvent(new Event("offline"));
        });
        await page.waitForFunction(() => document.querySelector("aside.gm-dot-aurora")?.dataset.mood === "offline");
        assert.equal(await panel.getByRole("button", { name: "Görüşmeyi başlat", exact: true }).isDisabled(), true);
        await page.evaluate(() => {
          Object.defineProperty(navigator, "onLine", { configurable: true, get: () => true });
          dispatchEvent(new Event("online"));
        });
        assert.equal(await page.evaluate(() => window.__dotQA.active.size), 0, "online event alone must not reopen microphone");

        await panel.getByRole("button", { name: "Sohbeti göster", exact: true }).click();
        await panel.locator(".gm-dot-composer textarea").fill("Keşfet sayfasını aç");
        await panel.getByRole("button", { name: "Gönder", exact: true }).click();
        await page.locator(".gm-dot-mini-orb").waitFor();
        await page.waitForFunction(() => location.hash.includes("magaza"));
        await assertInViewport(page, page.locator(".gm-dot-mini-orb"), "automatic navigation orb");
        await page.locator(".gm-dot-mini-orb").click();
        await panel.waitFor();
      }

      // The existing wide canvas still owns focus, while the new floating call leaves the page usable.
      await page.evaluate(() => dispatchEvent(new CustomEvent("gm:dot-open", { detail: { tab: "design", canvas: true } })));
      await page.waitForFunction(() => document.querySelector("aside.gm-dot.is-canvas")?.getAttribute("aria-modal") === "true" && document.querySelector("main")?.inert);
      await panel.getByRole("button", { name: /panelini simgeye küçült/ }).click();
      await panel.waitFor({ state: "detached" });
      await page.waitForFunction(() => !document.querySelector("main")?.inert);
      await page.locator(".gm-dot-mini-orb").click();
      await page.waitForFunction(() => document.querySelector("aside.gm-dot")?.getAttribute("aria-modal") === "false" && !document.querySelector("main")?.inert);
      await page.evaluate(() => dispatchEvent(new CustomEvent("gm:dot-open", { detail: { tab: "design", canvas: true } })));
      await page.waitForFunction(() => document.querySelector("aside.gm-dot.is-canvas")?.getAttribute("aria-modal") === "true" && document.querySelector("main")?.inert);
      await panel.getByRole("button", { name: "Tuvali kapat", exact: true }).click();
      await page.waitForFunction(() => document.querySelector("aside.gm-dot")?.getAttribute("aria-modal") === "false" && !document.querySelector("main")?.inert);
      await panel.locator(".gm-dot-head").getByRole("button", { name: "Asistanı kapat", exact: true }).click();
      await panel.waitFor({ state: "detached" });
      assert.equal(await page.locator("main").evaluate(el => el.inert), false, "closing the assistant must restore the workspace");
      if (size.name === "phone" && size.theme === "dark") {
        // A fresh mount and a fresh document both reload the real persisted voice-message shape.
        const stateReadsBeforeReopen = fixture.stateRequests.length;
        await page.locator(".gm-live-trigger").click();
        await assertRestoredVoiceHistory(fixture, "closed assistant reopened");
        assert.ok(fixture.stateRequests.length > stateReadsBeforeReopen, "reopen must load persisted server history again");
        await panel.locator(".gm-dot-head").getByRole("button", { name: "Asistanı kapat", exact: true }).click();
        await panel.waitFor({ state: "detached" });
        const stateReadsBeforeReload = fixture.stateRequests.length;
        // Keep auth unresolved until the visible header is clicked: the launch must survive the
        // guest -> account host replacement. A sleep or waiting for account readiness hides this race.
        fixture.holdAuth(true);
        await page.reload({ waitUntil: "domcontentloaded" });
        await until(() => fixture.heldAuth.length === 1, "reload must reach the held auth request");
        await page.locator(".gm-live-trigger").click();
        assert.equal(await panel.count(), 0, "session restore must queue the launch instead of opening a temporary guest host");
        assert.deepEqual(await page.evaluate(() => window.__dotQA.spoken), [], "queued launch must not speak from the temporary guest host");
        fixture.holdAuth(false);
        await fixture.heldAuth.shift()();
        await assertRestoredVoiceHistory(fixture, "authenticated session restored after reload");
        assert.ok(fixture.stateRequests.length > stateReadsBeforeReload, "document reload must fetch the saved conversation");
        assert.equal(await panel.locator(".gm-dot-msg").count(), restoredHistory.length, "reload must not duplicate persisted rows");
        await page.locator(".gm-live-trigger").click();
        await panel.waitFor({ state: "detached" });
        assert.equal(await page.locator(".gm-live-trigger").getAttribute("aria-expanded"), "false", "later header toggle must close the restored panel");

        fixture.holdAuth(true);
        await page.reload({ waitUntil: "domcontentloaded" });
        await until(() => fixture.heldAuth.length === 1, "cancel scenario must hold auth before either click");
        await page.locator(".gm-live-trigger").click();
        await page.locator(".gm-live-trigger").click();
        fixture.holdAuth(false);
        await fixture.heldAuth.shift()();
        await page.waitForFunction(() => document.querySelector(".cc-av")?.textContent === "Q");
        assert.equal(await panel.count(), 0, "second early toggle must cancel the queued launch");
        assert.deepEqual(await page.evaluate(() => window.__dotQA.spoken), [], "canceled launch must never greet");
        await page.locator(".gm-live-trigger").click();
        await assertRestoredVoiceHistory(fixture, "new explicit launch after canceling bootstrap launch");
        await page.locator(".gm-live-trigger").click();
        await panel.waitFor({ state: "detached" });

        fixture.holdAuth(true);
        await page.reload({ waitUntil: "domcontentloaded" });
        await until(() => fixture.heldAuth.length === 1, "account change scenario must hold the first session response");
        await page.locator(".gm-live-trigger").click();
        await page.evaluate(() => {
          localStorage.setItem("gms_tok", JSON.stringify("local-dot-other"));
          dispatchEvent(new StorageEvent("storage", { key: "gms_tok" }));
        });
        await until(() => fixture.heldAuth.length === 2, "changing session must initiate its own auth request");
        const oldAuth = fixture.heldAuth.shift(), newAuth = fixture.heldAuth.shift();
        await oldAuth();
        fixture.holdAuth(false);
        await newAuth({ id: "local-dot-other", name: "Başka", credits: 100, verified: true, admin: false });
        await page.waitForFunction(() => document.querySelector(".cc-av")?.textContent === "B");
        assert.equal(await panel.count(), 0, "an old session's queued launch must not open a different account");
        assert.deepEqual(await page.evaluate(() => window.__dotQA.spoken), [], "discarded session intent must not greet in the new account");
        await page.locator(".gm-live-trigger").click();
        await assertRestoredVoiceHistory(fixture, "new account requires its own explicit launch");
        await page.locator(".gm-live-trigger").click();
        await panel.waitFor({ state: "detached" });
        assert.equal(await page.locator("main").evaluate(el => el.inert), false);
      }
      assert.deepEqual(fixture.errors, [], "actual app must produce no uncaught JavaScript errors");
      assert.deepEqual(fixture.missing, [], "all actual JS and CSS modules must load");
      const unauthorized = fixture.apiWrites.filter(item => /payment|order|publish|deploy|merge|send|oauth/i.test(item.path));
      assert.deepEqual(unauthorized, [], "QA must not request external or transactional operations");
      results.push({ case: key, passed: true, screenshot: key + "-call.png", maxMicrophones: 1 });
      console.log("PASS " + key);
    } catch (error) {
      await page.screenshot({ path: join(output, key + "-failure.png") }).catch(() => {});
      const detail = { case: key, error: error.message, stack: error.stack, pageErrors: fixture.errors, missing: fixture.missing, panel: await page.locator("aside.gm-dot").evaluate(el => ({ className: el.className, modal: el.getAttribute("aria-modal"), mainInert: document.querySelector("main")?.inert })).catch(() => null) };
      problems.push(detail);
      console.error(JSON.stringify(detail, null, 2));
    } finally { await fixture.context.close(); }
  }
} finally {
  await browser.close();
  writeFileSync(join(output, "results.json"), JSON.stringify({ engine: "Playwright WebKit", actualIndex: true, microphoneAndSpeech: "deterministic fixtures", realDeviceAudioVerified: false, results, problems }, null, 2));
}
assert.deepEqual(problems, [], "WebKit Dot acceptance failures; see DOT_QA_DIR/results.json");
console.log(`${results.length} WebKit viewport/theme cases passed. Real iPad hardware/audio still requires device validation.`);
