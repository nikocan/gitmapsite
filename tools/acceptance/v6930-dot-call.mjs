import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { basename, join, resolve, sep } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const vendor = process.env.GIT8_CDN_DIR;
const root = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const origin = "http://127.0.0.1:8796";
assert.ok(vendor, "GIT8_CDN_DIR must contain pinned React, ReactDOM and htm assets");

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
const errors = [];
const documentHtml = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Dot kafe</title><style>body{padding:24px;font:16px system-ui;background:#eff7f2;color:#16352a} button{padding:12px} @media(max-width:500px){body{padding:14px}}</style></head><body><main><h1>Dot kafe</h1><p>Kahve menüsünü görüntüle.</p><button onclick="this.textContent='Menü açık'">Menüyü aç</button></main></body></html>`;
const stream = (route, result) => route.fulfill({ contentType: "text/event-stream", body: "data: " + JSON.stringify({ t: "done", ...result }) + "\n\n" });

async function setup(viewport, mobile) {
  const context = await browser.newContext({ viewport, hasTouch: mobile, isMobile: mobile, userAgent: mobile ? "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1" : undefined });
  let checks = 0, generation = 0;
  await context.addInitScript(() => {
    if (window.top !== window) return;
    localStorage.setItem("gms_seenVer", JSON.stringify("999"));
    localStorage.setItem("gms_vbarOff", JSON.stringify(new Date().toDateString()));
    localStorage.setItem("gms_nrSeen", "true");
    localStorage.setItem("gms_tok", JSON.stringify("dot-test"));
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    Object.defineProperty(window, "speechSynthesis", { value: { getVoices: () => [{ name: "Turkish", lang: "tr-TR" }], cancel() {}, addEventListener() {},
      speak(utterance) { window.dotSpoken = utterance.text; utterance.onstart?.(); utterance.onend?.(); }
    } });
    window.SpeechRecognition = class {
      start() { window.dotRecognition = this; this.onstart?.(); }
      abort() {}
    };
    sessionStorage.setItem("gmWelcomeGuest", "1");
  });
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.hostname === "unpkg.com") return route.fulfill({ path: join(vendor, basename(url.pathname)) });
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: "window.GMS_CONFIG={api:location.origin};" });
    const json = value => route.fulfill({ json: value });
    if (url.pathname === "/api/health") return json({ ok: true, ai: true, domain: true, build: "6.93.0" });
    if (url.pathname === "/api/auth/me" || url.pathname === "/api/me") return json({ user: { id: "dot-test", name: "Test", credits: 100, verified: true } });
    if (url.pathname === "/api/me/connectors") {
      if (url.searchParams.has("fresh")) checks++;
      return json({ items: [{ id: "github", status: "connected", message: "GitHub doğrulandı." }, { id: "hostinger", status: "connected", message: "Hostinger doğrulandı." }] });
    }
    if (url.pathname === "/api/dot/supabase") return json({ configured: true, connected: true });
    if (url.pathname === "/api/dot/supabase/projects") return json({ projects: [{ ref: "abcdefghijklmnopqrst", name: "Test" }] });
    if (url.pathname === "/api/dot/supabase/projects/abcdefghijklmnopqrst/publishable") {
      return json({ url: "https://abcdefghijklmnopqrst.supabase.co", key: "sb_publishable_example" });
    }
    if (url.pathname === "/api/apps") return json(route.request().method() === "POST" ?
      { app: { id: "dot-kafe", title: "Dot kafe", status: "draft" } } : { apps: [] });
    if (url.pathname === "/api/domain/check") return json({ results: [{ domain: "dotcafe.com", available: true }] });
    if (url.pathname === "/api/ai/copilot") return stream(route, { reply: "Kafe için bir web sitesi geliştirebiliriz." });
    if (url.pathname === "/api/ai/generate") {
      generation++;
      const payload = route.request().postDataJSON();
      assert.match(payload.prompt || payload.text || "", /Kafe için bir web sitesi yap/i);
      await new Promise(done => setTimeout(done, 500));
      return stream(route, { html: documentHtml, title: "Dot kafe", summary: "Menü hazır." });
    }
    if (url.pathname === "/api/ai/models") {
      const model = { id: "gpt-5.2", family: "openai", credits: 1, tier: "balanced" };
      return json({ platform: [model], byok: [], default: model.id });
    }
    if (url.pathname.startsWith("/api/")) return json({});
    const path = resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
    if (path.startsWith(root + sep) && url.pathname !== "/sw.js" && statSync(path, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ path });
    return route.fulfill({ status: 404, body: "" });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror", error => errors.push(error.message));
  return { context, page, checks: () => checks, generation: () => generation };
}

try {
  const phone = await setup({ width: 390, height: 844 }, true);
  await phone.page.goto(origin + "/", {waitUntil:"domcontentloaded"});
  const dot = phone.page.getByRole("dialog", { name: "Dot", exact: true });
  await dot.waitFor();
  const box = await dot.boundingBox();
  assert.equal(box.width, 390);
  assert.ok(box.height >= 830);
  await dot.getByRole("button", { name: "Konuş", exact: true }).click();
  await dot.getByText("Dinliyorum", { exact: true }).waitFor();
  await phone.page.evaluate(() => {
    window.dotRecognition.onresult({ results: [Object.assign([{ transcript: "Bir kafe sitesi yapabilir miyiz?" }], { isFinal: true })] });
    window.dotRecognition.onend();
  });
  await dot.getByText("Kafe için bir web sitesi geliştirebiliriz.", { exact: true }).waitFor();
  await phone.page.waitForFunction(() => window.dotSpoken?.includes("Kafe için bir web sitesi"));
  await dot.getByRole("button", { name: "Sesi kapat", exact: true }).click();
  await dot.getByRole("button", { name: "Yazarak devam et" }).click();
  await dot.getByRole("textbox", { name: "Dot’a mesaj" }).fill("Kafe için bir web sitesi yap");
  await dot.getByRole("button", { name: "Bu istekle geliştir" }).click();
  const preview = dot.frameLocator('iframe[title="Dot proje önizlemesi"]');
  await preview.getByRole("heading", { name: "Dot kafe" }).waitFor();
  await preview.getByRole("button", { name: "Menüyü aç" }).click();
  await preview.getByRole("button", { name: "Menü açık" }).waitFor();
  assert.equal(phone.generation(), 1);
  await dot.getByRole("button", { name: "Bağlantılar", exact: true }).click();
  await dot.getByText("GitHub doğrulandı.").waitFor();
  await dot.getByText("1 proje doğrulandı.").waitFor();
  await dot.getByRole("button", { name: "Yeniden bağlan" }).click();
  await dot.getByRole("button", { name: "Yeniden bağlan" }).waitFor();
  assert.equal(phone.checks(), 1);
  await dot.getByLabel("Alan adı sorgula").fill("dotcafe");
  await dot.getByRole("button", { name: "Sorgula" }).click();
  await dot.getByText("dotcafe.com").waitFor();
  await dot.getByRole("button", { name: "Önizleme", exact: true }).click();
  await dot.getByRole("button", { name: "Yayınla", exact: true }).click();
  await dot.waitFor({ state: "detached" });
  const publish = phone.page.getByRole("dialog", { name: /Canlıya Al.*Hostinger VPS/ });
  await publish.getByLabel("Bağlı Supabase projesi").selectOption("abcdefghijklmnopqrst");
  await phone.page.waitForFunction(() => document.getElementById("pd-sb-url")?.value === "https://abcdefghijklmnopqrst.supabase.co");
  assert.equal(await publish.locator("#pd-sb-anon").inputValue(), "sb_publishable_example");
  await phone.context.close();

  const desktop = await setup({ width: 1440, height: 900 }, false);
  await desktop.page.goto(origin + "/", {waitUntil:"domcontentloaded"});
  const desktopDot = desktop.page.getByRole("dialog", { name: "Dot", exact: true });
  assert.equal(await desktopDot.count(), 0);
  await desktop.page.getByRole("button", { name: "Dot'u aç" }).click();
  await desktopDot.waitFor();
  assert.ok((await desktopDot.boundingBox()).width >= 1200);
  await desktop.page.keyboard.press("Escape");
  await desktopDot.waitFor({ state: "detached" });
  assert.deepEqual(errors, []);
  console.log("Dot: mobil görüşme, mikrofon, üretim, etkileşimli önizleme, bağlantı ve masaüstü doğrulandı.");
} finally {
  await browser.close();
}
