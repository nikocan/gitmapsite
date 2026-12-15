import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import { registerDotFactory } from "./dot-factory.mjs";
import { registerPersonalAgentMobileApp } from "./personal-agent-mobile-app.mjs";

function setup(t) {
  const db = new DatabaseSync(":memory:");
  t.after(()=>db.close());
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY, name TEXT,email TEXT); INSERT INTO users(id) VALUES('A'),('B');");
  const handlers = new Map(), chats = [];
  const settings = {db, route:(method,path,fn)=>handlers.set(method+" "+path,fn),
    rid:n=>randomBytes(n).toString("hex"),need:(ok,status,msg)=>{if(!ok)throw Object.assign(new Error(msg),{status});}};
  const factory = registerDotFactory({...settings,aiReady:()=>true,assistantChat:async(user,messages)=>{
    chats.push({id:user.id,messages});return "Birlikte planlayalım.";
  }});
  registerPersonalAgentMobileApp({...settings,speakForAgent:factory.speakForAgent,
    getMailSnapshot:()=>({messages:[{id:"PRIVATE",subject:"PRIVATE"}]})});
  const call = (method,path,uid,id,body={})=>handlers.get(method+" /api/dot-factory/"+path)({
    params:{id,msgId:"PRIVATE"},user:uid?{id:uid}:null,body,req:{headers:{}},url:new URL("https://example.test/")
  });
  const source = call("POST","agents","A",null,{name:"PRIVATE",persona:"PRIVATE",connectors:{google:true},
    mobileUi:{templateId:"orb-ses",colorPalette:"kuzey",greeting:"PRIVATE",quickActions:[{label:"PRIVATE",command:"PRIVATE"}]}}).agent;
  return {call,chats,id:source.id};
}
const share = "agents/:id/listing", copy = "personas/:id/copy";
const input = {name:"Mira",roleTitle:"Gezi rehberi",persona:"Günlük rotalar planla.",confirm:true};
test("Keşfet is opt-in and copies a reviewed snapshot without mailbox or source data", async t=>{
  const {id,call} = setup(t);
  assert.deepEqual(call("GET","personas").models,[]);
  for (const [user,status] of [[null,401],["B",404]]) {
    for (const method of ["GET","POST","DELETE"]) assert.throws(()=>call(method,share,user,id,input),{status});
  }
  for (const extra of [{confirm:false},{persona:"İletişim test@example.test"}])
    assert.throws(()=>call("POST",share,"A",id,{...input,...extra}),{status:400});
  const {model} = call("POST",share,"A",id,{...input,private:"PRIVATE"});
  assert.doesNotMatch(JSON.stringify(call("GET","personas")),/PRIVATE|owner_id|agent_id|token|connectors/);
  assert.equal(model.mobileUi.colorPalette,"kuzey");
  assert.throws(()=>call("POST",copy,null,model.id),{status:401});
  const {agent} = call("POST",copy,"B",model.id,{connectors:{google:true}});
  assert.notEqual(agent.id,id);
  assert.equal(agent.connectors.google,false);
  assert.equal(agent.permissions.summarize_mail,false);
  assert.equal(agent.turns.length,1);
  assert.deepEqual((await call("GET","mobile/:id/home","B",agent.id)).mail.items,[]);
  await assert.rejects(call("POST","mobile/:id/mail/:msgId/action","B",agent.id,{action:"read"}),{status:403});
  const updated = call("POST",share,"A",id,{...input,name:"Luna"}).model;
  assert.throws(()=>call("POST",copy,"B",model.id),{status:404});
  call("DELETE",share,"A",id);
  assert.deepEqual(call("GET","personas").models,[]);
  assert.throws(()=>call("POST",copy,"B",updated.id),{status:404});
  assert.equal(call("GET","state","B").agents[0].name,"Mira");
});
test("Persona uses one owner and one conversation across voice and text", async t=>{
  const {id,call,chats} = setup(t);
  for (const [channel,message] of [["text","İngilizce konuşalım"],["voice","Nasıl başlayabiliriz?"]]) {
    const response = await call("POST","mobile/:id/speak","A",id,{channel,message});
    assert.equal(response.reply,"Birlikte planlayalım.");
  }
  assert.equal(chats.length,2);
  assert.equal(chats[1].id,"A");
  assert.deepEqual(chats[1].messages.slice(-3).map(x=>x.content),["İngilizce konuşalım","Birlikte planlayalım.","Nasıl başlayabiliriz?"]);
  await assert.rejects(call("POST","mobile/:id/speak","B",id,{channel:"voice",message:"Merhaba"}),{status:403});
  const payment=await call("POST","mobile/:id/speak","A",id,{channel:"voice",message:"Ödeme yap"});
  assert.equal(payment.home.approvals.length,1);
  assert.equal(chats.length,2);
});
