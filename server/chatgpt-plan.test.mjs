import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { registerChatGPT, planCompletion } from "./chatgpt-plan.mjs";

const clientId = "test-client", scopes = "resource.invoke chatgpt.tokens.use.direct";
const user = { id: "one", session_version: 2 };
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test" };
const encode = data => Buffer.from(JSON.stringify(data)).toString("base64url");
function harness(t, overrides = {}) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec("CREATE TABLE users(id,session_version); INSERT INTO users VALUES ('one',2),('two',0); CREATE TABLE user_keys(user_id,provider,enc,last4,created,PRIMARY KEY(user_id,provider));");
  const routes = new Map();
  let auth, refreshes = 0;
  const need = (condition,status,message) => { if (!condition) throw Object.assign(new Error(message), {status}); };
  async function request(url, init) {
    if (url.endsWith("jwks.json")) return Response.json({ keys: [jwk] });
    assert.equal(url, "https://auth.openai.com/api/accounts/oauth/token");
    if (init.body.get("grant_type") === "refresh_token") {
      refreshes++;
      return Response.json({ access_token: "renewed", token_type: "Bearer", expires_in: 3600 });
    }
    assert.equal(createHash("sha256").update(init.body.get("code_verifier")).digest("base64url"), auth.get("code_challenge"));
    const claims = { iss:"https://auth.openai.com", aud:clientId, exp:Date.now()/1000+600, sub:"subscriber", nonce:auth.get("nonce"), ...overrides.claims };
    const data = encode({alg:"RS256",kid:"test"}) + "." + encode(claims);
    return Response.json({ access_token:"access", token_type:"Bearer", refresh_token:"refresh", expires_in:1, scope:scopes,
      id_token:data+"."+sign("RSA-SHA256",Buffer.from(data),privateKey).toString("base64url"), ...overrides.tokens });
  }
  const plan = registerChatGPT({ route:(method,path,fn)=>routes.set(path,fn),q:s=>db.prepare(s),need,
    encKey:s=>Buffer.from(s).toString("base64"),decKey:s=>Buffer.from(s,"base64").toString(),api:"https://api.example.test",site:"https://example.test",clientId,secret:"test",request });
  const start = () => {const result=routes.get("/api/chatgpt/start")({user});auth=new URL(result.url).searchParams;return result.state;};
  const finish = (state, who=user) => routes.get("/api/chatgpt/finish")({user:who,body:{state,code:"code"}});
  return {plan,start,finish,db,refreshes:()=>refreshes};
}
test("binds consent to the initiating member, consumes it once and serializes token rotation",async t=>{
  const h=harness(t),state=h.start();
  await assert.rejects(h.finish(state,{id:"two"}),{status:403});
  await h.finish(state);
  await assert.rejects(h.finish(state),{status:403});
  await assert.rejects(h.plan.access("two"),{status:412});
  assert.deepEqual(await Promise.all([h.plan.access("one"),h.plan.access("one")]),["renewed","renewed"]);
  assert.equal(h.refreshes(),1);
});
for(const [label,overrides] of Object.entries({permission:{tokens:{scope:"openid"}},nonce:{claims:{nonce:"wrong"}},audience:{claims:{aud:"another"}},expiration:{claims:{exp:0}}})){
  test("rejects invalid "+label+" before storing a plan credential",async t=>{
    const h=harness(t,overrides);await assert.rejects(h.finish(h.start()),{status:403});
    assert.equal(h.db.prepare("SELECT count(*) AS n FROM user_keys").get().n,0);
  });
}
test("cancelling or revoking a session invalidates pending approval",async t=>{
  const h=harness(t);let state=h.start();h.plan.cancel("one");await assert.rejects(h.finish(state),{status:403});
  state=h.start();h.db.exec("UPDATE users SET session_version=3");await assert.rejects(h.finish(state),{status:403});
});
const init = stream => ({headers:{Authorization:"Bearer personal"},body:JSON.stringify({model:"my-model",stream,max_tokens:123,
  messages:[{role:"system",content:"Instructions"},{role:"user",content:[{type:"text",text:"Merhaba"},{type:"image_url",image_url:{url:"data:image/png;base64,AA"}}]}]})});
test("uses the selected account for Responses and maps text and usage for both Studio modes",async()=>{
  const request=async(url,options)=>{
    assert.equal(url,"https://api.openai.com/v1/responses");
    assert.equal(options.headers.Authorization,"Bearer personal");
    const data=JSON.parse(options.body);
    assert.deepEqual([data.model,data.store,data.stream,data.instructions],["my-model",false,true,"Instructions"]);
    assert.equal(data.input[0].content[1].type,"input_image");
    assert.equal("max_output_tokens" in data,false);
    return new Response([{type:"response.output_text.delta",delta:"Merhaba"},{type:"response.completed",response:{usage:{input_tokens:3,output_tokens:2,total_tokens:5}}}].map(v=>"data: "+JSON.stringify(v)+"\r\n\r\n").join(""));
  };
  const result=await (await planCompletion("https://api.openai.com/v1",init(false),request)).json();
  assert.equal(result.choices[0].message.content,"Merhaba");assert.equal(result.usage.total_tokens,5);
  assert.match(await (await planCompletion("https://api.openai.com/v1",init(true),request)).text(),/"content":"Merhaba"/);
});
test("quota and incomplete upstream streams do not produce a successful completion",async()=>{
  let calls=0;
  const limited=await planCompletion("test",init(true),async()=>{calls++;return new Response("",{status:429})});
  assert.equal(limited.status,429);assert.equal(calls,1);
  await assert.rejects(planCompletion("test",init(false),async()=>new Response('data: {"type":"response.output_text.delta","delta":"partial"}\n\n')),/kesildi/);
});
test("Sol maps the selected xhigh effort and output budget to Responses without persisting content", async () => {
  const options = init(false);
  options.body = JSON.stringify({ ...JSON.parse(options.body), model: "gpt-6.2-sol", max_completion_tokens: 24000, reasoning_effort: "xhigh" });
  const response = await planCompletion("https://api.openai.com/v1", options, async (url, request) => {
    const body = JSON.parse(request.body);
    assert.equal(body.model, "gpt-6.2-sol");
    assert.deepEqual(body.reasoning, { effort: "xhigh" });
    assert.equal(body.max_output_tokens, 24000); assert.equal(body.store, false);
    return new Response('data: {"type":"response.output_text.delta","delta":"OK"}\n\ndata: {"type":"response.completed","response":{"model":"gpt-6.2-sol","usage":{"input_tokens":10,"output_tokens":2,"total_tokens":12}}}\n\n');
  });
  assert.equal((await response.json()).model, "gpt-6.2-sol");
});
