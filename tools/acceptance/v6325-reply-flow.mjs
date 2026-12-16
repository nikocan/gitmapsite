// Actual application in Chromium with local fixture accounts and no provider calls.
// GIT8_CHROMIUM=/path/to/chromium GIT8_CDN_DIR=/absolute/pinned-vendor node tools/acceptance/v6325-reply-flow.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8791";
const vendor = process.env.GIT8_CDN_DIR;
if (!vendor) throw new Error("Pinned local React 18.3.1, ReactDOM 18.3.1 and htm 3.1.1 assets are required.");
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', 'const version="6.33.6"');
const output = process.env.GIT8_FOCUS_SCREEN_DIR;
if (output) fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
const results = [];
try {
  for (const [device, width, height] of [["desktop",1440,900],["ipad",1194,702],["narrow-tablet",834,1194],["phone",390,844]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 503, json: { error: "Unexpected network call in local fixture" } });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ path: file });
    });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => { errors.push(error.message); console.error(device + " pageerror: " + error.message); });
    page.setDefaultTimeout(12000);
    await page.goto(origin + "/#studio");
    try { await page.locator(".work-bar").waitFor(); }
    catch (error) { console.error((await page.locator("body").innerText()).slice(0,1200)); if (output) await page.screenshot({path:path.join(output,device+"-startup-error.png")}); throw error; }
    await page.evaluate(() => {
      dispatchEvent(new CustomEvent("gm:studio", { detail: { ...GM_WORKSPACE_QA.project, openWorkspace: true } }));
    });
    await page.frameLocator('#studio-output iframe[title="Önizleme"]').getByLabel("Adın").waitFor();
    const picker = page.getByRole("group", { name:"Çalışma modu", exact:true });
    await picker.getByRole("button", { name:"Proje asistanı", exact:true }).click();
    const brief = page.getByRole("region", { name: "Proje asistanı" });
    await brief.getByRole("heading", { name: "Forma mağaza" }).waitFor();
    assert.match(await brief.innerText(), /Sade bir forma mağazası/);
    const input = page.locator(".cp-box textarea:visible");
    await page.emulateMedia({reducedMotion:"reduce"});
    // Drive individual server events explicitly so each intermediate state is observable.
    await page.evaluate(()=>{
      const base=window.fetch;
      window.fetch=(url,options)=>{
        if(!String(url).endsWith("/api/ai/copilot"))return base(url,options);
        return Promise.resolve(new Response(new ReadableStream({start(controller){
          const write=event=>controller.enqueue(new TextEncoder().encode("data: "+JSON.stringify(event)+"\n\n"));
          window.emitReply=write;
          window.lastRequest=JSON.parse(options.body);
          window.sentTurns=(window.sentTurns||0)+1;
          window.closeReply=()=>controller.close();
          window.finishReply=()=>{
            write({t:"done", reply:"Tamam", model:"route-alias", execution:{reportedModel:"served-model"},
              capTools:[{tool:"inspect",title:"Proje inceleme",ok:true}]});
            controller.close();
          };
          options.signal.addEventListener("abort",()=>controller.error(new DOMException("Durduruldu","AbortError")),{once:true});
          write({t:"execution",data:{routed:{model:"request-only"}}});
        }}),{headers:{"content-type":"text/event-stream"}}));
      };
    });
    async function start(){
      await input.fill("Projeyi incele");
      await input.press("Enter");
      await page.getByRole("button",{name:"Yanıtı durdur"}).waitFor();
    }
    const head=page.locator(".cp-m .reply-author").last();
    await start();
    assert.doesNotMatch(await head.innerText(),/Gitmapp Ajanı|request-only/);
    await page.evaluate(()=>window.emitReply({t:"execution",data:{reportedModel:"served-model"}}));
    await head.locator(".reply-brand").getByText("Gitmapp").waitFor();
    assert.equal(await head.locator(".reply-model").count(),0);
    assert.doesNotMatch(await head.innerText(),/served-model|route-alias/);
    await page.evaluate(()=>window.emitReply({t:"activity",event:{id:"test:cap-1",runId:"test",seq:1,kind:"tool",tool:"search",status:"running",text:"Dosyalar aranıyor"}}));
    await head.getByText("Dosyalar aranıyor").waitFor();
    await page.evaluate(()=>{
      window.emitReply({t:"activity",event:{id:"test:cap-1",runId:"test",seq:2,kind:"tool",tool:"search",status:"completed",text:"Dosya bulundu"}});
      window.emitReply({t:"activity",event:{id:"test:findings",runId:"test",seq:3,kind:"commentary",status:"completed",text:"Dosyadan bir bulgu aldım. Yanıtı hazırlıyorum."}});
    });
    const note=page.locator(".cp-reply-live .conversation-activity-note");
    await note.getByText("Dosyadan bir bulgu aldım. Yanıtı hazırlıyorum.").waitFor();
    assert.equal(await note.evaluate(el=>getComputedStyle(el).animationName),"none");
    await page.evaluate(()=>{
      window.emitReply({t:"delta",d:"Tamam"});
    });
    await head.getByText("Yanıt yazılıyor").waitFor();
    await page.evaluate(()=>window.finishReply());
    await head.getByText("Yanıt hazır").waitFor();
    assert.doesNotMatch(await head.innerText(),/route-alias|served-model/);
    await head.locator("summary").click();
    await head.getByText("Proje inceleme · Tamamlandı").waitFor();
    await start();
    await input.fill("Sonraki isteğim");
    await input.press("Escape");
    await head.getByText("Durduruldu").waitFor();
    assert.equal(await input.inputValue(),"Sonraki isteğim");
    assert.equal(await head.locator(".reply-model").count(),0);
    assert.equal(await page.locator(".cp-m .reply-author img").last().getAttribute("src"),"brand/app-icon.svg?v=corp2");
    await start();
    await page.evaluate(()=>{
      window.emitReply({t:"delta",d:"Kaydedilen ilk satır."});
      window.emitReply({t:"activity",event:{id:"test:check",runId:"test",seq:3,kind:"tool",tool:"check",status:"running",text:"Dosya doğrulanıyor"}});
    });
    await head.getByText("Dosya doğrulanıyor").waitFor();
    await page.evaluate(()=>window.closeReply());
    await head.getByText("Yanıt yarıda kaldı").waitFor();
    await page.locator(".cp-m").last().getByText("Kaydedilen ilk satır.",{exact:true}).waitFor();
    await input.fill("Taslağım");
    assert.equal(await page.getByRole("button",{name:"Mesajı yeniden düzenle"}).count(),0);
    await start();
    const messages=await page.evaluate(()=>window.lastRequest.messages);
    assert.ok(messages.some(m=>m.role==="assistant"&&m.content.includes("Kaydedilen ilk satır.")));
    await page.evaluate(()=>{
      window.emitReply({t:"phase",phase:"processing"});
    });
    await head.getByText("Yanıt tamamlanıyor").waitFor();
    await page.evaluate(()=>{
      window.emitReply({t:"done",model:"ikinci-model",reply:"Dosya okunamadı.",capTools:[{title:"Dosya kontrolü",ok:false}],
        activities:[{id:"test:check",runId:"test",seq:4,kind:"tool",tool:"check",status:"failed",text:"Dosya bulunamadı"}]});
      window.closeReply();
    });
    await head.getByText("Araç başarısız").waitFor();
    await page.locator(".cp-m").last().getByText("Dosya bulunamadı").waitFor();
    assert.equal(await page.locator(".cp-m .reply-model").count(),0);
    assert.doesNotMatch(await head.innerText(),/ikinci-model|served-model/);
    await head.locator(".reply-brand").getByText("Gitmapp").waitFor();
    if (device==="desktop") {
      await input.fill("Dosyayı incele");
      await page.getByLabel("Sohbet eki",{exact:true}).setInputFiles({name:"taslak.txt",mimeType:"text/plain",buffer:Buffer.from("örnek")});
      await page.locator(".cp-att").getByText("taslak.txt").waitFor();
      const sent=await page.evaluate(()=>window.sentTurns);
      await context.setOffline(true);
      await input.press("Enter");
      assert.equal(await input.inputValue(),"Dosyayı incele");
      assert.equal(await page.locator(".cp-att").getByText("taslak.txt").count(),1);
      await context.setOffline(false);
      assert.equal(await page.evaluate(()=>window.sentTurns),sent);
      await input.press("Enter");
      await page.waitForFunction(count=>window.sentTurns===count+1,sent);
      assert.deepEqual(await page.evaluate(()=>window.lastRequest.files),[{name:"taslak.txt",text:"örnek"}]);
      await page.evaluate(()=>window.finishReply());
    }
    const top = page.locator(".work-bar");
    const mobile = width<=820;
    const navigation = page.locator(mobile?"#mobile-navigation":"#workspace-navigation");
    await page.getByRole("button",{name:"Yeni sohbet",exact:true}).filter({visible:true}).first().click();
    await input.waitFor();
    await input.fill("Sohbet ekranının yerleşimini düzenle");
    await input.press("Enter");
    await page.getByRole("button",{name:"Yanıtı durdur"}).waitFor();
    assert.equal(await page.locator(".cp-box:visible").count(),1);
    const headerBounds=await top.boundingBox();
    const headerControls=await top.locator("button:visible,summary:visible").evaluateAll(items=>items.map(el=>{
      const b=el.getBoundingClientRect();return {label:el.getAttribute("aria-label")||el.title,x:b.x,y:b.y,right:b.right,bottom:b.bottom};
    }));
    for(const b of headerControls)assert.ok(b.x>=0&&b.right<=width+1&&b.y>=headerBounds.y-1&&b.bottom<=headerBounds.y+headerBounds.height+1,device+" reachable header control "+JSON.stringify(b));
    const composer = await page.locator(".cp-box:visible").boundingBox();
    assert.ok(composer.height<=110 && composer.x>=0 && composer.x+composer.width<=width+1,
      device+" "+JSON.stringify(await page.locator(".cp-box:visible").evaluate(el=>({
        height:el.offsetHeight,cols:getComputedStyle(el).gridTemplateColumns,rows:getComputedStyle(el).gridTemplateRows,
        controls:[...el.children].map(x=>[x.className,x.offsetHeight,x.offsetTop])
      }))));
    if (mobile) await top.getByRole("button",{name:"Ana menüyü aç"}).click();
    const historyRow=navigation.locator(".hrow").filter({hasText:"Sohbet ekranının yerleşimini düzenle"});
    await historyRow.getByRole("img",{name:"Sürüyor"}).waitFor();
    const shell=page.locator(".work-shell[data-workspace-state='running']");
    await shell.waitFor();
    const mainGlow=()=>page.locator(".work-shell > main").evaluate(el=>getComputedStyle(el,"::after").animationName);
    assert.equal(await mainGlow(),"none");
    await page.evaluate(()=>window.emitReply({t:"delta",d:"Sohbet yerleşimi hazır."}));
    await page.locator(".cp-reply-live .cp-t").getByText("Sohbet yerleşimi hazır.").waitFor();
    assert.equal(await page.locator(".reply-phase-active").evaluate(el=>getComputedStyle(el).animationName),"none");
    await page.emulateMedia({reducedMotion:"no-preference"});
    assert.match(await page.locator(".reply-phase-active").evaluate(el=>getComputedStyle(el).animationName),/chat-phase-slide/);
    assert.equal(await mainGlow(),"workspace-work-light");
    if (output) await page.screenshot({path:path.join(output,device+"-running.png")});
    await page.evaluate(()=>window.finishReply());
    await historyRow.getByRole("img",{name:"Bitti",exact:true}).waitFor();
    await page.locator(".work-shell[data-workspace-state='done']").waitFor();
    assert.equal(await mainGlow(),"workspace-result-light");
    const dot=historyRow.locator(".sess-dot");
    assert.equal(await dot.evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(121, 183, 250)");
    if (output) await page.screenshot({path:path.join(output,device+"-done.png")});
    await historyRow.locator(".rec-open").click();
    await input.waitFor();
    await page.locator(".cp-msgs").getByText("Tamam",{exact:true}).waitFor();
    await start();
    await input.press("Escape");
    await head.getByText("Durduruldu").waitFor();
    if (mobile) await top.getByRole("button",{name:"Ana menüyü aç"}).click();
    await historyRow.and(navigation.locator('[data-status="idle"]')).waitFor();
    assert.equal(await historyRow.locator(".sess-dot").count(),0);
    if (device==="desktop") {
      const agent=await context.newPage();
      agent.on("pageerror",error=>errors.push(error.message));
      await agent.goto(origin+"/#kod-ajani");
      await agent.getByRole("textbox",{name:"Görev",exact:true}).waitFor();
      await agent.evaluate(()=>{
        const base=window.fetch;
        const activity=(key,seq,kind,status,text,extra={})=>({t:"activity",event:{id:"ka-test:"+key,runId:"ka-test",seq,kind,status,text,...extra}});
        const events=[
          activity("read",1,"tool","completed","src/schedule.js okundu.",{tool:"read"}),
          activity("note",2,"commentary","completed","1 dosya incelemeye hazır.",{href:"https://github.com/ornek/forma/pull/4"}),
          activity("ci",3,"tool","running","Depo kontrolleri bekleniyor.",{tool:"checks"}),
          {t:"step",kind:"ci",text:"Ham test günlüğü"},
          activity("ci",4,"tool","completed","Depo kontrolleri geçti.",{tool:"checks"}),
          {t:"result",status:"pr_ready",pr:{number:4,url:"https://github.com/ornek/forma/pull/4"}},
        ];
        window.finishAgent=()=>window.agentTestDone=true;
        window.fetch=(input,options)=>{
          const {pathname,searchParams}=new URL(input,location.href);
          const json=body=>Promise.resolve(new Response(JSON.stringify(body),{headers:{"content-type":"application/json"}}));
          if(pathname==="/api/agent/runs"&&options?.method==="POST")return json({id:"ka-test"});
          if(pathname!=="/api/agent/runs/ka-test")return base(input,options);
          const total=window.agentTestDone?events.length:4;
          return json({id:"ka-test",status:window.agentTestDone?"done":"running",total,events:events.slice(Number(searchParams.get("after")),total)});
        };
      });
      await agent.getByRole("textbox",{name:"Görev",exact:true}).fill("Randevu dosyasını düzenle ve test et");
      await agent.getByRole("button",{name:"Görevi başlat",exact:true}).click();
      const work=agent.locator(".ka-run");
      await work.getByText("src/schedule.js okundu.",{exact:true}).waitFor();
      await work.getByRole("link",{name:"PR #4 aç"}).waitFor();
      await work.getByRole("status").getByText("Depo kontrolleri bekleniyor.",{exact:true}).waitFor();
      assert.equal(await work.getByText("Depo kontrolleri bekleniyor.",{exact:true}).count(),1);
      assert.equal(await work.getByText("Ham test günlüğü").isVisible(),false);
      await agent.evaluate(()=>window.finishAgent());
      await work.getByText("PR hazır, testler geçti",{exact:true}).waitFor();
      assert.equal(await work.getByText("Depo kontrolleri geçti.",{exact:true}).count(),1);
      const ordered=await work.locator(".conversation-activity").innerText();
      assert.match(ordered,/src\/schedule\.js okundu\.[\s\S]*1 dosya incelemeye hazır\.[\s\S]*Depo kontrolleri geçti\./);
      await work.getByText("İşlem günlüğü",{exact:true}).click();
      await work.getByText("Ham test günlüğü").waitFor();
      await agent.close();
    }
    assert.deepEqual(errors,[]);
    results.push(device);
    await context.close();
  }
  console.log(results);
} finally { await browser.close(); }
