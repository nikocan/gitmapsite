// GIT8_CDN_DIR=/path/to/pinned-vendor GIT8_CHROMIUM=/path/to/chromium [GIT8_SCREEN_DIR=validation/screens/v9610] node tools/acceptance/v9610-studio-focus.mjs
// v9.61 — Stüdyo tek odak satırı: tek dönen gösterge, değişen tek cümle, "Adımlar" okuyla canlı akış,
// sohbetteki kayıtların sadeliği ve Oti görüşmesinde prompt düğmelerinin tekrar etmemesi.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8791";
const vendor = process.env.GIT8_CDN_DIR;
const output = process.env.GIT8_SCREEN_DIR;
if (!vendor) throw new Error("Pinned React, ReactDOM and htm assets are required");
if (output) fs.mkdirSync(output, { recursive: true });

const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
const version = index.match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace("const clone=v=>", `
      project.msgs[0].content="Eczabirlik için ERP sayfası geliştir.";
      project.msgs[1]={
        id:"done-run",role:"assistant",content:"İlk önizlemeyi hazırladım.",
        log:{kind:"update",start:Date.now()-9000,running:false,secs:9,events:["receiving","styles","preview"],
          out:{first:false},verification:{status:"passed"},res:{patched:2},
          workspace:{label:"Eczabirlik ERP",repo:"Eczabirlik ERP",extra:9},
          activities:[{id:"a:1",tool:"generation",seq:1,status:"completed",text:"Kod alındı."}]}
      };
      project.msgs.push({role:"user",content:"Renkler aynı kalsın."});
      project.msgs.push({id:"stale-run",role:"assistant",content:"",
        log:{kind:"agent",start:Date.now()-60000,running:true,secs:0,workspace:{label:"Eczabirlik ERP"},activities:[]}});
      project.msgs.push({role:"user",content:"Devam et."});
      project.msgs.push({id:"last-run",role:"assistant",content:"Tamamlandı.",
        log:{kind:"update",start:Date.now()-4000,running:false,secs:4,events:["preview"],activities:[]}});
      const clone=v=>`);

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const eq = (a, b, message) => { assert.equal(a, b, message); checks++; };
try {
  for (const [device, width, height] of [["desktop", 1440, 1000], ["phone", 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, screen: { width, height } });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 503, json: { error: "Unexpected network call in local fixture" } });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
        return route.fulfill({ status: 404, body: "" });
      }
      return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(15000);
    await page.goto(origin + "/?show=forma#studio");
    await page.addStyleTag({ content: "#qa-controls{display:none}" });
    await page.locator(".ws-msgs .studio-narrative").first().waitFor();

    // 1) Sohbetteki kayıtlar: dönen halka, aşama çizgisi, akan liste ve tekrar eden depo etiketi yok.
    const chat = await page.evaluate(() => {
      const vis = el => !!(el && el.offsetWidth && el.offsetHeight && getComputedStyle(el).visibility !== "hidden");
      const rows = [...document.querySelectorAll(".ws-msgs .studio-activity")];
      return {
        rows: rows.length,
        rings: [...document.querySelectorAll(".ws-msgs progress.sf-ring")].filter(vis).length,
        steppers: [...document.querySelectorAll(".ws-msgs .sf-stepper")].filter(vis).length,
        tickers: document.querySelectorAll(".ws-msgs .sf-ticker").length,
        repoChips: [...document.querySelectorAll(".ws-msgs .sf-repo-chip")].filter(vis).length,
        staleState: rows.find(r => /adımlara ayır|Adımlara ayır/i.test(r.innerText))?.dataset.workState || "",
        topBar: document.querySelectorAll(".fh.sf-top").length,
        promptChip: document.querySelectorAll(".gm-prompt-live-status").length
      };
    });
    ok(chat.rows >= 3, "sohbette iş kayıtları görünür");
    eq(chat.rings, 0, "sohbette dönen halka yok");
    eq(chat.steppers, 0, "kapalı kayıtta aşama çizgisi yok");
    eq(chat.tickers, 0, "kapalı kayıtta akan liste yok");
    eq(chat.repoChips, 0, "kapalı kayıtta depo etiketi tekrar etmez");
    eq(chat.topBar, 0, "sohbet üstünde sabit iş satırı yok");
    eq(chat.promptChip, 0, "prompt içinde durum çipi yok");
    ok(chat.staleState !== "running", "askıda kalan eski kayıt çalışıyor görünmez");

    // 2) Tek odak satırı: çalışan işi prompt üstünde gösterir.
    await page.evaluate(() => {
      const host = document.createElement("div");
      host.id = "qa-sfx";
      const ws = document.querySelector(".ws-in");
      ws.insertBefore(host, ws.firstChild);
      const base = { kind: "update", running: true, start: Date.now() - 83000, secs: 0, task: "ERP açılış sayfasını geliştir",
        workspace: { label: "Eczabirlik ERP" }, events: ["receiving"],
        activities: [
          { id: "j:1", tool: "read", seq: 1, status: "completed", text: "Referans sayfayı inceledim." },
          { id: "j:2", tool: "skills", seq: 2, status: "completed", text: "Göreve uygun beceriler üretime eklendi." },
          { id: "j:3", tool: "generation", seq: 3, status: "running", text: "Sayfa bölümlerini kodluyorum." }
        ] };
      window.__qaLog = base;
      window.__qaRender = log => ReactDOM.render(html`<${StudioLiveDock} log=${log} state="running" progress="3/5"/>`, host);
      try { localStorage.removeItem("gm:sfx-open"); } catch (e) {}
      window.__qaRender(base);
    });
    const dock = page.locator("#qa-sfx .sfx-dock");
    await dock.waitFor();
    const one = await page.evaluate(() => {
      const vis = el => !!(el && el.offsetWidth && el.offsetHeight);
      return {
        spinners: [...document.querySelectorAll(".sfx-spin, progress.sf-ring")].filter(vis).length,
        text: document.querySelector("#qa-sfx .sfx-swap")?.textContent || "",
        time: document.querySelector("#qa-sfx .sfx-time")?.textContent || "",
        count: document.querySelector("#qa-sfx .sfx-count")?.textContent || "",
        overflow: document.querySelector("#qa-sfx .sfx-line").scrollWidth - document.querySelector("#qa-sfx .sfx-line").clientWidth,
        toggleH: document.querySelector("#qa-sfx .sfx-toggle").getBoundingClientRect().height
      };
    });
    eq(one.spinners, 1, "ekranda tek dönen gösterge var");
    eq(one.text, "Sayfa bölümlerini kodluyorum.", "satır o an yapılan işi söyler");
    eq(one.count, "3/5", "tamamlanan adım sayısı görünür");
    if (device === "desktop") ok(/dk/.test(one.time), "geçen süre canlı yazılır");
    ok(one.overflow <= 1, "satır yatay taşmaz");
    ok(one.toggleH >= 30, "Adımlar düğmesi dokunmaya uygun");
    const toggle = page.locator("#qa-sfx .sfx-toggle");
    eq(await toggle.getAttribute("aria-expanded"), "false", "akış başta kapalı");
    if (output) await page.screenshot({ path: path.join(output, device + "-closed.png") });

    // Cümle değişir: yeni etkinlik gelince satır yeni işi söyler.
    await page.evaluate(() => {
      const next = { ...window.__qaLog, activities: [...window.__qaLog.activities.map(a => ({ ...a, status: "completed" })),
        { id: "j:4", tool: "validation", seq: 4, status: "running", text: "Önizlemeyi kontrol ediyorum." }] };
      window.__qaLog = next;
      window.__qaRender(next);
    });
    eq(await page.locator("#qa-sfx .sfx-swap").textContent(), "Önizlemeyi kontrol ediyorum.", "cümle aynı satırda değişir");

    // Model adı ekrana çıkmaz: kurtarma adımı sade cümleye dönüşür.
    await page.evaluate(() => {
      const next = { ...window.__qaLog, activities: [...window.__qaLog.activities,
        { id: "j:5", tool: "model", seq: 5, status: "running", text: "gpt-5.4-mini boş yanıt döndü (bitiş: length); akıl yürütme bütçesi yanıtı tüketti; aynı model akıl yürütmesiz deneniyor.", detail: "Neon Orkestratör → Hydrogen yazıcı · gpt-5.4-mini" }] };
      window.__qaRender(next);
    });
    const leak = await page.locator("#qa-sfx .sfx-swap").textContent();
    ok(!/gpt|gemini|claude|bitiş|bütçe/i.test(leak), "kurtarma adımında model adı görünmez: " + leak);
    await page.evaluate(() => window.__qaRender(window.__qaLog));

    // Ok: canlı akış açılır, aşamalar ve işlemler görünür.
    await toggle.click();
    eq(await toggle.getAttribute("aria-expanded"), "true", "ok akışı açar");
    const panel = page.locator("#qa-sfx .sfx-panel");
    await panel.waitFor();
    const panelText = await panel.innerText();
    ok(/Anlama/.test(panelText) && /Kayıt/.test(panelText), "aşamalar canlı akışta");
    ok(/Referans sayfayı inceledim/.test(panelText), "işlemler canlı akışta");
    ok(!/Dil Modeli|gpt|gemini|claude|openai|chatgpt/i.test(panelText), "canlı akışta model adı yok");
    eq(await page.evaluate(() => localStorage.getItem("gm:sfx-open")), "1", "açık tercih hatırlanır");
    if (output) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(output, device + "-open.png") }); }
    await toggle.click();
    eq(await panel.count(), 0, "ok akışı kapatır");

    // 3) Oti görüşmesi üstteki çubuktayken prompt düğmeleri tekrar etmez.
    const voice = await page.evaluate(() => {
      window.__gmDotLiveState = { open: true, minimized: true, ready: true, status: "speaking" };
      const host = document.createElement("div");
      document.body.appendChild(host);
      const count = () => ({
        mic: host.querySelectorAll(".composer-mic").length,
        mute: host.querySelectorAll(".gm-prompt-mini-mute").length,
        live: host.querySelectorAll(".gm-prompt-live-dot").length,
        send: host.querySelectorAll(".prompt-submit").length,
        chip: host.querySelectorAll(".gm-prompt-live-status").length
      });
      ReactDOM.render(html`<${PromptControls} mic=${() => {}} disabled=${true} busy=${false} flowChip=${false} liveDocked=${true}/>`, host);
      const docked = count();
      ReactDOM.unmountComponentAtNode(host);
      ReactDOM.render(html`<${PromptControls} mic=${() => {}} disabled=${true} busy=${false}/>`, host);
      const plain = count();
      ReactDOM.unmountComponentAtNode(host);
      ReactDOM.render(html`<${PromptControls} mic=${() => {}} disabled=${true} busy=${true} flowState="working" flowLabel="Çalışıyor" flowChip=${false}/>`, host);
      const busyNoChip = count();
      ReactDOM.unmountComponentAtNode(host);
      host.remove();
      window.__gmDotLiveState = null;
      return { docked, plain, busyNoChip };
    });
    eq(voice.docked.mic + voice.docked.mute + voice.docked.live, 0, "görüşme çubuktayken prompt içinde mikrofon/sessize alma/Canlı tekrar etmez");
    eq(voice.docked.send, 1, "gönder düğmesi yerinde kalır");
    ok(voice.plain.mute === 1 && voice.plain.live === 1, "çubuk yoksa görüşme kontrolleri prompt içinde kalır");
    eq(voice.busyNoChip.chip, 0, "Stüdyo prompt içinde durum çipi göstermez");

    // 4) Süren iş varken yazılan mesaj sohbetin sonunda "Bekliyor · Şimdi gönder" olarak durur.
    // Baloncuk iş yokken hemen gönderildiği için görünüşü sayfa açılırken kaydedilir.
    await page.addInitScript(() => {
      window.__qaQueued = [];
      new MutationObserver(() => {
        const el = document.querySelector(".ws-msgs .gm-queued-msg");
        if (el) window.__qaQueued.push({ text: el.innerText, dock: document.querySelectorAll(".ag-queue-dock").length,
          kbd: el.querySelectorAll("kbd").length, actions: [...el.querySelectorAll("button")].map(b => b.getAttribute("aria-label") || b.textContent.trim()) });
      }).observe(document, { childList: true, subtree: true });
    });
    // Kayıtsız taslağın kimliği açılışta yenilenebilir; sıra anahtarı oturunca yeniden dene.
    let seenAny = false;
    for (let attempt = 0; attempt < 4 && !seenAny; attempt++) {
      await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("gms_studioQueue:")) localStorage.setItem(k, JSON.stringify([{ id: "q1", text: "Butonları yuvarlak yap.", mode: "build", createdAt: Date.now() }])); });
      await page.reload();
      seenAny = await page.waitForFunction(() => window.__qaQueued?.length > 0, null, { timeout: 4000 }).then(() => true, () => false);
    }
    ok(seenAny, "sıradaki mesaj sohbette göründü");
    const seen = await page.evaluate(() => window.__qaQueued[0]);
    ok(/Butonları yuvarlak yap\./.test(seen.text), "sıradaki mesaj baloncukta");
    ok(/Bekliyor/.test(seen.text) && /Şimdi gönder/.test(seen.text), "Bekliyor · Şimdi gönder yazar");
    eq(seen.kbd, 2, "kısayol (⌘/Ctrl + ↵) görünür");
    ok(seen.actions.includes("Mesajı düzenle") && seen.actions.includes("Sıradan kaldır"), "düzenle ve kaldır var");
    eq(seen.dock, 0, "ağır sıra paneli yok");
    // İş yokken sıradaki mesaj kendiliğinden gönderilir ve normal mesaja dönüşür.
    await page.locator(".ws-msgs .gm-queued-msg").waitFor({ state: "detached" });
    await page.locator(".ws-msgs .studio-user-message", { hasText: "Butonları yuvarlak yap." }).first().waitFor({ state: "attached" });
    ok(true, "boşta sıradaki mesaj otomatik gönderilir");

    eq(errors.length, 0, "sayfa hatası yok: " + errors.join(" | "));
    await context.close();
  }
  console.log("v9.61 Stüdyo tek odak kabulü geçti · " + checks + " kontrol");
} finally {
  await browser.close();
}
