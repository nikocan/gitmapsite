import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import { newPushKey } from "./dot-push.mjs";
import { registerOtiFollow } from "./oti-follow.mjs";

function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(()=>db.close());
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,email_verified INTEGER);
    INSERT INTO users VALUES('a','a@example.test',1),('b','b@example.test',1);
    CREATE TABLE dot_push_devices(endpoint TEXT PRIMARY KEY,user_id TEXT,keys TEXT);
    CREATE TABLE dot_work_requests(id TEXT,user_id TEXT,status TEXT);
    CREATE TABLE dot_reminders(id TEXT,user_id TEXT,state TEXT);
    CREATE TABLE ai_jobs(id TEXT PRIMARY KEY,user_id TEXT,label TEXT,status TEXT,result TEXT,created INTEGER);
    INSERT INTO ai_jobs VALUES('job','a','Özel proje','running',null,unixepoch()*1000);
    CREATE TABLE agent_runs(id TEXT,owner_id TEXT,task TEXT,status TEXT);
    INSERT INTO agent_runs VALUES('code','a','Özel kod','running');`);
  const routes={}, now=Date.now(),calls=[],codes=[503,201];
  const encKey=x=>Buffer.from(x).toString("hex"),decKey=x=>Buffer.from(x,"hex").toString();
  const keys={p256dh:newPushKey().publicKey,auth:randomBytes(16).toString("base64url")};
  db.prepare("INSERT INTO dot_push_devices VALUES('https://web.push.apple.com/device','a',?)").run(encKey(JSON.stringify(keys)));
  const start=()=>registerOtiFollow({db,need(ok,code){if(!ok)throw new Error(String(code))},
    route(method,path,fn){routes[method+path]=fn},clock:()=>now,encKey,decKey,pushKey:newPushKey,
    fetchImpl:async(url,options)=>{calls.push(options);return {status:codes.shift()||200}},isAdmin:user=>!!user.admin});
  const call=(method,id,body={},params={},admin=false)=>routes[method+"/api/oti/follow"+(method==="POST"?"/:id/seen":"")]({user:id?{id,admin}:null,body,params});
  return {db,call,start,worker:start(),calls,now,codes};
}
test("Oti tracks a closed client, retries encrypted push after restart and separates owners",async t=>{
  const {db,call,start,worker,now,calls}=fixture(t);
  assert.equal(call("GET","a").running.length,1);
  assert.throws(()=>call("GET",null),/401/);
  db.exec(`UPDATE ai_jobs SET status='done',result='{"outcome":"needs_attention"}'; UPDATE ai_jobs SET status='done'`);
  const [item]=call("GET","a").items;
  assert.equal(item.state,"needs_attention");
  assert.equal(call("GET","b").items.length,0);
  assert.throws(()=>call("POST","b",{},{id:item.id}),/404/);
  await worker.tick(now+1000);
  const restarted=start();
  await restarted.tick(now+2000);
  assert.equal(calls.length,1);
  assert.ok(!calls[0].body.includes("Özel proje"));
  await restarted.tick(now+62000);
  await restarted.tick(now+130000);
  assert.equal(calls.length,2);
  call("POST","a",{},{id:item.id});
  assert.equal(call("GET","a").items[0].seen,1);
});
test("Daily summaries run once even after reconnect and preferences are private and erasable",async t=>{
  const {db,call,worker,start}=fixture(t);
  assert.throws(()=>call("PUT","a",{daily:1440}),/400/);
  assert.throws(()=>call("PUT","a",{memo:"password=test"}),/400/);
  call("PUT","a",{memo:"Kısa yaz"});
  assert.notEqual(db.prepare("SELECT memo FROM oti_preferences").get().memo,"Kısa yaz");
  assert.equal(worker.context({id:"a"}).preference,"Kısa yaz");
  assert.equal(worker.context({id:"b"}).preference,"");
  call("PUT","a",{memo:""});
  call("PUT","a",{daily:540});
  const due=call("GET","a").due;
  await worker.tick(due);
  await start().tick(due+5000);
  assert.equal(call("GET","a").items.length,1);
  assert.equal(call("GET","a").memo,"");
  assert.equal(call("GET","a").due,due+86400000);
  call("PUT","a",{enabled:false});
  db.exec("UPDATE ai_jobs SET status='done'");
  await worker.tick(due+86400000);
  assert.equal(call("GET","a").items.length,1);
});
test("Oti respects revocation, changed accounts, expired devices and separate reminders",async t=>{
  const {db,call,worker,now,calls,codes}=fixture(t);
  db.exec("UPDATE agent_runs SET status='waiting'");
  assert.equal(call("GET","a").items.length,0);
  assert.equal(call("GET","a",{},{},true).items[0].state,"waiting");
  db.exec("INSERT INTO dot_reminders VALUES('rem','a','scheduled');UPDATE dot_reminders SET state='due'");
  await worker.tick(now+1000);
  assert.equal(calls.length,0);
  db.exec("UPDATE ai_jobs SET status='error';DELETE FROM dot_push_devices");
  await worker.tick(now+2000);
  assert.equal(calls.length,0);
  assert.equal(db.prepare("SELECT count(*) AS n FROM oti_delivery").get().n,0);
  assert.equal(call("GET","a").items.length,2);
});
test("Expired web push endpoint is removed without removing history",async t=>{
  const {db,call,worker,now,codes}=fixture(t);
  codes[0]=410;
  db.exec("UPDATE ai_jobs SET status='canceled'");
  await worker.tick(now+1000);
  assert.equal(db.prepare("SELECT count(*) AS n FROM dot_push_devices").get().n,0);
  assert.equal(call("GET","a").items[0].state,"canceled");
});
