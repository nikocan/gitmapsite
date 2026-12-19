import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {registerMcpConnections} from "./mcp-connections.mjs";
import {registerAgentMcpActions,postPublic} from "./agent-mcp-actions.mjs";

function setup(t){
  const db=new DatabaseSync(":memory:"),routes=new Map(),calls=[];
  t.after(()=>db.close());
  const route=(m,p,fn)=>routes.set(m+" "+p,fn);
  function need(v,status,message){if(!v)throw Object.assign(new Error(message),{status})}
  registerMcpConnections({db,route,need,encKey:x=>x,decKey:x=>x});
  db.exec("CREATE TABLE dot_agents(id TEXT,owner_id TEXT,active INTEGER); INSERT INTO dot_agents VALUES('a','u',1),('b','u',1),('c','v',1),('off','u',0)");
  const tool={name:"stok_bul",description:"Stok",inputSchema:{type:"object",properties:{sku:{type:"string",minLength:1},qty:{type:"integer",minimum:0}},required:["sku"]}};
  const pair={server:"s",tool:tool.name},state={time:1,tool,fail:false};
  db.prepare("INSERT INTO user_mcp_servers(id,user_id,name,url,status,tools_json,enc_token) VALUES('s','u','Depo','https://store.example.com/mcp','connected',?,'key123')").run(JSON.stringify([tool]));
  const post=async(url,h,m)=>{
    calls.push(m);
    if(m.method==="initialize")return {session:"one",body:{id:m.id,result:{protocolVersion:"2025-06-18"}}};
    assert.equal(h["Mcp-Session-Id"],"one");assert.equal(h["MCP-Protocol-Version"],"2025-06-18");
    if(m.method==="notifications/initialized"){assert.equal(m.id,undefined);return {}}
    if(m.method==="tools/list"){state.onList?.();return {body:{id:m.id,result:{tools:[state.tool]}}}}
    assert.equal(m.method,"tools/call");
    return {body:{id:m.id,result:{content:[{type:"text",text:"7 key123"}],isError:state.fail}}};
  };
  registerAgentMcpActions({db,route,need,post,now:()=>state.time,retiredAi:()=>false,buildHeaders:()=>({Authorization:"Bearer key123"})});
  const run=async (action="",body={},id="a",uid="u")=>routes.get((action?"POST":"GET")+" /api/dot-factory/agents/:id/mcp"+(action?"/"+action:""))({params:{id},body,user:uid?{id:uid}:null});
  const grant=(enabled=true)=>run("permission",{...pair,enabled});
  const preview=(args={sku:"X1"})=>run("preview",{...pair,arguments:args});
  const yes=(ticket,extra={})=>run("confirm",{approve:true,ticket,...extra});
  return {db,run,grant,preview,yes,calls,state,routes};
}
test("Sahip, asistan ve araç izni birbirinden bağımsız",async t=>{
  const {run,grant,preview,calls}=setup(t);
  await assert.rejects(run("",{},"a",null),{status:401});
  await assert.rejects(run("",{},"a","v"),{status:404});
  await assert.rejects(run("",{},"off"),{status:404});
  await assert.rejects(preview(),{status:403});
  await grant();assert.equal((await run()).tools[0].granted,true);
  assert.equal((await run("",{},"b")).tools[0].granted,false);
  assert.deepEqual((await run("",{},"c","v")).tools,[]);
  assert.equal(calls.length,0);
});
test("Onaylanan alanlar sabit, çift dokunuş tek çağrı, anahtar ve parametreler geçmişe girmez",async t=>{
  const {grant,preview,yes,calls,run}=setup(t);await grant();
  const {ticket}=await preview();assert.equal(calls.length,0);
  const one=yes(ticket,{arguments:{sku:"changed"}});
  await assert.rejects(yes(ticket),{status:409});
  assert.equal((await one).output,"7 [gizli]");
  assert.deepEqual(calls.map(x=>x.method),["initialize","notifications/initialized","tools/list","tools/call"]);
  assert.deepEqual(calls.at(-1).params.arguments,{sku:"X1"});
  const a=await run();assert.equal(a.history[0].status,"done");
  assert.doesNotMatch(JSON.stringify(a),/key123|X1/);
});
test("İptal, süre aşımı, araç kaldırma ve farklı asistan çağrıyı engeller",async t=>{
  const {grant,preview,yes,run,calls,state}=setup(t);await grant();
  let {ticket}=await preview();
  await assert.rejects(run("confirm",{approve:true,ticket},"b"),{status:409});
  assert.equal((await run("confirm",{ticket,approve:false})).cancelled,true);
  await assert.rejects(yes(ticket),{status:409});
  ticket=(await preview()).ticket;state.time+=120001;
  await assert.rejects(yes(ticket),{status:409});
  ticket=(await preview()).ticket;await grant(false);await grant();
  await assert.rejects(yes(ticket),{status:409});assert.equal(calls.length,0);
});
test("Şema değişince veya oturumda yetki kalkınca tools/call yapılmaz",async t=>{
  const {grant,preview,yes,calls,state,db}=setup(t);await grant();
  state.tool.description="Farklı amaç";await assert.rejects(yes((await preview()).ticket),{status:502});
  state.tool.description="Stok";state.onList=()=>db.exec("UPDATE user_mcp_servers SET enabled=0");
  await assert.rejects(yes((await preview()).ticket),{status:502});
  assert.ok(!calls.some(x=>x.method==="tools/call"));
});
test("Hatalı veri, bilinmeyen alan ve bağlantı değişikliği reddedilir",async t=>{
  const {grant,preview,yes,db,calls}=setup(t);await grant();
  for(const args of [{},{sku:""},{sku:"a",qty:-1},{sku:"a",extra:true},{sku:"x".repeat(9000)}])await assert.rejects(preview(args),{status:400});
  const {ticket}=await preview();db.exec("UPDATE user_mcp_servers SET url='https://other.example.com/mcp'");
  await assert.rejects(yes(ticket),{status:409});assert.equal(calls.length,0);
});
test("Servis hatasını başarı sayma, istemsiz yeniden deneme yapma",async t=>{
  const {grant,preview,yes,state,run}=setup(t);state.fail=true;await grant();
  const {ticket}=await preview();await assert.rejects(yes(ticket),{status:502});
  await assert.rejects(yes(ticket),{status:409});assert.equal((await run()).history[0].status,"unconfirmed");
});
test("Yalnız genel HTTPS hedefleri kabul edilir",async()=>{
  for(const url of ["http://example.org","https://localhost","https://127.0.0.1","https://[::1]","https://10.0.0.1"])await assert.rejects(postPublic(url,{},{}));
});
