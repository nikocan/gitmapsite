// Git8 browser acceptance against a disposable local API and SQLite database.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const vendor = process.env.GIT8_CDN_DIR;
const shots = process.env.GIT8_SHOTS || path.join(root,"validation/screens/v6120");
fs.mkdirSync(shots,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.svg':'image/svg+xml','.css':'text/css','.js':'application/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp'};
async function swipe(cdp, from, to) {
  const dispatch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  await dispatch('touchStart',[{x:from[0],y:from[1]}]);
  for(let i=1;i<=6;i++) {
    await dispatch('touchMove',[{x:from[0]+(to[0]-from[0])*i/6,y:from[1]+(to[1]-from[1])*i/6}]);
    await new Promise(done=>setTimeout(done,24));
  }
  await dispatch('touchEnd',[]);
}
let base,token;
const errors=[];
async function open(browser,dims) {
  const ctx=await browser.newContext({serviceWorkers:'block',...dims});
  await ctx.route('https://**/*',route=>{
    const url=new URL(route.request().url());
    if(vendor&&url.hostname==='unpkg.com'){
      const file=path.join(vendor,path.basename(url.pathname));
      if(fs.existsSync(file))return route.fulfill({path:file,contentType:'application/javascript'});
    }
    if(!vendor)return route.continue();
    return route.fulfill({status:200,body:'',contentType:'text/css'});
  });
  await ctx.route('https://gitmapp.test/**',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.pathname==='/config.js')return route.fulfill({contentType:'application/javascript',body:'window.GMS_CONFIG={api:location.origin}'});
    if(url.pathname.startsWith('/api/')){
      const response=await fetch(base+url.pathname+url.search,{method:request.method(),headers:{'Content-Type':'application/json',Authorization:request.headers().authorization||''},body:request.postData()||undefined});
      return route.fulfill({status:response.status,contentType:'application/json',body:await response.text()});
    }
    const file=path.join(root,url.pathname==='/'?'/index.html':url.pathname);
    if(!fs.existsSync(file))return route.fulfill({status:404,body:''});
    return route.fulfill({path:file,contentType:mime[path.extname(file)]});
  });
  await ctx.addInitScript(token=>{
    for(const [k,v] of Object.entries({tok:token,seenVer:'6.12.0',nrSeen:true,installSnooze:9e15,tourDone:true}))if(!localStorage.getItem('gms_'+k))localStorage.setItem('gms_'+k,JSON.stringify(v));
  },token);
  const page=await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(e.stack));
  await page.goto('https://gitmapp.test/#studio',{waitUntil:'domcontentloaded'});
  await page.locator('.studio-start').waitFor();
  return [ctx,page];
}
async function api(endpoint,body) {
  const response=await fetch(base+'/api/'+endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:token?'Bearer '+token:''},body:JSON.stringify(body)});
  assert.equal(response.status,200,endpoint);
  return response.json();
}
(async()=>{
 const temp=fs.mkdtempSync('/tmp/gitmapp-flow-e2e-');
 const server=spawn(process.execPath,[path.join(root,'server/server.mjs')],{
   env:{...process.env,DB_PATH:path.join(temp,'test.db'),PORT:'0',SECRET:randomBytes(32).toString('hex'),ADMIN_EMAIL:'',AI_KEY:'',ANTHROPIC_API_KEY:'',MAIL_HOST:'',MAIL_KEY:'',SITE_URL:'https://gitmapp.test'},
   stdio:['ignore','pipe','inherit']
 });
 let browser;
 try{
  const [ready]=await once(server.stdout,'data');
  base='http://127.0.0.1:'+ready.toString().match(/API :(\d+)/)[1];
  token=(await api('auth/register',{email:'flow@example.test',password:randomBytes(15).toString('hex'),name:'Aylin'})).token;
  browser=await chromium.launch({executablePath:process.env.GIT8_CHROMIUM});
  const [ctx,p]=await open(browser,{viewport:{width:1280,height:887},hasTouch:true});
  const main=p.locator('main');
  const aside=p.locator('#workspace-navigation');
  assert.equal(await p.locator('.sidebar-toggle:visible').count(),1);
  const brand=await aside.locator('.logo').boundingBox();
  await swipe(await ctx.newCDPSession(p),[brand.x+110,brand.y+8],[brand.x+20,brand.y+8]);
  await aside.waitFor({state:'hidden'});
  await p.keyboard.press('Control+b');
  await aside.waitFor();
  await aside.getByRole("button",{name:"Daha fazla",exact:true}).click();
  await p.locator('#workspace-navigation').getByRole('button',{name:'Git8',exact:true}).click();
  await p.waitForURL('**/#otomasyon');
  await main.getByRole('heading',{name:'Git8',exact:true}).waitFor();
  const initial=main.getByRole('button',{name:/Yayın sonrası kontrol/});
  await initial.click();
  const editor=main.getByRole('form',{name:'Yeni otomasyon',exact:true});
  await editor.waitFor();
  assert.equal(await editor.locator('#git8-rule-name').inputValue(),'Yayın sonrası kontrol');
  assert.equal(await editor.locator('#flow-trigger').inputValue(),'published');
  await editor.locator('#flow-filter').fill('İş');
  await editor.getByText('Örnek projeyle dene',{exact:true}).click();
  const sample=editor.getByRole('textbox',{name:'Örnek proje adı'});
  await sample.fill('İş takvimi');
  await editor.getByRole('button',{name:'Denemeyi çalıştır'}).click();
  await editor.getByText('Eşleşti.',{exact:true}).waitFor();
  await sample.fill('Stok takibi');
  await editor.getByRole('button',{name:'Denemeyi çalıştır'}).click();
  await editor.getByText('Eşleşmedi.',{exact:true}).waitFor();
  assert.match(await editor.locator('.git8-note').innerText(),/İş/);
  const history=main.getByRole('button',{name:'Çalışma geçmişi',exact:true});
  const list=main.getByRole('button',{name:'Otomasyonlar',exact:true});
  await history.click();
  await main.getByText('Henüz çalışma yok').waitFor();
  assert.equal(await editor.isVisible(),false);
  await list.click();
  assert.equal(await editor.locator('#flow-filter').inputValue(),'İş');
  await p.screenshot({path:path.join(shots,"1-editor.png"),animations:'disabled'});
  await editor.getByRole('button',{name:'Otomasyonu kaydet'}).click();
  const card=main.locator('.git8-rule');
  await card.getByRole('heading',{name:'Yayın sonrası kontrol'}).waitFor();
  await main.getByRole('switch',{name:'Otomatik proje bağlantısı'}).click();
  await main.getByRole('switch',{checked:true}).waitFor();
  const {app}=await api('apps',{title:'İş takvimi',html:'<h1>Takvim</h1>'});
  await api('apps/'+app.id+'/publish',{});
  await history.click();
  await main.getByRole('button',{name:'Yenile',exact:true}).click();
  const runs=main.locator('.git8-history-row');
  await runs.getByText('Yayın sonrası kontrol',{exact:true}).waitFor();
  assert.equal(await runs.count(),2);
  await p.screenshot({path:path.join(shots,"2-history.png"),animations:'disabled'});
  await list.click();
  await card.getByRole('button',{name:'Düzenle · Yayın sonrası kontrol'}).click();
  const edit=main.getByRole('form',{name:'Otomasyonu düzenle'});
  await edit.locator('#git8-rule-name').fill('Canlı takvim kontrolü');
  await edit.getByRole('textbox',{name:/Açıklama/}).fill('Sayfanın açık olduğunu doğrula.');
  await edit.getByRole('button',{name:'Değişiklikleri kaydet'}).click();
  await card.getByRole('heading',{name:'Canlı takvim kontrolü'}).waitFor();
  await card.getByText('Sayfanın açık olduğunu doğrula.').waitFor();
  await card.getByRole('button',{name:'Duraklat · Canlı takvim kontrolü'}).click();
  await card.getByText('Duraklatıldı').waitFor();
  await history.click();
  await runs.getByText('Yayın sonrası kontrol',{exact:true}).waitFor();
  await main.getByRole('button',{name:'Eylem merkezini aç'}).click();
  const inbox=main.locator('.action-flow');
  await inbox.getByRole('heading',{name:'Git8 bildirimleri'}).waitFor();
  const read=inbox.getByRole('button',{name:/Okundu olarak işaretle.*Proje yayımlandı/});
  await read.click();
  await read.waitFor({state:'hidden'});
  await ctx.close();

  const [mobile,m]=await open(browser,{...devices['iPhone 13'],defaultBrowserType:undefined});
  const mobileMenu=m.locator('#mobile-navigation');
  await m.getByRole("button",{name:"Ana menüyü aç"}).tap();
  await mobileMenu.waitFor();
  await m.waitForTimeout(320);
  const handle=await mobileMenu.locator('.sheet-close').boundingBox();
  await swipe(await mobile.newCDPSession(m),[handle.x+handle.width/2,handle.y+15],[handle.x+handle.width/2,handle.y+140]);
  await mobileMenu.waitFor({state:'hidden'});
  await m.waitForTimeout(350);
  await m.getByRole("button",{name:"Ana menüyü aç"}).tap();
  if(!await mobileMenu.getByRole("button",{name:"Git8",exact:true}).isVisible())await mobileMenu.getByRole("button",{name:"Daha fazla",exact:true}).tap();
  await mobileMenu.getByRole('button',{name:'Git8',exact:true}).tap();
  const mobileMain=m.locator('main');
  await mobileMain.getByRole('heading',{name:'Git8',exact:true}).waitFor();
  const dismiss=m.locator('.vbar').getByRole('button',{name:'Kapat',exact:true});
  if(await dismiss.isVisible())await dismiss.tap();
  await mobileMain.getByRole('button',{name:'Yeni otomasyon',exact:true}).tap();
  const mobileEditor=mobileMain.getByRole('form',{name:'Yeni otomasyon',exact:true});
  await mobileEditor.waitFor();
  assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  assert.ok((await mobileEditor.boundingBox()).y < (await mobileMain.locator('.git8-overview').boundingBox()).y);
  await m.evaluate(()=>window.scrollTo(0,0));
  await m.screenshot({path:path.join(shots,"3-mobile.png"),animations:'disabled'});
  await mobile.close();
  assert.deepEqual(errors,[]);
  console.log('Git8: 1280 ve 390 px, hazır örnek, iki deneme sonucu, düzenleme, duraklatma, geçmiş ve Eylem merkezi doğrulandı.');
 }finally{
  await browser?.close();
  const exit=once(server,'exit');server.kill();await exit;
  fs.rmSync(temp,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e); console.error(errors); process.exitCode=1});
