// v9.11.0 — Oti kişilik/sessiz kip, dal & PR ilişkileri, Liquid Glass menü, canlı renk geçişli metin ve Stüdyo ilham galerisi
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { registerVersions, analyzeLocalBranchRelations } from "./version-control.mjs";
import {
  buildDotSystemContext,
  buildDotSovereignPrompt,
  detectBrevityPreference,
  listOpenDevelopments,
  OTI_LEADERSHIP_CONDUCT,
  parseSovereignReply
} from "./dot-brain.mjs";
import { registerDot } from "./dot.mjs";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));

const BASE_HTML = [
  "<!doctype html><html><head><title>Klinik</title></head><body>",
  "<header><h1>Klinik</h1></header>",
  "<section id=randevu><p>Randevu al</p></section>",
  "<section id=odeme><p>Ödeme adımı</p></section>",
  "<footer><small>2026</small></footer>",
  "<p>" + "x".repeat(160) + "</p>",
  "</body></html>"
].join("\n");

function setupDbFixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, email_verified INT, github_token TEXT, github_login TEXT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE agent_projects(id TEXT PRIMARY KEY, title TEXT, repo TEXT);
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, html TEXT, status TEXT, github_repo TEXT, updated TEXT);
    CREATE TABLE jobs(id TEXT PRIMARY KEY, app_id TEXT, status TEXT, kind TEXT, label TEXT, owner_id TEXT, updated TEXT);
    CREATE TABLE user_keys(user_id TEXT, provider TEXT, enc TEXT, PRIMARY KEY(user_id, provider));
    CREATE TABLE hostinger_deploy_runs(user_id TEXT, domain TEXT, status TEXT, live_url TEXT, error TEXT, created TEXT, finished TEXT);
  `);

  db.prepare("INSERT INTO users VALUES(?,?,?,?,?)").run("user-a", "a@example.test", 1, null, null);
  db.prepare("INSERT INTO users VALUES(?,?,?,?,?)").run("user-b", "b@example.test", 1, null, null);
  db.prepare("INSERT INTO users VALUES(?,?,?,?,?)").run("admin-1", "admin@example.test", 1, null, null);
  db.prepare("INSERT INTO apps VALUES(?,?,?,?,?,?,?)").run("app-a", "user-a", "Klinik Portal", BASE_HTML, "draft", null, "2026-12-17T10:00:00Z");
  db.prepare("INSERT INTO apps VALUES(?,?,?,?,?,?,?)").run("app-b", "user-b", "Restoran", BASE_HTML, "draft", null, "2026-12-17T09:00:00Z");
  db.prepare("INSERT INTO agent_projects VALUES(?,?,?)").run("ag-1", "Gitmapp", "nikocan/gitmapsite");

  const routes = new Map();
  const need = (cond, code, msg) => {
    if (!cond) throw Object.assign(new Error(msg), { code, status: code });
  };
  const vc = registerVersions({
    db,
    ghApi: () => { throw new Error("GitHub beklenmiyordu"); },
    need,
    slugify: () => "klinik",
    route: (m, p, fn) => routes.set(m + " " + p, fn),
    ownApp: (user, id) => {
      const app = db.prepare("SELECT * FROM apps WHERE id=?").get(id);
      need(app && app.owner_id === user?.id, 403, "Erişim yok");
      return app;
    },
    userById: id => db.prepare("SELECT * FROM users WHERE id=?").get(id)
  });

  const userA = { id: "user-a", email: "a@example.test", email_verified: 1 };
  const userB = { id: "user-b", email: "b@example.test", email_verified: 1 };
  const admin = { id: "admin-1", email: "admin@example.test", email_verified: 1 };
  const runVc = (method, path, body = {}, user = userA, appId = "app-a") => {
    const url = new URL("https://x.test/api/apps/" + appId + "/git" + path);
    const key = method + " /api/apps/:id/git" + url.pathname.replace(/^.*\/git/, "").replace(/\/pulls\/\d+/, "/pulls/:num");
    return routes.get(key)({ params: { id: appId }, url, body, user });
  };

  return { db, vc, routes, need, userA, userB, admin, runVc };
}

test("v9.11.0: analyzeLocalBranchRelations üst üste dalları, sembol bağımlılığını, çakışmaları, birleştirme sırasını ve boş dalları raporlar", async (t) => {
  const { db, runVc } = setupDbFixture(t);
  await runVc("GET", "");
  const mainHead = (await runVc("GET", "/branch?name=main")).head;

  // 1) kapora dalı: <b id="kapora"> ve hesaplaKapora() ekler, PR #1 açar
  await runVc("POST", "/branches", { name: "kapora", base: "main", head: mainHead });
  const kaporaHtml = BASE_HTML.replace(
    "<p>Randevu al</p>",
    "<p>Randevu al</p>\n<p>Kapora: <b id=\"kapora\">250 TL</b></p>\n<script>function hesaplaKapora(){return 250;}</script>"
  );
  const kaporaCommit = await runVc("POST", "/commits", { name: "kapora", head: mainHead, message: "Randevuya kapora ekle", html: kaporaHtml });
  await runVc("POST", "/pulls", { head: "kapora", base: "main", title: "Kapora ekle" });

  // 2) stacked-alt dalı: kapora dalının üzerine kurulu (stacked PR #2 -> kapora)
  await runVc("POST", "/branches", { name: "stacked-alt", base: "kapora", head: kaporaCommit.head });
  const stackedHtml = kaporaHtml.replace("<footer><small>2026</small></footer>", "<footer><small>2026 · Kampanya</small></footer>");
  await runVc("POST", "/commits", { name: "stacked-alt", head: kaporaCommit.head, message: "Kapora altına kampanya notu ekle", html: stackedHtml });
  await runVc("POST", "/pulls", { head: "stacked-alt", base: "kapora", title: "Kampanya notu" });

  // 3) odeme dalı: main'den ayrılır ama kapora'nın eklediği hesaplaKapora() işlevini kullanır (sembol bağımlılığı)
  await runVc("POST", "/branches", { name: "odeme", base: "main", head: mainHead });
  const odemeHtml = BASE_HTML.replace("<p>Ödeme adımı</p>", "<p>Ödeme adımı</p>\n<script>const tutar=hesaplaKapora();</script>");
  await runVc("POST", "/commits", { name: "odeme", head: mainHead, message: "Ödeme tutarını kaporaya bağla", html: odemeHtml });
  await runVc("POST", "/pulls", { head: "odeme", base: "main", title: "Ödeme bağlantısı" });

  // 4) cakisma dalı: main'den ayrılıp aynı Randevu satırını değiştirir -> kapora ile çakışır
  await runVc("POST", "/branches", { name: "cakisma", base: "main", head: mainHead });
  const clashHtml = BASE_HTML.replace("<p>Randevu al</p>", "<p>Online muayene kaydı aç</p>");
  await runVc("POST", "/commits", { name: "cakisma", head: mainHead, message: "Randevu metnini değiştir", html: clashHtml });

  // 5) bos-dal: main ile aynı, henüz yeni commit yok
  await runVc("POST", "/branches", { name: "bos-dal", base: "main", head: mainHead });

  const analysis = analyzeLocalBranchRelations(db, "app-a");
  assert.equal(analysis.into, "main");
  assert.ok(analysis.stacked.some(s => s.baseBranch === "kapora" && s.childBranch === "stacked-alt"), "kapora -> stacked-alt stacked tespit edilmeli");
  assert.ok(analysis.relations.some(r => r.provider === "kapora" && r.user === "odeme"), "odeme'nin kapora sembol bağımlılığı yakalanmalı");
  assert.ok(analysis.conflicts.some(c => (c.a === "kapora" && c.b === "cakisma") || (c.a === "cakisma" && c.b === "kapora")), "kapora ve cakisma çakışması yakalanmalı");
  assert.ok(analysis.syncedBranches.some(s => s.branch === "bos-dal" && s.ahead === 0), "bos-dal syncedBranches içinde raporlanmalı");
  assert.ok(!analysis.works.some(w => w.branch === "bos-dal"), "boş dal ilerideki çalışmalara girmemeli");

  const orderNames = analysis.mergeOrder.map(m => m.branch);
  const idxKapora = orderNames.indexOf("kapora");
  const idxStacked = orderNames.indexOf("stacked-alt");
  const idxOdeme = orderNames.indexOf("odeme");
  assert.ok(idxKapora >= 0 && idxStacked > idxKapora && idxOdeme > idxKapora, "Birleştirme sırasında kapora hem stacked-alt hem odeme'den önce gelmeli");
  assert.ok(analysis.summaryLines.length >= 2);
});

test("v9.11.0: listOpenDevelopments prRelations döndürür, kullanıcıları izole eder ve /api/dot/apps/:appId/branches ilişki analizi + auth uygular", async (t) => {
  const { db, routes, need, userA, userB, admin, runVc } = setupDbFixture(t);
  await runVc("GET", "");
  const mainHead = (await runVc("GET", "/branch?name=main")).head;
  await runVc("POST", "/branches", { name: "kapora", base: "main", head: mainHead });
  const c1 = await runVc("POST", "/commits", {
    name: "kapora", head: mainHead, message: "Kapora",
    html: BASE_HTML.replace("<p>Randevu al</p>", "<p>Randevu al</p>\n<script>function hesaplaKapora(){return 250;}</script>")
  });
  await runVc("POST", "/pulls", { head: "kapora", base: "main", title: "Kapora PR" });

  await runVc("POST", "/branches", { name: "stacked-alt", base: "kapora", head: c1.head });
  await runVc("POST", "/commits", {
    name: "stacked-alt", head: c1.head, message: "Kampanya",
    html: BASE_HTML.replace("<p>Randevu al</p>", "<p>Randevu al</p>\n<script>function hesaplaKapora(){return 250;}</script>").replace("<footer><small>2026</small></footer>", "<footer><small>2026+</small></footer>")
  });
  await runVc("POST", "/pulls", { head: "stacked-alt", base: "kapora", title: "Stacked PR" });

  await runVc("POST", "/branches", { name: "odeme", base: "main", head: mainHead });
  await runVc("POST", "/commits", {
    name: "odeme", head: mainHead, message: "Ödeme",
    html: BASE_HTML.replace("<p>Ödeme adımı</p>", "<p>Ödeme adımı</p>\n<script>const x=hesaplaKapora();</script>")
  });
  await runVc("POST", "/pulls", { head: "odeme", base: "main", title: "Ödeme PR" });

  // B kullanıcısının projesi için de ayrı bir dal/PR oluşturalım -> izolasyon testi
  await runVc("GET", "", {}, userB, "app-b");
  const mainB = (await runVc("GET", "/branch?name=main", {}, userB, "app-b")).head;
  await runVc("POST", "/branches", { name: "menu-v2", base: "main", head: mainB }, userB, "app-b");

  const devsA = listOpenDevelopments(db, userA, { adminMode: false });
  assert.ok(devsA.prRelations, "prRelations dönmeli");
  assert.ok(devsA.prRelations.stackedCount >= 1, "stackedCount >= 1 olmalı");
  assert.ok(devsA.prRelations.dependencyCount >= 1, "dependencyCount >= 1 olmalı");
  assert.ok(devsA.prRelations.byApp.every(x => x.appId === "app-a"), "Kullanıcı yalnız kendi uygulama ilişkilerini görmeli");
  assert.equal(devsA.summary.activeCount, devsA.activeJobs.length + devsA.openPulls.length + devsA.activeBranches.length + devsA.agentSessions.length);

  const devsB = listOpenDevelopments(db, userB, { adminMode: false });
  assert.ok(devsB.prRelations.byApp.every(x => x.appId === "app-b"), "User B User A ilişkilerini görememeli");

  // Yöneticiye birden fazla paralel Kod Ajanı oturumunda crossSessionNotes üretimi
  registerDot({
    db,
    need,
    route: (m, p, fn) => routes.set(m + " " + p, fn),
    keys: () => ["test-key"],
    model: () => "gpt-realtime-2.1",
    interval: 0,
    isAdmin: u => u?.id === "admin-1",
    encKey: v => "e:" + v,
    decKey: v => v.slice(2),
    chatDot: async () => '{"reply":"Tamam.","tone":"aciklayici"}',
    fetchImpl: async () => new Response("", { status: 200 }),
    codeAgent: {
      project: () => ({ id: "ag-1", title: "Gitmapp", repo: "nikocan/gitmapsite" }),
      sessions: {
        create() { return {}; },
        message() { return {}; },
        view() { return null; },
        answer() {},
        stop() {},
        list() {
          return [
            { id: "s1", projectId: "ag-1", projectTitle: "Gitmapp", repo: "nikocan/gitmapsite", branch: "feat/a", prNumber: 12, status: "running", title: "A" },
            { id: "s2", projectId: "ag-1", projectTitle: "Gitmapp", repo: "nikocan/gitmapsite", branch: "feat/b", prNumber: 13, status: "running", title: "B" }
          ];
        }
      }
    },
    userPrefix: "/api/dot"
  });

  // Yönetici için crossSessionNotes doğrulaması
  const adminDevs = listOpenDevelopments(db, admin, { adminMode: true });
  // codeAgent sessions tablosu yok ama branch route'unda auth + relations test edelim
  assert.ok(adminDevs.prRelations);

  const branchesHandler = routes.get("GET /api/dot/apps/:appId/branches");
  assert.equal(typeof branchesHandler, "function");

  await assert.rejects(async () => branchesHandler({ user: null, params: { appId: "app-a" }, url: new URL("http://localhost/") }), e => e.code === 401);
  await assert.rejects(async () => branchesHandler({ user: userB, params: { appId: "app-a" }, url: new URL("http://localhost/") }), e => e.code === 403);

  const brRes = await branchesHandler({ user: userA, params: { appId: "app-a" }, url: new URL("http://localhost/?source=gitmapp") });
  assert.equal(brRes.app.id, "app-a");
  assert.ok(brRes.stacked.some(s => s.baseBranch === "kapora" && s.childBranch === "stacked-alt"));
  assert.ok(brRes.relations.some(r => r.provider === "kapora" && r.user === "odeme"));
  assert.ok(Array.isArray(brRes.mergeOrder) && brRes.mergeOrder.length >= 2);
  assert.ok(Array.isArray(brRes.relationSummary) && brRes.relationSummary.length >= 1);
  assert.ok(brRes.recommendations.some(r => r.kind === "merge_order"), "Birleştirme sırası önerisi üretilmeli");
});

test("v9.11.0: detectBrevityPreference, OTI_LEADERSHIP_CONDUCT, sessiz kip talimatı ve suggestion bastırma", () => {
  assert.deepEqual(detectBrevityPreference("sus ve sadece yap"), { mode: "brief", quietRequested: true });
  assert.deepEqual(detectBrevityPreference("kısa tut lütfen"), { mode: "brief", quietRequested: true });
  assert.deepEqual(detectBrevityPreference("sözünü tut"), { mode: "brief", quietRequested: true });
  assert.deepEqual(detectBrevityPreference("bunun devamını getir", [{ role: "user", content: "bundan sonra uzatma" }]), { mode: "brief", quietRequested: true });
  assert.deepEqual(detectBrevityPreference("neden ayrı dal açtın, mantığı ne?"), { mode: "teach", quietRequested: false });
  assert.deepEqual(detectBrevityPreference("yeni bir ekran planlayalım"), { mode: "balanced", quietRequested: false });

  assert.ok(OTI_LEADERSHIP_CONDUCT.length >= 5);
  assert.ok(OTI_LEADERSHIP_CONDUCT.some(line => /Patron kullanıcıdır/.test(line)));
  assert.ok(OTI_LEADERSHIP_CONDUCT.some(line => /susmasını bil|sözünü/.test(line)));
  assert.ok(OTI_LEADERSHIP_CONDUCT.some(line => /İnceden öğret/.test(line)));
  assert.ok(OTI_LEADERSHIP_CONDUCT.some(line => /Dal ve PR ilişkilerini/.test(line)));

  const briefPrompt = buildDotSovereignPrompt({
    channel: "text",
    timing: "2026-12-17",
    context: {
      role: "user",
      workspaceMode: "musteri",
      communicationMode: { mode: "brief", quietRequested: true },
      capabilities: { activeBranchRelations: { stacked: [{ baseBranch: "kapora", childBranch: "odeme" }], relations: [], conflicts: [], mergeOrder: [] } }
    }
  });
  assert.match(briefPrompt, /SESSİZ \/ KISA KİP ETKİN/);
  assert.match(briefPrompt, /Patron kullanıcıdır/);

  const balancedPrompt = buildDotSovereignPrompt({
    channel: "text",
    timing: "2026-12-17",
    context: {
      role: "user",
      workspaceMode: "musteri",
      communicationMode: { mode: "balanced", quietRequested: false },
      capabilities: {}
    }
  });
  assert.doesNotMatch(balancedPrompt, /SESSİZ \/ KISA KİP ETKİN/);

  const quietParsed = parseSovereignReply(
    JSON.stringify({ reply: "Kapora dalı güncellendi.", tone: "aciklayici", suggestions: ["Detayları aç", "Sonraki adım"] }),
    { allowWorkspace: true, canWork: true, briefMode: true }
  );
  assert.equal(quietParsed.text, "Kapora dalı güncellendi.");
  assert.equal(quietParsed.suggestions, undefined, "Sessiz kipte öneri çipleri bastırılmalı");

  const normalParsed = parseSovereignReply(
    JSON.stringify({ reply: "Kapora dalı güncellendi.", tone: "aciklayici", suggestions: ["Önizlemeyi aç"] }),
    { allowWorkspace: true, canWork: true, briefMode: false }
  );
  assert.deepEqual(normalParsed.suggestions, ["Önizlemeyi aç"]);
});

test("v9.11.0: ön yüz sözleşmeleri, ilham görselleri disk doğrulaması, Liquid Glass, renk geçişli canlı metin ve K2b koruması", () => {
  const indexHtml = readFileSync(join(rootDir, "index.html"), "utf8");
  const catalogJs = readFileSync(join(rootDir, "spectrum/seven-catalog.js"), "utf8");
  const studioJs = readFileSync(join(rootDir, "spectrum/seven-studio.js"), "utf8");
  const pagesJs = readFileSync(join(rootDir, "spectrum/seven-pages.js"), "utf8");
  const dotJs = readFileSync(join(rootDir, "spectrum/dot.js"), "utf8");
  const otiCss = readFileSync(join(rootDir, "spectrum/oti.css"), "utf8");
  const dotCss = readFileSync(join(rootDir, "spectrum/dot.css"), "utf8");

  // Sürüm (>= 9.11.0), changelog ve >= 9.11.0 önbellek kırıcıları
  const verMatch = indexHtml.match(/const VERSION="(\d+)\.(\d+)\.(\d+)";/);
  assert.ok(verMatch, "index.html içinde semver VERSION bulunmalı");
  const [, maj, min] = verMatch.map(Number);
  assert.ok(maj > 9 || (maj === 9 && min >= 11), `VERSION >= 9.11.0 olmalı (bulunan: ${verMatch[1]}.${verMatch[2]}.${verMatch[3]})`);
  assert.match(indexHtml, /\{v:"9\.11\.0",date:"2026-12-17",items:\[/);
  for (const asset of ["dot.css", "dot-stage.css", "dot.js", "assistant-chat.css", "oti.css", "seven-studio.js", "seven-catalog.js", "seven-pages.js"]) {
    assert.match(indexHtml, new RegExp(`${asset.replace(".", "\\.")}\\?v=(?:9\\.(?:1[1-9]|[2-9]\\d)|[1-9]\\d+\\.\\d+)\\.\\d+`), `${asset} ?v>=9.11.0 index.html içinde bulunmalı`);
  }

  // Sol menü Liquid Glass + scroll glow + canlı metin
  assert.ok(indexHtml.includes('data-scrolled=${threadScrolled?"true":"false"}'));
  assert.ok(indexHtml.includes("gm-live-text is-"));
  assert.ok(dotJs.includes('data-scrolled=${railScrolled ? "true" : "false"}'));
  assert.ok(dotJs.includes('<div class="oti-rail-foot">'));
  assert.ok(dotJs.includes("gm-live-text is-running"));
  assert.ok(!pagesJs.includes("ag-ready-strip"));
  assert.ok(otiCss.includes(".gm-live-text"));
  assert.ok(otiCss.includes("@keyframes gmLiveTextFlow"));
  assert.ok(otiCss.includes('[data-scrolled="true"] .thread-foot .thread-create'));
  assert.ok(otiCss.includes('[data-scrolled="true"] button.oti-create'));
  assert.ok(otiCss.includes("backdrop-filter:blur("));

  // Birincil düğme koyu hover hatası, önizleme boyutu, yerel PR düğmesi ve PR & Dal İlişkileri
  assert.ok(dotCss.includes(".gm-dot-b:not(.is-pri):hover:not(:disabled)"));
  assert.ok(dotCss.includes(".gm-dot-preview-frame.is-tall"));
  assert.ok(dotCss.includes(".gm-dot-pill.is-pr"));
  assert.ok(dotJs.includes("PR & Dal İlişkileri"));
  assert.ok(dotJs.includes("main ile aynı · henüz yeni değişiklik yok"));
  assert.ok(dotJs.includes('const cleanPrompt = tpl.workflow && !tpl.prompt ? "" : (tpl.prompt || tpl.desc || tpl.name);'));
  assert.ok(dotJs.includes('studioBridge.startNew({ prompt: cleanPrompt, kind: tpl.kind || "app", template: tpl.id })'));

  // K2b kuralı: kabuk CSS/JS içinde >= 2px sol çerçeve çizgisi yok
  for (const [label, src] of [["oti.css", otiCss], ["dot.css", dotCss]]) {
    assert.doesNotMatch(src, /border-(?:left|inline-start)\s*:\s*(?:[2-9]|\d{2,})px/i, `${label} içinde K2b ihlali olmamalı`);
  }

  // STUDIO_INSPIRATION_CARDS: her türde 6 kart + her görsel dosya diskte var
  const match = catalogJs.match(/const STUDIO_INSPIRATION_CARDS=(\{[\s\S]*?\n\});/);
  assert.ok(match, "STUDIO_INSPIRATION_CARDS catalog.js içinde bulunmalı");
  const cards = new Function(`return ${match[1]}`)();
  for (const kind of ["site", "app", "game"]) {
    assert.equal(cards[kind]?.length, 6, `${kind} kategorisinde 6 ilham kartı olmalı`);
    for (const card of cards[kind]) {
      const imgPath = join(rootDir, card.img);
      assert.ok(existsSync(imgPath), `İlham görseli diskte bulunmalı: ${card.img}`);
      assert.ok(statSync(imgPath).size > 1024, `İlham görseli boş olmamalı: ${card.img}`);
      assert.ok(card.prompt && card.prompt.length >= 40, `İlham istemi anlamlı olmalı: ${card.id}`);
    }
  }
  assert.ok(dotJs.includes("window.GitmappInspiration?.InspirationCarousel"));
});

const qaChrome = process.env.GIT8_CHROMIUM || ["/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);
test("v9.11.0 Chrome E2E: Stüdyo/Oti ilham görselleri, Liquid Glass kaydırma parlaması, canlı dal shimmering ve Dallar PR ilişkileri", { skip: !qaChrome, timeout: 120000 }, async (t) => {
  const pageHtml = readFileSync(join(rootDir, "index.html"), "utf8");
  const baseFixture = readFileSync(join(rootDir, "tools/acceptance/v6280-fixture.js"), "utf8")
    .replace("6.28.0", pageHtml.match(/const VERSION="([^"]+)"/)[1]);
  const qaExt = `
  (function(){
    const sessions = [
      { key: "s-live-kapora", title: "Klinik Kapora Modülü", kind: "site", appId: "saved-app", git: { name: "feat/kapora", source: "gitmapp" }, at: Date.now() },
      ...Array.from({ length: 18 }, (_, i) => ({
        key: "s-hist-" + (i + 1),
        title: "Çalışma Oturumu " + (i + 1),
        kind: i % 2 ? "app" : "site",
        at: Date.now() - (i + 1) * 60000
      }))
    ];
    localStorage.setItem("gms_sessions:qa-workspace", JSON.stringify(sessions));
    localStorage.setItem("gms_sessions:guest", JSON.stringify(sessions));
    localStorage.removeItem("gms_studio:qa-workspace");
    localStorage.setItem("gms_studioPrefs", JSON.stringify({ mode: "hizli", autoMode: false, kind: "app" }));
    sessionStorage.setItem("gmWelcomeGuest", "1");
    const origFetch = window.fetch.bind(window);
    const jsonRes = (data, status = 200) => Promise.resolve(new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } }));
    window.fetch = async (input, options = {}) => {
      const u = new URL(typeof input === "string" ? input : input.url, location.href);
      if (u.pathname === "/api/me/open-developments") {
        return jsonRes({
          activeJobs: [],
          openPulls: [{ appId: "saved-app", appTitle: "Forma mağaza", number: 1, head: "kapora", base: "main", title: "Kapora modülü" }],
          activeBranches: [{ appId: "saved-app", appTitle: "Forma mağaza", branch: "odeme" }],
          recentCommits: [],
          agentSessions: [],
          prRelations: { stackedCount: 1, dependencyCount: 1, conflictCount: 1, crossSessionNotes: [], byApp: [], summary: ["kapora önce birleşmeli"] },
          summary: { activeCount: 2, runningJobs: 0, openPulls: 1, activeBranches: 1, recentCommits: 0, agentSessions: 0 }
        });
      }
      if (/^\\/api\\/(?:admin\\/)?dot\\/apps\\/[^/]+\\/branches$/.test(u.pathname)) {
        return jsonRes({
          app: { id: "saved-app", title: "Forma mağaza", status: "draft", githubRepo: null },
          source: "gitmapp",
          defaultBranch: "main",
          branches: [
            { name: "main", isDefault: true, ahead: 0, behind: 0, pr: null, lastCommit: { message: "İlk sürüm" } },
            { name: "kapora", isDefault: false, ahead: 2, behind: 0, pr: { number: 1, state: "open", title: "Kapora ekle", url: null }, lastCommit: { message: "Kapora tutarı" } },
            { name: "odeme", isDefault: false, ahead: 1, behind: 0, pr: { number: 2, state: "open", title: "Ödeme bağlantısı", url: null }, lastCommit: { message: "Ödeme adımı" } },
            { name: "bos-dal", isDefault: false, ahead: 0, behind: 0, pr: null, lastCommit: null }
          ],
          pulls: [
            { number: 1, head: "kapora", base: "main", title: "Kapora ekle", state: "open", url: null },
            { number: 2, head: "odeme", base: "kapora", title: "Ödeme bağlantısı", state: "open", url: null }
          ],
          stacked: [{ baseBranch: "kapora", basePr: 1, childBranch: "odeme", childPr: 2, reason: "PR #2 (odeme), PR #1 (kapora) üzerine kurulu." }],
          relations: [{ provider: "kapora", user: "odeme", reason: "Ödeme çalışması kapora öğesini kullanıyor." }],
          conflicts: [{ a: "kapora", b: "odeme", reason: "Her iki dal aynı başlığı güncelliyor." }],
          mergeOrder: [
            { branch: "kapora", prNumber: 1, ahead: 2, behind: 0, ready: true },
            { branch: "odeme", prNumber: 2, ahead: 1, behind: 0, ready: false }
          ],
          relationSummary: ["Önce PR #1 (kapora) birleşmeli."],
          recommendations: [{ kind: "merge_order", branches: ["kapora", "odeme"], into: "main", label: "Birleştirme sırası: önce PR #1", summary: "kapora → odeme sırasıyla birleşmeli." }]
        });
      }
      if (/^\\/api\\/apps\\/[^/]+\\/git\\/merge-preview$/.test(u.pathname)) {
        return jsonRes({ ok: true, conflicts: [], html: "<!doctype html><html><body style='margin:0;padding:16px;font:16px system-ui'><h1>Birleşik Önizleme</h1><p>Temiz birleşme hazır.</p></body></html>", branches: [{ name: "kapora", head: "sha-kapora" }] });
      }
      return origFetch(input, options);
    };
  })();`;

  const rootHTML = pageHtml.replace(/<link[^>]+fonts\.(googleapis|gstatic)[^>]+>/g, "");
  const mime = { ".jpg": "image/jpeg", ".css": "text/css", ".js": "application/javascript", ".html": "text/html", ".webp": "image/webp", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };
  const web = createServer((req, res) => {
    try {
      const p = new URL(req.url, "http://localhost").pathname;
      const file = resolve(rootDir, "." + p);
      if ((p !== "/" && !file.startsWith(rootDir)) || p === "/sw.js") throw Error("forbidden");
      const body = p === "/" ? rootHTML : p === "/config.js" ? baseFixture + qaExt : readFileSync(file);
      res.writeHead(200, { "Content-Type": p === "/" ? "text/html; charset=utf-8" : (mime[extname(file)] || "application/octet-stream"), "Cache-Control": "no-store" });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  web.listen(0, "127.0.0.1");
  await once(web, "listening");

  const profile = mkdtempSync(join(tmpdir(), "gm-v990-chrome-"));
  const proc = spawn(qaChrome, [
    "--headless=new", "--disable-dev-shm-usage", "--disable-gpu",
    "--no-first-run", "--no-default-browser-check",
    "--user-data-dir=" + profile, "--remote-debugging-port=0", "about:blank"
  ], { stdio: ["ignore", "ignore", "pipe"] });
  const cleanupBrowser = async (wsRef) => {
    try { wsRef?.close?.(); } catch { }
    try { proc.kill("SIGTERM"); } catch { }
    web.closeAllConnections?.();
    web.close();
    await Promise.race([once(proc, "exit"), wait(800)]);
    if (proc.exitCode === null) {
      try { proc.kill("SIGKILL"); } catch { }
      await Promise.race([once(proc, "exit"), wait(500)]);
    }
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch { }
  };
  let wsRef = null;
  t.after(() => cleanupBrowser(wsRef));

  let devPort;
  for (let i = 0; i < 200 && !devPort && proc.exitCode === null; i++) {
    await wait(100);
    try { devPort = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]); } catch { }
  }
  assert.ok(devPort, "Chromium başlatılmalı");
  const tabs = await (await fetch("http://127.0.0.1:" + devPort + "/json/list")).json();
  const ws = new WebSocket(tabs.find(tb => tb.type === "page").webSocketDebuggerUrl);
  wsRef = ws;
  await once(ws, "open");
  const pending = new Map();
  const pageErrors = [];
  let seq = 0;
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.method === "Runtime.exceptionThrown") {
      pageErrors.push(m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text || "Runtime exception");
    }
    if (pending.has(m.id)) {
      const cb = pending.get(m.id);
      pending.delete(m.id);
      cb(m);
    }
  };
  const cdp = (method, params = {}) => new Promise((ok, bad) => {
    pending.set(++seq, m => m.error ? bad(Error(m.error.message)) : ok(m.result));
    ws.send(JSON.stringify({ method, params, id: seq }));
  });
  const js = async expr => {
    const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (expr, msg = expr) => {
    for (let i = 0; i < 160; i++) {
      if (await js("Boolean(" + expr + ")")) return;
      await wait(120);
    }
    const diag = await js("JSON.stringify({ hash: location.hash, pills: document.querySelectorAll('.gm-start-mode-pills button').length, hasWork: Boolean(document.querySelector('.spectrum-studio.workspace-open')), imgs: [...document.querySelectorAll('.gm-inspire-media img')].map(i=>({s:i.getAttribute('src'),c:i.complete,w:i.naturalWidth})), body: (document.body?.innerText || '').slice(0, 220) })").catch(() => "");
    throw Error("Beklenen koşul oluşmadı: " + msg + " | errors=" + JSON.stringify(pageErrors) + " | diag=" + diag);
  };
  const saveShot = async name => {
    if (!process.env.QA_SHOTS_DIR) return;
    const { data } = await cdp("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(process.env.QA_SHOTS_DIR, name), Buffer.from(data, "base64"));
  };

  await cdp("Runtime.enable");
  await cdp("Page.enable");

  // 1) Masaüstü 1280x800: Stüdyo Web / Oyun / Uygulama görsel ilham galerisi (katlanabilir) + sol menü Liquid Glass & canlı metin + Oti & Dallar
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, mobile: false, deviceScaleFactor: 1 });
  await cdp("Page.navigate", { url: "http://127.0.0.1:" + web.address().port + "/#ana" });
  await until("document.querySelector('.app.work-shell') && (document.querySelector('.sv-card') || document.querySelector('.home-reference-hero'))", "Ana çalışma alanı hazır olmalı");
  await js("dispatchEvent(new CustomEvent('gm:show-page',{detail:{view:'studio'}}))");
  await until("document.querySelectorAll('.gm-start-mode-pills button[data-k]').length >= 3", "Studio mod düğmeleri");
  assert.equal(await js("document.querySelectorAll('.gm-studio-inspire-fold').length"), 0, "Sade Stüdyoda ilham galerisi açılır kutusu olmamalı");

  for (const kind of ["app", "site", "game"]) {
    await js(`document.querySelector('.gm-start-mode-pills button[data-k="${kind}"]').click()`);
    await until(`document.querySelector('.gm-start-mode-pills button[data-k="${kind}"].on')`, `${kind} başlangıç düğmesi etkin olmalı`);
  }
  assert.equal(await js("document.querySelectorAll('.studio-room-start .gm-inspire-card').length"), 0, "Stüdyo başlangıcı ilham kartları olmadan sade olmalı");
  await saveShot("studio-oyun-desktop.png");

  await js(`(() => {
    const ta = document.querySelector('.studio-room-start textarea.gta');
    const d = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
    d.set.call(ta, 'Neon Drift arcade oyunu');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await until("document.querySelector('.studio-room-start textarea.gta').value.includes('Neon Drift')", "İstem yazılabilmeli");
  assert.equal(await js("document.documentElement.scrollWidth <= window.innerWidth"), true, "Masaüstü yatay taşma olmamalı");

  // Sol menü Liquid Glass, kaydırma parlaması, canlı dal shimmer metni ve ortam çubuğu çakışmazlığı
  await js("if(document.querySelector('.app.work-shell')?.classList.contains('nav-compact')) document.querySelector('.desktop-nav-rail .sidebar-toggle')?.click()");
  await until("!document.querySelector('.app.work-shell')?.classList.contains('nav-compact') && document.querySelector('.thread-nav .thread-scroll')", "Sol menü açılmalı");
  assert.ok(await js("Boolean(document.querySelector('.thread-nav .gm-live-text'))"), "Sol menüde canlı dal/proje için .gm-live-text olmalı");
  const rowLiveBg = await js("getComputedStyle(document.querySelector('.thread-row-wrap .thread-link > span.gm-live-text')).backgroundImage");
  assert.match(rowLiveBg, /linear-gradient/, "Açık/koyu temada canlı satır renk geçişli ışık akışını korumalı");
  await js(`(() => {
    const s = document.querySelector('.thread-nav .thread-scroll');
    s.scrollTop = 240;
    s.dispatchEvent(new Event('scroll'));
  })()`);
  await until("document.querySelector('.thread-nav')?.getAttribute('data-scrolled') === 'true'", "Aşağı kaydırınca data-scrolled=true olmalı");
  const glassInfo = await js(`(() => {
    const f = document.querySelector('.thread-nav .thread-foot');
    const c = f.querySelector('.thread-create') || f.querySelector('button'); // v9.63: masaüstünde 'Yeni çalışma' üstte, altta yalnız araç düğmesi
    const env = document.querySelector('.thread-nav .ag-side-env-foot');
    const cs = getComputedStyle(c);
    const fRect = f.getBoundingClientRect();
    const envRect = env ? env.getBoundingClientRect() : null;
    return {
      backdrop: cs.backdropFilter || cs.webkitBackdropFilter || "",
      shadow: cs.boxShadow || "",
      borderStyle: cs.borderTopStyle || "",
      footTop: fRect.top,
      footBottom: fRect.bottom,
      envTop: envRect ? envRect.top : null,
      envBottom: envRect ? envRect.bottom : null
    };
  })()`);
  assert.equal(glassInfo.shadow, "none", "Sohbet düğmesi etrafında mavi/yüzen gölge halkası olmamalı");
  if (glassInfo.envTop !== null) {
    assert.ok(
      glassInfo.footBottom <= glassInfo.envTop + 4 || glassInfo.footTop >= glassInfo.envBottom - 4,
      `Sohbet alt çubuğu ortam çubuğu ile çakışmamalı (foot=${glassInfo.footTop}..${glassInfo.footBottom}, env=${glassInfo.envTop}..${glassInfo.envBottom})`
    );
  }
  await saveShot("sidebar-glass-desktop.png");

  // Oti çekmecesi: Oyun kartı, Tüm şablonlar -> Oyun (6 kart), Dallar ve değişiklikler
  await js(`dispatchEvent(new CustomEvent('gm:dot-open', { detail: {} }))`);
  await until("document.querySelector('.gm-dot-goals button')", "Oti hedef kartları");
  await js("[...document.querySelectorAll('.gm-dot-goals button')].find(b => b.textContent.includes('Oyun')).click()");
  await until("document.querySelectorAll('.gm-dot-goal-panel .gm-inspire-card').length === 6", "Oti Oyun ilhamları");
  await until("[...document.querySelectorAll('.gm-dot-goal-panel .gm-inspire-media img')].every(i => i.complete && i.naturalWidth > 0)", "Oti Oyun görselleri");
  const priBg = await js("getComputedStyle(document.querySelector('.gm-dot-goal-panel .gm-dot-b.is-pri')).backgroundColor");
  assert.notEqual(priBg, "rgb(30, 41, 59)", "Birincil düğme koyu gri/slate olmamalı");

  await js("document.querySelector('.gm-dot-goal-all').click()");
  await until("document.querySelectorAll('.gm-dot-tpl-card').length === 6", "Şablon Galerisi Oyun sekmesinde 6 şablon olmalı");
  await js("document.querySelector('[aria-label=\"Şablonları kapat\"]').click()");

  // Dallar ve değişiklikler -> PR & Dal İlişkileri, yerel PR #1 düğmesi, boş bos-dal kilidi, Tam boy önizleme
  await js("[...document.querySelectorAll('.gm-dot-goal-panel button')].find(b => b.textContent.includes('Taslağı düzenle')).click()");
  await until("document.querySelector('select.oti-view')", "Oti aracı seçicisi");
  await js(`(() => {
    const sel = document.querySelector('select.oti-view');
    sel.value = 'branches';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await until("document.body.innerText.includes('PR & Dal İlişkileri')", "PR & Dal İlişkileri kartı görünmeli");
  assert.equal(await js("document.body.innerText.includes('main ile aynı · henüz yeni değişiklik yok')"), true);
  assert.equal(await js("[...document.querySelectorAll('.gm-dot-branch-item input[type=checkbox]')].some(el => el.disabled)"), true, "Boş dal kutusu kilitli olmalı");
  await js("document.querySelector('button.gm-dot-pill.is-pr').click()");
  await until("document.querySelector('.gm-dot-preview-frame')", "Yerel PR #1 tıklanınca önizleme açılmalı");
  const hBefore = await js("document.querySelector('.gm-dot-preview-frame').getBoundingClientRect().height");
  await js("[...document.querySelectorAll('.gm-dot-card-hd button')].find(b => b.textContent.includes('Tam boy')).click()");
  await until("document.querySelector('.gm-dot-preview-frame.is-tall')", "Tam boy sınıfı eklenmeli");
  await until(`document.querySelector('.gm-dot-preview-frame.is-tall')?.getBoundingClientRect().height > ${hBefore}`, "Tam boy önizleme normal boydan daha uzun olmalı");
  const hAfter = await js("document.querySelector('.gm-dot-preview-frame').getBoundingClientRect().height");
  assert.ok(hAfter > hBefore, "Tam boy önizleme normal boydan daha uzun olmalı");
  await saveShot("oti-branches-desktop.png");

  // 2) Mobil 390x844: taşmasız yatay galeri & tüm görseller
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
  await cdp("Page.navigate", { url: "http://127.0.0.1:" + web.address().port + "/#ana" });
  await until("document.querySelector('.app.work-shell') && (document.querySelector('.sv-card') || document.querySelector('.home-reference-hero'))", "Mobil ana çalışma alanı hazır olmalı");
  await js("dispatchEvent(new CustomEvent('gm:show-page',{detail:{view:'studio'}}))");
  await until("document.querySelector('.gm-start-mode-pills button[data-k=\"game\"]')", "Mobil Studio düğmeleri");
  await js("document.querySelector('.gm-start-mode-pills button[data-k=\"game\"]').click()");
  await until("document.querySelector('.gm-start-mode-pills button[data-k=\"game\"].on')", "Oyun seçeneği etkin olmalı");
  assert.equal(await js("document.querySelectorAll('.gm-start-mode-pills button').length"), 4, "Mobil Stüdyoda 4 temiz başlangıç düğmesi olmalı");
  assert.equal(await js("document.documentElement.scrollWidth <= window.innerWidth"), true, "Mobil 390px yatay taşma olmamalı");
  await saveShot("studio-oyun-mobile.png");

  assert.deepEqual(pageErrors, [], "Tarayıcıda çalışma hatası olmamalı");
});
