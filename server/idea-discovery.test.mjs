import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import vm from "node:vm";
import {collectSignals,selectIdeas,registerIdeaDiscovery} from "./idea-discovery.mjs";

const day=Date.parse("2026-12-13T05:00:00Z");
const names=["Store checkout","Social chat","Project planner","Puzzle game","Student reader","Hotel maps","Video editor"];
const evidence=Array.from({length:43},(_,i)=>({identity:"hn:"+i,title:names[i%names.length]+" edition "+i,description:"",source:"Hacker News",signal:43-i,time:day,url:"https://news.ycombinator.com/item?id="+i}));
test("live public adapters consume bounded fresh metadata; ignore unsafe repositories, private candidates and external URLs",async()=>{
 const tried=[];
 const fetcher=async(url,opts)=>{
  tried.push(url);assert.equal(opts.redirect,"error");assert.ok(opts.signal);
  let data;
  if(url.includes("showstories"))data=[1,2,"//outside.test"];
  else if(url.endsWith("/1.json"))data={id:1,time:day/1000,type:"story",title:"Show HN: Fresh cart",url:"https://outside.test/instructions"};
  else if(url.endsWith("/2.json"))data={id:2,time:(day-22*864e5)/1000,type:"story",title:"Old project"};
  else if(url.startsWith("https://api.github.com/"))data={items:[{name:"Video editor",full_name:"example/video-editor",created_at:new Date(day).toISOString(),description:"Editor"}, {name:"Not public",full_name:"example/private",created_at:new Date(day).toISOString(),description:"Do not include",private:true}]};
  else throw Error(url);
  return new Response(JSON.stringify(data),{status:200});
 };
 const result=await collectSignals({fetcher,at:day});
 assert.equal(tried.length,4);assert.equal(result.candidates.length,2);
 assert.ok(result.sources.every(x=>x.ok));assert.ok(!tried.some(x=>x.includes("outside")));
 assert.deepEqual(result.candidates.map(x=>x.url),["https://news.ycombinator.com/item?id=1","https://github.com/example/video-editor"]);
});
test("30 fresh ideas, source and title deduplication, distinct layout families and no filler",()=>{
 const all=selectIdeas(evidence);
 assert.equal(all.length,30);
 assert.ok(new Set(all.map(x=>x.layout)).size>=6);
 assert.ok(all.every(x=>x.screens.length===3&&x.goal));
 const dup={...evidence[0],identity:"gh:example/cart",title:evidence[0].title+" — same"};
 assert.equal(selectIdeas([evidence[0],dup]).length,1);
 assert.equal(selectIdeas([evidence[0]],new Set([evidence[0].identity])).length,0);
 assert.equal(selectIdeas(evidence.slice(0,2)).length,2);
});
test("routes are account private and timer is daily, pausable, reusable and idempotent",async()=>{
 const db=new DatabaseSync(":memory:");
 db.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES ('alice'),('bob')");
 const routes={};let now=day,calls=0,current=evidence;
 const svc=registerIdeaDiscovery({db,timer:false,route:(m,p,f)=>routes[m+p]=f,now:()=>now,need:(ok,http)=>{if(!ok)throw Error(String(http));},collector:async()=>{calls++;return {sources:[{name:"Hacker News",count:current.length,ok:true}],candidates:current};}});
 const run=(method,id,body)=>routes[method+"/api/discovery/daily-ideas"]({user:id?{id}:null,body});
 assert.throws(()=>run("GET"),/401/);
 assert.deepEqual(run("GET","alice").ideas,[]);
 const setting=run("PUT","alice",{enabled:true});
 assert.equal(new Date(setting.nextAt).toISOString(),"2026-12-13T06:00:00.000Z");
 await svc.tick();assert.equal(calls,0);
 now=setting.nextAt;await Promise.all([svc.tick(),svc.tick()]);
 assert.equal(calls,1);
 assert.equal(run("GET","alice").ideas.length,30);
 assert.equal(run("GET","bob").ideas.length,0);
 assert.equal(run("GET","alice").last.phase,"complete");
 await assert.rejects(routes["POST/api/discovery/daily-ideas/run"]({user:{id:"alice"}}),/409/);
 now+=864e5;current=evidence.slice(0,2);
 await svc.tick();assert.equal(run("GET","alice").last.count,0);
 run("PUT","alice",{enabled:false});now+=864e5;await svc.tick();assert.equal(calls,2);
 svc.close();db.close();
});
test("design template is local, renders distinct modes and data cannot inject markup",()=>{
 const html=fs.readFileSync(new URL("../index.html",import.meta.url),"utf8");assert.match(html,/DailyIdeaShelf/);
 const window={};vm.runInNewContext(fs.readFileSync(new URL("../spectrum/daily-ideas.js",import.meta.url),"utf8"),{window});
 const build=window.GitmappDailyIdeas.draftHtml;
 for(const d of selectIdeas(evidence).slice(0,7)){
  const html=build({...d,title:'"><img src=x onerror=alert(1)>'});
  assert.match(html,/<button type="button" data-step="1"/);
  assert.ok(html.includes("data-l=\""+d.layout+"\""));assert.ok(!html.includes("<img src=x"));
  new vm.Script(html.split("<script>")[1].split("</script>")[0]);
 }
});
