import {DatabaseSync} from "node:sqlite";
import assert from "node:assert/strict";
import test from "node:test";
import {DEFAULT_RATES,validRates,installPacks} from "./gopilot-pricing.mjs";

test("tarife sıfırı kabul eder, tür dönüşümü ve eksik ya da fazladan alanı reddeder",()=>{
  assert.ok(validRates(DEFAULT_RATES));
  assert.ok(validRates({...DEFAULT_RATES,voice:0}));
  for(const value of [undefined, null, "8", true, -1, 0.1, 100001, Infinity])
    assert.equal(validRates({...DEFAULT_RATES,game:value}),false);
  assert.equal(validRates({...DEFAULT_RATES,unknown:0}),false);
  assert.equal(validRates({app:1}),false);
});
test("fiyat geçişi tek seferliktir, eski tahsilatı ve özel ya da kapalı paketi korur",t=>{
  const db=new DatabaseSync(":memory:");t.after(()=>db.close());
  db.exec(`CREATE TABLE server_settings(k TEXT PRIMARY KEY,v TEXT);
    CREATE TABLE credit_packs(id TEXT PRIMARY KEY,credits INTEGER,bonus INTEGER,price INTEGER,label TEXT,popular INTEGER,active INTEGER DEFAULT 1,sort INTEGER);
    CREATE TABLE payments(amount INTEGER);
    INSERT INTO payments VALUES(14900);
    INSERT INTO credit_packs VALUES('p100',100,0,14900,'Başlangıç',0,1,1),
      ('p300',300,30,45600,'Popüler',1,1,2),('p1000',1000,150,119000,'Profesyonel',0,0,3);`);
  const prices=()=>db.prepare("SELECT price FROM credit_packs ORDER BY sort").all().map(x=>x.price);
  installPacks(db);assert.deepEqual(prices(),[29900,45600,119000]);
  db.exec("UPDATE credit_packs SET price=14900 WHERE id='p100'");
  installPacks(db);assert.deepEqual(prices(),[14900,45600,119000]);
  assert.equal(db.prepare("SELECT amount FROM payments").get().amount,14900);
});
