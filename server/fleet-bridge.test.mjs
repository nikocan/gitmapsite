// v7.8.0 Sunucu Ajan Köprüsü & Yönetim Komuta birim testleri:
// SSRF koruması, 401/403 rol izolasyonu, EczaB2B · Oti tek tık ön ayarı,
// HMAC-SHA256 imzalı doğrudan köprü itme, poll/reply akışı ve insan onaylı emirler.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { registerCoreAgent } from "./core-agent.mjs";
import { registerFleet } from "./fleet.mjs";
import {
  APP_AGENT_PRESETS,
  buildAppConnectorGuide,
  validateBridgeUrl,
  assertSafeBridgeTarget,
  signBridgePayload,
  registerFleetBridge
} from "./fleet-bridge.mjs";

function makeBridgeHarness({ allowLocal = false, fetchImpl } = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
    CREATE TABLE mail_log(id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT DEFAULT (datetime('now')), status TEXT, error TEXT, tries INTEGER DEFAULT 0, body TEXT);
    CREATE TABLE orders(id TEXT PRIMARY KEY, created TEXT DEFAULT (datetime('now')), status TEXT DEFAULT 'Yeni talep');
    CREATE TABLE creator_posts(id TEXT PRIMARY KEY, status TEXT, scheduled_at TEXT, updated TEXT DEFAULT (datetime('now')));
    CREATE TABLE ai_jobs(id TEXT PRIMARY KEY, status TEXT, created INTEGER);
    CREATE TABLE cost_events(id INTEGER PRIMARY KEY, created TEXT DEFAULT (datetime('now')), cost REAL);
    CREATE TABLE users(id TEXT PRIMARY KEY, pass TEXT, email_verified INTEGER DEFAULT 0, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT);
    CREATE TABLE dot_agents(id TEXT PRIMARY KEY, active INTEGER DEFAULT 1);
    CREATE TABLE events(id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, category TEXT, query TEXT, meta TEXT, session_id TEXT, created TEXT DEFAULT (datetime('now')));
  `);
  const routes = {};
  const route = (m, p, fn) => { routes[m + " " + p] = fn; };
  const need = (c, s, m) => { if (!c) { const e = new Error(m); e.status = s; throw e; } };
  const encKey = v => "enc:" + v;
  const decKey = v => String(v || "").startsWith("enc:") ? v.slice(4) : v;
  const core = registerCoreAgent({ db, route, need, mailReady: () => true });
  const fleet = registerFleet({
    db, route, need, core, hubUrl: "https://api.gitmapp.com",
    env: { FLEET_MS: "3600000", FLEET_FIRST_MS: "3600000" }
  });
  const bridge = registerFleetBridge({
    db, route, need, fleet, core, encKey, decKey,
    hubUrl: "https://api.gitmapp.com",
    allowLocal, fetchImpl
  });
  const call = (m, p, args = {}) => routes[m + " " + p]({
    params: {},
    body: {},
    url: new URL("http://localhost/"),
    user: { id: "adm-1", name: "Yönetici" },
    req: { headers: {} },
    ...args
  });
  return { db, fleet, bridge, call };
}

test("v7.8.0: Köprü URL SSRF doğrulaması özel IP, kimlik bilgisi ve güvensiz şemaları reddeder", async () => {
  assert.equal(validateBridgeUrl("http://evil.example/hook").ok, false);
  assert.equal(validateBridgeUrl("https://user:pass@eczab2b.com/hook").ok, false);
  assert.equal(validateBridgeUrl("https://127.0.0.1/hook").ok, false);
  assert.equal(validateBridgeUrl("https://10.0.0.5/hook").ok, false);
  assert.equal(validateBridgeUrl("https://169.254.169.254/latest").ok, false);
  assert.equal(validateBridgeUrl("https://eczab2b.com/api/gitmapp/bridge").ok, true);

  assert.equal((await assertSafeBridgeTarget("http://127.0.0.1:4500/bridge", { allowLocal: false })).ok, false);
  assert.equal((await assertSafeBridgeTarget("http://127.0.0.1:4500/bridge", { allowLocal: true })).ok, true);
});

test("v7.8.0: Idempotent EczaB2B · Oti tek tık ön ayarı ve doğrudan HMAC-SHA256 canlı köprü akışı", async t => {
  const received = [];
  const secret = "oti-shared-secret-test-99";
  const mockServer = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", c => chunks.push(c));
    req.on("end", () => {
      const rawBody = Buffer.concat(chunks).toString("utf8");
      const expectedSig = signBridgePayload(secret, rawBody);
      assert.equal(req.headers["x-gitmapp-signature"], expectedSig, "HMAC-SHA256 imzası eşleşmeli");
      const body = JSON.parse(rawBody);
      received.push(body);
      res.setHeader("Content-Type", "application/json");
      if (body.type === "ping") {
        res.end(JSON.stringify({ ok: true, assistant: "Oti", status: "ready" }));
        return;
      }
      if (body.type === "chat") {
        res.end(JSON.stringify({
          reply: "EczaB2B Oti canlı raporu: bugünkü 42 sipariş sorunsuz işlendi, 2 kritik stok var.",
          output: {
            kind: "report",
            title: "EczaB2B Günlük Raporu (Oti)",
            subtitle: "Canlı köprüden üretildi",
            kpis: [{ label: "Sipariş", value: "42", tone: "ok" }, { label: "Kritik Stok", value: "2", tone: "warn" }],
            slides: [{ title: "EczaB2B Özet", subtitle: "Oti Canlı", bullets: ["42 sipariş onaylı", "2 depo alarmı"] }]
          },
          orderProposal: {
            title: "Kritik stok uyarısını yenile",
            command: "stok_kritik_alarm_guncelle --esik=15"
          }
        }));
        return;
      }
      if (body.type === "order") {
        res.end(JSON.stringify({ ok: true, reply: "Oti: Emir başarıyla uygulandı (" + body.title + ")." }));
        return;
      }
      res.statusCode = 400;
      res.end(JSON.stringify({ error: "Bilinmeyen istek" }));
    });
  });

  await new Promise(resolve => mockServer.listen(0, "127.0.0.1", resolve));
  t.after(() => mockServer.close());
  const port = mockServer.address().port;

  const h = makeBridgeHarness({ allowLocal: true });

  // 1) İlk EczaB2B preset çağrısı oluşturur ve gfa_ token döndürür
  const first = await h.call("POST", "/api/admin/fleet/presets/eczab2b");
  assert.equal(first.ok, true);
  assert.equal(first.created, true);
  assert.equal(first.agent.name, "EczaB2B");
  assert.equal(first.agent.assistantName, "Oti");
  assert.match(first.token, /^gfa_/);
  assert.ok(first.connectorGuide?.pollEndpoint && first.connectorGuide?.replyEndpoint && first.connectorGuide?.snippet);

  // 2) İkinci çağrı idempotent olmalı ve token tekrar üretmemeli
  const second = await h.call("POST", "/api/admin/fleet/presets/eczab2b");
  assert.equal(second.created, false);
  assert.equal(second.agent.id, first.agent.id);

  // 3) Doğrudan köprü URL + HMAC secret kaydet ve Test Ping at
  const bridgeUrl = `http://127.0.0.1:${port}/oti/bridge`;
  const saved = await h.call("PUT", "/api/admin/fleet/agents/:id/bridge", {
    params: { id: first.agent.id },
    body: {
      assistantName: "Oti",
      siteUrl: `http://127.0.0.1:${port}`,
      bridgeUrl,
      bridgeSecret: secret,
      bridgeMode: "direct"
    }
  });
  assert.equal(saved.agent.hasBridgeUrl, true);
  assert.equal(saved.agent.hasBridgeSecret, true);

  const ping = await h.call("POST", "/api/admin/fleet/agents/:id/bridge/test", {
    params: { id: first.agent.id }
  });
  assert.equal(ping.ok, true);

  // 4) Canlı sohbet → Oti'den yapılandırılmış rapor + İnsan Onayı bekleyen emir önerisi
  const chatRes = await h.call("POST", "/api/admin/fleet/agents/:id/chat", {
    params: { id: first.agent.id },
    body: { text: "Bugünün sipariş ve stok raporunu ver", requestedOutput: "report" }
  });
  assert.equal(chatRes.mode, "canli_kopru");
  assert.match(chatRes.replyMessage.text, /42 sipariş/);
  assert.equal(chatRes.output.title, "EczaB2B Günlük Raporu (Oti)");
  assert.equal(chatRes.orderProposal.status, "onay_bekliyor");

  // 5) Yöneticinin onayı olmadan özel emir gitmiş sayılmaz; karar sonrası imzalı iletilir
  const decided = await h.call("POST", "/api/admin/fleet/agents/:id/orders/:oid/decide", {
    params: { id: first.agent.id, oid: chatRes.orderProposal.id },
    body: { approve: true, note: "Yönetici onayladı" }
  });
  assert.equal(decided.order.status, "tamam");
  assert.match(decided.order.result_text, /Emir başarıyla uygulandı/);
  assert.deepEqual(received.map(r => r.type), ["ping", "chat", "order"]);
});

test("v7.8.0: Outbound poll/reply aktarım akışı (gfa_ Bearer) ve yönetici çıktı üreteci", async () => {
  const h = makeBridgeHarness();
  const preset = await h.call("POST", "/api/admin/fleet/presets/eczab2b");
  const aid = preset.agent.id;
  const bearer = "Bearer " + preset.token;

  // Poll kipiyle mesaj kuyruğa alınır (ajan_bekliyor)
  await h.call("PUT", "/api/admin/fleet/agents/:id/bridge", {
    params: { id: aid },
    body: { bridgeMode: "poll" }
  });
  const queuedChat = await h.call("POST", "/api/admin/fleet/agents/:id/chat", {
    params: { id: aid },
    body: { text: "Depo sağlık taraması ve özet ver" }
  });
  assert.equal(queuedChat.mode, "telemetri_kuyruk");
  assert.equal(queuedChat.userMessage.status, "ajan_bekliyor");

  // Özel emir → onay_bekliyor → yönetici onaylayınca onaylandi_kuyrukta
  const ord = await h.call("POST", "/api/admin/fleet/agents/:id/orders", {
    params: { id: aid },
    body: { title: "Gece senkronu çalıştır", commandText: "sync_night_batch" }
  });
  assert.equal(ord.order.status, "onay_bekliyor");
  await h.call("POST", "/api/admin/fleet/agents/:id/orders/:oid/decide", {
    params: { id: aid, oid: ord.order.id },
    body: { approve: true }
  });

  // Uzak Oti ajanından geçersiz token 401
  assert.throws(() => h.call("GET", "/api/fleet/bridge/poll", { req: { headers: { authorization: "Bearer bad" } } }), { status: 401 });

  // Uzak Oti geçerli token ile kuyruğu çeker
  const polled = h.call("GET", "/api/fleet/bridge/poll", { req: { headers: { authorization: bearer } } });
  assert.equal(polled.ok, true);
  assert.equal(polled.prompts.length, 1);
  assert.equal(polled.orders.length, 1);
  assert.equal(polled.orders[0].command_text, "sync_night_batch");

  // Uzak Oti yanıt gönderir → mesaj ve emir tamam olur
  const replied = h.call("POST", "/api/fleet/bridge/reply", {
    req: { headers: { authorization: bearer } },
    body: {
      messageId: polled.prompts[0].id,
      orderId: polled.orders[0].id,
      reply: "Oti: Gece senkronu tamamlandı, hata oranı %0.",
      status: "tamam",
      output: { kind: "presentation", title: "Oti Gece Sunumu", slides: [{ title: "Durum", bullets: ["Hata %0"] }] }
    }
  });
  assert.equal(replied.ok, true);

  const conv = h.call("GET", "/api/admin/fleet/agents/:id/conversation", { params: { id: aid } });
  assert.ok(conv.messages.some(m => /Hata oranı %0|hata oranı %0/i.test(m.text)));
  assert.equal(conv.orders.find(o => o.id === ord.order.id).status, "tamam");

  // Merkez çıktı üreteci 3 türü de üretir
  for (const kind of ["report", "presentation", "showcase"]) {
    const outRes = h.call("POST", "/api/admin/command-center/output", {
      body: { kind, fleetAgentId: aid, topic: "Yönetim kurulu" }
    });
    assert.equal(outRes.ok, true);
    assert.equal(outRes.output.kind, kind);
    assert.ok(Array.isArray(outRes.output.slides) && outRes.output.slides.length >= 1);
    assert.ok(Array.isArray(outRes.output.charts) && outRes.output.charts.length >= 1);
  }
});

const serverFile = fileURLToPath(new URL("server.mjs", import.meta.url));
test("v7.8.0: Komuta ve köprü HTTP uçları misafir (401) ve üye (403) erişimini reddeder", async t => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-bridge-"));
  const env = {
    ...process.env,
    PORT: "0",
    DB_PATH: join(dir, "db"),
    ADMIN_EMAIL: "owner@example.test",
    SECRET: crypto.randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "",
    GOOGLE_CLIENT_ID: "",
    CORE_FIRST_SCAN_MS: "3600000",
    FLEET_FIRST_MS: "3600000"
  };
  const password = execFileSync(process.execPath, [serverFile, "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [serverFile], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => {
    if (child.exitCode === null) {
      const end = once(child, "exit");
      child.kill();
      await end;
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const req = async (m, p, body, tok) => {
    const r = await fetch(`http://127.0.0.1:${port}/api/${p}`, {
      method: m,
      headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    return { status: r.status, ...(await r.json()) };
  };
  const adminTok = (await req("POST", "auth/login", { email: env.ADMIN_EMAIL, password })).token;
  const userTok = (await req("POST", "auth/register", { email: "member@example.test", password: crypto.randomBytes(12).toString("hex") })).token;

  assert.equal((await req("GET", "admin/command-center/overview")).status, 401);
  assert.equal((await req("GET", "admin/command-center/overview", null, userTok)).status, 403);
  assert.equal((await req("POST", "admin/fleet/presets/eczab2b", {}, userTok)).status, 403);

  assert.equal((await req("GET", "admin/dot/approvals")).status, 401);
  assert.equal((await req("GET", "admin/dot/approvals", null, userTok)).status, 403);
  const { agent, token } = await req("POST", "admin/fleet/agents", { name: "Test sunucusu" }, adminTok);
  const base = "admin/fleet/agents/" + agent.id + "/orders";
  const { order } = await req("POST", base, { commandText: "Rapor taslağını hazırla" }, adminTok);
  const queue = await req("GET", "admin/dot/approvals", null, adminTok);
  assert.equal(queue.status, 200);
  assert.equal(queue.items[0].id, order.id);
  assert.equal(queue.items[0].agentId, agent.id);
  assert.equal(queue.items[0].target, "Test sunucusu");
  assert.equal(queue.items[0].source, "order");
  assert.deepEqual((await req("GET", "dot/approvals", null, userTok)).items, []);
  assert.equal((await req("POST", base + "/" + order.id + "/decide", { approve: false }, userTok)).status, 403);
  assert.equal((await req("POST", base + "/" + order.id + "/decide", { approve: false }, adminTok)).order.status, "reddedildi");
  assert.deepEqual((await req("GET", "admin/dot/approvals", null, adminTok)).items, []);
  const permission = await req("POST", "fleet/permissions/request", { cap: "gelistir.oturum", reason: "Test işlemi" }, token);
  const pending = (await req("GET", "admin/dot/approvals", null, adminTok)).items;
  assert.equal(pending[0].source, "permission");
  assert.equal(pending[0].id, permission.id);
  assert.match(pending[0].detail, /Test işlemi/);
  assert.deepEqual((await req("GET", "dot/approvals", null, userTok)).items, []);
  const ok = await req("GET", "admin/command-center/overview", null, adminTok);
  assert.equal(ok.status, 200);
  assert.ok(Array.isArray(ok.fleetAgents));

  assert.equal((await req("GET", "fleet/bridge/poll")).status, 401);
  assert.equal((await req("GET", "fleet/bridge/poll", null, adminTok)).status, 401);
});

test("v7.11.1: EczaB2B ön ayarı varsayılan köprü adresiyle gelir ve özel HMAC gizli anahtarı boşken gfa_ türevli V2 imzasıyla doğrulanır", async t => {
  const captured = [];
  const mockServer = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", c => chunks.push(c));
    req.on("end", () => {
      const rawBody = Buffer.concat(chunks).toString("utf8");
      captured.push({ headers: req.headers, rawBody, body: JSON.parse(rawBody) });
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: true, assistant: "Oti", status: "ready" }));
    });
  });
  await new Promise(resolve => mockServer.listen(0, "127.0.0.1", resolve));
  t.after(() => mockServer.close());
  const port = mockServer.address().port;

  const h = makeBridgeHarness({ allowLocal: true });
  const preset = await h.call("POST", "/api/admin/fleet/presets/eczab2b");
  assert.equal(preset.ok, true);
  assert.equal(preset.agent.bridgeUrl, "https://eczab2b.com/api/public/gitmapp-bridge");
  assert.equal(preset.connectorGuide.directEndpoint, "https://eczab2b.com/api/public/gitmapp-bridge");

  const bridgeUrl = `http://127.0.0.1:${port}/api/public/gitmapp-bridge`;
  await h.call("PUT", "/api/admin/fleet/agents/:id/bridge", {
    params: { id: preset.agent.id },
    body: { bridgeUrl, bridgeMode: "hybrid", clearSecret: true }
  });

  const ping = await h.call("POST", "/api/admin/fleet/agents/:id/bridge/test", {
    params: { id: preset.agent.id }
  });
  assert.equal(ping.ok, true);
  assert.equal(captured.length, 1);
  const reqHeaders = captured[0].headers;
  const ts = reqHeaders["x-gitmapp-timestamp"];
  assert.match(String(ts), /^\d+$/);
  const tokenHash = crypto.createHash("sha256").update(preset.token).digest("hex");
  const derivedSecret = crypto.createHmac("sha256", tokenHash).update("gitmapp-bridge-v1").digest("hex");
  const expectedV2 = signBridgePayload(derivedSecret, `${ts}.${captured[0].rawBody}`);
  assert.equal(reqHeaders["x-gitmapp-signature-v2"], expectedV2);
});

async function makeOtiScan(t, mode, fetchImpl = async () => { throw Error("Test iletim hatası"); }) {
  const h = makeBridgeHarness({ allowLocal: true, fetchImpl });
  t.after(() => h.db.close());
  const { agent, token } = h.call("POST", "/api/admin/fleet/presets/eczab2b");
  const params = { id: agent.id };
  const req = { headers: { authorization: "Bearer " + token } };
  await h.call("PUT", "/api/admin/fleet/agents/:id/bridge", {
    params, body: { bridgeMode: mode, bridgeUrl: "https://oti.invalid/api/public/gitmapp-bridge" }
  });
  return {
    scan: async () => (await h.call("POST", "/api/admin/fleet/agents/:id/orders", {
      params, body: { op: "scan", title: "Güvenli sistem taraması (scan)" }
    })).order,
    poll: () => h.call("GET", "/api/fleet/bridge/poll", { req }).orders,
    reply: (orderId, status) => h.call("POST", "/api/fleet/bridge/reply", {
      req, body: { orderId, status, reply: "Teknik durum özeti" }
    }),
    fleetCount: () => h.db.prepare("SELECT count(*) n FROM fleet_cmds WHERE agent_id=?").get(agent.id).n,
    replies: () => h.db.prepare("SELECT count(*) n FROM fleet_agent_messages WHERE agent_id=?").get(agent.id).n,
    disable: () => h.db.prepare("DELETE FROM fleet_grants WHERE agent_id=? AND cap='merkez.komut'").run(agent.id),
  };
}

test("Oti poll taraması aynı kimlikle bir kez sonuçlanır ve filo komutu üretmez", async t => {
  let sent = 0;
  const h = await makeOtiScan(t, "poll", async () => { sent++; throw Error(); });
  const order = await h.scan();
  assert.equal(sent, 0);
  assert.equal(order.status, "onaylandi_kuyrukta");
  assert.equal(h.fleetCount(), 0);
  assert.deepEqual(h.poll().map(x => [x.id, x.title, x.command_text]), [[order.id, "Güvenli sistem taraması", "Şimdi tara"]]);
  assert.throws(() => h.reply(order.id, undefined), { status: 400 });
  assert.equal(h.reply(order.id, "tamam").ok, true);
  assert.deepEqual(h.poll(), []);
  assert.equal(h.reply(order.id, "tamam").duplicate, true);
  assert.equal(h.replies(), 1);
  assert.throws(() => h.reply(order.id, "hata"), { status: 409 });
});

test("Oti hibrit taramada geçici iletişim hatası kuyruğa düşer, doğrudan kipte hata görünür", async t => {
  for (const mode of ["hybrid", "direct"]) {
    const h = await makeOtiScan(t, mode);
    const order = await h.scan();
    assert.equal(order.status, mode === "hybrid" ? "onaylandi_kuyrukta" : "hata");
    assert.deepEqual(h.poll().map(x => x.id), mode === "hybrid" ? [order.id] : []);
    assert.equal(h.fleetCount(), 0);
  }
});

test("Oti hibrit taramada açık teyit gerekir, yetki ve politika retleri tekrarlanmaz", async t => {
  for (const [status, ok, expected] of [
    [200, true, "tamam"], [200, false, "hata"], [401, false, "hata"], [403, false, "hata"],
    [422, false, "hata"], [503, false, "onaylandi_kuyrukta"]
  ]) {
    const h = await makeOtiScan(t, "hybrid", async () =>
      Response.json({ ok, status: ok ? "tamam" : "hata" }, { status }));
    assert.equal((await h.scan()).status, expected);
    assert.equal(h.poll().length, expected === "onaylandi_kuyrukta" ? 1 : 0);
    assert.equal(h.fleetCount(), 0);
  }
});

test("Oti tarama, poll ve yanıt işlemleri güncel merkez.komut iznine bağlıdır", async t => {
  const h = await makeOtiScan(t, "poll");
  const o = await h.scan();
  h.disable();
  await assert.rejects(h.scan(), { status: 403 });
  assert.throws(h.poll, { status: 403 });
  assert.throws(() => h.reply(o.id, "tamam"), { status: 403 });
  assert.equal(h.replies(), 0);
});

test("v9.13.0: Uygulama Ajanı ön ayarları (Order OS Flow CRM · Oti CRM ve EczaB2B · Oti) ayrı ve idempotent çalışır", async () => {
  const h = makeBridgeHarness();
  const catalog = h.call("GET", "/api/admin/fleet/presets");
  assert.equal(catalog.ok, true);
  assert.deepEqual(catalog.presets.map(p => p.id), ["eczab2b", "order-os-flow", "custom"]);
  assert.equal(APP_AGENT_PRESETS["order-os-flow"].assistantName, "Oti CRM");

  const crm1 = await h.call("POST", "/api/admin/fleet/presets/:preset", { params: { preset: "order-os-flow" } });
  assert.equal(crm1.ok, true);
  assert.equal(crm1.created, true);
  assert.equal(crm1.agent.name, "Order OS Flow CRM");
  assert.equal(crm1.agent.assistantName, "Oti CRM");
  assert.equal(crm1.agent.bridgeRuntime, "supabase-edge");
  assert.equal(crm1.agent.bridgeProtocol, "gitmapp-bridge/v2");
  assert.equal(crm1.connectorGuide.directEndpoint, "https://xwgifzvpyjsxhkmalenr.supabase.co/functions/v1/gitmapp-bridge");
  assert.match(crm1.connectorGuide.snippet, /Supabase Edge/);

  const crm2 = await h.call("POST", "/api/admin/fleet/presets/:preset", { params: { preset: "order-os-flow" } });
  assert.equal(crm2.created, false);
  assert.equal(crm2.agent.id, crm1.agent.id);

  // EczaB2B · Oti ayrıca kurulur ve Oti CRM ile çakışmaz
  const ecza = h.call("POST", "/api/admin/fleet/presets/eczab2b");
  assert.equal(ecza.created, true);
  assert.notEqual(ecza.agent.id, crm1.agent.id);

  const ov = h.call("GET", "/api/admin/command-center/overview");
  assert.equal(ov.eczaAgentId, ecza.agent.id);
  assert.equal(ov.crmAgentId, crm1.agent.id);
  assert.equal(ov.presets.length, 3);
  await assert.rejects(
    () => h.call("POST", "/api/admin/fleet/presets/:preset", { params: { preset: "bilinmeyen" } }),
    { status: 404 }
  );
});

test("v9.13.0: Özel Uygulama Ajanı SSRF/URL doğrulaması yapar ve rehberi döner", async () => {
  const h = makeBridgeHarness({ allowLocal: false });
  await assert.rejects(
    h.call("POST", "/api/admin/fleet/presets/:preset", {
      params: { preset: "custom" },
      body: { name: "X" }
    }),
    { status: 400 }
  );
  await assert.rejects(
    h.call("POST", "/api/admin/fleet/presets/:preset", {
      params: { preset: "custom" },
      body: {
        name: "İç Portal",
        assistantName: "Portal Ajanı",
        siteUrl: "https://portal.example.com",
        bridgeUrl: "https://127.0.0.1/gitmapp-bridge"
      }
    }),
    { status: 400 }
  );
  await assert.rejects(
    h.call("POST", "/api/admin/fleet/presets/:preset", {
      params: { preset: "custom" },
      body: {
        name: "İç Portal",
        siteUrl: "http://10.0.0.5"
      }
    }),
    { status: 400 }
  );

  const hl = makeBridgeHarness({ allowLocal: true });
  const customRes = await hl.call("POST", "/api/admin/fleet/presets/:preset", {
    params: { preset: "custom" },
    body: {
      name: "B2B Depo Portalı",
      assistantName: "Depo Ajanı",
      runtime: "custom-https",
      env: "canli",
      siteUrl: "http://127.0.0.1:4100",
      bridgeUrl: "http://127.0.0.1:4100/api/gitmapp-bridge"
    }
  });
  assert.equal(customRes.ok, true);
  assert.equal(customRes.created, true);
  assert.equal(customRes.agent.name, "B2B Depo Portalı");
  assert.equal(customRes.agent.assistantName, "Depo Ajanı");
  assert.equal(customRes.agent.bridgeRuntime, "custom-https");
  assert.equal(customRes.agent.isAppAgent, true);
  assert.match(customRes.token, /^gfa_/);
  assert.equal(customRes.connectorGuide.runtime, "custom-https");
  assert.equal(customRes.connectorGuide.protocol, "gitmapp-bridge/v2");
  const guideDirect = buildAppConnectorGuide({
    agentName: "B2B Depo Portalı",
    assistantName: "Depo Ajanı",
    bridgeUrl: "https://depo.example.com/hook",
    runtime: "custom-https"
  });
  assert.equal(guideDirect.directEndpoint, "https://depo.example.com/hook");
});

test("v9.13.0: V2 Ping keşfi ve genelleştirilmiş salt okunur scan tüm Uygulama Ajanlarında çalışır", async t => {
  const seen = [];
  const srv = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", c => chunks.push(c));
    req.on("end", () => {
      const rawBody = Buffer.concat(chunks).toString("utf8");
      const body = JSON.parse(rawBody);
      seen.push({ headers: req.headers, rawBody, body });
      res.setHeader("Content-Type", "application/json");
      if (body.type === "ping") {
        res.end(JSON.stringify({
          ok: true,
          protocol: "gitmapp-bridge/v2",
          runtime: "supabase-edge",
          assistant: "Oti CRM",
          caps: ["ping", "chat", "scan", "crm_daily_brief"]
        }));
        return;
      }
      if (body.type === "order" && body.op === "scan") {
        res.end(JSON.stringify({ ok: true, status: "tamam", reply: "Oti CRM salt okunur tanı: Edge Function sağlıklı." }));
        return;
      }
      res.statusCode = 422;
      res.end(JSON.stringify({ error: "Desteklenmeyen eylem" }));
    });
  });
  await new Promise(resolve => srv.listen(0, "127.0.0.1", resolve));
  t.after(() => srv.close());
  const port = srv.address().port;
  const localBridgeUrl = `http://127.0.0.1:${port}/functions/v1/gitmapp-bridge`;

  const h = makeBridgeHarness({ allowLocal: true });
  const crm = await h.call("POST", "/api/admin/fleet/presets/:preset", { params: { preset: "order-os-flow" } });
  await h.call("PUT", "/api/admin/fleet/agents/:id/bridge", {
    params: { id: crm.agent.id },
    body: { bridgeUrl: localBridgeUrl, bridgeMode: "direct" }
  });

  const ping = await h.call("POST", "/api/admin/fleet/agents/:id/bridge/test", {
    params: { id: crm.agent.id }
  });
  assert.equal(ping.ok, true);
  assert.equal(ping.agent.bridgeProtocol, "gitmapp-bridge/v2");
  assert.equal(ping.agent.bridgeRuntime, "supabase-edge");
  assert.deepEqual(ping.agent.bridgeCaps, ["ping", "chat", "scan", "crm_daily_brief"]);

  const scanRes = await h.call("POST", "/api/admin/fleet/agents/:id/orders", {
    params: { id: crm.agent.id },
    body: { op: "scan", title: "Güvenli sistem taraması (scan)" }
  });
  assert.equal(scanRes.order.kind, "oti_scan");
  assert.equal(scanRes.order.status, "tamam");
  assert.match(scanRes.order.result_text, /Oti CRM salt okunur tanı/);
  assert.equal(h.db.prepare("SELECT count(*) n FROM fleet_cmds WHERE agent_id=?").get(crm.agent.id).n, 0);

  // Özel Uygulama Ajanı da op=scan için doğrudan V2 köprüsüne yönlenir
  const custom = await h.call("POST", "/api/admin/fleet/presets/:preset", {
    params: { preset: "custom" },
    body: { name: "Özel CRM Köprüsü", assistantName: "Portal Asistanı", bridgeUrl: localBridgeUrl, bridgeMode: "direct" }
  });
  const customScan = await h.call("POST", "/api/admin/fleet/agents/:id/orders", {
    params: { id: custom.agent.id },
    body: { op: "scan", title: "Güvenli sistem taraması" }
  });
  assert.equal(customScan.order.kind, "oti_scan");
  assert.equal(customScan.order.status, "tamam");
  assert.equal(h.db.prepare("SELECT count(*) n FROM fleet_cmds WHERE agent_id=?").get(custom.agent.id).n, 0);
  assert.ok(seen.every(s => !!s.headers["x-gitmapp-signature-v2"] && !!s.headers["x-gitmapp-timestamp"]));

  // merkez.komut iptal edilirse tarama 403 ile reddedilir
  h.db.prepare("DELETE FROM fleet_grants WHERE agent_id=? AND cap='merkez.komut'").run(custom.agent.id);
  await assert.rejects(
    h.call("POST", "/api/admin/fleet/agents/:id/orders", {
      params: { id: custom.agent.id },
      body: { op: "scan" }
    }),
    { status: 403 }
  );
});

