import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { OPENAI_IMAGE_MODELS, OPENAI_IMAGE_ASPECTS, OPENAI_IMAGE_RESOLUTIONS, resolveOpenAIImageModel, parseReferenceImage, sanitizeSvgMarkup, buildOpenAIImagePayload, extractOpenAIImages, registerOpenAIImageRoutes } from "./openai-image.mjs";

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const DATA = "data:image/png;base64," + PNG;
const jsonResponse = (json, status = 200) => new Response(JSON.stringify(json), { status, headers: { "Content-Type": "application/json" } });
function fixture(t, options = {}) {
  const db = new DatabaseSync(":memory:"); t.after(() => db.close());
  db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,credits INTEGER);
    CREATE TABLE user_keys(user_id TEXT,provider TEXT,enc TEXT);
    CREATE TABLE credit_log(user_id TEXT,amount INTEGER,reason TEXT);
    CREATE TABLE usage(user_id TEXT,kind TEXT,provider TEXT,model TEXT,tokens INTEGER,credits INTEGER,requested TEXT,served TEXT);
    INSERT INTO users VALUES('u1',20),('u2',20);`);
  const routes = new Map(), calls = [], user = { id: "u1" };
  registerOpenAIImageRoutes({ route: (method, path, handler) => routes.set(method + " " + path, handler),
    need: (condition, status, message) => { if (!condition) throw Object.assign(new Error(message), { status }); },
    str: value => typeof value === "string" ? value.slice(0, 2000) : "", q: sql => db.prepare(sql), decKey: value => value,
    getPlatformKey: () => options.noKey ? "" : options.platformKey || "openai-image-fixture-key",
    fetchImpl: async (url, init = {}) => {
      calls.push({ url, init }); assert.equal(new URL(url).origin, "https://api.openai.com"); assert.equal(init.redirect, "error");
      if (url.endsWith("/models")) return options.catalogue ? options.catalogue() : jsonResponse({ data: OPENAI_IMAGE_MODELS.map(({id}) => ({id})) });
      return options.generate ? options.generate(url, init) : jsonResponse({ data: [{b64_json:PNG}], usage: {total_tokens:42} });
    } });
  return { db, user, calls,
    call: (method, path, body, actor = user, params = {}, extra = {}) => routes.get(method + " " + path)({user:actor,body,params,...extra}),
    balance: () => db.prepare("SELECT credits FROM users WHERE id='u1'").get().credits,
    count: table => db.prepare("SELECT count(*) n FROM " + table).get().n };
}
test("image model selection uses the real account catalogue and migrates legacy preferences", () => {
  const available = OPENAI_IMAGE_MODELS.filter(m => m.id === "gpt-image-2.5-flare");
  assert.equal(resolveOpenAIImageModel("auto", available).id, "gpt-image-2.5-flare");
  assert.equal(resolveOpenAIImageModel("nano-banana-3").id, "gpt-image-2.6-sunburst");
  assert.equal(resolveOpenAIImageModel("gemini-2.5-flash-image").id, "gpt-image-2.6-flare");
  assert.equal(resolveOpenAIImageModel("openai/gpt-image-2.6-sunburst").id, "gpt-image-2.6-sunburst");
  for (const id of ["gpt-image-2.6-sunburst", "flux-schnell"]) assert.equal(resolveOpenAIImageModel(id, available), null);
  assert.equal(resolveOpenAIImageModel("auto", []), null);
});
test("image sizes meet the pixel budget and reference images validate decoded content", () => {
  for (const aspect of OPENAI_IMAGE_ASPECTS) for (const resolution of OPENAI_IMAGE_RESOLUTIONS) {
    const p = buildOpenAIImagePayload({prompt:"Logo",model:OPENAI_IMAGE_MODELS[0],aspect,resolution,background:"TRANSPARENT"});
    const [w,h] = p.size.split("x").map(Number);
    assert.equal(w%16,0); assert.equal(h%16,0); assert.ok(w<=3840 && h<=3840 && w*h<=8294400 && w*h>=655360); assert.ok(w/h<=3 && h/w<=3);
    assert.equal(p.background,"transparent"); assert.equal(p.output_format,"png");
  }
  assert.equal(parseReferenceImage(DATA).mimeType,"image/png");
  assert.throws(()=>parseReferenceImage(DATA.replace("image/png","image/jpeg")),/geçersiz/);
  assert.throws(()=>parseReferenceImage("https://untrusted.test/image.png"),/PNG/);
  assert.throws(()=>parseReferenceImage("data:image/png;base64,"+"a".repeat(5_400_000)),/4 MB/);
});
test("SVG output rejects scripts, external resources, namespaces and CSS escapes", () => {
  const valid='<svg xmlns="http://www.w3.org/2000/svg"><g id="logo"><path fill="red" d="M0 0h10v10z"/></g></svg>';
  assert.equal(sanitizeSvgMarkup(valid),valid);
  for(const bad of ['<svg><script>alert(1)</script></svg>','<svg onload="alert(1)"></svg>','<svg><image href="https://bad.test/pixel"/></svg>',
    '<svg><path style="fill:url(https://bad.test/x)"/></svg>','<svg><a href="&#x6a;avascript:alert(1)">x</a></svg>',
    '<svg><foreignObject>active</foreignObject></svg>','<!DOCTYPE svg><svg></svg>','<svg><s:script xmlns:s="http://www.w3.org/2000/svg">x</s:script></svg>',
    '<svg><style>@im\\70ort "https://bad.test/x";</style></svg>','<svg xmlns="http://www.w3.org/1999/xhtml"><path/></svg>',
    '<svg xml:base="https://bad.test/"><use href="#shape"/></svg>']) assert.equal(sanitizeSvgMarkup(bad),"");
  const parsed=extractOpenAIImages({data:[{b64_json:Buffer.from(valid).toString("base64")}]},"svg");
  assert.equal(parsed.images[0].mimeType,"image/svg+xml"); assert.equal(parsed.layers.length,1);
  assert.equal(extractOpenAIImages({data:[{b64_json:Buffer.from("not an image").toString("base64")}]}).images.length,0);
});
test("routes require authentication and never mistake a Gemini key for OpenAI access", async t => {
  const f=fixture(t,{noKey:true}); f.db.prepare("INSERT INTO user_keys VALUES(?,?,?)").run("u1","gemini","old-google-fixture-key");
  for(const path of ["/api/media/openai-image","/api/media/gemini-image","/api/media/higgsfield"]) {
    await assert.rejects(f.call("POST",path,{prompt:"Bir logo"},null),{status:401}); await assert.rejects(f.call("POST",path,{prompt:"Bir logo"}),{status:412});
  }
  const cat=await f.call("GET","/api/media/openai-image/models"); assert.equal(cat.configured,false); assert.equal(cat.available,false); assert.deepEqual(cat.models,[]); assert.equal(f.calls.length,0);
});
test("old OpenAI records with foreign-provider keys fail before catalogue requests and billing", async t => {
  for(const key of ["sk-hstgr-test-only","sk-ant-test-only","sk-or-test-only","AIza-test-only","lms-sk-test-only","sk-lms-test-only","lms_test_only","gsk_test_only","SK-ANT-TEST-ONLY","SK-HSTGR-TEST-ONLY","not a key","quote\"key"]) {
    const f=fixture(t); f.db.prepare("INSERT INTO user_keys VALUES(?,?,?)").run("u1","openai",key);
    await assert.rejects(f.call("GET","/api/media/openai-image/models"),{status:412});
    await assert.rejects(f.call("POST","/api/media/openai-image",{prompt:"Bir logo",provider:"openai"}),{status:412});
    assert.equal(f.calls.length,0); assert.equal(f.balance(),20); assert.equal(f.count("user_keys"),1);
  }
  const f=fixture(t,{platformKey:"sk-hstgr-platform-test-only"}); await assert.rejects(f.call("POST","/api/media/openai-image",{prompt:"Bir logo",provider:"gitmapp"}),{status:412}); assert.equal(f.calls.length,0);
});
test("validated output charges once and writes credit, image and usage records together", async t => {
  const f=fixture(t), r=await f.call("POST","/api/media/openai-image",{prompt:"Bir ürün görseli",aspect:"16:9"});
  assert.equal(r.provider,"openai"); assert.equal(r.model,"gpt-image-2.6-flare"); assert.equal(r.images[0].data,DATA); assert.equal(r.credits,4); assert.equal(r.remainingCredits,16);
  assert.equal(f.balance(),16); assert.equal(f.count("credit_log"),1); assert.equal(f.count("generated_media"),1);
  const usage=f.db.prepare("SELECT * FROM usage").get(); assert.equal(usage.provider,"openai"); assert.equal(usage.tokens,42);
  const call=f.calls.at(-1); assert.equal(call.url,"https://api.openai.com/v1/images/generations"); assert.equal(JSON.parse(call.init.body).size,"1536x864"); assert.doesNotMatch(JSON.stringify(r),/fixture-key/);
});
test("BYOK edits use only that account and do not spend platform credits", async t => {
  const f=fixture(t); f.db.prepare("INSERT INTO user_keys VALUES(?,?,?)").run("u1","openai","own-openai-fixture-key");
  const r=await f.call("POST","/api/media/openai-image",{prompt:"Görseli düzelt",referenceImage:DATA,background:"TRANSPARENT"});
  assert.equal(r.source,"byok"); assert.equal(r.credits,0); assert.equal(f.balance(),20); assert.equal(f.count("credit_log"),0);
  const edit=f.calls.at(-1); assert.equal(edit.url,"https://api.openai.com/v1/images/edits"); assert.equal(edit.init.headers.Authorization,"Bearer own-openai-fixture-key"); assert.ok(edit.init.body instanceof FormData); assert.equal(edit.init.body.get("image[]").type,"image/png");
  await f.call("POST","/api/media/openai-image",{prompt:"Başka hesaptan görsel"},{id:"u2"}); assert.equal(f.calls.at(-1).init.headers.Authorization,"Bearer openai-image-fixture-key");
});
test("legacy image endpoints route to OpenAI; both old video request fields fail without a call", async t => {
  const f=fixture(t), r=await f.call("POST","/api/media/gemini-image",{prompt:"Bir simge",model:"nano-banana-pro"});
  assert.equal(r.model,"gpt-image-2.6-sunburst"); const count=f.calls.length;
  for(const name of ["type","kind"]) await assert.rejects(f.call("POST","/api/media/higgsfield",{prompt:"Bir video",[name]:"video"}),{status:409});
  assert.equal(f.calls.length,count); assert.equal((await f.call("POST","/api/media/higgsfield",{prompt:"Bir afiş",type:"image"})).provider,"openai");
});
test("explicit image account controls catalogue and billing with no hidden account fallback", async t => {
  const f=fixture(t); f.db.prepare("INSERT INTO user_keys VALUES(?,?,?)").run("u1","openai","own-openai-fixture-key");
  await f.call("GET","/api/media/openai-image/models",null,f.user,{}, {url:new URL("https://gitmapp.test/api/media/openai-image/models?provider=gitmapp")});
  assert.equal(f.calls.at(-1).init.headers.Authorization,"Bearer openai-image-fixture-key");
  const r=await f.call("POST","/api/media/openai-image",{prompt:"Platform görseli",provider:"gitmapp"}); assert.equal(r.source,"platform"); assert.equal(r.credits,4);
  const calls=f.calls.length; await assert.rejects(f.call("POST","/api/media/openai-image",{prompt:"Kendi hesabım",provider:"openai"},{id:"u2"}),{status:412}); assert.equal(f.calls.length,calls);
  await assert.rejects(f.call("POST","/api/media/openai-image",{prompt:"Eski sağlayıcı",provider:"gemini"}),{status:400});
});
test("upstream errors and invalid output do not spend credits or retry through another provider", async t => {
  for(const [status,code,expected] of [[429,"insufficient_quota",429],[403,"access_denied",412],[404,"model_not_found",412],[400,"moderation_blocked",400],[500,"server_error",502]]) {
    const f=fixture(t,{generate:()=>jsonResponse({error:{code,message:"private upstream details"}},status)});
    await assert.rejects(f.call("POST","/api/media/openai-image",{prompt:"Ürün fotoğrafı"}),err=>err.status===expected&&!err.message.includes("private"));
    assert.equal(f.balance(),20); assert.equal(f.count("credit_log"),0); assert.equal(f.count("generated_media"),0); assert.equal(f.calls.filter(c=>!c.url.endsWith("/models")).length,1);
  }
  const f=fixture(t,{generate:()=>jsonResponse({data:[{b64_json:"broken"}]})}); await assert.rejects(f.call("POST","/api/media/openai-image",{prompt:"Ürün fotoğrafı"}),{status:502}); assert.equal(f.balance(),20);
});
test("catalogue failures and unsupported image options are reported honestly", async t => {
  const failed=fixture(t,{catalogue:()=>jsonResponse({error:{code:"denied"}},403)}), r=await failed.call("GET","/api/media/openai-image/models");
  assert.equal(r.available,false); assert.equal(r.configured,true); assert.deepEqual(r.models,[]); assert.match(r.error,/erişimi yok/);
  const f=fixture(t,{catalogue:()=>jsonResponse({data:[{id:"gpt-image-2.5-flare"},{id:"gemini-image"}]})}), cat=await f.call("GET","/api/media/openai-image/models");
  assert.equal(cat.models.length,1); assert.deepEqual(cat.resolutions,["1K","2K"]); assert.ok(!cat.tasks.includes("SVG_LAYERING"));
  for(const extra of [{model:"gpt-image-2.6-sunburst"},{task:"SVG_LAYERING"},{resolution:"4K"}]) await assert.rejects(f.call("POST","/api/media/openai-image",{prompt:"Bir logo",...extra}));
  assert.equal(f.calls.filter(c=>!c.url.endsWith("/models")).length,0);
});
test("SVG plus transparent raster background fails before network calls or credits", async t => {
  const f=fixture(t);
  for(const reference of [undefined,DATA]) await assert.rejects(f.call("POST","/api/media/openai-image",{prompt:"Şeffaf bir simge",task:"SVG_LAYERING",background:"TRANSPARENT",referenceImage:reference}),err=>err.status===400&&/SVG/.test(err.message));
  assert.equal(f.calls.length,0); assert.equal(f.balance(),20); assert.equal(f.count("usage"),0);
});
test("concurrent requests do not duplicate image generation or credit writes", async t => {
  let release; const f=fixture(t,{generate:()=>new Promise(resolve=>{release=()=>resolve(jsonResponse({data:[{b64_json:PNG}]}));})});
  const first=f.call("POST","/api/media/openai-image",{prompt:"Bir afiş"}); await assert.rejects(f.call("POST","/api/media/openai-image",{prompt:"Bir afiş"}),{status:409});
  while(!release) await new Promise(resolve=>setImmediate(resolve)); release(); await first; assert.equal(f.balance(),16); assert.equal(f.count("usage"),1);
});
test("an accounting failure rolls back the asset, debit and ledger together", async t => {
  const f=fixture(t); f.db.exec("CREATE TRIGGER fail_usage BEFORE INSERT ON usage BEGIN SELECT RAISE(ABORT,'fixture accounting failure'); END;");
  await assert.rejects(f.call("POST","/api/media/openai-image",{prompt:"Bir logo"}),/fixture accounting failure/);
  assert.equal(f.balance(),20); assert.equal(f.count("credit_log"),0); assert.equal(f.count("generated_media"),0);
});
test("generated assets are durable, private and owned by their creating account", async t => {
  const f=fixture(t), r=await f.call("POST","/api/media/openai-image",{prompt:"Bir afiş"}), id=r.images[0].assetId, headers={};
  assert.match(id,/^img_[0-9a-f-]{36}$/);
  const a=f.call("GET","/api/media/assets/:id",null,f.user,{id},{res:{setHeader:(k,v)=>headers[k]=v}}); assert.equal(a.data,DATA); assert.equal(headers["Cache-Control"],"private, no-store");
  assert.throws(()=>f.call("GET","/api/media/assets/:id",null,null,{id}),{status:401}); assert.throws(()=>f.call("GET","/api/media/assets/:id",null,{id:"u2"},{id}),{status:404});
});
