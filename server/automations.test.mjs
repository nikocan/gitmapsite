import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { RULES } from "./core-agent.mjs";
import { randomUUID } from "node:crypto";
import { registerAutomations } from "./automations.mjs";

test("rules follow committed project transitions and are isolated by owner", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
    CREATE TABLE apps(id TEXT PRIMARY KEY,owner_id TEXT,title TEXT,status TEXT DEFAULT 'draft', slug TEXT);
    CREATE TABLE app_data(slug TEXT,k TEXT,v TEXT,PRIMARY KEY(slug,k));
    INSERT INTO users VALUES ('a'),('b');`);
  const routes = new Map();
  registerAutomations({ db, route: (method, path, handler) => routes.set(method + path, handler),
    need: (ok, status) => { if (!ok) throw Error(String(status)); }, str: value => value, rid: randomUUID });
  const call = (method, user, body = {}, id = "") => routes.get(method + "/api/automations" + (id ? "/:id" : ""))({
    user: user && { id: user }, body, params: { id }
  });
  const messages = () => call("GET", "a").messages.map(row => row.message);
  const rule = call("POST", "a", { event: "created", title_filter: "Ecza", message: "Kontrol et" });
  call("POST", "a", { event: "published", message: "Yayında" });
  db.exec(`INSERT INTO apps(id,owner_id,title) VALUES('1','a','EczaB2B'),('2','a','Market'),('3','b','EczaB2B');
    UPDATE apps SET status='published' WHERE id='1';
    UPDATE apps SET status='published' WHERE id='1';`);
  assert.deepEqual(messages(), ["Yayında", "Kontrol et"]);
  assert.deepEqual(call("GET", "b").messages, []);
  assert.throws(() => call("GET", null), /401/);
  assert.throws(() => call("PATCH", "b", { enabled: false }, rule.id), /404/);
  assert.throws(() => call("DELETE", "b", {}, rule.id), /404/);
  call("PATCH", "a", { enabled: false }, rule.id);
  db.exec("INSERT INTO apps(id,owner_id,title) VALUES('4','a','Ecza')");
  call("PATCH", "a", { enabled: true }, rule.id);
  db.exec("BEGIN; INSERT INTO apps(id,owner_id,title) VALUES('5','a','Ecza'); ROLLBACK;");
  assert.deepEqual(messages(), ["Yayında", "Kontrol et"]);
  call("DELETE", "a", {}, rule.id);
  assert.equal(call("GET", "a").rules.length, 1);
  db.close();
});

test("Akış connects existing and new owned apps and ignores repeated writes and disconnected accounts", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
    CREATE TABLE apps(owner_id TEXT,title TEXT,slug TEXT UNIQUE,status TEXT);
    CREATE TABLE app_data(slug TEXT,k TEXT,v TEXT,PRIMARY KEY(slug,k));
    INSERT INTO users VALUES('owner'),('other');
    INSERT INTO apps VALUES('owner','Existing','existing','draft'),('other','Other','other','published');`);
  const routes = {};
  const automations = registerAutomations({ db, route: (method,path,fn) => { routes[method+path]=fn; },
    need: (ok,code) => { if (!ok) throw Error(String(code)); }, str: val => val, rid: randomUUID });
  function call(method, path, user, body) {
    return routes[method+path]({user: db.prepare("SELECT * FROM users WHERE id=?").get(user),body});
  }
  const connect = on => call("PUT","/api/automations/connection","owner",{on});
  const rule = () => call("POST","/api/automations","owner",{event:"data_saved",message:"Kayıt değişti"});
  const history = () => call("GET","/api/automations","owner").messages;
  assert.throws(rule, /409/);
  connect(true); connect(true); rule();
  db.exec(`UPDATE apps SET status='published' WHERE slug='existing';
    INSERT INTO apps VALUES('owner','New','new','draft');
    UPDATE apps SET status='published' WHERE slug='new';
    UPDATE apps SET status='published' WHERE slug='new';
    INSERT INTO app_data VALUES('existing','k','private-value'),('other','k','v'),('new','k','v');
    UPDATE app_data SET v='v' WHERE slug='new';
    UPDATE app_data SET v='changed' WHERE slug='existing';`);
  assert.deepEqual(history().map(row=>[row.project,row.event]), [
    ["Existing","data_saved"],["New","data_saved"],["Existing","data_saved"],["New","published"],["Existing","published"]
  ]);
  assert.ok(!JSON.stringify(history()).includes("private-value"));
  connect(false);
  db.exec("UPDATE app_data SET v='stopped' WHERE slug='existing'");
  assert.equal(history().length,5);
  assert.deepEqual(RULES.akis_health.check({automations}), []);
  db.exec("DROP TRIGGER akis_changed_value");
  const [finding] = RULES.akis_health.check({automations});
  assert.match(finding.detail, /akis_changed_value/);
  assert.equal(finding.action.kind, "link");
  assert.equal(call("GET","/api/automations","other").messages.length,0);
  db.close();
});

test("Git8 upgrades existing rules and keeps previews, edits and historical inbox state separate", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
    CREATE TABLE apps(id TEXT PRIMARY KEY,owner_id TEXT,title TEXT,status TEXT DEFAULT 'draft',slug TEXT);
    CREATE TABLE app_data(slug TEXT,k TEXT,v TEXT,PRIMARY KEY(slug,k));
    CREATE TABLE automation_rules(id TEXT PRIMARY KEY,user_id TEXT,event TEXT,title_filter TEXT,message TEXT,enabled INTEGER DEFAULT 1);
    CREATE TABLE automation_messages(id INTEGER PRIMARY KEY,user_id TEXT,event TEXT,project TEXT,message TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
    INSERT INTO users VALUES('owner'),('other');
    INSERT INTO automation_rules VALUES('original','owner','created','Takvim','Eski kural',1);
    INSERT INTO automation_messages(user_id,event,project,message) VALUES('owner','created','Eski Takvim','Eski bildirim');
    CREATE TRIGGER automation_created AFTER INSERT ON apps BEGIN
      INSERT INTO automation_messages(user_id,event,project,message) VALUES(NEW.owner_id,'created',NEW.title,'legacy');
    END;`);
  const routes = new Map();
  const automations = registerAutomations({ db, route: (method,path,handler) => routes.set(method+path,handler),
    need: (condition,status) => { if (!condition) throw Error(String(status)); }, str: value => value, rid: randomUUID });
  const call = (method, path, uid = "owner", body = {}, id) =>
    routes.get(method+"/api/automations"+path)({ user:uid&&{id:uid}, body, params:{id} });
  assert.equal(call("GET","").rules[0].name,"");
  assert.equal(call("GET","").messages[0].message,"Eski bildirim");
  assert.deepEqual(automations.missingTriggers(),[]);

  const draft = {event:"published",name:"Takvim yayını",description:"Canlı sayfayı doğrula.",title_filter:"Takvim",message:"Yayını kontrol et."};
  const {id}=call("POST","","owner",draft);
  assert.throws(()=>call("POST","/preview",null,{...draft,projectTitle:"Takvim"}),/401/);
  assert.equal(call("POST","/preview","owner",{...draft,projectTitle:"takvim"}).matches,false);
  assert.deepEqual(call("POST","/preview","owner",{...draft,projectTitle:"Yeni Takvim"}),{matches:true,message:draft.message});
  assert.equal(call("GET","").messages.length,1);
  db.exec("INSERT INTO apps(id,owner_id,title) VALUES('project','owner','Yeni Takvim'); UPDATE apps SET status='published' WHERE id='project';");
  const history = call("GET","").messages;
  assert.deepEqual(history.map(item=>item.message),["Yayını kontrol et.","Eski kural","Eski bildirim"]);
  assert.equal(history[0].rule_name,draft.name);
  assert.throws(()=>call("PUT","/:id","other",draft,id),/404/);
  call("PATCH","/:id","owner",{enabled:false},id);
  call("PUT","/:id","owner",{...draft,name:"Güncel Takvim",description:"Yeni açıklama"},id);
  const saved = call("GET","").rules.find(rule=>rule.id===id);
  assert.equal(saved.name,"Güncel Takvim");
  assert.equal(saved.description,"Yeni açıklama");
  assert.equal(saved.enabled,0);
  assert.ok(saved.last_run_at);
  assert.equal(call("GET","").messages[0].rule_name,draft.name);
  assert.throws(()=>call("PATCH","/messages/:id","other",{},history[0].id),/404/);
  call("PATCH","/messages/:id","owner",{},history[0].id);
  assert.ok(call("GET","").messages[0].read_at);
  db.close();
});
