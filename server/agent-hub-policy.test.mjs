import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { cleanConfig, registerAgentHub } from "./agent-hub.mjs";

const waitFor = async (check) => {
  for (let i = 0; i < 100; i++) { if (check()) return; await new Promise((r) => setImmediate(r)); }
  assert.fail("işlem beklenen duruma ulaşmadı");
};
function fixture(t, opts = {}) {
  const db = opts.db || new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, credits INTEGER); INSERT OR IGNORE INTO users VALUES('owner',1000),('other',1000); CREATE TABLE IF NOT EXISTS credit_log(user_id TEXT, amount INTEGER, reason TEXT);");
  const routes = {}, calls = [], routed = [], scans = [];
  const sites = new Map([1, 2, 3].map((n) => ["s" + n, { id: "s" + n, user_id: "owner", name: "Site " + n, url: "https://example.test", method: "url" }]));
  let serial = Number(db.prepare("SELECT COUNT(*) n FROM sqlite_master").get().n) * 100, time = Date.parse("2026-12-01T05:50:00Z");
  const need = (yes, status, message) => { if (!yes) throw Object.assign(new Error(message), { status }); };
  const core = {
    own: (user, id) => { need(user, 401, "Giriş yapın"); const s = sites.get(id); need(s && s.user_id === user.id, 404, "Site bulunamadı"); return s; },
    siteById: (id) => sites.get(id), agentOf: () => null,
    runScan: async (site, kind) => { scans.push({ site: site.id, kind }); return { score: 90, findings: [], meta: {} }; },
  };
  const hub = registerAgentHub({ db, route: (method, path, fn) => { routes[method + " " + path] = fn; }, need, HttpErr: Error,
    rid: () => "hub" + (++serial), core, aiReady: () => opts.ai !== false,
    userById: (id) => db.prepare("SELECT * FROM users WHERE id=?").get(id), now: () => time,
    resolveRoute: async (user, body, req, kind, exact) => {
      routed.push({ body, kind, exact });
      if (opts.missingModel) throw Object.assign(new Error("Bu model artık katalogda bulunmuyor"), { status: 404 });
      return { model: body.model || "default-model", provider: "gitmapp", credits: opts.cost ?? 2, kind };
    },
    chatWith: async (rt, messages, maxTokens) => {
      calls.push({ rt, messages, maxTokens });
      if (opts.chat) return opts.chat(rt, messages, maxTokens);
      return { text: "Kanıta dayalı öneri. " + "Sınırları ve görevi açıkla. ".repeat(12), model: rt.model, usage: { total_tokens: 20 } };
    },
    charge: (user, rt) => {
      if (opts.chargeFailure) throw new Error("Kredi kaydı tamamlanamadı");
      if (opts.actual != null) rt.credits = opts.actual;
      db.prepare("UPDATE users SET credits=credits-? WHERE id=?").run(rt.credits, user.id);
      db.prepare("INSERT INTO credit_log VALUES(?,?,?)").run(user.id, -rt.credits, "hub");
    },
  });
  t.after(() => { hub.close(); if (!opts.db) db.close(); });
  const call = (method, path, args = {}) => routes[method + " " + path]({ user: { id: "owner" }, params: {}, body: {}, ...args });
  const create = (config = {}) => {
    const { agent } = call("POST", "/api/hub/agents", { body: { service: "seo", name: "Denetçi" } });
    return call("PUT", "/api/hub/agents/:id", { params: { id: agent.id }, body: { config: { tools: [], evals: [{ name: "Kanıt", scenario: "Siteyi incele" }], ...config } } }).agent;
  };
  const read = (id) => call("GET", "/api/hub/agents/:id", { params: { id } });
  const run = (id, siteId = "s1") => call("POST", "/api/hub/agents/:id/run", { params: { id }, body: { siteId, question: "Siteyi incele" } }).run;
  return { db, hub, call, create, read, run, calls, routed, sites, scans, setTime: (value) => { time = Date.parse(value); } };
}

test("eski yapılandırmalar güvenli varsayılan alır; sağlayıcı, model ve limitler sınırlandırılır", () => {
  for (const value of [{}, null, "eski"]) assert.deepEqual(Object.fromEntries(Object.entries(cleanConfig(value)).filter(([k]) => ["provider", "model", "maxTokens", "dailyRuns", "dailyCredits"].includes(k))), { provider: "gitmapp", model: "", maxTokens: 3000, dailyRuns: 10, dailyCredits: 30 });
  const c = cleanConfig({ provider: "gemini", model: " vendor/model ", maxTokens: 20, dailyRuns: 400, dailyCredits: NaN });
  assert.equal(c.provider, "gemini"); assert.equal(c.model, "vendor/model"); assert.equal(c.maxTokens, 512); assert.equal(c.dailyRuns, 100); assert.equal(c.dailyCredits, 30);
  assert.equal(cleanConfig({ provider: "../bad" }).provider, "gitmapp");
});

test("Ajan Merkezi bağlı Gemini hesabını model çağrısına taşır", async (t) => {
  const f = fixture(t);
  const agent = f.create({ provider: "gemini", model: "gemini-2.5-pro" });
  await f.call("POST", "/api/hub/agents/:id/eval", { params: { id: agent.id } });
  assert.equal(f.read(agent.id).agent.provider, "gemini");
  assert.deepEqual(f.routed[0], { body: { provider: "gemini", model: "gemini-2.5-pro" }, kind: "plan", exact: { exact: true } });
});

test("bağlantısı kaldırılmış Gemini hesabı sınav ve çalıştırmaya başlamaz", async (t) => {
  const f = fixture(t, { ai: false });
  const agent = f.create({ provider: "gemini", model: "gemini-2.5-pro", tools: ["scan"] });
  const args = { params: { id: agent.id } };
  assert.throws(() => f.run(agent.id), { status: 412 });
  await assert.rejects(f.call("POST", "/api/hub/agents/:id/eval", args), { status: 412 });
  await assert.rejects(f.call("POST", "/api/hub/agents/:id/improve", args), { status: 412 });
  f.call("POST", "/api/hub/agents/:id/assign", { ...args, body: { siteId: "s1", schedule: "gunluk", startNow: true } });
  f.hub.tick();
  assert.match(f.read(agent.id).assignments[0].lastError, /model hesabı bağlı değil/);
  assert.equal(f.db.prepare("SELECT COUNT(*) n FROM hub_runs").get().n, 0);
  assert.equal(f.scans.length, 0);
  assert.equal(f.calls.length, 0);
});

test("seçilen model katalogdan kaldırılırsa ajan çalışması hata olarak kaydedilir", async (t) => {
  const f = fixture(t, { missingModel: true });
  const agent = f.create({ provider: "gemini", model: "gemini-2.5-pro" });
  const run = f.run(agent.id);
  const read = () => f.call("GET", "/api/hub/runs/:id", { params: { id: run } }).run;
  await waitFor(() => read().status !== "calisiyor");
  assert.equal(read().status, "hata");
  assert.match(read().report, /model artık katalogda bulunmuyor/);
  assert.equal(f.routed.length, 1);
  assert.equal(f.calls.length, 0);
});

test("eşzamanlı sınavlar aynı kalıcı kredi rezervasyonunu paylaşır", async (t) => {
  const pending = [];
  const f = fixture(t, { chat: (rt) => new Promise((resolve) => pending.push(() => resolve({ text: "Öneri", model: rt.model, usage: {} }))) });
  const a = f.create({ model: "vendor/chosen", maxTokens: 700, dailyCredits: 3 });
  const first = f.call("POST", "/api/hub/agents/:id/eval", { params: { id: a.id } });
  await waitFor(() => pending.length === 1);
  assert.equal(f.read(a.id).agent.today.reserved, 2);
  await assert.rejects(f.call("POST", "/api/hub/agents/:id/eval", { params: { id: a.id } }), (e) => e.status === 429);
  assert.equal(f.calls.length, 1, "bütçe dışı çağrı sağlayıcıya gitmedi");
  assert.deepEqual(f.routed[0], { body: { provider: "gitmapp", model: "vendor/chosen" }, kind: "plan", exact: { exact: true } });
  assert.equal(f.calls[0].maxTokens, 700);
  assert.equal(f.calls[0].rt.noFallback, true);
  assert.equal(f.calls[0].rt.noFailover, true, "sağlayıcı hatası seçilmiş modeli sessizce değiştiremez");
  pending.shift()(); await first;
  assert.deepEqual(f.read(a.id).agent.today, { runs: 0, credits: 2, reserved: 0 });
  assert.equal(f.db.prepare("SELECT COUNT(*) n FROM credit_log").get().n, 1);
});

test("run, eval ve improve aynı gün bütçesine uyar ve model ikamesi yapmaz", async (t) => {
  const f = fixture(t);
  const a = f.create({ model: "chosen", maxTokens: 800, dailyCredits: 4 });
  await f.call("POST", "/api/hub/agents/:id/eval", { params: { id: a.id } });
  const id = f.run(a.id);
  await waitFor(() => f.db.prepare("SELECT status FROM hub_runs WHERE id=?").get(id).status !== "calisiyor");
  assert.equal(f.read(a.id).agent.today.credits, 4);
  await assert.rejects(f.call("POST", "/api/hub/agents/:id/improve", { params: { id: a.id } }), (e) => e.status === 429);
  assert.equal(f.calls.length, 2);
  assert.equal(f.db.prepare("SELECT COUNT(*) n FROM hub_ai_usage WHERE status='completed'").get().n, 2);
  const g = fixture(t, { missingModel: true }); const gone = g.create({ model: "removed/model" });
  await assert.rejects(g.call("POST", "/api/hub/agents/:id/eval", { params: { id: gone.id } }), /katalogda/);
  assert.equal(g.calls.length, 0); assert.deepEqual(g.routed[0].exact, { exact: true });
  const failed = g.run(gone.id);
  await waitFor(() => g.db.prepare("SELECT status FROM hub_runs WHERE id=?").get(failed).status !== "calisiyor");
  const result = g.call("GET", "/api/hub/runs/:id", { params: { id: failed } }).run;
  assert.match(result.report, /Kural tabanlı özet/);
  assert.equal(result.meta.model, null);
  assert.ok(result.steps.some((s) => s.tool === "ai" && s.status === "hata" && /katalogda/.test(s.summary)));
  assert.equal(g.calls.length, 0, "kapanan seçilmiş model başka modelle değiştirilmedi");
});

test("iyileştirme sonrası sınav bütçeye takılırsa doğrulanmamış talimat etkin kalmaz", async (t) => {
  const f = fixture(t); const a = f.create({ instructions: "Önceki talimat", dailyCredits: 4 });
  await assert.rejects(f.call("POST", "/api/hub/agents/:id/improve", { params: { id: a.id } }), (e) => e.status === 429);
  const current = f.read(a.id).agent;
  assert.equal(current.config.instructions, "Önceki talimat");
  assert.equal(current.today.credits, 4);
  assert.equal(current.today.reserved, 0);
  assert.equal(f.calls.length, 2, "ilk sınav ve iyileştirme ücretli, sonraki sınav bütçede durdu");
});

test("düşük gerçek ücret rezervasyonu çözer, başarısız ödeme kaydı belirsiz bütçeyi korur", async (t) => {
  const f = fixture(t, { actual: 1 }); const a = f.create({ dailyCredits: 2 });
  await f.call("POST", "/api/hub/agents/:id/eval", { params: { id: a.id } });
  assert.equal(f.calls[0].rt.noFailover, undefined, "otomatik model seçiminin yedek yolu korunur");
  assert.deepEqual(f.read(a.id).agent.today, { runs: 0, credits: 1, reserved: 0 });
  const g = fixture(t, { chargeFailure: true }); const b = g.create({ dailyCredits: 2 });
  await assert.rejects(g.call("POST", "/api/hub/agents/:id/eval", { params: { id: b.id } }), /Kredi kaydı/);
  assert.equal(g.read(b.id).agent.today.reserved, 2);
  await assert.rejects(g.call("POST", "/api/hub/agents/:id/eval", { params: { id: b.id } }), (e) => e.status === 429);
});

test("günlük koşu sınırı eklemeden önce denetlenir ve Türkiye gece yarısında yenilenir", async (t) => {
  const f = fixture(t, { ai: false }); const a = f.create({ dailyRuns: 1 });
  f.setTime("2026-12-01T20:59:00Z"); f.run(a.id);
  assert.throws(() => f.run(a.id, "s2"), (e) => e.status === 429);
  assert.equal(f.db.prepare("SELECT COUNT(*) n FROM hub_runs").get().n, 1);
  f.setTime("2026-12-01T21:00:00Z"); f.run(a.id, "s2");
  assert.equal(f.read(a.id).agent.today.runs, 1);
});

test("saatli görevin metni çalışmaya gider, SQL claim tekrarı engeller", async (t) => {
  const f = fixture(t); const a = f.create();
  f.call("POST", "/api/hub/agents/:id/assign", { params: { id: a.id }, body: { siteId: "s1", schedule: "gunluk", at: "09:00", timeZone: "Europe/Istanbul", weekday: 1, task: "Geciken taramayı özetle", startNow: true } });
  f.hub.tick(); f.hub.tick();
  await waitFor(() => f.calls.length === 1);
  assert.match(f.calls[0].messages[1].content, /Geciken taramayı özetle/);
  assert.equal(f.db.prepare("SELECT COUNT(*) n FROM hub_runs").get().n, 1);
  const x = f.read(a.id).assignments[0];
  assert.equal(x.at, "09:00"); assert.equal(x.timeZone, "Europe/Istanbul"); assert.equal(x.weekday, 1);
  assert.equal(x.lastRun, "2026-12-01T05:50:00.000Z"); assert.equal(x.nextRun, "2026-12-01T06:00:00.000Z"); assert.equal(x.lastError, null);
});

test("zamanlayıcı değişmiş sahipliği tekrar denetler ve başlamamış işi çalıştı saymaz", (t) => {
  const f = fixture(t, { ai: false }); const a = f.create();
  f.call("POST", "/api/hub/agents/:id/assign", { params: { id: a.id }, body: { siteId: "s1", schedule: "gunluk", startNow: true } });
  f.sites.get("s1").user_id = "other";
  f.hub.tick();
  const x = f.read(a.id).assignments[0];
  assert.equal(f.db.prepare("SELECT COUNT(*) n FROM hub_runs").get().n, 0);
  assert.equal(x.lastRun, null); assert.match(x.lastError, /Site bulunamadı/);
  assert.equal(x.nextRun, "2026-12-02T05:50:00.000Z", "eski aralık korunur");
});

test("duraklatılan ajana yeni çalışma ve sınav başlamaz; yetkisiz erişim reddedilir", async (t) => {
  const f = fixture(t, { ai: false }); const a = f.create();
  assert.throws(() => f.call("GET", "/api/hub/agents", { user: null }), (e) => e.status === 401);
  assert.throws(() => f.call("GET", "/api/hub/agents/:id", { params: { id: a.id }, user: { id: "other" } }), (e) => e.status === 404);
  f.call("POST", "/api/hub/agents/:id/assign", { params: { id: a.id }, body: { siteId: "s1", schedule: "gunluk", startNow: true } });
  f.call("POST", "/api/hub/agents/:id/status", { params: { id: a.id }, body: { status: "durduruldu" } });
  f.hub.tick();
  assert.equal(f.read(a.id).agent.today.runs, 0);
  assert.throws(() => f.run(a.id), (e) => e.status === 400);
  await assert.rejects(f.call("POST", "/api/hub/agents/:id/eval", { params: { id: a.id } }), (e) => e.status === 400);
});

test("duraklatma devam eden çalışmayı iptal edilmiş gibi göstermez", async (t) => {
  let finish;
  const f = fixture(t, { chat: (rt) => new Promise((resolve) => { finish = () => resolve({ text: "Tamamlanan analiz", model: rt.model, usage: {} }); }) });
  const a = f.create(); const id = f.run(a.id);
  await waitFor(() => !!finish);
  f.call("POST", "/api/hub/agents/:id/status", { params: { id: a.id }, body: { status: "durduruldu" } });
  assert.equal(f.db.prepare("SELECT status FROM hub_runs WHERE id=?").get(id).status, "calisiyor");
  finish();
  await waitFor(() => f.db.prepare("SELECT status FROM hub_runs WHERE id=?").get(id).status === "bitti");
  assert.equal(f.read(a.id).agent.status, "durduruldu");
});

test("yeniden açılışta yarım iş hata olur, rezervasyon ve önceki kullanım kalır", (t) => {
  const db = new DatabaseSync(":memory:"); t.after(() => db.close());
  const f = fixture(t, { db, ai: false }); const a = f.create(); f.hub.close();
  db.prepare("INSERT INTO hub_runs(id,agent_id,site_id,status,created,credits) VALUES('old',?,'s1','calisiyor','2026-12-01T05:00:00Z',1)").run(a.id);
  db.prepare("INSERT INTO hub_ai_usage(id,agent_id,day,operation,model,reserved,created) VALUES('pending',?,'2026-12-01','eval','m',2,'2026-12-01T05:00:00Z')").run(a.id);
  const g = fixture(t, { db, ai: false });
  assert.equal(db.prepare("SELECT status FROM hub_runs WHERE id='old'").get().status, "hata");
  assert.match(db.prepare("SELECT report FROM hub_runs WHERE id='old'").get().report, /yarıda/);
  assert.equal(db.prepare("SELECT status FROM hub_ai_usage WHERE id='pending'").get().status, "uncertain");
  assert.deepEqual(g.read(a.id).agent.today, { runs: 1, credits: 1, reserved: 2 });
  g.hub.tick(); assert.equal(db.prepare("SELECT COUNT(*) n FROM hub_runs").get().n, 1);
});
