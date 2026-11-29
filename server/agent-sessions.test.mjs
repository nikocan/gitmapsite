import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAgentSessions } from "./agent-sessions.mjs";
function fixture(t, db=new DatabaseSync(":memory:")) {
  t.after(()=>db.close());let time=10000;
  return {s:createAgentSessions(db,()=>time),advance:n=>time+=n};
}
const req={owner:"a",project:"p",goal:"Fix app",requestId:"r1"};
test("idempotent requests and one active job per owner/project",t=>{
  const {s}=fixture(t),a=s.create(req);
  assert.equal(s.create(req).id,a.id);
  assert.throws(()=>s.create({...req,goal:"Other"}),/request_conflict/);
  assert.throws(()=>s.create({...req,requestId:"r2"}),/project_busy/);
  assert.notEqual(s.create({...req,owner:"b"}).id,a.id);
  const w=s.claim("a",a.id);assert.ok(w.token);assert.equal(s.claim("a",a.id),null);
  assert.equal(s.get("a",a.id).attempt,1);assert.equal(s.get("a",a.id).token,undefined);
});
test("owner and worker fencing protects state and events",t=>{
  const {s}=fixture(t),a=s.create(req),w=s.claim("a",a.id);
  assert.equal(s.get("b",a.id),null);assert.equal(s.events("b",a.id),null);
  assert.equal(s.cancel("b",a.id),null);assert.equal(s.claim("b",a.id),null);
  assert.equal(s.append("a",a.id,"wrong","tool_started",{}),false);
  assert.equal(s.heartbeat("b",a.id,w.token),false);
  assert.equal(s.finish("b",a.id,w.token,{status:"failed"}),false);
  assert.equal(s.append("a",a.id,w.token,"tool_started",{name:"read"}),true);
  assert.deepEqual(s.events("a",a.id,2).map(e=>e.seq),[3]);
});
test("verified requires evidence; terminal result cannot be overwritten",t=>{
  const {s}=fixture(t),a=s.create(req),w=s.claim("a",a.id);
  assert.throws(()=>s.finish("a",a.id,w.token,{status:"verified",evidence:[]}),/verification_required/);
  assert.equal(s.get("a",a.id).status,"running");
  assert.equal(s.finish("a",a.id,w.token,{status:"verified",evidence:["test passed"]}),true);
  assert.equal(s.finish("a",a.id,w.token,{status:"failed"}),false);
  assert.equal(s.get("a",a.id).status,"verified");
  assert.ok(s.create({...req,requestId:"r2"}));
});
test("cancel wins over success and blocks new work until worker cleanup",t=>{
  const {s}=fixture(t),a=s.create(req),w=s.claim("a",a.id);
  assert.equal(s.cancel("a",a.id).status,"cancelling");
  assert.equal(s.append("a",a.id,w.token,"tool_started",{}),false);
  assert.equal(s.finish("a",a.id,w.token,{status:"verified",evidence:["ok"]}),true);
  assert.equal(s.get("a",a.id).status,"cancelled");
  assert.throws(()=>s.create({...req,requestId:"r2"}),/project_busy/);
  assert.equal(s.acknowledgeCleanup("a",a.id,"wrong"),false);
  assert.equal(s.acknowledgeCleanup("a",a.id,w.token),true);
  assert.ok(s.create({...req,requestId:"r2"}));
});
test("expired lease cannot be revived or finish; recovery fences interrupted work",t=>{
  const {s,advance}=fixture(t),a=s.create(req),w=s.claim("a",a.id,1000);
  advance(900);assert.equal(s.heartbeat("a",a.id,w.token,1000),true);
  advance(1000);assert.equal(s.heartbeat("a",a.id,w.token),false);
  assert.equal(s.finish("a",a.id,w.token,{status:"failed"}),false);
  assert.deepEqual(s.recoverExpired(),[a.id]);assert.deepEqual(s.recoverExpired(),[]);
  assert.equal(s.get("a",a.id).status,"interrupted");
  assert.throws(()=>s.create({...req,requestId:"r2"}),/project_busy/);
  assert.equal(s.acknowledgeCleanup("a",a.id,w.token),true);
  assert.ok(s.create({...req,requestId:"r2"}));
});
test("queued cancellation needs no cleanup and prevents claiming",t=>{
  const {s}=fixture(t),a=s.create(req);
  assert.equal(s.cancel("a",a.id).status,"cancelled");assert.equal(s.claim("a",a.id),null);
  assert.equal(s.get("a",a.id).cleanupRequired,false);assert.ok(s.create({...req,requestId:"r2"}));
});
test("sessions and ordered events survive a database reopen",t=>{
  const dir=mkdtempSync(join(tmpdir(),"gitmap-sessions-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,"db.sqlite");let db=new DatabaseSync(file);
  const s=createAgentSessions(db),a=s.create(req),w=s.claim("a",a.id);
  s.append("a",a.id,w.token,"tool_succeeded",{name:"read"});db.close();
  db=new DatabaseSync(file);try{const reopened=createAgentSessions(db);
    assert.equal(reopened.get("a",a.id).status,"running");
    assert.deepEqual(reopened.events("a",a.id).map(e=>e.type),["queued","running","tool_succeeded"]);
  }finally{db.close();}
});
