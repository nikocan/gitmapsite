// All six prices are integer Gitmapp credits, independent of the model chosen.
export const DEFAULT_RATES = Object.freeze({ chat: 0, voice: 6, image: 4, site: 5, app: 16, game: 41 });
export function validRates(rates) {
  return !!rates && typeof rates === "object" && !Array.isArray(rates) &&
    Object.keys(rates).length === Object.keys(DEFAULT_RATES).length &&
    Object.keys(DEFAULT_RATES).every(key => Object.hasOwn(rates, key) &&
      Number.isSafeInteger(rates[key]) && rates[key] >= 0 && rates[key] <= 100000);
}

export const PACKS = [
  { id: "p100", credits: 100, bonus: 0, price: 29900, label: "Başlangıç", popular: 0, sort: 1 },
  { id: "p300", credits: 300, bonus: 30, price: 69900, label: "Popüler", popular: 1, sort: 2 },
  { id: "p1000", credits: 1000, bonus: 150, price: 209900, label: "Profesyonel", popular: 0, sort: 3 },
];

// Run once, in a single transaction. Never reprice a payment or a customized pack.
export function installPacks(db) {
  const old = { p100: 14900, p300: 39900, p1000: 119000 };
  db.exec("BEGIN IMMEDIATE");
  try {
    const first = db.prepare("INSERT OR IGNORE INTO server_settings(k,v) VALUES('gopilot_pack_v1','1')").run();
    if (first.changes) {
      const empty = !db.prepare("SELECT 1 FROM credit_packs LIMIT 1").get();
      for (const p of PACKS) {
        if (empty) db.prepare("INSERT INTO credit_packs(id,credits,bonus,price,label,popular,sort) VALUES(?,?,?,?,?,?,?)")
          .run(p.id,p.credits,p.bonus,p.price,p.label,p.popular,p.sort);
        else db.prepare("UPDATE credit_packs SET price=? WHERE id=? AND credits=? AND bonus=? AND price=? AND label=? AND popular=? AND sort=? AND active=1")
          .run(p.price,p.id,p.credits,p.bonus,old[p.id],p.label,p.popular,p.sort);
      }
    }
    db.exec("COMMIT");
  } catch (err) { db.exec("ROLLBACK"); throw err; }
}
