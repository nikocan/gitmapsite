// Arayüz kabul testi. Sabit yerel React/htm ve Playwright kullanır.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = path.resolve(fileURLToPath(new URL("../../", import.meta.url)));
const origin = "http://127.0.0.1:8794";
const vendor = process.env.GIT8_CDN_DIR;
const output = process.env.GIT8_SCREEN_DIR;
if (!vendor) throw new Error("GIT8_CDN_DIR ile yerel React ve htm dosyalarını belirt.");
if (output) fs.mkdirSync(output, { recursive: true });

const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', 'const version="' + version + '"')
  .replace('const seed={tok:', 'const seed={"studioModelChoice:qa-workspace":{provider:"gitmapp",model:"",autoModel:true},tok:')
  .replace('if(request.pathname==="/api/me/connectors"){', `
   if(request.pathname==="/api/auth/link"&&method==="POST"){sessionStorage.setItem("testCanvaAuthorized","1");return json({link:"fixture-link"})}
   if(request.pathname==="/api/keys/openai"&&method==="PUT"){
    if(body.key!=="fixture-accepted-key-123")return json({error:"Test doğrulaması başarısız"},400);
    sessionStorage.setItem("testOpenAISaved","1");return json({ok:true,models:3});
   }
   if(request.pathname==="/api/me/connectors"){`)
  .replace('category:"design",status:"connected",connected:true,configured:true', 'category:"design",status:sessionStorage.testCanvaAuthorized?"connected":"disconnected",connected:!!sessionStorage.testCanvaAuthorized,configured:true')
  .replace('message:"Örnek Canva erişimi doğrulandı."', 'message:sessionStorage.testCanvaAuthorized?"Örnek Canva erişimi doğrulandı.":"Canva hesabı izin bekliyor."')
  .replace('actions:[action("manage","Çalışma alanında aç","request"),action("disconnect","Bağlantıyı kes","request")]', 'actions:[action("connect","Bağla","oauth")]')
  .replace('byok:[],tiers:', 'byok:[{provider:"openai",label:"OpenAI",connected:!!sessionStorage.testOpenAISaved}],tiers:');

const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM });
async function testContext(options) {
  const context = await browser.newContext(options);
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.hostname === "unpkg.com") return route.fulfill({ path: path.join(vendor,path.basename(url.pathname)) });
    if (url.hostname === "example.test") return route.fulfill({ contentType:"text/html; charset=utf-8", body:"<title>Test bağlantısı</title>" });
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/config.js") return route.fulfill({ contentType:"text/javascript", body:fixture });
    if (url.pathname === "/api/auth/canva/start") {
      assert.equal(url.searchParams.get("link"), "fixture-link");
      return route.fulfill({ status:302,headers:{location:origin+"/?return=canva#canva-baglandi"} });
    }
    const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
    if (!file.startsWith(root + path.sep) || url.pathname === "/sw.js" || !fs.statSync(file,{throwIfNoEntry:false})?.isFile()) return route.fulfill({status:404,body:""});
    return route.fulfill({path:file});
  });
  return context;
}

try {
  for (const [device, width, height] of [["masaustu", 1440, 940], ["telefon", 390, 844]]) {
    const context = await testContext({ viewport: { width, height }, reducedMotion: "reduce", colorScheme: "dark" });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(10000);
    await page.goto(origin + "/#ana");
    await page.locator("textarea.hta").first().waitFor();
    await page.evaluate(() => {
      dispatchEvent(new Event("gm:cp-open"));
      document.getElementById("qa-controls").hidden = true;
    });
    const chat = page.locator(".cp[aria-label='Gitmapp Asistan']:visible");
    async function ask(field, text) {
      await field.fill(text);
      await field.press("Enter");
    }
    const input = chat.getByRole("textbox", {name:"Asistana mesaj"});
    await ask(input, "Gerçek bir OpenAI anahtarı ekle");
    const openai = chat.locator('[data-conversation-tool="openai"]');
    const field = openai.getByLabel("API anahtarı", {exact:true});
    await field.waitFor();
    assert.equal(await field.getAttribute("type"), "password");
    assert.equal(await openai.getByRole("button",{name:"Doğrula ve bağla"}).isDisabled(),true);
    await ask(input, "https://example.test/projeler");
    const web = chat.locator('[data-conversation-tool="web"]');
    await web.waitFor();
    assert.equal(await web.getByRole("link").getAttribute("href"), "https://example.test/projeler");
    assert.equal(await web.getByRole("link").getAttribute("rel"), "noopener noreferrer");
    await web.locator("summary").click();
    assert.equal(await web.getAttribute("open"), null);
    await web.locator("summary").press("Enter");
    const tab = context.waitForEvent("page");
    await web.getByRole("link").click();
    const opened = await tab;
    await opened.waitForLoadState();
    assert.equal(await opened.title(),"Test bağlantısı");
    await opened.close();

    const map = chat.getByRole("navigation", { name:"Sohbet akışı" });
    await map.locator("summary").press("Enter");
    await map.locator(".gm-turn-row").getByText("Gerçek bir OpenAI anahtarı ekle", {exact:true}).click();
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.conversationTurn), "0");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    const dimensions = await chat.locator(".cp-msgs").evaluate(node => ({width:node.clientWidth, scroll:node.scrollWidth, children:[...node.children].map(el=>[el.className,Math.round(el.getBoundingClientRect().right-node.getBoundingClientRect().right)])}));
    assert.ok(dimensions.scroll <= dimensions.width + 1, JSON.stringify(dimensions));
    if (output) {
      if (device === "masaustu") await map.locator(".gm-turn-marker").last().hover();
      await page.screenshot({path:path.join(output,"gitmapp-sohbet-"+device+".png")});
    }

    await field.fill("fixture-rejected-key-123");
    await openai.getByRole("button",{name:"Doğrula ve bağla"}).click();
    await openai.getByRole("alert").waitFor();
    await field.fill("fixture-accepted-key-123");
    await openai.getByRole("button",{name:"Doğrula ve bağla"}).click();
    await openai.getByText("Anahtar kayıtlı",{exact:true}).waitFor();
    assert.equal(await field.count(),0);
    assert.equal(await page.evaluate(() => JSON.stringify(localStorage).includes("fixture-accepted-key-123")),false);

    await ask(input, "Canva’yı bağla");
    const canva = chat.locator('[data-conversation-tool="canva"]');
    await canva.getByText("Girdi gerekiyor",{exact:true}).waitFor();
    const backgroundCalls = await page.evaluate(() => GM_WORKSPACE_QA.requests.filter(r => r.method==="POST"&&["/api/auth/link","/api/ai/copilot"].includes(r.path)));
    assert.deepEqual(backgroundCalls,[]);
    await canva.getByRole("button",{name:/Canva ile yetkilendir/}).click();
    await canva.getByText("Erişim doğrulandı",{exact:true}).waitFor();
    assert.equal(await openai.count(),1,"OAuth dönüşünde aynı konuşma açık");
    await ask(input, "Canva entegrasyonu ekleyen bir uygulama tasarlayalım.");
    await chat.getByText("Bu, Gitmapp arayüzünün etkileşimli önizlemesi.",{exact:false}).first().waitFor();
    assert.equal(await canva.count(),1,"Proje isteği olağan sohbet yanıtına gider");
    assert.deepEqual(errors,[]);
    await context.close();
    console.log(device + " → kartlar, doğrulama, sekme, gezinti ve yetkilendirme dönüşü geçti");
  }

  const dotContext = await testContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
  const dotPage = await dotContext.newPage();
  dotPage.setDefaultTimeout(10000);
  await dotPage.goto(origin+"/#dot");
  const dot = dotPage.getByRole("dialog",{name:"Dot",exact:true});
  await dot.getByRole("button",{name:"Yazarak devam et"}).click();
  const dotInput = dot.getByRole("textbox",{name:"Dot’a mesaj"});
  for (const text of ["GitHub bağlı mı?","https://example.test/menuler"]) {
    await dotInput.fill(text);
    await dot.getByRole("button",{name:"Mesajı gönder"}).click();
  }
  await dot.locator('[data-conversation-tool="github"]').getByText("Erişim doğrulandı",{exact:true}).waitFor();
  await dot.locator('[data-conversation-tool="web"]').waitFor();
  const dotMap = dot.getByRole("navigation",{name:"Sohbet akışı"});
  await dotMap.locator("summary").click();
  await dotMap.locator(".gm-turn-row").getByText("GitHub bağlı mı?",{exact:true}).click();
  assert.equal(await dotPage.evaluate(() => document.activeElement?.dataset.conversationTurn),"0");
  if (output) await dotPage.screenshot({path:path.join(output,"gitmapp-dot-telefon.png")});
  await dotContext.close();
  console.log("Dot → telefonda sohbet kartları ve mesaj gezintisi geçti");

  const context = await testContext();
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  await page.goto(origin+"/#studio");
  await page.locator(".work-bar").waitFor();
  await page.evaluate(() => dispatchEvent(new CustomEvent("gm:studio", {detail:GM_WORKSPACE_QA.project})));
  const field = page.locator("textarea.gta").first();
  try { await field.fill("GitHub bağlı mı?"); }
  catch (error) { throw new Error((await page.locator("body").innerText()).slice(0,400) + "\n" + errors.join("\n"), {cause:error}); }
  await field.press("Enter");
  const github = page.locator('#studio-chat-history [data-conversation-tool="github"]');
  await github.getByText("Erişim doğrulandı",{exact:true}).waitFor();
  await page.reload();
  await github.getByText("Erişim doğrulandı",{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log("Stüdyo → kart görünümü ve yenilemede sohbetin korunması geçti");
  await context.close();
} finally {
  await browser.close();
}
