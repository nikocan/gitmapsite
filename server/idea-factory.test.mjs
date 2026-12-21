// v9.19.0 — Fikir Fabrikası, Proaktif Bekleme Koçu, Öğrenen Asistan, Uçtan Uca Arka Plan Teslimi & Parıldayan Final Kutlaması Testleri
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import {
  buildGitmappReleaseNote,
  detectDotIntent,
  registerDotFactory,
  runAssistantAppSelfTest,
} from "./dot-factory.mjs";
import {
  deliverIdeaModule,
  deliverIdeaSuite,
  generateIdeasFromSentence,
  getAgentLearning,
  registerIdeaFactory,
  resetAgentLearning,
  stripPiiShort,
} from "./idea-factory.mjs";
import { registerPersonalAgentMobileApp } from "./personal-agent-mobile-app.mjs";

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(join(rootDir, rel), "utf8");
const qaChrome = process.env.GIT8_CHROMIUM || ["/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);

function createRouteApp() {
  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const rx = new RegExp("^" + pattern.replace(/:[^/]+/g, (m) => {
      keys.push(m.slice(1));
      return "([^/]+)";
    }) + "$");
    routes.push({ method: method.toUpperCase(), rx, keys, handler });
  };
  const dispatch = async (method, path, { user = null, body = undefined, req = { headers: {} }, res = null, url = null } = {}) => {
    const cleanMethod = String(method || "GET").toUpperCase();
    const u = url || new URL("http://127.0.0.1" + path);
    for (const r of routes) {
      if (r.method !== cleanMethod) continue;
      const m = u.pathname.match(r.rx);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      return await r.handler({ req, res, user, params, url: u, body, cors: {} });
    }
    const err = new Error(`Route not found: ${cleanMethod} ${u.pathname}`);
    err.status = 404;
    throw err;
  };
  return { route, dispatch };
}

function makeHttpServer(dispatch, resolveUser = () => null) {
  return createServer(async (req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    let raw = "";
    for await (const ch of req) raw += ch;
    let body;
    if (raw) {
      try { body = JSON.parse(raw); } catch { body = {}; }
    }
    const user = resolveUser(req, u);
    try {
      const out = await dispatch(req.method, u.pathname + u.search, { user, body, req, res, url: u });
      if (!res.writableEnded && out !== null && out !== undefined) {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
        res.end(JSON.stringify(out));
      } else if (!res.writableEnded) {
        res.writeHead(204);
        res.end();
      }
    } catch (err) {
      if (!res.writableEnded) {
        const status = Number(err?.status || err?.code) >= 400 ? Number(err?.status || err?.code) : 500;
        res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: err?.message || "Hata" }));
      }
    }
  });
}

function signMobileToken(agentId, ownerId, secret) {
  const exp = Date.now() + 3600_000;
  const body = Buffer.from(JSON.stringify({ a: agentId, o: ownerId, exp })).toString("base64url");
  const sig = createHmac("sha256", String(secret)).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function setupMemDb() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, name TEXT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE dot_mail_accounts(id TEXT PRIMARY KEY, user_id TEXT, provider TEXT, email TEXT, label TEXT, credentials_enc TEXT, status TEXT, last_sync INT, last_error TEXT, created INT);
    CREATE TABLE dot_mail_messages(id TEXT PRIMARY KEY, user_id TEXT, account_id TEXT, remote_id TEXT, thread_id TEXT, from_enc TEXT, to_enc TEXT, subject_enc TEXT, snippet_enc TEXT, body_enc TEXT, received_at INT, unread INT, category TEXT, priority INT, summary_enc TEXT, suggested_action TEXT, archived INT, sent INT);
  `);
  db.prepare("INSERT INTO users VALUES('U1','kurucu@gitmapp.test','Kurucu')").run();
  db.prepare("INSERT INTO users VALUES('U2','diger@gitmapp.test','Diğer Kullanıcı')").run();
  return db;
}

test("v9.19.0 birim testleri: tek cümleden sektör/özel fikir üretimi, PII temizliği ve niyet algılama uyumluluğu", () => {
  // 1) Bilinen sektör (Kafe / Pastane)
  const pastane = generateIdeasFromSentence({ sentence: "Küçük bir mahalle pastanesi ve kahve dükkanı işletiyorum" });
  assert.equal(pastane.ok, true);
  assert.equal(pastane.detectedDomain.id, "kafe-restoran");
  assert.ok(pastane.ideas.length >= 3);
  assert.ok(pastane.ideas[0].backendSummary.starterRecordCount >= 1);
  assert.ok(Array.isArray(pastane.ideas[0].starterRecords) && pastane.ideas[0].starterRecords.length >= 1);
  assert.ok(pastane.followUpQuestion.length >= 10);

  // 2) Hiçbir ön tanımlı sektör anahtarına girmeyen özel tek cümle
  const custom = generateIdeasFromSentence({ sentence: "Mahallemizde solucan gübresi üretim kapları dağıtıyorum" });
  assert.equal(custom.detectedDomain.id, "ozel-konu");
  assert.equal(custom.ideas.length, 3);
  assert.ok(custom.understood.includes("Solucan Gübresi"));

  // 3) Kararsız kullanıcı + 4 yaşam alanı modu + existingTitles sıralaması
  for (const mood of ["is", "hayat", "fikir", "surpriz"]) {
    const res = generateIdeasFromSentence({ sentence: "Ne geliştireceğimi bilmiyorum", mood });
    assert.ok(res.ideas.length >= 2, `mood=${mood} en az 2 fikir döndürmeli`);
  }
  const reordered = generateIdeasFromSentence({
    sentence: "Küçük bir mahalle pastanesi işletiyorum",
    existingTitles: [pastane.ideas[0].title],
  });
  assert.notEqual(reordered.ideas[0].title, pastane.ideas[0].title);

  // 4) PII temizliği
  const cleaned = stripPiiShort("Bana ali@ornek.com ve 0532 111 22 33 numaramla TR120001000200030004000500 yazın", 160);
  assert.ok(!cleaned.includes("ali@ornek.com"));
  assert.ok(!cleaned.includes("0532"));
  assert.ok(!cleaned.includes("TR12000"));

  // 5) detectDotIntent yeni Fikir Fabrikası niyeti ve mevcut niyetleri koruması
  assert.equal(detectDotIntent("Ne geliştireceğimi bilmiyorum, bana fikir ver").type, "idea_factory");
  assert.equal(detectDotIntent("Küçük bir kafe işletiyorum").type, "idea_factory");
  assert.equal(detectDotIntent("Bana bir CRM kur").type, "create_module");
  assert.equal(detectDotIntent("Onayla, başla").type, "approve_plan");
  assert.equal(detectDotIntent("Stok 5 altına düşerse uyar").type, "add_rule");
  assert.equal(detectDotIntent("Uygulamayı test et").type, "test_app");
  assert.equal(detectDotIntent("Bugünkü mailleri özetle").type, "summarize_mail");
  assert.equal(detectDotIntent("Gider ekle 250 TL").type, "add_record");
});

test("v9.19.0 veritabanı teslimi, öğrenen profil, HTTP/yetki uçları ve planFirst koruması", async (t) => {
  const db = setupMemDb();
  t.after(() => db.close());
  const owner = { id: "U1", email: "kurucu@gitmapp.test", name: "Kurucu", role: "user" };
  const other = { id: "U2", email: "diger@gitmapp.test", name: "Diğer", role: "user" };

  const { route, dispatch } = createRouteApp();
  const need = (cond, code, msg) => { if (!cond) { const e = new Error(msg); e.status = code; throw e; } };
  const rid = (n = 8) => randomBytes(n).toString("hex").slice(0, n);

  registerIdeaFactory({ db, route, need });
  const factory = registerDotFactory({ db, route, need, rid, isAdmin: () => false });
  registerPersonalAgentMobileApp({
    db, route, need, rid,
    secret: "v919-http-secret",
    siteUrl: "http://127.0.0.1",
    apiBase: "http://127.0.0.1",
    speakForAgent: factory.speakForAgent,
    decideApprovalForAgent: factory.decideApprovalForAgent,
    createModuleInternal: factory.createModuleInternal,
    moduleView: factory.moduleView,
    audit: factory.audit,
  });

  const server = makeHttpServer(dispatch, (req) => {
    const uid = req.headers["x-user"];
    if (uid === "U1") return owner;
    if (uid === "U2") return other;
    return null;
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.closeAllConnections?.(); server.close(); });
  const baseUrl = "http://127.0.0.1:" + server.address().port;

  // 1) /api/idea-factory/profile giriş olmadan 401 döner; /brainstorm girişsiz de çalışır
  const unauthProf = await fetch(baseUrl + "/api/idea-factory/profile");
  assert.equal(unauthProf.status, 401);

  const guestBrainstorm = await fetch(baseUrl + "/api/idea-factory/brainstorm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sentence: "Kuaför salonum var", mood: "is" }),
  });
  assert.equal(guestBrainstorm.status, 200);
  const gbJson = await guestBrainstorm.json();
  assert.equal(gbJson.detectedDomain.id, "kuafor-guzellik");

  // 2) Girişli kullanıcı brainstorm -> öğrenme kaydeder -> profil okur & sıfırlar
  const userBrainstorm = await fetch(baseUrl + "/api/idea-factory/brainstorm", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-user": "U1" },
    body: JSON.stringify({ sentence: "Özel matematik dersi veriyorum" }),
  });
  assert.equal(userBrainstorm.status, 200);
  const profRes = await (await fetch(baseUrl + "/api/idea-factory/profile", { headers: { "x-user": "U1" } })).json();
  assert.equal(profRes.learning.lastDomainId, "egitim-kurs");
  assert.ok(profRes.learning.milestones.some((m) => m.id === "assistant_learned"));

  const resetUserRes = await fetch(baseUrl + "/api/idea-factory/profile", { method: "DELETE", headers: { "x-user": "U1" } });
  assert.equal(resetUserRes.status, 200);
  assert.equal((await resetUserRes.json()).learning.builtCount, 0);

  // 3) Kişisel asistan üret & mobil fikir/teslim/öğrenme/yetki izolasyonu testleri
  const agRes = await dispatch("POST", "/api/dot-factory/agents", {
    user: owner,
    body: { blueprintId: "mini-erp", name: "Fikir Koçu Test" },
  });
  const agentId = agRes.agent.id;

  // Yetkisiz (girişsiz ve U2) erişimler reddedilir
  for (const hdrs of [{}, { "x-user": "U2" }]) {
    const rIdeas = await fetch(`${baseUrl}/api/dot-factory/mobile/${agentId}/ideas`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...hdrs },
      body: JSON.stringify({ sentence: "pastane" }),
    });
    assert.ok([401, 403, 404].includes(rIdeas.status));
    const rDeliv = await fetch(`${baseUrl}/api/dot-factory/mobile/${agentId}/deliver`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...hdrs },
      body: JSON.stringify({ sentence: "pastane" }),
    });
    assert.ok([401, 403, 404].includes(rDeliv.status));
  }

  // Yetkili /ideas + /deliver (tekli & paket)
  const ideasRes = await (await fetch(`${baseUrl}/api/dot-factory/mobile/${agentId}/ideas`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-user": "U1" },
    body: JSON.stringify({ sentence: "Küçük bir pastane ve kahve dükkanım var" }),
  })).json();
  assert.ok(ideasRes.ideas.length >= 3);
  assert.ok(ideasRes.learning.ideasExplored >= 1);

  const deliverSingle = await (await fetch(`${baseUrl}/api/dot-factory/mobile/${agentId}/deliver`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-user": "U1" },
    body: JSON.stringify({ idea: ideasRes.ideas[0], sentence: "Küçük bir pastane ve kahve dükkanım var" }),
  })).json();
  assert.equal(deliverSingle.ok, true);
  assert.ok(deliverSingle.seededCount >= 1, "Örnek başlangıç kayıtları kurulmalı");
  assert.equal(deliverSingle.testReport.passed, true, "5/5 öz test geçmeli");
  assert.ok(deliverSingle.releaseNote.label, "Tarihli Gitmapp Sürüm Notu üretilmeli");
  assert.equal(deliverSingle.celebration.kind, "module_delivered");
  assert.ok(deliverSingle.home.learning.milestones.some((m) => m.id === "first_module"));
  assert.ok(deliverSingle.home.learning.milestones.some((m) => m.id === "self_test_5_5"));
  assert.ok(Array.isArray(deliverSingle.home.milestonesCatalog));

  // Paket kurulum (suite)
  const deliverSuite = await (await fetch(`${baseUrl}/api/dot-factory/mobile/${agentId}/deliver`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-user": "U1" },
    body: JSON.stringify({ ideas: ideasRes.ideas.slice(0, 2), suite: true }),
  })).json();
  assert.equal(deliverSuite.ok, true);
  assert.equal(deliverSuite.celebration.kind, "suite_delivered");
  assert.ok(deliverSuite.learning.milestones.some((m) => m.id === "first_suite"));

  // /speak planFirst: true sözleşmesi korunur, instantBuild: true ise anında arka planlı teslim + kutlama döner
  const speakPlan = await (await fetch(`${baseUrl}/api/dot-factory/mobile/${agentId}/speak`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-user": "U1" },
    body: JSON.stringify({ message: "Bana randevu modülü kur", planFirst: true }),
  })).json();
  assert.equal(speakPlan.intent, "plan_app");

  const speakInstant = await (await fetch(`${baseUrl}/api/dot-factory/mobile/${agentId}/speak`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-user": "U1" },
    body: JSON.stringify({ message: "Hasta randevu takibi modülü kur", planFirst: true, instantBuild: true }),
  })).json();
  assert.ok(speakInstant.createdModuleId);
  assert.ok(speakInstant.celebration);

  const speakIdea = await (await fetch(`${baseUrl}/api/dot-factory/mobile/${agentId}/speak`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-user": "U1" },
    body: JSON.stringify({ message: "Ne geliştireceğimi bilmiyorum bana fikir ver" }),
  })).json();
  assert.equal(speakIdea.intent, "idea_factory");
  assert.ok(Array.isArray(speakIdea.ideas) && speakIdea.ideas.length >= 2);

  // Öğrenme profili sıfırlama
  const resetMob = await (await fetch(`${baseUrl}/api/dot-factory/mobile/${agentId}/learning`, {
    method: "DELETE",
    headers: { "x-user": "U1" },
  })).json();
  assert.equal(resetMob.ok, true);
  assert.equal(getAgentLearning(db, agentId, "U1").builtCount, 0);

  // Doğrudan deliverIdeaModule + deliverIdeaSuite (createModuleInternal verilmeden fallback INSERT)
  const fallbackDelivered = deliverIdeaModule({
    db, rid,
    nowSql: () => new Date().toISOString().replace("T", " ").slice(0, 19),
    ownerId: "U1",
    agentId,
    idea: ideasRes.ideas[1],
    runSelfTest: runAssistantAppSelfTest,
    buildReleaseNote: buildGitmappReleaseNote,
  });
  assert.ok(fallbackDelivered.module.id);
  const suiteDirect = deliverIdeaSuite({
    db, rid,
    nowSql: () => new Date().toISOString().replace("T", " ").slice(0, 19),
    ownerId: "U1",
    agentId,
    ideas: ideasRes.ideas.slice(0, 2),
    runSelfTest: runAssistantAppSelfTest,
    buildReleaseNote: buildGitmappReleaseNote,
  });
  assert.equal(suiteDirect.modules.length, 2);
  resetAgentLearning(db, agentId, "U1");
});

test("v9.19.0 statik kontroller: JS sözdizimi, K2b sıfır yan vurgu, VERSION 9.19.0 ve mobil ses politikası", () => {
  const indexHtml = read("index.html");
  assert.match(indexHtml, /const VERSION="9\.(?:19|[2-9]\d)\.\d+";/);
  assert.match(indexHtml, /\{\s*v:"9\.19\.0",date:"2026-12-17",items:\[/);
  assert.match(indexHtml, /href="spectrum\/celebration-fx\.css\?v=9\.(?:19|[2-9]\d)\.\d+"/);
  assert.ok(indexHtml.includes('src="spectrum/celebration-fx.js?v=9.19.0"'));

  for (const jsRel of [
    "spectrum/celebration-fx.js",
    "spectrum/agent-os/springboard.js",
    "spectrum/assistant-creator.js",
    "spectrum/dot.js",
    "spectrum/dot-factory.js",
    "spectrum/seven-studio.js",
    "spectrum/seven-pages.js",
  ]) {
    new vm.Script(read(jsRel), { filename: jsRel });
  }

  for (const cssRel of [
    "spectrum/celebration-fx.css",
    "spectrum/agent-os/springboard.css",
    "spectrum/assistant-creator.css",
  ]) {
    const css = read(cssRel);
    assert.doesNotMatch(css, /border-(?:left|inline-start)\s*:/i, `${cssRel} K2b yan vurgu çizgisi içermemeli`);
  }

  const mobSrc = read("server/personal-agent-mobile-app.mjs") + "\n" + read("server/personal-agent-mobile-html.mjs");
  // v9.59.3: canlı ses uygulama genelinde birincil Gemini 4 Live; OpenAI Realtime yalnız bağlantı hatasında yedek.
  // Cihazın yerel konuşma tanıma/seslendirmesi hiç kullanılmaz.
  assert.doesNotMatch(mobSrc, /SpeechRecognition|webkitSpeechRecognition|speechSynthesis/);
  assert.match(mobSrc, /createGeminiLiveToken/);
  assert.match(mobSrc, /startEngine\(window\.GitmappGeminiLive \? "gemini" : "openai"\)/);
});

test("v9.19.0 Chrome E2E: Bekleme Koçu -> Tek Cümle -> Canlı Adımlar -> Parıldayan Final Kutlaması -> Çalışan Modül (390px & 1280px)", { skip: !qaChrome, timeout: 120000 }, async (t) => {
  const db = setupMemDb();
  const owner = { id: "U1", email: "kurucu@gitmapp.test", name: "Kurucu", role: "user" };
  const { route, dispatch } = createRouteApp();
  const need = (cond, code, msg) => { if (!cond) { const e = new Error(msg); e.status = code; throw e; } };
  const rid = (n = 8) => randomBytes(n).toString("hex").slice(0, n);
  const mobSecret = "e2e-v919-secret";

  registerIdeaFactory({ db, route, need });
  const factory = registerDotFactory({ db, route, need, rid, isAdmin: () => false });
  registerPersonalAgentMobileApp({
    db, route, need, rid,
    secret: mobSecret,
    siteUrl: "",
    apiBase: "",
    speakForAgent: factory.speakForAgent,
    decideApprovalForAgent: factory.decideApprovalForAgent,
    createModuleInternal: factory.createModuleInternal,
    moduleView: factory.moduleView,
    audit: factory.audit,
  });

  const agRes = await dispatch("POST", "/api/dot-factory/agents", {
    user: owner,
    body: { blueprintId: "mini-erp", name: "V919 E2E Asistan" },
  });
  const agentId = agRes.agent.id;
  const tok = signMobileToken(agentId, owner.id, mobSecret);

  const mobServer = createServer(async (req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    let raw = "";
    for await (const ch of req) raw += ch;
    let body;
    if (raw) {
      try { body = JSON.parse(raw); } catch { body = {}; }
    }
    try {
      const out = await dispatch(req.method, u.pathname + u.search, {
        user: owner,
        body,
        req,
        res,
        url: u,
      });
      if (!res.writableEnded && out !== null && out !== undefined) {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
        res.end(JSON.stringify(out));
      } else if (!res.writableEnded) {
        res.writeHead(204);
        res.end();
      }
    } catch (err) {
      if (!res.writableEnded) {
        const status = Number(err?.status || err?.code) >= 400 ? Number(err?.status || err?.code) : 500;
        res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: err?.message || "Hata" }));
      }
    }
  });
  mobServer.listen(0, "127.0.0.1");
  await once(mobServer, "listening");

  // Ana shell için hafif yerel HTTP sunucusu
  const pageHtml = read("index.html").replace(/<link[^>]+fonts\.(googleapis|gstatic)[^>]+>/g, "");
  const mime = { ".jpg": "image/jpeg", ".css": "text/css", ".js": "application/javascript", ".html": "text/html", ".webp": "image/webp", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };
  const webServer = createServer((req, res) => {
    try {
      const p = new URL(req.url, "http://localhost").pathname;
      const file = resolve(rootDir, "." + p);
      if ((p !== "/" && !file.startsWith(rootDir)) || p === "/sw.js") throw Error("forbidden");
      const content = p === "/" ? pageHtml : p === "/config.js" ? "window.API='';" : readFileSync(file);
      res.writeHead(200, { "Content-Type": p === "/" ? "text/html; charset=utf-8" : (mime[extname(file)] || "application/octet-stream"), "Cache-Control": "no-store" });
      res.end(content);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  webServer.listen(0, "127.0.0.1");
  await once(webServer, "listening");

  const profile = mkdtempSync(join(tmpdir(), "gm-v919-chrome-"));
  const proc = spawn(qaChrome, [
    "--headless=new", "--disable-dev-shm-usage", "--disable-gpu",
    "--no-first-run", "--no-default-browser-check",
    "--user-data-dir=" + profile, "--remote-debugging-port=0", "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  let ws = null;
  t.after(async () => {
    try { ws?.close?.(); } catch {}
    try { proc.kill("SIGTERM"); } catch {}
    mobServer.closeAllConnections?.(); mobServer.close();
    webServer.closeAllConnections?.(); webServer.close();
    db.close();
    await Promise.race([once(proc, "exit"), wait(800)]);
    if (proc.exitCode === null) { try { proc.kill("SIGKILL"); } catch {} }
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch {}
  });

  let devPort;
  for (let i = 0; i < 200 && !devPort && proc.exitCode === null; i++) {
    await wait(100);
    try { devPort = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]); } catch {}
  }
  assert.ok(devPort, "Chromium başlatılmalı");
  const tabs = await (await fetch("http://127.0.0.1:" + devPort + "/json/list")).json();
  ws = new WebSocket(tabs.find((tb) => tb.type === "page").webSocketDebuggerUrl);
  await once(ws, "open");
  const pending = new Map();
  const pageErrors = [];
  let seq = 0;
  ws.onmessage = (ev) => {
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
    pending.set(++seq, (m) => m.error ? bad(Error(m.error.message)) : ok(m.result));
    ws.send(JSON.stringify({ method, params, id: seq }));
  });
  const js = async (expr) => {
    const r = await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (expr, msg = expr) => {
    for (let i = 0; i < 160; i++) {
      if (await js("Boolean(" + expr + ")")) return;
      await wait(100);
    }
    throw Error("Koşul sağlanmadı: " + msg + " | errors=" + JSON.stringify(pageErrors));
  };

  await cdp("Runtime.enable");
  await cdp("Page.enable");

  // A) Mobil 390x844 — Bekleme koçu otomatik açılır, tek cümleden kurulum, final parıltı kutlaması, çalışan modül
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
  const appUrl = `http://127.0.0.1:${mobServer.address().port}/api/dot-factory/agents/${agentId}/app?t=${encodeURIComponent(tok)}&idleMs=120`;
  await cdp("Page.navigate", { url: appUrl });
  await until("document.querySelector('#osIdleCoachHost .mob-coach-card')", "Bekleme koçu otomatik açılmalı");

  await js(`(() => {
    const input = document.querySelector('#osIdleCoachHost .mob-coach-input');
    input.value = 'Küçük bir pastane işletiyorum';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('#osIdleCoachHost .mob-coach-form button[type=submit]').click();
  })()`);

  await until("document.querySelector('#osIdleCoachHost .mob-idea-card .btn-pill.pri')", "Pastane fikirleri listelenmeli");
  const ideaCount = await js("document.querySelectorAll('#osIdleCoachHost .mob-idea-card').length");
  assert.ok(ideaCount >= 2);

  await js("document.querySelector('#osIdleCoachHost .mob-idea-card .btn-pill.pri').click()");
  await until("document.querySelector('.gm-cel-overlay.is-open')", "Ekran ortası parıldayan kutlama açılmalı");

  const celCheck = await js(`(() => {
    const ov = document.querySelector('.gm-cel-overlay.is-open');
    const card = ov?.querySelector('.gm-cel-card');
    const rect = card ? card.getBoundingClientRect() : null;
    const hit = document.elementFromPoint(Math.round(window.innerWidth / 2), Math.round(window.innerHeight / 2));
    return {
      tagName: ov?.tagName || '',
      isOpenProp: Boolean(ov?.open),
      hitInsideOverlay: Boolean(ov && hit && ov.contains(hit)),
      hasCanvas: Boolean(ov?.querySelector('canvas.gm-cel-canvas')),
      hasCore: Boolean(ov?.querySelector('.gm-cel-core-burst')),
      badges: [...(ov?.querySelectorAll('.gm-cel-badge') || [])].map(b => b.textContent.trim()),
      headline: ov?.querySelector('.gm-cel-headline')?.textContent?.trim() || '',
      centered: rect ? (rect.left > 0 && rect.right <= window.innerWidth + 1) : false
    };
  })()`);
  assert.equal(celCheck.tagName, "DIALOG", "Kutlama overlay native DIALOG top-layer olmalı");
  assert.equal(celCheck.isOpenProp, true, "Kutlama dialog açık olmalı");
  assert.equal(celCheck.hitInsideOverlay, true, "Ekran ortası kutlama üst katmanda tıklanabilir olmalı");
  assert.equal(celCheck.hasCanvas, true, "Parçacık canvas görünmeli");
  assert.equal(celCheck.hasCore, true, "Merkez parıltı katmanı olmalı");
  assert.ok(celCheck.badges.some((b) => b.includes("Arka Plan Aktif")));
  assert.equal(celCheck.centered, true, "Kutlama kartı 390px ekrana sığmalı");

  await js("document.querySelector('.gm-cel-overlay.is-open .gm-cel-btn-pri').click()");
  await until("document.querySelector('.os-backend-pill') && document.querySelectorAll('.os-rec-card, .os-table tbody tr, .os-board-card').length >= 1", "Yeni modül arka plan rozeti ve başlangıç kayıtlarıyla açılmalı");

  const mobileLayout = await js("({ overflow: document.documentElement.scrollWidth > window.innerWidth + 1 })");
  assert.equal(mobileLayout.overflow, false, "390px mobilde yatay taşma olmamalı");

  // Akış / Öğrenen asistan kartını doğrula
  await js(`(() => {
    if (document.getElementById('osModBackBtn')) document.getElementById('osModBackBtn').click();
  })()`);
  await until("document.querySelector('#feedCards .mob-learn-card') || document.querySelectorAll('.mob-learn-card .mob-milestone-pill.is-unlocked').length >= 1", "Öğrenme kartı başarı rozetleriyle hazır olmalı");

  // B) Masaüstü 1280x800 — index.html küresel bileşen kontrolü
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, mobile: false, deviceScaleFactor: 1 });
  await cdp("Page.navigate", { url: `http://127.0.0.1:${webServer.address().port}/` });
  await until("Boolean(window.GitmappCelebration)", "Global GitmappCelebration yüklenmeli");

  assert.deepEqual(pageErrors, [], "Tarayıcı çalıştırma hatası olmamalı");
});
