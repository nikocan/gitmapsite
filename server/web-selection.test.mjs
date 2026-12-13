import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";
import { registerDepo } from "./depo.mjs";
import { buildLiveProxyPage } from "./web-explorer.mjs";

test("Web seçimleri yalnızca izinli raster görselleri kaydeder, hesapları ayırır ve yinelenen kaydı önler", t => {
  const dir = mkdtempSync(join(tmpdir(), "web-image-"));
  const db = new DatabaseSync(":memory:");
  t.after(()=>{ db.close(); rmSync(dir,{recursive:true,force:true}); });
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES ('u1'),('u2')");
  const routes = new Map();
  registerDepo({db,dir,route:(method,path,fn)=>routes.set(method+path,fn),need:(ok,status)=>{
    if(!ok) throw new Error(String(status));
  }});
  const user={id:"u1"}, other={id:"u2"};
  const save = routes.get("POST/api/depo/web-image");
  const sites = routes.get("GET/api/depo/sites");
  const body = {consent:true,name:"örnek",data:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="};
  assert.throws(()=>save({body}), /401/);
  assert.throws(()=>save({user,body:{...body,consent:false}}), /400/);
  for (const data of ["data:image/svg+xml;base64,PHN2Zz4=", "data:image/png;base64,AQID",body.data.replace("png","jpeg")])
    assert.throws(()=>save({user,body:{...body,data}}),/415/);
  assert.equal(sites({user}).sites.length,0);
  const {asset}=save({user,body});
  assert.equal(asset.w,1);
  assert.equal(save({user,body}).asset.id,asset.id);
  assert.equal(sites({user}).sites[0].total,1);
  assert.equal(sites({user:other}).sites.length,0);
  assert.notEqual(save({user:other,body}).asset.id,asset.id);
  const sid=sites({user}).sites[0].id;
  assert.throws(()=>routes.get("GET/api/depo/sites/:id")({user:other,params:{id:sid}}),/404/);
});

test("Metin isteğinde yalnız üst pencereye, seçili metin varsa sadece seçime yanıt verilir",async()=>{
  const page=await buildLiveProxyPage("<html><body>Sayfa</body></html>","https://example.com/",{get:async()=>{}});
  const script=page.html.match(/<script data-gm-explorer-bridge="1">([\s\S]*?)<\/script>/)[1];
  const sent=[], hooks={},parent={postMessage:m=>sent.push(m)};
  let selected="Seçilen cümle";
  const window={addEventListener:(name,fn)=>hooks[name]=fn,getSelection:()=>selected};
  const body={innerText:"A".repeat(9000),querySelectorAll:()=>["javascript:alert(1)","https://example.com/next","https://a:b@example.com"].map(href=>({href,innerText:"Devam",getClientRects:()=>[1]}))};
  const document={readyState:"loading",documentElement:{style:{}},addEventListener(){},body};
  vm.runInNewContext(script,{window,document,parent,URL,setTimeout(){}});
  const data={gm:"explorer-cmd",cmd:"read-page",requestId:"a"};
  hooks.message({source:{},data});
  assert.equal(sent.length,0);
  hooks.message({source:parent,data});
  assert.equal(sent[0].excerpt,selected);
  assert.equal(sent[0].links.length,0);
  selected="";
  hooks.message({source:parent,data});
  assert.equal(sent[1].requestId,"a");
  assert.equal(sent[1].excerpt.length,8000);
  assert.equal(sent[1].links.length,1);
  assert.equal(sent[1].links[0].url,"https://example.com/next");
});

test("Sahneye aktarma mevcut projede yerleştirme başlatır, dolu tepsiyi değiştirmez",async()=>{
  const {readFileSync}=await import("node:fs");
  const studio=readFileSync(new URL("../spectrum/seven-studio.js",import.meta.url),"utf8");
  const fn=studio.slice(studio.indexOf(" function acceptWebMedia("),studio.indexOf(" function acceptWebReference("));
  const events=[], image={name:"Deneme",full:"data:image/jpeg;base64,AA=="};
  const st={html:"<main></main>",media:[]};
  const ctx={crypto,busy:false,sceneWorking:false,todo:null,detachRef:{current:false},renderEpoch:1,
    epoch:{current:1},account:"ok",sceneKey:"ok",studioSceneKey:()=>"ok",st,stRef:{current:st},
    previewImagesRef:{current:[]},appendMedia:items=>st.media=items,
    setSavedImage(){},setPlaceSel:v=>events.push(v),setPreviewSurface(){},revealOutput:v=>events.push(v),
    toast(){},track(){},setActivePreviewMedia:v=>events.push(v)};
  const accept=vm.runInNewContext(fn+"\nacceptWebMedia",ctx);
  assert.equal(accept(image),true);
  assert.deepEqual(events,["media:"+st.media[0].id,"preview"]);
  st.media=Array.from({length:8},(_,i)=>({url:String(i)}));
  assert.equal(accept(image),false);
  assert.equal(st.media.length,8);
  st.html="";st.media=[];ctx.previewImagesRef.current=[{url:"ilk"}];
  assert.equal(accept(image),true);
  assert.deepEqual(events.slice(-2),[1,"preview"]);
  ctx.epoch.current=2;
  assert.equal(accept(image),false);
});
