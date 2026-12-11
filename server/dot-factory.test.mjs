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
  assert.equal(detectDotIntent("CRM modülüne sektör alanı ekleyerek modülü geliştir").type, "evolve_module");
  assert.equal(detectDotIntent("Bugünkü mailleri özetle").type, "summarize_mail");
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

  const dec = await req("POST", `dot-factory/approvals/${guarded.surface.approvalId}/decide`, { approve: true }, u1);
  assert.equal(dec.ok, true);
  assert.equal(dec.status, "approved");

  // 7) Genel ölçüm ve denetim izi
  const state = await req("GET", "dot-factory/state", null, u1);
  assert.equal(state.status, 200);
  assert.equal(state.summary.agents, 1);
  assert.ok(state.summary.modules >= 3);
  assert.ok(state.audits.some((x) => x.kind === "self_evolve"));
  assert.ok(state.audits.some((x) => x.kind === "guard_blocked"));
  // Normal kullanıcıya e-posta hesabı bilgisi dönmez
  assert.deepEqual(state.mail, { available: false, accounts: [] });

  // 8) Kopyalama: şema gelir, kayıtlar gelmez; başka kullanıcı kopyalayamaz/silemez
  assert.equal((await req("POST", `dot-factory/agents/${agentId}/duplicate`, null, u2)).status, 404);
  assert.equal((await req("DELETE", `dot-factory/agents/${agentId}`, null, u2)).status, 404);
  const copy = await req("POST", `dot-factory/agents/${agentId}/duplicate`, null, u1);
  assert.equal(copy.status, 200);
  assert.match(copy.agent.name, /kopya/);
  assert.equal(copy.agent.modules.length, state.agents.find((a) => a.id === agentId).modules.length);
  assert.ok(copy.agent.modules.every((m) => m.recordCount === 0));

  // 9) Silme: Dot, modülleri ve kayıtları birlikte gider; denetim izi kalır
  const del = await req("DELETE", `dot-factory/agents/${copy.agent.id}`, null, u1);
  assert.equal(del.ok, true);
  const after = await req("GET", "dot-factory/state", null, u1);
  assert.equal(after.summary.agents, 1);
  assert.ok(after.audits.some((x) => x.kind === "agent_deleted"));
  assert.ok(after.agents.some((a) => a.id === agentId), "orijinal Dot yerinde kalmalı");
});
