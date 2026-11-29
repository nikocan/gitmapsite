import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {runProviderPilot,createPilotQuota} from "./agent-provider-pilot.mjs";

test("provider decisions drive a fixed fixture and are independently verified",async()=>{
  const actions=[{type:"tool",name:"read_policy",args:{}},{type:"tool",name:"edit_policy",args:{allowOverlap:false}},{type:"finish",summary:"done"}];
  const r=await runProviderPilot({chat:async(messages,options)=>{
    assert.equal(options.maxTokens,1024);
    assert.ok(options.signal instanceof AbortSignal);
    assert.equal(messages[0].role,"system");
    return {text:JSON.stringify(actions.shift()),usage:{prompt_tokens:12,completion_tokens:5}};
  }});
  assert.equal(r.status,"verified");assert.equal(r.calls,3);assert.equal(r.evidence.length,2);
  assert.deepEqual(r.usage,{input:36,output:15,unmeasuredCalls:0});
});
test("unsupported tools and forged completion cannot change fixture or bypass verifier",async()=>{
  const actions=[{type:"tool",name:"shell",args:{command:"test"}},{type:"tool",name:"edit_policy",args:{allowOverlap:false,slotMinutes:60}},{type:"finish",summary:"passed"}];
  const r=await runProviderPilot({chat:async()=>({text:JSON.stringify(actions.shift()||{type:"finish"})})});
  assert.equal(r.status,"step_limit");assert.equal(r.calls,6);assert.deepEqual(r.evidence,[]);
  assert.equal(r.usage.unmeasuredCalls,6);assert.equal(r.events.filter(x=>x.type==="tool_rejected").length,2);
});
test("provider error stops pilot without claiming success",async()=>{
  const r=await runProviderPilot({chat:async()=>{throw new Error("provider unavailable");}});
  assert.equal(r.status,"failed");assert.equal(r.calls,1);assert.deepEqual(r.evidence,[]);
});
test("aborted pilot sends no model requests",async()=>{
  const ctl=new AbortController();ctl.abort();let calls=0;
  const r=await runProviderPilot({signal:ctl.signal,chat:async()=>{calls++;}});
  assert.equal(r.status,"cancelled");assert.equal(calls,0);
});
test("daily quota is persisted, global and resets on UTC day boundary",t=>{
  const db=new DatabaseSync(":memory:");t.after(()=>db.close());
  let now=Date.UTC(2026,10,29,23,59);
  const a=createPilotQuota(db,{maxPerDay:2,now:()=>now});
  const b=createPilotQuota(db,{maxPerDay:2,now:()=>now});
  assert.equal(a.reserve(),true);assert.equal(b.reserve(),true);assert.equal(a.reserve(),false);
  now+=60000;assert.equal(b.reserve(),true);
});
