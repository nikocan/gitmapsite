import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {normalizeMobileUi} from "./a2ui-catalog.mjs";
import {renderPersonalAgentMobileAppHtml} from "./personal-agent-mobile-app.mjs";

test("Telefon ana ekranı tek bir geçerli katalog numarası saklar",()=>{
  for(let id=1;id<=50;id++){
    const saved=normalizeMobileUi({phoneTheme:id});
    assert.equal(normalizeMobileUi(JSON.parse(JSON.stringify(saved))).phoneTheme,id);
  }
  for(const phoneTheme of [0,-1,51,1.5,null,"3",{},[2],"<svg>"])
    assert.equal(normalizeMobileUi({phoneTheme}).phoneTheme,undefined);
});
test("Telefon kabuğunda 50 benzersiz tema ve derlenebilir betikler var",()=>{
  const html=renderPersonalAgentMobileAppHtml({agent:{id:"A1",name:"Test"},initialData:{agent:{phoneTheme:1}}});
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
  scripts.forEach(src=>new vm.Script(src));
  const window={};
  vm.runInNewContext(scripts.find(s=>s.includes("window.GitmappPhoneThemes={")), {window});
  const list=window.GitmappPhoneThemes.themes;
  assert.equal(new Set(list.map(t=>t.name)).size,50);
  list.forEach((t,i)=>{assert.equal(t.id,i+1);assert.equal(t.actions.length,2)});
});
import {registerAssistantShowcase} from "./assistant-showcase.mjs";
import {registerPersonalAgentMobileApp} from "./personal-agent-mobile-app.mjs";
import {DatabaseSync} from "node:sqlite";
import {randomBytes} from "node:crypto";
test("Telefon teması kaydı ve Stüdyo uygulamaları sahiplik sınırını korur",async()=>{
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT, name TEXT);
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE dot_agents(
      id TEXT PRIMARY KEY, owner_id TEXT, name TEXT, role_title TEXT, persona TEXT,
      category TEXT, icon TEXT, accent TEXT, voice_style TEXT, atmosphere TEXT,
      avatar_url TEXT, style_preset TEXT, connectors_json TEXT, onboarding_done INT,
      proactive_on INT, mobile_ui_json TEXT, permissions_json TEXT, cloud_active INT,
      hub_agent_id TEXT, last_heartbeat TEXT, active INT, version INT, created TEXT, updated TEXT
    );
    CREATE TABLE dot_modules(
      id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, slug TEXT, title TEXT,
      kind TEXT, icon TEXT, color TEXT, description TEXT, schema_json TEXT,
      kpis_json TEXT, version INT, archived INT DEFAULT 0, created TEXT, updated TEXT
    );
    CREATE TABLE dot_records(
      id TEXT PRIMARY KEY, owner_id TEXT, module_id TEXT, agent_id TEXT,
      title TEXT, status TEXT, amount_kurus INT, data_json TEXT, source TEXT,
      archived INT DEFAULT 0, created TEXT, updated TEXT
    );
    CREATE TABLE dot_factory_approvals(id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, payload_json TEXT, status TEXT, decided_at TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_factory_turns(id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT, agent_id TEXT, role TEXT, channel TEXT, text TEXT, surface_json TEXT, a2ui_json TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE dot_factory_audit(id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, created TEXT DEFAULT (datetime('now')));
  `);

  db.prepare("INSERT INTO users VALUES('U1','u1@gitmapp.test','Kaan')").run();
  db.prepare("INSERT INTO users VALUES('U2','u2@gitmapp.test','Diğer')").run();
  db.prepare(`INSERT INTO dot_agents(
    id, owner_id, name, role_title, persona, category, icon, accent, voice_style, atmosphere,
    connectors_json, mobile_ui_json, permissions_json, cloud_active, active, version, created, updated
  ) VALUES('DA_SB1','U1','Atlas OS','Kişisel Agent OS','Yardımcı','ozel','sparkles','#2563eb','samimi','aurora','{}',?,?,1,1,1,datetime('now'),datetime('now'))`).run(
    JSON.stringify({ templateId: "orb-ses", surfaceTheme: "dark" }),
    JSON.stringify({ read_records: true, write_records: true, create_modules: true })
  );

  const routes = new Map();
  const kit = registerPersonalAgentMobileApp({
    db,
    route: (m, p, fn) => routes.set(`${m} ${p}`, fn),
    need: (cond, code, msg) => { if (!cond) throw Object.assign(new Error(msg), { code, status: code }); },
    rid: (n = 8) => randomBytes(n).toString("hex").slice(0, n),
    secret: "springboard-test-secret-123",
    encKey: (s) => "e:" + s,
    decKey: (s) => (String(s).startsWith("e:") ? String(s).slice(2) : String(s)),
    siteUrl: "https://gitmapp.com",
    apiBase: "https://api.gitmapp.com",
    speakForAgent: async ({ body }) => ({ reply: "CRM kuruldu.", intent: "create_module", createdModuleId: "DM_MOCK", moduleId: body?.moduleId || "" }),
  });
  db.exec("CREATE TABLE apps(id TEXT PRIMARY KEY,owner_id TEXT,title TEXT,slug TEXT,category TEXT,emoji TEXT,color TEXT,status TEXT,description TEXT); INSERT INTO apps(id,owner_id,title) VALUES('A','U1','Oti'),('B','U2','Özel')");
  registerAssistantShowcase({
    db,route:(m,p,fn)=>routes.set(m+" "+p,fn),
    rid:()=>randomBytes(12).toString("hex"),
    need:(ok,status,msg)=>{if(!ok)throw Object.assign(new Error(msg),{status})},
    ownAgent:(u,id)=>db.prepare("SELECT * FROM dot_agents WHERE id=? AND owner_id=?").get(id,u.id)
  });
  const link=routes.get("POST /api/dot-factory/agents/:id/linked-apps");
  const layout=routes.get("PATCH /api/dot-factory/mobile/:id/layout");
  const ctx={req:{headers:{}},url:new URL("https://gitmapp.com/"),user:{id:"U1"},params:{id:"DA_SB1"}};
  assert.throws(()=>link({...ctx,body:{appId:"B"}}),{status:403});
  assert.equal(link({...ctx,body:{appId:"A"}}).linkedApp.appId,"A");
  for(const phoneTheme of [1,26,50,0]){
    const {home}=await layout({...ctx,body:{phoneTheme}});
    assert.equal(home.agent.phoneTheme,phoneTheme);
    assert.deepEqual(home.linkedApps.map(x=>x.appId),["A"]);
    const row=db.prepare("SELECT mobile_ui_json FROM dot_agents WHERE id=?").get(ctx.params.id);
    assert.equal(JSON.parse(row.mobile_ui_json).phoneTheme||0,phoneTheme);
  }
  await assert.rejects(layout({...ctx,body:{phoneTheme:51}}),{status:400});
  await assert.rejects(layout({...ctx,user:{id:"U2"},body:{phoneTheme:2}}));
  db.close();
});
