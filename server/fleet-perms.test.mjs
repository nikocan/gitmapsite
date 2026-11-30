// v6.16 Proje yetkileri: varsayılan ret, en kısıtlayıcı kip, risk 4'te “açık” yok, süre, günlük sınır, istek ve karar kaydı.
// Uçtan uca (filo uçları, merkez onayıyla iş yürütme) testleri: server/dev-session.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { registerPerms, strictest, CAPS, PROFILES } from "./fleet-perms.mjs";

const setup = () => {
  const db = new DatabaseSync(":memory:"); const logs = [];
  const need = (c, s, m) => { if (!c) { const e = new Error(m); e.status = s; throw e; } };
  return { db, logs, perms: registerPerms({ db, need, log: (a, k, t) => logs.push(k + ": " + t) }) };
};
const err = (fn) => { try { fn(); } catch (e) { return e; } return null; };

test("varsayılan ret ve en kısıtlayıcı kip", () => {
  const { perms, logs } = setup();
  assert.equal(perms.mode("a", "yayin.kod"), "off");
  const e = err(() => perms.require("a", "gelistir.oturum"));
  assert.equal(e.status, 403); assert.match(e.message, /Geliştirme isteği gönderme/); assert.ok(logs.some((l) => /^yetki_red: Yetki yok/.test(l)));
  assert.equal(strictest(["on", "ask", "on"]), "ask"); assert.equal(strictest(["on", "off"]), "off");
  perms.set("a", "yayin.kod", { mode: "on" }); perms.set("a", "yayin.veritabani", { mode: "ask" });
  assert.equal(perms.require("a", ["yayin.kod", "yayin.veritabani"]), "ask");
});

test("risk 4 yetkilerde “açık” yok; profiller katalogdaki kiplerle tutarlı", () => {
  const { perms } = setup();
  for (const cap of ["yayin.veritabani", "yayin.hassas"]) { assert.equal(CAPS[cap].risk, 4); assert.match(err(() => perms.set("a", cap, { mode: "on" })).message, /bu seçenek yok/); }
  for (const p of Object.values(PROFILES)) for (const [cap, m] of Object.entries(p.grants)) assert.ok(CAPS[cap].modes.includes(m), `${p.name}: ${cap}=${m}`);
  perms.applyProfile("a", "izleme"); assert.equal(perms.mode("a", "izle.sinyal"), "on"); assert.equal(perms.mode("a", "gelistir.oturum"), "off");
});

test("süre dolunca kapanır, günlük sınır 429, istek ve karar kayda geçer", () => {
  const { db, perms, logs } = setup();
  perms.set("a", "gelistir.oturum", { mode: "on", limit: 2, days: 1 });
  db.prepare("UPDATE fleet_grants SET expires=datetime('now','-1 minute')").run();
  assert.equal(perms.mode("a", "gelistir.oturum"), "off"); assert.ok(logs.some((l) => /Süresi doldu/.test(l)));
  perms.set("a", "gelistir.oturum", { mode: "on", limit: 2 });
  perms.require("a", "gelistir.oturum", { use: true }); perms.require("a", "gelistir.oturum", { use: true });
  assert.equal(err(() => perms.require("a", "gelistir.oturum", { use: true })).status, 429);
  assert.equal(perms.state("a").grants["gelistir.oturum"].usedToday, 2);
  const r = perms.request("a", { cap: "yayin.kod", reason: "Yayın yetkisi lazım" });
  assert.equal(perms.request("a", { cap: "yayin.kod", reason: "tekrar" }).id, r.id, "aynı bekleyen istek çoğalmaz");
  assert.equal(perms.pending(), 1);
  const d = perms.decide(r.id, { approve: false, note: "Henüz değil", by: "Yönetici" });
  assert.equal(d.status, "reddedildi"); assert.equal(err(() => perms.decide(r.id, { approve: true })).status, 409);
  assert.ok(logs.some((l) => /Yetki istendi: Kod değişikliğini/.test(l)) && logs.some((l) => /Reddedildi: .*Not: Henüz değil/.test(l)));
});
