import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import {
  DOT_TOOL_CATALOG,
  buildDotSystemContext,
  listOpenDevelopments,
  parseSovereignReply
} from "./dot-brain.mjs";

const serverPath = fileURLToPath(new URL("server.mjs", import.meta.url));
const rootDir = fileURLToPath(new URL("..", import.meta.url));

async function mockProvider(t) {
  const seen = [];
  const srv = http.createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : null;
    seen.push({ url: req.url, body });
    if (req.url.endsWith("/models")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: [{ id: "gemini-2.5-flash" }] }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      id: "c1",
      model: body?.model || "gemini-2.5-flash",
      choices: [{ message: { role: "assistant", content: "Açık geliştirme ve PR özetin hazır." } }],
      usage: { prompt_tokens: 12, completion_tokens: 18 }
    }));
  });
  srv.listen(0, "127.0.0.1");
  await once(srv, "listening");
  t.after(() => srv.close());
  return { base: "http://127.0.0.1:" + srv.address().port + "/v1", seen };
}

async function startServer(t, extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-phase2-"));
  const dbPath = join(dir, "db");
  const env = {
    ...process.env,
    PORT: "0",
    DB_PATH: dbPath,
    ADMIN_EMAIL: "owner@example.test",
    SECRET: randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "",
    GOOGLE_CLIENT_ID: "",
    APP_HOST: "app.test",
    SIGNUP_CREDITS: "10",
    AI_KEY: "",
    AI_BASE: "",
    OPENAI_API_KEY: "",
    GEMINI_API_KEY: "",
    OPENROUTER_API_KEY: "",
    TTS_API_KEY: "",
    ...extra
  };
  const cli = cmd => execFileSync(process.execPath, [serverPath, cmd], { env, encoding: "utf8" });
  const password = cli("create-admin").match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [serverPath], { env, stdio: ["ignore", "pipe", "pipe"] });
  let errLog = "";
  child.stderr.on("data", d => { errLog += d; });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const end = once(child, "exit");
      child.kill();
      await end;
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const ready = await Promise.race([
    once(child.stdout, "data").then(([b]) => b.toString()),
    once(child, "exit").then(() => { throw new Error("API başlamadı: " + errLog); })
  ]);
  const port = ready.match(/API :(\d+)/)[1];
  const base = "http://127.0.0.1:" + port;
  const call = async (method, path, body, token) => {
    const r = await fetch(base + "/api/" + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: body == null ? undefined : JSON.stringify(body)
    });
    return { status: r.status, ...(await r.json().catch(() => ({}))) };
  };
  const admin = await call("POST", "auth/login", { email: env.ADMIN_EMAIL, password });
  assert.equal(admin.status, 200);
  return { base, port, dbPath, call, admin };
}

test("GET /api/me/open-developments kimlik doğrulaması ister, kullanıcıları izole eder ve yöneticide ajan oturumlarını gösterir", async t => {
  const gemini = await mockProvider(t);
  const { dbPath, call, admin } = await startServer(t, {
    GEMINI_API_KEY: "AIzaSyTestFixture123456789",
    TEST_GEMINI_BASE: gemini.base
  });

  // 401 without auth
  const anon = await call("GET", "me/open-developments");
  assert.equal(anon.status, 401);

  const regA = await call("POST", "auth/register", { email: "dev-a@example.test", password: "GizliSifre123!", name: "Geliştirici A" });
  const regB = await call("POST", "auth/register", { email: "dev-b@example.test", password: "GizliSifre123!", name: "Geliştirici B" });
  assert.equal(regA.status, 200);
  assert.equal(regB.status, 200);

  const db = new DatabaseSync(dbPath);
  t.after(() => db.close());

  db.prepare("INSERT INTO apps(id,owner_id,title,slug,html,status) VALUES(?,?,?,?,?,?)")
    .run("app-a-1", regA.user.id, "Klinik Panel", "klinik-a", "<html>A</html>", "draft");
  db.prepare("INSERT INTO apps(id,owner_id,title,slug,html,status) VALUES(?,?,?,?,?,?)")
    .run("app-b-1", regB.user.id, "Gizli Depo B", "gizli-b", "<html>B</html>", "draft");

  db.prepare("INSERT INTO project_commits(app_id,sha,parent,message,html) VALUES(?,?,?,?,?)")
    .run("app-a-1", "sha-a-main", null, "İlk kurulum", "<html>A</html>");
  db.prepare("INSERT INTO project_commits(app_id,sha,parent,message,html) VALUES(?,?,?,?,?)")
    .run("app-a-1", "sha-a-feat", "sha-a-main", "Randevu takvimi eklendi", "<html>A2</html>");
  db.prepare("INSERT INTO project_commits(app_id,sha,parent,message,html) VALUES(?,?,?,?,?)")
    .run("app-b-1", "sha-b-feat", null, "B Gizli Commit", "<html>B2</html>");

  db.prepare("INSERT INTO project_branches(app_id,name,head) VALUES(?,?,?)").run("app-a-1", "main", "sha-a-main");
  db.prepare("INSERT INTO project_branches(app_id,name,head) VALUES(?,?,?)").run("app-a-1", "ozellik/takvim", "sha-a-feat");
  db.prepare("INSERT INTO project_branches(app_id,name,head) VALUES(?,?,?)").run("app-b-1", "ozellik/gizli-b", "sha-b-feat");

  db.prepare("INSERT INTO project_pulls(app_id,number,head,base,title,state,head_sha) VALUES(?,?,?,?,?,?,?)")
    .run("app-a-1", 7, "ozellik/takvim", "main", "Takvim modülü PR", "open", "sha-a-feat");
  db.prepare("INSERT INTO project_pulls(app_id,number,head,base,title,state,head_sha) VALUES(?,?,?,?,?,?,?)")
    .run("app-b-1", 99, "ozellik/gizli-b", "main", "Gizli B PR", "open", "sha-b-feat");

  db.prepare("INSERT INTO ai_jobs(id,user_id,kind,status,created,label) VALUES(?,?,?,?,?,?)")
    .run("job-a-1", regA.user.id, "app", "running", Date.now(), "Takvim üretiliyor");
  db.prepare("INSERT INTO ai_jobs(id,user_id,kind,status,created,label) VALUES(?,?,?,?,?,?)")
    .run("job-b-1", regB.user.id, "app", "running", Date.now(), "B Gizli İş");

  db.prepare("INSERT INTO agent_projects(id,owner_id,repo,branch,title) VALUES(?,?,?,?,?)")
    .run("ap-1", admin.user.id, "nikocan/gitmapsite", "main", "Gitmapp Ana");
  db.prepare("INSERT INTO agent_sessions(id,project_id,title,branch,pr_number,status) VALUES(?,?,?,?,?,?)")
    .run("as-1", "ap-1", "Oti Faz 2 Oturumu", "claude/faz2-test", 452, "acik");

  // User A isolation
  const resA = await call("GET", "me/open-developments", null, regA.token);
  assert.equal(resA.status, 200);
  assert.equal(resA.activeJobs.length, 1);
  assert.equal(resA.activeJobs[0].label, "Takvim üretiliyor");
  assert.equal(resA.openPulls.length, 1);
  assert.equal(resA.openPulls[0].number, 7);
  assert.equal(resA.activeBranches.length, 1);
  assert.equal(resA.activeBranches[0].branch, "ozellik/takvim");
  assert.equal(resA.recentCommits[0].message, "Randevu takvimi eklendi");
  assert.equal(resA.agentSessions.length, 0);
  assert.equal(resA.summary.activeCount, 3);

  // User B does not see A's items
  const resB = await call("GET", "me/open-developments", null, regB.token);
  assert.equal(resB.status, 200);
  assert.equal(resB.openPulls[0].number, 99);
  assert.ok(resB.openPulls.every(p => p.appId === "app-b-1"));
  assert.equal(resB.agentSessions.length, 0);

  // Admin sees agentSessions
  const resAdmin = await call("GET", "me/open-developments", null, admin.token);
  assert.equal(resAdmin.status, 200);
  assert.ok(resAdmin.agentSessions.some(s => s.id === "as-1" && s.prNumber === 452));

  // /api/dot/state returns openDevelopments
  const dotState = await call("GET", "dot/state", null, regA.token);
  assert.equal(dotState.status, 200);
  assert.equal(dotState.openDevelopments?.openPulls?.[0]?.number, 7);
  assert.equal(dotState.openDevelopments?.agentSessions?.length, 0);

  // /api/ai/copilot injects openDevelopments dynamic context into model messages
  const copilotRes = await call("POST", "ai/copilot", {
    mode: "sohbet",
    messages: [{ role: "user", content: "Açık PR durumunu özetle" }]
  }, regA.token);
  assert.equal(copilotRes.status, 200);
  const sentMessages = gemini.seen.at(-1)?.body?.messages || [];
  assert.ok(sentMessages.some(m => typeof m.content === "string" && m.content.includes("ozellik/takvim") && m.content.includes('"number":7')));
});

test("dot-brain araç kataloğu, buildDotSystemContext ve parseSovereignReply commit/PR/push onay önerilerini doğrular", () => {
  for (const toolName of ["commit_hazirla", "pr_birlestir", "push_ve_yayinla"]) {
    const entry = DOT_TOOL_CATALOG.find(t => t.name === toolName);
    assert.ok(entry, toolName + " katalogda olmalı");
    assert.equal(entry.auto, false, toolName + " her zaman kullanıcı onayı beklemeli");
  }

  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, html TEXT, github_repo TEXT, updated TEXT);
    CREATE TABLE project_commits(app_id TEXT, sha TEXT, parent TEXT, message TEXT, html TEXT, created TEXT);
    CREATE TABLE project_branches(app_id TEXT, name TEXT, head TEXT);
    CREATE TABLE project_pulls(app_id TEXT, number INTEGER, head TEXT, base TEXT, title TEXT, state TEXT, head_sha TEXT, updated TEXT);
    CREATE TABLE ai_jobs(id TEXT PRIMARY KEY, user_id TEXT, kind TEXT, status TEXT, label TEXT, created INTEGER);
    CREATE TABLE user_keys(user_id TEXT, provider TEXT, enc TEXT, last4 TEXT);
    CREATE TABLE dot_reminders(id TEXT, user_id TEXT, project_id TEXT, title TEXT, due INTEGER, state TEXT);
    CREATE TABLE agent_projects(id TEXT PRIMARY KEY, repo TEXT, title TEXT);
    CREATE TABLE agent_sessions(id TEXT PRIMARY KEY, project_id TEXT, title TEXT, branch TEXT, pr_number INTEGER, pr_url TEXT, status TEXT, updated TEXT);
    CREATE TABLE hostinger_deploys(user_id TEXT, app_id TEXT, domain TEXT, status TEXT, live_url TEXT, error TEXT, updated INTEGER);
  `);
  db.prepare("INSERT INTO apps VALUES(?,?,?,?,?,?)").run("a1", "u1", "Vitrin", "<html></html>", "u1/vitrin", "2026-12-17");
  db.prepare("INSERT INTO project_branches VALUES(?,?,?)").run("a1", "ozellik/kart", "s2");
  db.prepare("INSERT INTO project_pulls VALUES(?,?,?,?,?,?,?,?)").run("a1", 12, "ozellik/kart", "main", "Kart PR", "open", "s2", "2026-12-17");

  const sysCtx = buildDotSystemContext({ db, user: { id: "u1", name: "Test" }, adminMode: false });
  assert.equal(sysCtx.openDevelopments.openPulls[0].number, 12);
  assert.equal(sysCtx.openDevelopments.activeBranches[0].branch, "ozellik/kart");
  const listDirect = listOpenDevelopments(db, { id: "u1" }, { adminMode: false });
  assert.equal(listDirect.summary.activeCount, 2);
  db.close();

  // Valid commit / merge_pr / push_publish proposals
  const cOk = parseSovereignReply(JSON.stringify({
    reply: "Commit kartını hazırladım.",
    proposal: { kind: "commit", message: "Sepet bileşeni eklendi", branch: "ozellik/sepet", appId: "a1" }
  }));
  assert.deepEqual(cOk.proposal, { kind: "commit", message: "Sepet bileşeni eklendi", branch: "ozellik/sepet", appId: "a1" });

  const mOk = parseSovereignReply(JSON.stringify({
    reply: "PR #12 birleştirme kartı hazır.",
    proposal: { kind: "merge_pr", number: 12, branch: "ozellik/kart", into: "main", title: "Kart PR", appId: "a1" }
  }));
  assert.deepEqual(mOk.proposal, { kind: "merge_pr", number: 12, branch: "ozellik/kart", into: "main", title: "Kart PR", appId: "a1" });

  const pOk = parseSovereignReply(JSON.stringify({
    reply: "Push ve yayın kartı hazır.",
    proposal: { kind: "push_publish", target: "both", branch: "main", domain: "OrnekSite.com", appId: "a1" }
  }));
  assert.deepEqual(pOk.proposal, { kind: "push_publish", target: "both", branch: "main", domain: "orneksite.com", appId: "a1" });

  // Invalid proposals rejected safely
  const cBad = parseSovereignReply(JSON.stringify({
    reply: "Geçersiz commit",
    proposal: { kind: "commit", message: "x", branch: "../bad" }
  }));
  assert.equal(cBad.proposal, undefined);

  const mBad = parseSovereignReply(JSON.stringify({
    reply: "Geçersiz merge",
    proposal: { kind: "merge_pr", branch: "../traversal" }
  }));
  assert.equal(mBad.proposal, undefined);

  const pBad = parseSovereignReply(JSON.stringify({
    reply: "Geçersiz push",
    proposal: { kind: "push_publish", target: "unknown", domain: "not a domain" }
  }));
  assert.equal(pBad.proposal, undefined);
});

test("Faz 2 ön yüz sözleşmeleri ve yerleşim/erişilebilirlik düzeltmeleri korunur", () => {
  const dotJs = readFileSync(join(rootDir, "spectrum/dot.js"), "utf8");
  const sevenPages = readFileSync(join(rootDir, "spectrum/seven-pages.js"), "utf8");
  const otiCss = readFileSync(join(rootDir, "spectrum/oti.css"), "utf8");
  const dotCss = readFileSync(join(rootDir, "spectrum/dot.css"), "utf8");
  const dotStageCss = readFileSync(join(rootDir, "spectrum/dot-stage.css"), "utf8");
  const indexHtml = readFileSync(join(rootDir, "index.html"), "utf8");

  // MagicOrb repositioned to avoid centered composer overlap
  assert.match(sevenPages, /orbPos.*\{side:"r",y:\.84\}/);
  assert.ok(!sevenPages.includes('id="cp-dev-stage"'));
  assert.ok(!sevenPages.includes('class="cp-opendevs"'));
  assert.ok(!sevenPages.includes("ag-ready-strip"));
  assert.ok(sevenPages.includes("gm-home-starter-pills"));

  // Quick call button lives inside .gm-dot-head (before .gm-dot-workspace) and only once in composer bar check
  // v9.37.0: başlık kompakt komuta çubuğu (gm-dot-head oti-cmd) oldu; görüşme düğmesi yine başlıkta ve tek.
  const headIdx = dotJs.indexOf('<header class="gm-dot-head oti-cmd"');
  const wsIdx = dotJs.indexOf('<div class="gm-dot-workspace">');
  const callIdx = dotJs.indexOf('gm-dot-quick-call" + (callActive');
  assert.ok(headIdx > 0 && wsIdx > headIdx, ".gm-dot-head ve .gm-dot-workspace bulunmalı");
  assert.ok(callIdx > headIdx && callIdx < wsIdx, ".gm-dot-quick-call üst başlıkta olmalı");
  assert.equal(dotJs.indexOf('gm-dot-quick-call" + (callActive', callIdx + 10), -1, "alt çubukta yinelenen call düğmesi olmamalı");

  // Clean merge-preview check before merge
  assert.ok(dotJs.includes("/git/merge-preview?branches="));
  assert.ok(!dotJs.includes("oti-opendevs"));
  assert.ok(dotJs.includes("Teknik Alan"));

  // Layout fixes
  assert.ok(dotStageCss.includes("--work-bar-h"));
  assert.match(dotCss, /\.gm-dot-sheet\{[\s\S]*?z-index:48/);
  assert.ok(otiCss.includes("@media(prefers-reduced-motion:no-preference)"));
  assert.ok(otiCss.includes(".gm-live-icon{animation:gmLivePulse"));
  assert.ok(otiCss.includes("@media(prefers-reduced-motion:reduce){.gm-live-icon{animation:none!important}}"));
  assert.ok(otiCss.includes(".oti-conversation .gm-dot-log:has(> .gm-dot-empty)::before"));

  // index.html version (>= 9.8.0) & Faz 2/3 cache busters
  const verMatch = indexHtml.match(/const VERSION="(\d+)\.(\d+)\.(\d+)";/);
  assert.ok(verMatch, "index.html içinde semver VERSION bulunmalı");
  const [, maj, min, pat] = verMatch.map(Number);
  assert.ok(maj > 9 || (maj === 9 && (min > 8 || (min === 8 && pat >= 0))), `VERSION >= 9.8.0 olmalı (bulunan: ${verMatch[1]}.${verMatch[2]}.${verMatch[3]})`);
  assert.ok(indexHtml.includes('{v:"9.8.0"'), "9.8.0 sürüm notu CHANGELOG içinde korunmalı");
  for (const asset of ["dot.css", "dot-stage.css", "dot.js", "assistant-chat.css", "oti.css", "seven-pages.js"]) {
    assert.match(indexHtml, new RegExp(`${asset.replace(".", "\\.")}\\?v=9\\.(?:[89]|\\d{2,})\\.\\d+`), `${asset} ?v>=9.8.0 olmalı`);
  }

  // Merge conflict formatting, PR filtering, approval card layout, and unlayered tab contrast contracts
  assert.ok(dotJs.includes("formatMergeConflicts"), "formatMergeConflicts yardımcısı dot.js içinde olmalı");
  assert.ok(!dotJs.includes(".conflicts.join("), "ham conflicts nesne dizisi doğrudan .join() edilmemeli");
  assert.ok(!dotJs.includes("gm-dot-ask-actions"), "tanımsız gm-dot-ask-actions sınıfı kalmamalı");
  assert.ok(dotJs.includes("gm-dot-actions"), "Git onay kartları gm-dot-actions kullanmalı");
  assert.ok(dotJs.includes("closedOrMergedPrKeys"), "Stüdyo akışı kapalı/birleşmiş PR’ları elemeli");
  assert.ok(dotJs.includes("head: brObj?.head"), "/git/merge isteği fromHead yerine head göndermeli");
  assert.ok(!dotJs.includes("fromHead:"), "eskimiş fromHead parametresi olmamalı");
  assert.ok(dotJs.includes("&repo="), "GitHub merge-preview çağrıları repo parametresini taşımalı");
  const unlayeredIdx = otiCss.indexOf("/* Unlayered controls");
  assert.ok(unlayeredIdx > 0, "oti.css içinde katmansız sekme kuralları bloğu bulunmalı");
  const layeredPart = otiCss.slice(0, unlayeredIdx);
  const unlayeredPart = otiCss.slice(unlayeredIdx);
  assert.ok(!layeredPart.includes(".oti-flow-tabs button[aria-selected=true]"), "aktif sekme kuralı @layer oti içinde ezilmemeli");
  assert.ok(unlayeredPart.includes(".oti-flow-tabs button[aria-selected=true],.cp-stage-tabs button[aria-selected=true]"), "aktif sekme kuralı katmansız tanımlanmalı");
  assert.ok(unlayeredPart.includes("color:var(--oti-bg);-webkit-text-fill-color:var(--oti-bg)"), "aktif sekmede yüksek kontrastlı metin rengi korunmalı");
});

test("listOpenDevelopments birleştirilmiş dalları açık geliştirme listesinden çıkarır", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, html TEXT, github_repo TEXT, updated TEXT);
    CREATE TABLE project_commits(app_id TEXT, sha TEXT, parent TEXT, message TEXT, html TEXT, created TEXT);
    CREATE TABLE project_branches(app_id TEXT, name TEXT, head TEXT);
    CREATE TABLE project_pulls(app_id TEXT, number INTEGER, head TEXT, base TEXT, title TEXT, state TEXT, head_sha TEXT, updated TEXT);
    CREATE TABLE ai_jobs(id TEXT PRIMARY KEY, user_id TEXT, kind TEXT, status TEXT, label TEXT, created INTEGER);
    CREATE TABLE agent_projects(id TEXT PRIMARY KEY, repo TEXT, title TEXT);
    CREATE TABLE agent_sessions(id TEXT PRIMARY KEY, project_id TEXT, title TEXT, branch TEXT, pr_number INTEGER, pr_url TEXT, status TEXT, updated TEXT);
  `);
  db.prepare("INSERT INTO apps VALUES(?,?,?,?,?,?)").run("a1", "u1", "Sıram Geldi", "<html></html>", null, "2026-12-17");
  db.prepare("INSERT INTO project_commits VALUES(?,?,?,?,?,?)").run("a1", "c_main_1", null, "İlk kayıt", "<html>1</html>", "2026-12-17T01:00:00Z");
  db.prepare("INSERT INTO project_commits VALUES(?,?,?,?,?,?)").run("a1", "c_merge_1", "c_main_1", "PR #1 birleştir: oti/siram-geldi-x88o → main", "<html>2</html>", "2026-12-17T02:00:00Z");
  db.prepare("INSERT INTO project_commits VALUES(?,?,?,?,?,?)").run("a1", "c_feat_2", "c_main_1", "Yeni düzen", "<html>3</html>", "2026-12-17T03:00:00Z");
  db.prepare("INSERT INTO project_branches VALUES(?,?,?)").run("a1", "main", "c_merge_1");
  db.prepare("INSERT INTO project_branches VALUES(?,?,?)").run("a1", "oti/siram-geldi-x88o", "c_merge_1");
  db.prepare("INSERT INTO project_branches VALUES(?,?,?)").run("a1", "oti/siram-geldi-rcb5", "c_feat_2");
  db.prepare("INSERT INTO project_pulls VALUES(?,?,?,?,?,?,?,?)").run("a1", 1, "oti/siram-geldi-x88o", "main", "İlk PR", "merged", "c_merge_1", "2026-12-17T02:00:00Z");
  db.prepare("INSERT INTO project_pulls VALUES(?,?,?,?,?,?,?,?)").run("a1", 2, "oti/siram-geldi-rcb5", "main", "İkinci PR", "open", "c_feat_2", "2026-12-17T03:00:00Z");

  const res = listOpenDevelopments(db, { id: "u1" }, { adminMode: false });
  assert.deepEqual(res.activeBranches.map(b => b.branch), ["oti/siram-geldi-rcb5"]);
  assert.deepEqual(res.openPulls.map(p => p.number), [2]);

  // main ilerlediğinde de birleşmiş dal yeniden aktif görünmemeli
  db.prepare("INSERT INTO project_commits VALUES(?,?,?,?,?,?)").run("a1", "c_main_2", "c_merge_1", "Ana dalda yeni güncelleme", "<html>2b</html>", "2026-12-17T04:00:00Z");
  db.prepare("UPDATE project_branches SET head=? WHERE app_id=? AND name=?").run("c_main_2", "a1", "main");
  const resAfterMainAdvance = listOpenDevelopments(db, { id: "u1" }, { adminMode: false });
  assert.deepEqual(resAfterMainAdvance.activeBranches.map(b => b.branch), ["oti/siram-geldi-rcb5"]);
  assert.deepEqual(resAfterMainAdvance.openPulls.map(p => p.number), [2]);
  db.close();
});
