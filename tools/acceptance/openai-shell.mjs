// Local 9.0 acceptance: real UI/Chromium, deterministic API fixtures, no live API key or charge.
// GIT8_CDN_DIR=/tmp/gitmapp-cdn GIT8_CHROMIUM=/tmp/chromium node tools/acceptance/openai-shell.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
const require=createRequire(import.meta.url);
const {chromium,devices}=require("playwright");
const root=path.resolve(fileURLToPath(new URL("../../",import.meta.url)));
const origin="http://127.0.0.1:8791";
const vendor=process.env.GIT8_CDN_DIR;
const output=path.resolve(process.env.GIT8_OPENAI_SCREEN_DIR||path.join(root,"validation/screens/openai-shell"));
assert.ok(vendor,"GIT8_CDN_DIR must contain the pinned React, ReactDOM and htm assets");
fs.mkdirSync(output,{recursive:true});
const index=fs.readFileSync(path.join(root,"index.html"),"utf8");
const version=index.match(/const VERSION="([^"]+)"/)[1];
const fixture=fs.readFileSync(path.join(root,"tools/acceptance/v6280-fixture.js"),"utf8").replace('const version="6.28.0"',`const version="${version}"`);
const retained=new Set(["chat-390.png","conversation-1440.png","models-1440.png","light-390.png","creator-390.png","project-834.png"]);
const report=[];
const browser=await chromium.launch({executablePath:process.env.GIT8_CHROMIUM,args:["--no-sandbox"]});
async function capture(page,name,width,errors){
 const state=await page.evaluate(()=>{
  const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return !!r.width&&!!r.height&&s.display!=="none"&&s.visibility!=="hidden"&&!el.closest("[hidden],[inert]");};
  const box=el=>{if(!el||!visible(el))return null;const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom};};
  const composer=[...document.querySelectorAll(".cp textarea,textarea.gta,.creator textarea")].find(visible);
  const controls=[...document.querySelectorAll("button,a[href],select,textarea")].filter(visible);
  const small=controls.filter(el=>{const r=el.getBoundingClientRect();return (r.width<35.5||r.height<35.5)&&r.bottom>0&&r.top<innerHeight&&!el.closest("details:not([open])");}).map(el=>({label:(el.getAttribute("aria-label")||el.textContent||el.title).trim().slice(0,70),...box(el)}));
  return {width:innerWidth,height:innerHeight,touch:matchMedia("(any-pointer:coarse)").matches,horizontalOverflow:document.documentElement.scrollWidth-innerWidth,
   outerScroll:document.scrollingElement.scrollHeight-document.scrollingElement.clientHeight,
   heading:[...document.querySelectorAll("h1")].filter(visible).map(el=>el.textContent.trim()),
   header:box(document.querySelector("main>.work-bar")),composer:box(composer),smallTargets:small,
   microphoneRequests:window.__qaMicRequests||0,conversationScope:window.__gmConversation?.scope||null};
 });
 assert.equal(state.horizontalOverflow,0,`${name}/${width}: horizontal overflow`);
 assert.equal(state.outerScroll,0,`${name}/${width}: the shell must not create a second page scrollbar`);
 if(state.touch)assert.deepEqual(state.smallTargets,[],`${name}/${width}: visible touch targets must measure at least 36px`);
 assert.deepEqual(errors,[],`${name}/${width}: JavaScript errors`);
 const file=`${name}-${width}.png`, screenshotSaved=retained.has(file);
 if(screenshotSaved)await page.screenshot({path:path.join(output,file)});
 report.push({name,...state,errors:[...errors],file,screenshotSaved});
 console.log(`${name} ${width}: overflow=0, pageScroll=0, JS errors=0`);
}
async function routeTo(page,hash){await page.evaluate(hash=>{location.hash="#"+hash},hash);await page.waitForTimeout(180);}
try{
 for(const [width,height] of [[1440,1000],[834,1194],[390,844],[360,800]]){
  const context=await browser.newContext({...(width===834?devices["iPad Pro 11"]:{hasTouch:width<800}),viewport:{width,height},screen:{width,height},reducedMotion:"reduce",timezoneId:"Europe/Istanbul"});
  await context.addInitScript(()=>{
   window.__qaMicRequests=0;
   if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=async()=>{window.__qaMicRequests++;throw new DOMException("Local acceptance does not record audio","NotAllowedError");};
  });
  await context.route("**/*",async route=>{
   const url=new URL(route.request().url());
   if(url.hostname==="unpkg.com")return route.fulfill({path:path.join(vendor,path.basename(url.pathname))});
   if(url.origin!==origin)return route.abort();
   if(url.pathname==="/config.js")return route.fulfill({contentType:"application/javascript",body:fixture});
   if(url.pathname==="/sw.js")return route.fulfill({status:404,body:""});
   if(url.pathname.startsWith("/api/"))return route.fulfill({status:503,json:{error:"Unexpected request outside the local fixture"}});
   const file=path.resolve(root,"."+(url.pathname==="/"?"/index.html":url.pathname));
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:""});
   return route.fulfill({path:file});
  });
  const page=await context.newPage(),errors=[];
  page.setDefaultTimeout(15000);page.setDefaultNavigationTimeout(20000);
  page.on("pageerror",error=>{errors.push(error.message);console.error("Page error",error.message)});
  try{
   await page.goto(origin+"/#ana");
   console.log("Loaded",width);
   await page.waitForFunction(()=>window.__gmConversation?.scope&&window.__gmHealth?.ok);
   await page.evaluate(()=>dispatchEvent(new Event("gm:cp-open")));
   const chat=page.locator(".cp:visible"),composer=chat.locator("textarea").first();
   await composer.waitFor();
   assert.equal(await page.evaluate(()=>window.__qaMicRequests),0,"no microphone starts on page load");
   await capture(page,"chat",width,errors);
   const single=await composer.boundingBox();
   const draft="Birinci satır\nİkinci satır\nÜçüncü satır\nDördüncü satır\nBeşinci satır";
   await composer.fill(draft);
   await page.waitForFunction(height=>document.querySelector(".cp textarea")?.getBoundingClientRect().height>height,single.height);
   assert.ok((await composer.boundingBox()).height>single.height,"composer grows for multiline input");
   await chat.locator(".model-choice-button").click();
   const picker=page.getByRole("dialog",{name:"Gopilot",exact:true});
   await picker.getByText(/Web 2 kredi/).waitFor();
   await picker.getByRole("button",{name:/100 kredi/}).waitFor();
   await picker.getByRole("button",{name:"Kişisel API hesabımı kullan"}).click();
   await chat.locator(".model-choice-button").click();
   await picker.getByText(/Kullanım kendi API hesabına yazılır/).waitFor();
   await picker.getByRole("button",{name:"Gitmapp kredisi kullan"}).click();
   assert.equal(await composer.inputValue(),draft,"account changes preserve the composer draft");
   await composer.fill("Deneme mesajım");
   await chat.locator(".cp-send").click();
   await page.waitForFunction(()=>window.__gmConversation?.getMessages().some(message=>message.role==="assistant"&&message.content.includes("etkileşimli önizlemesi")));
   await page.evaluate(()=>{
    const bridge=window.__gmConversation;window.__qaOldBridge=bridge;
    bridge.appendVoiceTurn({id:"qa-voice-user",role:"user",content:"Aynı konuşmada sesli sorum."});
    bridge.appendVoiceTurn({id:"qa-voice-answer",role:"assistant",content:"Sesli yanıtım aynı geçmişte.",model:"gpt-realtime"});
    bridge.appendVoiceTurn({id:"qa-voice-answer",role:"assistant",content:"Sesli yanıtım aynı geçmişte."});
   });
   await chat.locator(".cp-msgs .cp-t").getByText("Sesli yanıtım aynı geçmişte.",{exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>window.__gmConversation.getMessages().filter(message=>message.content==="Sesli yanıtım aynı geçmişte.").length),1,"final voice events are idempotent in the canonical history");
   assert.equal(await page.locator(".ag-right-trigger").getAttribute("aria-expanded"),"false","ordinary text and voice turns do not open a work panel");
   await capture(page,"conversation",width,errors);
   if(width===1440){
    await page.evaluate(()=>dispatchEvent(new CustomEvent("gm:dot-open",{detail:{autoVoice:false}})));
    const oti=page.locator(".gm-dot.oti-conversation:visible");await oti.waitFor();
    if(await oti.locator(".gm-aurora-mode:visible").count())await oti.locator(".gm-aurora-mode").click();
    await oti.locator(".gm-dot-msg.assistant").filter({hasText:"Sesli yanıtım aynı geçmişte."}).waitFor();
    await oti.getByRole("textbox",{name:"Oti’ye mesaj",exact:true}).fill("Oti panelinden aynı sohbete devam ediyorum.");
    await oti.getByRole("button",{name:"Gönder",exact:true}).click();
    await page.waitForFunction(()=>window.__gmConversation.getMessages().some(message=>message.role==="user"&&message.content==="Oti panelinden aynı sohbete devam ediyorum.")&&!window.__gmConversation.busy);
    assert.equal(await page.evaluate(()=>GM_WORKSPACE_QA.requests.some(request=>request.method==="POST"&&/\/dot\/chat$/.test(request.path))),false,"Oti text uses the canonical chat request, not a second assistant request");
    await oti.getByRole("button",{name:"Diğer seçenekler",exact:true}).click();
    await oti.getByRole("menuitem",{name:"Oti’yi kapat",exact:true}).click();
    await oti.waitFor({state:"hidden"});
   }
   await page.keyboard.press("Control+Shift+O");
   await page.waitForFunction(()=>window.__gmConversation&&window.__qaOldBridge.scope!==window.__gmConversation.scope);
   assert.equal(await page.evaluate(()=>window.__qaOldBridge.appendVoiceTurn({role:"assistant",content:"Eski konuşmadan geç gelen yanıt"})),false);
   await routeTo(page,"modeller");
   await page.getByRole("heading",{name:"Gopilot",exact:true}).waitFor();
   await page.locator(".model-catalog").getByText(/Tek üretim için tahmini tutar/).waitFor();
   assert.equal(await page.locator(".model-catalog").getByText(/Gemini|Claude|ChatGPT planım/).count(),0);
   assert.equal(await page.locator(".model-catalog").getByText(/GPT-5|Gemini|Claude/).count(),0);
   await capture(page,"models",width,errors);
   await routeTo(page,"hesabim");
   await page.getByRole("heading",{name:"Hesabım",exact:true}).waitFor();
   assert.equal(await page.getByRole("button",{name:/ChatGPT planımı bağla|ChatGPT ile bağlan/}).count(),0);
   await page.getByText(/ChatGPT aboneliğin API ücretlerini kapsamaz/).first().waitFor();
   await capture(page,"account",width,errors);
   await routeTo(page,"yapay-zeka");
   await page.getByRole("heading",{name:"OpenAI bağlantısı",exact:true}).waitFor();
   await capture(page,"admin",width,errors);
   await routeTo(page,"kreator");
   await page.locator(".creator").waitFor();
   const creator=page.locator(".creator");
   await creator.locator("textarea").first().fill("Yeni koleksiyon için sade bir ürün tanıtımı hazırla.");
   await creator.locator("textarea").first().press("Control+Enter");
   await creator.getByRole("heading",{name:"Birlikte hazırladığımız içerik"}).waitFor();
   if(width<981)await creator.getByRole("tab",{name:/^Sahne/}).click();
   await creator.getByRole("button",{name:"Görsel",exact:true}).click();
   await creator.locator('.cr-monitor img[alt="Üretilen görsel"]').waitFor();
   const imageRequest=await page.evaluate(()=>GM_WORKSPACE_QA.requests.findLast(request=>request.path==="/api/media/openai-image"));
   assert.equal(imageRequest.provider,"gitmapp");
   assert.match(await creator.locator(".creator-tools").textContent(),/97 kredi/,"image cost must not replace the remaining account balance");
   await creator.getByRole("button",{name:"Taslak",exact:true}).click();
   await page.waitForFunction(()=>!!GM_WORKSPACE_QA.creatorSaved);
   const saved=await page.evaluate(()=>GM_WORKSPACE_QA.creatorSaved);
   assert.equal(saved.media[0].assetId,"qa-image-one");
   assert.equal(saved.media[0].url,undefined,"a draft stores the asset ID, not a data URL or signed URL");
   await creator.getByRole("button",{name:"Takvim",exact:true}).click();
   await creator.getByRole("button",{name:"Düzenle",exact:true}).click();
   await page.waitForFunction(()=>GM_WORKSPACE_QA.assetReads===1);
   if(width<981)await creator.getByRole("tab",{name:/^Sahne/}).click();
   await creator.locator('.cr-monitor img[alt="Üretilen görsel"]').waitFor();
   await capture(page,"creator",width,errors);
   await creator.getByRole("button",{name:"Video yükle ve düzenle",exact:true}).click();
   await creator.getByText(/Bu sürümde video üretimi kullanılamıyor/).waitFor();
   assert.equal(await creator.locator('input[type="file"]').count()>0,true,"existing media upload remains available");
   await creator.getByRole("button",{name:"Otomasyon",exact:true}).click();
   await creator.getByText(/Üretilen görsel bağlantısı bir saat geçerlidir/).waitFor();
   assert.equal(await page.evaluate(()=>GM_WORKSPACE_QA.requests.some(request=>request.method==="POST"&&request.path==="/api/media/higgsfield")),false);
   await page.evaluate(()=>GM_WORKSPACE_QA.open());
   await page.locator(".spectrum-studio").waitFor();
   await page.waitForFunction(()=>window.__gmConversation?.getContext()?.screen==="studio");
   await page.evaluate(()=>window.__gmStudio.openView("preview"));
   const frame=page.frameLocator('#studio-output iframe[title="Önizleme"]').first();
   await frame.getByRole("button",{name:"Sepete ekle: 0"}).click();
   // Seed runtime-only form state inside the sandbox; this check concerns iframe persistence,
   // not the host Chromium build's cross-origin keyboard injection.
   await frame.getByRole("textbox",{name:"Adın"}).evaluate(el=>{el.value="Önizleme durumum korunuyor";el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));});
   assert.equal(await frame.getByRole("textbox",{name:"Adın"}).inputValue(),"Önizleme durumum korunuyor","the runtime form state exists before closing");
   await frame.getByRole("textbox",{name:"Adın"}).evaluate(el=>{window.__qaPreviewIdentity="preview-"+Math.random();window.__qaPreviewInput=el;});
   await page.evaluate(()=>window.__gmStudio.closePane());
   await page.evaluate(()=>window.__gmStudio.openView("preview"));
   assert.equal(await frame.getByRole("button",{name:"Sepete ekle: 1"}).count(),1);
   assert.equal(await frame.getByRole("textbox",{name:"Adın"}).evaluate(el=>!!window.__qaPreviewIdentity&&el===window.__qaPreviewInput),true,"closing and reopening preserves the iframe document and form element");
   assert.equal(await frame.getByRole("textbox",{name:"Adın"}).inputValue(),"Önizleme durumum korunuyor");
   await capture(page,"project",width,errors);
   await routeTo(page,"ana");
   await page.evaluate(()=>{GitmappAppearance.setPreference("light");dispatchEvent(new Event("gm:cp-open"))});
   await page.waitForFunction(()=>document.documentElement.dataset.spectrum==="light");
   await page.locator(".cp:visible textarea").waitFor();
   await capture(page,"light",width,errors);
   assert.equal(await page.evaluate(()=>window.__qaMicRequests),0,"all actions preserve explicit microphone activation");
  }catch(error){
   console.error("Failure",width,errors);
   console.error("Page state",await page.evaluate(()=>({url:location.href,title:document.title,health:window.__gmHealth,bridge:window.__gmConversation?.scope,html:document.documentElement.outerHTML.slice(0,800),body:document.body?.innerText.slice(0,1200)})));
   await page.screenshot({path:path.join("/tmp",`gitmapp-openai-failure-${width}.png`)});
   throw error;
  }finally{await context.close();}
 }
 fs.writeFileSync(path.join(output,"report.json"),JSON.stringify({version,mode:"local deterministic API fixtures; real Chromium UI",renderedScreenCount:report.length,retainedScreenshots:[...retained],screens:report},null,2));
 console.log(`PASS ${report.length} viewport/state checks; six representative screenshots retained.`);
}finally{await browser.close();}
