// Ajan operasyon merkezi: model ve sınırlar, saatli görev, düzenleme ve duraklatma.
// Gerçek uygulama yerel HTTP stublarıyla yüklenir; model, tarama ve ajan çalıştırması başlatılmaz.
// NODE_PATH=$CODEX_PRIMARY_RUNTIME_NODE_MODULES GIT8_CDN_DIR=/path/to/react-htm \
// GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v6265.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = path.resolve(fileURLToPath(new URL("../../", import.meta.url)));
const catalog = require(path.join(root, "skills/agent-templates.js"));
const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const vendor = process.env.GIT8_CDN_DIR;
const screens = process.env.GIT8_AGENT_SCREEN_DIR || path.join(root, "validation/screens/v6265");
const user = { id:"qa-agent-operations", email:"agent-operations@example.test", name:"Ajan operasyon testi", credits:100 };
const models = [{id:"qa-default-model", family:"gpt", tier:"hizli", credits:1}, {id:"qa-selected-model", family:"claude", tier:"dengeli", credits:2}];
const target = { id:"qa-site", name:"EczaB2B test sunucusu", method:"agent", agent:{online:true} };
let state, origin;
const clone = value => JSON.parse(JSON.stringify(value));
function resetFixture() {
  const template = catalog.templates.find(t => t.id === "sentinel");
  const config = clone({instructions:template.instructions, tools:template.tools, skills:template.skills, evals:template.evals, allowWrite:template.allowWrite, tier:template.tier, model:"", maxTokens:3000, dailyRuns:10, dailyCredits:30});
  state = {config, version:1, status:"yayinda", assignments:[], saves:[], assigns:[], statuses:[], forbidden:[]};
}
function publicAgent(full = false) {
  const c = state.config;
  return {id:"qa-agent", name:"QA Güvenlik Ajanı", service:"guvenlik", tagline:"Yerel test ajanı", template:"sentinel", version:state.version, status:state.status,
    lint:100, eval:null, tools:c.tools, allowWrite:c.allowWrite, tier:c.tier, model:c.model, maxTokens:c.maxTokens, dailyRuns:c.dailyRuns, dailyCredits:c.dailyCredits,
    skills:c.skills.length, evals:c.evals.length, runs:0, up:0, down:0, sites:state.assignments.length, lastRun:null, today:{runs:2, credits:3, reserved:1}, ...(full ? {config:clone(c)} : {})};
}
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://127.0.0.1");
    const json = (body, status = 200) => { res.writeHead(status, {"Content-Type":"application/json"}); res.end(JSON.stringify(body)); };
    const readBody = async () => { let raw = ""; for await (const chunk of req) raw += chunk; return raw ? JSON.parse(raw) : {}; };
    if (url.pathname === "/config.js") { res.setHeader("Content-Type", "application/javascript"); return res.end("window.GMS_CONFIG={api:location.origin}"); }
    if (url.pathname === "/sw.js") { res.writeHead(404); return res.end(); }
    if (url.pathname === "/api/health") return json({ok:true, ai:true, engine:true, build:version});
    if (["/api/me", "/api/auth/me"].includes(url.pathname)) return json({...user, user});
    if (["/api/models", "/api/ai/models"].includes(url.pathname)) return json({default:models[0].id, platform:models, byok:[], tiers:{hizli:1, dengeli:2}});
    if (url.pathname === "/api/hub/meta") return json({services:catalog.services, tools:catalog.tools, templates:catalog.templates.map(t => ({...t, evals:t.evals.length})), ai:true});
    if (url.pathname === "/api/core/sites") return json({sites:[{...target, url:origin + "/qa-target"}]});
    if (req.method === "POST" && (url.pathname.startsWith("/api/ai/") || /\/api\/(hub\/agents\/[^/]+\/(run|eval|improve)|core\/sites\/[^/]+\/(scan|playbook|tasks|analyze)|agent\/runs)(?:\/|$)/.test(url.pathname))) {
      state.forbidden.push(req.method + " " + url.pathname);
      return json({error:"Kabul testi model veya ajan çalıştırması başlatmamalı."}, 409);
    }
    if (url.pathname === "/api/hub/agents" && req.method === "GET") return json({agents:[publicAgent()], week:{runs:0, avgScore:null}});
    if (url.pathname === "/api/hub/agents/qa-agent") {
      if (req.method === "PUT") {
        const body = await readBody(); state.saves.push(body); state.config = clone(body.config); state.version++;
        return json({version:state.version, lint:{score:100, issues:[]}});
      }
      return json({agent:publicAgent(true), lintIssues:[], runs:[], assignments:state.assignments, versions:[{id:state.version, version:state.version, origin:"elle", lint:100, eval:null, report:null, created:new Date().toISOString()}]});
    }
    if (url.pathname === "/api/hub/agents/qa-agent/assign" && req.method === "POST") {
      const body = await readBody(); state.assigns.push(body);
      state.assignments = [{id:"qa-assignment", siteId:body.siteId, site:target.name, url:origin + "/qa-target", schedule:body.schedule, task:body.task,
        at:body.at || "", timeZone:body.timeZone || "Europe/Istanbul", weekday:body.weekday ?? 1, nextRun:body.schedule === "manuel" ? null : "2026-12-07T06:30:00.000Z", lastRun:null, lastError:null}];
      return json({ok:true});
    }
    if (url.pathname === "/api/hub/agents/qa-agent/status" && req.method === "POST") {
      const body = await readBody(); state.statuses.push(body); state.status = body.status; return json({ok:true});
    }
    if (url.pathname === "/api/hub/runs") return json({runs:[]});
    if (url.pathname === "/api/apps") return json({apps:[]});
    if (url.pathname.startsWith("/api/")) return json({});
    const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname)));
    if (!file.startsWith(root + path.sep) || !fs.statSync(file, {throwIfNoEntry:false})?.isFile()) { res.writeHead(404); return res.end(); }
    const mime = {".html":"text/html;charset=utf-8", ".js":"application/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webp":"image/webp"};
    res.setHeader("Content-Type", mime[path.extname(file)] || "application/octet-stream"); fs.createReadStream(file).pipe(res);
  } catch (error) { res.writeHead(500, {"Content-Type":"application/json"}); res.end(JSON.stringify({error:error.message})); }
});
server.listen(0, "127.0.0.1"); await once(server, "listening");
origin = "http://127.0.0.1:" + server.address().port;
const overflow = async (page, name) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + ": yatay taşma yok");
const mutation = (page, method, endpoint, action) => Promise.all([page.waitForResponse(r => r.request().method() === method && r.url() === origin + endpoint && r.status() === 200), action()]);
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.GIT8_CHROMIUM});
  fs.mkdirSync(screens, {recursive:true});
  for (const [device, viewport, touch] of [["masaustu", {width:1440, height:1000}, false], ["ipad", {width:834, height:1112}, true], ["telefon", {width:390, height:844}, true]]) {
    resetFixture();
    const context = await browser.newContext({viewport, hasTouch:touch, deviceScaleFactor:1});
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if (url.hostname === "unpkg.com") {
        if (!vendor) return route.continue();
        const file = path.join(vendor, path.basename(url.pathname));
        return fs.existsSync(file) ? route.fulfill({path:file, contentType:"application/javascript"}) : route.fulfill({status:404, body:""});
      }
      return route.fulfill({status:200, body:"", contentType:"text/css"});
    });
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(12000); page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(({version}) => {
      if (top !== self) return;
      for (const [key, value] of Object.entries({tok:"local-agentops-fixture", seenVer:version, nrSeen:true, tourDone:true, installSnooze:9e15, cpOpen:false, vbarOff:new Date().toDateString()})) localStorage.setItem("gms_" + key, JSON.stringify(value));
    }, {version});
    await page.goto(origin + "/#ajanlar");
    await page.getByRole("heading", {name:"Ajan operasyon merkezi", exact:true}).waitFor();
    await page.locator(".hub-card").first().click(); await page.locator(".hub-operation").waitFor();
    assert.match(await page.locator(".hub-operation").innerText(), /1 ayrılmış/, device + ": ayrılmış kredi ayrı görünür");
    await page.getByRole("button", {name:"Model ve sınırları düzenle", exact:true}).click();
    await page.getByLabel("Ajan modeli", {exact:true}).selectOption("qa-selected-model");
    await page.getByLabel("Yanıt token sınırı", {exact:true}).fill("1800");
    await page.getByLabel("Günlük çalıştırma sınırı", {exact:true}).fill("7");
    await page.getByLabel("Günlük kredi sınırı", {exact:true}).fill("22");
    await mutation(page, "PUT", "/api/hub/agents/qa-agent", () => page.getByRole("button", {name:"Yeni sürüm olarak kaydet", exact:true}).click());
    await page.getByRole("button", {name:"Değişiklik yok", exact:true}).waitFor();
    assert.equal(state.saves.length, 1, device + ": yapılandırma tek istekte kaydedildi");
    assert.deepEqual([state.config.model, state.config.maxTokens, state.config.dailyRuns, state.config.dailyCredits], ["qa-selected-model", 1800, 7, 22], device + ": seçilen model ve sınırlar PUT ile taşındı");
    await overflow(page, device + " model ayarları");
    await page.locator(".hub-policy").screenshot({path:path.join(screens, device + "-model-sinirlar.png")});

    // Hatalı sınır istemci tarafından durdurulur; kaydedilmiş değer korunur.
    await page.getByLabel("Günlük çalıştırma sınırı", {exact:true}).fill("101");
    assert.equal(await page.getByRole("button", {name:"Yeni sürüm olarak kaydet", exact:true}).isDisabled(), true, device + ": üst sınırı aşan değer kaydedilemez");
    assert.equal(state.saves.length, 1);
    await page.getByRole("button", {name:"Vazgeç", exact:true}).click();
    assert.equal(await page.getByLabel("Günlük çalıştırma sınırı", {exact:true}).inputValue(), "7", device + ": vazgeç kaydedilmiş değeri geri getirdi");

    await page.getByRole("tab", {name:"Görevlendirme", exact:true}).click();
    await page.getByLabel("Görev hedefi", {exact:true}).selectOption(target.id);
    await page.getByLabel("Sıklık", {exact:true}).selectOption("haftalik");
    await page.getByLabel("Görev talimatı", {exact:true}).fill("Sipariş uygulamasının sağlık durumunu ve son hatalarını raporla.");
    await page.getByLabel("Çalışma saati", {exact:true}).fill("09:30");
    await page.getByLabel("Saat dilimi", {exact:true}).fill("Europe/Istanbul");
    await page.getByLabel("Haftanın günü", {exact:true}).selectOption("1");
    await mutation(page, "POST", "/api/hub/agents/qa-agent/assign", () => page.getByRole("button", {name:"Göreve ata", exact:true}).click());
    await page.locator(".hub-assignments li").waitFor();
    assert.deepEqual(state.assigns[0], {siteId:target.id, schedule:"haftalik", task:"Sipariş uygulamasının sağlık durumunu ve son hatalarını raporla.", startNow:false, at:"09:30", timeZone:"Europe/Istanbul", weekday:1}, device + ": saatli görev doğru hedef ve talimatla kaydedildi");
    await page.getByRole("button", {name:target.name + " görevini düzenle", exact:true}).click();
    assert.equal(await page.getByLabel("Çalışma saati", {exact:true}).inputValue(), "09:30", device + ": düzenleme kayıtlı saati açtı");
    await page.getByLabel("Çalışma saati", {exact:true}).fill("10:15");
    await page.getByLabel("Haftanın günü", {exact:true}).selectOption("3");
    await page.getByLabel("Görev talimatı", {exact:true}).fill("Sipariş ve kargo uygulamasının hatalarını kanıtlarıyla raporla.");
    await mutation(page, "POST", "/api/hub/agents/qa-agent/assign", () => page.getByRole("button", {name:"Görevi güncelle", exact:true}).click());
    await page.locator(".hub-assignments").getByText("Sipariş ve kargo uygulamasının hatalarını kanıtlarıyla raporla.", {exact:true}).waitFor();
    assert.equal(state.assignments.length, 1, device + ": aynı hedefte ikinci görev oluşturulmadı");
    assert.deepEqual([state.assigns.length, state.assigns[1].at, state.assigns[1].weekday], [2, "10:15", 3], device + ": görev saati ve günü güncellendi");
    await overflow(page, device + " saatli görev");
    await page.screenshot({path:path.join(screens, device + "-saatli-gorev.png"), fullPage:true});

    await page.reload(); await page.locator(".hub-operation").waitFor();
    assert.match(await page.locator(".hub-operation").innerText(), /qa-selected-model/, device + ": model yeniden yüklemede korundu");
    await mutation(page, "POST", "/api/hub/agents/qa-agent/status", () => page.getByRole("button", {name:"Duraklat", exact:true}).click());
    await page.getByRole("button", {name:"Göreve al", exact:true}).waitFor();
    assert.deepEqual(state.statuses, [{status:"durduruldu"}], device + ": duraklatma doğru statüyü gönderdi");
    assert.equal(await page.getByRole("button", {name:"QA Güvenlik Ajanı çalışsın", exact:true}).isDisabled(), true, device + ": duraklatılmış ajan yeni iş başlatamaz");
    assert.match(await page.locator(".hub-agent").innerText(), /başlamış işi iptal etmez/, device + ": duraklatma ile iptal ayrımı açık");
    await page.locator(".cs-site-head").getByRole("button", {name:"Ajanlar", exact:true}).click(); await page.locator(".hub-card").waitFor();
    assert.match(await page.locator(".hub-card").innerText(), /Duraklatıldı[\s\S]*qa-selected-model/, device + ": listede durum ve seçilen model görünür");
    await overflow(page, device + " ajan listesi");
    await page.screenshot({path:path.join(screens, device + "-operasyon-merkezi.png"), fullPage:true});
    assert.deepEqual(state.forbidden, [], device + ": gerçek model veya ajan çalıştırma isteği yok");
    assert.deepEqual(errors, [], device + ": sayfa hatası yok");
    await context.close();
    console.log("Geçti:", device, "model/sınır kaydı, haftalık görev/düzenleme, duraklatma, taşma ve sayfa hatası kontrolü");
  }
} finally {
  await browser?.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
}
