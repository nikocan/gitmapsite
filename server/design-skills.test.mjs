import test from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

test("Design skills select a model, keep manual choices and save reusable instructions per account", async t => {
  const calls = [];
  const model = "gemini-2.5-pro", mini = "gemini-2.5-flash";
  const recipe = "Menü aralıklarını dar ekran için azalt.";
  const router = createServer(async (req,res)=>{
    res.setHeader("Content-Type","application/json");
    if(req.url.endsWith("/models"))return res.end(JSON.stringify({data:[{id:model},{id:mini}]}));
    let body="";
    for await(const chunk of req)body+=chunk;
    calls.push(JSON.parse(body));
    res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({gap:8,recipe,skillName:"Mobil menüyü düzenle"})}}]}));
  });
  router.listen(0, "127.0.0.1");
  await once(router, "listening");
  t.after(() => router.close());
  const dir = await mkdtemp(join(tmpdir(), "gitmapp-context-"));
  const serverPath = fileURLToPath(new URL("server.mjs", import.meta.url));
  const env = {
    ...process.env, DB_PATH: join(dir, "db"), PORT: "0", ADMIN_EMAIL: "adm@gitmapp.test",
    SKILL_MODEL: model, AI_MODELS: model + "," + mini, AI_KEY: "", AI_BASE: "",
    GEMINI_API_KEY: "AIzaSyTestFixture123456789", TEST_GEMINI_BASE: "http://127.0.0.1:" + router.address().port
  };
  const adminPw = execFileSync(process.execPath, [serverPath, "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const server = spawn(process.execPath, [serverPath], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(async () => {
    if (server.exitCode === null && server.signalCode === null) {
      const end = once(server, "exit");
      server.kill();
      await end;
    }
    await rm(dir, { recursive: true, force: true });
  });
  const [start] = await once(server.stdout, "data");
  const port = start.toString().match(/API :(\d+)/)[1];
  const call=(path,body,token,method=body?"POST":"GET")=>fetch("http://127.0.0.1:"+port+"/api/"+path,{
    method,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:body&&JSON.stringify(body)
  });
  async function register(email){
    const response=await call("auth/register",{email,password:"dummy-passphrase"});
    assert.equal(response.status,200);
    return (await response.json()).token;
  }
  const loginRes = await call("auth/login", { email: env.ADMIN_EMAIL, password: adminPw });
  assert.equal(loginRes.status, 200);
  const owner = (await loginRes.json()).token, other = await register("other@example.test");
  const task={prompt:"Menü çok geniş",tag:"nav",autoModel:true};
  const first=await call("ai/design",task,owner);
  assert.equal(first.status,200);
  const result=await first.json();
  assert.equal(result.model,model);
  assert.equal(result.skill,"");
  assert.deepEqual(result.values,{gap:8});
  const saved={name:"Dar menü",instruction:result.recipe};
  assert.equal((await call("design-skills",saved)).status,401);
  for(const invalid of [null,[],true,42,"metin",{name:123,instruction:"Tercih"},{name:" ",instruction:"Tercih"},{name:"a".repeat(81),instruction:"Tercih"}]){
    const response=await fetch("http://127.0.0.1:"+port+"/api/design-skills",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+owner},body:JSON.stringify(invalid)});
    assert.equal(response.status,400,"invalid input must not save a preference or produce a server error");
  }
  for(const name of [".","..","bozuk\uD800","kontrol\u0000adı"]){
    assert.equal((await call("design-skills",{name,instruction:recipe},owner)).status,400,"a saved name must be editable through its encoded URL");
  }
  assert.equal((await (await call("design-skills",null,owner)).json()).skills.filter(s=>s.personal).length,0);
  for(let i=0;i<2;i++)assert.equal((await call("design-skills",saved,owner)).status,200);
  assert.equal((await call("design-skills",{...saved,instruction:"Yeni"},owner)).status,409);
  for(const [token,count] of [[owner,1],[other,0]]){
    const {skills}=await (await call("design-skills",null,token)).json();
    assert.equal(skills.filter(s=>s.name===saved.name).length,count);
  }
  const second=await call("ai/design",{...task,skill:saved.name,autoModel:false,model:mini},owner);
  assert.equal(second.status,200);
  assert.equal((await second.json()).model,mini);
  assert.equal(calls.length,2);
  assert.ok(calls[1].messages[1].content.includes(recipe));
  const locked=await call("ai/design",{...task,model:mini,modelLocked:true},owner);
  assert.equal(locked.status,200);
  assert.equal((await locked.json()).model,mini,"manual model lock wins over a stale autoModel flag and the skill default");

  // Saved aesthetics remain editable and removable, with account ownership
  // checked on every mutation (including names encoded in the URL).
  const url="design-skills/"+encodeURIComponent(saved.name);
  const replacement={name:"Çerçevesiz / parlak",instruction:"Kartları çerçevesiz göster; son isteğim bu tercihi değiştirebilir."};
  assert.equal((await call(url,replacement,null,"PUT")).status,401);
  assert.equal((await call(url,null,null,"DELETE")).status,401);
  assert.equal((await call(url,replacement,other,"PUT")).status,404);
  assert.equal((await call(url,null,other,"DELETE")).status,404);
  assert.equal((await call("design-skills/"+encodeURIComponent("Marka stilini uygula"),replacement,owner,"PUT")).status,404);
  assert.equal((await call("design-skills/"+encodeURIComponent("Marka stilini uygula"),null,owner,"DELETE")).status,404);
  assert.equal((await call("design-skills/%ZZ",replacement,owner,"PUT")).status,400);
  assert.equal((await call(url,{...replacement,instruction:" "},owner,"PUT")).status,400);
  const changed=await call(url,replacement,owner,"PUT");
  assert.equal(changed.status,200);
  assert.deepEqual((await changed.json()).skill,{...replacement,personal:true,tags:[]});
  assert.equal((await call(url,replacement,owner,"PUT")).status,404,"renamed entries do not leave a second copy");
  const changedUrl="design-skills/"+encodeURIComponent(replacement.name);
  assert.equal((await call(changedUrl,{...replacement,name:"Marka stilini uygula"},owner,"PUT")).status,409);
  assert.equal((await call("design-skills",saved,owner)).status,200);
  assert.equal((await call(changedUrl,{...replacement,name:saved.name},owner,"PUT")).status,409);
  assert.equal((await call("design-skills",replacement,other)).status,200,"each account owns its own instruction namespace");
  const noSelection=await call("ai/design",{...task,autoModel:false,model:mini},owner);
  assert.equal(noSelection.status,200);
  assert.equal((await noSelection.json()).skill,"");
  assert.ok(!calls.at(-1).messages[1].content.includes(replacement.instruction),"saved preferences are not silently injected without selection");
  assert.equal((await call(changedUrl,null,owner,"DELETE")).status,200);
  assert.equal((await call(changedUrl,null,owner,"DELETE")).status,404);
  const ownerItems=(await (await call("design-skills",null,owner)).json()).skills;
  const otherItems=(await (await call("design-skills",null,other)).json()).skills;
  assert.ok(!ownerItems.some(item=>item.name===replacement.name));
  assert.ok(otherItems.some(item=>item.name===replacement.name),"deleting a preference never touches another account");
});
