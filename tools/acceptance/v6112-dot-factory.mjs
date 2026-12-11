// v6.112 Dot Fabrikası düzeni: sohbet ortada ve geniş, canlı ekran yanda; giriş alanı tek kutu;
// hızlı komutlar tek satır; Dot kartında durum + menü (yeniden adlandır, duraklat, kopyala, sürüm geçmişi, sil).
// Gerçek sunucu geçici veritabanıyla açılır; arayüz aynı kökten /api'ye bağlanır.
// Çalıştır: GIT8_CDN_DIR=<react/htm umd> GIT8_CHROMIUM=<chrome> node tools/acceptance/v6112-dot-factory.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8797";
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "GIT8_CDN_DIR is required");
const shots = path.join(root, "validation/screens/v6112");
fs.mkdirSync(shots, { recursive: true });

// ---- Sunucu ----
const dir = fs.mkdtempSync(path.join(tmpdir(), "gm-v6112-"));
const env = { ...process.env, PORT: "0", DB_PATH: path.join(dir, "db"), ADMIN_EMAIL: "admin@example.test", SECRET: randomBytes(32).toString("hex"),
  GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", CORE_FIRST_SCAN_MS: "3600000", FLEET_FIRST_MS: "3600000" };
const serverFile = path.join(root, "server/server.mjs");
execFileSync(process.execPath, [serverFile, "create-admin"], { env, encoding: "utf8" });
const child = spawn(process.execPath, [serverFile], { env, stdio: ["ignore", "pipe", "inherit"] });
const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
const apiBase = `http://127.0.0.1:${port}`;
const req = async (m, p, body, tok) => {
  const r = await fetch(apiBase + "/api/" + p, { method: m, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return r.json();
};

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  const token = (await req("POST", "auth/register", { email: "qa-v6112@example.test", password: randomBytes(12).toString("hex") })).token;
  // Ekran görüntüsündeki durum: iki aynı adlı Yönetici Dot'u ve bir CRM Dot'u
  const first = (await req("POST", "dot-factory/agents", { blueprintId: "yonetici-mail" }, token)).agent;
  await req("POST", `dot-factory/agents/${first.id}/speak`, { message: "Modülü geliştir: öncelik alanı ekle" }, token);
  await req("POST", "dot-factory/agents", { blueprintId: "mini-crm" }, token);
  const second = (await req("POST", "dot-factory/agents", { blueprintId: "yonetici-mail" }, token)).agent;
  await req("POST", `dot-factory/agents/${second.id}/speak`, { message: "Müşteriye hemen mail gönder" }, token);

  // iPad yatay (yan menü açık) ekran görüntüsündeki genişlik 1148; masaüstü ve telefon da denenir
  for (const [label, width, height] of [["masaustu", 1440, 900], ["ipad", 1148, 800], ["telefon", 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", hasTouch: width < 500 });
    await context.addInitScript((t) => { try { localStorage.setItem("gms_tok", JSON.stringify(t)); } catch {} }, token);
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: `window.GMS_CONFIG={api:${JSON.stringify(origin)}};` });
      if (url.pathname.startsWith("/api/")) {
        const r = route.request();
        const res = await route.fetch({ url: apiBase + url.pathname + url.search, method: r.method(), headers: r.headers(), postData: r.postDataBuffer() || undefined });
        return route.fulfill({ response: res });
      }
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ path: file });
    });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(10000);
    await page.goto(origin + "/#dot-fabrika");
    await page.locator(".df-stage").waitFor();
    await page.locator(".df-agent").nth(2).waitFor();

    // 1) Yerleşim: sohbet en geniş alanlardan biri; telefonda tam genişlik
    const box = async (sel) => page.locator(sel).first().boundingBox();
    // Tek seferde ölç: iki ayrı ölçüm arasında sayfa kayarsa (bildirim şeridi vb.) sonuç yanıltmasın
    await page.waitForTimeout(300);
    const { chat, surface } = await page.evaluate(() => {
      const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; };
      return { chat: r(".df-chat"), surface: r(".df-surface") };
    });
    if (width >= 1000) {
      assert.ok(chat.width >= 440, `${label}: sohbet sütunu çok dar (${chat.width}px)`);
      assert.ok(chat.width >= surface.width, `${label}: sohbet canlı ekrandan dar olmamalı`);
      if (Math.abs(chat.y - surface.y) >= 4) await page.screenshot({ path: path.join(shots, `hata-${label}.png`) });
      assert.ok(Math.abs(chat.y - surface.y) < 4, `${label}: sohbet ve canlı ekran yan yana olmalı (${chat.y} / ${surface.y})`);
    } else {
      const wrap = await box(".df-wrap");
      assert.ok(chat.width >= wrap.width - 60, `${label}: telefonda sohbet tam genişlik olmalı`);
    }
    // Konuşma balonları okunur genişlikte (global sınıf çakışması yok)
    const bubbleW = await page.locator(".df-msg.is-dot").first().evaluate((el) => el.getBoundingClientRect().width);
    assert.ok(bubbleW >= 200, `${label}: Dot balonu çok dar (${bubbleW}px)`);
    // Başlık kelime kelime kırılmıyor (tek satır)
    const titleH = await page.locator(".df-chat-title b").evaluate((el) => el.getBoundingClientRect().height);
    assert.ok(titleH < 26, `${label}: Dot adı tek satırda kalmalı`);

    // 2) Giriş alanı: gönder ve mikrofon kutunun içinde
    const comp = await box(".df-composer"), send = await box(".df-send"), mic = await box(".df-composer .df-icon-btn");
    for (const b of [send, mic]) {
      assert.ok(b.x >= comp.x && b.x + b.width <= comp.x + comp.width + 0.5 && b.y >= comp.y && b.y + b.height <= comp.y + comp.height + 0.5, `${label}: düğme giriş kutusunun dışında`);
    }
    assert.ok(comp.width >= (width >= 1000 ? 400 : 300), `${label}: giriş alanı dar`);
    assert.equal(await page.locator(".df-send").isDisabled(), true, "boşken gönder kapalı");

    // 3) Hızlı komutlar tek satır (aynı y)
    const ys = await page.locator(".df-chat .df-chip-row .df-chip").evaluateAll((els) => [...new Set(els.map((e) => Math.round(e.getBoundingClientRect().top)))]);
    assert.equal(ys.length, 1, `${label}: hızlı komutlar tek satırda olmalı`);

    // 4) Aynı adlı Dot'lar ayırt edilir; v1/v2 rozeti yok; durum noktası var
    const names = await page.locator(".df-agent-name .df-ellipsis").allTextContents();
    assert.deepEqual(names.filter((n) => n.startsWith("Yönetici & E-Posta Dot")).sort(), ["Yönetici & E-Posta Dot · 1", "Yönetici & E-Posta Dot · 2"], `${label}: aynı adlı Dot'lar numarayla ayrılmalı (${names})`);
    assert.equal(await page.locator(".df-agent .fs-badge", { hasText: /^v\d/ }).count(), 0);
    assert.ok(await page.locator(".df-agent .df-status.on").count() >= 3);

    // 5) Onay bekleyen Dot: kartta rozet, sohbette satır içi onay
    assert.equal(await page.locator(".df-agent-pending").count(), 1);
    const pendingAgent = page.locator(".df-agent", { has: page.locator(".df-agent-pending") });
    await pendingAgent.locator(".df-agent-main").click();
    await page.locator(".df-guard-inline").waitFor();

    // 6) Sekme adları kısa, sayılar rozet
    const tabs = await page.locator(".df-tab").allTextContents();
    assert.ok(tabs.every((t) => t.length < 16), `sekme adları kısa olmalı: ${tabs}`);
    assert.equal(await page.locator(".df-count.warn").textContent(), "1");

    // 7) Boş modül: örnekler dokunulabilir düğme; modül sekmelerinde "0 kayıt"
    await page.locator(".df-agent-main").first().click();
    await page.locator(".df-mod-tab").first().click();
    assert.match(await page.locator(".df-mod-tab small").first().textContent(), /^\d+ kayıt$/);
    assert.ok(await page.locator(".df-empty .df-chip").count() >= 2, "boş durum örnekleri düğme olmalı");

    // 8) Menü: açılır, ekrandan taşmaz, silme onayı ister
    await page.locator(".df-agent-more").first().click();
    const menu = page.locator(".df-agent-menu");
    await menu.waitFor();
    const mb = await menu.boundingBox();
    assert.ok(mb.x >= 0 && mb.x + mb.width <= width + 0.5, `${label}: menü ekrandan taşıyor`);
    assert.deepEqual((await menu.locator("[role=menuitem]").allTextContents()).map((s) => s.trim().split(" ")[0]), ["Yeniden", "Duraklat", "Kopyala", "Sürüm", "Sil"]);
    await page.screenshot({ path: path.join(shots, `menu-${label}.png`) });
    await menu.locator("[role=menuitem].danger").click();
    await menu.locator(".df-confirm").waitFor();
    assert.match(await menu.locator(".df-confirm p").textContent(), /kalıcı olarak silinir/);
    await menu.getByRole("button", { name: "Vazgeç" }).click();
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "detached" });

    // 9) Yatay taşma yok
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 1, `${label}: sayfa yatay taşıyor (${overflow}px)`);

    await page.screenshot({ path: path.join(shots, `sahne-${label}.png`) });
    assert.deepEqual(errors, [], `${label}: sayfa hatası`);
    await context.close();
  }

  // 10) Uçtan uca: yaz → gönder → kayıt yüzeye gelir; kopyala ve sil çalışır (masaüstü)
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await context.addInitScript((t) => { try { localStorage.setItem("gms_tok", JSON.stringify(t)); } catch {} }, token);
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: `window.GMS_CONFIG={api:${JSON.stringify(origin)}};` });
      if (url.pathname.startsWith("/api/")) {
        const r = route.request();
        return route.fulfill({ response: await route.fetch({ url: apiBase + url.pathname + url.search, method: r.method(), headers: r.headers(), postData: r.postDataBuffer() || undefined }) });
      }
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ path: file });
    });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(10000);
    await page.goto(origin + "/#dot-fabrika");
    await page.locator(".df-agent").nth(2).waitFor();
    const before = await page.locator(".df-agent").count();
    await page.locator(".df-composer textarea").fill("Yarın 10:00 finans toplantısı görevini ekle");
    await page.keyboard.press("Enter");
    await page.locator(".df-rec-item.hl").waitFor();
    await page.locator(".df-msg.is-me", { hasText: "finans toplantısı" }).waitFor();

    await page.locator(".df-agent-more").first().click();
    await page.locator(".df-agent-menu [role=menuitem]", { hasText: "Kopyala" }).click();
    await page.locator(".df-agent-name", { hasText: "(kopya)" }).waitFor();
    assert.equal(await page.locator(".df-agent").count(), before + 1);
    const copyCard = page.locator(".df-agent", { hasText: "(kopya)" });
    await copyCard.locator(".df-agent-more").click();
    await page.locator(".df-agent-menu [role=menuitem].danger").click();
    await page.getByRole("button", { name: "Kalıcı olarak sil" }).click();
    await page.locator(".df-agent-name", { hasText: "(kopya)" }).waitFor({ state: "detached" });
    assert.equal(await page.locator(".df-agent").count(), before);

    // Sürüm geçmişi yüzeyi
    await page.locator(".df-agent-more").first().click();
    await page.locator(".df-agent-menu [role=menuitem]", { hasText: "Sürüm geçmişi" }).click();
    await page.locator(".df-surface-title h3", { hasText: "Sürüm geçmişi" }).waitFor();
    await page.screenshot({ path: path.join(shots, "akis-masaustu.png") });

    // v6.115: modülü büyüt → sürüm geçmişinden eski yapıya dön (onaylı); kayıtlar kalır
    await page.locator(".df-composer textarea").fill("Modülü geliştir: termin tarihi alanı ekle");
    await page.keyboard.press("Enter");
    await page.locator(".df-msg.is-dot", { hasText: "sürümüne büyüttüm" }).first().waitFor();
    await page.locator(".df-agent-more").first().click();
    await page.locator(".df-agent-menu [role=menuitem]", { hasText: "Sürüm geçmişi" }).click();
    const back = page.getByRole("button", { name: /modülünü v1 sürümüne döndür$/ }).first();
    await back.click();
    await page.getByRole("alertdialog", { name: "v1 sürümüne dönmeyi onayla" }).getByRole("button", { name: "Dön" }).click();
    await page.locator(".df-ver-row .fs-badge", { hasText: "v3" }).first().waitFor();
    await page.locator(".df-ver-row", { hasText: "v1 sürümüne dönüldü" }).first().waitFor();
    await page.screenshot({ path: path.join(shots, "surum-geri-alma.png") });
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log("v6.112 Dot Fabrikası kabul testi geçti");
} finally {
  await browser.close();
  if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; }
  fs.rmSync(dir, { recursive: true, force: true });
}
