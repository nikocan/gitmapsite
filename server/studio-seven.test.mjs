// Gitmapp 7 acceptance. Static frontend, isolated test identity, no live API or billable generations.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { extname, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
const repo=fileURLToPath(new URL("../",import.meta.url));
const chrome=process.env.GIT8_CHROMIUM||["/usr/bin/google-chrome","/usr/bin/chromium"].find(existsSync);
const read=p=>readFile(resolve(repo,p),"utf8");
const page=await read("index.html");
const sources=[...page.matchAll(/<script src="(spectrum\/seven-[a-z]+\.js)\?/g)].map(m=>m[1]);
test("Studio 7 loads its complete shell in order",async()=>{
 assert.equal(sources.length,5);
 const inline=[...page.matchAll(/<script>\n([\s\S]*?)\n<\/script>/g)].map(m=>m[1]);
 const chunks=await Promise.all(sources.map(read));
 for(const chunk of [...inline,...chunks,await read("spectrum/studio-seven.js")])new Function(chunk);
 assert.match(chunks.join("\n"),/function Studio\(/);
 assert.match(page,/SevenTheme/);
});
test("Studio 7 responsive gallery and project handoff",{skip:!chrome&&!process.env.GITHUB_ACTIONS,timeout:260000},async t=>{
 assert.ok(chrome,"Set GIT8_CHROMIUM to a Chromium executable");
 const profile=await mkdtemp(resolve(tmpdir(),"studio-seven-"));
 const fixture=(await read("tools/acceptance/v6280-fixture.js")).replace("6.28.0",page.match(/const VERSION="([^"]+)"/)[1]);
 const gate=`
 (function(){
  const original=window.fetch;
  // Persisted server rows include channel=voice and omit the UI-only final marker.
  window.__qaDotHistory=[
   {id:"studio-history-user",role:"user",channel:"voice",text:"Kaydedilmiş sesli sorum.",at:1797076800000},
   {id:"studio-history-assistant",role:"assistant",channel:"voice",text:"Kaydedilmiş sesli asistan yanıtım.",at:1797076801000},
   {id:"studio-history-text",role:"assistant",channel:"text",text:"Kaydedilmiş yazılı notum.",at:1797076802000}
  ];
  window.__qaDotStateReads=0;
  window.__qaDotOpenEvents=0;
  addEventListener("gm:dot-open",()=>{window.__qaDotOpenEvents++});
  window.fetch=async(input,options)=>{
   const path=new URL(typeof input==="string"?input:input.url,location.href).pathname;
   if(["/api/dot/state","/api/admin/dot/state"].includes(path)){
    window.__qaDotStateReads++;
    return new Response(JSON.stringify({messages:window.__qaDotHistory,work:null,voice:false,tts:false,
     voiceProviders:{geminiLive:false,openaiRealtime:false},reminders:[],myApps:[],recommendedSkills:[]}),
     {status:200,headers:{"Content-Type":"application/json"}});
   }
   return original(input,options);
  };
 })();
 if(new URLSearchParams(location.search).has("showcase")||new URLSearchParams(location.search).has("dotBootstrap")){
  const fixtureFetch=window.fetch,waitForUser=new Promise(resolve=>{window.releaseGalleryUser=resolve});
  window.fetch=async(input,options)=>{
   if(new URL(typeof input==="string"?input:input.url,location.href).pathname==="/api/auth/me"){
    window.galleryUserRequested=true;await waitForUser;
   }
   return fixtureFetch(input,options);
  };
 }`;
 const rootHTML=(process.env.GIT8_CDN_DIR?page.replace(/https:\/\/unpkg.com\/[^"]+\//g,"/vendor/"):page).replace(/<link[^>]+fonts\.(googleapis|gstatic)[^>]+>/g,"").replace("</head>",'<style>#qa-controls{display:none!important}</style></head>');
 const mime={".jpg":"image/jpeg",".css":"text/css",".js":"application/javascript",".html":"text/html",".webp":"image/webp",".svg":"image/svg+xml",".json":"application/json",".png":"image/png"};
 const web=createServer(async(req,res)=>{
  try{
   const p=new URL(req.url,"http://localhost").pathname;
   const file=resolve(repo,"."+p);
   if(p!=="/"&&!file.startsWith(repo)||p==="/sw.js")throw Error();
   const body=p==="/"?rootHTML:p==="/config.js"?fixture+gate:p.startsWith("/vendor/")&&process.env.GIT8_CDN_DIR?await readFile(resolve(process.env.GIT8_CDN_DIR,basename(p))):await readFile(file);
   res.writeHead(200,{"Content-Type":p==="/"?"text/html; charset=utf-8":mime[extname(file)]||"application/octet-stream"});res.end(body);
  }catch{res.writeHead(404);res.end()}
 });
 web.listen(0,"127.0.0.1");await once(web,"listening");
 const proc=spawn(chrome,["--headless=new","--disable-dev-shm-usage","--disable-gpu","--no-first-run","--no-default-browser-check","--user-data-dir="+profile,"--remote-debugging-port=0","about:blank"],{stdio:["ignore","ignore","pipe"]});
 let startup="";
 proc.stderr.on("data",b=>{if(startup.length<1600)startup+=b.toString().slice(0,500)});
 t.after(async()=>{proc.kill();web.closeAllConnections();web.close();await Promise.race([once(proc,"exit"),wait(1000)]);await rm(profile,{recursive:true,force:true,maxRetries:4})});
 let port;
 for(let i=0;i<280&&!port&&proc.exitCode===null;i++){await wait(100);try{port=Number((await readFile(resolve(profile,"DevToolsActivePort"),"utf8")).split("\n")[0])}catch{}}
 assert.ok(port,"Chromium failed to start: "+startup);
 const tabs=await (await fetch("http://127.0.0.1:"+port+"/json/list")).json();
 const ws=new WebSocket(tabs.find(t=>t.type==="page").webSocketDebuggerUrl);
 await once(ws,"open");
 const pending=new Map(),errors=[];
 let id=0;
 ws.onmessage=e=>{
  const m=JSON.parse(e.data);
  if(m.method==="Runtime.exceptionThrown"){const d=m.params.exceptionDetails;errors.push((d.exception?.description||d.text).slice(0,500))}
  if(pending.has(m.id)){const cb=pending.get(m.id);pending.delete(m.id);cb(m)}
 };
 const call=(method,params={})=>new Promise((ok,bad)=>{pending.set(++id,m=>m.error?bad(Error(m.error.message)):ok(m.result));ws.send(JSON.stringify({method,params,id}))});
 async function js(expression){const r=await call("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value}
 async function until(expr){
  for(let i=0;i<140;i++){if(await js("Boolean("+expr+")"))return;await wait(120)}
  throw Error(expr+" missing. "+JSON.stringify(errors)+" "+await js("document.body?.innerText.slice(0,240)"));
 }
 await call("Runtime.enable");await call("Page.enable");
 await call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
 for(const [width,height,touch] of [[1440,900,false],[1366,1024,true],[834,1194,true],[390,844,true],[360,740,true]]){
  await call("Emulation.setDeviceMetricsOverride",{width,height,mobile:touch,deviceScaleFactor:1});
  await call("Emulation.setTouchEmulationEnabled",{enabled:touch,maxTouchPoints:touch?5:1});
  await call("Page.navigate",{url:"http://127.0.0.1:"+web.address().port+"/?device="+width+"#ana"});
  // The first 26 local cards already paginate. Wait for the ten catalog layouts too.
  await until("location.search==='?device="+width+"' && document.querySelector('.sv-next')?.innerText.endsWith('18 / 36')");
  const info=await js(`(()=>{
   const q=s=>document.querySelector(s),rect=s=>q(s).getBoundingClientRect();
   return {width:innerWidth,count:q(".sv-next").innerText,overflow:document.documentElement.scrollWidth-innerWidth,columns:getComputedStyle(q(".sv-grid")).gridTemplateColumns.split(" ").length,
    title:q("#home-reference-title").innerText,prompt:rect(".home-reference-composer").top,top:rect(".work-bar").bottom,
    first:rect(".sv-card").width,visible:rect(".sv-card").top<innerHeight,
    // v9.29.0: telefonda istem ekranın ortasında; ilk ekranda galeri yerine gerçek görselli tür kartları görünür.
    kindCard:!!q(".gm-kind-card")&&rect(".gm-kind-card").top<innerHeight};
  })()`);
  console.log("Studio 7",width,JSON.stringify(info));
  assert.equal(info.width,width);assert.match(info.count,/18 \/ 36$/);assert.equal(info.overflow,0);
  assert.ok((info.kindCard||info.visible)&&info.first>120&&info.prompt>=info.top-1,JSON.stringify(info));
  assert.ok(width>500?info.columns>=2:info.columns===1);
  assert.ok(await js("document.querySelector('.sv-filters>div').clientWidth>=120"),"visible category buttons at "+width);
  await until("document.querySelectorAll('.sv-featured img').length===6 && [...document.querySelectorAll('.sv-featured img')].every(i=>i.naturalWidth>300)");
  await until("document.querySelectorAll('.night-deck article').length===6");
  assert.equal(await js("new Set([...document.querySelectorAll('.night-deck img')].map(i=>i.src)).size"),6);
  await js("document.querySelector('.sv-next').click()");
  await until("document.querySelectorAll('.sv-grid article').length===36");
  assert.equal(await js("new Set([...document.querySelectorAll('.sv-grid .sv-caption strong')].map(e=>e.textContent)).size"),36);
  assert.equal(await js("document.querySelectorAll('.sv-grid [data-design=kare-studio]').length"),1);
  await js("[...document.querySelectorAll('.sv-packs .sv-pack-row [data-design^=pack-]')].forEach(el=>{el.scrollIntoView({behavior:'instant',block:'center',inline:'center'});const img=el.querySelector('img');if(img)img.loading='eager';})");
  await until("[...document.querySelectorAll('.sv-packs .sv-pack-row [data-design^=pack-]')].filter(a=>a.querySelector('img').naturalWidth>300).length===3");
  assert.equal(await js("[...document.querySelectorAll('.sv-packs .sv-pack-row [data-design^=pack-]')].filter(a=>a.querySelector('img').naturalWidth>300).length"),3);
  assert.equal(await js("document.querySelectorAll('.sv-grid [data-design^=commerce-]').length"),12);
  await js("[...document.querySelectorAll('.sv-filters button')].find(b=>b.textContent==='İş araçları').click()");
  await until("document.querySelectorAll('.sv-grid article').length===13");
  await js("document.querySelector('[data-design=commerce-ads] .sv-card').click()");
  await until("document.querySelector('.sv-detail[open] iframe')?.srcdoc.includes('Başabaş ROAS')");
  await js("document.querySelector('.sv-detail header button').click()");
  await until("!document.querySelector('.sv-detail')");
  if(width===1440||width===390){
   const ids=await js("[...document.querySelectorAll('.sv-grid article')].map(card=>card.dataset.design)");
   assert.equal(new Set(ids).size,13);
   for(const id of ids){
    if(id==="commerce-ads")continue;
    assert.match(id,/^(kare-studio|commerce-[a-z]+)$/);
    await js("document.querySelector('[data-design="+id+"] .sv-card').click()");
    await until("document.querySelector('.sv-detail[open] iframe')?.srcdoc.includes('gitmapp-demo') && document.querySelector('.sv-detail .sv-launch:enabled')");
    await js("document.querySelector('.sv-detail header button').click()");
    await until("!document.querySelector('.sv-detail')");
   }
  }
  await js("[...document.querySelectorAll('.sv-filters button')].find(b=>b.textContent==='Öne çıkanlar').click()");
  await until("document.querySelectorAll('.night-deck article').length===6");
  await js("document.querySelector('.night-deck .sv-card').click()");
  await until("document.querySelector('.sv-detail[open] iframe')?.srcdoc.includes('SPRINT')");
  await js("document.querySelector('.sv-detail header button').click()");
  await until("!document.querySelector('.sv-detail')");
  await js("document.querySelector('.sv-theme').click();document.querySelector('[data-choice=ocean]').click()");
  await until("document.documentElement.dataset.studioTheme==='ocean'");
  await js("document.querySelector('.sv-theme').click();document.querySelector('[data-choice=midnight]').click()");
  await js("[...document.querySelectorAll('.sv-filters button')].find(b=>b.textContent==='Web sitesi').click()");
  await until("[...document.querySelectorAll('.sv-filters button')].find(b=>b.textContent==='Web sitesi').getAttribute('aria-pressed')==='true'");
  await js("document.querySelector('.sv-grid .sv-save').click()");
  await js("document.querySelector('.sv-gallery [aria-label=\"Kaydedilenler\"]').click()");
  await until("document.querySelectorAll('.sv-grid article').length===1");
  await js("document.querySelector('.sv-grid .sv-save').click()");
  await js("document.querySelector('.sv-gallery [aria-label=\"Kaydedilenler\"]').click()");
  await until("document.querySelector('.sv-card[aria-label^=Lūmera]')");
  await js("document.querySelector('.sv-card[aria-label^=Lūmera]').click()");
  await until("document.querySelector('.sv-detail[open] .sv-launch:enabled')");
  assert.equal(await js("document.querySelector('.sv-detail').scrollWidth<=document.querySelector('.sv-detail').clientWidth+1"),true);
  await until("document.querySelector('.sv-show')?.naturalWidth>800");
  await js("document.querySelector('.sv-switch button:nth-child(2)').click()");
  await until("document.querySelector('.sv-stage iframe')?.srcdoc.includes('hero.webp')");
  await js("document.querySelector('.sv-launch').click()");
  await until("document.querySelector('.spectrum-studio.workspace-open') && document.querySelector('#studio-output iframe')");
  await wait(300);
  assert.equal(await js("document.documentElement.scrollWidth-innerWidth"),0);
  assert.ok(await js("document.querySelector('#studio-output').getBoundingClientRect().width>200"));
  assert.equal(await js("document.querySelectorAll('.work-bar .ag-right-trigger,.work-bar .tb-toggle').length"),1);
  assert.equal(await js("document.querySelectorAll('.studio-context-bar [aria-label=\"Metni düzenle\"] svg').length"),1);
  assert.equal(await js("document.querySelectorAll('.studio-context-bar [aria-label^=Yakınlaştırma]').length"),0);
  // Keep the real split-pane geometry under CI, including the sidebar and a selected body.
  assert.equal(await js("document.querySelectorAll('.stage-tools .stage-devices button').length"),4);
  assert.ok(await js("[...document.querySelectorAll('.studio-quick-actions button')].some(b=>b.textContent.includes('Tasarımı düzenle'))"));
  assert.ok(await js("[...document.querySelectorAll('.studio-quick-actions button')].some(b=>b.textContent.includes('Web sayfası aç'))"));
  assert.ok(await js("[...document.querySelectorAll('.studio-quick-actions button')].some(b=>b.textContent.includes('Plan ve dağıtım'))"));
  await js("[...document.querySelectorAll('.studio-quick-actions button')].find(b=>b.textContent.includes('Tasarımı düzenle')).click()");
  await until("document.querySelector('.ds-viewport iframe')?.contentWindow && document.querySelector('.ds-board')?.clientWidth>0");
  await js("document.querySelector('[aria-controls=scene-inspector]').click()");
  await until("document.querySelector('.ds-work.inspector-on')");
  await js("document.querySelector('.gm-atelier-tabs button:nth-child(2)').click()");
  await until("document.querySelector('.ds-empty-box button')");
  await js("document.querySelector('.ds-empty-box button').click()");
  await until("document.querySelector('#scene-inspector .ds-target code')?.textContent==='body'");
  assert.ok(await js(`(()=>{
    const rect=s=>document.querySelector(s).getBoundingClientRect();
    const work=rect('.ds-work'),board=rect('.ds-board'),panel=rect('#scene-inspector');
    const rail=document.querySelector('.studio-scene .stage-tools');
    if(rail.scrollWidth>rail.clientWidth+1||board.height<1||panel.height<1)return false;
    return work.width<768
      ? board.width>=work.width-1&&panel.width>=work.width-1&&board.bottom<=panel.top+1
      : board.width>=389&&panel.width>=287&&board.right<=panel.left+1;
  })()`),"design panel must leave the canvas usable at "+width);
  await js("document.querySelector('.stage-panel-head>button').click()");
  await until("document.querySelector('#scene-inspector')?.hidden");
  await js("document.querySelector('#studio-tab-code').click()");
  await until("document.querySelector('#studio-tab-code')?.getAttribute('aria-selected')==='true'");
  await js("document.querySelector('#studio-tab-preview').click()");
  await until("document.querySelector('#studio-tab-preview')?.getAttribute('aria-selected')==='true'");
  assert.deepEqual(errors,[]);
  if(width===390||width===834){
   // Exercise the actual Stüdyo → Oti bridge and prevent cross-project activity leaks.
   await js(`window.qaFlowProject={title:"Akış testi",draftId:"qa-flow",appId:"qa-flow",html:"<!doctype html><html><body>Test</body></html>",msgs:[
     {role:"assistant",content:"Hazır",log:{kind:"build",events:["preview"],running:false,activities:[
      {id:"test:check",runId:"qa",seq:1,kind:"tool",status:"completed",text:"Dosya kontrol edildi"},
      {id:"test:model-1",runId:"qa",seq:2,kind:"tool",status:"completed",text:"Gizli model ayrıntısı"}
     ]}}
   ]};dispatchEvent(new CustomEvent("gm:studio",{detail:qaFlowProject}))`);
   await until("window.__gmStudio?.baslik==='Akış testi' && window.__gmStudio.readStudioFlow()?.steps.length===1");
   await js("window.dispatchEvent(new CustomEvent('gm:dot-open',{detail:{panel:'chat',layout:'chat'}}))");
   await until("document.querySelector('.oti-flow-toggle')");
   await js("document.querySelector('.oti-flow-toggle').click()");
   await until("document.querySelector('.oti-flow')?.textContent.includes('Dosya kontrol edildi')");
   assert.equal(await js("document.querySelector('.oti-flow').textContent.includes('Gizli model')"),false);
   await js("dispatchEvent(new CustomEvent('gm:studio',{detail:{...qaFlowProject,appId:'qa-other',draftId:'qa-other',title:'Yeni proje',msgs:[]}}))");
   await until("window.__gmStudio?.baslik==='Yeni proje'");
   await js("window.dispatchEvent(new CustomEvent('gm:dot-open',{detail:{panel:'chat',layout:'chat'}}))");
   await until("document.querySelector('.oti-flow') || document.querySelector('.oti-flow-toggle')");
   await js("if(!document.querySelector('.oti-flow')) document.querySelector('.oti-flow-toggle')?.click()");
   await until("document.querySelector('.oti-flow')?.textContent.includes('Yeni proje')");
   assert.equal(await js("document.querySelector('.oti-flow').textContent.includes('Dosya kontrol edildi')"),false);
  }
  // The landing page can return before Studio initializes a project.
  await call("Page.navigate",{url:"http://127.0.0.1:"+web.address().port+"/?tabs="+width+"#ana"});
  await until("location.search==='?tabs="+width+"' && document.querySelector('.sv-next')");
  // v9.63: Sohbet ve Geliştir tek akış; üstte sekme yok. Tam ekran sohbet Oti'den (gm:show-page chat/full) açılır.
  for(const [view,screen] of [["chat","chat"],["studio","studio"],["chat","chat"],["studio","studio"]]){
   await js(`dispatchEvent(new CustomEvent('gm:show-page',{detail:{view:${JSON.stringify(view)},full:true}}))`);
   await until(`document.querySelector('.app')?.dataset.screen==='${screen}'`);
   assert.equal(await js("document.querySelectorAll('.gm-top-tab').length"),0);
   await wait(100);
   assert.deepEqual(errors,[]);
  }
  // Exercise both directions, with the docked and tabbed workspaces.
  // Restored voice history used to throw during messages.map and blank the entire React root.
  await js("window.dispatchEvent(new CustomEvent('gm:dot-open',{detail:{panel:'chat',layout:'chat'}}))");
  const voiceHistory="document.querySelector('.gm-dot-msg.assistant[data-channel=voice]')?.textContent.includes('Kaydedilmiş sesli asistan yanıtım.')";
  await until(voiceHistory);
  assert.equal(await js("document.querySelector('.gm-dot-title-row h2').textContent"), "Oti");
  assert.equal(await js("document.querySelectorAll('.gm-dot-voice-options,.gm-dot-composer-orb').length"),0);
  assert.equal(await js("document.querySelector('.gm-dot-msg.assistant[data-channel=voice]').dataset.live"),"false");
  assert.equal(await js("document.querySelectorAll('.gm-dot-msg.assistant[data-channel=voice] .night-voice').length"),1);
  assert.equal(await js("document.querySelectorAll('.gm-dot-msg.user[data-channel=voice]').length"),1);
  assert.equal(await js("document.querySelectorAll('.gm-dot-msg.assistant[data-channel=text]').length"),1);
  await js("document.querySelector('.oti-flow-toggle').click()");
  await until("document.querySelector('.oti-flow') && document.querySelector('.gm-dot-chat-col').clientWidth>200");
  assert.ok(await js("document.querySelector('.gm-dot-log').clientHeight>75 && document.querySelector('.oti-flow').getBoundingClientRect().right<=innerWidth+1"));
  assert.ok(await js(voiceHistory));
  await js("document.querySelector('.oti-flow-toggle').click()");
  await until("!document.querySelector('.oti-flow')");
  if(width===390){
   await js("document.querySelector('.gm-dot-head [aria-label=\"Diğer seçenekler\"]').click()");
   await js("[...document.querySelectorAll('.gm-dot-head [role=menuitem]')].find(x=>x.textContent.includes('Sohbet rengi')).click()");
   await js("[...document.querySelectorAll('.gm-dot-head [role=menuitem]')].find(x=>x.textContent.includes('Mercan')).click()");
   await until("document.querySelector('[data-oti-chat=oti]')?.dataset.look==='Mercan'");
  }
  await js("window.qaOtiAudio = document.querySelector('audio[data-oti-output]');true");
  assert.equal(await js("!!window.qaOtiAudio && !document.querySelector('.gm-dot-head [aria-label=\"Asistanı kapat\"]')"),true);
  await js("document.querySelector('.gm-dot-head [aria-label$=\"panelini simgeye küçült\"]').click()");
  await until("!document.querySelector('.gm-dot')");
  assert.equal(await js("window.qaOtiAudio.isConnected"),true);
  await js("window.dispatchEvent(new CustomEvent('gm:dot-open',{detail:{panel:'chat',layout:'chat'}}))");
  await until(voiceHistory);
  await js("document.querySelector('.gm-dot-head [aria-label=\"Diğer seçenekler\"]').click()");
  await until("document.querySelector('.gm-dot-head [role=menuitem]')");
  await js("[...document.querySelectorAll('.gm-dot-head [role=menuitem]')].find(x=>x.textContent.includes('Oti’yi kapat')).click()");
  await until("!document.querySelector('.gm-dot') && document.querySelector('.app.work-shell')");
  const historyReads=await js("window.__qaDotStateReads");
  await js("window.dispatchEvent(new CustomEvent('gm:dot-open',{detail:{panel:'chat',layout:'chat'}}))");
  await until(voiceHistory);
  assert.ok(await js("window.__qaDotStateReads")>historyReads,"fresh panel mount restores saved history at "+width);
  assert.equal(await js("document.querySelectorAll('.gm-dot-msg').length"),3);
  assert.deepEqual(errors,[],"restored voice history must not crash the shell at "+width);
  await js("document.querySelector('.gm-dot-head [aria-label=\"Diğer seçenekler\"]').click()");
  await until("document.querySelector('.gm-dot-head [role=menuitem]')");
  await js("[...document.querySelectorAll('.gm-dot-head [role=menuitem]')].find(x=>x.textContent.includes('Oti’yi kapat')).click()");
  await until("!document.querySelector('.gm-dot') && !document.querySelector('main').inert");
  await js("dispatchEvent(new CustomEvent('gm:magic-panel',{detail:{tab:'work'}}))");
  await until("document.querySelector('.ag-right-panel.open')");
  await js("dispatchEvent(new CustomEvent('gm:dot-open',{detail:{tab:'design',canvas:true}}))");
  await until("document.querySelector('.gm-dot.is-canvas') && !document.querySelector('.ag-right-panel.open')");
  await wait(300);
  assert.ok(await js(`(()=>{
    const panel=document.querySelector('.gm-dot'),canvas=panel.querySelector('.gm-dot-canvas-pane');
    const a=canvas.getBoundingClientRect(),b=panel.querySelector('.gm-dot-chat-col').getBoundingClientRect();
    return a.width>Math.min(innerWidth*.8,720) && a.right<=innerWidth+1 && b.width===0 && panel.scrollWidth<=panel.clientWidth+1;
  })()`),"canvas and chat at "+width);
  assert.equal(await js("document.querySelector('main').inert && document.querySelector('.gm-dot').ariaModal==='true'"),true);
  assert.equal(await js("document.querySelectorAll('.gm-dot-preview-frame,.gm-dot-variant-card,.gm-dot-canvas-tab').length"),0);
  await js("var picker=document.querySelector('.gm-dot-canvas-nav select');picker.value='web';picker.dispatchEvent(new Event('change',{bubbles:true}))");
  await until("document.querySelector('.gm-dot-canvas-scroll input[type=search],.gm-dot-canvas-scroll input[aria-label*=canlı]')");
  await js("document.querySelector('.oti-back').click()");
  await until("!document.querySelector('.gm-dot-canvas-pane') && document.querySelector('.gm-dot-chat-col')?.clientWidth>200");
  await until(voiceHistory);
  assert.equal(await js("window.GitmappNight.navigate('magaza')"),true);
  await until("document.querySelector('.app[data-screen=magaza] .night-deck') && !document.querySelector('.gm-dot')");
  assert.deepEqual(errors,[]);
  if(width===1440||width===390){
   await call("Page.navigate",{url:"http://127.0.0.1:"+web.address().port+"/?showcase="+width+"#magaza"});
   await until("location.search==='?showcase="+width+"' && window.galleryUserRequested");
   assert.ok(await js("!!document.querySelector('[data-catalog-pending]') && !document.querySelector('.sv-gallery')"),"never open a temporary guest gallery during account recovery");
   // The header is already interactive while auth is held. Its first click must reach the final
   // account host, not disappear when the temporary guest host is replaced.
   await js("document.querySelector('.gm-live-trigger').click()");
   assert.equal(await js("window.__qaDotOpenEvents"),0,"early launch waits for session restoration at "+width);
   assert.equal(await js("!!document.querySelector('.gm-dot')"),false,"early launch must not mount a temporary guest panel");
   await js("window.releaseGalleryUser();true");
   // v9.63: üst küre Oti yan penceresini açar; erken tıklama oturum gelince pencereyi bir kez açar (sesli arama başlatmaz)
   await until("!!document.querySelector('.od-panel')");
   assert.equal(await js("!!document.querySelector('.gm-dot')"),false,"restored .gm-live-trigger click stays inline without opening a separate page at "+width);
   assert.equal(await js("window.__qaDotOpenEvents"),0,"early click opens Oti side window, not a voice call, at "+width);
   await js("dispatchEvent(new CustomEvent('gm:oti-dock',{detail:{open:false}}));true");
   await until("!document.querySelector('.od-panel')");
   await until("location.search==='?showcase="+width+"' && document.querySelector('[data-design=demo-kivilcim] .sv-card')");
   await js("document.querySelector('[data-design=demo-kivilcim] .sv-card').click()");
   await until("document.querySelector('.sv-detail[open] .sv-launch:enabled')");
   assert.equal(await js("document.querySelector('.sv-detail').scrollWidth<=document.querySelector('.sv-detail').clientWidth+1"),true);
   await until("document.querySelector('.sv-detail[open] .sv-stage[data-device=show] .sv-play:enabled')");
   await js("document.querySelector('.sv-detail[open] .sv-play').click()");
   await until("document.querySelector('.sv-detail[open] .sv-stage[data-device=desktop] iframe')");
   await until("document.querySelector('.sv-detail .sv-stage iframe')?.srcdoc.includes('<button')");
   await js("document.querySelector('.sv-detail .sv-back').click()");
   await until("!document.querySelector('.sv-detail[open]') && document.querySelector('[data-design=demo-kivilcim] .sv-card')");
   await js("document.querySelector('[data-design=demo-kivilcim] .sv-card').click()");
   await until("document.querySelector('.sv-detail[open] .sv-launch:enabled')");
   await js("document.querySelector('.sv-detail .sv-launch').click()");
   await until("document.querySelector('.spectrum-studio.workspace-open') && document.querySelector('#studio-output iframe')");
   await call("Page.navigate",{url:"http://127.0.0.1:"+web.address().port+"/?templates="+width+"#sablonlar"});
   await until("location.search==='?templates="+width+"' && document.querySelector('[data-design=demo-kivilcim] .sv-card') && document.querySelector('.tpl-catalog .tp-grid')");
   assert.equal(await js("document.querySelectorAll('.sv-gallery [data-design]').length"),7);
   assert.equal(await js("document.documentElement.scrollWidth-innerWidth"),0);
   assert.deepEqual(errors,[]);
  }
  if(width===390){
   await call("Page.navigate",{url:"http://127.0.0.1:"+web.address().port+"/?dotBootstrap=cancel#ana"});
   await until("location.search==='?dotBootstrap=cancel' && window.galleryUserRequested && document.querySelector('.gm-live-trigger')");
   await js("document.querySelector('.gm-live-trigger').click();document.querySelector('.gm-live-trigger').click()");
   assert.equal(await js("window.__qaDotOpenEvents"),0,"a second early toggle cancels before auth completes");
   await js("window.releaseGalleryUser();true");
   await until("document.querySelector('.home-reference-composer') && document.querySelector('.sv-next')");
   assert.equal(await js("!!document.querySelector('.gm-dot')"),false,"canceled bootstrap intent must stay closed");
   assert.equal(await js("window.__qaDotOpenEvents"),0,"session restoration must not dispatch the canceled launch");
   assert.equal(await js("window.__qaDotStateReads"),0,"canceled launch must not load conversation history");
   assert.equal(await js("!!document.querySelector('.od-panel')"),false,"canceled early toggle keeps Oti closed");
   await js("document.querySelector('.gm-live-trigger').click()");
   await until("!!document.querySelector('.od-panel')");
   assert.equal(await js("!!document.querySelector('.gm-dot')"),false,"a new click stays inline after bootstrap cancellation");
   assert.equal(await js("window.__qaDotOpenEvents"),0,"a new click opens the Oti side window, not a voice call");
   assert.deepEqual(errors,[]);
  }
  if([1440,834,390].includes(width)){
   await call("Page.navigate",{url:"http://127.0.0.1:"+web.address().port+"/?routes="+width+"#ana"});
   await until("location.search==='?routes="+width+"'&& document.querySelector('.sv-next')");
   const routes=[...JSON.parse(page.match(/const CUST=(\[[^\]]+\])/)[1]),...JSON.parse(page.match(/ADMIN=(\[[^\]]+\])/)[1]),"guncel"];
   const issues=await js(`(async()=>{
    const issues=[],sleep=ms=>new Promise(ok=>setTimeout(ok,ms));
    for(const key of ${JSON.stringify(routes)}){
     location.hash=key;
     for(let i=0;i<12&&document.querySelector(".app")?.dataset.screen!==key;i++)await sleep(30);
     await sleep(145);
     const actual=document.querySelector(".app")?.dataset.screen;
     const extra=document.documentElement.scrollWidth-innerWidth;
     if(actual!==key||extra>0||!document.querySelector(".view-in"))issues.push([key,actual,extra]);
     if(!actual)break;
    }
    return issues;
   })()`);
   console.log("Studio 7 routes",width,routes.length,JSON.stringify(issues));
   assert.deepEqual(errors,[]);
   assert.deepEqual(issues,[]);
  }
 }
 ws.close();
});
