import test from "node:test";
import { mockSpeech } from "./test/speech-socket.mjs";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
const PLATFORM = "sk-proj-isolated-platform-123456789", OWN = "sk-proj-isolated-owner-987654321";
const FULL = "gpt-5.4", MINI = "gpt-5.4-mini";
const FOREIGN = ["sk-hstgr-", "sk-ant-", "sk-or-", "sk-lms-", "lms-sk-", "lms_", "AIza", "gsk_"];
const question = {messages:[{role:"user",content:"Sadece kısa bir yanıt yaz."}]};

async function fixture(t, extra = {}) {
  const seen = [], failures = new Map();
  const upstream = createServer(async (req, res) => {
    let raw = ""; for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : null;
    seen.push({url:req.url, auth:req.headers.authorization, body});
    const json = (status, value) => { res.writeHead(status,{"Content-Type":"application/json"}); res.end(JSON.stringify(value)); };
    if (req.url.endsWith("/models") && failures.has("catalog")) {
      const status=failures.get("catalog");
      return json(status,status===200?{data:[]}:{error:{code:failures.get("code"),message:"do-not-forward-provider-details "+PLATFORM}});
    }
    if (req.url.endsWith("/models/gpt-realtime-2.1")) {
      return json(401,{error:{message:"do-not-forward-provider-details"}});
    }
    if (req.url.endsWith("/models")) return json(200,{data:[MINI,FULL,"gpt-image-1","claude-sonnet-5"].map(id=>({id}))});
    const status = failures.get(req.headers.authorization);
    if (status) return json(status,{error:{message:"API request rejected",code:status===429?"insufficient_quota":"invalid_api_key"}});
    if (req.url.endsWith("/chat/completions")) return json(200,{model:body.model,choices:[{message:{content:"Tamam."},finish_reason:"stop"}],usage:{prompt_tokens:3,completion_tokens:2,total_tokens:5}});
    return json(404,{error:{message:"unexpected endpoint"}});
  });
  mockSpeech(upstream, seen, failures);
  upstream.listen(0,"127.0.0.1"); await once(upstream,"listening");
  const mockBase = "http://127.0.0.1:"+upstream.address().port+"/v1";
  const dir = mkdtempSync(join(tmpdir(),"gitmapp-openai-policy-"));
  const secret = randomBytes(32).toString("hex");
  const env = {...process.env,NODE_ENV:"test",PORT:"0",DB_PATH:join(dir,"db"),SECRET:secret,ADMIN_EMAIL:"owner@example.test",
    OPENAI_API_KEY:PLATFORM,AI_KEY:"",AI_BASE:"https://api.openai.com/v1",TEST_OPENAI_BASE:mockBase,TEST_PROVIDER_BASE:"",
    AI_MODEL:"",AI_MODELS:"",COPILOT_MODEL:"",HELPER_MODEL:"",VISION_MODEL:"",DOT_TEXT_MODEL:"",GIT_ADMIN_MODEL:"",AGENT_MODEL:"",
    AI_FALLBACKS:"",AI_PROFILE_AUTO:"0",ANTHROPIC_API_KEY:"",GEMINI_API_KEY:"",GOOGLE_API_KEY:"",OPENROUTER_API_KEY:"",DEEPSEEK_API_KEY:"",
    TTS_API_KEY:"",TTS_BASE:"",TTS_MODEL:"",GITHUB_TOKEN:"",GITHUB_CLIENT_ID:"",GOOGLE_CLIENT_ID:"",RATES_URL:"",AUTO_RATES:"0",
    DOT_POLL_MS:"0",CORE_SCAN_MS:"0",PERSONAL_AGENT_TICK_MS:"0",...extra};
  const output = execFileSync(process.execPath,[server,"create-admin"],{env,encoding:"utf8",stdio:["ignore","pipe","pipe"]});
  const password = output.match(/Şifre: (\S+)/)?.[1];
  assert.ok(password,"isolated administrator was provisioned");
  const child = spawn(process.execPath,[server],{env,stdio:["ignore","pipe","pipe"]});
  let errors = ""; child.stderr.on("data",chunk=>{errors+=String(chunk)});
  t.after(async()=>{
    if(child.exitCode===null&&child.signalCode===null){const ended=once(child,"exit");child.kill();await ended;}
    upstream.closeAllConnections(); await new Promise(resolve=>upstream.close(resolve));
    rmSync(dir,{recursive:true,force:true});
  });
  const ready = await Promise.race([once(child.stdout,"data").then(([chunk])=>String(chunk)),once(child,"exit").then(()=>{throw new Error("isolated API failed to start: "+errors)})]);
  const base = "http://127.0.0.1:"+ready.match(/API :(\d+)/)[1];
  const rawRequest = (method,path,body,token) => fetch(base+"/api/"+path,{method,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:body==null?undefined:JSON.stringify(body)});
  const request = async(...args)=>{const res=await rawRequest(...args);return {status:res.status,...await res.json()}};
  const admin = await request("POST","auth/login",{email:env.ADMIN_EMAIL,password});
  const member = await request("POST","auth/register",{email:"member@example.test",password:"only-for-this-isolated-test"});
  const db = new DatabaseSync(env.DB_PATH); t.after(()=>db.close());
  const encrypt = plain => {
    const iv=randomBytes(12), cipher=createCipheriv("aes-256-gcm",createHash("sha256").update(secret+":byok").digest(),iv);
    const value=Buffer.concat([cipher.update(plain,"utf8"),cipher.final()]);
    return [iv,cipher.getAuthTag(),value].map(value=>value.toString("base64")).join(".");
  };
  return {seen,failures,request,rawRequest,admin,member,db,encrypt};
}

test("foreign keys are rejected before network access and never replace an existing OpenAI account",async t=>{
  const f=await fixture(t);
  assert.equal((await f.request("PUT","keys/openai",{key:OWN},f.member.token)).status,200);
  const saved=f.db.prepare("SELECT enc,last4 FROM user_keys WHERE user_id=? AND provider='openai'").get(f.member.user.id);
  f.seen.length=0;
  for(const prefix of FOREIGN){
    const key=prefix+"isolated-foreign-123456789";
    assert.equal((await f.request("PUT","keys/openai",{key},f.member.token)).status,400,prefix);
    assert.equal((await f.request("PUT","admin/ai",{name:"OPENAI_API_KEY",value:key},f.admin.token)).status,400,prefix);
  }
  assert.equal(f.seen.length,0,"rejected keys must never be sent even to the catalog endpoint");
  assert.deepEqual(f.db.prepare("SELECT enc,last4 FROM user_keys WHERE user_id=? AND provider='openai'").get(f.member.user.id),saved);
  assert.equal(f.db.prepare("SELECT COUNT(*) n FROM ai_secrets WHERE name='OPENAI_API_KEY'").get().n,0);
});

test("legacy encrypted credentials stay intact but cannot activate ChatGPT OAuth or a foreign account",async t=>{
  const f=await fixture(t,{CHATGPT_PLAN_CLIENT_ID:"retired-client",CHATGPT_PLAN_CLIENT_SECRET:"retired-secret"});
  const legacy=f.encrypt("sk-hstgr-isolated-retired-123456789");
  for(const provider of ["openai","anthropic","chatgpt"])
    f.db.prepare("INSERT INTO user_keys(user_id,provider,enc,last4) VALUES(?,?,?,?)").run(f.member.user.id,provider,legacy,"6789");
  for(const [method,path,body,status] of [
    ["POST","chatgpt/start",{},410], ["POST","chatgpt/finish",{},410], ["GET","chatgpt/callback",null,410],
    ["GET","keys/chatgpt/models",null,410], ["POST","ai/copilot",{...question,provider:"chatgpt"},410],
    ["GET","keys/openai/models",null,400], ["POST","ai/copilot",{...question,provider:"openai"},400],
    ["POST","ai/tts",{provider:"openai",text:"Merhaba"},503], ["POST","ai/copilot",{...question,provider:"anthropic"},400]
  ]) assert.equal((await f.request(method,path,body,f.member.token)).status,status,path);
  assert.equal(f.seen.length,0,"legacy records cannot fall back to the healthy platform account");
  const rows=f.db.prepare("SELECT provider,enc FROM user_keys WHERE user_id=? ORDER BY provider").all(f.member.user.id);
  assert.deepEqual(rows.map(row=>row.provider),["anthropic","chatgpt","openai"]);
  assert.ok(rows.every(row=>row.enc===legacy),"migration retains encrypted historical records without rewriting them");
});

test("speech uses the explicitly selected account and failure never charges a second account",async t=>{
  const f=await fixture(t);
  assert.equal((await f.request("POST","ai/tts",{provider:"openai",text:"Merhaba"})).status,401);
  assert.equal((await f.request("POST","ai/tts",{provider:"openai",text:"Merhaba"},f.member.token)).status,503);
  assert.equal((await f.request("POST","ai/tts",{provider:"gemini",text:"Merhaba"},f.member.token)).status,400);
  assert.equal(f.seen.length,0);
  assert.equal((await f.request("PUT","keys/openai",{key:OWN},f.member.token)).status,200);
  f.seen.length=0;
  const creditRows = () => f.db.prepare("SELECT COUNT(*) AS n FROM credit_log").get().n;
  const before = creditRows();
  for(const provider of ["gitmapp","openai"]){
    const r=await f.rawRequest("POST","ai/tts",{provider,text:"Merhaba"},f.member.token);
    assert.equal(r.status,200);assert.equal(r.headers.get("x-tts-provider"),"openai");await r.arrayBuffer();
  }
  assert.deepEqual(f.seen.map(call=>call.auth),["Bearer "+PLATFORM,"Bearer "+OWN]);
  assert.ok(f.seen.every(call=>call.url==="/v1/realtime?model=gpt-realtime-2.1-mini" && call.events.length===2));
  f.seen.length=0;f.failures.set("Bearer "+OWN,401);
  assert.equal((await f.request("POST","ai/tts",{provider:"openai",text:"Merhaba"},f.member.token)).status,502);
  // Native WebSocket can repeat the unauthorised HTTP handshake. No session
  // may start, no text may leave, and every handshake must use the same key.
  assert.ok(f.seen.length >= 1 && f.seen.length <= 2);
  assert.ok(f.seen.every(call => call.auth === "Bearer "+OWN && call.events.length === 0));
  f.seen.length=0; f.failures.set("Bearer "+OWN,429);
  const failed=await f.request("POST","ai/tts",{provider:"openai",text:"Merhaba"},f.member.token);
  assert.equal(failed.status,429);
  assert.doesNotMatch(failed.error,/private-provider-text/);
  assert.deepEqual(f.seen.map(call=>call.auth),["Bearer "+OWN]);
  assert.equal(creditRows(),before);
  assert.equal((await f.request("GET","billing",null,f.member.token)).balance,f.member.user.credits);
});

test("an invalid explicit platform key disables AI instead of silently using a different legacy key",async t=>{
  const f=await fixture(t,{OPENAI_API_KEY:"sk-hstgr-invalid-platform-123456789",AI_KEY:PLATFORM});
  assert.deepEqual((await f.request("GET","ai/models")).platform,[]);
  assert.equal((await f.request("POST","ai/copilot",question,f.member.token)).status,503);
  assert.equal((await f.request("POST","ai/tts",{text:"Merhaba"},f.member.token)).status,503);
  assert.equal(f.seen.length,0);
});

test("a legacy TTS setting still uses Realtime and returns a decodable MP3",async t=>{
  const f=await fixture(t,{TTS_MODEL:"tts-1",TTS_VOICE:"nova"});
  const response=await f.rawRequest("POST","ai/tts",{text:"Merhaba, nasılsın?"},f.member.token);
  assert.equal(response.status,200);
  assert.equal(response.headers.get("content-type"),"audio/mpeg");
  assert.equal(response.headers.get("cache-control"),"no-store");
  const mp3=Buffer.from(await response.arrayBuffer());
  assert.equal(Number(response.headers.get("content-length")),mp3.length);
  const decoded=execFileSync("ffmpeg",["-v","error","-f","mp3","-i","pipe:0","-f","s16le","pipe:1"],{input:mp3});
  assert.ok(decoded.length>=4800 && decoded.some(byte=>byte!==0));
  assert.equal(f.seen.length,1);
  assert.equal(f.seen[0].url,"/v1/realtime?model=gpt-realtime-2.1-mini");
  const [setup, request]=f.seen[0].events;
  assert.equal(setup.type,"session.update");
  assert.match(setup.session.instructions,/Türkçe/);
  assert.deepEqual(setup.session.audio.output,{voice:"marin",format:{type:"audio/pcm",rate:24000}});
  assert.equal(request.type,"response.create");
  assert.equal(request.response.input[0].content[0].text,"Merhaba, nasılsın?");
});

test("missing MP3 encoder fails before opening a paid session",async t=>{
  const f=await fixture(t,{PATH:"/no-encoder-here"});
  assert.equal((await f.request("GET","health")).tts,false);
  assert.equal((await f.request("POST","ai/tts",{text:"Merhaba"},f.member.token)).status,503);
  assert.equal(f.seen.length,0);
});

test("OpenAI model settings apply immediately while billing sources and live catalog access stay separate",async t=>{
  const f=await fixture(t,{AI_MODEL:"claude-sonnet-5",HELPER_MODEL:"gemini-flash",AI_FALLBACKS:"openrouter,anthropic",AI_PROFILE_AUTO:"1"});
  const catalog=await f.request("GET","ai/models");
  assert.deepEqual(catalog.platform.map(model=>model.id),[MINI,FULL]);
  assert.deepEqual(catalog.byok.map(account=>account.provider),["openai"]);
  assert.equal(catalog.chatgptEnabled,false);
  for(const [name,value] of [["AI_BASE","https://router.hostinger.com/v1"],["AI_FALLBACKS","openrouter"],["AI_PROFILE_AUTO","1"],["AI_MODEL","claude-sonnet-5"],["HELPER_MODEL","gpt-image-1"]])
    assert.equal((await f.request("PUT","admin/ai",{name,value},f.admin.token)).status,400,name);
  assert.equal((await f.request("PUT","admin/ai",{name:"COPILOT_MODEL",value:FULL},f.admin.token)).status,200);
  assert.equal((await f.request("POST","ai/copilot",question,f.member.token)).model,FULL);
  assert.equal((await f.request("PUT","admin/ai",{name:"COPILOT_MODEL",value:MINI},f.admin.token)).status,200);
  assert.equal((await f.request("POST","ai/copilot",question,f.member.token)).model,MINI);
  assert.equal((await f.request("POST","ai/copilot",{...question,model:FULL,modelLocked:true},f.member.token)).model,FULL);
  assert.equal((await f.request("PUT","keys/openai",{key:OWN},f.member.token)).status,200);
  assert.equal((await f.request("PUT","admin/ai",{name:"AI_MODELS",value:MINI},f.admin.token)).status,200);
  assert.deepEqual((await f.request("GET","ai/models")).platform.map(model=>model.id),[MINI]);
  assert.deepEqual((await f.request("GET","keys/openai/models",null,f.member.token)).models.map(model=>model.id),[MINI,FULL]);
  f.seen.length=0;f.failures.set("Bearer "+OWN,429);
  const failed=await f.request("POST","ai/copilot",{...question,provider:"openai",model:FULL},f.member.token);
  assert.equal(failed.status,429);
  assert.deepEqual(f.seen.filter(call=>call.body).map(call=>call.auth),["Bearer "+OWN]);
  assert.equal((await f.request("GET","billing",null,f.member.token)).balance,f.member.user.credits);
});

test("without FFmpeg only an explicit WAV client can start a billable request",async t=>{
  const f=await fixture(t,{PATH:"/no-encoder"});
  const health=await f.request("GET","health");
  assert.equal(health.mp3,false);
  assert.equal(health.ttsWav,true);
  const text="İstanbul’da saat iki.";
  assert.equal((await f.request("POST","ai/tts",{text},f.member.token)).status,503);
  assert.equal(f.seen.length,0);
  const r=await f.rawRequest("POST","ai/tts",{text,acceptWav:true,provider:"gitmapp"},f.member.token);
  assert.equal(r.status,200);
  assert.equal(r.headers.get("content-type"),"audio/wav");
  const wav=Buffer.from(await r.arrayBuffer());
  assert.equal(wav.toString("ascii",0,4),"RIFF");
  assert.equal(wav.readUInt32LE(24),24000);
  assert.equal(wav.readUInt32LE(40),wav.length-44);
  const decoded=execFileSync("ffmpeg",["-v","error","-f","wav","-i","pipe:0","-f","s16le","pipe:1"],{input:wav});
  assert.deepEqual(decoded,wav.subarray(44));
  assert.deepEqual(f.seen.map(call=>call.auth),["Bearer "+PLATFORM]);
});

test("Oti retries an empty account catalog without caching it or exposing upstream errors",async t=>{
  const f=await fixture(t);
  f.failures.set("catalog",403);
  const denied=await f.request("GET","ai/models");
  assert.match(denied.error,/izin/);
  assert.doesNotMatch(JSON.stringify(denied),/do-not-forward-provider-details/);
  f.failures.set("catalog",200);
  assert.deepEqual((await f.request("GET","ai/models")).platform,[]);
  f.failures.delete("catalog");
  assert.deepEqual((await f.request("GET","ai/models")).platform.map(m=>m.id),[MINI,FULL]);
  assert.equal(f.seen.filter(call=>call.body).length,0);
});

test("Oti identifies the platform failure only to admins and never retries credentials or bills a chat",async t=>{
  const f=await fixture(t);
  for (const [status,code,expected] of [[401,"invalid_api_key",/anahtarını reddetti/],[401,"ip_not_authorized",/IP adresine/],[403,"account_deactivated",/devre dışı/],[429,"insufficient_quota",/sınırı doldu/]]) {
    f.seen.length=0;
    f.failures.set("catalog",status);
    f.failures.set("code",code);
    const report=await f.request("POST","admin/ai/test",{target:"primary"},f.admin.token);
    assert.equal(report.ok,false);
    assert.equal(report.status,status);
    assert.equal(report.voice.status,401);
    assert.match(report.message,expected);
    const admin=await f.request("GET","ai/models",null,f.admin.token);
    assert.match(admin.error,expected);
    assert.match(admin.error,new RegExp("HTTP "+status));
    const member=await f.request("GET","ai/models",null,f.member.token);
    assert.deepEqual(member.platform,[]);
    assert.doesNotMatch(member.error,/HTTP|API_KEY/);
    assert.doesNotMatch(JSON.stringify([report,admin,member]),/do-not-forward-provider-details|sk-proj-/);
    assert.equal(f.seen.length,4);
    assert.ok(f.seen.every(x=>x.auth==="Bearer "+PLATFORM && x.url.startsWith("/v1/models") && !x.body));
  }
});
test("Oti retries only a transient platform catalog failure once",async t=>{
  const f=await fixture(t);
  f.failures.set("catalog",503);
  assert.deepEqual((await f.request("GET","ai/models")).platform,[]);
  assert.deepEqual(f.seen.map(x=>x.url),["/v1/models","/v1/models"]);
  f.failures.delete("catalog");
  assert.deepEqual((await f.request("GET","ai/models")).platform.map(m=>m.id),[MINI,FULL]);
});

test("Gopilot syncs billing per authenticated user, rejects stale devices and never spends across accounts",async t=>{
  const f=await fixture(t);
  const {request,member,admin}=f;
  const personal={provider:"openai",revision:0};
  const path="ai/gopilot";
  assert.equal((await request("PUT",path,personal)).status,401);
  assert.equal((await request("PUT",path,personal,member.token)).status,412);
  assert.equal((await request("PUT","keys/openai",{key:OWN},member.token)).status,200);
  assert.equal((await request("PUT",path,{provider:"other",revision:0},member.token)).status,400);
  assert.equal((await request("PUT",path,personal,member.token)).revision,1);
  const second=await request("POST","auth/login",{email:"member@example.test",password:"only-for-this-isolated-test"});
  assert.ok(second.token);
  assert.deepEqual((await request("GET","ai/models",null,second.token)).gopilot,{provider:"openai",revision:1});
  assert.equal((await request("GET","ai/models",null,admin.token)).gopilot,null);
  assert.equal((await request("PUT",path,{provider:"gitmapp",revision:0},second.token)).status,409);
  f.seen.length=0;
  const chat={...question,gopilot:true,autoModel:true};
  assert.equal((await request("POST","ai/copilot",{...chat,provider:"gitmapp"},member.token)).status,409);
  assert.equal((await request("POST","ai/copilot",{...chat,provider:"openai"},second.token)).model,MINI);
  assert.deepEqual(f.seen.filter(x=>x.body).map(x=>x.auth),["Bearer "+OWN]);
  assert.equal((await request("GET","billing",null,member.token)).balance,member.user.credits);
  assert.equal((await request("PUT",path,{provider:"gitmapp",revision:1},member.token)).revision,2);
  assert.equal((await request("POST","ai/copilot",{...chat,provider:"openai"},second.token)).status,409);
});

test("Oti voice diagnostic requires an administrator, explicit confirmation and a personal account",async t=>{
  const f=await fixture(t);
  const path="admin/ai/oti-voice-check";
  const probe=(token,confirm=true)=>f.request("POST",path,{confirm},token);
  assert.equal((await probe(f.member.token)).status,403);
  assert.equal((await probe(f.admin.token)).status,409);
  assert.equal((await f.request("PUT","keys/openai",{key:OWN},f.admin.token)).status,200);
  assert.equal((await f.request("PUT","ai/gopilot",{provider:"openai",revision:0},f.admin.token)).status,200);
  assert.equal((await probe(f.admin.token,false)).status,409);
  f.seen.length=0;
  const result=await probe(f.admin.token);
  assert.equal(result.ok,false);
  assert.match(result.message,/yeterli ses/);
  assert.equal(f.seen.length,1);
  assert.equal(f.seen[0].auth,"Bearer "+OWN);
  assert.equal(f.seen[0].events.filter(e=>e.type==="response.create").length,1);
  f.failures.set("Bearer "+OWN,429);
  assert.match((await probe(f.admin.token)).message,/kotası/);
  assert.equal((await probe(f.admin.token)).status,429);
  assert.equal(f.seen.length,2);
});

test("Gopilot routes by workload within the selected catalog, without hard-coded unavailable IDs",async()=>{
  const {gopilotChoice, GPT_MODELS}=await import("./studio-gpt.mjs");
  assert.equal(gopilotChoice(GPT_MODELS,"copilot",question).model,"gpt-6-luna");
  assert.equal(gopilotChoice(GPT_MODELS,"copilot",question,true).model,"gpt-6.2-sol");
  assert.equal(gopilotChoice(GPT_MODELS,"build",{kind:"app"}).model,"gpt-6.3-astra");
  assert.equal(gopilotChoice([MINI,FULL],"copilot",{prompt:"Kodu analiz et"}).model,FULL);
  assert.equal(gopilotChoice([MINI],"build",{kind:"game"}).model,MINI);
  assert.equal(gopilotChoice([],"build",{}).model,null);
});

test("Oti voice check requires a matching Turkish transcript and non-silent samples in one completed response",async()=>{
  const {checkOtiVoice}=await import("./gopilot-oti.mjs");
  const run=(level,phrase)=>{
    class VoicePeer {
      constructor(){queueMicrotask(()=>this.emit("session.created"))}
      emit(type,detail={}){this.onmessage?.({data:JSON.stringify({type,...detail})})}
      close(){}
      send(raw){
        const event=JSON.parse(raw);
        if(event.type==="session.update")return this.emit("session.updated");
        const id="turn";
        this.emit("response.created",{response:{id}});
        const bytes=Buffer.alloc(24000);
        for(let i=0;i<bytes.length;i+=2)bytes.writeInt16LE(i%4?level:-level,i);
        this.emit("response.output_audio.delta",{response_id:id,delta:bytes.toString("base64")});
        this.emit("response.output_audio_transcript.done",{response_id:id,transcript:phrase});
        this.emit("response.done",{response:{id,status:"completed"}});
      }
    }
    return checkOtiVoice({Socket:VoicePeer,userId:"one",key:OWN,signal:AbortSignal.timeout(1500)});
  };
  await assert.rejects(run(0,"Merhaba, ben Oti."),/yeterli ses/);
  await assert.rejects(run(500,"Hello"),/Türkçe/);
  assert.equal((await run(500,"Merhaba, ben Oti.")).durationMs,500);
});
