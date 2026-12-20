import test from "node:test";
import assert from "node:assert/strict";
import {deliveryFiles,registerDelivery} from "./studio-delivery.mjs";
import {unpackZip} from "./mobile-packager.mjs";
import "../spectrum/studio-arcade.js";

const need=(ok,status,message)=>{if(!ok)throw Object.assign(Error(message),{status})};
const body={...globalThis.GMArcade.project(0),appId:"com.studio.ice",repo:"qa/ice",base:"main",confirm:"draft-pr"};
const user={id:"qa"},sha="a".repeat(40);
function register(runs=[],head=sha){
 const routes={},writes=[];
 registerDelivery({route:(method,path,fn)=>routes[path]=fn,need,root:"",remoteHead:async()=>head,
   project:ctx=>{need(ctx.user===user,403,"owner");return {owner_id:"qa"}},
   target:(_,ctx)=>{need(ctx.body.repo===body.repo,409,"repo");return "/repos/qa/ice"},
   confirmRemoteCommit:(_,html)=>need(html===body.html,428,"review"),
   github:async(_,method,path,params)=>{
    if(method==="POST")writes.push({path,params});
    if(path.includes("/git/trees/parent?recursive=1"))return {tree:[]};
    if(path.includes("actions/runs"))return {workflow_runs:runs};
    if(path.endsWith("/ice"))return {permissions:{push:true},default_branch:"main"};
    if(path.includes("/git/commits/"))return {tree:{sha:"parent"}};
    if(path.endsWith("/pulls"))return {number:42};
    return {sha};
   }});
 return {routes,writes};
}
test("Four original games export mobile projects with local content and opt-in publishing",()=>{
 const {routes}=register();
 for(let i=0;i<4;i++){
   const game=globalThis.GMArcade.project(i);
   const {zip}=routes["/api/studio/delivery"]({body:{...body,...game},user});
   const files=Object.fromEntries(unpackZip(Buffer.from(zip,"base64")).map(e=>[e.name,e.data.toString()]));
   assert.equal(files["www/index.html"],game.html);
   assert.doesNotThrow(()=>new Function(game.html.match(/<script>([\s\S]*?)<\/script>/)[1]));
   assert.deepEqual(JSON.parse(files["capacitor.config.json"]),{appId:body.appId,appName:game.title,webDir:"www"});
   assert.match(files["fastlane/Fastfile"],/GM_APPROVE/);
   assert.match(files["fastlane/Fastfile"],/automatic_release: false/);
   assert.doesNotMatch(files["studio-ci.yml"],/secrets|fastlane|pull_request_target/);
   assert.match(files["studio-ci.yml"],/persist-credentials: false/);
   assert.ok(files["DAGITIM.md"].includes("TestFlight"));
 }
});
test("No anonymous download, bad application IDs or unresolved image tokens",()=>{
 const {routes}=register();
 assert.throws(()=>routes["/api/studio/delivery"]({body}),{status:401});
 for(const appId of ["../a.b","com.a","com.app.9id","com.example.game;exit","com.x.oyun/","com..app"]){
   assert.throws(()=>deliveryFiles({...body,appId},need),{status:400});
 }
 assert.throws(()=>deliveryFiles({...body,html:"{{IMG_1}}"+body.html},need),{status:422});
});
test("Delivery requires owner, matching repo and base, radar and explicit PR confirmation",async()=>{
 const {routes,writes}=register();
 for(const ctx of [{body},{body:{...body,confirm:""},user},{body:{...body,base:"old"},user},
   {body:{...body,html:body.html+" "},user},{body:{...body,repo:"other/project"},user}]){
   await assert.rejects(routes["/delivery"](ctx));
 }
 assert.equal(writes.length,0);
 const pr=await routes["/delivery"]({user,body});
 assert.equal(pr.number,42);
 assert.match(pr.head,/^gitmapp\/delivery-/);
 assert.ok(writes[0].params.tree.every(x=>x.path.startsWith("gitmapp-studio/")));
 assert.equal(writes[3].params.draft,true);
 assert.equal(writes[3].params.head,pr.head);
 assert.equal(writes[3].params.base,"main");
});
test("CI is bound to the requested head and workflow; absent and stale evidence cannot pass",async()=>{
 const head="gitmapp/delivery-"+"d".repeat(36);
 const ctx={user,body:{...body,head,sha}};
 const run={head_sha:sha,head_branch:head,id:12,path:".github/workflows/gitmapp-studio.yml",status:"completed",conclusion:"success"};
 for(const [runs,expected] of [[[],"missing"],[[{...run,head_sha:"stale"}],"missing"],[[{...run,path:"other"}],"missing"],
  [[run,{...run,id:14,status:"queued"}],"pending"],[[{...run,conclusion:"cancelled"}],"failed"],[[run],"success"]]){
   assert.equal((await register(runs).routes["/delivery-checks"](ctx)).status,expected);
 }
 await assert.rejects(register([run],"b".repeat(40)).routes["/delivery-checks"](ctx),{status:409});
});
test("Installing the fixed CI requires an explicit opt-in distinct from opening a PR",async()=>{
 const {routes,writes}=register();
 await routes["/delivery"]({user,body:{...body,install:"approve-studio-ci"}});
 const files=writes[0].params.tree.filter(x=>x.path.startsWith(".github/"));
 assert.deepEqual(files.map(x=>x.path),[".github/workflows/gitmapp-studio.yml"]);
 assert.match(files[0].content,/npm test/);
});
test("Delivery packages include AGENTS.md, SPEC.md and secret/RLS smoke checks",()=>{
 const {routes}=register();
 const game=globalThis.GMArcade.project(0);
 const {zip}=routes["/api/studio/delivery"]({body:{...body,...game},user});
 const files=Object.fromEntries(unpackZip(Buffer.from(zip,"base64")).map(e=>[e.name,e.data.toString()]));
 assert.match(files["AGENTS.md"],/# AGENTS\.md/);
 assert.match(files["AGENTS.md"],/build_syntax/);
 assert.match(files["SPEC.md"],/GDD/);
 assert.match(files["PLAYTEST.md"],/PLAYTEST\.md/);
 assert.match(files["smoke.mjs"],/secretLeak/);
 assert.match(files["smoke.mjs"],/privateCollection/);
 assert.match(files["smoke.mjs"],/ownerOnly/);
 const appFiles=deliveryFiles({html:"<!doctype html><html><head><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Notlar</title></head><body><main><h1>Notlar Uygulaması</h1><p>Kalıcı görev listesi.</p></main></body></html>",appId:"com.studio.notes",title:"Notlar",kind:"app"},need);
 assert.match(appFiles["SPEC.md"],/PRD/);
 assert.equal(appFiles["PLAYTEST.md"],undefined);
});
