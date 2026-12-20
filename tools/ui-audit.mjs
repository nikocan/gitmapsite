// Arayüz denetimi (v6.3): tüm bölümleri ziyaretçi, kullanıcı ve yönetici olarak masaüstü ve telefonda gezer;
// taşma, sayfa hatası, etiketsiz alan, adsız düğme, küçük dokunma alanı ve kontrastı ölçer, ekran görüntüsü alır.
// Kullanım: node tools/ui-audit.mjs [çıktı klasörü]
// Core agent'a göndermek için: CORE_REPORT_URL=https://api.gitmapp.com CORE_REPORT_TOKEN=<yönetici oturum anahtarı> node tools/ui-audit.mjs
import http from "node:http"; import crypto from "node:crypto";
import { spawn, execFileSync } from "node:child_process"; import { once } from "node:events";
import { mkdtempSync, readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os"; import { join, extname, normalize } from "node:path"; import { createRequire } from "node:module";
const require = createRequire(import.meta.url); const { chromium } = require("playwright");
import { fileURLToPath } from "node:url";
const ROOT = process.env.UI_AUDIT_ROOT || fileURLToPath(new URL("../", import.meta.url)); const OUT = process.argv[2] || join(tmpdir(), "gitmapp-ui-audit"); mkdirSync(OUT,{recursive:true});
const MIME = { ".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".png":"image/png",".svg":"image/svg+xml",".json":"application/json",".webp":"image/webp",".mp4":"video/mp4",".jpg":"image/jpeg",".vtt":"text/vtt",".webmanifest":"application/manifest+json" };
const listen = async (s, port=0) => { s.listen(port,"127.0.0.1"); await once(s,"listening"); return s.address().port; };
const freePort = async () => { const s=http.createServer(); const p=await listen(s); s.close(); await once(s,"close"); return p; };
const aiSrv = http.createServer(async (q,r)=>{ for await (const c of q); r.writeHead(200,{"Content-Type":"application/json"}); r.end(JSON.stringify(q.url.endsWith("/models")?{data:[{id:"gpt-5.4"},{id:"gpt-5.4-mini"}]}:{model:"gpt-5.4",choices:[{message:{role:"assistant",content:"tamam"},finish_reason:"stop"}],usage:{prompt_tokens:3,completion_tokens:2,total_tokens:5}})); });
const aiBase="http://127.0.0.1:"+await listen(aiSrv)+"/v1";
const dir=mkdtempSync(join(tmpdir(),"gm-audit-")); const apiPort=await freePort(), webPort=await freePort();
const apiBase="http://127.0.0.1:"+apiPort, webBase="http://127.0.0.1:"+webPort;
const env={...process.env,PORT:String(apiPort),DB_PATH:join(dir,"db"),FIGMA_DIR:join(dir,"figma"),NODE_ENV:"test",TEST_OPENAI_BASE:aiBase,OPENAI_API_KEY:"local-ui-test-key-12345",AI_BASE:"",AI_KEY:"",AI_MODEL:"gpt-5.4",AI_MODELS:"",AI_FALLBACKS:"",COPILOT_MODEL:"",HELPER_MODEL:"",VISION_MODEL:"",AI_PROFILE_AUTO:"0",DOT_POLL_MS:"0",AUTO_RATES:"0",SECRET:crypto.randomBytes(32).toString("hex"),ADMIN_EMAIL:"y@gitmapp.test",SITE_URL:webBase,CORS_EXTRA:webBase,API_URL:apiBase,GITHUB_CLIENT_ID:"",GOOGLE_CLIENT_ID:"",SIGNUP_CREDITS:"50"};
const adminPw=execFileSync(process.execPath,[join(ROOT,"server/server.mjs"),"create-admin"],{env,encoding:"utf8"}).match(/Şifre: (\S+)/)[1];
const api=spawn(process.execPath,[join(ROOT,"server/server.mjs")],{env,stdio:["ignore","pipe","ignore"]}); await once(api.stdout,"data");
const web=http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,"http://x").pathname); if(p==="/config.js"){res.writeHead(200,{"Content-Type":"text/javascript"});return res.end(`window.GMS_CONFIG={api:${JSON.stringify(apiBase)}};`);} if(p==="/sw.js"){res.writeHead(404);return res.end();} if(p.endsWith("/"))p+="index.html"; const f=normalize(join(ROOT,p)); if(!f.startsWith(ROOT)||!existsSync(f)){res.writeHead(404);return res.end();} res.writeHead(200,{"Content-Type":MIME[extname(f)]||"application/octet-stream"}); res.end(readFileSync(f));});
await listen(web,webPort);
const post=async(path,body)=>(await fetch(apiBase+"/api/"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})).json();
const userTok=(await post("auth/register",{email:"kafe@gitmapp.test",password:"uzun-bir-sifre-1"})).token;
const adminTok=(await post("auth/login",{email:"y@gitmapp.test",password:adminPw})).token;
const src=readFileSync(join(ROOT,"index.html"),"utf8");
const CUST=JSON.parse(src.match(/const CUST=(\[[^\]]*\])/)[1]); const ADMIN=JSON.parse(src.match(/ADMIN=(\[[^\]]*\])/)[1]);
const wanted=process.env.UI_AUDIT_VIEWS?.split(",");
const routes=[["anon","ana"],["anon","studio"],...CUST.map(v=>["user",v]),...ADMIN.map(v=>["admin",v])].filter(([,view])=>!wanted||wanted.includes(view));
const browser=await chromium.launch({executablePath:process.env.UI_AUDIT_CHROMIUM}); const report=[];
const CHECK=()=>{const out={};const vis=e=>{const r=e.getBoundingClientRect();const s=getComputedStyle(e);const d=e.closest("details:not([open])");if(d&&!e.closest("summary"))return false;return r.width>0&&r.height>0&&s.visibility!=="hidden"&&s.display!=="none"};
 out.hOverflow=document.documentElement.scrollWidth-innerWidth;
 const name=e=>(e.getAttribute("aria-label")||e.getAttribute("title")||e.innerText||e.getAttribute("aria-labelledby")||"").trim();
 const ctrls=[...document.querySelectorAll("button,a[href],[role=button],input,select,textarea")].filter(vis);
 out.controls=ctrls.length;
 out.unnamed=ctrls.filter(e=>!["INPUT","SELECT","TEXTAREA"].includes(e.tagName)&&!name(e)&&!e.querySelector("img[alt]:not([alt=''])")).map(e=>e.outerHTML.slice(0,140)).slice(0,8);
 out.unnamedCount=ctrls.filter(e=>!["INPUT","SELECT","TEXTAREA"].includes(e.tagName)&&!name(e)&&!e.querySelector("img[alt]:not([alt=''])")).length;
 out.unlabeledInputs=ctrls.filter(e=>["INPUT","SELECT","TEXTAREA"].includes(e.tagName)&&e.type!=="hidden"&&!e.getAttribute("aria-label")&&!e.labels?.length&&!e.getAttribute("title")).map(e=>(e.placeholder||e.name||e.type)).slice(0,8);
 // v6.9: kesik (görünür alanın %90'ından azı ekranda ya da taşmayı gizleyen bir kutunun içinde), örtülen (merkezinde başka öğe var), kısaltılmış etiket
 const lbl=e=>(e.getAttribute("aria-label")||e.innerText||e.getAttribute("title")||e.className||e.tagName).toString().trim().replace(/\s+/g," ").slice(0,40);
 const fixedish=e=>{for(let a=e;a&&a!==document.body;a=a.parentElement){const p=getComputedStyle(a).position;if(p==="fixed"||p==="sticky")return true}return false};
 // ekran kenarı yalnız sabit/yapışkan öğeleri keser (normal içerik kaydırılınca görünür); yatay kenar her zaman sayılır
 const clipRect=e=>{let r=e.getBoundingClientRect(),fx=fixedish(e),x1=Math.max(r.left,0),y1=fx?Math.max(r.top,0):r.top,x2=Math.min(r.right,innerWidth),y2=fx?Math.min(r.bottom,innerHeight):r.bottom;for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const cs=getComputedStyle(a);if(/hidden|clip/.test(cs.overflowX+cs.overflowY)){const q=a.getBoundingClientRect();x1=Math.max(x1,q.left);y1=Math.max(y1,q.top);x2=Math.min(x2,q.right);y2=Math.min(y2,q.bottom)}if(cs.position==="fixed")break}return Math.max(0,x2-x1)*Math.max(0,y2-y1)/Math.max(1,r.width*r.height)};
 const inScroll=e=>{for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const cs=getComputedStyle(a);if(/auto|scroll/.test(cs.overflowX+cs.overflowY)&&(a.scrollHeight>a.clientHeight+2||a.scrollWidth>a.clientWidth+2))return true}return false};
 const pool=[...document.querySelectorAll("button,a[href],[role=button],input:not([type=hidden]),select,textarea,.logo,h1")].filter(vis);
 out.clipped=pool.filter(e=>{const r=e.getBoundingClientRect();if(r.width<4||r.height<4)return false;const v=clipRect(e);if(v>=.9)return false;const onScreenPart=r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;if(!onScreenPart)return false;if(inScroll(e))return false;return v>0}).map(e=>lbl(e)+" ("+Math.round(clipRect(e)*100)+"%)").slice(0,10);
 // kaydırma kutusunun görünen alanı dışındaki (kaydırınca görünecek) öğeler örtülmüş sayılmaz; sabit çubuğun altındaki içerik, sayfa daha aşağı kayabiliyorsa sayılmaz
 const inView=e=>{const r=e.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const cs=getComputedStyle(a);if(/auto|scroll|hidden|clip/.test(cs.overflowX+cs.overflowY)){const q=a.getBoundingClientRect();if(cx<q.left||cx>q.right||cy<q.top||cy>q.bottom)return false}}return true};
 const canScrollPast=(t,e)=>{let f=t;while(f&&f!==document.body&&getComputedStyle(f).position!=="fixed"&&getComputedStyle(f).position!=="sticky")f=f.parentElement;if(!f||f===document.body)return false;for(let a=e.parentElement;a;a=a.parentElement){const sc=a===document.documentElement||a===document.body?document.scrollingElement:a;const cs=getComputedStyle(a);if(sc===document.scrollingElement||/auto|scroll/.test(cs.overflowY)){if(sc.scrollHeight-sc.clientHeight-sc.scrollTop>f.getBoundingClientRect().height-2)return true}if(a===document.documentElement)break}return false};
 out.covered=pool.filter(e=>{const r=e.getBoundingClientRect();if(r.width<8||r.height<8)return false;const cx=r.left+r.width/2,cy=r.top+r.height/2;if(cx<0||cy<0||cx>innerWidth||cy>innerHeight)return false;if(!inView(e))return false;const t=document.elementFromPoint(cx,cy);if(!t||e.contains(t)||t.contains(e))return false;if(t.closest("dialog[open],[role=dialog],.drawer,.toast,.smenu,.ccpop,.amenu"))return false;if(!t.closest("button,a,[role=button],input"))return false;return !canScrollPast(t,e)}).map(e=>{const r=e.getBoundingClientRect();const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return lbl(e)+" ← "+lbl(t.closest("button,a,[role=button],input"))}).slice(0,10);
 out.truncated=pool.filter(e=>{if(!/BUTTON|A/.test(e.tagName))return false;const t=[e,...e.querySelectorAll("span,b")].find(x=>getComputedStyle(x).textOverflow==="ellipsis"&&x.scrollWidth>x.clientWidth+1);return !!t}).map(lbl).slice(0,10);
 const small=innerWidth<500?ctrls.filter(e=>{const r=e.getBoundingClientRect();return (r.width<35.5||r.height<35.5)&&e.tagName!=="INPUT"}):[];
 out.small=innerWidth<500?small.length:null;
 out.smallTargets=small.map(e=>{const r=e.getBoundingClientRect();return {label:lbl(e),tag:e.tagName,width:r.width,height:r.height,x:r.x,y:r.y,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,180),ancestors:[e,e.parentElement,e.parentElement?.parentElement].map(a=>a&&({tag:a.tagName,class:a.className,display:getComputedStyle(a).display,visibility:getComputedStyle(a).visibility,opacity:getComputedStyle(a).opacity,overflow:getComputedStyle(a).overflow,rect:a.getBoundingClientRect().toJSON()})),html:e.outerHTML.slice(0,400)}});
 out.imgNoAlt=[...document.images].filter(i=>vis(i)&&!i.hasAttribute("alt")).length;
 const lum=c=>{const m=c.match(/[\d.]+/g);if(!m)return null;const [r,g,b]=m.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return {L:.2126*r+.7152*g+.0722*b,a:m[3]===undefined?1:+m[3]}};
 const bgOf=e=>{while(e){const c=getComputedStyle(e).backgroundColor;const l=lum(c);if(l&&l.a>.9)return l.L;e=e.parentElement}return lum("rgb(10,10,10)").L};
 const low=[];for(const e of document.querySelectorAll("body *")){if(!vis(e))continue;const t=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).map(n=>n.textContent.trim()).join(" ");if(!t)continue;const s=getComputedStyle(e);const f=lum(s.color);if(!f||f.a<.5||+s.opacity<.5)continue;const b=bgOf(e);const cr=(Math.max(f.L,b)+.05)/(Math.min(f.L,b)+.05);const big=parseFloat(s.fontSize)>=24||(parseFloat(s.fontSize)>=18.6&&+s.fontWeight>=700);if(cr<(big?3:4.5)&&!e.closest("[disabled],:disabled,iframe"))low.push(`${cr.toFixed(2)} ${parseFloat(s.fontSize)}px "${t.slice(0,40)}"`)}
 out.lowContrastCount=low.length;out.lowContrast=[...new Set(low)].slice(0,8);
 const main=document.querySelector("main,.main")||document.body;out.h1=[...document.querySelectorAll("h1")].filter(vis).map(h=>h.innerText.trim()).slice(0,3);
 out.text=(main.innerText||"").replace(/\s+/g," ").slice(0,600);
 out.loading=/Yükleniyor|yükleniyor…/.test(main.innerText||"");
 out.fontSizes=[...new Set([...document.querySelectorAll("body *")].filter(e=>vis(e)&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())).map(e=>getComputedStyle(e).fontSize))].length;
 // v9.52.2: sıkışmış giriş alanı, kesik sekme, örtülen pencere ve yüzen öğe çakışmaları
 out.squishedInputs=ctrls.filter(e=>e.tagName==="INPUT"&&!/^(hidden|checkbox|radio|color|range)$/i.test(e.type||"")&&e.getBoundingClientRect().width<110).map(e=>`${e.getAttribute("aria-label")||e.placeholder||e.name||e.type} (${Math.round(e.getBoundingClientRect().width)}px)`).slice(0,10);
 out.tabClipped=[...document.querySelectorAll("[role=tab]")].filter(vis).filter(e=>{
  const r=e.getBoundingClientRect();
  const list=e.closest("[role=tablist]");
  const overList=list?r.right>list.getBoundingClientRect().right+2:false;
  const selfClip=e.scrollWidth>e.clientWidth+2||[...e.querySelectorAll("span,b")].some(x=>vis(x)&&x.scrollWidth>x.clientWidth+2);
  return overList||selfClip;
 }).map(lbl).slice(0,10);
 const openModals=[...document.querySelectorAll('.ag-disc-modal,.ag-award-modal,dialog[open],[role="dialog"][aria-modal="true"]')].filter(vis);
 out.modalOccluded=openModals.filter(m=>{
  const scope=m.closest(".ag-disc-modal-bg,.ag-award-modal-bg")||m;
  const r=m.getBoundingClientRect();
  if(r.width<40||r.height<40)return false;
  const y=Math.max(1,Math.min(innerHeight-1,r.top+Math.min(20,r.height/4)));
  const xs=[r.left+16,r.left+r.width/2,r.right-16].map(x=>Math.max(1,Math.min(innerWidth-1,x)));
  return xs.some(x=>{const hit=document.elementFromPoint(x,y);return hit&&!scope.contains(hit)&&!hit.contains(scope);});
 }).map(lbl).slice(0,8);
 const floats=[...document.querySelectorAll(".gm-dot-mini-orb,.gm-dot-mini-call-controls")].filter(vis);
 const overlaps=[];
 for(const fl of floats){
  const fr=fl.getBoundingClientRect();
  const targets=[...document.querySelectorAll('button,a[href],input:not([type="hidden"]),.ag-disc-modal,.ag-award-modal,dialog[open],[role="dialog"][aria-modal="true"]')].filter(el=>vis(el)&&!el.closest(".gm-dot-orb-wrap"));
  for(const el of targets){
   const tr=el.getBoundingClientRect();
   const hit=fr.left<tr.right-2&&fr.right>tr.left+2&&fr.top<tr.bottom-2&&fr.bottom>tr.top+2;
   if(hit){overlaps.push(`${lbl(fl)} × ${lbl(el)}`);if(overlaps.length>=10)break;}
  }
  if(overlaps.length>=10)break;
 }
 out.floatingOverlap=overlaps;
 return out};
// v6.9: cihazlar UI_AUDIT_DEVICES ile seçilir (ör. "d,m"); varsayılan: masaüstü, iPad yatay/dikey, iPhone, küçük Android
const DEVICES={d:[1440,900,false],ipad:[1366,1024,true],ipadp:[834,1194,true],m:[390,844,true],s:[360,740,true]};
const DEV=(process.env.UI_AUDIT_DEVICES||"d,ipad,ipadp,m,s").split(",").filter(k=>DEVICES[k]);
for(const tag of DEV){const [w,h,touch]=DEVICES[tag];
 for(const role of ["anon","user","admin"]){
  const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,isMobile:touch&&w<500,hasTouch:touch});
  if(process.env.UI_AUDIT_CDN_DIR)await ctx.route("https://unpkg.com/**",route=>{
   const name=new URL(route.request().url()).pathname.split("/").pop();
   return ["react.production.min.js","react-dom.production.min.js","htm.umd.js"].includes(name)?route.fulfill({path:join(process.env.UI_AUDIT_CDN_DIR,name)}):route.abort();
  });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com|api\.gitmapp\.com/,r=>r.abort());
  const p=await ctx.newPage(); const errs=[]; p.on("pageerror",e=>errs.push("pageerror: "+e.message)); p.on("console",m=>{if(m.type()==="error")errs.push(m.text().slice(0,200))});
  await p.goto(webBase+"/#ana"); const tok=role==="user"?userTok:role==="admin"?adminTok:null;
  await p.evaluate(t=>{for(const [k,v] of Object.entries({...(t?{tok:t}:{}),seenVer:"999",nrSeen:true,vbarOff:true,installSnooze:9e15,tourDone:true}))localStorage.setItem("gms_"+k,JSON.stringify(v))},tok);
  for(const [r,v] of routes.filter(x=>x[0]===role)){
   errs.length=0; await p.goto(webBase+"/#"+v); await p.reload(); await p.waitForTimeout(2200);
   await p.addStyleTag({content:"*,*::before,*::after{animation:none!important;transition:none!important}"}).catch(()=>{});
   const res=await p.evaluate(CHECK).catch(e=>({err:String(e)}));
   const file=`${v}-${role}-${tag}.png`; await p.screenshot({path:join(OUT,file)});
   report.push({view:v,role,size:tag,errors:[...new Set(errs)].slice(0,6),...res,shot:file});
   process.stdout.write(".");
  }
  if(role==="user"&&["d","ipad","m"].includes(tag)){
   // Etkileşimli senaryo 1: Web Yakalama yan paneli
   errs.length=0; await p.goto(webBase+"/#ana"); await p.reload(); await p.waitForTimeout(1800);
   await p.evaluate(()=>window.dispatchEvent(new CustomEvent("gm:magic-panel",{detail:{tab:"web",open:true}})));
   await p.waitForTimeout(900);
   const webRes=await p.evaluate(CHECK).catch(e=>({err:String(e)}));
   const webShot=`interactive-web-panel-${tag}.png`; await p.screenshot({path:join(OUT,webShot)});
   report.push({view:"interactive-web-panel",role,size:tag,errors:[...new Set(errs)].slice(0,6),...webRes,shot:webShot});
   process.stdout.write("W");
   // Etkileşimli senaryo 2: Keşfet Canlı Dene modalı (Masaüstü & Mobil)
   errs.length=0; await p.goto(webBase+"/#magaza"); await p.reload(); await p.waitForTimeout(1800);
   const tryBtn=p.getByRole("button",{name:/Canlı Dene/i}).first();
   if(await tryBtn.count().catch(()=>0)){
    await tryBtn.click().catch(()=>{}); await p.waitForTimeout(600);
    const mdRes=await p.evaluate(CHECK).catch(e=>({err:String(e)}));
    const mdShot=`interactive-canli-dene-desktop-${tag}.png`; await p.screenshot({path:join(OUT,mdShot)});
    report.push({view:"interactive-canli-dene-desktop",role,size:tag,errors:[...new Set(errs)].slice(0,6),...mdRes,shot:mdShot});
    const mobBtn=p.locator(".ag-disc-modal-ctrls button",{hasText:/^Mobil$/i}).first();
    if(await mobBtn.count().catch(()=>0)){
     await mobBtn.click().catch(()=>{}); await p.waitForTimeout(450);
     const mmRes=await p.evaluate(CHECK).catch(e=>({err:String(e)}));
     const mmShot=`interactive-canli-dene-mobile-${tag}.png`; await p.screenshot({path:join(OUT,mmShot)});
     report.push({view:"interactive-canli-dene-mobile",role,size:tag,errors:[...new Set(errs)].slice(0,6),...mmRes,shot:mmShot});
    }
    process.stdout.write("M");
   }
  }
  await ctx.close();}}
writeFileSync(join(OUT,"report.json"),JSON.stringify(report,null,1));
// Core agent'a gönderilecek özet: sayfa × ekran başına somut bulgular
const items=[]; const add=(x,key,title,detail,level="orta")=>items.push({key:`${x.view}-${x.size}-${key}`,title:`${x.h1?.[0]||x.view} (${({d:"masaüstü",ipad:"iPad yatay",ipadp:"iPad dikey",m:"telefon",s:"küçük telefon"})[x.size]||x.size}): ${title}`,detail,level,view:x.view,shot:x.shot});
for(const x of report){
 if(x.hOverflow>0)add(x,"overflow",`yatay taşma ${x.hOverflow}px`,"Sayfa ekrandan geniş; yatay kaydırma çıkıyor.","yuksek");
 const pe=x.errors.filter(e=>e.startsWith("pageerror"));if(pe.length)add(x,"error","sayfa hatası",pe.join(" | ").slice(0,600),"yuksek");
 if(x.unlabeledInputs?.length)add(x,"inputs",`${x.unlabeledInputs.length} etiketsiz alan`,"Ekran okuyucu adı olmayan alanlar: "+x.unlabeledInputs.join(", "));
 if((x.size==="m"||x.size==="s")&&x.small>=10)add(x,"tap",`${x.small} küçük dokunma alanı`,"36px'ten küçük düğme ya da bağlantılar telefonda zor dokunuluyor.","bilgi");
 if(x.clipped?.length)add(x,"clip",`${x.clipped.length} kesik öğe`,"Ekrandan ya da kutusundan taşan, kısmen görünen öğeler: "+x.clipped.join(", "),"orta");
 if(x.covered?.length)add(x,"cover",`${x.covered.length} öğenin üstüne başka öğe binmiş`,"Dokunulamayan öğeler (← üstündeki): "+x.covered.join(", "),"yuksek");
 if(x.squishedInputs?.length)add(x,"squished-input",`${x.squishedInputs.length} sıkışmış giriş alanı`,"110px altına düşen giriş alanları: "+x.squishedInputs.join(", "),"yuksek");
 if(x.tabClipped?.length)add(x,"tab-clip",`${x.tabClipped.length} kesik sekme`,"Sekme çubuğunda veya kendi içinde taşan sekmeler: "+x.tabClipped.join(", "),"yuksek");
 if(x.modalOccluded?.length)add(x,"modal-occluded",`${x.modalOccluded.length} örtülen pencere`,"Üst başlığı başka öğe altında kalan pencereler: "+x.modalOccluded.join(", "),"yuksek");
 if(x.floatingOverlap?.length)add(x,"floating-overlap",`${x.floatingOverlap.length} yüzen öğe çakışması`,"Yüzen Oti/ses kontrolü ile kesişen öğeler: "+x.floatingOverlap.join(", "),"yuksek");
}
writeFileSync(join(OUT,"core-items.json"),JSON.stringify(items,null,1));
console.log("\nbulgu:",items.length);
if(process.env.CORE_REPORT_URL&&process.env.CORE_REPORT_TOKEN){
 const r=await fetch(process.env.CORE_REPORT_URL.replace(/\/$/,"")+"/api/admin/core/ingest",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.CORE_REPORT_TOKEN},body:JSON.stringify({source:"ui",items})});
 console.log("Core agent'a gönderildi:",r.status,await r.text());
 // v6.14: sorun bulunan ekranların görüntüleri Ajan filosuna gider (merkeze bağlıysa oradan merkeze iletilir)
 const flagged=[...new Set(items.map(i=>i.shot).filter(Boolean))].map(f=>({f,b:readFileSync(join(OUT,f))})).filter(x=>x.b.length<=700*1024).slice(0,6);
 if(flagged.length){const s=await fetch(process.env.CORE_REPORT_URL.replace(/\/$/,"")+"/api/admin/fleet/shots",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.CORE_REPORT_TOKEN},body:JSON.stringify({shots:flagged.map(x=>({title:"Arayüz denetimi: "+x.f.replace(/\.png$/,""),mime:"image/png",data:x.b.toString("base64")}))})});console.log("Ajan filosuna ekran görüntüsü:",s.status)}
}
await browser.close(); api.kill(); web.close(); aiSrv.close(); console.log("\ndone",report.length);
