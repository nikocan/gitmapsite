import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SERVER = fileURLToPath(new URL("server.mjs", import.meta.url));
const MODEL = "gemini-2.5-pro";
const PAGE = '<!doctype html><html><head><title>Taslak</title></head><body><h1>Randevu</h1><p>Gün ve saat seçerek yeni bir randevu oluşturabilirsin.</p><button type="button">Randevu ekle</button><script>const ready = true;</script></body></html>';
const jsonReply = (res, content) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify({ choices: [{ message: { content }, finish_reason: "stop" }], usage: { total_tokens: 100 } })); };
const chunk = content => "data: " + JSON.stringify({ choices: [{ delta: { content } }] }) + "\n\n";
const readEvents = text => text.split("\n").filter(line => line.startsWith("data: ")).map(line => JSON.parse(line.slice(6)));

async function fixture(t, replies = [PAGE]) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-lifecycle-"));
  const seen = [];
  const ai = http.createServer(async (req, res) => {
    try {
      if (req.url.endsWith("/models")) { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ data: [{ id: MODEL }] })); return; }
      let raw = ""; for await (const part of req) raw += part;
      const body = JSON.parse(raw); seen.push(body);
      const reply = replies[Math.min(seen.length - 1, replies.length - 1)];
      if (typeof reply === "function") await reply(res, body);
      else jsonReply(res, reply);
    } catch (error) { res.destroy(error); }
  });
  ai.listen(0, "127.0.0.1"); await once(ai, "listening");
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"),
    TEST_GEMINI_BASE: "http://127.0.0.1:" + ai.address().port + "/v1", GEMINI_API_KEY: "AIzaSyTestFixture123456789",
    AI_BASE: "", AI_KEY: "", AI_MODEL: MODEL, AI_MODELS: MODEL,
    AI_FALLBACKS: "", OPENROUTER_API_KEY: "", OPENAI_API_KEY: "", ANTHROPIC_API_KEY: "",
    GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", HELPER_MODEL: "off", AI_PROFILE_AUTO: "0", SIGNUP_CREDITS: "200" };
  let child, base, token, stderr = "";
  const stop = async () => { if (child && child.exitCode === null) { const exit = once(child, "exit"); child.kill(); await exit; } };
  const start = async () => {
    child = spawn(process.execPath, [SERVER], { env, stdio: ["ignore", "pipe", "pipe"] });
    child.stderr.on("data", data => { stderr += data; });
    base = await new Promise((resolve, reject) => {
      let output = ""; const timeout = setTimeout(() => reject(new Error("Sunucu başlamadı: " + stderr)), 20000);
      const onData = data => { output += data; const match = output.match(/API :(\d+)/); if (match) { clearTimeout(timeout); child.stdout.off("data", onData); resolve("http://127.0.0.1:" + match[1]); } };
      child.stdout.on("data", onData);
      child.once("error", error => { clearTimeout(timeout); reject(error); });
    });
  };
  t.after(async () => { await stop(); ai.closeAllConnections(); await new Promise(resolve => ai.close(resolve)); rmSync(dir, { recursive: true, force: true }); });
  await start();
  const request = (method, path, body) => fetch(base + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const api = async (method, path, body) => { const response = await request(method, path, body); const value = await response.json(); assert.ok(response.ok, path + ": " + JSON.stringify(value)); return value; };
  token = (await api("POST", "/api/auth/register", { email: "life" + randomBytes(5).toString("hex") + "@example.test", password: "uzun-bir-sifre-123" })).token;
  const open = async (body = {}) => {
    const response = await request("POST", "/api/ai/generate", { prompt: "Randevu ekranını hazırla", model: MODEL, caps: false, stream: true, ...body });
    assert.equal(response.status, 200);
    const events = []; let ended = false, buffer = "";
    const finished = (async () => {
      const decoder = new TextDecoder();
      for await (const data of response.body) {
        buffer += decoder.decode(data, { stream: true }); let at;
        while ((at = buffer.indexOf("\n")) >= 0) { const line = buffer.slice(0, at); buffer = buffer.slice(at + 1); if (line.startsWith("data: ")) events.push(JSON.parse(line.slice(6))); }
      }
    })().catch(() => {}).finally(() => { ended = true; });
    const waitFor = async predicate => {
      const deadline = Date.now() + 8000;
      while (!events.some(predicate)) { assert.ok(!ended, "Akış beklenen olaydan önce kapandı: " + JSON.stringify(events)); assert.ok(Date.now() < deadline, "Olay zamanında gelmedi: " + JSON.stringify(events)); await new Promise(resolve => setTimeout(resolve, 10)); }
      return events.find(predicate);
    };
    return { events, finished, waitFor };
  };
  return { seen, api, request, open, restart: async () => { await stop(); await start(); }, credits: async () => (await api("GET", "/api/auth/me")).user.credits };
}

test("gerçek bağlantı beklenirken etkinlik gelir; dosya sonucu tarayıcı testi yapıldı demez", async t => {
  let release; const gate = new Promise(resolve => { release = resolve; });
  const f = await fixture(t, [async res => { await gate; jsonReply(res, PAGE); }]);
  const s = await f.open();
  await s.waitFor(e => e.t === "activity" && e.event.id.endsWith(":model-connection") && e.event.status === "running");
  assert.ok(!s.events.some(e => e.t === "done"));
  release(); await s.finished;
  const done = s.events.find(e => e.t === "done");
  assert.ok(done, JSON.stringify(s.events));
  assert.equal(done.outcome, "ready_for_review");
  assert.equal(done.verification.status, "not_run");
  assert.equal(done.verification.checks.find(c => c.id === "runtime").status, "not_run");
  const connection = s.events.filter(e => e.t === "activity" && e.event.id.endsWith(":model-connection"));
  assert.deepEqual(connection.map(e => e.event.status), ["running", "completed"]);
  assert.equal(connection[0].event.id, connection[1].event.id);
  assert.ok(connection[1].event.seq > connection[0].event.seq);
});

test("görsel referansın becerileri model çağrısından önce ve belge kontrolü sonuçta görünür", async t => {
  const f = await fixture(t);
  const s = await f.open({ prompt: "Referansa göre randevu uygulaması üret", kind: "app", settings: { visualReference: true } });
  await s.finished;
  const activities = s.events.filter(e => e.t === "activity").map(e => e.event);
  const find = id => activities.find(e => e.id.endsWith(":" + id));
  assert.ok(find("reference-input"));
  assert.equal(find("design-direction").text, "Görsel referanstan özgün tasarım");
  assert.ok(find("design-skills").seq < find("model-connection").seq);
  assert.match(f.seen[0].messages.map(m => m.content).join("\n"), /Görsel referanstan özgün tasarım/);
  assert.deepEqual(activities.filter(e => e.id.endsWith(":design-checks")).map(e => e.status), ["running", "completed"]);
  assert.equal(s.events.find(e => e.t === "done").verification.checks.find(c => c.id === "runtime").status, "not_run");
});

test("kısmi otomatik onarım kalan sözdizimi hatalarını başarılı göstermez", async t => {
  const broken = PAGE.replace("const ready = true;", "const first = ;").replace("</body>", "<script>const second = ;</script></body>");
  const f = await fixture(t, [broken, "<<<ARA\nconst first = ;\n===\nconst first = true;\n>>>YAZ"]);
  const s = await f.open(); await s.finished;
  const done = s.events.find(e => e.t === "done");
  assert.ok(done, JSON.stringify(s.events));
  assert.equal(f.seen.length, 2);
  assert.equal(done.autoFixed, 1);
  assert.equal(done.outcome, "needs_attention");
  assert.equal(done.verification.status, "failed");
  assert.equal(done.scriptErrors.length, 1);
  assert.ok(done.activities.some(e => e.id.endsWith(":script-repair") && e.status === "failed"));
});

test("kısmi akıştan sonra gelen sağlayıcı hatası, son satırda yeni satır olmasa da kaybolmaz", async t => {
  const f = await fixture(t, [async res => {
    res.writeHead(200, { "Content-Type": "text/event-stream" }); res.write(chunk(PAGE));
    res.end('data: {"error":{"message":"provider stream failed"}}');
  }]);
  const before = await f.credits(); const s = await f.open(); await s.finished;
  assert.ok(s.events.some(e => e.t === "delta"));
  assert.ok(!s.events.some(e => e.t === "done"));
  const error = s.events.find(e => e.t === "error");
  assert.equal(error.status, 502);
  assert.match(error.error, /provider stream failed/);
  assert.equal(await f.credits(), before);
  assert.ok(s.events.some(e => e.t === "activity" && e.event.status === "failed"));
});

test("bulut işinde iptal isteği terminal sonuç değildir; iptal sonrasında kredi alınmaz", async t => {
  const f = await fixture(t, [async res => {
    res.writeHead(200, { "Content-Type": "text/event-stream" }); res.write(chunk("<!doctype html><html><body>"));
    await once(res, "close");
  }]);
  const before = await f.credits(); const s = await f.open({ job: true });
  const job = await s.waitFor(e => e.t === "job"); await s.waitFor(e => e.t === "delta");
  const ack = await f.api("POST", "/api/ai/jobs/" + job.id + "/cancel", {});
  assert.equal(ack.status, "cancelling"); assert.equal(ack.cancelRequested, true);
  await s.finished;
  const error = s.events.find(e => e.t === "error");
  assert.equal(error.cancelled, true); assert.equal(error.status, 499);
  assert.ok(!s.events.some(e => e.t === "done")); assert.equal(await f.credits(), before);
  const replay = readEvents(await (await f.request("GET", "/api/ai/jobs/" + job.id + "/stream")).text());
  assert.equal(replay.find(e => e.t === "error").status, 499);
  assert.ok(replay.filter(e => e.t === "activity").every(e => e.event.status !== "running"));
});

test("otomatik sözdizimi onarımı da iptali dinler; yarım onarım ücretlendirilmez", async t => {
  const broken = PAGE.replace("const ready = true;", "const broken = ;");
  const f = await fixture(t, [broken, async res => { res.writeHead(200, { "Content-Type": "application/json" }); res.flushHeaders(); await once(res, "close"); }]);
  const before = await f.credits(); const s = await f.open({ job: true });
  const job = await s.waitFor(e => e.t === "job");
  await s.waitFor(e => e.t === "activity" && e.event.id.endsWith(":script-repair") && e.event.status === "running");
  await f.api("POST", "/api/ai/jobs/" + job.id + "/cancel", {}); await s.finished;
  assert.equal(s.events.find(e => e.t === "error").cancelled, true);
  assert.ok(!s.events.some(e => e.t === "done")); assert.equal(await f.credits(), before);
});

test("iş sonucu ve son etkinlikler yeniden başlatma sonrası aynı kimlik ve sırayla alınır", async t => {
  const f = await fixture(t); const s = await f.open({ job: true }); await s.finished;
  const job = s.events.find(e => e.t === "job"), done = s.events.find(e => e.t === "done");
  assert.ok(done); await f.restart();
  const replay = readEvents(await (await f.request("GET", "/api/ai/jobs/" + job.id + "/stream")).text());
  assert.deepEqual(replay.filter(e => e.t === "activity").map(e => e.event), done.activities);
  assert.equal(new Set(done.activities.map(e => e.id)).size, done.activities.length);
  assert.deepEqual(done.activities.map(e => e.seq), [...done.activities.map(e => e.seq)].sort((a, b) => a - b));
  assert.equal(replay.find(e => e.t === "done").outcome, "ready_for_review");
  const ack = await f.api("POST", "/api/ai/jobs/" + job.id + "/cancel", {});
  assert.equal(ack.status, "done"); assert.equal(ack.cancelRequested, false);
  assert.equal(ack.result.html, done.html);
});

test("sunucu yeniden başladığında sürmekte olan olaylar kesildi durumuna alınır ve yeniden oynatma sabit kalır", async t => {
  const f = await fixture(t, [async res => { res.writeHead(200, { "Content-Type": "text/event-stream" }); res.write(chunk("<!doctype html><html><body>")); await once(res, "close"); }]);
  const s = await f.open({ job: true }); const job = await s.waitFor(e => e.t === "job");
  const generation = await s.waitFor(e => e.t === "activity" && e.event.id.endsWith(":generation"));
  await f.restart(); await s.finished;
  const path = "/api/ai/jobs/" + job.id + "/stream";
  const replay = readEvents(await (await f.request("GET", path)).text());
  const error = replay.find(e => e.t === "error"); assert.match(error.error, /yeniden başladığı/);
  assert.doesNotMatch(error.error, /kredi harcanmadı/);
  const activities = replay.filter(e => e.t === "activity").map(e => e.event);
  assert.ok(activities.every(e => e.status !== "running"));
  const interrupted = activities.find(e => e.id === generation.event.id);
  assert.equal(interrupted.status, "failed"); assert.ok(interrupted.seq > generation.event.seq);
  const again = readEvents(await (await f.request("GET", path)).text());
  assert.deepEqual(again.filter(e => e.t === "activity").map(e => e.event), activities);
});

test("kontrol hatası bulunan taslak proje dalına otomatik kaydedilmez", async t => {
  const broken = PAGE.replace("const ready = true;", "const broken = ;");
  const f = await fixture(t, [broken, "Düzeltemedim."]);
  const { app } = await f.api("POST", "/api/apps", { title: "Randevu", html: PAGE });
  const root = "/api/apps/" + app.id + "/git";
  const head = (await f.api("GET", root + "/branch?name=main")).head;
  const s = await f.open({ job: true, commit: { appId: app.id, branch: "main", source: "gitmapp", head } }); await s.finished;
  const done = s.events.find(e => e.t === "done");
  assert.ok(done, JSON.stringify(s.events)); assert.equal(done.outcome, "needs_attention");
  assert.equal(done.commit.status, "blocked");
  assert.equal((await f.api("GET", root + "/branch?name=main")).head, head);
  assert.ok(!done.activities.some(e => e.id.endsWith(":saving") && e.status === "completed"));
});

test("kaydetme sonucu gerçek bir dal kaydıyla doğrulanır", async t => {
  const f = await fixture(t, [PAGE.replace("Randevu</h1>", "Randevularım</h1>")]);
  const { app } = await f.api("POST", "/api/apps", { title: "Randevu", html: PAGE });
  const root = "/api/apps/" + app.id + "/git";
  const head = (await f.api("GET", root + "/branch?name=main")).head;
  const s = await f.open({ job: true, commit: { appId: app.id, branch: "main", source: "gitmapp", head } }); await s.finished;
  const done = s.events.find(e => e.t === "done");
  assert.ok(done, JSON.stringify(s.events)); assert.equal(done.commit.status, "saved");
  assert.equal((await f.api("GET", root + "/branch?name=main")).head, done.commit.sha);
  assert.ok(done.activities.some(e => e.id.endsWith(":saving") && e.status === "completed"));
  assert.equal(done.verification.status, "not_run");
});

test("kayıt sırasında kayıp dal başarı sayılmaz; geçersiz kayıt isteği üretimden önce reddedilir", async t => {
  const f = await fixture(t); const { app } = await f.api("POST", "/api/apps", { title: "Randevu", html: PAGE });
  const root = "/api/apps/" + app.id + "/git"; const head = (await f.api("GET", root + "/branch?name=main")).head;
  const s = await f.open({ job: true, commit: { appId: app.id, branch: "kayip-dal", source: "gitmapp", head } }); await s.finished;
  const done = s.events.find(e => e.t === "done"); assert.ok(done, JSON.stringify(s.events));
  assert.equal(done.commit.status, "failed"); assert.equal(done.outcome, "needs_attention");
  assert.equal(done.verification.checks.find(c => c.id === "save").status, "failed");
  assert.ok(done.activities.some(e => e.id.endsWith(":saving") && e.status === "failed"));
  const requests = f.seen.length;
  const bad = await f.request("POST", "/api/ai/generate", { prompt: "Randevu", model: MODEL, stream: true, job: true, commit: true });
  assert.equal(bad.status, 400); assert.equal(f.seen.length, requests);
});

test("projenin geliştirme amacı kaydedilir, yeniden açılır ve boyutu sınırlandırılır", async t => {
  const f = await fixture(t); const goal = "Randevu ve ödeme akışını geliştir. ".repeat(100);
  const { app } = await f.api("POST", "/api/apps", { title: "Randevu", html: PAGE, meta: { developmentGoal: "  " + goal + "  " } });
  assert.equal(app.meta.developmentGoal, goal.trim().slice(0, 2400));
  await f.api("PUT", "/api/apps/" + app.id, { meta: { developmentGoal: { invalid: true } } });
  assert.equal((await f.api("GET", "/api/apps/" + app.id)).app.meta.developmentGoal, app.meta.developmentGoal);
});

test("gövdeye sızan ham JS kredisiz otomatik onarım tetikler ve temiz belge döndürür", async t => {
  const leaked = '<!doctype html><html><head><title>Emlak</title></head><body><main><h1>İlanlar</h1></main>const root = document.documentElement; const btn = document.getElementById("t"); btn.addEventListener("click", function(){ localStorage.setItem("k","v"); }); })();</body></html>';
  const fixed = '<!doctype html><html><head><title>Emlak</title></head><body><main><h1>İlanlar</h1></main><script>(function(){const root = document.documentElement; const btn = document.getElementById("t"); if(btn) btn.addEventListener("click", function(){ localStorage.setItem("k","v"); }); })();</script></body></html>';
  const f = await fixture(t, [leaked, fixed]);
  const s = await f.open(); await s.finished;
  const done = s.events.find(e => e.t === "done");
  assert.ok(done, JSON.stringify(s.events));
  assert.equal(f.seen.length, 2, "sızan JS için otomatik onarım çağrısı yapılmalı");
  assert.equal(done.autoFixed, 1);
  assert.equal(done.outcome, "ready_for_review");
  assert.match(done.html, /<script>\(function\(\)/);
});

test("sağlayıcı finish_reason=stop ile HTML'i yarıda keserse devam ettirme otomatik tamamlar", async t => {
  const part1 = "<!doctype html><html><head><title>Emlak</title></head><body><main><h1>İlanlar</h1>" + "<p>İlan satırı</p>".repeat(25);
  const part2 = "<script>const ready = true;</script></main></body></html>";
  const f = await fixture(t, [part1, part2]);
  const s = await f.open(); await s.finished;
  const done = s.events.find(e => e.t === "done");
  assert.ok(done, JSON.stringify(s.events));
  assert.equal(f.seen.length, 2, "eksik </html> olan stop yanıtı tamamlatılmalı");
  assert.equal(done.outcome, "ready_for_review");
  assert.match(done.html, /<\/html>$/);
});

