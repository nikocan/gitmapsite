import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import vm from "node:vm";
import { DatabaseSync } from "node:sqlite";

import { registerPersonalAgentMobileApp, injectAssistantBridgeScript } from "./personal-agent-mobile-app.mjs";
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

test("personal-agent-mobile-app: bağımsız Oti uygulaması, imzalı APK/iOS paketi, Gmail eylem/swipe ve yetki izolasyonu", async () => {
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

  const postTurn = db.prepare("INSERT INTO dot_factory_turns(owner_id,agent_id,role,text) VALUES(?,?,?,?)");
  postTurn.run("U1","DA_MOB1","user","Merhaba");
  postTurn.run("U2","DA_MOB1","user","Başka kullanıcı");
  postTurn.run("U1","DA_MOB2","user","Başka asistan");
  postTurn.run("U1","DA_MOB1","dot","Sana nasıl yardım edebilirim?");
  const routes = new Map();
  const speakCalls = [], voiceCalls = [], fallbackCalls = [], audioCalls = [], keySelections = [];
  let voiceFailure = false;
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
    geminiKeys: (user, provider) => { keySelections.push([user.id, provider]); return ["AIzaFixture" + user.id + provider + "x".repeat(24)]; },
    liveModel: () => "gemini-4-live",
    openaiKeys: (user, provider) => { keySelections.push([user.id, "openai:" + provider]); return ["sk-proj-fixture-" + user.id + "-" + provider]; },
    realtimeModel: () => "gpt-realtime-2.1",
    fetchImpl: async (url, options) => {
      if (String(url).startsWith("https://api.openai.com/")) {
        fallbackCalls.push({ url, options, session: JSON.parse(options.body.get("session")) });
        return new Response("v=0\r\nm=audio 443 UDP/TLS/RTP/SAVPF 111", { status: 201 });
      }
      voiceCalls.push({ url, options, body: JSON.parse(options.body) });
      if (voiceFailure) return Response.json({ error: { code: 429, status: "RESOURCE_EXHAUSTED", message: "private-provider-message" } }, { status: 429 });
      return Response.json({ name: "auth_tokens/fixture-" + voiceCalls.length });
    },
    replyAudio: async (user,text,options) => {
      audioCalls.push({ user: user.id, text, options });
      if (speakCalls.length > 1) throw new Error("private-provider-error");
      return Buffer.from(user.id + " " + text);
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

  // 2) Bağımsız Oti Mobile HTML yüklenir (Gitmapp kabuğu yok)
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
  assert.ok(html.includes("<linearGradient"), "Renkli degradeli SVG logo olmalı");
  assert.ok(!html.includes("StudioFlowStage"), "Gitmapp stüdyo bileşenleri olmamalı");
  assert.ok(!html.includes("seven-pages.js"), "Gitmapp betikleri yüklenmemeli");
  assert.doesNotMatch(html, /SpeechRecognition|webkitSpeechRecognition|speechSynthesis/);
  for (const [i, match] of [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].entries()) new vm.Script(match[1], { filename: "mobile-inline-" + i });
  assert.match(html, /GitmappGeminiLive/);
  assert.match(html, /GitmappOpenAIRealtime/, "OpenAI istemcisi yalnız yedek olarak gömülü");
  assert.match(html, /startEngine\(window\.GitmappGeminiLive \? "gemini" : "openai"\)/, "önce Gemini denenir");
  assert.match(html, /canFallback\(error\)/);
  assert.match(html, /\/live-token/);


  // A touch generates pointerup followed by click. Delay the sheet until click
  // to prevent the same finger from dismissing it or activating another action.
  const handlers = {}, opened = [];
  const stub = () => ({style:{},setAttribute(){},appendChild(){},addEventListener(type,fn){handlers[type]=fn;}});
  const rowScope = vm.createContext({el:stub,openMailDetail:msg=>opened.push(msg.id)});
  vm.runInContext(html.slice(html.indexOf("  function buildGmailRow("),html.indexOf("  function renderCard(")),rowScope);
  rowScope.buildGmailRow({id:"test"});
  const tap = {clientX:20,clientY:40,target:{closest:()=>null}};
  handlers.pointerdown(tap);
  handlers.pointerup(tap);
  assert.deepEqual(opened,[]);
  handlers.click(tap);
  assert.deepEqual(opened,["test"]);
  handlers.pointerdown(tap);
  handlers.pointermove({...tap,clientX:45});
  handlers.pointerup(tap);
  handlers.click(tap);
  assert.deepEqual(opened,["test"],"Kaydırma ayrıntıları açmamalı");

  // Run the generated mobile player against a browser that blocks autoplay.
  const script = html.slice(html.indexOf("  function narrationAccount()"), html.indexOf("  function handleMailAction("));
  let plays = 0, actions, selected = null;
  const requests = [], state = {};
  const mobile = vm.createContext({
    state, AbortController, B: {agentId:"DA_MOB1",agentName:"Test"},
    stopLiveVoice(){ state.audioRequest?.abort(); state.output = null; },
    openSheet(_title, _name, _text, buttons){ actions = buttons; }, closeSheet(){}, showToast(){},
    localStorage: { getItem: () => selected, setItem: (_key, value) => { selected = value; } },
    apiReq: async (_method, path, body) => { requests.push({path,body}); return {mimeType:"audio/mpeg",audio:"SUQz"}; },
    Audio: class {
      constructor(url){ assert.equal(url, "data:audio/mpeg;base64,SUQz"); }
      async play(){ if (++plays === 1) throw Object.assign(new Error(), { name:"NotAllowedError" }); }
    }
  });
  vm.runInContext(script, mobile);
  assert.equal(mobile.narrationAccount(), "gitmapp");
  mobile.chooseNarrationAccount();
  actions[1].onClick();
  await mobile.speakTextAloud("Şu an saat kaç?");
  assert.equal(requests[0].body.provider,"gemini");
  assert.equal(requests[0].path,"/api/dot-factory/mobile/DA_MOB1/audio");
  assert.equal(actions[0].label, "Oynat");
  actions[0].onClick();
  assert.equal(plays,2);
  selected = "unknown";
  await mobile.speakTextAloud("Geçersiz hesap");
  assert.equal(requests.length,1);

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

  // 4) APK cihaz belirteci (/mobile/:id/home, /speak, Gmail eylem) ile çalışır
  const apkReqHdrs = { headers: { authorization: "Bearer " + apkConfig.deviceToken } };
  const home = await routes.get("GET /api/dot-factory/mobile/:id/home")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/home"),
  });
  assert.deepEqual(home.turns, [
    {id:1,role:"user",text:"Merhaba"}, {id:4,role:"dot",text:"Sana nasıl yardım edebilirim?"}
  ]);
  assert.ok(html.includes('data-oti-chat="phone"'));
  assert.ok(html.includes('<textarea id="promptInput"'));
  assert.equal(home.mail.unreadCount, 1);
  assert.equal(home.mail.items[0].fromInitial, "A");
  assert.equal(home.mail.items[0].subject, "Q4 Sözleşme Onayı Acil");
  assert.equal(home.approvals.length, 1);

  // Gemini 4 Live is bound to the owner and the same permission-controlled agent conversation.
  const voice = (body = {}, overrides = {}) => routes.get("POST /api/dot-factory/mobile/:id/live-token")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/live-token"),
    body: { voiceSessionId: randomUUID(), renewalId: randomUUID(), ...body }, ...overrides,
  });
  await assert.rejects(voice({}, { req: { headers: {} }, user: { id: "U2" } }), error => error.code === 403);
  await assert.rejects(voice({ provider: "openai" }), error => error.code === 400);
  assert.equal(voiceCalls.length, 0);
  const identity = { voiceSessionId: randomUUID(), renewalId: randomUUID(), provider: "gemini" };
  const response = await voice(identity);
  const repeated = await voice(identity);
  assert.equal(response.provider, "gemini-live"); assert.equal(response.model, "gemini-4-live"); assert.equal(response.voiceAccount, "gemini");
  assert.equal(response.voiceQuota.used, 1); assert.equal(repeated.token, response.token); assert.equal(voiceCalls.length, 1);
  assert.deepEqual(keySelections.at(-1), ["U1", "gemini"]);
  assert.equal(voiceCalls[0].url, "https://generativelanguage.googleapis.com/v1beta/auth_tokens");
  assert.equal(voiceCalls[0].options.headers["x-goog-api-key"], "AIzaFixtureU1gemini" + "x".repeat(24));
  const setup = voiceCalls[0].body.bidiGenerateContentSetup;
  const setupText = JSON.stringify(setup);
  assert.match(setupText, /agent_command/);
  assert.match(setupText, /mevcut onay kartını/);
  assert.match(setupText, /asla ChatGPT/);
  // OpenAI yalnız yedek: aynı kimlik kuralı ve araç, zorunlu araç çağrısı, aynı oturum kotası.
  const fallbackRoute = routes.get("POST /api/dot-factory/mobile/:id/voice");
  await assert.rejects(fallbackRoute({ req: apkReqHdrs, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/voice"), body: { provider: "gemini" } }), error => error.code === 400);
  const fallback = await fallbackRoute({ req: apkReqHdrs, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/voice"),
    body: { sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111", voiceSessionId: identity.voiceSessionId, renewalId: randomUUID() } });
  assert.equal(fallback.provider, "openai-realtime"); assert.equal(fallback.voiceAccount, "gitmapp");
  assert.equal(fallback.voiceQuota.used, 1);
  assert.equal(fallbackCalls.length, 1);
  assert.equal(fallbackCalls[0].session.tool_choice, "required");
  assert.deepEqual(fallbackCalls[0].session.tools.map(item => item.name), ["agent_command"]);
  assert.match(fallbackCalls[0].session.instructions, /asla ChatGPT/);
  assert.doesNotMatch(fallbackCalls[0].session.instructions, /Gemini/);
  assert.equal(speakCalls.length, 0, "SDP/transcription does not dispatch a second text task");
  voiceFailure = true;
  await assert.rejects(voice(), error => error.code === 429 && error.extra?.code === "voice_provider_quota" && error.extra.voiceQuota.used === 1 && error.extra.voiceQuota.reserved === 0 && !error.message.includes("private"));
  voiceFailure = false;
  const scoped = await voice({}, { req: { headers: {} }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/live-token?t=" + encodeURIComponent(sigTok)) });
  assert.equal(scoped.provider, "gemini-live");
  const audio = await routes.get("POST /api/dot-factory/mobile/:id/audio")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/audio"), body: { text: "Aynı yanıt", provider: "gemini" }
  });
  assert.equal(audio.provider, "gemini"); assert.equal(audio.mimeType, "audio/mpeg");
  assert.deepEqual(audioCalls.at(-1), { user: "U1", text: "Aynı yanıt", options: { provider: "gemini" } });
  await assert.rejects(routes.get("POST /api/dot-factory/mobile/:id/audio")({ req: apkReqHdrs, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/audio"), body: { text: "Eski hesap", provider: "openai" } }), error => error.code === 400);
  await assert.rejects(routes.get("POST /api/dot-factory/mobile/:id/audio")({ req: { headers: {} }, user: { id: "U2" }, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/"), body: { text: "Private" } }), error => error.code === 403);

  assert.equal(routes.has("POST /api/dot-factory/mobile/:id/live-token"),true);
  const spoken = await routes.get("POST /api/dot-factory/mobile/:id/speak")({
    req: apkReqHdrs, user: null, params: { id: "DA_MOB1" }, url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/speak"),
    body: { message: "Günü özetle", channel: "voice", audio:true, provider:"gemini", voice:"cedar" },
  });
  assert.equal(spoken.ok, true);
  assert.equal(spoken.mimeType, "audio/mpeg");
  assert.deepEqual(audioCalls.at(-1).options, {provider:"gemini",voice:"cedar"});
  assert.equal(speakCalls.length, 1);

  assert.equal(Buffer.from(spoken.audio,"base64").toString(),agentRow.owner_id+" "+spoken.reply);
  for (const channel of ["voice","text"]) {
    const fallback = await routes.get("POST /api/dot-factory/mobile/:id/speak")({
      req: apkReqHdrs, user:null, params:{id:"DA_MOB1"}, url:new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/speak"),
      body:{message:"Bir kez daha",channel,audio:true}
    });
    assert.equal(fallback.reply,spoken.reply);
    assert.equal(fallback.audio,undefined);
    assert.ok(!JSON.stringify(fallback).includes("private-provider-error"));
  }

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

  await assert.rejects(() => routes.get("GET /api/dot-factory/mobile/:id/home")({
    req: { headers: {} }, user: null, params: { id: "DA_MOB1" }, url: new URL(`https://api.gitmapp.com/api/dot-factory/mobile/DA_MOB1/home?t=${sigTok}`),
  }), /403|yetki|iptal/);

  db.close();
});

test("personal-agent-mobile-app SpringBoard: mini uygulama CRUD, düzen kaydetme, iOS derin bağlantı ve yetki izolasyonu", async () => {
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
    CREATE TABLE dot_modules(
      id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, slug TEXT, title TEXT,
      kind TEXT, icon TEXT, color TEXT, description TEXT, schema_json TEXT,
      kpis_json TEXT, version INT, archived INT DEFAULT 0, created TEXT, updated TEXT
    );
    CREATE TABLE dot_records(
      id TEXT PRIMARY KEY, owner_id TEXT, module_id TEXT, agent_id TEXT,
      title TEXT, status TEXT, amount_kurus INT, data_json TEXT, source TEXT,
      archived INT DEFAULT 0, created TEXT, updated TEXT
    );
    CREATE TABLE dot_factory_approvals(id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, payload_json TEXT, status TEXT, decided_at TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_factory_turns(id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT, agent_id TEXT, role TEXT, channel TEXT, text TEXT, surface_json TEXT, a2ui_json TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_factory_audit(id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, created TEXT DEFAULT (datetime('now')));
  `);

  db.prepare("INSERT INTO users VALUES('U1','u1@gitmapp.test','Kaan')").run();
  db.prepare("INSERT INTO users VALUES('U2','u2@gitmapp.test','Diğer')").run();
  db.prepare(`INSERT INTO dot_agents(
    id, owner_id, name, role_title, persona, category, icon, accent, voice_style, atmosphere,
    connectors_json, mobile_ui_json, permissions_json, cloud_active, active, version, created, updated
  ) VALUES('DA_SB1','U1','Atlas OS','Kişisel Agent OS','Yardımcı','ozel','sparkles','#2563eb','samimi','aurora','{}',?,?,1,1,1,datetime('now'),datetime('now'))`).run(
    JSON.stringify({ templateId: "orb-ses", surfaceTheme: "dark" }),
    JSON.stringify({ read_records: true, write_records: true, create_modules: true })
  );

  const routes = new Map();
  const kit = registerPersonalAgentMobileApp({
    db,
    route: (m, p, fn) => routes.set(`${m} ${p}`, fn),
    need: (cond, code, msg) => { if (!cond) throw Object.assign(new Error(msg), { code, status: code }); },
    rid: (n = 8) => randomBytes(n).toString("hex").slice(0, n),
    secret: "springboard-test-secret-123",
    encKey: (s) => "e:" + s,
    decKey: (s) => (String(s).startsWith("e:") ? String(s).slice(2) : String(s)),
    siteUrl: "https://gitmapp.com",
    apiBase: "https://api.gitmapp.com",
    speakForAgent: async ({ body }) => ({ reply: "CRM kuruldu.", intent: "create_module", createdModuleId: "DM_MOCK", moduleId: body?.moduleId || "" }),
  });

  const agentRow = db.prepare("SELECT * FROM dot_agents WHERE id='DA_SB1'").get();
  const urls = kit.buildPackageUrls(agentRow);
  const sigTok = urls.tok;

  // 1) POST /modules CRM uygulaması kurar; home.modules & home.springboard güncellenir
  const createdMod = await routes.get("POST /api/dot-factory/mobile/:id/modules")({
    req: { headers: {} }, user: { id: "U1" }, params: { id: "DA_SB1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_SB1/modules"),
    body: { title: "Anadolu CRM" },
  });
  assert.equal(createdMod.ok, true);
  assert.equal(createdMod.module.kind, "crm");
  assert.equal(createdMod.module.icon, "users");
  assert.ok(createdMod.home.springboard.order.includes("mod:" + createdMod.module.id));
  assert.ok(createdMod.home.iosShortcutBase.includes("ios.mobileconfig"));

  const mid = createdMod.module.id;
  const slug = createdMod.module.slug;

  // 2) Render HTML SpringBoard öğelerini + embedded JS sözdizimini + ?app= önyüklemesini doğrular
  const resHtml = makeRes();
  await routes.get("GET /api/dot-factory/agents/:id/app")({
    req: { headers: {} }, res: resHtml, user: null, params: { id: "DA_SB1" },
    url: new URL(urls.standaloneAppUrl + "&app=" + encodeURIComponent(slug)),
  });
  assert.equal(resHtml.state.status, 200);
  const html = resHtml.state.body.toString("utf8");
  for (const idAttr of ['id="osSpringboard"', 'id="osPages"', 'id="osDots"', 'id="osDock"', 'id="osStage"', 'id="osModPane"', 'id="osModal"', 'id="osSpotInput"']) {
    assert.ok(html.includes(idAttr), `${idAttr} HTML çıktısında olmalı`);
  }
  assert.ok(html.includes(`"initialApp":"${slug}"`));
  for (const [i, match] of [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].entries()) {
    new vm.Script(match[1], { filename: "sb-inline-" + i });
  }

  // 3) .mobileconfig ?app=<slug> derin bağlantısı doğru WebClip URL ve dosya adı üretir
  const resClip = makeRes();
  routes.get("GET /api/dot-factory/agents/:id/download/ios.mobileconfig")({
    req: { headers: {} }, res: resClip, user: { id: "U1" }, params: { id: "DA_SB1" },
    url: new URL(urls.packages.ios.downloadUrl + "&app=" + encodeURIComponent(slug)),
  });
  const clipXml = resClip.state.body.toString("utf8");
  assert.ok(clipXml.includes("com.apple.webClip.managed"));
  assert.ok(clipXml.includes(`app=${slug}`));
  assert.ok(resClip.state.headers["content-disposition"].includes(`-${slug}-ios.mobileconfig`));

  // 4) PATCH /modules/:mid ad, ikon ve renk günceller
  const updMod = await routes.get("PATCH /api/dot-factory/mobile/:id/modules/:mid")({
    req: { headers: {} }, user: { id: "U1" }, params: { id: "DA_SB1", mid },
    url: new URL("https://api.gitmapp.com/"),
    body: { title: "VIP Müşteri CRM", icon: "chart", color: "#10b981" },
  });
  assert.equal(updMod.home.modules[0].title, "VIP Müşteri CRM");
  assert.equal(updMod.home.modules[0].icon, "chart");
  assert.equal(updMod.home.modules[0].color, "#10b981");

  // 5) POST /modules/:mid/records ve PATCH /records/:rid CRUD akışı + KPI hesaplaması
  const addRec = await routes.get("POST /api/dot-factory/mobile/:id/modules/:mid/records")({
    req: { headers: {} }, user: { id: "U1" }, params: { id: "DA_SB1", mid },
    url: new URL("https://api.gitmapp.com/"),
    body: { title: "Vega Medikal", status: "acik", amountTl: "12500", data: { musteri: "Vega Medikal" } },
  });
  assert.equal(addRec.ok, true);
  assert.equal(addRec.record.amountKurus, 1250000);
  const ridVal = addRec.record.id;

  const updRec = await routes.get("PATCH /api/dot-factory/mobile/:id/records/:rid")({
    req: { headers: {} }, user: { id: "U1" }, params: { id: "DA_SB1", rid: ridVal },
    url: new URL("https://api.gitmapp.com/"),
    body: { status: "tamamlandi", amountTl: "15000" },
  });
  assert.equal(updRec.home.modules[0].records[0].status, "tamamlandi");
  assert.equal(updRec.home.modules[0].records[0].amountKurus, 1500000);

  const archRec = await routes.get("PATCH /api/dot-factory/mobile/:id/records/:rid")({
    req: { headers: {} }, user: { id: "U1" }, params: { id: "DA_SB1", rid: ridVal },
    url: new URL("https://api.gitmapp.com/"),
    body: { archived: true },
  });
  assert.equal(archRec.home.modules[0].records.length, 0);

  // 6) PATCH /layout sıralama, dock ve sabit widget kaydeder
  const layRes = await routes.get("PATCH /api/dot-factory/mobile/:id/layout")({
    req: { headers: {} }, user: { id: "U1" }, params: { id: "DA_SB1" },
    url: new URL("https://api.gitmapp.com/"),
    body: {
      order: ["mod:" + mid, "asistan", "posta", "akis"],
      dock: ["asistan", "mod:" + mid, "posta"],
      widgets: { showPulse: true, pinnedModuleId: mid },
    },
  });
  assert.equal(layRes.ok, true);
  assert.equal(layRes.springboard.order[0], "mod:" + mid);
  assert.deepEqual(layRes.springboard.dock, ["asistan", "mod:" + mid, "posta"]);
  assert.equal(layRes.springboard.widgets.pinnedModuleId, mid);

  // 7) /speak moduleId ve intent bilgisini iletir
  const speakRes = await routes.get("POST /api/dot-factory/mobile/:id/speak")({
    req: { headers: {} }, user: null, params: { id: "DA_SB1" },
    url: new URL(`https://api.gitmapp.com/api/dot-factory/mobile/DA_SB1/speak?t=${encodeURIComponent(sigTok)}`),
    body: { message: "Bu CRM için sütun ekle", moduleId: mid },
  });
  assert.equal(speakRes.createdModuleId, "DM_MOCK");
  assert.equal(speakRes.intent, "create_module");

  // 8) Yetki izolasyonu: başkasının kullanıcısı (403) ve izin kapalı asistan (403) reddedilir
  await assert.rejects(() => routes.get("POST /api/dot-factory/mobile/:id/modules")({
    req: { headers: {} }, user: { id: "U2" }, params: { id: "DA_SB1" },
    url: new URL("https://api.gitmapp.com/"), body: { title: "İzinsiz" },
  }), error => error.code === 403);

  await assert.rejects(() => routes.get("PATCH /api/dot-factory/mobile/:id/layout")({
    req: { headers: {} }, user: { id: "U2" }, params: { id: "DA_SB1" },
    url: new URL("https://api.gitmapp.com/"), body: { dock: ["asistan"] },
  }), error => error.code === 403);

  db.prepare("UPDATE dot_agents SET permissions_json=? WHERE id='DA_SB1'").run(JSON.stringify({ write_records: false, create_modules: false }));
  await assert.rejects(() => routes.get("POST /api/dot-factory/mobile/:id/modules")({
    req: { headers: {} }, user: { id: "U1" }, params: { id: "DA_SB1" },
    url: new URL("https://api.gitmapp.com/"), body: { title: "Yetkisiz Modül" },
  }), error => error.code === 403);

  await assert.rejects(() => routes.get("POST /api/dot-factory/mobile/:id/modules")({
    req: { headers: {} }, user: null, params: { id: "DA_SB1" },
    url: new URL("https://api.gitmapp.com/"), body: { title: "Kimliksiz" },
  }), error => error.code === 401 || error.code === 403);

  routes.get("POST /api/dot-factory/agents/:id/device-tokens/revoke")({
    user: { id: "U1" }, params: { id: "DA_SB1" },
  });
  await assert.rejects(() => routes.get("PATCH /api/dot-factory/mobile/:id/layout")({
    req: { headers: {} }, user: null, params: { id: "DA_SB1" },
    url: new URL(`https://api.gitmapp.com/api/dot-factory/mobile/DA_SB1/layout?t=${encodeURIComponent(sigTok)}`),
    body: { dock: ["asistan"] },
  }), error => error.code === 403);

  // 9) Modülü arşivleyince home.modules listesinden gizlenir
  const archMod = await routes.get("PATCH /api/dot-factory/mobile/:id/modules/:mid")({
    req: { headers: {} }, user: { id: "U1" }, params: { id: "DA_SB1", mid },
    url: new URL("https://api.gitmapp.com/"), body: { archived: true },
  });
  assert.equal(archMod.home.modules.length, 0);

  db.close();
});

test("personal-agent-mobile-app Faz 2: Medya galerisi, görsel üretim/arşivleme, SSRF korumalı araştırma ve zengin /speak akışı", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, name TEXT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE generated_media(id TEXT PRIMARY KEY, user_id TEXT, mime_type TEXT, body BLOB, model TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_agents(
      id TEXT PRIMARY KEY, owner_id TEXT, name TEXT, role_title TEXT, persona TEXT,
      category TEXT, icon TEXT, accent TEXT, voice_style TEXT, atmosphere TEXT,
      avatar_url TEXT, style_preset TEXT, connectors_json TEXT, onboarding_done INT,
      proactive_on INT, mobile_ui_json TEXT, permissions_json TEXT, cloud_active INT,
      hub_agent_id TEXT, last_heartbeat TEXT, active INT, version INT, created TEXT, updated TEXT
    );
    CREATE TABLE dot_modules(
      id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, slug TEXT, title TEXT,
      kind TEXT, icon TEXT, color TEXT, description TEXT, schema_json TEXT,
      kpis_json TEXT, version INT, archived INT DEFAULT 0, created TEXT, updated TEXT
    );
    CREATE TABLE dot_records(
      id TEXT PRIMARY KEY, owner_id TEXT, module_id TEXT, agent_id TEXT,
      title TEXT, status TEXT, amount_kurus INT, data_json TEXT, source TEXT,
      archived INT DEFAULT 0, created TEXT, updated TEXT
    );
    CREATE TABLE dot_factory_approvals(id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, payload_json TEXT, status TEXT, decided_at TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_factory_turns(id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT, agent_id TEXT, role TEXT, channel TEXT, text TEXT, surface_json TEXT, a2ui_json TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_factory_audit(id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, created TEXT DEFAULT (datetime('now')));
  `);

  db.prepare("INSERT INTO users VALUES('U1','u1@gitmapp.test','Kaan')").run();
  db.prepare("INSERT INTO users VALUES('U2','u2@gitmapp.test','Yabancı')").run();
  db.prepare(`INSERT INTO dot_agents(
    id, owner_id, name, role_title, persona, category, icon, accent, voice_style, atmosphere,
    connectors_json, mobile_ui_json, permissions_json, cloud_active, active, version, created, updated
  ) VALUES('DA_F2','U1','Medya OS','Kişisel Agent OS','Yardımcı','ozel','sparkles','#2563eb','samimi','aurora','{}',?,?,1,1,1,datetime('now'),datetime('now'))`).run(
    JSON.stringify({ templateId: "orb-ses", surfaceTheme: "dark" }),
    JSON.stringify({ read_records: true, write_records: true, create_modules: true, web_research: true, generate_media: true })
  );

  const samplePng = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
  const assetUuid = "img_22222222-3333-4444-8555-666666666666";
  const speakAssetUuid = "img_99999999-8888-4777-8666-555555555555";

  const routes = new Map();
  const kit = registerPersonalAgentMobileApp({
    db,
    route: (m, p, fn) => routes.set(`${m} ${p}`, fn),
    need: (cond, code, msg) => { if (!cond) throw Object.assign(new Error(msg), { code, status: code }); },
    rid: (n = 8) => randomBytes(n).toString("hex").slice(0, n),
    secret: "faz2-mobile-secret-123",
    encKey: (s) => "e:" + s,
    decKey: (s) => (String(s).startsWith("e:") ? String(s).slice(2) : String(s)),
    siteUrl: "https://gitmapp.com",
    apiBase: "https://api.gitmapp.com",
    webSearch: async (query) => ({
      provider: "Brave",
      sources: [
        { title: `${query} Raporu`, url: "https://example.com/rapor", snippet: "Özet veri", siteName: "example.com" },
      ],
      page: { url: "https://example.com/rapor", title: "Örnek Rapor", text: "Sayfa içeriği" },
    }),
    generateImage: async ({ user, body }) => {
      db.prepare("INSERT INTO generated_media(id,user_id,mime_type,body,model) VALUES(?,?,?,?,?)")
        .run(assetUuid, user.id, "image/png", samplePng, "gpt-image-1.5");
      return {
        ok: true,
        model: "gpt-image-1.5",
        images: [{ assetId: assetUuid, mimeType: "image/png", prompt: body.prompt }],
      };
    },
    speakForAgent: async () => ({
      reply: "Logo üretildi ve araştırmaya eklendi.",
      intent: "generate_image",
      touchedModuleId: "DM_TOUCH1",
      sources: [{ title: "Kaynak", url: "https://example.org/info", snippet: "Özet", siteName: "example.org" }],
      mediaItem: { id: "MD_SPK", assetId: speakAssetUuid, prompt: "Konuşma Görseli", mimeType: "image/png" },
      toolTrace: [{ name: "generate_image", label: "Görsel Üret", ok: true }],
      a2ui: {
        type: "visual",
        badge: "Görsel Üretildi",
        title: "Marka Logosu",
        subtitle: "Medya galerisine eklendi",
        visual: { url: `/api/media/assets/${speakAssetUuid}`, alt: "Marka Logosu" },
        items: [{ title: "Kaynak", url: "https://example.org/info", badge: "Web" }],
        actions: [{ id: "act1", label: "Modülü Aç", kind: "open_app", target: "DM_TOUCH1", tone: "primary" }],
        meta: { assetId: speakAssetUuid, tools: ["Görsel Üret"] },
      },
    }),
  });

  const agentRow = db.prepare("SELECT * FROM dot_agents WHERE id='DA_F2'").get();
  const urls = kit.buildPackageUrls(agentRow);
  const sigTok = urls.tok;

  // 1) Home payload "medya" sistem uygulamasını ve media dizisini içerir
  const home0 = await routes.get("GET /api/dot-factory/mobile/:id/home")({
    req: { headers: {} }, user: { id: "U1" }, params: { id: "DA_F2" }, url: new URL("https://api.gitmapp.com/"),
  });
  assert.ok(home0.springboard.order.includes("medya"));
  assert.ok(Array.isArray(home0.media));

  // 2) Görsel üretimi ve binary medya sunumu + yetki denetimi
  const genRes = await routes.get("POST /api/dot-factory/mobile/:id/media/generate")({
    req: { headers: {} }, user: null, params: { id: "DA_F2" },
    url: new URL(`https://api.gitmapp.com/api/dot-factory/mobile/DA_F2/media/generate?t=${encodeURIComponent(sigTok)}`),
    body: { prompt: "Minimalist mavi logo", aspect: "1:1", style: "minimal" },
  });
  assert.equal(genRes.ok, true);
  assert.equal(genRes.item.assetId, assetUuid);
  assert.ok(genRes.item.url.includes(`/media/${assetUuid}?t=`));
  assert.equal(genRes.home.media.length, 1);

  const mediaRes = makeRes();
  routes.get("GET /api/dot-factory/mobile/:id/media/:assetId")({
    req: { headers: {} }, res: mediaRes, user: null, params: { id: "DA_F2", assetId: assetUuid },
    url: new URL(`https://api.gitmapp.com/api/dot-factory/mobile/DA_F2/media/${assetUuid}?t=${encodeURIComponent(sigTok)}`),
  });
  assert.equal(mediaRes.state.status, 200);
  assert.equal(mediaRes.state.headers["content-type"], "image/png");
  assert.ok(mediaRes.state.body.equals(samplePng));

  // Başka kullanıcı (U2) medya okuyamaz (403)
  assert.throws(() => routes.get("GET /api/dot-factory/mobile/:id/media/:assetId")({
    req: { headers: {} }, res: makeRes(), user: { id: "U2" }, params: { id: "DA_F2", assetId: assetUuid },
    url: new URL("https://api.gitmapp.com/"),
  }), (err) => err.code === 403);

  // 3) Görsel arşivlenince home.media listesinden düşer ve GET 404 döner
  const archMedia = await routes.get("PATCH /api/dot-factory/mobile/:id/media/:mid")({
    req: { headers: {} }, user: { id: "U1" }, params: { id: "DA_F2", mid: genRes.item.id },
    url: new URL("https://api.gitmapp.com/"), body: { archived: true },
  });
  assert.equal(archMedia.ok, true);
  assert.equal(archMedia.home.media.length, 0);

  assert.throws(() => routes.get("GET /api/dot-factory/mobile/:id/media/:assetId")({
    req: { headers: {} }, res: makeRes(), user: { id: "U1" }, params: { id: "DA_F2", assetId: assetUuid },
    url: new URL("https://api.gitmapp.com/"),
  }), (err) => err.code === 404);

  // 4) SSRF korumalı web araştırma ucu
  const researchOk = await routes.get("POST /api/dot-factory/mobile/:id/research")({
    req: { headers: {} }, user: { id: "U1" }, params: { id: "DA_F2" },
    url: new URL("https://api.gitmapp.com/"), body: { query: "medikal teknoloji pazar 2026" },
  });
  assert.equal(researchOk.ok, true);
  assert.equal(researchOk.sources[0].url, "https://example.com/rapor");

  for (const blockedUrl of ["http://127.0.0.1/admin", "http://169.254.169.254/latest/meta-data", "file:///etc/passwd"]) {
    await assert.rejects(() => routes.get("POST /api/dot-factory/mobile/:id/research")({
      req: { headers: {} }, user: { id: "U1" }, params: { id: "DA_F2" },
      url: new URL("https://api.gitmapp.com/"), body: { query: blockedUrl },
    }), (err) => err.code === 400);
  }

  // 5) /speak zengin kartı, toolTrace ve imzalı mediaItem.url iletir
  const spk = await routes.get("POST /api/dot-factory/mobile/:id/speak")({
    req: { headers: {} }, user: null, params: { id: "DA_F2" },
    url: new URL(`https://api.gitmapp.com/api/dot-factory/mobile/DA_F2/speak?t=${encodeURIComponent(sigTok)}`),
    body: { message: "Logo üret", channel: "text" },
  });
  assert.equal(spk.touchedModuleId, "DM_TOUCH1");
  assert.equal(spk.sources.length, 1);
  assert.equal(spk.toolTrace[0].name, "generate_image");
  assert.ok(spk.mediaItem.url.includes(`/media/${speakAssetUuid}?t=`));
  assert.ok(spk.card.visual.url.includes(`/media/${speakAssetUuid}?t=`));
  assert.deepEqual(spk.card.tools, ["Görsel Üret"]);
  assert.equal(spk.card.actions[0].kind, "open_app");

  // 6) HTML render "medya"yı içerir ve tüm gömülü JS sözdizimsel olarak temizdir
  const htmlRes = makeRes();
  await routes.get("GET /api/dot-factory/agents/:id/app")({
    req: { headers: {} }, res: htmlRes, user: null, params: { id: "DA_F2" },
    url: new URL(urls.standaloneAppUrl),
  });
  const renderedHtml = htmlRes.state.body.toString("utf8");
  assert.ok(renderedHtml.includes("medya"));
  for (const [i, match] of [...renderedHtml.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].entries()) {
    new vm.Script(match[1], { filename: "faz2-inline-" + i });
  }

  // 7) Belirteç iptal edilince eski ?t= medya isteği 403 ile reddedilir
  routes.get("POST /api/dot-factory/agents/:id/device-tokens/revoke")({
    user: { id: "U1" }, params: { id: "DA_F2" },
  });
  assert.throws(() => routes.get("GET /api/dot-factory/mobile/:id/media/:assetId")({
    req: { headers: {} }, res: makeRes(), user: null, params: { id: "DA_F2", assetId: assetUuid },
    url: new URL(`https://api.gitmapp.com/api/dot-factory/mobile/DA_F2/media/${assetUuid}?t=${encodeURIComponent(sigTok)}`),
  }), (err) => err.code === 403);

  db.close();
});

test("bağımsız asistan Gitmapp şifresi, kullanıcı kimliği, cookie oturumu, çıkış ve session_version iptalini doğrular", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users(
      id TEXT PRIMARY KEY,
      email TEXT,
      name TEXT,
      pass TEXT,
      google_sub TEXT,
      session_version INTEGER DEFAULT 1
    );
    CREATE TABLE dot_agents(
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      name TEXT NOT NULL,
      role_title TEXT DEFAULT '',
      persona TEXT DEFAULT '',
      category TEXT DEFAULT 'ozel',
      connectors_json TEXT DEFAULT '{}',
      mobile_ui_json TEXT DEFAULT '{}',
      hub_enabled INTEGER DEFAULT 0,
      hub_interval TEXT DEFAULT 'gunluk',
      hub_time TEXT DEFAULT '09:00',
      hub_tz TEXT DEFAULT 'Europe/Istanbul',
      mobile_token_ver INTEGER DEFAULT 1,
      active INTEGER DEFAULT 1,
      updated TEXT
    );
    CREATE TABLE dot_modules(
      id TEXT PRIMARY KEY,
      owner_id TEXT,
      agent_id TEXT,
      slug TEXT,
      title TEXT,
      kind TEXT,
      description TEXT,
      schema_json TEXT,
      kpis_json TEXT,
      version INTEGER DEFAULT 1,
      created TEXT,
      updated TEXT
    );
    CREATE TABLE dot_records(
      id TEXT PRIMARY KEY,
      owner_id TEXT,
      module_id TEXT,
      agent_id TEXT,
      title TEXT,
      status TEXT,
      amount_kurus INTEGER DEFAULT 0,
      data_json TEXT,
      source TEXT,
      archived INTEGER DEFAULT 0,
      created TEXT,
      updated TEXT
    );
    CREATE TABLE dot_factory_turns(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id TEXT,
      agent_id TEXT,
      role TEXT,
      channel TEXT,
      text TEXT,
      surface_json TEXT,
      a2ui_json TEXT,
      created TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE dot_factory_approvals(
      id TEXT PRIMARY KEY,
      owner_id TEXT,
      agent_id TEXT,
      kind TEXT,
      summary TEXT,
      payload_json TEXT,
      status TEXT,
      decided_at TEXT,
      created TEXT
    );
  `);

  const hashPw = (pw) => {
    const s = randomBytes(16).toString("hex");
    return `${s}:${scryptSync(pw, s, 64).toString("hex")}`;
  };
  const checkPw = (pw, h) => {
    const [s, d] = String(h || "").split(":");
    return Boolean(s && d && timingSafeEqual(scryptSync(pw, s, 64), Buffer.from(d, "hex")));
  };
  const makeTestRes = () => {
    const state = { status: 200, headers: {}, body: Buffer.alloc(0) };
    return {
      state,
      writeHead(code, headers = {}) {
        state.status = code;
        state.headers = { ...headers };
      },
      end(chunk = "") {
        state.body = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk || ""), "utf8");
      },
    };
  };

  db.prepare("INSERT INTO users(id, email, name, pass, session_version) VALUES(?,?,?,?,?)")
    .run("U_OWN", "sahip@gitmapp.test", "Ayşe Sahip", hashPw("GizliSifre!99"), 1);
  db.prepare("INSERT INTO users(id, email, name, pass, session_version) VALUES(?,?,?,?,?)")
    .run("U_OTHER", "baska@gitmapp.test", "Diğer Kişi", hashPw("BaskaSifre!88"), 1);
  db.prepare("INSERT INTO dot_agents(id, owner_id, name, role_title, persona, category) VALUES(?,?,?,?,?,?)")
    .run("DA_AUTH1", "U_OWN", "ÖzelGizliAsistanAdi", "Gizli Unvan", "Gizli Persona", "ozel");
  db.prepare("INSERT INTO dot_modules(id, owner_id, agent_id, slug, title, kind, schema_json, kpis_json) VALUES(?,?,?,?,?,?,?,?)")
    .run("DM_A1", "U_OWN", "DA_AUTH1", "gizli-modul", "GizliModülBaşlığı", "task", "[]", "[]");

  const routes = new Map();
  const appApi = registerPersonalAgentMobileApp({
    db,
    route: (m, p, fn) => routes.set(`${m} ${p}`, fn),
    need: (cond, code, msg) => { if (!cond) throw Object.assign(new Error(msg), { code, status: code }); },
    rid: (n = 8) => randomBytes(n).toString("hex").slice(0, n),
    secret: "test-auth-secret-32chars-minimum!",
    siteUrl: "https://gitmapp.com",
    apiBase: "https://api.gitmapp.com",
    checkPw,
    googleOAuthConfigured: () => true,
  });

  const urls = appApi.buildPackageUrls({ id: "DA_AUTH1", owner_id: "U_OWN", name: "ÖzelGizliAsistanAdi", mobile_token_ver: 1 });
  const appRoute = routes.get("GET /api/dot-factory/agents/:id/app");
  const loginRoute = routes.get("POST /api/dot-factory/mobile/:id/login");
  const logoutRoute = routes.get("POST /api/dot-factory/mobile/:id/logout");
  const homeRoute = routes.get("GET /api/dot-factory/mobile/:id/home");

  // 1) Giriş yapmamış ziyaretçide login ekranı döner ve gizli ajan verisi sızmaz
  const anonRes = makeTestRes();
  await appRoute({
    req: { headers: {} },
    res: anonRes,
    user: null,
    params: { id: "DA_AUTH1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/agents/DA_AUTH1/app"),
  });
  assert.equal(anonRes.state.status, 200);
  const anonHtml = anonRes.state.body.toString("utf8");
  assert.ok(anonHtml.includes("Asistan Girişi"));
  assert.ok(anonHtml.includes("E-posta veya kullanıcı kimliği"));
  assert.ok(anonHtml.includes("Google ile devam et"));
  assert.doesNotMatch(anonHtml, /ÖzelGizliAsistanAdi|GizliModülBaşlığı|Gizli Persona/);

  // 2) Başka kullanıcı oturumuyla 403
  await assert.rejects(() => appRoute({
    req: { headers: {} },
    res: makeTestRes(),
    user: { id: "U_OTHER" },
    params: { id: "DA_AUTH1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/agents/DA_AUTH1/app"),
  }), (err) => err.code === 403);

  // 3) QR/Paylaşım bağlantısındaki ?t= ile açılışta HttpOnly cookie yazılır, history.replaceState ve #accountBtn gömülür
  const qrRes = makeTestRes();
  await appRoute({
    req: { headers: { "x-forwarded-proto": "https" } },
    res: qrRes,
    user: null,
    params: { id: "DA_AUTH1" },
    url: new URL(urls.standaloneAppUrl),
  });
  assert.equal(qrRes.state.status, 200);
  const setCookie = qrRes.state.headers["Set-Cookie"] || "";
  assert.ok(setCookie.startsWith("gm_as_DA_AUTH1="));
  assert.ok(setCookie.includes("HttpOnly"));
  assert.ok(setCookie.includes("SameSite=Lax"));
  assert.ok(setCookie.includes("Path=/api/dot-factory"));
  const appHtml = qrRes.state.body.toString("utf8");
  assert.ok(appHtml.includes("history.replaceState"));
  assert.ok(appHtml.includes('id="accountBtn"'));
  assert.ok(appHtml.includes("U_OWN"));
  for (const [i, match] of [...appHtml.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].entries()) {
    new vm.Script(match[1], { filename: "auth-app-inline-" + i });
  }

  const cookiePair = setCookie.split(";")[0];

  // 4) Cookie ile ?t= olmadan /app ve /home çalışır
  const cookieAppRes = makeTestRes();
  await appRoute({
    req: { headers: { cookie: cookiePair } },
    res: cookieAppRes,
    user: null,
    params: { id: "DA_AUTH1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/agents/DA_AUTH1/app"),
  });
  assert.equal(cookieAppRes.state.status, 200);
  assert.ok(cookieAppRes.state.body.toString("utf8").includes("ÖzelGizliAsistanAdi"));

  const homeWithCookie = await homeRoute({
    req: { headers: { cookie: cookiePair } },
    user: null,
    params: { id: "DA_AUTH1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_AUTH1/home"),
  });
  assert.equal(homeWithCookie.agent.id, "DA_AUTH1");

  // 5) Çıkış yapılınca cookie temizlenir ve cihaz token'ı iptal olur
  const outRes = makeTestRes();
  await logoutRoute({
    req: { headers: { cookie: cookiePair } },
    res: outRes,
    user: null,
    params: { id: "DA_AUTH1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_AUTH1/logout"),
    body: { all: false },
  });
  assert.equal(outRes.state.status, 200);
  assert.ok((outRes.state.headers["Set-Cookie"] || "").includes("Max-Age=0"));

  const afterOutRes = makeTestRes();
  await appRoute({
    req: { headers: { cookie: cookiePair } },
    res: afterOutRes,
    user: null,
    params: { id: "DA_AUTH1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/agents/DA_AUTH1/app"),
  });
  assert.ok(afterOutRes.state.body.toString("utf8").includes("Asistan Girişi"));

  // 6) Kullanıcı kimliği + Gitmapp şifresi VE e-posta + şifre ile yeniden bağlanma
  const idLoginRes = makeTestRes();
  await loginRoute({
    req: { headers: {}, socket: { remoteAddress: "10.0.0.5" } },
    res: idLoginRes,
    params: { id: "DA_AUTH1" },
    body: { identifier: "U_OWN", password: "GizliSifre!99" },
  });
  assert.equal(idLoginRes.state.status, 200);
  const newCookiePair = (idLoginRes.state.headers["Set-Cookie"] || "").split(";")[0];
  assert.ok(newCookiePair.startsWith("gm_as_DA_AUTH1="));

  const homeAfterRelogin = await homeRoute({
    req: { headers: { cookie: newCookiePair } },
    user: null,
    params: { id: "DA_AUTH1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_AUTH1/home"),
  });
  assert.equal(homeAfterRelogin.agent.name, "ÖzelGizliAsistanAdi");

  const emailLoginRes = makeTestRes();
  await loginRoute({
    req: { headers: {}, socket: { remoteAddress: "10.0.0.6" } },
    res: emailLoginRes,
    params: { id: "DA_AUTH1" },
    body: { identifier: "SAHIP@GITMAPP.TEST", password: "GizliSifre!99" },
  });
  assert.equal(emailLoginRes.state.status, 200);
  const sessionVerCookie = (emailLoginRes.state.headers["Set-Cookie"] || "").split(";")[0];

  // 7) session_version artınca mevcut asistan cookie oturumu geçersizleşir
  db.prepare("UPDATE users SET session_version=session_version+1 WHERE id='U_OWN'").run();
  await assert.rejects(() => homeRoute({
    req: { headers: { cookie: sessionVerCookie } },
    user: null,
    params: { id: "DA_AUTH1" },
    url: new URL("https://api.gitmapp.com/api/dot-factory/mobile/DA_AUTH1/home"),
  }), (err) => err.code === 403);

  // 8) Hatalı şifre 401 verir ve 10 denemeden sonra 429 hız limiti uygular
  for (let i = 0; i < 10; i++) {
    assert.throws(() => loginRoute({
      req: { headers: {}, socket: { remoteAddress: "10.0.0.77" } },
      res: makeTestRes(),
      params: { id: "DA_AUTH1" },
      body: { identifier: "U_OWN", password: "YanlisSifre!" },
    }), (err) => err.code === 401);
  }
  assert.throws(() => loginRoute({
    req: { headers: {}, socket: { remoteAddress: "10.0.0.77" } },
    res: makeTestRes(),
    params: { id: "DA_AUTH1" },
    body: { identifier: "U_OWN", password: "GizliSifre!99" },
  }), (err) => err.code === 429);

  db.close();
});

test("personal-agent-mobile-app v9.26.2 Figma mobil UI/UX: bütünleşik tema, yatay taşma koruması, ikonlu eylemler ve form düzeni", async () => {
  const { readFileSync } = await import("node:fs");
  const sbCss = readFileSync(new URL("../spectrum/agent-os/springboard.css", import.meta.url), "utf8");
  const sbJs = readFileSync(new URL("../spectrum/agent-os/springboard.js", import.meta.url), "utf8");
  const mobMjs = readFileSync(new URL("./personal-agent-mobile-app.mjs", import.meta.url), "utf8") + "\n" + readFileSync(new URL("./personal-agent-mobile-html.mjs", import.meta.url), "utf8");

  // 1) Üst bar, gövde ve modal tek bütünleşik tema kapsamını paylaşır
  for (const theme of ["aurora", "editorial", "emerald", "coral", "obsidian", "minimal", "sunset"]) {
    assert.ok(
      sbCss.includes(`:is(.os-stage, .os-mod-pane, dialog.os-dialog)[data-app-theme="${theme}"]`),
      `${theme} teması stage, pane ve dialog kapsamlarına uygulanmalı`
    );
  }
  assert.ok(sbJs.includes('stageEl.setAttribute("data-app-theme", appTheme)'));
  assert.ok(sbJs.includes('modalEl.setAttribute("data-app-theme", activeTheme)'));

  // 2) Mobil taşma koruması, geçerli 16px giriş alanları, ezilmeyen eylem şeridi ve iOS klavye toparlaması
  assert.match(sbCss, /dialog\.os-dialog\s*\{[\s\S]*?max-width:\s*min\(100vw,\s*520px\)[\s\S]*?overflow-x:\s*hidden/);
  assert.match(sbCss, /\.os-field input,[\s\S]*?font-size:\s*16px/);
  assert.doesNotMatch(sbCss, /font:\s*[0-9][^;]*\binherit\b/, "springboard.css geçersiz font shorthand + inherit içermemeli");
  assert.doesNotMatch(mobMjs, /font:\s*[0-9][^;]*\binherit\b/, "personal-agent-mobile-app.mjs geçersiz font shorthand + inherit içermemeli");
  assert.match(sbCss, /\.os-mod-scroll\s*>\s*\*\s*\{\s*flex:\s*none;/);
  assert.match(sbCss, /progress\.os-ring::-webkit-progress-bar\s*\{\s*background:\s*transparent;/);
  assert.match(sbCss, /progress\.os-ring::-moz-progress-bar\s*\{\s*background:\s*transparent;/);
  assert.ok(sbCss.includes(".os-nav-ico.is-signature"));
  assert.match(mobMjs, /\.mob-coach-input\{[^}]*font-size:16px/);
  assert.ok(mobMjs.includes('addEventListener("focusout"'));

  // 3) İkonlu eylem şeridi, sade üst bar, Türkçe tarih, uygulama geçişinde temizlenen input ve tekil Durum ayrımı
  assert.ok(sbJs.includes("function formatRecordDate("));
  assert.ok(sbJs.includes('makeSvg("sliders", 17)'));
  assert.ok(sbJs.includes('makeSvg("palette", 15)'));
  assert.ok(sbJs.includes('makeSvg("search", 16)'));
  assert.ok(sbJs.includes('modAskInput.value = ""'));
  assert.ok(sbJs.includes('"İşlem Aşaması"'));

  // 4) K2b: yan vurgu çizgisi yok
  assert.doesNotMatch(sbCss, /border-(?:left|inline-start)\s*:/i);

  // 5) Gömülü script sözdizimi temiz
  new vm.Script(sbJs, { filename: "springboard.js" });
});

test("v9.45.0 Faz 1 & 2: window.GitmappAgent köprü enjeksiyonu, linked-apps render izinleri ve mobil şema/KPI düzenleme", async () => {
  const bridged = injectAssistantBridgeScript("<!doctype html><html><head><title>App</title></head><body>Hi</body></html>", {
    bridgeNonce: "nonce_abc123",
    appId: "APP1",
    agentId: "AG1",
    moduleId: "MOD1",
  });
  assert.ok(bridged.includes("window.GitmappAgent"));
  assert.ok(bridged.includes("nonce_abc123"));
  assert.ok(bridged.indexOf("window.GitmappAgent") < bridged.indexOf("</head>"));

  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT, email TEXT, pw_hash TEXT, admin INTEGER DEFAULT 0);
    CREATE TABLE dot_agents (id TEXT PRIMARY KEY, owner_id TEXT, name TEXT, role_title TEXT, persona TEXT, category TEXT, icon TEXT, accent TEXT, voice_style TEXT, atmosphere TEXT, avatar_url TEXT, style_preset TEXT, connectors_json TEXT, mobile_ui_json TEXT, permissions_json TEXT, active INTEGER DEFAULT 1, version INTEGER DEFAULT 1, assistant_theme TEXT DEFAULT 'aurora', created TEXT, updated TEXT);
    CREATE TABLE apps (id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, slug TEXT, category TEXT, emoji TEXT, color TEXT, status TEXT, description TEXT, html TEXT);
    CREATE TABLE dot_agent_linked_apps (id TEXT PRIMARY KEY, agent_id TEXT, app_id TEXT, owner_id TEXT, label TEXT, icon TEXT, color TEXT, created TEXT DEFAULT (datetime('now')));
  `);
  db.prepare("INSERT INTO users(id,name,email) VALUES('U1','Sahip','u1@t.dev'),('U2','Yabanci','u2@t.dev')").run();
  db.prepare("INSERT INTO dot_agents(id,owner_id,name,permissions_json,mobile_ui_json,active) VALUES('AG1','U1','Oti','{\"read_records\":true,\"write_records\":false}','{}',1)").run();
  db.prepare("INSERT INTO apps(id,owner_id,title,slug,status,html) VALUES('APP1','U1','Klinik App','klinik','draft','<html><head></head><body>Klinik</body></html>')").run();
  db.prepare("INSERT INTO dot_agent_linked_apps(id,agent_id,app_id,owner_id,label,icon,color) VALUES('L1','AG1','APP1','U1','Klinik','grid','#2563eb')").run();

  const routes = new Map();
  const route = (method, path, handler) => routes.set(`${method} ${path}`, handler);
  const need = (cond, status, msg) => { if (!cond) throw Object.assign(new Error(msg), { status }); };
  const rid = (n = 8) => randomBytes(n).toString("hex").slice(0, n);
  registerPersonalAgentMobileApp({ db, route, need, rid, secret: "test-secret", siteUrl: "https://gitmapp.test", apiBase: "https://api.gitmapp.test" });

  // Create module linked to APP1
  const createdMod = await routes.get("POST /api/dot-factory/mobile/:id/modules")({
    user: { id: "U1" },
    params: { id: "AG1" },
    url: new URL("https://api.gitmapp.test/api/dot-factory/mobile/AG1/modules"),
    body: {
      title: "Klinik Kayıtlar",
      fields: [{ key: "hasta", label: "Hasta", type: "text" }, { key: "eski", label: "Eski Not", type: "text" }],
      kpis: [{ label: "Kayıt", op: "count" }],
    },
  });
  const modId = createdMod.module.id;
  db.prepare("UPDATE dot_modules SET custom_style_json=? WHERE id=?").run(JSON.stringify({ mobileLabApp: "APP1" }), modId);

  // PATCH module updates description, hides omitted field instead of deleting, updates KPIs
  const patched = await routes.get("PATCH /api/dot-factory/mobile/:id/modules/:mid")({
    user: { id: "U1" },
    params: { id: "AG1", mid: modId },
    url: new URL("https://api.gitmapp.test/api/dot-factory/mobile/AG1/modules/" + modId),
    body: {
      description: "Danışan takip modülü",
      fields: [{ key: "hasta", label: "Danışan", type: "text" }],
      kpis: [{ label: "Toplam", op: "count" }, { label: "Hacim", op: "sum" }],
    },
  });
  const pMod = patched.home.modules.find((m) => m.id === modId);
  assert.equal(pMod.description, "Danışan takip modülü");
  assert.equal(pMod.fields.find((f) => f.key === "eski")?.hidden, true);
  assert.deepEqual(pMod.kpiDefs.map((k) => k.op), ["count", "sum"]);

  // Render linked app with bridge
  const renderRes = await routes.get("GET /api/dot-factory/mobile/:id/linked-apps/:appId/render")({
    user: { id: "U1" },
    res: makeRes(),
    params: { id: "AG1", appId: "APP1" },
    url: new URL("https://api.gitmapp.test/api/dot-factory/mobile/AG1/linked-apps/APP1/render?format=json&bridge=1&nonce=testNonce99"),
  });
  assert.equal(renderRes.ok, true);
  assert.equal(renderRes.bridged, true);
  assert.equal(renderRes.linkedModuleId, modId);
  assert.deepEqual(renderRes.permissions, { read: true, write: false });
  assert.ok(renderRes.html.includes("window.GitmappAgent"));
  assert.ok(renderRes.html.includes("testNonce99"));

  // Unauthorized user cannot render linked app
  await assert.rejects(() => routes.get("GET /api/dot-factory/mobile/:id/linked-apps/:appId/render")({
    user: { id: "U2" },
    res: makeRes(),
    params: { id: "AG1", appId: "APP1" },
    url: new URL("https://api.gitmapp.test/api/dot-factory/mobile/AG1/linked-apps/APP1/render?format=json&bridge=1&nonce=x"),
  }), /403|yetki|404/i);

  db.close();
});




