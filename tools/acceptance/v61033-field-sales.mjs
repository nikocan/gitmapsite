import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const vendor = process.env.GIT8_CDN_DIR;
assert.ok(vendor, "GIT8_CDN_DIR must contain the pinned React, ReactDOM and htm assets");

const dbDir = mkdtempSync(join(tmpdir(), "gitmapp-ada-kahve-"));
const server = join(root, "server/server.mjs");
const env = {
  PORT: "0", DB_PATH: join(dbDir, "db"), API_URL: "http://127.0.0.1", SITE_URL: "http://127.0.0.1",
  ADMIN_EMAIL: "merkez@example.test", SECRET: randomBytes(32).toString("hex"),
  GITMAPP_FIELD_QUOTE_REVIEW: "1", CORE_FIRST_SCAN_MS: "3600000", FLEET_FIRST_MS: "3600000",
};
let child;
let browser;
try {
  const created = execFileSync(process.execPath, [server, "create-admin"], { env, encoding: "utf8" });
  const adminPassword = created.match(/Şifre: (\S+)/)[1];
  child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  const startup = (await once(child.stdout, "data"))[0].toString();
  const base = "http://127.0.0.1:" + startup.match(/API :(\d+)/)[1];
  const post = async (path, body, token) => {
    const res = await fetch(base + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, 200, path);
    return res.json();
  };
  const admin = await post("/api/auth/login", { email: env.ADMIN_EMAIL, password: adminPassword });
  const repEmail = "saha@example.test";
  const rep = await post("/api/admin/field/reps", { name: "Merve Demo", email: repEmail }, admin.token);
  const saha = await post("/api/auth/login", { email: repEmail, password: rep.generatedPassword });

  browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
  const errors = [];
  async function openWorkspace(token, hash, tablet = false) {
    const context = await browser.newContext({
      viewport: tablet ? { width: 834, height: 1194 } : { width: 1440, height: 900 },
      hasTouch: tablet, isMobile: tablet, reducedMotion: "reduce",
    });
    await context.addInitScript((value) => {
      if (window.top !== window) return;
      localStorage.setItem("gms_tok", JSON.stringify(value));
      localStorage.setItem("gms_seenVer", JSON.stringify("999"));
      localStorage.setItem("gms_vbarOff", JSON.stringify(new Date().toDateString()));
      localStorage.setItem("gms_nrSeen", "true");
      sessionStorage.setItem("gmWelcomeGuest", "1");
    }, token);
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") {
        const name = basename(url.pathname);
        if (["react.production.min.js", "react-dom.production.min.js", "htm.umd.js"].includes(name)) {
          return route.fulfill({ path: join(vendor, name), contentType: "application/javascript" });
        }
      }
      if (url.origin !== base || url.pathname === "/sw.js") return route.abort();
      if (url.pathname.startsWith("/api/")) return route.continue();
      if (url.pathname === "/config.js") {
        return route.fulfill({ contentType: "application/javascript", body: "window.GMS_CONFIG={api:location.origin};" });
      }
      const file = resolve(root, "." + (url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname)));
      const pathFromRoot = file.slice(root.length);
      if (file.startsWith(root) && !pathFromRoot.split(sep).some((part) => part.startsWith("."))
        && statSync(file, { throwIfNoEntry: false })?.isFile()) {
        return route.fulfill({ path: file });
      }
      return route.fulfill({ status: 404, body: "" });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(16000);
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base + "/#" + hash, { waitUntil: "domcontentloaded" });
    return page;
  }

  async function clickAndRead(page, button, path) {
    const [response] = await Promise.all([
      page.waitForResponse((res) => res.request().method() === "POST" && path.test(new URL(res.url()).pathname)),
      button.click(),
    ]);
    const result = await response.json();
    assert.equal(response.status(), 200, JSON.stringify(result.error));
    return result;
  }

  const field = await openWorkspace(saha.token, "saha", true);
  await field.getByRole("button", { name: "Yeni Müşteri", exact: true }).click();
  await field.getByLabel("İşletme / Marka Adı").fill("Ada Kahve");
  await field.getByLabel("Yetkili Ad Soyad").fill("Ece Demir");
  await field.getByLabel("Müşteri İstekleri & Öne Çıkan Özellikler").fill("Dijital menü ve soğuk kahve kataloğu");
  await field.getByRole("button", { name: "Görüşmeyi Başlat ve Canlı Dot’a Geç" }).click();
  await field.getByRole("button", { name: "Hızlı Demo Üret" }).click();
  await field.frameLocator('iframe[title="Müşteri canlı demo önizlemesi"]').getByRole("heading", { name: "Ada Kahve" }).first().waitFor();
  await field.getByRole("button", { name: "Teklif & QR’a Geç" }).click();
  const qr = field.getByRole("button", { name: "Ön Ödeme QR Kodu Oluştur" });
  assert.equal(await qr.isDisabled(), true);
  await field.getByRole("button", { name: "Müşteri kabulünü kaydet" }).click();
  await field.getByText("Merkez onayı bekleniyor.", { exact: true }).waitFor();

  const center = await openWorkspace(admin.token, "saha-merkez");
  await center.getByRole("tab", { name: /Onay & Tahsilat Kuyruğu/ }).click();
  await center.getByRole("button", { name: /Ada Kahve · Sürüm/ }).click();
  await center.frameLocator('iframe[title="Merkez canlı demo önizleme"]').getByRole("heading", { name: "Ada Kahve" }).first().waitFor();
  const review = center.getByRole("region", { name: "Teklif kârlılığı ve merkez kararı" });
  for (const [label, amount] of [["Yapay zekâ", "50"], ["Saha ve yol", "100"], ["Geliştirme", "200"],
    ["Amortisman", "50"], ["Hosting ve lisans", "20"], ["Ödeme gideri", "10"], ["Komisyon", "20"]]) {
    await review.getByLabel(label + " (TL)", { exact: true }).fill(amount);
  }
  await review.getByRole("button", { name: "Bu teklif sürümünü onayla" }).click();
  await review.getByText(/Onaylandı · Maliyet.*450,00.*Marj/).waitFor();
  assert.equal(await center.getByRole("button", { name: "iPad’e Teslime Hazır Gönder" }).isDisabled(), true);

  await qr.click();
  const qrLink = await field.getByRole("link", { name: "Deneme Ödeme Sayfasını Aç" }).getAttribute("href");
  const payment = await field.request.get(base + new URL(qrLink).pathname);
  assert.equal(payment.status(), 200);
  assert.match(await payment.text(), /Gerçek ödeme alınmaz/);
  await field.getByRole("button", { name: "Deneme ön ödemesini bildir" }).click();
  await center.getByRole("button", { name: "Yenile", exact: true }).click();
  await center.getByRole("tab", { name: /Onay & Tahsilat Kuyruğu/ }).click();
  const paid = await clickAndRead(center, center.getByRole("button", { name: "Deneme tahsilatını onayla" }),
    /\/api\/admin\/field\/payments\/[^/]+\/confirm$/);
  assert.equal(paid.deal.stage, "on_odeme_alindi");

  await center.getByRole("tab", { name: /Tüm Fırsatlar/ }).click();
  await center.getByRole("button", { name: /^Ada Kahve/ }).click();
  await center.getByLabel("Canlı ürün adresi").fill("https://ada-kahve.example.test");
  const pushed = await clickAndRead(center, center.getByRole("button", { name: "iPad’e Teslime Hazır Gönder" }),
    /\/api\/admin\/field\/deals\/[^/]+\/push-live$/);
  assert.equal(pushed.deal.stage, "teslim_hazir");
  await field.getByRole("button", { name: /Teslimat & Onay/ }).click();
  await field.getByRole("link", { name: "https://ada-kahve.example.test" }).waitFor();
  const deliveryLabel = field.locator('label[for="dl-code"]');
  const deliveryCode = (await deliveryLabel.textContent()).match(/Kod: (\d{6})/)[1];
  await field.getByRole("button", { name: "Müşteri Sunum Modu" }).click();
  assert.doesNotMatch(await deliveryLabel.textContent(), /Kod:/);
  await field.getByLabel("6 Haneli Dijital Teslim Kodu").fill(deliveryCode);
  await field.getByRole("button", { name: "Teslimatı Dijital Onayla ve Faturalandırmaya Geç" }).click();
  await field.getByRole("region", { name: "Faturalandırma ve Yerinde Bakiye QR" }).waitFor();
  await field.getByRole("button", { name: /Teslimat & Onay/ }).click();
  await field.getByText(/Teslimat Onaylandı.*Ece Demir/).waitFor();
  assert.equal(await field.locator(".fs-wrap").evaluate((element) => element.scrollWidth <= element.clientWidth), true);
  assert.deepEqual(errors, []);
  console.log("Ada Kahve · tablet Chromium ve masaüstü · görüşme, demo, teklif, merkez, deneme QR ve dijital teslim geçti");
} finally {
  await browser?.close();
  if (child && child.exitCode === null && child.signalCode === null) {
    const stopped = once(child, "exit");
    child.kill();
    await stopped;
  }
  rmSync(dbDir, { recursive: true, force: true });
}
