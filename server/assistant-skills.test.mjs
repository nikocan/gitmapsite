import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { registerDotFactory } from "./dot-factory.mjs";

function setup(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES('u'),('v')");
  const routes = {}, calls = [];
  const api = registerDotFactory({
    db, route: (method,path,fn) => { routes[method + path] = fn; },
    need(ok,status) { if (!ok) throw Error(String(status)); },
    encKey: s => Buffer.from(s).toString("base64"),
    decKey: s => Buffer.from(s,"base64").toString(),
    personalChat: async (user,messages) => {
      calls.push([user.id,messages]);
      if (messages[1].content === "hata") throw Error("private provider error");
      return { text: "Sonuç" };
    }
  });
  db.exec("INSERT INTO dot_agents(id,owner_id,name) VALUES('a','u','A'),('b','u','B')");
  const send = async (message,id="a",uid="u",extra={}) => (await routes["POST/api/dot-factory/agents/:id/speak"]({
    user:{id:uid},params:{id},body:{message,manualSkill:true,...extra}
  })).reply;
  return { db, calls, send, api };
}

test("Kişisel beceri ekle, değiştir, geri al, çalıştır ve kaldır", async t => {
  const { send, calls, db } = setup(t);
  await send("Beceri ekle Çeviri: İngilizceye çevir");
  await assert.rejects(send("Beceri ekle çeviri: yeni"), /409/);
  await send("Beceri güncelle Çeviri: Almancaya çevir");
  assert.match(await send("Becerilerim"), /çeviri · v2/);
  await send("Beceri geri al Çeviri");
  await assert.rejects(send("Beceri geri al Çeviri"), /409/);
  assert.equal(calls.length,0);
  assert.equal(await send("OpenRouter ile Çeviri: saat 12:30"), "Sonuç");
  assert.equal(calls[0][0],"u");
  assert.match(calls[0][1][0].content,/İngilizceye/);
  assert.equal(calls[0][1][1].content,"saat 12:30");
  assert.equal(calls[0][1].length,2);
  for (const table of ["assistant_text_skills","dot_factory_audit","dot_factory_turns"]) {
    assert.doesNotMatch(JSON.stringify(db.prepare("SELECT * FROM "+table).all()),/İngilizceye|12:30|Sonuç/);
  }
  await send("Beceri kaldır Çeviri");
  await assert.rejects(send("OpenRouter ile Çeviri: dene"), /404/);
});

test("Başka asistan, farklı kullanıcı, ses ve paylaşılan mobil oturum çalıştıramaz", async t => {
  const { send, api, calls } = setup(t);
  await send("Beceri ekle kısa: Kısalt");
  const message = "OpenRouter ile kısa: metin";
  await assert.rejects(send(message,"b"), /404/);
  await assert.rejects(send(message,"a","v"), /404/);
  await assert.rejects(send(message,"a","u",{channel:"voice"}), /403/);
  await assert.rejects(api.speakForAgent({user:{id:"u"},agentId:"a",body:{message,manualSkill:true,ownerSession:true}}), /403/);
  assert.equal(calls.length,0);
});

test("Hata ayrıntısı saklanır, anahtar ve boş giriş gönderilmez", async t => {
  const { send, calls } = setup(t);
  await send("Beceri ekle özet: Kısalt");
  await send("OpenRouter ile özet:");
  await assert.rejects(send("OpenRouter ile özet: Bearer sample"), /400/);
  const msg = await send("OpenRouter ile özet: hata");
  assert.match(msg,/Gitmapp kredisi kullanılmadı/);
  assert.doesNotMatch(msg,/private provider/);
  assert.equal(calls.length,1);
});
