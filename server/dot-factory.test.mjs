import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { detectDotIntent, parseTryKurus, sanitizeModuleFields, sanitizeModuleKpis } from "./dot-factory.mjs";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));

test("tutar ayrıştırıcı ve niyet algılayıcı Türkçe komutları doğru sınıflandırır", () => {
  assert.equal(parseTryKurus("18.500 TL sunucu gideri ekle"), 1850000);
  assert.equal(parseTryKurus("2.450,50 ₺ tahsilat kaydet"), 245050);
  assert.equal(detectDotIntent("Bana müşteri tahsilat takip modülü kur").type, "create_module");
  assert.equal(detectDotIntent("Bana bir CRM yap").type, "create_module");
  assert.equal(detectDotIntent("Randevu uygulaması oluştur").type, "create_module");
  assert.equal(detectDotIntent("Stok takip uygulaması yap").type, "create_module");
  assert.equal(detectDotIntent("CRM modülüne sektör alanı ekleyerek modülü geliştir").type, "evolve_module");
  assert.equal(detectDotIntent("Bugünkü mailleri özetle").type, "summarize_mail");
  assert.equal(detectDotIntent("Müşteri takibi ve stok gecikmesi sorunu yaşıyorum, çözüm üret").type, "solve_problem");
  assert.equal(detectDotIntent("Müşteriye hemen mail gönder").type, "guard_approval");
  assert.equal(detectDotIntent("25.000 TL havale yap").kind, "payment_action");
  assert.equal(detectDotIntent("Anadolu Medikal kaydını tamamlandı yap").type, "update_record");
  assert.equal(detectDotIntent("Anadolu Medikal kaydını sil").kind, "archive_record");
  assert.equal(detectDotIntent("CRM uygulamasını sil").kind, "archive_app");
  assert.equal(detectDotIntent("https://example.com sayfasını incele").type, "web_research");
  assert.equal(detectDotIntent("Bana minimalist eczane logosu çiz").type, "generate_image");
});

test("Dot Fabrikası uçtan uca: özel Dot üretimi, konuşarak ERP/CRM modül kurulumu, veri kayıpsız öz-evrim, mail özeti, insan onay kalkanı ve hesap izolasyonu", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-dotf-"));
  const env = {
    ...process.env, PORT: "0", DB_PATH: join(dir, "db"),
    ADMIN_EMAIL: "admin@example.test", SECRET: randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", CORE_FIRST_SCAN_MS: "3600000", FLEET_FIRST_MS: "3600000",
  };
  execFileSync(process.execPath, [server, "create-admin"], { env, encoding: "utf8" });
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => {
    if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; }
    rmSync(dir, { recursive: true, force: true });
  });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const req = async (m, p, body, tok) => {
    const r = await fetch(`http://127.0.0.1:${port}/api/${p}`, {
      method: m,
      headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: r.status, ...(await r.json()) };
  };

  // Katalog herkese açık, kişisel durum giriş ister (401)
  const cat = await req("GET", "dot-factory/catalog");
  assert.equal(cat.status, 200);
  assert.ok(cat.blueprints.length >= 6);
  assert.equal((await req("GET", "dot-factory/state")).status, 401);

  const u1 = (await req("POST", "auth/register", { email: "kurucu1@example.test", password: randomBytes(12).toString("hex") })).token;
  const u2 = (await req("POST", "auth/register", { email: "kurucu2@example.test", password: randomBytes(12).toString("hex") })).token;

  // 1) Şablondan özel Dot üret
  const created = await req("POST", "dot-factory/agents", { blueprintId: "mini-erp", name: "Kişisel ERP Dot" }, u1);
  assert.equal(created.status, 200);
  const agentId = created.agent.id;
  assert.ok(created.agent.modules.length >= 2);

  // Başka kullanıcı bu Dot'a erişemez (404)
  assert.equal((await req("POST", `dot-factory/agents/${agentId}/speak`, { message: "Özetle" }, u2)).status, 404);

  // 2) Konuşarak finans kaydı ekle → anında KPI ve Zero-UI yüzey döner
  const rec = await req("POST", `dot-factory/agents/${agentId}/speak`, { message: "14.250 TL bulut sunucu gideri kaydet", channel: "voice" }, u1);
  assert.equal(rec.status, 200);
  assert.equal(rec.intent, "add_record");
  assert.equal(rec.surface.kind, "module");
  assert.equal(rec.surface.records.length, 1);
  assert.equal(rec.surface.records[0].amountKurus, 1425000);

  // 3) Konuşarak yeni modül kur
  const newMod = await req("POST", `dot-factory/agents/${agentId}/speak`, { message: "Bana müşteri CRM takip modülü kur" }, u1);
  assert.equal(newMod.status, 200);
  assert.equal(newMod.intent, "create_module");
  assert.equal(newMod.surface.kind, "module");

  // 4) Kendini geliştirme (self-evolution): mevcut modüle veri kaybetmeden yeni alan ekle
  const evolved = await req("POST", `dot-factory/agents/${agentId}/speak`, { message: "Modülü geliştir: ödeme vadesi tarihi alanı ekle" }, u1);
  assert.equal(evolved.status, 200);
  assert.equal(evolved.intent, "evolve_module");
  assert.equal(evolved.surface.version, 2);
  assert.equal(evolved.surface.records.length, 1, "Öz-evrim geçmiş kayıtları asla silmemeli");

  // 5) E-posta özetleme yüzeyi
  const mailSum = await req("POST", `dot-factory/agents/${agentId}/speak`, {
    message: "Bugünkü mailleri özetle",
    mailSamples: [
      { from: "finans@musteri.com", subject: "Acil fatura onayı", body: "Ödeme için IBAN teyidi bekliyoruz." },
      { from: "bulten@haber.com", subject: "Haftalık özet", body: "Sektör haberleri." },
    ],
  }, u1);
  assert.equal(mailSum.status, 200);
  assert.equal(mailSum.surface.kind, "mail_summary");
  assert.equal(mailSum.surface.items.length, 2);
  assert.equal(mailSum.surface.items[0].priority, "Acil");

  // 6) Güvenlik kalkanı: riskli işlem otonom çalışmaz, onay kartına düşer
  const guarded = await req("POST", `dot-factory/agents/${agentId}/speak`, { message: "Müşteriye hemen mail gönder" }, u1);
  assert.equal(guarded.status, 200);
  assert.equal(guarded.intent, "guard_approval");
  assert.equal(guarded.surface.kind, "approval");
  const inbox = await req("GET", "dot/approvals", null, u1);
  assert.equal(inbox.items[0].id, guarded.surface.approvalId);
  assert.equal(inbox.items[0].source, "personal");
  assert.ok(!("payload_json" in inbox.items[0]));
  assert.deepEqual((await req("GET", "dot/approvals", null, u2)).items, []);

  const dec = await req("POST", `dot-factory/approvals/${guarded.surface.approvalId}/decide`, { approve: true }, u1);
  assert.equal(dec.ok, true);
  assert.equal(dec.status, "approved");

  // 6b) Dot Spatial uyumluluğu: { text } gövdesi ve { decision: "approve" } gövdesi kabul edilmeli
  const guardedText = await req("POST", `dot-factory/agents/${agentId}/speak`, { text: "Müşteriye hemen fatura mail gönder" }, u1);
  assert.equal(guardedText.status, 200);
  assert.equal(guardedText.intent, "guard_approval");
  assert.equal(guardedText.surface.kind, "approval");

  const decText = await req("POST", `dot-factory/approvals/${guardedText.surface.approvalId}/decide`, { decision: "approve" }, u1);
  assert.equal(decText.ok, true);
  assert.equal(decText.status, "approved");

  // 7) Genel ölçüm ve denetim izi
  const state = await req("GET", "dot-factory/state", null, u1);
  assert.equal(state.status, 200);
  assert.equal(state.summary.agents, 1);
  assert.ok(state.summary.modules >= 3);
  assert.ok(state.audits.some((x) => x.kind === "self_evolve"));
  assert.ok(state.audits.some((x) => x.kind === "guard_blocked"));

  // 8) Katalog 3B atmosferleri, hazır paketleri ve A2UI türlerini içermeli
  assert.ok(Array.isArray(cat.atmospheres) && cat.atmospheres.length === 4);
  assert.ok(Array.isArray(cat.packs) && cat.packs.length === 6);
  assert.ok(Array.isArray(cat.a2uiTypes) && cat.a2uiTypes.includes("preview_publish"));

  // 9) İhtiyaç keşfi girişsiz de 200 döner ve 3 takip sorusu + önerilen paket üretir
  const disc = await req("POST", "dot-factory/discover", {
    goal: "E-ticaret sipariş ve kritik stok takibi yapan enerjik bir ajan istiyorum",
    answers: { tone: "enerjik", rhythm: "anlik" }
  });
  assert.equal(disc.status, 200);
  assert.equal(disc.questions.length, 3);
  assert.equal(disc.recommended.packId, "eticaret-siparis");
  assert.equal(disc.recommended.atmosphere, "amber");

  // 10) Hazır paketten 3B atmosfer + bağdaştırıcı + görsel ile ajan kurulumu ve güvenlik temizliği
  const packRes = await req("POST", "dot-factory/agents", {
    packId: "kobi-crm-erp",
    atmosphere: "safir",
    avatarUrl: "javascript:alert(1)",
    connectors: { google: true, crm: true, erp: true, webPublish: true },
    onboardingDone: true
  }, u1);
  assert.equal(packRes.status, 200);
  const packAgent = packRes.agent;
  assert.equal(packAgent.atmosphere, "safir");
  assert.equal(packAgent.avatarUrl, "", "Güvensiz avatar adresi temizlenmeli");
  assert.equal(packAgent.connectors.google, true);
  assert.equal(packAgent.onboardingDone, true);

  // PATCH ile güvenli avatar ve atmosfer güncellemesi
  const updRes = await req("PATCH", `dot-factory/agents/${packAgent.id}`, {
    atmosphere: "aurora",
    avatarUrl: "brand/ecosystem/dot-ecosystem-hero.jpg",
    connectors: { google: false, crm: true, erp: true, webPublish: false }
  }, u1);
  assert.equal(updRes.status, 200);
  assert.equal(updRes.agent.atmosphere, "aurora");
  assert.equal(updRes.agent.avatarUrl, "brand/ecosystem/dot-ecosystem-hero.jpg");
  assert.equal(updRes.agent.connectors.google, false);

  // 11) Proaktif öneriler yetki ve sahiplik kontrolü (401 / 404 / 200)
  assert.equal((await req("GET", `dot-factory/agents/${packAgent.id}/suggestions`)).status, 401);
  assert.equal((await req("GET", `dot-factory/agents/${packAgent.id}/suggestions`, null, u2)).status, 404);
  const sugs = await req("GET", `dot-factory/agents/${packAgent.id}/suggestions`, null, u1);
  assert.equal(sugs.status, 200);
  assert.ok(Array.isArray(sugs.suggestions) && sugs.suggestions.length >= 1);
  assert.equal(sugs.suggestions[0].type, "suggestion");

  // 12) Web sayfası isteği A2UI preview_publish + zorunlu insan onayı üretir; not isteği note kartı üretir
  const webSpeak = await req("POST", `dot-factory/agents/${packAgent.id}/speak`, {
    message: "Anadolu Dental için teklif web sayfası yap"
  }, u1);
  assert.equal(webSpeak.status, 200);
  assert.equal(webSpeak.intent, "web_preview");
  assert.equal(webSpeak.a2ui.type, "preview_publish");
  assert.equal(webSpeak.a2ui.requiresApproval, true);
  assert.ok(webSpeak.surface.approvalId);

  const noteSpeak = await req("POST", `dot-factory/agents/${packAgent.id}/speak`, {
    message: "Toplantı notu al: Yarın sabah 10:00 demo sunumu"
  }, u1);
  assert.equal(noteSpeak.status, 200);
  assert.equal(noteSpeak.intent, "take_note");
  assert.equal(noteSpeak.a2ui.type, "note");

  // 13) Akıllı Sorun Çözücü: eksik modülü/kaydı otomatik oluşturur ve A2UI çözüm kartı döner
  const solveSpeak = await req("POST", `dot-factory/agents/${packAgent.id}/speak`, {
    message: "Stok gecikmesi sorunu yaşıyorum, otomatik çözüm kur"
  }, u1);
  assert.equal(solveSpeak.status, 200);
  assert.equal(solveSpeak.intent, "solve_problem");
  assert.equal(solveSpeak.a2ui.type, "suggestion");
  assert.equal(solveSpeak.a2ui.badge, "Akıllı Sorun Çözücü");
  assert.ok(solveSpeak.a2ui.actions.some((a) => a.kind === "command" && /web sayfası/i.test(a.command)));

  // 14) v7.7.0: Katalog 5 mobil arayüz şablonunu döner; PATCH /mobile-ui ve konuşarak arayüz evrimi (evolve_ui) çalışır
  const cat2 = await req("GET", "dot-factory/catalog");
  assert.equal(cat2.mobileUiTemplates.length, 5);

  const uiAuthErr = await req("PATCH", `dot-factory/agents/${packAgent.id}/mobile-ui`, { templateId: "saha-hizli" }, u2);
  assert.equal(uiAuthErr.status, 404);

  const uiPatch = await req("PATCH", `dot-factory/agents/${packAgent.id}/mobile-ui`, {
    command: "Gündüz sade yap ve Hızlı Tahsilat düğmesi ekle"
  }, u1);
  assert.equal(uiPatch.status, 200);
  assert.equal(uiPatch.mobileUi.templateId, "gunduz-sade");
  assert.equal(uiPatch.mobileUi.surfaceTheme, "light");
  assert.ok(uiPatch.mobileUi.quickActions.some((qa) => qa.label === "Hızlı Tahsilat"));

  const uiSpeak = await req("POST", `dot-factory/agents/${packAgent.id}/speak`, {
    message: "Telefon arayüzünü Komuta Kartı şablonuna geçir ve kompakt yap"
  }, u1);
  assert.equal(uiSpeak.status, 200);
  assert.equal(uiSpeak.intent, "evolve_ui");
  assert.equal(uiSpeak.agent.mobileUi.templateId, "komuta-kart");
  assert.equal(uiSpeak.agent.mobileUi.density, "kompakt");
  assert.ok(uiSpeak.a2ui.actions.some((a) => a.kind === "open_view" && a.target === "telefon"));

  // 15) v9.4.0: Doğal komutla CRM/Randevu oluşturma + moduleId hedefli öz-evrim
  const crmSpeak = await req("POST", `dot-factory/agents/${packAgent.id}/speak`, {
    message: "Bana bir CRM yap"
  }, u1);
  assert.equal(crmSpeak.status, 200);
  assert.equal(crmSpeak.intent, "create_module");
  assert.ok(crmSpeak.createdModuleId);
  const crmMod = crmSpeak.agent.modules.find((m) => m.id === crmSpeak.createdModuleId);
  assert.equal(crmMod.icon, "users");
  assert.ok(crmMod.color);
  assert.ok(Array.isArray(crmSpeak.surface.fields) && crmSpeak.surface.fields.some((f) => f.key === "yetkili") && crmSpeak.surface.fields.some((f) => f.key === "asama"));

  const apptSpeak = await req("POST", `dot-factory/agents/${packAgent.id}/speak`, {
    message: "Randevu uygulaması oluştur"
  }, u1);
  assert.equal(apptSpeak.status, 200);
  assert.equal(apptSpeak.intent, "create_module");
  assert.ok(apptSpeak.createdModuleId);
  const apptMod = apptSpeak.agent.modules.find((m) => m.id === apptSpeak.createdModuleId);
  assert.equal(apptMod.icon, "calendar");

  const targetedEvo = await req("POST", `dot-factory/agents/${packAgent.id}/speak`, {
    message: "Modülü geliştir: vergi dairesi alanı ekle",
    moduleId: crmSpeak.createdModuleId,
  }, u1);
  assert.equal(targetedEvo.status, 200);
  assert.equal(targetedEvo.intent, "evolve_module");
  assert.equal(targetedEvo.surface.moduleId, crmSpeak.createdModuleId);
  assert.ok(targetedEvo.surface.fields.some((f) => /vergi dairesi/i.test(f.label)));

  // 16) v9.5.0: Doğal kayıt güncelleme + onaylı kayıt/uygulama arşivleme
  const addCrmRec = await req("POST", `dot-factory/agents/${packAgent.id}/speak`, {
    message: "Anadolu Medikal 42.000 TL fırsat kaydet",
    moduleId: crmSpeak.createdModuleId,
  }, u1);
  assert.equal(addCrmRec.status, 200);

  const updRecSpeak = await req("POST", `dot-factory/agents/${packAgent.id}/speak`, {
    message: "Anadolu Medikal kaydını tamamlandı yap",
    moduleId: crmSpeak.createdModuleId,
  }, u1);
  assert.equal(updRecSpeak.status, 200);
  assert.equal(updRecSpeak.intent, "update_record");
  const updatedRec = updRecSpeak.surface.records.find((r) => r.id === updRecSpeak.surface.highlightId);
  assert.equal(updatedRec?.status, "tamamlandi");

  const delRecSpeak = await req("POST", `dot-factory/agents/${packAgent.id}/speak`, {
    message: "Anadolu Medikal kaydını sil",
    moduleId: crmSpeak.createdModuleId,
  }, u1);
  assert.equal(delRecSpeak.status, 200);
  assert.equal(delRecSpeak.intent, "guard_approval");
  assert.equal(delRecSpeak.a2ui.requiresApproval, true);
  const recAid = delRecSpeak.surface.approvalId;

  const beforeState = await req("GET", "dot-factory/state", null, u1);
  const crmBefore = beforeState.agents.find((a) => a.id === packAgent.id).modules.find((m) => m.id === crmSpeak.createdModuleId);
  assert.ok(crmBefore.records.some((r) => /Anadolu Medikal/i.test(r.title)), "Onay verilmeden kayıt silinmemeli");

  const decRec = await req("POST", `dot-factory/approvals/${recAid}/decide`, { approve: true }, u1);
  assert.equal(decRec.ok, true);
  assert.equal(decRec.status, "approved");
  assert.equal(decRec.archivedTarget?.targetType, "record");

  const afterRecState = await req("GET", "dot-factory/state", null, u1);
  const crmAfter = afterRecState.agents.find((a) => a.id === packAgent.id).modules.find((m) => m.id === crmSpeak.createdModuleId);
  assert.ok(!crmAfter.records.some((r) => /Anadolu Medikal/i.test(r.title)), "Onay sonrası kayıt arşivlenmeli");

  const delAppSpeak = await req("POST", `dot-factory/agents/${packAgent.id}/speak`, {
    message: "Randevu uygulamasını sil",
  }, u1);
  assert.equal(delAppSpeak.status, 200);
  assert.equal(delAppSpeak.intent, "guard_approval");
  const decApp = await req("POST", `dot-factory/approvals/${delAppSpeak.surface.approvalId}/decide`, { approve: true }, u1);
  assert.equal(decApp.ok, true);
  assert.equal(decApp.status, "approved");
  assert.equal(decApp.archivedTarget?.targetType, "module");

  const afterAppState = await req("GET", "dot-factory/state", null, u1);
  const packAfterApp = afterAppState.agents.find((a) => a.id === packAgent.id);
  assert.ok(!packAfterApp.modules.some((m) => m.id === apptSpeak.createdModuleId), "Onay sonrası uygulama arşivlenmeli");
});

test("Dot Fabrikası Faz 2: web_research, generate_image ve çok adımlı AI araç döngüsü", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { registerDotFactory } = await import("./dot-factory.mjs");

  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT);
    INSERT INTO users VALUES('U1','kurucu@gitmapp.test');
  `);

  const routes = new Map();
  let stepIdx = 0;
  const scriptSteps = [
    '{"tool":"list_apps","args":{}}',
    '{"tool":"create_app","args":{"title":"İhale Takip","kind":"crm"}}',
    '{"tool":"add_record","args":{"title":"Şehir Hastanesi İhalesi","status":"acik","amountTl":75000}}',
    '{"final":"İhale Takip uygulamasını kurup Şehir Hastanesi kaydını 75.000 TL olarak işledim."}',
  ];
  const assetUuid = "img_aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

  const kit = registerDotFactory({
    db,
    route: (m, p, fn) => routes.set(`${m} ${p}`, fn),
    need: (cond, code, msg) => { if (!cond) throw Object.assign(new Error(msg), { code, status: code }); },
    rid: (n = 8) => randomBytes(n).toString("hex").slice(0, n),
    isAdmin: () => false,
    aiReady: () => true,
    chat: async (messages) => {
      const sys = String(messages?.[0]?.content || "");
      if (sys.includes("YANIT PROTOKOLÜ")) {
        return { text: scriptSteps[stepIdx++] || '{"final":"Tamamlandı"}' };
      }
      if (sys.includes("[DIŞ VERİ")) {
        return { text: "İncelenen kaynakta yeni B2B pazar bilgisi bulundu." };
      }
      return { text: "Hazır" };
    },
    webSearch: async (query) => ({
      provider: "Brave",
      sources: [{ title: `${query} Sonucu`, url: "https://example.org/pazar", snippet: "Güncel pazar özeti", siteName: "example.org" }],
      page: { url: "https://example.org/pazar", title: "Pazar Raporu", text: "Sektör büyüme verileri" },
    }),
    generateImage: async () => ({
      model: "gpt-image-1.5",
      images: [{ assetId: assetUuid, mimeType: "image/png" }],
    }),
  });

  const user = { id: "U1", email: "kurucu@gitmapp.test" };
  const created = routes.get("POST /api/dot-factory/agents")({
    user,
    body: { blueprintId: "mini-erp", name: "Faz2 Dot" },
  });
  const aid = created.agent.id;

  const webRes = await kit.speakForAgent({
    user,
    agentId: aid,
    body: { message: "https://example.org/pazar sayfasını incele" },
  });
  assert.equal(webRes.intent, "web_research");
  assert.equal(webRes.sources.length, 1);
  assert.equal(webRes.a2ui.items[0].url, "https://example.org/pazar");

  const imgRes = await kit.speakForAgent({
    user,
    agentId: aid,
    body: { message: "Bana minimalist sağlık logosu çiz" },
  });
  assert.equal(imgRes.intent, "generate_image");
  assert.equal(imgRes.a2ui.type, "visual");
  assert.equal(imgRes.a2ui.meta.assetId, assetUuid);
  assert.ok(db.prepare("SELECT * FROM dot_agent_media WHERE agent_id=? AND asset_id=?").get(aid, assetUuid));

  const loopRes = await kit.speakForAgent({
    user,
    agentId: aid,
    body: { message: "Büyük hastane ihaleleri için ayrı takip akışı planla ve başlat" },
  });
  assert.equal(loopRes.intent, "assist");
  assert.deepEqual(loopRes.toolTrace.map((t) => t.name), ["list_apps", "create_app", "add_record"]);
  assert.ok(loopRes.createdModuleId);
  assert.ok(loopRes.a2ui.meta.tools.length >= 2);

  db.close();
});

test("v9.35 asistan silme: girişsiz 401, başkası 404, sahibi siler; modüller ve kayıtlar gider, projeler kalır", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-dotdel-"));
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), ADMIN_EMAIL: "admin@example.test", SECRET: randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", CORE_FIRST_SCAN_MS: "3600000", FLEET_FIRST_MS: "3600000" };
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const req = async (m, p, body, tok) => { const r = await fetch(`http://127.0.0.1:${port}/api/${p}`, { method: m, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, ...(await r.json()) }; };
  const u1 = (await req("POST", "auth/register", { email: "sil1@example.test", password: randomBytes(12).toString("hex") })).token;
  const u2 = (await req("POST", "auth/register", { email: "sil2@example.test", password: randomBytes(12).toString("hex") })).token;
  const agentId = (await req("POST", "dot-factory/agents", { blueprintId: "mini-erp", name: "Silinecek Dot" }, u1)).agent.id;
  await req("POST", `dot-factory/agents/${agentId}/speak`, { message: "14.250 TL bulut sunucu gideri kaydet" }, u1);
  const app = (await req("POST", "apps", { title: "Bağlı proje", html: "<html><body>x</body></html>" }, u1)).app;
  await req("POST", `dot-factory/agents/${agentId}/linked-apps`, { appId: app.id }, u1);
  assert.equal((await req("DELETE", `dot-factory/agents/${agentId}`)).status, 401);
  assert.equal((await req("DELETE", `dot-factory/agents/${agentId}`, null, u2)).status, 404);
  const del = await req("DELETE", `dot-factory/agents/${agentId}`, null, u1);
  assert.equal(del.status, 200);
  const st = await req("GET", "dot-factory/state", null, u1);
  assert.equal(st.agents.length, 0);
  assert.equal(st.summary.modules, 0);
  assert.equal(st.summary.records, 0);
  assert.ok(st.audits.some((a) => a.kind === "agent_deleted"));
  assert.equal((await req("GET", `apps/${app.id}`, null, u1)).status, 200);
  assert.equal((await req("DELETE", `dot-factory/agents/${agentId}`, null, u1)).status, 404);
});

test("v9.45.0 Faz 1 & 4: veri kayıpsız alan/KPI editörü, doğal dille seçenek/KPI ekleme ve öğrenme sıfırlama", async () => {
  assert.equal(detectDotIntent("Durum seçeneklerine İptal ekle").type, "evolve_module");
  assert.equal(detectDotIntent("Toplam tutar KPI ekle").type, "evolve_module");

  const sanitized = sanitizeModuleFields(
    [{ key: "oncelik", label: "Öncelik", type: "status", options: ["Acil", "Normal", "Acil"] }],
    [{ key: "eski_alan", label: "Eski Alan", type: "text" }]
  );
  assert.equal(sanitized.length, 2);
  assert.deepEqual(sanitized[0].options, ["Acil", "Normal"]);
  assert.equal(sanitized[1].key, "eski_alan");
  assert.equal(sanitized[1].hidden, true);

  const kpis = sanitizeModuleKpis([
    { label: "A", op: "count" },
    { label: "B", op: "open" },
    { label: "C", op: "sum" },
    { label: "D", op: "invalid" },
    { label: "E", op: "count" },
  ]);
  assert.equal(kpis.length, 4);
  assert.equal(kpis[3].op, "count");

  const { DatabaseSync } = await import("node:sqlite");
  const { registerDotFactory } = await import("./dot-factory.mjs");
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT, email TEXT, admin INTEGER DEFAULT 0);`);
  db.prepare("INSERT INTO users(id,name,email,admin) VALUES('U1','Sahip','u1@test.dev',0),('U2','Diger','u2@test.dev',0)").run();

  const routes = new Map();
  const route = (method, path, handler) => routes.set(`${method} ${path}`, handler);
  const need = (cond, status, msg) => { if (!cond) throw Object.assign(new Error(msg), { status }); };
  const rid = (n = 8) => randomBytes(n).toString("hex").slice(0, n);
  const kit = registerDotFactory({ db, route, need, rid, isAdmin: () => false, chat: null, aiReady: () => false });

  const u1 = { id: "U1", name: "Sahip", admin: 0 };
  const u2 = { id: "U2", name: "Diger", admin: 0 };
  const created = routes.get("POST /api/dot-factory/agents")({ user: u1, body: { name: "Test Asistan", roleTitle: "Satış Koçu" } });
  const aid = created.agent.id;
  const modRes = routes.get("POST /api/dot-factory/agents/:id/modules")({
    user: u1,
    params: { id: aid },
    body: {
      title: "Müşteri Havuzu",
      kind: "crm",
      fields: [
        { key: "asama", label: "Aşama", type: "status", options: ["Yeni", "Teklif"] },
        { key: "not", label: "Not", type: "text" },
      ],
    },
  });
  const mid = modRes.module.id;
  assert.ok(Array.isArray(modRes.module.kpiDefs) && modRes.module.kpiDefs.length === 2);

  // PATCH module updates description, fields (lossless), kpis and bumps version
  const patched = routes.get("PATCH /api/dot-factory/modules/:mid")({
    user: u1,
    params: { mid },
    body: {
      description: "Güncellenmiş satış hunisi",
      fields: [{ key: "asama", label: "Aşama", type: "status", options: ["Yeni", "Teklif", "Kazanıldı"] }],
      kpis: [{ label: "Kayıt", op: "count" }, { label: "Ciro", op: "sum" }],
    },
  });
  assert.equal(patched.module.description, "Güncellenmiş satış hunisi");
  assert.equal(patched.module.version, 2);
  assert.equal(patched.module.fields.find((f) => f.key === "not")?.hidden, true);
  assert.deepEqual(patched.module.kpiDefs.map((k) => k.op), ["count", "sum"]);

  // Natural language status option add
  const optRes = await kit.speakForAgent({ user: u1, agentId: aid, body: { message: "Durum seçeneklerine İptal ekle", moduleId: mid } });
  assert.equal(optRes.intent, "evolve_module");
  const updatedMod1 = optRes.agent.modules.find((m) => m.id === mid);
  assert.ok(updatedMod1.fields.find((f) => f.key === "asama").options.includes("İptal"));

  // Natural language KPI add
  const kpiRes = await kit.speakForAgent({ user: u1, agentId: aid, body: { message: "Toplam tutar KPI ekle", moduleId: mid } });
  assert.equal(kpiRes.intent, "evolve_module");
  const updatedMod2 = kpiRes.agent.modules.find((m) => m.id === mid);
  assert.equal(updatedMod2.kpiDefs.length, 3);

  // Owner-scoped learning reset
  assert.throws(() => routes.get("DELETE /api/dot-factory/agents/:id/learning")({ user: u2, params: { id: aid } }), /404|bulunamadı/i);
  const resetRes = routes.get("DELETE /api/dot-factory/agents/:id/learning")({ user: u1, params: { id: aid } });
  assert.equal(resetRes.ok, true);

  db.close();
});
