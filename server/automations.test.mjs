import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { registerAutomations } from "./automations.mjs";

test("rules follow committed project transitions and are isolated by owner", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
    CREATE TABLE apps(id TEXT PRIMARY KEY,owner_id TEXT,title TEXT,status TEXT DEFAULT 'draft');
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
