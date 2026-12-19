import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createReferrals, registerReferrals } from "./referral.mjs";

class HttpErr extends Error { constructor(code, msg) { super(msg); this.code = code; } }
function setup(settings = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, created TEXT DEFAULT (datetime('now')), ref_by TEXT, ref_paid INTEGER DEFAULT 0, credits INTEGER DEFAULT 0, admin INTEGER DEFAULT 0);
    CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT);
    CREATE TABLE credit_log(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, amount INTEGER, reason TEXT);
    CREATE TABLE payments(id TEXT, user_id TEXT, status TEXT);
    CREATE TABLE user_licenses(id TEXT, user_id TEXT, status TEXT);
    INSERT INTO users(id,email) VALUES('INVITER00001','a@x.tr'),('ADMIN0000001','root@x.tr');`);
  const R = createReferrals({ db, HttpErr, site: "https://gitmapp.com/", settings: () => ({ signupCredits: 5, refCredits: 50, ...settings }), isAdmin: (u) => u.id === "ADMIN0000001" });
  return { db, R };
}

test("davetle gelen kullanıcı 20 kredi, davetsiz veya geçersiz kodla gelen standart kredi alır", () => {
  const { R } = setup();
  assert.deepEqual(R.welcomeFor("INVITER00001"), { ref: "INVITER00001", credits: 20, reason: "Davet hediyesi" });
  assert.equal(R.welcomeFor("").credits, 5);
  assert.equal(R.welcomeFor("YOKBOYLEBIRI").ref, null);
  assert.equal(R.welcomeFor("x'; DROP--").credits, 5);
});

test("günlük davet sınırı aşılınca yeni kişi davetçiye bağlanır ama standart kredi alır", () => {
  const { db, R } = setup({ inviteDailyCap: 2 });
  db.exec("INSERT INTO users(id,ref_by) VALUES('N1','INVITER00001'),('N2','INVITER00001')");
  assert.deepEqual(R.welcomeFor("INVITER00001"), { ref: "INVITER00001", credits: 5, reason: "Hoş geldin kredisi" });
});

test("ücretsiz hesap en fazla 2 proje kaydeder; ödeme, Pro veya yönetici sınırı kaldırır", () => {
  const { db, R } = setup();
  const u = { id: "INVITER00001" };
  db.exec("INSERT INTO apps VALUES('a1','INVITER00001')");
  assert.equal(R.assertCanCreateApp(u).remaining, 1);
  db.exec("INSERT INTO apps VALUES('a2','INVITER00001')");
  assert.throws(() => R.assertCanCreateApp(u), (e) => e.code === 402 && e.reason === "free_limit" && /2 proje/.test(e.message));
  db.exec("INSERT INTO payments VALUES('p','INVITER00001','paid')");
  assert.equal(R.assertCanCreateApp(u).appLimit, null);
  db.exec("DELETE FROM payments; INSERT INTO user_licenses VALUES('l','INVITER00001','active')");
  assert.equal(R.plan(u).free, false);
  db.exec("INSERT INTO apps VALUES('b1','ADMIN0000001'),('b2','ADMIN0000001'),('b3','ADMIN0000001')");
  assert.doesNotThrow(() => R.assertCanCreateApp({ id: "ADMIN0000001" }));
});

test("freeAppLimit 0 sınırı kapatır", () => {
  const { db, R } = setup({ freeAppLimit: 0 });
  db.exec("INSERT INTO apps VALUES('a1','INVITER00001'),('a2','INVITER00001'),('a3','INVITER00001')");
  assert.equal(R.plan({ id: "INVITER00001" }).appLimit, null);
});

test("davet özeti bağlantı, QR ve kazanılan krediyi verir", () => {
  const { db, R } = setup();
  db.exec("INSERT INTO users(id,ref_by,ref_paid) VALUES('N1','INVITER00001',1),('N2','INVITER00001',0); INSERT INTO credit_log(user_id,amount,reason) VALUES('INVITER00001',50,'Davet ödülü'),('INVITER00001',-3,'Geliştirme')");
  const s = R.summary({ id: "INVITER00001" });
  assert.equal(s.url, "https://gitmapp.com/?ref=INVITER00001");
  assert.match(s.qrSvg, /^<svg[\s\S]*<\/svg>$/);
  assert.equal(s.invited, 2); assert.equal(s.rewarded, 1); assert.equal(s.earned, 50);
  assert.equal(s.inviteCredits, 20); assert.equal(s.refCredits, 50);
});

test("uç noktalar: /api/me/invite girişsiz 401, /api/invite/info davetçiyi göstermez", () => {
  const routes = {}; const { db } = setup();
  const need = (c, code, msg) => { if (!c) throw new HttpErr(code, msg); };
  registerReferrals({ db, HttpErr, need, route: (m, p, h) => { routes[m + " " + p] = h; }, settings: () => ({ signupCredits: 5 }) });
  assert.throws(() => routes["GET /api/me/invite"]({ user: null }), (e) => e.code === 401);
  assert.equal(routes["GET /api/me/invite"]({ user: { id: "INVITER00001" } }).code, "INVITER00001");
  const info = routes["GET /api/invite/info"]({ url: new URL("https://x/?ref=INVITER00001") });
  assert.deepEqual(info, { valid: true, credits: 20, freeAppLimit: 2 });
});
