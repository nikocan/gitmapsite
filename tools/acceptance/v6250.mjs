// Stüdyo: onaylı adımlar, canlı ve sabit çıktı, proje yalıtımı, tasarım çekmecesi.
import { checkComposer } from "./v6265.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { once } from "node:events";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const layoutTest = process.argv.includes("--layout");
const vendor = process.env.GIT8_CDN_DIR;
const revisedPlan = "1. Güncel ana ekran: Yeni içerik, eklenen satır.\n2. Ürün listesi: Değişmeden kalacak\n3. Katalog: ";
const catalogDetail = "Katalog ayrıntısı".padEnd(6000 - revisedPlan.length, "a");
const plan = "1. Ana ekran: " + "Eski içerik. ".repeat(20) + "\n2. Silinecek modül: " + "örnek ".repeat(80) + "\n3. Ürün listesi: Değişmeden kalacak\n4. Katalog: " + catalogDetail;
const token = "local-browser-fixture";
const documentFor = title => '<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+title+'</title><style>body{font:16px system-ui;color:#1a1a1a;background:#fff;margin:0}main{max-width:48rem;margin:auto;padding:20px}article{border:1px solid #ccc;padding:12px;margin:4px}</style></head><body><main><h1>'+title+'</h1>'+Array.from({length:9},(_,i)=>'<article><h2>Örnek ürün '+i+'</h2><p>Ürün ayrıntısı ve fiyat</p></article>').join("")+'</main></body></html>';
let buildRequest, release, outcome, designRequest, addedSkill;
const agentRequests=[];
const designSkill={name:"Başlık biçimi",tags:["h1"],instruction:"Seçili başlığı düzenle."};
const testServer = http.createServer(async (req,res) => {
 const url = new URL(req.url, "http://127.0.0.1");
 const json = (body,status=200) => {res.writeHead(status,{"Content-Type":"application/json"});res.end(JSON.stringify(body));};
 if(url.pathname==="/config.js"){res.setHeader("Content-Type","application/javascript");return res.end("window.GMS_CONFIG={api:location.origin}")}
 if(url.pathname==="/sw.js"){res.writeHead(404);return res.end()}
 if(url.pathname==="/api/me/tasks"){
  const running=[{id:"test-task",type:"studio",kind:"Stüdyo",title:"Yerleşimi düzenle",state:"running",secs:1,open:{view:"studio"}}];
  return json({running,done:[],count:running.length,at:Date.now()});
 }
 if(url.pathname==="/api/design-skills"){
  if(req.method==="POST"){let raw="";for await(const c of req)raw+=c;addedSkill={...JSON.parse(raw),tags:["h1"],personal:true};return json({skill:addedSkill})}
  return json({skills:addedSkill?[designSkill,addedSkill]:[designSkill]});
 }
 if(url.pathname==="/api/ai/design"){
  let raw="";for await(const c of req)raw+=c;designRequest=JSON.parse(raw);
  if(designRequest.prompt.includes("hata denemesi"))return json({error:"Deneme sağlayıcı hatası"},503);
  return json({values:{text:"Tasarımda güncellendi",fontFamily:"Georgia"},model:"yerel test",skill:designSkill.name});
 }
 if(url.pathname==="/api/ai/copilot"){
  const reply="Sohbet sürerken tuval açık.";
  let raw="";for await(const chunk of req)raw+=chunk;
  if(!JSON.parse(raw).stream)return json({reply});
  res.writeHead(200,{"Content-Type":"text/event-stream"});
  return res.end("data: "+JSON.stringify({t:"done",reply})+"\n\n");
 }
 if(url.pathname==="/api/ai/plan")return json({ plan, model:"claude-sonnet-5-5" });
 if(url.pathname==="/api/ai/generate"){
  let raw="";for await(const c of req)raw+=c;buildRequest=JSON.parse(raw);
  if(buildRequest.prompt.includes("Ajan adımı")||buildRequest.prompt.includes("İkinci adım"))agentRequests.push(buildRequest.prompt);
  res.writeHead(200,{"Content-Type":"text/event-stream","Cache-Control":"no-cache"});
  const emit=ev=>res.write("data: "+JSON.stringify(ev)+"\n\n");
  emit({t:"phase",phase:"connected"});emit({t:"delta",d:documentFor("Taslak önizleme")});
  await new Promise(r=>{release=r});
  if(outcome==="error")emit({t:"error",error:"Sağlayıcı bu denemeyi tamamlayamadı",status:500});
  else emit({t:"done",html:documentFor("Başarılı çıktı"),title:"Deneme projesi",summary:"Yeni ekran hazır.",model:"claude-sonnet-5-5"});
  return res.end();
 }
 if(url.pathname==="/api/ai/todos")return json({ per:1, todos:[{title:"Ajan adımı",detail:"Ajan ayrıntısı"},{title:"İkinci adım",detail:"Saklanacak"}] });
 const model={id:"claude-sonnet-5-5",name:"Claude Sonnet",tier:"hizli",credits:1};
 if(url.pathname==="/api/health")return json({ ok:true, ai:true, engine:true, build:true });
 if(url.pathname==="/api/models"||url.pathname==="/api/ai/models")return json({ default:model.id,platform:[model],byok:[],tiers:{hizli:1} });
 if(url.pathname==="/api/me"||url.pathname==="/api/auth/me")return json({id:"qa-01",email:"qa@example.test",name:"Nahit",credits:100,user:{id:"qa-01",email:"qa@example.test",name:"Nahit",credits:100}});
 if(layoutTest && url.pathname==="/api/apps/demo/git/insights")return json({branches:[],pipeline:{}});
 if(layoutTest && ["/api/apps","/api/apps/demo"].includes(url.pathname)){
  const app={id:"demo", title:"Forma mağaza",status:"draft",updated:"2026-12-01 23:00:00",html:documentFor("Forma mağaza"),prompt_log:[{role:"user",content:"Koleksiyonu göster."}]};
  return json(url.pathname==="/api/apps"?{apps:[app]}:{app});
 }
 if(url.pathname.startsWith("/api/"))return json({});
 const file = path.join(root,url.pathname==="/"?"/index.html":url.pathname);
 if(!file.startsWith(root)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
 const type={".html":"text/html; charset=utf-8",".js":"application/javascript",".svg":"image/svg+xml",".css":"text/css",".json":"application/json"}[path.extname(file)];
 if(type)res.setHeader("Content-Type",type);fs.createReadStream(file).pipe(res);
});
testServer.listen(0,"127.0.0.1");await once(testServer,"listening");
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.GIT8_CHROMIUM});
 for(const [name,viewport,hasTouch] of [["masaüstü",{width:1440,height:900},false],["iPad",{width:layoutTest?1194:820,height:layoutTest?702:1000},true],["telefon",{width:390,height:844},true]]){
  addedSkill=null;
  const ctx=await browser.newContext({viewport,hasTouch});
  if(vendor)await ctx.route("https://**/*",route=>{
   const url=new URL(route.request().url()),file=path.join(vendor,path.basename(url.pathname));
   return url.hostname==="unpkg.com"&&fs.existsSync(file)?route.fulfill({path:file,contentType:"application/javascript"}):route.fulfill({status:200,body:"",contentType:"text/css"});
  });
  const page=await ctx.newPage(),errors=[];
  page.on("pageerror",e=>{errors.push(e.message);if(layoutTest)console.error(e.stack)});
  page.setDefaultTimeout(12000);
  const goto=()=>page.goto("http://127.0.0.1:"+testServer.address().port+"/#studio");
  const open=el=>hasTouch?el.tap():el.click();
  const fill=async text=>{const input=page.locator("textarea.gta");await input.fill(text);await input.press("Enter")};
  await page.addInitScript(token=>{if(window.top!==window.self)return;for(const [k,v] of Object.entries({tok:token,skills:["legacy-installed"],seenVer:"6.25.1",nrSeen:true,installSnooze:9e15,tourDone:true,studioPrefs:{mode:"planli",autoMode:false}}))if(!localStorage.getItem("gms_"+k))localStorage.setItem("gms_"+k,JSON.stringify(v));},token);
  await goto();
  await page.waitForURL("**/#ana");
  if(layoutTest){
   const {checkLayout}=await import("./v6284-layout.mjs");
   await checkLayout(page,open,viewport);
   assert.deepEqual(errors,[]);
   console.log("Sohbet, projeler ve çalışma alanı geçti:",name);
   await ctx.close();
   continue;
  }
  await page.getByRole("group",{name:"Çalışma modu",exact:true}).getByRole("button",{name:"Kodlama",exact:true}).click();
  await page.locator(".studio-start").waitFor();
  assert.equal(await page.locator(".studio-stage").count(),0,"İlk açılışta boş önizleme olmamalı");
  if(process.argv.includes("--composer")){
   await checkComposer(page,open,fill);
   assert.deepEqual(errors,[]);
   console.log("Stüdyo istem alanı geçti:",name);
   await ctx.close();
   continue;
  }
  await fill("Ürünleri listeleyen bir site için detaylı bir plan hazırla.");
  const analysis=page.getByRole("region",{name:"Becerilerim · Yapım planı"});
  const first=analysis.getByRole("button",{name:/Ana ekran/});
  const startBuild=analysis.getByRole("button",{name:"Geliştirmeyi başlat"});
  await first.waitFor();
  assert.ok(await startBuild.isDisabled(),"Uzun plan onaya açılmamalı");
  await open(first);
  const dialog=page.getByRole("dialog",{name:"İş adımını düzenle"});
  await dialog.getByRole("textbox",{name:"Başlık"}).fill("Güncel ana ekran");
  await dialog.getByRole("textbox",{name:"Ayrıntılar"}).fill("Yeni içerik, eklenen satır.");
  await open(dialog.getByRole("button",{name:"Tamam"}));
  await dialog.waitFor({state:"hidden"});
  await page.reload();
  await analysis.getByRole("button",{name:/Güncel ana ekran.*Yeni içerik/}).waitFor();
  assert.ok(await startBuild.isDisabled(),"Sınırı aşan düzenleme taslakta kalmalı");
  await open(analysis.getByRole("button",{name:/Silinecek modül/}));
  await open(dialog.getByRole("button",{name:"Analizden çıkar"}));
  assert.equal(await analysis.getByRole("button",{name:/Silinecek modül/}).count(),0);
  await page.reload();await analysis.getByRole("button",{name:/Güncel ana ekran.*Yeni içerik/}).waitFor();
  assert.equal(await analysis.getByRole("button",{name:/Silinecek modül/}).count(),0);
  outcome="ok";release=null;
  await open(analysis.getByRole("button",{name:"Geliştirmeyi başlat"}));
  const chat=page.getByRole("region",{name:"Stüdyo konuşması"});
  await chat.getByRole("region",{name:"Geliştirme önizlemesi"}).waitFor();
  await chat.locator('iframe[title="Canlı taslak"]').waitFor({state:"attached"});
  assert.equal(buildRequest.plan.length,6000,"Tam sınırdaki plan gönderilebilmeli");
  assert.match(buildRequest.plan,/Güncel ana ekran: Yeni içerik/);
  assert.match(buildRequest.plan,/Ürün listesi: Değişmeden kalacak/);
  assert.doesNotMatch(buildRequest.plan,/Silinecek modül/);
  release();
  const output=page.getByRole("navigation",{name:"Proje görünümü"});
  await output.waitFor();
  const result=page.frameLocator('#studio-output iframe[title="Önizleme"]').getByRole("heading",{name:"Başarılı çıktı"});
  await result.waitFor();
  if(process.env.GIT8_FOCUS_SCREEN_DIR)await page.screenshot({path:path.join(process.env.GIT8_FOCUS_SCREEN_DIR,"calisma-"+name+".png")});
  // The toolbar opens the designer without covering the interactive preview.
  const cover=output.getByRole("button",{name:"Tasarım",exact:true});
  await open(cover);
  await open(page.getByRole("region",{name:"Tasarım sahnesi"}).getByRole("button",{name:"Küçült"}));
  const before=await output.boundingBox();
  await page.locator(".ws-msgs").evaluate(el=>{el.scrollTop=0});
  const after=await output.boundingBox();
  assert.equal(before.y,after.y,"Son çıktı sohbet kaydırmasından etkilenmemeli");
  await open(output.getByRole("button",{name:"Konuşma",exact:true}));
  await page.locator("#studio-output").waitFor({state:"hidden"});
  await open(output.getByRole("button",{name:"Önizleme",exact:true}));
  await result.waitFor();
  const artifact=output.getByRole("button",{name:"Tasarım",exact:true});
  const design=page.getByRole("region",{name:"Tasarım sahnesi"});
  const canvas=design.frameLocator('iframe[title="Tasarım tuvali"]');
  const composer=page.locator("textarea.gta");
  const inViewport=async locator=>{
   const b=await locator.boundingBox();
   assert.ok(b&&b.width>0&&b.height>0&&b.x>=-1&&b.y>=-1&&b.x+b.width<=viewport.width+1&&b.y+b.height<=viewport.height+1,name+" görünür bileşen: "+locator.toString()+" "+JSON.stringify(b));
  };
  await open(artifact);await design.waitFor();
  assert.notEqual(await design.getAttribute("aria-modal"),"true");
  for(const l of [composer,chat]){await inViewport(l);assert.equal(await l.evaluate(el=>!!el.closest("[inert]")),false)}
  assert.ok(await chat.getByText("Ürünleri listeleyen bir site için detaylı bir plan hazırla.",{exact:true}).count()>0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Odakta yatay taşma: "+name);
  const mode=page.locator(".focus-dest select");
  await mode.selectOption("chat");
  await fill("Bu ekranda neler yapabilirim?");
  await chat.getByText("Sohbet sürerken tuval açık.",{exact:true}).waitFor();
  await mode.selectOption("design");
  const nav=page.getByRole("button",{name:"Çalışma alanı menüsü"});
  await open(nav);
  if(viewport.width>820){await page.locator("#workspace-navigation").waitFor();await open(nav)}
  else {const menu=page.getByRole("dialog",{name:"Mobil menü"});await menu.waitFor();await open(menu.getByRole("button",{name:"Menüyü kapat"}))}
  await open(design.getByRole("button",{name:"Küçült"}));
  await design.waitFor({state:"hidden"});await result.waitFor();
  await open(artifact);await design.waitFor();
  await fill("Bölüm ekle: Teslimat seçenekleri | Mağazadan teslim al.");
  const content=design.locator("details").filter({has:page.locator("summary",{hasText:"İçerik ekle"})});
  await content.getByLabel("Bölüm başlığı",{exact:true}).waitFor();
  assert.equal(await content.getByLabel("Bölüm başlığı",{exact:true}).inputValue(),"Teslimat seçenekleri");
  assert.equal(await content.getByLabel(/^Bölüm metni/).inputValue(),"Mağazadan teslim al.");
  await open(content.getByRole("button",{name:"Bölüm ekle",exact:true}));
  await canvas.getByRole("heading",{name:"Teslimat seçenekleri"}).waitFor();
  await content.getByLabel("Görsel açıklaması",{exact:true}).fill("Paket örneği");
  const pixel="iVBORw0KGgoAAAANSUhEUgAAAAwAAAAMCAIAAADZF8uwAAAAFUlEQVR4nGP8z0AYMBGhZlQR3RUBAM/gARe7TQcrAAAAAElFTkSuQmCC";
  await content.getByLabel("Görsel dosyası",{exact:true}).setInputFiles({name:"paket.png",mimeType:"image/png",buffer:Buffer.from(pixel,"base64")});
  await open(content.getByRole("button",{name:"Görsel ekle",exact:true}));
  await canvas.getByRole("img",{name:"Paket örneği"}).waitFor();
  await open(canvas.getByRole("heading",{name:"Başarılı çıktı"}));
  await design.getByLabel(/^Metin$/).waitFor();
  await open(design.getByText("Yeni beceri",{exact:true}));
  await design.getByLabel("Yeni beceri adı",{exact:true}).fill("Kısa başlık");
  await design.getByLabel("Beceri talimatı",{exact:true}).fill("Seçili başlığı kısa bir ifadeyle güncelle.");
  await open(design.getByRole("button",{name:"Beceriyi kaydet",exact:true}));
  await design.getByRole("combobox",{name:/^Beceri( |$)/}).locator("option",{hasText:"Kısa başlık"}).waitFor({state:"attached"});
  await design.getByRole("combobox",{name:/^Beceri( |$)/}).selectOption({label:designSkill.name});
  await composer.fill("Başlığı güncelle");
  await page.evaluate(()=>{window.SpeechRecognition=class{start(){queueMicrotask(()=>{this.onerror?.({error:"not-allowed"});this.onend?.()})}}});
  await open(page.getByRole("button",{name:"Sesle yaz",exact:true}));assert.equal(await composer.inputValue(),"Başlığı güncelle");
  await composer.press("Enter");
  await canvas.getByRole("heading",{name:"Tasarımda güncellendi"}).waitFor();
  if(process.env.GIT8_FOCUS_SCREEN_DIR)await page.screenshot({path:path.join(process.env.GIT8_FOCUS_SCREEN_DIR,"gm-focus-"+name+".png")});
  await open(design.getByRole("button",{name:"Küçült"}));await result.waitFor();await open(artifact);
  await canvas.getByRole("heading",{name:"Tasarımda güncellendi"}).waitFor();
  assert.equal(designRequest.tag,"h1");assert.match(designRequest.prompt,/Başlığı güncelle/);
  assert.equal(designRequest.skill,designSkill.name);
  await open(design.getByRole("button",{name:"Taslağa kaydet"}));
  const saved=page.frameLocator('#studio-output iframe[title="Önizleme"]').getByRole("heading",{name:"Tasarımda güncellendi"});
  await saved.waitFor();
  const committed=page.frameLocator('#studio-output iframe[title="Önizleme"]');
  await committed.getByRole("heading",{name:"Teslimat seçenekleri"}).waitFor();
  await committed.getByRole("img",{name:"Paket örneği"}).waitFor();
  await open(artifact);await open(canvas.getByRole("heading",{name:"Tasarımda güncellendi"}));
  await design.getByLabel(/^Metin$/).fill("Vazgeçilen başlık");
  await canvas.getByRole("heading",{name:"Vazgeçilen başlık"}).waitFor();
  page.once("dialog",d=>d.accept());await open(design.getByRole("button",{name:"Sahneyi kapat"}));
  await saved.waitFor();
  await open(artifact);await open(canvas.getByRole("heading",{name:"Tasarımda güncellendi"}));
  await design.getByLabel(/^Metin$/).waitFor();
  await composer.fill("hata denemesi");const failed=page.waitForResponse(r=>r.url().endsWith("/api/ai/design")&&r.status()===503);await composer.press("Enter");await failed;
  await canvas.getByRole("heading",{name:"Tasarımda güncellendi"}).waitFor();
  await open(design.getByRole("button",{name:"Sahneyi kapat"}));await saved.waitFor();
  outcome="error";release=null;
  await fill("Ürün listesindeki başlıkları ve ekran düzenini değiştir.");
  await chat.getByRole("region",{name:"Geliştirme önizlemesi"}).waitFor();
  await saved.waitFor();assert.ok(await output.isVisible(),"İş sürerken son başarılı çıktı korunur");
  release();await chat.getByRole("region",{name:"Geliştirme önizlemesi"}).waitFor({state:"hidden"});
  await saved.waitFor();assert.ok(await output.isVisible(),"Başarısız revizyon çıktıyı değiştirmez");
  await fill("/yeni");
  await page.locator(".studio-start").waitFor();
  assert.equal(await output.count(),0);
  assert.equal(await analysis.count(),0);
  agentRequests.length=0;outcome="ok";release=null;
  await fill("/ajan Katalog için iki adımlı bir uygulama yap.");
  const tasks=page.getByRole("region",{name:"Yapılacaklar"});
  await open(tasks.getByRole("button",{name:"Geliştirmeyi başlat"}));
  await chat.frameLocator('iframe[title="Canlı taslak"]').getByRole("heading",{name:"Taslak önizleme"}).waitFor();
  await open(tasks.getByRole("button",{name:"Bu adımdan sonra dur"}));
  release();
  await tasks.getByRole("button",{name:"Devam et",exact:true}).waitFor();
  await page.reload();
  await tasks.getByText("1/2",{exact:true}).waitFor();
  assert.equal(agentRequests.length,1);
  release=null;
  await open(tasks.getByRole("button",{name:"Devam et",exact:true}));
  await chat.frameLocator('iframe[title="Canlı taslak"]').getByRole("heading",{name:"Taslak önizleme"}).waitFor();
  assert.match(buildRequest.prompt,/2\. adımı uygula: İkinci adım/);
  // İkinci adım hem ilk çağrıda hem otomatik yeniden denemede başarısız olsun.
  outcome="error";release();release=null;
  await page.waitForRequest(req=>req.url().endsWith("/api/ai/generate"));
  await chat.frameLocator('iframe[title="Canlı taslak"]').getByRole("heading",{name:"Taslak önizleme"}).waitFor();
  assert.ok(release,"Otomatik yeniden deneme sunucuya ulaştı");release();
  await tasks.getByRole("button",{name:"Başarısız adımdan devam et"}).waitFor();
  await page.reload();
  await tasks.getByText("1/2",{exact:true}).waitFor();
  outcome="ok";
  await open(tasks.getByRole("button",{name:"Başarısız adımdan devam et"}));
  await chat.frameLocator('iframe[title="Canlı taslak"]').getByRole("heading",{name:"Taslak önizleme"}).waitFor();
  release();
  await tasks.getByText("2/2",{exact:true}).waitFor();
  assert.equal(agentRequests.length,4);
  assert.ok(agentRequests.slice(1).every(prompt=>prompt.includes("2. adımı uygula: İkinci adım")));
  await page.reload();
  assert.equal(await tasks.count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Yatay taşma olmamalı: "+name);
  assert.deepEqual(errors,[],name+" tarayıcı hataları");
  console.log("Geçti:",name);
  await ctx.close();
 }
}finally{if(release)release();await browser?.close();testServer.closeAllConnections();await new Promise(r=>testServer.close(r));}
