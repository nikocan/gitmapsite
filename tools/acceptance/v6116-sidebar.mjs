// v6.116 Sol menü (tasarım planı F3): 8 px ızgara satır yükseklikleri, durum tek kaynaktan,
// Geçmiş rozetleri ne saydığını yazar, sürüyor = dönen halka, hata = kutusuz ikon,
// kaynak ikonu yerine nokta, + ve sabitle yalnız üzerine gelince, ikonlar 1.75 çizgi.
// GIT8_CDN_DIR=/path/to/vendor [GIT8_SCREEN_DIR=validation/screens/v6116] node tools/acceptance/v6116-sidebar.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8791";
const vendor = process.env.GIT8_CDN_DIR;
if (!vendor) throw new Error("Pinned local React 18.3.1, ReactDOM 18.3.1 and htm 3.1.1 assets are required.");
const shots = process.env.GIT8_SCREEN_DIR;
if (shots) fs.mkdirSync(shots, { recursive: true });
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const apps = [{ id: "a1", title: "Kafe sipariş uygulaması için uzun bir proje adı", url: "https://kafe.example" },
  { id: "a2", title: "Portfolyo", github_repo: "ornek/portfolyo" }, { id: "a3", title: "Koşu takibi" }];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace('if(request.pathname==="/api/apps")return json({apps:[app]});',
    `if(request.pathname==="/api/apps")return json({apps:${JSON.stringify(apps)}});if(request.pathname==="/api/me/sessions")return json({items:[]});if(request.pathname.startsWith("/api/ai/jobs/"))return json({status:"running"});`);
const now = Date.now();
const sessions = [
  { key: "s1", job: "j1", name: "Menü sayfasına ödeme ekle", status: "running", at: now - 60e3, appId: "a1", kind: "dev" },
  { key: "s2", name: "Ana sayfa renklerini sıcak tonlara çek", status: "done", unread: true, at: now - 300e3, appId: "a1", kind: "dev", save: "saved" },
  { key: "s3", name: "Portfolyo galerisi", status: "error", unread: true, note: "Önizleme açılamadı", at: now - 1200e3, appId: "a2", kind: "dev" },
  { key: "s4", name: "Koşu grafiği", status: "done", at: now - 7200e3, appId: "a3", kind: "dev" }];
const cases = [["koyu-hareket", "dark", "no-preference"], ["acik-hareketsiz", "light", "reduce"]];
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const [name, scheme, motion] of cases) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1300 }, colorScheme: scheme, reducedMotion: motion });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 503, json: { error: "fixture" } });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ path: file });
    });
    await context.addInitScript(([list, light]) => {
      if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("gms_sessions:qa-workspace", JSON.stringify(list)); }
      if (light) { localStorage.setItem("gms_workspaceAppearance", JSON.stringify("light")); localStorage.setItem("gms_workspaceAppearanceVersion", "3"); }
    }, [sessions, scheme === "light"]);
    const page = await context.newPage();
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.goto(origin + "/");
    await page.locator(".cc-side .ag-proj-thread").first().waitFor();
    await page.waitForTimeout(800);
    const m = await page.evaluate(() => {
      const side = document.querySelector(".cc-side");
      const h = s => [...side.querySelectorAll(s)].map(e => Math.round(e.getBoundingClientRect().height));
      const op = e => e && +getComputedStyle(e).opacity;
      const hist = side.querySelector(".cc-sess.hist .nav-section-toggle");
      const errHist = side.querySelector(".hist .hrow .h-st.err");
      const node = side.querySelector(".ag-proj-tree-node:last-child > .nav.rec");
      return {
        sw: document.documentElement.scrollWidth, vw: innerWidth,
        proj: h(".ag-proj-tree-node > .nav.rec"), child: h(".ag-proj-thread"),
        histLabel: hist?.getAttribute("aria-label"), counts: [...side.querySelectorAll(".sess-cnt")].map(e => e.textContent.trim()),
        spin: side.querySelectorAll(".sess-spin").length,
        spinAnim: getComputedStyle(side.querySelector(".sess-spin")).animationName,
        errBg: errHist && getComputedStyle(errHist).backgroundColor, errTitle: errHist?.getAttribute("title"),
        src: side.querySelectorAll(".rec-st.rec-src").length, srcIcons: side.querySelectorAll(".rec-st.rec-src svg").length,
        plusOpacity: op(node?.querySelector(".ag-proj-new-thread")),
        childBorder: getComputedStyle(side.querySelector(".ag-proj-tree-children")).borderLeftWidth,
        childTitle: side.querySelector(".ag-proj-thread")?.getAttribute("title"),
        strokes: [...new Set([...document.querySelectorAll("svg.gm-icon:not([data-w])")].map(e => getComputedStyle(e).strokeWidth))]
      };
    });
    assert.ok(m.sw <= m.vw, `${name}: yatay taşma`);
    assert.ok(m.proj.every(x => x === 36), `${name}: proje satırı 36 px ${m.proj}`);
    assert.ok(m.child.every(x => x === 32), `${name}: alt konuşma 32 px ${m.child}`);
    assert.match(m.histLabel, /1 çalışma sürüyor/, `${name}: Geçmiş rozeti ne saydığını söylemeli`);
    assert.deepEqual(m.counts, ["1 sürüyor", "1 yeni"], `${name}: rozet metinleri`);
    assert.ok(m.spin >= 2, `${name}: sürüyor halkası görünmeli`);
    assert.equal(m.spinAnim, motion === "reduce" ? "none" : "sessSpin", `${name}: hareket tercihi`);
    assert.equal(m.errBg, "rgba(0, 0, 0, 0)", `${name}: hata ikonu kutusuz olmalı`);
    assert.equal(m.errTitle, "Tamamlanamadı");
    assert.ok(m.src >= 1 && m.srcIcons === 0, `${name}: kaynak ikonu yerine nokta`);
    assert.equal(m.plusOpacity, 0, `${name}: + düğmesi yalnız üzerine gelince`);
    assert.equal(m.childBorder, "0px", `${name}: alt konuşmalar çizgisiz`);
    assert.match(m.childTitle, /Sürüyor/, `${name}: ipucu durumu da söylemeli`);
    assert.deepEqual(m.strokes, ["1.75px"], `${name}: tek ikon kalınlığı ${m.strokes}`);
    await page.locator(".cc-side .ag-proj-tree-node:last-child > .nav.rec").hover();
    await page.waitForTimeout(300);
    assert.equal(await page.locator(".cc-side .ag-proj-tree-node:last-child .ag-proj-new-thread").evaluate(e => getComputedStyle(e).opacity), "1", `${name}: üzerine gelince + görünür`);
    assert.deepEqual(errors, [], `${name}: sayfa hatası`);
    if (shots) await page.locator(".cc-side").first().screenshot({ path: path.join(shots, "sol-menu-" + name + ".png"), animations: "disabled" });
    console.log("ok", name);
    await context.close();
  }
} finally { await browser.close(); }
