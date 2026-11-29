import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {createAgentSessions} from "./agent-sessions.mjs";
import {runSessionAgent} from "./agent-session-runner.mjs";
const finish={type:"finish",summary:"done"};
const config={authorize:()=>true,decide:()=>finish,verify:()=>({ok:true,evidence:["test passed"]})};
function fixture(t){const db=new DatabaseSync(":memory:");t.after(()=>db.close());const store=createAgentSessions(db),owner="u";const req={owner,project:"p",goal:"Fix app",requestId:"r1"},id=store.create(req).id;return {store,owner,id,req};}
test("runner persists verified result and events, releases only after cleanup",async t=>{
  const f=fixture(t);let called=false;
  const r=await runSessionAgent({...f,config,cleanup:()=>{called=true;assert.equal(f.store.get(f.owner,f.id).cleanupRequired,true);return true;}});
  assert.ok(called);assert.equal(r.recorded,true);assert.equal(r.cleaned,true);assert.equal(r.session.status,"verified");assert.equal(r.session.cleanupRequired,false);
  assert.ok(f.store.events(f.owner,f.id).some(e=>e.type==="verification_passed"));
});
test("cleanup failure leaves project locked even after verification",async t=>{
  const f=fixture(t);const r=await runSessionAgent({...f,config,cleanup:()=>false});
  assert.equal(r.session.status,"verified");assert.equal(r.session.cleanupRequired,true);assert.throws(()=>f.store.create({...f.req,requestId:"r2"}),/project_busy/);
});
test("cancel during tool call fences work and cleans worker",async t=>{
  const f=fixture(t);let invoked=0;
  const r=await runSessionAgent({...f,leaseMs:1000,pollMs:10,cleanup:()=>true,config:{...config,decide:()=>({type:"tool",name:"edit",args:{}}),tools:{edit:{run:()=>{invoked++;f.store.cancel(f.owner,f.id);return new Promise(()=>{});}}}}});
  assert.equal(invoked,1);assert.equal(r.session.status,"cancelled");assert.equal(r.session.cleanupRequired,false);
});
test("duplicate runner cannot claim the same session",async t=>{
  const f=fixture(t);const first=f.store.claim(f.owner,f.id);assert.ok(first);
  assert.equal(await runSessionAgent({...f,config,cleanup:()=>true}),null);
});
