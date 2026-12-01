// Executes the actual media handlers and host callbacks without React, a browser,
// credentials or live provider requests. Deferred promises expose lifecycle races.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const hostSource = fs.readFileSync(new URL("../../catalog/connector-host.js", import.meta.url), "utf8");
const start = source.indexOf("function canvaReturnMatches("), media = source.indexOf("function MediaStudio(", start);
const end = source.indexOf(" const seg=(items,val,set)", media);
assert.ok(start >= 0 && media > start && end > media, "Actual media handler boundaries must exist");
const executable = source.slice(start, end) + `return {generate,cancel,connectHf,openCanva,exportCanva,linkCanva,addToStage,
  setPrompt,setType,setAspect,setKey,pop,state:{tab,busy,err,prompt,type,job,pending,result,design,cstate}};}`;
const plain = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
const job = {id: "job/a?b", status: "queued", prompt: "A saved scene", type: "image"};
const design = {id: "design-1", edit_url: "https://www.canva.com/design/design-1/edit"};
const completed = {status: "completed", kind: "image", url: "https://media.example/result.png"};
const exported = {status: "success", url: "https://media.example/design.png"};

function hooks() {
  const slots = []; let cursor = 0, effects = [];
  return {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = {value: typeof initial === "function" ? initial() : initial};
      return [slots[index].value, next => {slots[index].value = typeof next === "function" ? next(slots[index].value) : next;}];
    },
    useRef(value) {const index = cursor++; return (slots[index] ||= {current: value});},
    useEffect(run, deps) {
      const index = cursor++, old = slots[index];
      if (!old || !deps || deps.some((value, i) => !Object.is(value, old.deps?.[i]))) {
        effects.push(() => {old?.cleanup?.(); slots[index] = {deps: deps && [...deps], cleanup: run()};});
      }
    },
    useCallback(fn, deps) {
      const index = cursor++, old = slots[index];
      if (!old || deps.some((value, i) => !Object.is(value, old.deps[i]))) slots[index] = {value: fn, deps: [...deps]};
      return slots[index].value;
    },
    begin() {cursor = 0; effects = [];},
    commit() {for (const run of effects) run(); effects = [];},
    unmount() {for (const slot of slots) slot.cleanup?.();}
  };
}

function harness({owner = "account-a", persisted = {}, onResult, popupBlocked = false} = {}) {
  const react = hooks(), requests = [], outputs = [], additions = [], notices = [], patches = [], writes = [], windows = [];
  const storage = new Map(Object.entries(plain(persisted))), listeners = new Map(), intervals = new Map(), waits = [];
  let nextTimer = 0, handlers, closed = 0;
  const auth = {user: {id: owner, higgsfield: "1234", canva: true}, patch: value => patches.push(plain(value)), refresh: async () => {}};
  const props = {auth, health: {canva: true}, context: "Project A", initialPrompt: "A mountain at dusk",
    toast: message => notices.push(message), openAuth() {}, close: () => {closed++;},
    onAdd: value => additions.push(plain(value)), onResult: onResult || (value => outputs.push(plain(value)))};
  const environment = {
    ...react, URL, URLSearchParams, DOMException, Date, Event, console,
    API: "https://api.gitmapp.test", location: {origin: "https://app.gitmapp.test", href: ""}, oauthBlocked: () => false,
    api: (method, url, body, signal) => new Promise((resolve, reject) => requests.push({method, url, body: plain(body), signal, resolve, reject})),
    LS: {get: (key, fallback) => plain(storage.has(key) ? storage.get(key) : fallback), set: (key, value) => {storage.set(key, plain(value)); writes.push({key, value: plain(value)});}},
    wait: ms => new Promise(resolve => waits.push({ms, resolve})),
    setInterval: (run, delay) => {const id = ++nextTimer; intervals.set(id, {run, delay}); return id;},
    clearInterval: id => intervals.delete(id),
    addEventListener: (event, fn) => {if (!listeners.has(event)) listeners.set(event, new Set()); listeners.get(event).add(fn);},
    removeEventListener: (event, fn) => listeners.get(event)?.delete(fn),
    window: {open: (...args) => {const popup = popupBlocked ? null : {closed: false}; windows.push({args, popup}); return popup;}}
  };
  const context = vm.createContext(environment); vm.runInContext(executable, context);
  const render = (next = {}) => {Object.assign(props, next); react.begin(); handlers = context.MediaStudio(props); react.commit(); return handlers;};
  render();
  return {auth, props, requests, outputs, additions, notices, patches, writes, windows, storage, intervals,
    render, get handlers() {return handlers;}, state: () => plain(render().state), closed: () => closed,
    unmount: react.unmount, matches: context.canvaReturnMatches,
    message: event => {for (const fn of [...(listeners.get("message") || [])]) fn(event);},
    tick: () => {for (const timer of [...intervals.values()]) timer.run();},
    releaseWaits: () => {for (const timer of waits.splice(0)) timer.resolve();}
  };
}
async function until(check) {
  for (let i = 0; i < 30; i++) {if (check()) return; await new Promise(resolve => setImmediate(resolve));}
  assert.fail("Controlled handler did not reach the expected asynchronous step");
}
const saved = (values, owner = "account-a") => ({["media-work:" + owner]: values});

test("Higgsfield double submission creates one job, then reports one terminal result", async () => {
  const h = harness(), running = h.handlers.generate(); await h.handlers.generate();
  assert.equal(h.requests.length, 1); assert.equal(h.requests[0].method, "POST");
  h.requests[0].resolve(job); await until(() => h.requests.length === 2);
  assert.equal(h.requests[1].url, "/api/media/higgsfield/" + encodeURIComponent(job.id));
  h.requests[1].resolve(completed); await running;
  assert.equal(h.outputs.length, 1); assert.equal(h.state().busy, "");
  assert.equal(h.storage.get("media-work:account-a").higgsfield, null); h.unmount();
});

test("A disconnected Higgsfield poll retains its identity and resumes with GET, never another charged POST", async () => {
  const h = harness(), running = h.handlers.generate();
  h.requests[0].resolve(job); await until(() => h.requests.length === 2);
  h.requests[1].reject(new TypeError("Failed to fetch")); await running;
  const pending = h.state().pending;
  assert.equal(pending.id, job.id); assert.match(h.state().err, /İş kaydı korundu/);
  await h.handlers.generate(); assert.equal(h.requests.length, 2, "Unresolved work blocks a replacement generation");
  const resumed = h.render().generate(pending);
  assert.equal(h.requests[2].method, "GET"); assert.equal(h.requests[2].url, h.requests[1].url);
  h.requests[2].resolve(completed); await resumed;
  assert.equal(h.requests.filter(r => r.method === "POST").length, 1); assert.equal(h.outputs.length, 1); h.unmount();
});

test("Repeated cancellation sends one request; failed cancellation preserves a resumable record", async () => {
  const h = harness({persisted: saved({higgsfield: job})});
  const cancel = h.handlers.cancel(), repeated = h.handlers.cancel();
  for (const request of h.requests) request.reject(new Error("Provider unavailable"));
  await Promise.all([cancel, repeated]);
  assert.equal(h.requests.length, 1); assert.match(h.requests[0].url, /\/cancel$/);
  assert.equal(h.storage.get("media-work:account-a").higgsfield.id, job.id);
  assert.equal(h.state().pending.id, job.id); assert.match(h.state().err, /İptal doğrulanamadı/); h.unmount();
});

test("Cancelling a pending Higgsfield job cannot invalidate an in-flight Canva export", async () => {
  const h = harness({persisted: saved({higgsfield: job, design, canva: {id: "export-1", designId: design.id}})});
  const exporting = h.handlers.exportCanva(); await h.handlers.cancel();
  assert.equal(h.requests.length, 1); assert.match(h.requests[0].url, /canva\/export\/export-1$/);
  h.requests[0].resolve(exported); await exporting;
  assert.equal(h.state().cstate, "done"); assert.equal(h.outputs.length, 1);
  assert.equal(h.storage.get("media-work:account-a").higgsfield.id, job.id); h.unmount();
});

test("A Canva export has one POST and resumes the same export ID after polling failure", async () => {
  const h = harness({persisted: saved({design})}), exporting = h.handlers.exportCanva(); await h.handlers.exportCanva();
  assert.equal(h.requests.length, 1); assert.deepEqual(h.requests[0].body, {design_id: design.id});
  h.requests[0].resolve({id: "export/known"}); await until(() => h.requests.length === 2);
  h.requests[1].reject(new TypeError("Failed to fetch")); await exporting;
  assert.equal(h.state().cstate, "paused"); assert.equal(h.storage.get("media-work:account-a").canva.id, "export/known");
  const resumed = h.handlers.exportCanva();
  assert.equal(h.requests[2].method, "GET"); assert.equal(h.requests[2].url, h.requests[1].url);
  h.requests[2].resolve(exported); await resumed;
  assert.equal(h.outputs.length, 1); assert.equal(h.state().cstate, "done");
  assert.equal(h.requests.filter(r => r.method === "POST").length, 1); h.unmount();
});

for (const provider of ["higgsfield", "canva"]) {
  for (const boundary of ["unmount", "account swap"]) {
    test(`${provider}: a ${boundary} between poll resolution and caller continuation suppresses the result`, async () => {
      const record = provider === "higgsfield" ? {higgsfield: job} : {design, canva: {id: "export-1", designId: design.id}};
      const h = harness({persisted: saved(record)});
      const running = provider === "higgsfield" ? h.handlers.generate(job) : h.handlers.exportCanva();
      h.requests[0].resolve(provider === "higgsfield" ? completed : exported);
      // poll() first observes a valid response, then resolves its own promise.
      // This queued lifecycle change runs before the caller's await continuation.
      queueMicrotask(() => boundary === "unmount" ? h.unmount() : h.render({auth: {...h.auth, user: {id: "account-b"}}}));
      await running;
      assert.equal(h.outputs.length, 0); assert.equal(h.additions.length, 0);
      assert.equal(h.storage.has("media-work:account-b"), false);
      assert.deepEqual(h.storage.get("media-work:account-a"), record);
      if (boundary !== "unmount") h.unmount();
    });
  }
}

test("Reopening another account's workspace never restores the previous account's work", () => {
  const records = saved({higgsfield: job, design, canva: {id: "export-1"}});
  const a = harness({persisted: records}); a.unmount();
  const b = harness({owner: "account-b", persisted: records});
  assert.equal(b.state().pending, null); assert.equal(b.state().design, null); assert.equal(b.state().result, null);
  assert.equal(b.state().cstate, ""); b.unmount();
});

test("A blocked Canva popup keeps the created design available without silently creating another", async () => {
  const h = harness({popupBlocked: true}), opening = h.handlers.openCanva(); await h.handlers.openCanva();
  assert.equal(h.requests.length, 1); h.requests[0].resolve(design); await opening;
  assert.deepEqual(h.state().design, design); assert.equal(h.state().cstate, "edit");
  assert.match(h.state().err, /Açılır pencere engellendi/); assert.deepEqual(h.storage.get("media-work:account-a").design, design); h.unmount();
});

test("Canva return requires the exact opened window, API origin, and message type", async () => {
  const h = harness({persisted: saved({design})}), popup = {closed: false}; h.handlers.pop.current = popup;
  const valid = {source: popup, origin: "https://api.gitmapp.test", data: {gm: "canva-return"}};
  for (const event of [{...valid, source: {}}, {...valid, source: null}, {...valid, origin: "https://api.gitmapp.test.evil.example"},
    {...valid, origin: "https://app.gitmapp.test"}, {...valid, origin: "null"}, {...valid, data: {gm: "other"}}]) {
    assert.equal(h.matches(event, popup, "https://api.gitmapp.test", "https://app.gitmapp.test"), false);
    h.message(event);
  }
  assert.equal(h.requests.length, 0);
  assert.equal(h.matches(valid, popup, "https://api.gitmapp.test", "https://app.gitmapp.test"), true);
  assert.equal(h.matches(valid, popup, "http://[", "https://app.gitmapp.test"), false);
  h.message(valid); h.message(valid); assert.equal(h.requests.length, 1, "Duplicate trusted returns share the same export lock");
  h.requests[0].resolve({id: "trusted-export"}); await until(() => h.requests.length === 2);
  h.requests[1].resolve(exported); await until(() => h.outputs.length === 1); h.unmount();
});

test("A late media import cannot add to a closed caller's project", async () => {
  const h = harness({persisted: saved({higgsfield: job})}), running = h.handlers.generate(job);
  h.requests[0].resolve(completed); await running; h.render();
  const adding = h.handlers.addToStage(); assert.equal(h.requests[1].url, "/api/media/fetch");
  h.unmount(); h.requests[1].resolve({data: "data:image/png;base64,AA=="}); await adding;
  assert.equal(h.additions.length, 0); assert.equal(h.closed(), 0);
});

function connectorHarness() {
  const react = hooks(), requests = [], patches = [], navigations = [], notices = [], writes = [];
  const global = {confirm: () => true, location: {assign: value => navigations.push(value)}, open() {}, GM_CONNECTOR_CENTER: () => function Center() {}};
  const env = vm.createContext({window: global, URLSearchParams}); vm.runInContext(hostSource, env);
  const factory = global.GM_CONNECTOR_HOST({React: react, html: (strings, ...values) => ({strings: [...strings], values}),
    Icon() {}, UiDialog() {}, GhTokenForm() {}, AppIntegrationsPage() {}, API: "https://api.gitmapp.test",
    LS: {set: (key, value) => writes.push({key, value})},
    api: (method, url, body, signal) => new Promise((resolve, reject) => requests.push({method, url, body, signal, resolve, reject}))});
  let props = {auth: {user: {id: "account-a"}, patch: value => patches.push(plain(value)), refresh: async () => {}},
    toast: value => notices.push(value), go() {}, openAuth() {}, onPrompt() {}, onUseProvider() {}};
  let tree;
  const render = next => {props = {...props, ...next}; react.begin(); tree = factory(props); react.commit(); return tree;}; render();
  const find = (value, name) => {
    if (Array.isArray(value)) {for (const child of value) {const found = find(child, name); if (found) return found;}}
    else if (value?.strings) {
      const index = value.strings.findIndex(part => new RegExp("\\b" + name + "=$").test(part));
      if (index >= 0) return value.values[index];
      return find(value.values, name);
    }
  };
  return {requests, patches, navigations, notices, writes, render, unmount: react.unmount,
    action: value => find(tree, "onAction")(value), auth: props.auth};
}

test("Connector OAuth responses cannot redirect or persist a return route after an account swap", async () => {
  const h = connectorHarness(), starting = h.action({connector: {id: "google", name: "Google"}, action: {id: "connect", kind: "oauth"}});
  h.render({auth: {...h.auth, user: {id: "account-b"}}}); h.requests[0].resolve({link: "one-use-ticket"}); await starting;
  assert.deepEqual(h.navigations, []); assert.deepEqual(h.writes, []); h.unmount();
});

test("Disconnect responses cannot patch another account after the connection page unmounts", async () => {
  const h = connectorHarness(), disconnecting = h.action({connector: {id: "canva", name: "Canva"}, action: {id: "disconnect"}});
  assert.equal(h.requests[0].method, "DELETE"); h.unmount();
  h.requests[0].resolve({user: {id: "account-a", canva: false}}); await disconnecting;
  assert.deepEqual(h.patches, []);
});
