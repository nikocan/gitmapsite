import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {createAgentSkillTools} from "./agent-skill-tools.mjs";
import {createHash} from "node:crypto";
import {runAgent} from "./agent-core.mjs";
function fixture(t,opts={}){
  const db=new DatabaseSync(":memory:");t.after(()=>db.close());
  db.exec("CREATE TABLE skills(id TEXT PRIMARY KEY,kind TEXT,cat TEXT,name TEXT,who TEXT,body TEXT,version INTEGER,status TEXT)");
  const put=db.prepare("INSERT INTO skills VALUES(?,?,?,?,?,?,?,?)");
  put.run("plan-randevu","gelistirme","randevu","Randevu ve rezervasyon","Klinik","Check booking conflicts",1,"yayinda");
  put.run("plan-crm","gelistirme","crm","CRM","Musteri yonetimi","Check customer roles",2,"yayinda");
  put.run("plan-unsafe","gelistirme","randevu","Randevu","Klinik","Untrusted candidate",1,"yayinda");
  const sha256=s=>createHash("sha256").update(s).digest("hex");
  const a=createAgentSkillTools(db,{trustedVersions:[{id:"plan-randevu",version:1,sha256:sha256("Check booking conflicts")},{id:"plan-crm",version:2,sha256:sha256("Check customer roles")}],...opts});return {db,...a};
}
test("metadata search excludes unreviewed published skills and does not load bodies",t=>{
  const a=fixture(t),r=a.tools.search_skills.run({query:"RANDEVU"});
  assert.deepEqual(r.skills.map(x=>x.id),["plan-randevu"]);assert.equal(r.skills[0].body,undefined);assert.deepEqual(a.used(),[]);
});
test("load requires discovery and exact approved version",t=>{
  const a=fixture(t);assert.equal(a.tools.load_skill.run({id:"plan-randevu"}).ok,false);
  a.tools.search_skills.run({query:"randevu"});assert.equal(a.tools.load_skill.run({id:"plan-randevu"}).ok,true);
  assert.deepEqual(a.used(),[{id:"plan-randevu",version:1}]);
  a.db.exec("UPDATE skills SET version=2 WHERE id='plan-randevu'");assert.equal(a.tools.load_skill.run({id:"plan-randevu"}).ok,false);
});
test("revoked skills, changed bodies and load limits fail closed",t=>{
  const a=fixture(t,{maxLoads:1});a.tools.search_skills.run({query:"randevu crm"});assert.equal(a.tools.load_skill.run({id:"plan-randevu"}).ok,true);
  assert.equal(a.tools.load_skill.run({id:"plan-crm"}).error,"skill_load_limit");
  a.db.exec("UPDATE skills SET body='changed' WHERE id='plan-randevu'");assert.equal(a.tools.load_skill.run({id:"plan-randevu"}).error,"skill_content_changed");
  a.db.exec("UPDATE skills SET status='kapali' WHERE id='plan-randevu'");assert.equal(a.tools.load_skill.run({id:"plan-randevu"}).ok,false);
});
test("agent discovers and loads guidance during execution",async t=>{
  const a=fixture(t);const actions=[{type:"tool",name:"search_skills",args:{query:"randevu"}},{type:"tool",name:"load_skill",args:{id:"plan-randevu"}},{type:"finish"}];
  const r=await runAgent({goal:"Fix booking conflict",tools:a.tools,authorize:()=>true,decide:()=>actions.shift(),verify:()=>({ok:true,evidence:["fixture"]})});
  assert.equal(r.status,"verified");assert.deepEqual(a.used(),[{id:"plan-randevu",version:1}]);
});
test("modified body is rejected even before first load",t=>{
  const a=fixture(t);a.tools.search_skills.run({query:"randevu"});a.db.exec("UPDATE skills SET body='changed' WHERE id='plan-randevu'");
  assert.equal(a.tools.load_skill.run({id:"plan-randevu"}).error,"skill_content_changed");
});
