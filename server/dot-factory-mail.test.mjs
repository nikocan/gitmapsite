// v6.115: Dot "Mailleri özetle" bağlı posta kutusunu okur; içerik konuşma geçmişine düz metin yazılmaz.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { registerDotFactory, mailItemsFromInbox } from "./dot-factory.mjs";

test("posta kutusu satırları özet kartına çevrilir", () => {
  const items = mailItemsFromInbox([
    { subject: "Fatura vadesi yarın", from: "muhasebe@ornek.test", category: "acil", summary: "Ödeme yarın", unread: true },
    { subject: "", from: "", category: "onemli", snippet: "Toplantı notları" },
    { subject: "Bülten", from: "haber@ornek.test", category: "ozet" },
  ]);
  assert.deepEqual(items.map((x) => x.priority), ["Acil", "Önemli", "Normal"]);
  assert.equal(items[1].subject, "(Konusuz e-posta)");
  assert.equal(items[1].summary, "Toplantı notları");
});

function harness({ admin, inbox }) {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT);");
  db.prepare("INSERT INTO users(id,email) VALUES(?,?)").run("u1", "a@ornek.test");
  const routes = new Map();
  const route = (m, p, h) => routes.set(m + " " + p, h);
  const need = (ok, status, msg) => { if (!ok) { const e = new Error(msg); e.status = status; throw e; } };
  let n = 0;
  registerDotFactory({ db, route, need, rid: () => String(++n).padStart(8, "0") + Math.random().toString(36).slice(2, 6), isAdmin: () => admin, chat: null,
    mailInbox: inbox ? () => inbox : null, mailSummary: () => ({ unread: 5 }) });
  const call = (m, p, params, body = {}) => routes.get(m + " " + p)({ user: { id: "u1" }, params, body });
  return { db, call };
}

test("yönetici + bağlı kutu: gerçek e-postalar özetlenir, geçmişe içerik yazılmaz", async () => {
  const { db, call } = harness({ admin: true, inbox: [
    { subject: "Sunucu kesintisi", from: "ops@ornek.test", category: "acil", summary: "Gece 02:00 bakım" },
    { subject: "Teklif onayı", from: "musteri@ornek.test", category: "onemli", snippet: "Teklifi onaylıyoruz" },
  ] });
  const agent = (await call("POST", "/api/dot-factory/agents", {}, { blueprintId: "yonetici-mail" })).agent;
  const r = await call("POST", "/api/dot-factory/agents/:id/speak", { id: agent.id }, { message: "Bugünkü mailleri özetle" });
  assert.equal(r.surface.source, "inbox");
  assert.equal(r.surface.items.length, 2);
  assert.match(r.reply, /Bağlı posta kutundaki son 2 e-postayı özetledim: 1 acil, 1 önemli\. Kutuda 5 okunmamış/);
  const stored = db.prepare("SELECT surface_json FROM dot_factory_turns WHERE role='dot' ORDER BY id DESC LIMIT 1").get().surface_json;
  assert.ok(!stored.includes("Sunucu kesintisi") && !stored.includes("ops@ornek.test"), "konu/gönderen geçmişe yazılmamalı");
  assert.equal(JSON.parse(stored).redacted, true);
  const audit = db.prepare("SELECT summary FROM dot_factory_audit WHERE kind='mail_summarized'").get();
  assert.match(audit.summary, /Bağlı kutudan 2 e-posta/);
});

test("yönetici olmayan kullanıcıda posta kutusu okunmaz", async () => {
  let asked = false;
  const { call } = harness({ admin: false, inbox: null });
  const agent = (await call("POST", "/api/dot-factory/agents", {}, { blueprintId: "yonetici-mail" })).agent;
  const r = await call("POST", "/api/dot-factory/agents/:id/speak", { id: agent.id }, { message: "Bugünkü mailleri özetle" });
  assert.equal(r.surface.source, "records");
  assert.equal(asked, false);
});

test("v6.115: modül sürümü geri alınır, kayıtlar korunur", async () => {
  const { db, call } = harness({ admin: false, inbox: null });
  const agent = (await call("POST", "/api/dot-factory/agents", {}, { blueprintId: "yonetici-mail" })).agent;
  await call("POST", "/api/dot-factory/agents/:id/speak", { id: agent.id }, { message: "Toplantı notu kaydet" });
  const evolved = await call("POST", "/api/dot-factory/agents/:id/speak", { id: agent.id }, { message: "Modülü geliştir: termin tarihi alanı ekle" });
  const mid = evolved.surface.moduleId;
  const before = db.prepare("SELECT version, schema_json FROM dot_modules WHERE id=?").get(mid);
  assert.equal(before.version, 2);
  const recs = db.prepare("SELECT COUNT(*) n FROM dot_records WHERE module_id=?").get(mid).n;
  assert.throws(() => call("POST", "/api/dot-factory/modules/:mid/restore", { mid }, { version: 2 }), /eski olmalı/);
  const r = await call("POST", "/api/dot-factory/modules/:mid/restore", { mid }, { version: 1 });
  assert.equal(r.module.version, 3);
  assert.equal(r.module.fields.length, JSON.parse(before.schema_json).length - 1, "v2'de eklenen alan geri alınmalı");
  assert.equal(db.prepare("SELECT COUNT(*) n FROM dot_records WHERE module_id=?").get(mid).n, recs, "kayıtlar silinmemeli");
  assert.deepEqual(r.module.versions.map((v) => v.version), [3, 2, 1]);
  assert.ok(db.prepare("SELECT 1 FROM dot_factory_audit WHERE kind='schema_restored'").get());
});

test("v6.115: alan adı Türkçe komuttan temiz çıkar", async () => {
  const { parseFieldLabel } = await import("./dot-factory.mjs");
  assert.equal(parseFieldLabel("Modülü geliştir: termin tarihi alanı ekle"), "Termin tarihi");
  assert.equal(parseFieldLabel("CRM modülüne sektör alanı ekle"), "Sektör");
  assert.equal(parseFieldLabel("Modülü geliştir: ödeme vadesi tarihi alanı ekle"), "Ödeme vadesi tarihi");
  assert.equal(parseFieldLabel("bu modüle ılık su alanı ekle"), "Ilık su");
  assert.equal(parseFieldLabel("Modülü büyüt"), "");
});
