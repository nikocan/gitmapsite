// GIT8_CDN_DIR=/path/to/pinned-vendor GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v833-studio-flow.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium, webkit, devices } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const origin = "http://127.0.0.1:8791";
const vendor = process.env.GIT8_CDN_DIR;
const output = process.env.GIT8_FOCUS_SCREEN_DIR;
if (!vendor) throw new Error("Pinned React, ReactDOM and htm assets are required");
if (output) fs.mkdirSync(output, { recursive: true });

const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
const version = index.match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`)
  .replace("const clone=v=>",`
      project.html=project.html.replace("<body>",'<body><form id="stage-form" onsubmit="this.dataset.sent=1;return false"><input aria-label="Görev" id="stage-task"><input aria-label="Şifre" type="password" id="stage-secret"></form>');
      project.msgs[0].content="Mağazanın mobil menüsünü düzenle.";
      project.msgs[1]={
        id:"test-run",role:"assistant",content:"Mobil menüyü tek düğmede topladım.",
        log:{kind:"update",start:Date.now()-8000,running:false,secs:8,events:["receiving","styles","preview"],
          out:{first:false},verification:{status:"passed"},res:{patched:2},spent:1,
          req:{text:"Gizli tekrar",target:"Proje taslağı"},
          execution:{actual:{provider:"Anthropic",model:"claude-haiku-5-5"},mode:"patch"},
          activities:[{id:"qa:generation",tool:"generation",seq:2,status:"completed",text:"Kod alındı.",detail:"Neon Orkestratör"}]}
      };
      const clone=v=>`);

// GIT8_IPAD_WEBKIT=1 runs just the tablet header checks with Playwright WebKit.
const ipadWebKit = process.env.GIT8_IPAD_WEBKIT === "1";
async function checkTabletHeader(page, theme) {
  await page.waitForSelector("html.ios[data-spectrum=" + theme + "]");
  const state = await page.evaluate(() => {
    const bar = document.querySelector(".main>.work-bar");
    const menu = bar.querySelector(".gm-top-menu-btn");
    const style = getComputedStyle(document.documentElement);
    const controls = [bar, ...bar.querySelectorAll("button, .gm-top-tabs, .gm-wb-left, .gm-wb-right")];
    return {
      chrome: document.querySelector('meta[name="theme-color"]').content,
      palette: style.getPropertyValue("--workspace-bg").trim(),
      menuTop: menu.getBoundingClientRect().top,
      height: bar.offsetHeight,
      tabs: [...bar.querySelectorAll(".gm-top-tab")].map(el=>{
        const r=el.getBoundingClientRect();
        return {top:r.top,hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
      }),
      pen: !!bar.querySelector('[data-mode=tasarim] svg')?.getBoundingClientRect().width,
      label: bar.querySelector('[data-mode=tasarim] span').offsetWidth,
      overflow: bar.scrollWidth-bar.clientWidth,
      backdrop: getComputedStyle(document.querySelector(".ws-in")).backgroundColor,
      sidebarTop: document.querySelector(".side-top").getBoundingClientRect().top,
      icons: menu.querySelectorAll("svg").length,
      filtered: controls.filter(el => {
        const s = getComputedStyle(el);
        return el.offsetWidth && (s.filter !== "none" || (s.backdropFilter || s.webkitBackdropFilter) !== "none");
      }).map(el => el.className)
    };
  });
  assert.equal(state.chrome, state.palette);
  assert.equal(state.icons, 1);
  assert.deepEqual(state.filtered, []);
  assert.ok(state.menuTop >= 0 && state.menuTop <= 12 && state.sidebarTop >= 0, JSON.stringify(state));
  assert.ok(state.height <= 60 && state.overflow <= 1, JSON.stringify(state));
  assert.ok(state.tabs.length === 3 && state.tabs.every(t=>t.hit && Math.abs(t.top-state.menuTop)<3),JSON.stringify(state));
  assert.ok(state.pen && !state.label);
  assert.equal(state.backdrop, "rgba(0, 0, 0, 0)");
  // A nonzero inset must shift the controls once, with no arbitrary minimum.
  const inset = await page.addStyleTag({content:"html.ios{--safe-t:24px!important}"});
  const shifted = await page.locator(".gm-top-menu-btn").boundingBox();
  assert.equal(shifted.y-state.menuTop,24);
  await inset.evaluate(el=>el.remove());
  await page.locator(".gm-top-menu-btn").tap();
  const drawer = page.locator("#gm-top-drawer");
  await drawer.waitFor();
  for (const layer of [drawer, page.locator("#gm-top-drawer-backdrop")]) {
    assert.equal(await layer.evaluate(el => getComputedStyle(el).backdropFilter || getComputedStyle(el).webkitBackdropFilter), "none");
  }
  await drawer.getByRole("button", { name: "Üst menüyü kapat" }).tap();
  await drawer.waitFor({ state: "hidden" });
}
const browser = ipadWebKit ? await webkit.launch() : await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const [device, width, height] of [["desktop", 1440, 1000], ["ipad", 834, 1194], ["landscape", 1194, 834], ["phone", 390, 844]]) {
    const tablet = device === "ipad" || device === "landscape";
    if (ipadWebKit && !tablet) continue;
    const context = await browser.newContext({
      ...(tablet ? devices["iPad Pro 11"] : { reducedMotion: "reduce" }),
      viewport: { width, height }, screen: { width, height }
    });
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor, path.basename(url.pathname)) });
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/config.js") return route.fulfill({ contentType: "application/javascript", body: fixture });
      if (url.pathname.startsWith("/api/")) return route.fulfill({ status: 503, json: { error: "Unexpected network call in local fixture" } });
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
        return route.fulfill({ status: 404, body: "" });
      }
      return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(15000);
    await page.goto(origin + "/?show=forma#studio");
    await page.addStyleTag({content:"#qa-controls{display:none}"});
    await page.locator(".studio-narrative").first().waitFor();
    const row=page.locator(".studio-activity").last();
    const toggle=row.locator(".studio-details");
    await page.getByText("Mobil menüyü tek düğmede topladım.",{exact:true}).first().waitFor();
    for(const theme of ["light","dark"]){
      await page.evaluate(theme=>GitmappAppearance.setPreference(theme),theme);
      if (tablet) await checkTabletHeader(page, theme);
      assert.equal(await toggle.getAttribute("aria-expanded"),"false");
      assert.doesNotMatch(await row.innerText(),/Dil Modeli|Model ve kullanım|Gönderilen metin|Gizli tekrar|Çalışma hedefi|Neon|Anthropic/);
      assert.match(await row.innerText(),/2 değişikliği önizlemeye uyguladım. Yapılan kontroller geçti/);
      assert.ok(await row.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
      if(output)await page.screenshot({path:path.join(output,device+"-"+theme+".png")});
      if (ipadWebKit) continue;
      await toggle.click();
      assert.equal(await toggle.getAttribute("aria-expanded"),"true");
      await row.locator(".rs-stages .rs-stepper").waitFor();
      await row.locator(".ag-stage-telemetry").waitFor();
      assert.doesNotMatch(await row.innerText(),/Dil Modeli|Model ve kullanım|Gönderilen metin|Gizli tekrar|Çalışma hedefi|Neon|Anthropic|ChatGPT 5/);
      await toggle.click();
    }
    if (ipadWebKit) {
      const modes = page.locator(".work-bar .gm-top-tabs");
      const draft = page.locator(".ws-in textarea.gta:visible").first();
      await draft.fill("Stüdyo taslağı");
      for (const name of ["Sohbet", "Geliştir", "Tasarım", "Geliştir"]) {
        const tab = modes.getByRole("tab", { name, exact: true });
        await tab.tap();
        await modes.locator('[aria-selected=true][aria-label="'+name+'"]').waitFor();
      }
      assert.equal(await draft.inputValue(), "Stüdyo taslağı");
      assert.deepEqual(errors, []); console.log(device, "WebKit ok"); await context.close(); continue; }
    const input=page.locator(".spectrum-studio textarea.gta:visible").first();
    await input.fill("Ne yaptın?");
    await input.press("Enter");
    await page.locator(".studio-response").last().getByText(/Mobil menüyü.*2 değişikliği/s).waitFor();
    assert.equal(await page.evaluate(()=>GM_WORKSPACE_QA.requests.filter(r=>r.path.startsWith("/api/ai/")&&r.method==="POST").length),0);
    const checks=await page.evaluate(() => {
      const host=document.createElement("div");
      document.querySelector(".studio-response").append(host);
      const root=ReactDOM.createRoot(host);
      GitmappWorkPanel.store.setAuto(false);
      const example=GM_WORKSPACE_QA.project.msgs[1].log;
      const run={...example,start:Date.now(),running:true,verification:null,out:null,events:["receiving","styles"],
        activities:[{...example.activities[0],status:"running",text:"İsteğine göre kod hazırlanıyor."}]};
      const render=log=>{
        ReactDOM.flushSync(()=>root.render(React.createElement(WorkLog,{log,flowId:"simulation",retry:()=>{},isOpen:false})));
        return host.innerText.trim();
      };
      const result=[
        render(run),render({...run,events:[...run.events,"scripts"]}),
        render({...run,phase:"reconnecting"}),render({...run,cancelling:true}),
        render({...example,pending:true}),render({...example,stopped:true}),
        render({...example,error:true}),render({...example,rejected:true}),
        render({...example,verification:{status:"failed",checks:[{status:"failed",label:"Menü"}]}}),
        render({...example,events:["unchanged"],verification:{status:"not_run"}}),
        studioRecap([{log:{...example,rejected:true},content:"Hazır"}]),
        studioRecap([{log:{...example,commit:{err:"test"}}}]),
        studioHistoryMessage({role:"assistant",content:"Özet",log:example}).content
      ];
      root.unmount();
      host.remove();
      return result;
    });
    const expected=[/stilleri/,/etkileşimleri/,/yeniden bağlanıyorum/,/durmasını/,/İşi kontrol et/,/durdurdum/,
      /Yeniden dene/,/uygulamadım/,/Menü.*geçmedi/,/Kod değişmedi.*çalıştırılmadı/,/uygulamadım/,/kaydedemedim/,/Özet.*kontroller geçti/s];
    checks.forEach((text,i)=>assert.match(text,expected[i]));
    assert.doesNotMatch(checks.join(" "),/Dil Modeli|Neon|Anthropic|Gönderilen metin|Model ve kullanım|Gizli tekrar/);
    assert.doesNotMatch(checks.slice(4,11).join(" "),/Hazır|kontroller geçti|kaydettim/);
    await page.evaluate(()=>GitmappAppearance.setPreference("light"));
    await page.waitForSelector("html[data-spectrum=light]");
    const header=await page.evaluate(()=>{
      const bar=document.querySelector(".main>.work-bar"),tabs=bar.querySelector(".gm-top-tabs");
      const scroller=document.querySelector(".ws-msgs");
      scroller.dataset.scrolled="true";
      const model=[...document.querySelectorAll(".compact-model-choice")].find(el=>el.offsetWidth);
      return {tabs:tabs.scrollWidth-tabs.clientWidth,model:model?.offsetWidth,mask:getComputedStyle(scroller).maskImage,
        filter:getComputedStyle(bar).backdropFilter,position:getComputedStyle(bar).position,bar:bar.offsetHeight};
    });
    console.log(device,header);
    assert.equal(header.mask,"none");
    assert.equal(header.filter,"none");
    assert.equal(header.position,"relative");
    assert.ok(header.tabs<2);
    assert.equal(header.model,44);
    const recap=await page.evaluate(()=>studioRecap([{content:"Görev filtresi ekledim.\n- Ayrıntı\nKontrol: Hazır",log:{kind:"update",events:["preview"],verification:{status:"not_run",checks:[
      {id:"document",status:"passed"},{id:"script-syntax",status:"passed"},{id:"runtime",status:"not_run"}]}}}]));
    assert.match(recap,/Görev filtresi.*HTML.*JavaScript.*Tarayıcı testi yapılmadı/s);
    assert.doesNotMatch(recap,/Ayrıntı|Hazır|Kontroller çalıştırılmadı/);
    const command=text=>page.evaluate(text=>GitmappStudioControls.run(GitmappStudioControls.parse(text)),text);
    const swipe=(selector,x,dx,dy=0)=>page.evaluate(({selector,x,dx,dy})=>{
      const target=document.querySelector(selector);
      for(const type of ["touchstart","touchmove","touchend"]){
        const e=new Event(type,{bubbles:true,cancelable:true});
        Object.assign(e,{touches:type==="touchend"?[]:[{clientX:type==="touchstart"?x:x+dx,clientY:type==="touchstart"?200:200+dy}]});
        target.dispatchEvent(e);
      }
    },{selector,x,dx,dy});
    await page.evaluate(()=>dispatchEvent(new CustomEvent("gm:magic-panel",{detail:{auto:true,tab:"work",open:true}})));
    assert.equal(await page.locator(".ag-right-panel.open").count(),0);
    assert.match(await command("Önizlemeyi aç"),/açtım/);
    const frame=page.frameLocator('#studio-output iframe[title="Önizleme"]').first();
    const task=frame.locator("#stage-task");
    await task.waitFor();
    assert.match(await command("Önizlemede Görev alanına Süt al yaz"),/doldurdum/);
    assert.equal(await task.inputValue(),"Süt al");
    assert.match(await command("Önizlemede Görev alanına Başka yaz"),/dolu/);
    assert.match(await command("Önizlemede Şifre alanına örnek yaz"),/dolduramıyorum/);
    assert.equal(await frame.locator("#stage-secret").inputValue(),"");
    assert.equal(await frame.locator("#stage-form").getAttribute("data-sent"),null);
    await swipe(".studio-workspace-bar",230,2,90);
    assert.equal(await page.evaluate(()=>__gmStudio.outputTab),"preview");
    await swipe(".studio-workspace-bar",240,-100);
    await page.waitForFunction(()=>__gmStudio.outputTab==="web");
    assert.match(await command("Kodu göster"),/açtım/);
    await swipe("#studio-workspace-pane",100,115);
    await page.waitForFunction(()=>!__gmStudio.paneOpen);
    await swipe(".ws-msgs",width-5,-95);
    await page.waitForFunction(()=>__gmStudio.paneOpen);
    assert.match(await command("Sağ paneli kapat"),/kapattım/);
    await command("Sol menüyü kapat");
    await page.waitForFunction(()=>GitmappStudioControls.shell.isLeftClosed());
    await swipe(".ws-msgs",4,100);
    await page.waitForFunction(()=>!GitmappStudioControls.shell.isLeftClosed());
    await swipe(width<800?"#mobile-navigation":"#workspace-navigation",145,-90);
    await page.waitForFunction(()=>GitmappStudioControls.shell.isLeftClosed());
    assert.match(await command("Bağlantılar sayfasına geç"),/açtım/);
    assert.equal(await page.locator(".app").first().getAttribute("data-screen"),"baglantilar");
    await swipe(".view-in",188,-100);
    await page.waitForFunction(()=>document.querySelector(".app").dataset.screen==="raporlar");
    assert.deepEqual(errors,[]);
    console.log(device,"ok");
    await context.close();
  }
} finally {await browser.close()}
