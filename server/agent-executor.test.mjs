import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile,rm} from "node:fs/promises";
import {containerSpec,executeSnapshot} from "./agent-executor.mjs";
const image="sha256:"+"a".repeat(64),testPath="app.test.mjs";
const snapshot=[{path:testPath,content:"import {test} from 'node:test'; test('ok',()=>{});"}];
const input={image,testPath,snapshot};
test("fixed container policy drops privileges, network, writes and arbitrary commands",()=>{
  const a=containerSpec({name:"gitmap-agent-00000000-0000-0000-0000-000000000000",image,root:"/tmp/example",testPath});
  for(const flag of ["--pull=never","--network=none","--read-only","--cap-drop=ALL","--security-opt=no-new-privileges","--user=65534:65534","--pids-limit=64","--entrypoint=node"])assert.ok(a.includes(flag));
  assert.deepEqual(a.slice(-3),[image,"--test","/workspace/app.test.mjs"]);
  assert.throws(()=>containerSpec({name:"bad",image,root:"/tmp/example",testPath}));
});
test("snapshot materialization and successful test cleanup",async()=>{
  let root;const calls=[];
  const result=await executeSnapshot({...input,command:async a=>{calls.push(a[0]);if(a[0]==="create"){root=a[a.indexOf("--mount")+1].split(",")[1].slice(4);assert.equal(await readFile(root+"/"+testPath,"utf8"),snapshot[0].content);}return {code:0,output:"ok"};}});
  assert.equal(result.status,"passed");assert.deepEqual(calls,["create","start","rm"]);await assert.rejects(readFile(root+"/"+testPath));
});
test("failed tests and timeout are never reported as passed",async()=>{
  for(const r of [{code:1,output:"failed"},{code:null,timedOut:true}]){
    const result=await executeSnapshot({...input,command:async a=>a[0]==="start"?r:{code:0}});
    assert.equal(result.status,r.timedOut?"timed_out":"failed");assert.equal(result.cleanupRequired,false);
  }
});
test("failed cleanup blocks completion and retains reconciliation identity",async()=>{
  const result=await executeSnapshot({...input,command:async a=>({code:a[0]==="rm"?1:0})});
  try{assert.equal(result.status,"cleanup_required");assert.ok(result.recovery.name);assert.equal(result.cleanupRequired,true);}finally{await rm(result.recovery.root,{recursive:true,force:true});}
});
test("uncertain container creation requires reconciliation even if remove succeeds",async()=>{
  const calls=[];const result=await executeSnapshot({...input,command:async a=>{calls.push(a[0]);return {code:a[0]==="create"?null:0,timedOut:a[0]==="create"};}});
  try{assert.equal(result.status,"cleanup_required");assert.deepEqual(calls,["create","rm"]);}finally{await rm(result.recovery.root,{recursive:true,force:true});}
});
test("invalid snapshot, unpinned image, and missing test fail before daemon calls",async()=>{
  let calls=0;const command=()=>{calls++;};
  for(const patch of [{image:"node:22"},{testPath:"missing.test.mjs"},{snapshot:[{path:"../bad.test.mjs",content:"x"}]}])await assert.rejects(executeSnapshot({...input,...patch,command}));
  assert.equal(calls,0);
});
test("pre-aborted job does not create a container",async()=>{
  const c=new AbortController();c.abort();let calls=0;
  const r=await executeSnapshot({...input,signal:c.signal,command:()=>{calls++;}});assert.equal(r.status,"cancelled");assert.equal(calls,0);
});
