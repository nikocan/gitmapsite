// Actual save/load/incoming handlers: pending approval must survive reopening a workspace.
// node --test tools/acceptance/v6279-plan-persistence.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {randomUUID} from "node:crypto";
import test from "node:test";

const source = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
function section(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a, "Actual source section must exist: " + start);
  return source.slice(a, b);
}
const todoSource = section("function readStudioTodo(", "function TodoCard(");
const scopeSource = section("function studioScope(", "\n// A first cloud save");
const analysisSource = source.match(/const analysisKey=.*;/)[0];
const planInit = source.match(/\[plan,setPlan\]=([^;]+);/)[1];
const saveSource = section("function savePlan(", "\n function saveTodo(");
const switchSource = section("function switchProject(", "\n function workOnBranch(");
const incomingSource = section("useEffect(()=>{if(incoming){", "\n useEffect(()=>{if(!busy)return;");
const openSource = section("const openSession=async rec=>{", "\n const addPageTo=");
const planSource = section("function splitStudioPlan(", "\nfunction StudioPlanEdit(");
const cardSource = section("const planCard=()=>", "\n useEffect(()=>{if(st.html&&GM_INTERNAL");

function storage() {
  const records = new Map();
  return {
    get(key, fallback) {return records.has(key) ? structuredClone(records.get(key)) : fallback;},
    set(key, value) {records.set(key, structuredClone(value)); return true;},
    del:key => records.delete(key)
  };
}
function text(value) {
  if (Array.isArray(value)) return value.map(text).join("");
  if (value && Array.isArray(value.strings)) return value.strings.map((part, index) => part + text(value.values[index])).join("");
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
const project = (id, chatId = "chat-a") => ({appId:id, draftId:"draft-" + id, chatId, title:"Proje " + id, html:"<main>Çalışan uygulama</main>", msgs:[], gitContext:null});

function harness(LS, account, initial) {
  const calls = {api:[], toast:[], incoming:0};
  const c = {
    LS, account, sessAcct:account, st:structuredClone(initial), auth:{user:{id:account}}, crypto:{randomUUID},
    busy:false, todo:null, prefs:{mode:"planli"}, modelPreference:{choice:null}, routeChoice:{provider:"gitmapp",autoModel:true}, incoming:null, window:{},
    epoch:{current:0}, renderEpoch:0, chatPending:{current:null}, autoFixed:{current:null}, abortRef:{current:null}, jobRef:{current:null},
    stopRef:{current:false}, recRef:{current:null}, lastRetry:{current:null}, proposedTitle:{current:""}, viewRef:{current:"beceriler"},
    TPL_DEVICES:[], lookupDesign:() => null,
    closeFocus:() => true, canLeaveStudio:() => true, beginProjectChange:() => 1, projectActive:() => true,
    sessSnap() {}, sessPatch() {}, sessDel() {}, hasLocalDraft:() => false,
    studioSource:html => ({html}),
    toast:message => calls.toast.push(message),
    api:async (method, path) => {calls.api.push({method, path}); return {msgs:null};},
    useState:initialValue => [typeof initialValue === "function" ? initialValue() : initialValue, c.setPlan],
    useEffect:run => run(),
    html:(strings, ...values) => ({strings:[...strings], values}),
    approvePlan() {}, requestPlan() {}, editItem() {},
    ...Object.fromEntries([...new Set((switchSource + incomingSource + openSource).match(/\bset[A-Z]\w*(?=\()/g))].map(name => [name, () => {}])),
    setPlan:next => {c.plan = next;},
    setTodo:next => {c.todo = next;},
    setSt:next => {c.st = typeof next === "function" ? next(c.st) : next;},
    setIncoming:next => {c.incoming = next; calls.incoming++;},
    clearIncoming:() => {c.incoming = null;}
  };
  const context = vm.createContext(c);
  vm.runInContext(scopeSource + "\n" + analysisSource + "\n" + todoSource, context);
  c.scope = c.studioScope(account, initial);
  c.editKey = vm.runInContext("analysisKey(scope,st.chatId)", context);
  vm.runInContext("var plan=" + planInit + "[0];\n" + saveSource + "\n" + switchSource + "\n" + openSource + "\n" + planSource + "\n" + cardSource, context);
  return {
    c, calls,
    savePlan(prompt) {
      c.requestText = "1. Mevcut ekranı incele\n2. Menü akışını düzelt\n3. Mobil görünümü doğrula";
      c.requestPrompt = prompt;
      vm.runInContext("const items=splitStudioPlan(requestText);savePlan({prompt:requestPrompt,text:studioPlanText(items),items,im:{}})", context);
      return structuredClone(c.plan);
    },
    card() {return text(vm.runInContext("planCard()", context)).replace(/<[^>]*>/g, " ");},
    receive(incoming) {c.incoming = incoming; vm.runInContext(incomingSource, context);},
    async openHistory(record) {
      c.record = record;
      assert.equal(await vm.runInContext("openSession(record)", context), true);
      assert.ok(c.incoming, "History opening supplies the stored snapshot to Studio");
      vm.runInContext(incomingSource, context);
    }
  };
}

test("Pending plan survives reload and reopening the same history snapshot with its approval controls", async () => {
  const LS = storage(), account = "qa-owner", initial = project(41);
  const first = harness(LS, account, initial), expected = first.savePlan("Bu proje için iyileştirme planı çıkar");
  const messages = [{role:"user", content:expected.prompt}, {role:"assistant", log:{kind:"plan", running:false, events:["plan"]}}];
  LS.set("studioMsgs:" + first.c.scope, messages);
  LS.set("sessSnap:" + first.c.scope, initial);

  const reloaded = harness(LS, account, initial);
  assert.deepEqual(reloaded.c.plan, expected, "The real state initializer restores the pending plan");
  await reloaded.openHistory({key:first.c.scope, kind:"dev", appId:initial.appId});
  assert.deepEqual(reloaded.c.plan, expected, "Incoming handling must retain switchProject's restored plan");
  assert.equal(reloaded.c.st.msgs.at(-1).log.kind, "plan");
  assert.match(reloaded.card(), /Geliştirmeyi başlat/);
  assert.match(reloaded.card(), /Vazgeç/);
  assert.match(reloaded.card(), /Mobil görünümü doğrula/);
  assert.deepEqual(LS.get("studioPlan:" + first.c.editKey, null), expected);
  assert.equal(reloaded.calls.api.length, 0, "Locally stored history and plan do not need server chat messages");
});

test("Opening a fresh project clears the previous approval card without deleting the previous plan", () => {
  const LS = storage(), h = harness(LS, "qa-owner", project(41)), expected = h.savePlan("Önceki projenin planı");
  h.receive({...project(null, undefined), draftId:"new-draft", chatId:null, title:"", html:"", msgs:[], openDesign:false});
  assert.equal(h.c.plan, null);
  assert.equal(h.card(), "");
  assert.deepEqual(LS.get("studioPlan:" + h.c.editKey, null), expected);
});

test("Stored plans are isolated by user, project and chat while matching projects restore their own plan", () => {
  const LS = storage(), a = harness(LS, "qa-owner", project(41));
  const aPlan = a.savePlan("Birinci proje planı");
  const b = harness(LS, "qa-owner", project(42)), bPlan = b.savePlan("İkinci proje planı");
  a.receive({...project(42), openDesign:false});
  assert.deepEqual(a.c.plan, bPlan);
  assert.notEqual(a.c.plan.prompt, aPlan.prompt);

  const otherUser = harness(LS, "qa-other", project(41));
  otherUser.receive({...project(41), openDesign:false});
  assert.equal(otherUser.c.plan, null);
  assert.equal(otherUser.card(), "");

  const otherChat = harness(LS, "qa-owner", project(41, "chat-b"));
  otherChat.receive({...project(41, "chat-b"), openDesign:false});
  assert.equal(otherChat.c.plan, null);
  assert.equal(otherChat.card(), "");
  assert.deepEqual(LS.get("studioPlan:" + a.c.editKey, null), aPlan);
  assert.deepEqual(LS.get("studioPlan:" + b.c.editKey, null), bPlan);
});
