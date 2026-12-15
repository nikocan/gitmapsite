// Run from repo root with Playwright available. Optional GIT8_CHROMIUM and GIT8_CDN_DIR.
import { createRequire } from "node:module";
import { access } from "node:fs/promises";
import { basename, resolve, sep } from "node:path";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)("playwright");
const browser=await chromium.launch({executablePath:process.env.GIT8_CHROMIUM||undefined,args:["--disable-gpu"]});
const root=process.cwd(),origin="http://127.0.0.1:8787";
const errors=[];
async function check(width,height,theme,reduce=false){
 const mobile=width<=820;
 const page=await browser.newPage({viewport:{width,height},hasTouch:width<=1024,serviceWorkers:"block",reducedMotion:reduce?"reduce":"no-preference"});
 page.on("pageerror",e=>errors.push(e.message));
 page.setDefaultTimeout(6000);
 await page.route("**/*",async route=>{
  const url=new URL(route.request().url());
  if(url.hostname==="unpkg.com"){
   if(!process.env.GIT8_CDN_DIR)return route.continue();
   return route.fulfill({path:resolve(process.env.GIT8_CDN_DIR,basename(url.pathname))});
  }
  if(url.pathname.startsWith("/api/"))return route.fulfill({json:{}});
  if(url.origin!==origin)return route.abort();
  const file=resolve(root,"."+ (url.pathname==="/"?"/index.html":url.pathname));
  if(!file.startsWith(root+sep))return route.abort();
  try{await access(file);await route.fulfill({path:file})}catch{await route.fulfill({status:404,body:""})}
 });
 await page.addInitScript(theme=>{
  localStorage.setItem("gms_workspaceAppearanceVersion","3");
  localStorage.setItem("gms_workspaceAppearance",JSON.stringify(theme));
  localStorage.setItem("gms_sidebarClosed","false");
  const sessions=Array.from({length:22},(_,i)=>({
   key:"chat:"+JSON.stringify(["guest",null,null,null,null,"qa"+i]),kind:"chat",
   name:i===0?"İlk çalışma":i===1?"Çok uzun bir başlık ".repeat(6):"Sohbet "+i,
   status:i===4?"error":"done",unread:i===0,at:Date.now()-60000*(i+1)
  }));
  localStorage.setItem("gms_sessions:guest",JSON.stringify(sessions));
 },theme);
 const q=s=>page.locator(s);
 const click=s=>q(s).click();
 const nav=mobile?"#mobile-navigation ":"#workspace-navigation ";
 const open=async()=>{
  if(mobile)await click(".gm-wb-left .work-mobile");
  else if(await q(".desktop-nav-rail .sidebar-toggle").isVisible())await click(".desktop-nav-rail .sidebar-toggle");
  if(await q(nav+".thread-tools[aria-pressed=true]").isVisible())await click(nav+".thread-tools");
  await q(nav+".thread-link").first().waitFor({state:"visible"});
 };
 await page.goto(origin+"/",{waitUntil:"domcontentloaded"});
 await q(".gm-top-tab[data-mode=sohbet]").waitFor();
 if(await q(".gm8-entry[open]").count())await page.getByText("Misafir olarak başla",{exact:true}).first().click();
 await click(".gm-top-tab[data-mode=sohbet]");
 await q(".cp-box textarea").first().fill("Taslağım");
 const box=await q(".cp-box").boundingBox(),cp=await q(".cp").boundingBox();
 assert.ok(Math.abs(box.x+box.width/2-cp.x-cp.width/2)<2,"composer center "+width);
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.spectrum),theme);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.ok(await q(".ag-right-trigger").evaluate(el=>el.getBoundingClientRect().right<=innerWidth));
 await open();
 assert.equal(await q(nav+".thread-link").count(),22);
 assert.equal(await q(nav+".thread-unread").count(),1);
 assert.equal(await q(nav+".thread-alert").count(),1);
 assert.equal(await q(nav+".thread-link small").count(),0);
 assert.ok(await q(nav+".thread-scroll").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 if(reduce)assert.equal(await q(nav+".thread-scroll").evaluate(el=>getComputedStyle(el).animationName),"none");
 if(mobile&&!reduce){
  const motion=await q(".sheet-bg").evaluate(el=>new Promise(resolve=>{
   const watch=new MutationObserver(()=>{
    watch.disconnect();
    resolve(getComputedStyle(el.querySelector("#mobile-navigation")).animationName);
   });
   watch.observe(el,{attributes:true,attributeFilter:["data-leaving"]});
   el.querySelector(".thread-close").click();
  }));
  assert.equal(motion,"thread-exit");
  await q("#mobile-navigation").waitFor({state:"detached"});
  await open();
 }
 await click(nav+".thread-search");
 await q(nav+"input[type=search]").fill("ilk calisma");
 await q(nav+".spectrum-side-results li").first().waitFor();
 assert.equal(await q(nav+".spectrum-side-results li").count(),1);
 await page.keyboard.press("Escape");
 await click(nav+".thread-tools");
 await q(nav+".nav-section-toggle[aria-label='Teknik durum']").waitFor({state:"visible"});
 await page.getByRole("button",{name:"İşlem adımları",exact:true}).first().click();
 await q(".ag-right-panel.open .gm-wp").waitFor();
 await click(".ag-right-panel.open .ag-rp-ib[aria-label='Önizleme panelini kapat']");
 if(mobile)await q("#mobile-navigation").waitFor({state:"detached"});
 else if(await q(nav+".thread-tools[aria-pressed=true]").isVisible())await click(nav+".thread-tools");
 assert.equal(await q(".cp-box textarea").first().inputValue(),"Taslağım");
 await click(".gm-top-tab[data-mode=studio]");
 await q(".studio-room-start .model-choice-button strong").waitFor({state:"visible"});
 assert.ok(await q(".studio-room-start .gm-start-mode-pills").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 assert.ok(await q(".studio-room-start .gin").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await open();
 await click(nav+".thread-create");
 await q(".cp:visible textarea").first().waitFor();
 assert.equal(await page.evaluate(()=>window.GitmappWorkPanel.store.snapshot().auto),false);
 assert.deepEqual(errors,[]);
 console.log("PASS",width,height,theme,reduce?"reduced":"motion");
 await page.close();
}
try{
 for(const [w,h,t,r] of [[390,844,"dark"],[768,1024,"light"],[834,1194,"dark"],[1194,834,"light"],[1440,900,"dark"],[320,640,"light",true]])await check(w,h,t,r);
}finally{await browser.close()}
