import { createRequire } from "node:module";
const pw=createRequire(import.meta.url)("playwright");
import { spawn } from "node:child_process";
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
import os from "node:os";
// v9.34.0 kabul: davet QR penceresi, ücretsiz plan sınırı (402 free_limit) ve davetle kayıt (20 kredi).
// Çalıştır: node tools/acceptance/v9340-invite.mjs  (React/htm CDN erişimi yoksa GM_CDN_DIR=npm pack çıktısı klasörü)
const REPO=new URL("../..",import.meta.url).pathname, SP=fs.mkdtempSync(path.join(os.tmpdir(),"gm-v9340-")), SHOTS=path.join(REPO,"validation/screens/v9340"), CDN=process.env.GM_CDN_DIR||"";
const ok=(c,m)=>{if(!c){console.error("HATA:",m);process.exitCode=1}else console.log("✓",m)};
const srv=spawn("node",["server/server.mjs"],{cwd:REPO,env:{...process.env,PORT:"8799",DB_PATH:SP+"/e2e.db",SECRET:"x".repeat(40),SITE_URL:"http://localhost:8798",CORS_EXTRA:"http://localhost:8798"},stdio:["ignore","pipe","pipe"]});
srv.stderr.on("data",d=>process.stderr.write("[srv] "+d));
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".webmanifest":"application/json"};
const st=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split("?")[0]);if(p==="/")p="/index.html";if(p==="/config.js"){r.writeHead(200,{"content-type":"text/javascript"});return r.end('window.GMS_CONFIG={api:"http://localhost:8799"}')}const f=path.join(REPO,p);fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{"content-type":mime[path.extname(f)]||"application/octet-stream"});r.end(b)})}).listen(8798);
await new Promise(r=>setTimeout(r,2500));
const api=async(m,p,b,t)=>{const r=await fetch("http://localhost:8799"+p,{method:m,headers:{"content-type":"application/json",...(t?{authorization:"Bearer "+t}:{})},body:b?JSON.stringify(b):undefined});return [r.status,await r.json()]};
const [,a]=await api("POST","/api/auth/register",{email:"davetci@test.tr",password:"parola1234",termsAccepted:true});
const inviter=a.user; 
const [,b]=await api("POST","/api/auth/register",{email:"yeni@test.tr",password:"parola1234",ref:inviter.id,termsAccepted:true});
ok(b.user.credits===20,"davetle kayıt 20 kredi");
for(let i=0;i<3;i++){const [s,j]=await api("POST","/api/apps",{title:"P"+i,html:"<html><body>x</body></html>"},b.token);ok(i<2?s===200:(s===402&&j.reason==="free_limit"),"proje "+(i+1)+" → "+s)}
const {chromium}=pw;const browser=await chromium.launch();
const route=async ctx=>CDN&&ctx.route(/unpkg\.com/,r=>{const u=r.request().url();const f=u.includes("htm@")?"htm-3.1.1/package/dist/htm.umd.js":u.includes("react-dom")?"react-dom-18.3.1/package/umd/react-dom.production.min.js":"react-18.3.1/package/umd/react.production.min.js";r.fulfill({path:CDN+"/"+f,contentType:"text/javascript"})});
for(const [name,vp] of [["desk",{width:1280,height:820}],["mob",{width:390,height:844}]]){
 const ctx=await browser.newContext({viewport:vp,deviceScaleFactor:2});await route(ctx);await ctx.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());
 const pg=await ctx.newPage();pg.on("pageerror",e=>ok(false,"sayfa hatası: "+e.message.slice(0,160)));
 await pg.addInitScript(t=>{localStorage.setItem("gms_tok",JSON.stringify(t))},b.token);
 await pg.goto("http://localhost:8798/");await pg.waitForTimeout(3500);
 await pg.evaluate(()=>dispatchEvent(new CustomEvent("gm:invite",{detail:{reason:"free_limit"}})));await pg.waitForTimeout(1500);
 await pg.screenshot({path:SHOTS+`/davet-sinir-${name}.png`});
 const ov=await pg.evaluate(()=>document.documentElement.scrollWidth-innerWidth);ok(ov<=0,name+" yatay taşma yok");ok(await pg.getByText("Ücretsiz plan doldu").count()>0,name+" sınır penceresi açıldı");
 await ctx.close();
}
// register page with ref
const ctx=await browser.newContext({viewport:{width:390,height:844}});await route(ctx);const pg=await ctx.newPage();
await pg.goto("http://localhost:8798/?ref="+inviter.id);await pg.waitForTimeout(3000);
await pg.locator(".gm8-login").first().click();await pg.waitForTimeout(1500);
void(await pg.evaluate(()=>localStorage.getItem("gms_ref")),await pg.evaluate(()=>[...document.scripts].map(s=>s.src).filter(s=>s.includes("welcome")).join()));const txt=await pg.evaluate(()=>document.body.innerText);ok(/Davetle geldin/.test(txt),"kayıt ekranı davet hediyesini gösterir");
await pg.screenshot({path:SHOTS+"/davetle-kayit-390.png"});
const dlg=pg.locator("dialog.gm-welcome-gate");await dlg.locator('input[type=email]').fill("qr@test.tr");await dlg.locator('input[type=password]').fill("parola1234");const cb=dlg.locator('input[type=checkbox]');if(await cb.count())await cb.first().check();await dlg.locator('button[type=submit]').click();await pg.waitForTimeout(2500);
const {DatabaseSync}=await import("node:sqlite");const db=new DatabaseSync(SP+"/e2e.db");const row=db.prepare("SELECT ref_by=? r,credits FROM users WHERE email='qr@test.tr'").get(inviter.id);ok(row&&row.r===1&&row.credits===20,"arayüzden kayıt davetçiye bağlandı, 20 kredi");
await browser.close();srv.kill();st.close();fs.rmSync(SP,{recursive:true,force:true});
