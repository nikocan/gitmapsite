// GIT8_CDN_DIR=/path/to/pinned-vendor GIT8_CHROMIUM=/path/to/chromium node tools/acceptance/v833-studio-flow.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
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

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
try {
  for (const [device, width, height] of [["desktop", 1440, 1000], ["ipad", 834, 1194], ["landscape", 1194, 834], ["phone", 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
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
      assert.equal(await toggle.getAttribute("aria-expanded"),"false");
      assert.doesNotMatch(await row.innerText(),/Dil Modeli|Model ve kullanım|Gönderilen metin|Gizli tekrar|Çalışma hedefi|Neon|Anthropic/);
      assert.match(await row.innerText(),/2 değişikliği önizlemeye uyguladım. Yapılan kontroller geçti/);
      assert.ok(await row.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
      if(output)await page.screenshot({path:path.join(output,device+"-"+theme+".png")});
      await toggle.click();
      const receipt=row.getByRole("button",{name:/Model ve kullanım/});
      assert.equal(await receipt.getAttribute("aria-expanded"),"false");
      await receipt.click();
      await row.locator(".cc-model-head").waitFor();
      await toggle.click();
    }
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
    assert.deepEqual(errors,[]);
    console.log(device,"ok");
    await context.close();
  }
} finally {await browser.close()}
