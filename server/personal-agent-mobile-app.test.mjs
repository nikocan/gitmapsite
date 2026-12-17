import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

import { registerPersonalAgentMobileApp } from "./personal-agent-mobile-app.mjs";
import { unpackZip } from "./mobile-packager.mjs";

function makeRes() {
  const state = { status: 200, headers: {}, body: Buffer.alloc(0), ended: false };
  return {
    state,
    writeHead(status, hdrs = {}) {
      state.status = status;
      for (const [k, v] of Object.entries(hdrs)) state.headers[k.toLowerCase()] = v;
    },
    end(chunk = "") {
      state.body = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), "utf8");
      state.ended = true;
    },
  };
}

test("personal-agent-mobile-app: bağımsız Gemini uygulaması, imzalı APK/iOS paketi, Gmail eylem/swipe ve yetki izolasyonu", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, name TEXT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE dot_agents(
      id TEXT PRIMARY KEY, owner_id TEXT, name TEXT, role_title TEXT, persona TEXT,
      category TEXT, icon TEXT, accent TEXT, voice_style TEXT, atmosphere TEXT,
      avatar_url TEXT, style_preset TEXT, connectors_json TEXT, onboarding_done INT,
      proactive_on INT, mobile_ui_json TEXT, permissions_json TEXT, cloud_active INT,
      hub_agent_id TEXT, last_heartbeat TEXT, active INT, version INT, created TEXT, updated TEXT
    );
    CREATE TABLE dot_factory_approvals(id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, payload_json TEXT, status TEXT, decided_at TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_factory_turns(id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT, agent_id TEXT, role TEXT, channel TEXT, text TEXT, surface_json TEXT, a2ui_json TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_factory_audit(id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_mail_accounts(id TEXT PRIMARY KEY, user_id TEXT, provider TEXT, email TEXT, label TEXT, credentials_enc TEXT, status TEXT, last_sync INT, last_error TEXT, created INT);
    CREATE TABLE dot_mail_messages(id TEXT PRIMARY KEY, user_id TEXT, account_id TEXT, remote_id TEXT, thread_id TEXT, from_enc TEXT, to_enc TEXT, subject_enc TEXT, snippet_enc TEXT, body_enc TEXT, received_at INT, unread INT, category TEXT, priority INT, summary_enc TEXT, suggested_action TEXT, archived INT, sent INT);
  `);

  db.prepare("INSERT INTO users VALUES(?,?,?)").run("U1", "u1@gitmapp.test", "Kaan");
  db.prepare("INSERT INTO users VALUES(?,?,?)").run("U2", "u2@gitmapp.test", "Diğer");
  db.prepare(`INSERT INTO dot_agents(
    id, owner_id, name, role_title, persona, category, icon, accent, voice_style, atmosphere,
    connectors_json, mobile_ui_json, permissions_json, cloud_active, active, version, created, updated
  ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,1,1,datetime('now'),datetime('now'))`).run(
    "DA_MOB1", "U1", "Nova Asistan", "Yönetici & Posta Asistanı", "Önemli e-postaları özetle",
    "ozel", "sparkles", "#4285F4", "samimi", "aurora",
    "{}", JSON.stringify({ templateId: "orb-ses", surfaceTheme: "dark" }),
    JSON.stringify({ read_records: true, write_records: true, summarize_mail: true })
  );
  db.prepare("INSERT INTO dot_mail_accounts VALUES('MA1','U1','gmail','u1@gmail.com','Gmail','{}','connected',0,'',1000)").run();
  db.prepare("INSERT INTO dot_mail_messages VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,0)").run(
    "MSG1", "U1", "MA1", "r1", "t1",
    "e:Ahmet Demir <ahmet@firma.com>", "e:u1@gmail.com",
    "e:Q4 Sözleşme Onayı Acil", "e:Bugün 17:00 öncesi onay gerekiyor", "e:Merhaba, ekteki Q4 sözleşme taslağını inceleyip onaylayabilir misiniz?",
    Date.now(), 1, "acil", 3, "e:Bugün 17:00 öncesi Q4 sözleşme onayı bekleniyor.", "yanitla"
  );
  db.prepare("INSERT INTO dot_factory_approvals VALUES('AP_MOB1','U1','DA_MOB1','publish_preview','Web teklif sayfası yayını','{}','pending',NULL,datetime('now'))").run();

  const routes = new Map();
  const speakCalls = [];
  const kit = registerPersonalAgentMobileApp({
    db,
    route: (m, p, fn) => routes.set(`${m} ${p}`, fn),
    need: (cond, code, msg) => { if (!cond) throw Object.assign(new Error(msg), { code, status: code }); },
    rid: (n = 8) => randomBytes(n).toString("hex").slice(0, n),
    secret: "test-mobile-secret-123",
    encKey: (s) => "e:" + s,
    decKey: (s) => (String(s).startsWith("e:") ? String(s).slice(2) : String(s)),
    siteUrl: "https://gitmapp.com",
    apiBase: "https://api.gitmapp.com",
    speakForAgent: async ({ agentId, body }) => {
      speakCalls.push({ agentId, body });
      return { reply: "3 acil aksiyon ve 1 bekleyen sözleşme mailin var.", a2ui: { badge: "Sesli Özet", title: "Günlük Özet", subtitle: "Hazır" } };
    },
    decideApprovalForAgent: async ({ approvalId, body }) => ({ ok: true, status: body.approve ? "approved" : "rejected", id: approvalId }),
    geminiKeys: () => ["gem-test-key"],
    fetchImpl: async (url) => {
      if (String(url).includes("news.google.com/rss")) {
        return new Response(
          `<rss><channel><item><title>2026 Mobil Ajan Güvenlik Pasaportu - TechTR</title><link>https://example.com/haber/pasaport</link><source>TechTR</source></item></channel></rss>`,
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ name: "auth_tokens/mob-live-1", expireTime: "2026-12-13T10:00:00Z" }), { status: 200 });
    },
  });

  const agentRow = db.prepare("SELECT * FROM dot_agents WHERE id='DA_MOB1'").get();
  const urls = kit.buildPackageUrls(agentRow);
  const sigTok = urls.tok;

  // 1) Yetki izolasyonu: başkasının kullanıcısı ve geçersiz belirteç reddedilir
  await assert.rejects(() => routes.get("GET /api/dot-factory/agents/:id/app")({
    req: { headers: {} }, user: { id: "U2" }, params: { id: "DA_MOB1" }, url: new URL(urls.standaloneAppUrl.split("?")[0]),
  }), /403|yetki/);

  await assert.rejects(() => routes.get("GET /api/dot-factory/mobile/:id/home")({
    req: { headers: {} }, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/home?t=sahte"),
  }), /403|yetki/);

  // 2) Bağımsız Gemini Mobile HTML yüklenir (Gitmapp kabuğu yok)
  const resApp = makeRes();
  await routes.get("GET /api/dot-factory/agents/:id/app")({
    req: { headers: {} }, res: resApp, user: null, params: { id: "DA_MOB1" },
    url: new URL(urls.standaloneAppUrl),
  });
  assert.equal(resApp.state.status, 200);
  const html = resApp.state.body.toString("utf8");
  assert.ok(html.includes("Nova Asistan"));
  assert.ok(html.includes('data-theme="dark"'));
  assert.ok(html.includes('data-palette="kuzey"'));
  assert.ok(html.includes('data-template="orb-ses"'));
  assert.ok(html.includes('id="paletteBtn"'));
  assert.ok(html.includes('id="heroPulse"'));
  assert.ok(html.includes("Güven & Yetki Pasaportu"));
  assert.ok(html.includes("Haber & Sektör Radarı"));
  assert.ok(html.includes('id="voiceStage"'));
  assert.ok(html.includes("gpt-6.3-astra"));
  assert.ok(html.includes("<linearGradient"), "Renkli degradeli SVG logo olmalı");
  assert.ok(!html.includes("StudioFlowStage"), "Gitmapp stüdyo bileşenleri olmamalı");
  assert.ok(!html.includes("seven-pages.js"), "Gitmapp betikleri yüklenmemeli");
  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch && scriptMatch[1], "Mobil uygulama satır içi betiği olmalı");
  assert.doesNotThrow(() => new Function(scriptMatch[1]), "Mobil uygulama satır içi JS sözdizimi geçerli olmalı");

  // 3) Özel PNG ikon, Android APK, iOS mobileconfig ve Capacitor ZIP üretilir
  const resIcon = makeRes();
  routes.get("GET /api/dot-factory/agents/:id/icon-:size.png")({
    req: { headers: {} }, res: resIcon, user: { id: "U1" }, params: { id: "DA_MOB1", size: "180" },
    url: new URL(urls.iconUrls.i180),
  });
  assert.equal(resIcon.state.headers["content-type"], "image/png");
  assert.equal(resIcon.state.body.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");

  const resIos = makeRes();
  routes.get("GET /api/dot-factory/agents/:id/download/ios.mobileconfig")({
    req: { headers: {} }, res: resIos, user: { id: "U1" }, params: { id: "DA_MOB1" },
    url: new URL(urls.packages.ios.downloadUrl),
  });
  assert.equal(resIos.state.headers["content-type"], "application/x-apple-aspen-config; charset=utf-8");
  assert.ok(resIos.state.body.toString("utf8").includes("com.apple.webClip.managed"));

  const resApk = makeRes();
  routes.get("GET /api/dot-factory/agents/:id/download/android.apk")({
    req: { headers: {} }, res: resApk, user: { id: "U1" }, params: { id: "DA_MOB1" },
    url: new URL(urls.packages.android.downloadUrl),
  });
  assert.equal(resApk.state.headers["content-type"], "application/vnd.android.package-archive");
  const apkEntries = unpackZip(resApk.state.body);
  const apkConfig = JSON.parse(apkEntries.find((e) => e.name === "assets/agent-config.json").data.toString("utf8"));
  assert.ok(apkConfig.deviceToken.startsWith("gma_"));
  assert.equal(apkConfig.appName, "Nova Asistan");

  const resCap = makeRes();
  routes.get("GET /api/dot-factory/agents/:id/download/capacitor.zip")({
    req: { headers: {} }, res: resCap, user: { id: "U1" }, params: { id: "DA_MOB1" },
    url: new URL(urls.packages.store.downloadUrl),
  });
  assert.equal(resCap.state.headers["content-type"], "application/zip");
  assert.ok(unpackZip(resCap.state.body).some((e) => e.name === "capacitor.config.json"));

  // 4) APK cihaz belirteci (/mobile/:id/home, /speak, /live-token, /passport, /radar/refresh, Gmail eylem) ile çalışır
  const apkReqHdrs = { headers: { authorization: "Bearer " + apkConfig.deviceToken } };
  const home = await routes.get("GET /api/dot-factory/mobile/:id/home")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/home"),
  });
  assert.equal(home.mail.unreadCount, 1);
  assert.equal(home.mail.items[0].fromInitial, "A");
  assert.equal(home.mail.items[0].subject, "Q4 Sözleşme Onayı Acil");
  assert.equal(home.approvals.length, 1);
  assert.equal(home.trustPassport.shieldScore, "%100 Korumalı");
  assert.equal(home.trustPassport.guards.length, 3);
  assert.equal(home.trustPassport.permissions.length, 5);
  assert.equal(home.trustPassport.aiModel.id, "auto");
  assert.ok(Array.isArray(home.radar.topics) && home.radar.topics.length >= 1);
  assert.ok(Array.isArray(home.radar.items) && home.radar.items.length >= 1);

  // Güven & Yetki Pasaportu: yetkisiz çağrı reddedilir; yetkili çağrıda kilitli kalkanlar kapatılamaz
  await assert.rejects(() => routes.get("POST /api/dot-factory/mobile/:id/passport")({
    req: { headers: {} }, user: { id: "U2" }, params: { id: "DA_MOB1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/passport"),
    body: { aiModel: "gpt-6.3-astra" },
  }), /403|yetki/);

  const passRes = await routes.get("POST /api/dot-factory/mobile/:id/passport")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/passport"),
    body: {
      aiModel: "gpt-6.3-astra",
      voiceStyle: "enerjik",
      radarTopics: ["yapay-zeka", "finans-kobi"],
      permissions: {
        create_modules: false,
        require_approval_money: false,
        require_approval_external: false,
        require_approval_archive: false,
      },
    },
  });
  assert.equal(passRes.ok, true);
  assert.equal(passRes.trustPassport.aiModel.id, "gpt-6.3-astra");
  assert.equal(passRes.home.agent.voiceStyle, "enerjik");
  assert.equal(passRes.home.agent.voiceName, "Puck");
  assert.deepEqual(passRes.radar.topics, ["yapay-zeka", "finans-kobi"]);
  assert.equal(passRes.trustPassport.permissions.find((p) => p.key === "create_modules").enabled, false);
  assert.ok(passRes.trustPassport.guards.every((g) => g.locked === true));
  const savedPerms = JSON.parse(db.prepare("SELECT permissions_json FROM dot_agents WHERE id='DA_MOB1'").get().permissions_json);
  assert.equal(savedPerms.create_modules, false);
  assert.equal(savedPerms.require_approval_money, true, "Para kalkanı sunucuda kilitli kalmalı");
  assert.equal(savedPerms.require_approval_external, true, "Dış mesaj kalkanı sunucuda kilitli kalmalı");
  assert.equal(savedPerms.require_approval_archive, true, "Arşiv/silme kalkanı sunucuda kilitli kalmalı");
  assert.ok(passRes.home.feed.some((ev) => ev.kind === "passport_updated" && ev.badge === "Pasaport"));
  assert.ok(passRes.trustPassport.stats.totalAudits >= 1);

  // Sektör Radarı canlı tarama: yetkisiz çağrı reddedilir; yetkili çağrı canlı RSS başlığını kaydeder
  await assert.rejects(() => routes.get("POST /api/dot-factory/mobile/:id/radar/refresh")({
    req: { headers: {} }, user: { id: "U2" }, params: { id: "DA_MOB1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/radar/refresh"),
    body: {},
  }), /403|yetki/);

  const radarRes = await routes.get("POST /api/dot-factory/mobile/:id/radar/refresh")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/radar/refresh"),
    body: {},
  });
  assert.equal(radarRes.ok, true);
  assert.equal(radarRes.radar.mode, "canli");
  assert.equal(radarRes.radar.items[0].title, "2026 Mobil Ajan Güvenlik Pasaportu");
  assert.equal(radarRes.radar.items[0].link, "https://example.com/haber/pasaport");
  assert.ok(radarRes.home.feed.some((ev) => ev.kind === "radar_refreshed" && ev.badge === "Radar"));

  const liveTok = await routes.get("POST /api/dot-factory/mobile/:id/live-token")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/live-token"), body: {},
  });
  assert.equal(liveTok.token, "auth_tokens/mob-live-1");
  assert.equal(liveTok.voiceStyle, "enerjik");
  assert.equal(liveTok.voiceName, "Puck");

  const spoken = await routes.get("POST /api/dot-factory/mobile/:id/speak")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/speak"),
    body: { message: "Günü özetle", channel: "voice" },
  });
  assert.equal(spoken.ok, true);
  assert.equal(speakCalls.length, 1);

  const sumMail = await routes.get("POST /api/dot-factory/mobile/:id/mail/:msgId/action")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1", msgId: "MSG1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/mail/MSG1/action"),
    body: { action: "summarize" },
  });
  assert.equal(sumMail.ok, true);
  assert.match(sumMail.reply, /Q4 Sözleşme Onayı Acil/);

  await routes.get("POST /api/dot-factory/mobile/:id/mail/:msgId/action")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1", msgId: "MSG1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/mail/MSG1/action"),
    body: { action: "star" },
  });
  const afterStar = await routes.get("GET /api/dot-factory/mobile/:id/home")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/home"),
  });
  assert.equal(afterStar.mail.items[0].starred, true);

  await routes.get("POST /api/dot-factory/mobile/:id/mail/:msgId/action")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1", msgId: "MSG1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/mail/MSG1/action"),
    body: { action: "archive" },
  });
  const afterArch = await routes.get("GET /api/dot-factory/mobile/:id/home")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/home"),
  });
  assert.equal(afterArch.mail.items.length, 0);

  // 5) Belirteç iptal edilince eski APK belirteci ve eski ?t= reddedilir
  const rev = routes.get("POST /api/dot-factory/agents/:id/device-tokens/revoke")({
    user: { id: "U1" }, params: { id: "DA_MOB1" },
  });
  assert.equal(rev.ok, true);
  assert.notEqual(rev.tok, sigTok);

  await assert.rejects(() => routes.get("GET /api/dot-factory/mobile/:id/home")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/home"),
  }), /403|yetki|iptal/);

  await assert.rejects(() => routes.get("POST /api/dot-factory/mobile/:id/passport")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/passport"),
    body: { aiModel: "auto" },
  }), /403|yetki|iptal/);

  await assert.rejects(() => routes.get("POST /api/dot-factory/mobile/:id/radar/refresh")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/radar/refresh"),
    body: {},
  }), /403|yetki|iptal/);

  await assert.rejects(() => routes.get("GET /api/dot-factory/mobile/:id/home")({
    req: { headers: {} }, user: null, params: { id: "DA_MOB1" }, url: new URL(`https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/home?t=${sigTok}`),
  }), /403|yetki|iptal/);

  db.close();
});
