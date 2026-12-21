import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { DatabaseSync } from "node:sqlite";
import { registerHostingerDeploy } from "./hostinger-deploy.mjs";
import { registerAppChannels } from "./app-channels.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

function makeRouter() {
  const routes = [];
  const need = (cond, status, msg) => {
    if (!cond) throw Object.assign(new Error(msg), { status, code: status });
  };
  const route = (m, pat, fn) => {
    const re = new RegExp("^" + pat.replace(/:([a-zA-Z0-9_]+)/g, "(?<$1>[^/]+)") + "$");
    routes.push({ m, re, fn });
  };
  const call = async (method, rawUrl, { user = null, body = {}, headers = {}, rawBody = null } = {}) => {
    const url = new URL(rawUrl, "https://api.gitmapp.test");
    const hit = routes.find((r) => r.m === method && r.re.test(url.pathname));
    if (!hit) return { status: 404, data: { error: "not found" } };
    const params = url.pathname.match(hit.re).groups || {};
    let status = 200;
    const req = {
      method,
      rawBody,
      headers: Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
    };
    const res = {
      headersSent: false,
      writableEnded: false,
      writeHead(c) { status = c; this.headersSent = true; },
      write() {},
      end() { this.writableEnded = true; },
      setHeader() {},
    };
    try {
      const data = await hit.fn({ req, res, url, params, body, user });
      return { status, data };
    } catch (e) {
      return { status: e.status || 500, data: { error: e.message } };
    }
  };
  return { route, need, call };
}

test("v9.59.0: conversation-tools hasCredentials sbp_, sb_secret_, gfa_, EAA... ve SSH private key yakalar", () => {
  const src = fs.readFileSync(path.join(ROOT, "spectrum/conversation-tools.js"), "utf8");
  const ctx = { window: {}, URL, CustomEvent: class {} };
  vm.runInNewContext(src, ctx);
  const ct = ctx.window.GM_CONVERSATION_TOOLS;
  assert.equal(ct.hasCredentials("sbp_1234567890abcdef1234567890"), true);
  assert.equal(ct.hasCredentials("sb_secret_1234567890abcdef"), true);
  assert.equal(ct.hasCredentials("gfa_1234567890abcdef"), true);
  assert.equal(ct.hasCredentials("EAA" + "A".repeat(48)), true);
  assert.equal(ct.hasCredentials("-----BEGIN OPENSSH PRIVATE KEY-----\nabc\n-----END OPENSSH PRIVATE KEY-----"), true);
  assert.equal(ct.hasCredentials("Merhaba, kocarikurufasulye.com için menü ekle"), false);
});

test("v9.59.0: hostinger-deploy canlı HTTP + TLS doğrulamasını Adım 4 olarak çalıştırır ve düz HTTP uyarısı üretir", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE apps (
      id TEXT PRIMARY KEY, owner_id TEXT, slug TEXT, title TEXT, html TEXT,
      status TEXT DEFAULT 'draft', github_repo TEXT, url TEXT, updated TEXT
    );
    INSERT INTO apps(id, owner_id, slug, title, html, status)
    VALUES('a1', 'u1', 'kocari', 'Koçari', '<!doctype html><html><body>ok</body></html>', 'draft');
  `);
  const { route, need, call } = makeRouter();
  const verifyCalls = [];
  const tlsCalls = [];
  registerHostingerDeploy({
    db, route, need,
    ownApp: (u, id) => {
      const a = db.prepare("SELECT * FROM apps WHERE id=? AND owner_id=?").get(id, u.id);
      need(a, 404, "Bulunamadı");
      return a;
    },
    ghApi: async (_tok, method, p) => {
      if (method === "GET" && p === "/repos/niko/kocari") return { ok: true, status: 200, data: { html_url: "https://github.com/niko/kocari", default_branch: "main" } };
      if (method === "GET" && p.includes("/contents/")) return { ok: false, status: 404, data: {} };
      return { ok: true, status: 200, data: { content: {} } };
    },
    slugify: (s) => s.toLowerCase(),
    encKey: (v) => "enc:" + v,
    decKey: (v) => String(v).replace(/^enc:/, ""),
    allowLocal: false,
    fetchImpl: async () => new Response(JSON.stringify({ ok: true, port: 4100, url: "https://kocarikurufasulye.com" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
    verifyLive: async (u) => { verifyCalls.push(u); return { ok: true, status: 200, ms: 112, https: true }; },
    tlsProbe: async (d) => { tlsCalls.push(d); return { ok: true }; },
  });

  const out = await call("POST", "/api/deploy/hostinger", {
    user: { id: "u1", github_login: "niko", github_token: "ghp_12345678901234567890" },
    body: {
      appId: "a1",
      vpsIp: "69.62.117.217",
      domain: "kocarikurufasulye.com",
      webhookSecret: "whsec_1234567890abcdef",
      stream: false,
    },
  });
  assert.equal(out.status, 200);
  assert.equal(out.data.verification.ok, true);
  assert.deepEqual(verifyCalls, ["https://kocarikurufasulye.com"]);
  assert.deepEqual(tlsCalls, ["kocarikurufasulye.com"]);
  assert.ok(out.data.logs.some((l) => l.includes("düz HTTP")));
  const step4 = out.data.steps.filter((s) => s.step === 4).at(-1);
  assert.equal(step4?.status, "done");
  assert.match(step4?.detail || "", /HTTP 200.*TLS geçerli/);
  db.close();
});

test("v9.59.0: app-channels businessContext ile otomatik taslak üretir ve WhatsApp statuses monotonik kaydedilir", async () => {
  const db = new DatabaseSync(":memory:");
  const { route, need, call } = makeRouter();
  registerAppChannels({
    db, route, need,
    ownApp: (_u, id) => ({ id, title: "Koçari Kuru Fasulye" }),
    secret: "ch-secret-0123456789",
    encKey: (v) => "enc:" + v,
    decKey: (v) => String(v).replace(/^enc:/, ""),
  });

  const cfg = await call("PUT", "/api/apps/a1/channels/whatsapp", {
    user: { id: "u1" },
    body: {
      enabled: true,
      phoneNumberId: "123456789012345",
      appSecret: "wa_app_secret_12345",
      accessToken: "wa_access_token_12345",
      autoDraft: true,
      businessContext: "Çalışma saatleri: Her gün 11:00 - 22:30\nİspir Kuru Fasulye: 490 TL",
    },
  });
  assert.equal(cfg.status, 200);

  const inboundBody = {
    entry: [{
      changes: [{
        value: {
          contacts: [{ wa_id: "905551112233", profile: { name: "Ahmet" } }],
          messages: [{
            id: "wamid.1",
            from: "905551112233",
            type: "text",
            text: { body: "Saat kaça kadar açıksınız?" },
          }],
          statuses: [],
        },
      }],
    }],
  };
  const raw1 = Buffer.from(JSON.stringify(inboundBody), "utf8");
  const sig1 = "sha256=" + crypto.createHmac("sha256", "wa_app_secret_12345").update(raw1).digest("hex");
  const wh1 = await call("POST", "/api/channels/webhook/whatsapp/a1", {
    rawBody: raw1,
    headers: { "x-hub-signature-256": sig1 },
    body: inboundBody,
  });
  assert.equal(wh1.status, 200);
  assert.equal(wh1.data.ingested, 1);
  assert.equal(wh1.data.autoDrafted, 1);
  const draft = db.prepare("SELECT body, source FROM app_channel_drafts WHERE app_id='a1'").get();
  assert.equal(draft.source, "auto_draft");
  assert.match(draft.body, /11:00 - 22:30/);

  // Status update: delivered -> read (and verify regression to 'sent' is ignored)
  db.prepare("INSERT INTO app_channel_messages(id, app_id, conversation_id, channel, direction, status, body, external_msg_id, created_at) VALUES('m_out','a1','c1','whatsapp','outbound','sent','ok','wamid.out1','2026-12-20')").run();
  const statusPayload = (st) => ({
    entry: [{ changes: [{ value: { statuses: [{ id: "wamid.out1", status: st, recipient_id: "905551112233" }] } }] }],
  });
  for (const st of ["read", "sent"]) {
    const p = statusPayload(st);
    const raw = Buffer.from(JSON.stringify(p), "utf8");
    const sig = "sha256=" + crypto.createHmac("sha256", "wa_app_secret_12345").update(raw).digest("hex");
    await call("POST", "/api/channels/webhook/whatsapp/a1", { rawBody: raw, headers: { "x-hub-signature-256": sig }, body: p });
  }
  const msg = db.prepare("SELECT status FROM app_channel_messages WHERE id='m_out'").get();
  assert.equal(msg.status, "read");
  db.close();
});

test("v9.60.0: publish-center.js WhatsApp autoDraft/businessContext arayüzü ve Adım 4 sıfırlamasını içerir", () => {
  const pc = fs.readFileSync(path.join(ROOT, "spectrum/publish-center.js"), "utf8");
  assert.match(pc, /autoDraft:\s*waAutoDraft/);
  assert.match(pc, /businessContext:\s*waBizCtx/);
  assert.match(pc, /Gelen mesajda otomatik taslak \(pending\) oluştur/);
  assert.match(pc, /Örnek Şablon Doldur/);
  assert.equal((pc.match(/Adım 4: Canlı Site & TLS Doğrulaması/g) || []).length >= 2, true);
});
