import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
async function fixture(t, extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-admin-"));
  const env = { ...process.env, PORT:"0", DB_PATH:join(dir,"db"), ADMIN_EMAIL:"owner@example.test",
    SECRET:randomBytes(32).toString("hex"), GITHUB_CLIENT_ID:"", GOOGLE_CLIENT_ID:"", ...extra };
  const cli = command => execFileSync(process.execPath,[server,command],{env,encoding:"utf8"});
  const password = cli("create-admin").match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath,[server],{env,stdio:["ignore","pipe","inherit"]});
  t.after(async () => {
    if (child.exitCode===null && child.signalCode===null) { const end=once(child,"exit"); child.kill(); await end; }
    rmSync(dir,{recursive:true,force:true});
  });
  const ready = await Promise.race([
    once(child.stdout,"data").then(([buffer])=>buffer.toString()),
    once(child,"exit").then(()=>{throw new Error("API başlamadı");})
  ]);
  const port=ready.match(/API :(\d+)/)[1];
  async function request(method,path,body,token) {
    const response=await fetch("http://127.0.0.1:"+port+"/api/"+path,{method,
      headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},
      body:body?JSON.stringify(body):undefined});
    return {status:response.status,...await response.json()};
  }
  const login = pw => request("POST","auth/login",{email:env.ADMIN_EMAIL,password:pw});
  const admin=await login(password);
  assert.equal(admin.user.admin,true);
  const member=await request("POST","auth/register",{email:"customer@example.test",password:randomBytes(16).toString("hex"),name:"Müşteri"});
  return {request,admin:admin.token,member,login,cli,password,base:"http://127.0.0.1:"+port};
}

test("admin routes require a verified manager, provisioning is repeatable and a password reset ends older sessions", async t => {
  const {request,admin,member,login,cli,password}=await fixture(t);
  for(const path of ["admin/overview","admin/users","admin/projects","admin/orders","admin/radar","admin/ai-check"]){
    assert.equal((await request("GET",path)).status,401);
    assert.equal((await request("GET",path,null,member.token)).status,403);
    assert.equal((await request("GET",path,null,admin)).status,200);
  }
  assert.equal((await request("POST","admin/credits",{email:member.user.email,amount:1},member.token)).status,403);
  assert.doesNotMatch(cli("create-admin"),/Şifre:/);
  assert.equal((await login(password)).status,200);
  const next=cli("reset-admin").match(/Şifre: (\S+)/)[1];
  assert.equal((await login(password)).status,401);
  assert.equal((await request("GET","admin/overview",null,admin)).status,401);
  assert.equal((await login(next)).user.admin,true);
});

test("manager directories, credit ledger, order data and shared settings stay consistent",async t=>{
  const {request,admin,member}=await fixture(t);
  const managed=(method,path,body)=>request(method,"admin/"+path,body,admin);
  const project=await request("POST","apps",{title:"Test Takvimi",html:"<h1>Takvim</h1>"},member.token);
  assert.equal((await managed("GET","projects?q=Takvim")).rows[0].owner,member.user.email);
  assert.equal((await managed("GET","users?q=customer")).total,1);
  assert.equal((await managed("GET","overview")).stats.projects,1);
  const edit="projects/"+project.app.id;
  assert.equal((await managed("PATCH",edit,{listed:true})).status,409);
  await request("POST","apps/"+project.app.id+"/publish",{slug:"takvim"},member.token);
  assert.equal((await request("PATCH","admin/"+edit,{listed:true},member.token)).status,403);
  assert.equal((await managed("PATCH",edit,{listed:true})).status,200);
  const published=await managed("GET","projects?status=published");
  assert.equal(published.rows[0].listed,1);
  assert.equal((await managed("GET","projects?status=draft")).total,0);
  assert.equal((await managed("PATCH",edit,{listed:false})).status,200);
  assert.equal((await managed("GET","projects?status=published")).rows[0].status,"published");
  const credit={email:member.user.email,amount:5,reason:"Yükleme"};
  assert.equal((await managed("POST","credits",{...credit,reason:"a".repeat(121)})).status,400);
  assert.equal((await managed("POST","credits",credit)).credits,member.user.credits+5);
  assert.equal((await managed("GET","users?q=customer")).rows[0].credits,member.user.credits+5);
  const id="GM-TEST0001";
  await request("POST","orders",{id,name:"Ekip",email:member.user.email,total:120,monthly:10});
  assert.deepEqual((await managed("GET","orders?page=1&q=TEST")).orders[0].ai,[]);
  assert.equal((await managed("PATCH","orders/"+id,{status:"Test",live:"https://example.test/app"})).order.status,"Test");
  assert.equal((await managed("GET","orders?page=1")).stats.revenue,120);
  assert.equal((await managed("PATCH","orders/"+id,{live:"geçersiz"})).status,400);
  assert.equal((await managed("PATCH","orders/"+id,{status:"İptal"})).order.live,"https://example.test/app");
  assert.equal((await managed("GET","orders?page=1")).stats.revenue,0);
  assert.equal((await managed("DELETE","orders/"+id)).status,200);
  assert.equal((await managed("PATCH","orders/"+id,{status:"Test"})).status,404);
  const business={whatsapp:"905321234567",hostingerRef:"https://example.test/partner"};
  assert.equal((await request("PATCH","admin/settings",{business},member.token)).status,403);
  assert.equal((await managed("PATCH","settings",{business})).status,200);
  const prices={site:3000,is:5000,platform:8000,mobil:1200,bakim:150,ai:55,hosting:65};
  assert.equal((await managed("PATCH","settings",{prices})).status,200);
  const settings=await request("GET","settings");
  assert.deepEqual(settings,{status:200,business,prices,templatePricing:{rates:null,estimates:{}}});
});

test("optional profile fields can be saved and cleared", async t => {
  const {request,member}=await fixture(t);
  const save=body=>request("PATCH","me/profile",body,member.token);

  const updated=await save({nickname:"Mete",instructions:""});
  assert.equal(updated.status,200);
  assert.equal(updated.user.nickname,"Mete");
  assert.equal(updated.user.instructions,"");

  const instructions=await save({nickname:"",instructions:"  Kısa yanıtlar yaz.  "});
  assert.equal(instructions.status,200);
  assert.equal(instructions.user.nickname,"");
  assert.equal(instructions.user.instructions,"Kısa yanıtlar yaz.");

  const cleared=await save({instructions:""});
  assert.equal(cleared.status,200);
  assert.equal(cleared.user.instructions,"");
});

test("manager cost ledger validates tariffs and updates an integration without double counting", async t=>{
  const {request,admin,member}=await fixture(t);
  const report="admin/costs?month=2026-11";
  assert.equal((await request("GET",report,null,member.token)).status,403);
  const line={month:"2026-11",name:"SMS",quantity:100,unit:.45};
  for(const quantity of [30,100])assert.equal((await request("PUT","admin/costs/integration",{...line,quantity},admin)).status,200);
  assert.equal((await request("PUT","admin/costs/rate",{model:"demo",input:-1,output:2,cached:0},admin)).status,400);
  assert.equal((await request("PUT","admin/costs/settings",{pack_size:0,pack_price:20},admin)).status,400);
  assert.equal((await request("PUT","admin/costs/settings",{budget:100,weekly:681.05,balance:24.23},admin)).status,200);
  const summary=await request("GET",report,null,admin);
  assert.equal(summary.total,45);
  assert.equal(summary.settings.balance,24.23);
  assert.equal(summary.integrations.length,1);
  assert.equal((await request("GET","admin/costs?month=2026-12",null,admin)).total,0);
});

test("yapay zekâ sağlayıcıları panelden yönetilir: yalnızca yönetici, anahtar gizli kalır, anında geçerli, sıfırlanabilir", async t => {
  const {request,admin,member}=await fixture(t);
  assert.equal((await request("GET","admin/ai",null,member.token)).status,403);
  const st=await request("GET","admin/ai",null,admin);
  assert.equal(st.status,200);
  assert.ok(st.fields.find(f=>f.name==="OPENROUTER_API_KEY"));
  const key="sk-or-v1-"+randomBytes(16).toString("hex");
  const saved=await request("PUT","admin/ai",{name:"OPENROUTER_API_KEY",value:key},admin);
  const f=saved.fields.find(x=>x.name==="OPENROUTER_API_KEY");
  assert.equal(f.source,"panel"); assert.equal(f.value,null); assert.equal(f.last4,key.slice(-4));
  assert.doesNotMatch(JSON.stringify(saved),new RegExp(key));
  assert.deepEqual(saved.fallbacks,[]);
  await request("PUT","admin/ai",{name:"AI_FALLBACKS",value:"openrouter"},admin);
  const health=await request("GET","health");
  assert.deepEqual(health.aiFallbacks,["openrouter"]);
  assert.equal((await request("PUT","admin/ai",{name:"OPENROUTER_API_KEY",value:"bozuk anahtar"},admin)).status,400);
  assert.equal((await request("PUT","admin/ai",{name:"AI_BASE",value:"http://insecure"},admin)).status,400);
  assert.equal((await request("PUT","admin/ai",{name:"BASKA",value:"x"},admin)).status,400);
  const reset=await request("PUT","admin/ai",{name:"OPENROUTER_API_KEY",value:""},admin);
  assert.notEqual(reset.fields.find(x=>x.name==="OPENROUTER_API_KEY").source,"panel");
});

import http from "node:http";
async function fakeOpenRouter() {
  const s = http.createServer(async (req, res) => { for await (const _ of req); res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(req.url.endsWith("/models") ? { data: [{ id: "anthropic/claude-sonnet-4.5" }, { id: "anthropic/claude-opus-4.5" }, { id: "google/gemini-2.5-flash" }, { id: "openai/gpt-5.2" }] } : { choices: [{ message: { content: "OK" } }] })); });
  s.listen(0, "127.0.0.1"); await once(s, "listening"); return { base: "http://127.0.0.1:" + s.address().port, close: () => s.close() };
}
test("tek tıkla OpenRouter ana, Hostinger yedek; yöneticinin kendi anahtarı yedeğe aktarılır", async t => {
  const or = await fakeOpenRouter(); t.after(() => or.close());
  const {request,admin}=await fixture(t,{AI_BASE:"https://router.hostinger.com/v1",AI_KEY:"hostinger-key-0123456789",AI_MODELS:"claude-sonnet-4.5",TEST_PROVIDER_BASE:or.base,TEST_PRIMARY_IS_HOSTINGER:"1",OPENROUTER_API_KEY:"",ANTHROPIC_API_KEY:"",OPENAI_API_KEY:"",GEMINI_API_KEY:"",DEEPSEEK_API_KEY:"",AI_FALLBACKS:""});
  await request("PUT","admin/ai",{name:"OPENROUTER_API_KEY",value:"sk-or-v1-0123456789abcdef"},admin);
  const sw=await request("POST","admin/ai/openrouter-primary",null,admin);
  assert.equal(sw.status,200,JSON.stringify(sw));
  const val=n=>sw.fields.find(f=>f.name===n);
  assert.equal(val("AI_BASE").value,"https://openrouter.ai/api/v1");
  assert.match(val("AI_MODELS").value,/anthropic\/claude-sonnet-4\.5/);
  assert.equal(val("AI_MODEL").value,"anthropic/claude-sonnet-4.5");
  assert.equal(val("HOSTINGER_AI_KEY").last4,"6789");
  assert.equal(sw.fallbacks[0],"hostinger");
  assert.ok(!sw.fallbacks.includes("openrouter"), "ana sağlayıcı kendi yedeği olmamalı");
  // yöneticinin Hesabım › API anahtarlarım'daki Anthropic anahtarı sunucu yedeğine aktarılır
  assert.equal((await request("PUT","keys/anthropic",{key:"sk-ant-0123456789abcdef0123"},admin)).status,200);
  const st=await request("GET","admin/ai",null,admin);
  assert.deepEqual(st.byok.map(b=>b.provider),["anthropic"]);
  const imp=await request("POST","admin/ai/import-byok",{provider:"anthropic"},admin);
  assert.equal(imp.fields.find(f=>f.name==="ANTHROPIC_API_KEY").last4,"0123");
  assert.ok(imp.fallbacks.includes("anthropic"));
  assert.doesNotMatch(JSON.stringify(imp),/sk-ant-0123456789abcdef0123/);
});
test("Hostinger kaldırıldı: sunucu dosyasındaki eski Hostinger anahtarı artık kendiliğinden yedek olmaz; HOSTINGER_FALLBACK=1 ya da panelden anahtarla geri eklenir", async t => {
  const env={AI_BASE:"https://router.hostinger.com/v1",AI_KEY:"hostinger-key-0123456789",OPENROUTER_API_KEY:"",ANTHROPIC_API_KEY:"",OPENAI_API_KEY:"",GEMINI_API_KEY:"",DEEPSEEK_API_KEY:"",AI_FALLBACKS:"",HOSTINGER_AI_KEY:""};
  const {request,admin}=await fixture(t,env);
  await request("PUT","admin/ai",{name:"AI_BASE",value:"https://openrouter.ai/api/v1"},admin);
  await request("PUT","admin/ai",{name:"AI_KEY",value:"sk-or-v1-0123456789abcdef"},admin);
  assert.deepEqual((await request("GET","health")).aiFallbacks,[]);
  await request("PUT","admin/ai",{name:"HOSTINGER_AI_KEY",value:"hostinger-key-9876543210"},admin);
  assert.deepEqual((await request("GET","health")).aiFallbacks,[]);
  await request("PUT","admin/ai",{name:"AI_FALLBACKS",value:"hostinger"},admin);
  assert.deepEqual((await request("GET","health")).aiFallbacks,["hostinger"]);
  const opt=await fixture(t,{...env,HOSTINGER_FALLBACK:"1"});
  await opt.request("PUT","admin/ai",{name:"AI_BASE",value:"https://openrouter.ai/api/v1"},opt.admin);
  await opt.request("PUT","admin/ai",{name:"AI_KEY",value:"sk-or-v1-0123456789abcdef"},opt.admin);
  assert.deepEqual((await opt.request("GET","health")).aiFallbacks,["hostinger"]);
});
test("adres Hostinger, anahtar OpenRouter ise OpenRouter kullanılır; Hostinger tek tıkla tamamen kaldırılır", async t => {
  const {request,admin}=await fixture(t,{AI_BASE:"https://router.hostinger.com/v1",AI_KEY:"hostinger-key-0123456789",OPENROUTER_API_KEY:"",ANTHROPIC_API_KEY:"",OPENAI_API_KEY:"",GEMINI_API_KEY:"",DEEPSEEK_API_KEY:"",AI_FALLBACKS:"",HOSTINGER_AI_KEY:""});
  const or="sk-or-v1-0123456789abcdef4f55";
  await request("PUT","admin/ai",{name:"OPENROUTER_API_KEY",value:or},admin);
  await request("PUT","admin/ai",{name:"AI_BASE",value:"https://router.hostinger.com/v1"},admin);
  const mixed=await request("PUT","admin/ai",{name:"AI_KEY",value:or},admin);
  assert.equal(mixed.base,"https://openrouter.ai/api/v1");
  assert.match(mixed.note,/OpenRouter'a ait/);
  assert.ok(!mixed.fallbacks.includes("hostinger"));
  const rm=await request("POST","admin/ai/remove-hostinger",null,admin);
  assert.equal(rm.status,200,JSON.stringify(rm));
  assert.equal(rm.base,"https://openrouter.ai/api/v1");
  assert.equal(rm.note,"");
  assert.ok(!rm.fallbacks.includes("hostinger"));
  assert.equal(rm.fields.find(f=>f.name==="AI_BASE").value,"https://openrouter.ai/api/v1");
  assert.deepEqual((await request("GET","health")).aiFallbacks,[]);
});


test("Radar release binds approval and public HTML to the reviewed version, and paid copies require a verified sale", async t => {
  const {request,admin,member,base}=await fixture(t);
  const draft={title:"Radar örnek",html:"<h1>İncelenen sürüm</h1>",meta:{source:"github:example/demo@abc123",radarOrigin:"import"}};
  const created=await request("POST","apps",draft,admin);
  assert.equal(created.status,200);
  const path="apps/"+created.app.id;
  const review="admin/radar-review/"+created.app.id;
  const checks={rights:true,security:true,usability:4,functionality:5,presentation:4};
  const publish={slug:"radar-demo",listed:true,price:250};
  assert.equal((await request("POST",path+"/publish",publish,admin)).status,409);
  assert.equal((await request("POST",review,checks,member.token)).status,403);
  assert.equal((await request("POST",review,{...checks,functionality:1},admin)).status,409);
  assert.equal((await request("POST",review,checks,admin)).app.review.score,90);
  assert.equal((await request("POST",path+"/publish",publish,admin)).status,200);
  const store="store/radar-demo";
  assert.equal((await request("GET",store)).app.review.score,90);
  assert.equal((await request("POST",store+"/remix",{},member.token)).status,402);
  assert.deepEqual((await request("POST",store+"/sale",{},member.token)).sale,{amount:250,status:"pending"});
  assert.deepEqual((await request("POST",store+"/sale",{},member.token)).sale,{amount:250,status:"pending"});
  assert.equal((await request("GET","admin/store-sales",null,member.token)).status,403);
  const row=(await request("GET","admin/store-sales",null,admin)).rows[0];
  const payment={appId:row.app_id,buyerId:row.buyer_id,reference:"provider-demo-01"};
  assert.equal((await request("POST","admin/store-sales/confirm",payment,member.token)).status,403);
  assert.equal((await request("POST","admin/store-sales/confirm",payment,admin)).sale.status,"paid");
  const changed=await request("PUT",path,{html:"<h1>Henüz incelenmedi</h1>"},admin);
  assert.equal(changed.app.review,null);
  assert.equal((await request("POST",path+"/publish",publish,admin)).status,409);
  assert.match((await request("POST",store+"/remix",{},member.token)).app.html,/İncelenen sürüm/);
  const live=await fetch(base+"/radar-demo",{headers:{"x-forwarded-host":"app.gitmapp.com"}});
  assert.match(await live.text(),/İncelenen sürüm/);
  assert.equal((await request("POST",review,checks,admin)).status,200);
  assert.equal((await request("POST",path+"/publish",publish,admin)).status,200);
  assert.match((await request("POST",store+"/remix",{},member.token)).app.html,/Henüz incelenmedi/);
});

test("Radar scheduler settings and execution require a verified manager", async t => {
  const {request,admin,member}=await fixture(t);
  const endpoint="admin/radar-agent";
  const initial=await request("GET",endpoint,null,admin);
  assert.equal(initial.settings.hours,24);
  assert.equal(initial.settings.design,false);
  assert.equal((await request("GET",endpoint,null,member.token)).status,403);
  assert.equal((await request("POST",endpoint+"/run",{},member.token)).status,403);
  assert.equal((await request("PUT",endpoint,{...initial.settings,hours:1},admin)).status,400);
  const update=await request("PUT",endpoint,{enabled:false,design:true,hours:12,monthlyCredits:10},admin);
  assert.deepEqual(update.settings,{enabled:false,design:true,hours:12,monthlyCredits:10});
});

test("template token tariffs and estimates are managed by admins and published together", async t => {
  const {request,admin,member}=await fixture(t);
  const save=(templatePricing,token=admin)=>request("PATCH","admin/settings",{templatePricing},token);
  const rates={input:120,output:480};
  const estimate={input:15000,output:7500};
  assert.deepEqual((await request("GET","settings")).templatePricing,{rates:null,estimates:{}});
  assert.equal((await save({rates},member.token)).status,403);
  assert.equal((await save({rates:{input:null,output:480}})).status,400);
  assert.equal((await save({id:"ziyaret",estimate:{input:1.5,output:10}})).status,400);
  assert.equal((await save({id:"../session_key",estimate})).status,400);
  assert.equal((await save({rates})).status,200);
  assert.equal((await save({id:"ziyaret",estimate})).status,200);
  assert.equal((await save({id:"sofra",estimate:{input:2,output:0}})).status,200);
  assert.deepEqual((await request("GET","settings")).templatePricing,{rates,estimates:{ziyaret:estimate,sofra:{input:2,output:0}}});
  assert.deepEqual((await save({id:"ziyaret",estimate:null})).templatePricing,{rates,estimates:{sofra:{input:2,output:0}}});
});

test("OpenRouter bağlantı testi hesap bakiyesini sorar: kredi yoksa 'anahtar limiti bakiye değildir' der", async t => {
  const http=await import("node:http");
  const srv=http.createServer((req,res)=>{res.writeHead(req.url.endsWith("/chat/completions")?402:200,{"Content-Type":"application/json"});
    if(req.url.endsWith("/models"))return res.end(JSON.stringify({data:[{id:"anthropic/claude-sonnet-5.5"}]}));
    if(req.url.endsWith("/credits"))return res.end(JSON.stringify({data:{total_credits:0,total_usage:0}}));
    if(req.url.endsWith("/key"))return res.end(JSON.stringify({data:{limit:100,usage:0,limit_remaining:100,is_free_tier:true}}));
    res.end(JSON.stringify({error:{message:"Insufficient credits"}}));});
  srv.listen(0,"127.0.0.1");await once(srv,"listening");t.after(()=>srv.close());
  const base="http://127.0.0.1:"+srv.address().port;
  const {request,admin}=await fixture(t,{AI_BASE:base,AI_KEY:"or-test-key-1234",AI_MODEL:"anthropic/claude-sonnet-5.5",TEST_OR_CREDITS:"1",AI_FALLBACKS:"",OPENROUTER_API_KEY:"",HOSTINGER_AI_KEY:""});
  const r=await request("POST","admin/ai/test",{target:"primary"},admin);
  assert.equal(r.ok,false);assert.equal(r.status,402);
  assert.equal(r.credits.balance,0);assert.equal(r.credits.keyLimit,100);
  assert.match(r.message,/kredi yok/);assert.match(r.message,/bakiye değil/);
});

test("OpenAI geçişi yetki ve güncel platform kataloğu ister, kişisel anahtar kullanmaz", async t => {
  let ids = ["gpt-6.2-sol", "gpt-6-luna"];
  const seen = [];
  const provider = http.createServer((req, res) => {
    seen.push([req.url, req.headers.authorization]);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ data: ids.map(id => ({ id })) }));
  });
  provider.listen(0, "127.0.0.1"); await once(provider, "listening"); t.after(() => provider.close());
  const original = "http://127.0.0.1:1";
  const { request, admin, member } = await fixture(t, { AI_BASE: original, AI_KEY: "local-old-platform",
    AI_FALLBACKS: "gemini", TEST_PROVIDER_BASE: "http://127.0.0.1:" + provider.address().port, OPENAI_API_KEY: "" });
  const activate = token => request("POST", "admin/ai/openai-primary", {}, token);
  assert.equal((await activate(member.token)).status, 403);
  assert.equal((await activate(admin)).status, 412);
  const key = "test-only-openai-platform-000";
  await request("PUT", "admin/ai", { name: "OPENAI_API_KEY", value: key }, admin);
  ids = ["tts-1"];
  assert.equal((await activate(admin)).status, 422);
  assert.equal((await request("GET", "admin/ai", null, admin)).base, original);
  ids = ["gpt-6.2-astra", "gpt-6.2-sol"];
  const state = await activate(admin);
  assert.equal(state.status, 200);
  assert.equal(state.base, "https://api.openai.com/v1");
  assert.equal(state.model, "gpt-6.2-sol");
  assert.equal(state.fields.find(f => f.name === "AI_FALLBACKS").value, "gemini");
  assert.ok(!JSON.stringify(state).includes(key));
  assert.ok(seen.every(([url, auth]) => url.endsWith("/models") && auth === "Bearer " + key));
});
