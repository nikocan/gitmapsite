import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { detectDotIntent, parseTryKurus } from "./dot-factory.mjs";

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
});
