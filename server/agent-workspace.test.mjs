import {test} from "node:test";
import assert from "node:assert/strict";
import {createAgentWorkspace} from "./agent-workspace.mjs";
import {runAgent} from "./agent-core.mjs";
const initial=[{path:"src/app.js",content:"const count = 1;"},{path:"README.md",content:"Demo"}];
const make=()=>createAgentWorkspace(initial,{writable:true});
const run=(w,n,a={})=>{const t=w.tools[n];return t.validate(a)?t.run(a):{ok:false,error:"invalid_arguments"};};
const read=w=>run(w,"read_file",{path:"src/app.js",offset:0});
test("workspace rejects traversal, hidden files, secrets, binaries and duplicate paths",()=>{
  for(const path of ["../app.js","/app.js","src/../../app.js","src\\app.js",".env.json","src/credentials.json","node_modules/a.js",".git/config.json","x.png"])assert.throws(()=>createAgentWorkspace([{path,content:"x"}]),/invalid_snapshot/);
  assert.throws(()=>createAgentWorkspace([initial[0],initial[0]]),/invalid_snapshot/);
  assert.throws(()=>createAgentWorkspace([{path:"a.js",content:"\0"}]),/invalid_snapshot/);
});
test("read and search are scoped and bounded",()=>{
  const w=createAgentWorkspace([{path:"a.js",content:"x".repeat(5000)+"target"}]);
  const r=run(w,"read_file",{path:"a.js",offset:0});assert.equal(r.content.length,4000);assert.equal(r.next,4000);
  assert.equal(run(w,"read_file",{path:"a.js",offset:r.next}).next,null);
  assert.equal(run(w,"read_file",{path:"b.js",offset:0}).error,"not_found");
  assert.equal(run(w,"search_files",{query:"target"}).matches[0].offset,5000);
});
test("stale revision and ambiguous replacement fail without changing files",()=>{
  const w=make(),r=read(w),a={path:r.path,expectedSha:r.sha256,before:"1",after:"2"};
  assert.equal(run(w,"replace_text",a).ok,true);assert.equal(run(w,"replace_text",a).error,"stale_revision");
  const b=createAgentWorkspace([{path:"a.js",content:"aaaa"}],{writable:true});const old=run(b,"read_file",{path:"a.js",offset:0});
  assert.equal(run(b,"replace_text",{path:"a.js",expectedSha:old.sha256,before:"aa",after:"b"}).error,"non_unique_match");assert.deepEqual(b.changes(),[]);
});
test("create cannot overwrite, edit respects read-only mode and size limit",()=>{
  const w=make();assert.equal(run(w,"create_file",{path:"README.md",content:"x"}).error,"already_exists");
  assert.equal(run(w,"create_file",{path:"src/new.js",content:"x".repeat(256001)}).ok,false);
  const ro=createAgentWorkspace(initial);assert.equal(run(ro,"create_file",{path:"new.js",content:"x"}).error,"read_only");
  assert.equal(run(ro,"replace_text",{path:"src/app.js",expectedSha:read(ro).sha256,before:"1",after:"2"}).error,"read_only");
});
test("rollback restores original snapshot, and separate workspaces stay isolated",()=>{
  const a=make(),b=make(),r=read(a);run(a,"replace_text",{path:r.path,expectedSha:r.sha256,before:"1",after:"2"});run(a,"create_file",{path:"src/new.js",content:"export {};"});
  assert.equal(a.changes().length,2);assert.deepEqual(b.exportSnapshot(),initial);a.rollback();assert.deepEqual(a.exportSnapshot(),initial);assert.deepEqual(a.changes(),[]);
});
test("agent reads, patches and verifies the actual workspace snapshot",async()=>{
  const w=make();let step=0;const result=await runAgent({goal:"Change count to 2",tools:w.tools,authorize:()=>true,decide:({history})=>{
    if(++step===1)return {type:"tool",name:"read_file",args:{path:"src/app.js",offset:0}};
    if(step===2){const r=JSON.parse(history.at(-1).output);return {type:"tool",name:"replace_text",args:{path:r.path,expectedSha:r.sha256,before:"1",after:"2"}};}return {type:"finish"};
  },verify:()=>read(w).content==="const count = 2;"?{ok:true,evidence:["Target change verified"]}:{ok:false}});
  assert.equal(result.status,"verified");assert.equal(w.changes().length,1);assert.equal(w.exportSnapshot()[1].content,"Demo");
});
test("case and file-directory conflicts are rejected, as are malformed Unicode strings",()=>{
  assert.throws(()=>createAgentWorkspace([{path:"A.js",content:"x"},{path:"a.js",content:"y"}]),/invalid_snapshot/);
  assert.throws(()=>createAgentWorkspace([{path:"a.js",content:"x"},{path:"a.js/b.js",content:"y"}]),/invalid_snapshot/);
  const w=make();assert.equal(run(w,"create_file",{path:"SRC/APP.js",content:"x"}).ok,false);
  assert.equal(run(w,"create_file",{path:"new.js",content:String.fromCharCode(0xD800)}).ok,false);
});
test("file inventory is paginated within model context limits",()=>{
  const w=createAgentWorkspace(Array.from({length:25},(_,i)=>({path:"src/a"+i+".js",content:"x"})));
  const first=run(w,"list_files",{offset:0});assert.equal(first.files.length,20);assert.equal(first.next,20);
  const second=run(w,"list_files",{offset:first.next});assert.equal(second.files.length,5);assert.equal(second.next,null);
});
