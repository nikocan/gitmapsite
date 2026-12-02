import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const start = source.indexOf(" const setAct=(mi,ai,s)=>");
const end = source.indexOf(" // --- gönder ---", start);
assert.ok(start > 0 && end > start);
function harness(run) {
  let active = true;
  const messages = [{ acts: [{ t:"first" }, { t:"second" }], st:["wait","wait"] }], calls=[], notices=[];
  const context = { Date, billingRef:{current:{provider:"anthropic",model:"claude-account"}}, R:{current:{msgs:messages,actionBusy:false,voice:false,run:async (action,active,billing)=>{calls.push(action.t);return run(action,billing);}}},
    active:()=>active, stepT:{current:{}}, setMsgs:update=>{context.R.current.msgs=update(context.R.current.msgs);},
    toast:message=>notices.push(message), wait:async()=>{}, CP_CONFIRM:{}, relisten(){}, waitRef:{current:null},
    setAsking(){}, ghostHide(){}, recRef:{current:null} };
  vm.createContext(context); vm.runInContext(source.slice(start,end), context);
  return { context,calls,notices,exec:context.exec,runActs:context.runActs,states:()=>Array.from(context.R.current.msgs[0].st),deactivate:()=>{active=false;} };
}

for (const [name, result] of [["false",false],["explicit failure",{ok:false,error:"Kaydedilemedi"}]]) {
  test(`${name} from a host is a failed action and stops dependent actions`, async()=>{
    const h=harness(()=>result);await h.runActs(0,true);
    assert.deepEqual(h.calls,["first"]);assert.deepEqual(h.states(),["failed","wait"]);assert.equal(h.notices.length,1);
  });
}
test("A rejected host Promise is visible and dependent actions remain untouched",async()=>{
  const h=harness(()=>{throw new Error("Bağlantı kesildi");});await h.runActs(0,true);
  assert.deepEqual(h.calls,["first"]);assert.deepEqual(h.states(),["failed","wait"]);assert.equal(h.notices[0],"Bağlantı kesildi");
});
for (const status of ["queued","waiting_connection","waiting_approval"]) {
  test(`${status} remains pending and cannot be submitted twice`,async()=>{
    const h=harness(()=>({ok:true,status,message:"Stüdyo sonucu bekleniyor"}));await h.runActs(0,true);await h.runActs(0,true);await h.exec(0,0);
    assert.deepEqual(h.calls,["first"]);assert.deepEqual(h.states(),[status,"wait"]);
  });
}
test("Successful actions complete in order and a second click cannot start a concurrent operation",async()=>{
  let resolve;
  const h=harness(action=>action.t==="first"?new Promise(yes=>{resolve=yes;}):true);
  const pending=h.runActs(0,true);await h.exec(0,0);assert.deepEqual(h.calls,["first"]);
  resolve(true);await pending;assert.deepEqual(h.calls,["first","second"]);assert.deepEqual(h.states(),["done","done"]);
});
test("A late host result after a project change cannot mark the new context completed",async()=>{
  let resolve;const h=harness(()=>new Promise(yes=>{resolve=yes;}));const pending=h.runActs(0,true);
  h.deactivate();resolve(true);await pending;assert.deepEqual(h.calls,["first"]);assert.deepEqual(h.states(),["run","wait"]);
});
test("A confirmed action forwards the selected personal account to the Studio host",async()=>{
  let account;
  const h=harness((action,billing)=>{account=billing;return true;});
  await h.exec(0,0);
  assert.deepEqual(account,{provider:"anthropic",model:"claude-account"});
  assert.deepEqual(h.states(),["done","wait"]);
});
