import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {runInNewContext} from "node:vm";
const window=new EventTarget();
let page="",blocked=false;
const area={getClientRects:()=>[1],closest:()=>null,querySelector:()=>null,hasAttribute:()=>true,focus(){}};
const document={querySelector:s=>s===".app[data-screen]"?{dataset:{screen:page},querySelector:()=>area}:blocked};
const context={window,document,performance,CustomEvent,setTimeout,requestAnimationFrame:fn=>setTimeout(fn,0)};
for(const name of ["night-stage","night-projects"])runInNewContext(await readFile(new URL("../spectrum/"+name+".js",import.meta.url),"utf8"),context);
const {command,navigate}=window.GitmappNight;
test("Turkish commands only intercept explicit navigation",()=>{
 for(const [s,target] of [["Dot, Keşfet’i aç","magaza"],["Stüdyo'ya geç","studio"],["Beceriler sayfasını aç","beceriler"],["Web arama ekranını aç","@web"],["tuvali kapat","@close"],["Tasarımı göster","@design"],["Sipariş oluştur",""],["Ayarlara geçme",""],["Web araması açmadan tasarımı anlat",""]])assert.equal(command(s),target,s);
});
test("Only a visible accepted destination can report success",async()=>{
 window.addEventListener("gm:show-page",({detail})=>{if(detail.view!=="restricted"){detail.accepted=true;page=detail.view}});
 assert.equal(await navigate("restricted"),false);
 blocked=true;
 const previous=navigate("studio");
 blocked=false;
 const next=navigate("magaza");
 assert.equal(await previous,false);
 assert.equal(await next,true);
 assert.equal(page,"magaza");
});
test("New templates are self-contained, editable and only use known IDs",()=>{
 const {projects,project}=window.GitmappProjects;
 assert.equal(new Set(projects.map(d=>d.id)).size,6);
 for(const p of projects){
  const doc=project(p.id);
  assert.ok(doc.includes(p.name)&&doc.includes(p.title)&&doc.includes(p.action));
  assert.match(doc,/name="viewport"/);
  assert.doesNotMatch(doc,/fetch\(|<iframe|<script src/);
  assert.match(p.cover,/^data:image\/svg\+xml/);
  new Function(doc.match(/<script>([\s\S]*?)<\/script>/)[1]);
 }
 assert.throws(()=>project("untrusted"));
});
test("Classic catalog refresh applies to all starter types once and preserves scripts",async()=>{
 const code=await readFile(new URL("../spectrum/seven-catalog.js",import.meta.url),"utf8");
 const source=code.split("const TEMPLATE_LIB=")[1].split("];")[0]+"]";
 const entries=runInNewContext(source,{});
 assert.ok(entries.length>=41);
 const {refresh}=window.GitmappProjects;
 const example='<!doctype html><html><head><!-- Gitmapp hazır şablonu --></head><body><script>window.demo=true</script></body></html>';
 for(const item of entries){
  const doc=refresh(example,item);
  assert.match(doc,/data-gm-refresh="8.1"/);
  assert.equal(refresh(doc,item),doc);
  assert.equal(doc.split("<body>")[1],example.split("<body>")[1]);
  assert.equal(refresh("<html><head></head></html>",item),"<html><head></head></html>");
 }
});
