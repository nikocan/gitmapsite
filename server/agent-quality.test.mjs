import {test} from "node:test";
import assert from "node:assert/strict";
import {createQualityGate,runQualityAgent,snapshotDigest} from "./agent-quality.mjs";
import {createAgentWorkspace} from "./agent-workspace.mjs";
const baseline=[{path:"app.js",content:"const count = 1;"},{path:"README.md",content:"Original"}];
const candidate=[{...baseline[0],content:"const count = 2;"},baseline[1]];
const version="sha256:"+"a".repeat(64);
const check=(run,id="functional")=>({id,version,run});
const passed=({revision})=>({status:"passed",cleanupRequired:false,revision,evidence:"Independent check passed"});
const gate=(checks=[check(passed)])=>createQualityGate({baseline,allowedPaths:["app.js"],checks});
test("snapshot digest is stable across order and changes with content",()=>{
  assert.equal(snapshotDigest(baseline),snapshotDigest([...baseline].reverse()));assert.notEqual(snapshotDigest(baseline),snapshotDigest(candidate));
});
test("scope and no-op rejection do not call check adapters",async()=>{
  let calls=0;const g=gate([check(()=>{calls++;})]);
  assert.equal((await g.evaluate(baseline)).status,"no_change");
  assert.equal((await g.evaluate([candidate[0],{...baseline[1],content:"changed"}])).status,"out_of_scope");assert.equal(calls,0);
});
test("all independently configured checks must pass for the same revision",async()=>{
  const g=gate([check(passed),check(({revision})=>({...passed({revision}),revision:"stale"}),"security")]);
  assert.equal((await g.evaluate(candidate)).status,"checks_failed");
  const good=await gate().evaluate(candidate);assert.equal(good.ok,true);assert.equal(good.revision,snapshotDigest(candidate));assert.equal(good.evidence.length,1);
});
test("missing evidence or cleanup and thrown check errors fail closed",async()=>{
  for(const fn of [x=>({...passed(x),evidence:""}),x=>({...passed(x),cleanupRequired:undefined}),()=>{throw Error("failed");}])assert.equal((await gate([check(fn)]).evaluate(candidate)).ok,false);
});
test("cleanup failure stops remaining checks",async()=>{
  let calls=0;const g=gate([check(()=>({status:"failed",cleanupRequired:true})),check(()=>{calls++;},"second")]);const r=await g.evaluate(candidate);assert.equal(r.status,"cleanup_required");assert.equal(r.requiresWorkerCleanup,true);assert.equal(calls,0);
});
test("check suite cannot be empty or use duplicate IDs",()=>{
  assert.throws(()=>gate([]));assert.throws(()=>gate([check(passed),check(passed)]));
});
test("agent repairs a failed functional check and exports verified revision only",async()=>{
  const w=createAgentWorkspace(baseline,{writable:true});let step=0;
  const g=gate([check(({snapshot,revision})=>snapshot.find(f=>f.path==="app.js").content===candidate[0].content?passed({revision}):{status:"failed",cleanupRequired:false,revision,evidence:"count must be 2"})]);
  const result=await runQualityAgent({workspace:w,gate:g,config:{goal:"Change count to 2",authorize:()=>true,decide:()=>{
    if(++step===1||step===3)return {type:"tool",name:"replace_text",args:{path:"app.js",expectedSha:w.tools.read_file.run({path:"app.js",offset:0}).sha256,before:step===1?"1":"3",after:step===1?"3":"2"}};
    return {type:"finish"};
  }}});
  assert.equal(result.status,"verified");assert.deepEqual(result.snapshot,candidate);assert.ok(result.events.some(e=>e.type==="verification_failed"));
});
test("unverified changes are rolled back and never exported",async()=>{
  const w=createAgentWorkspace(baseline,{writable:true});let step=0;
  const result=await runQualityAgent({workspace:w,gate:gate([check(()=>({status:"failed",cleanupRequired:false}))]),config:{goal:"Change count to 2",maxSteps:2,authorize:()=>true,decide:()=>++step===1?{type:"tool",name:"replace_text",args:{path:"app.js",expectedSha:w.tools.read_file.run({path:"app.js",offset:0}).sha256,before:"1",after:"2"}}:{type:"finish"}}});
  assert.equal(result.status,"step_limit");assert.equal(result.snapshot,undefined);assert.deepEqual(w.exportSnapshot(),baseline);
});
