// Account isolation, stale responses and truthful connector/action states.
// This fixture never calls provider APIs or starts an authentication flow.
// node --test tools/acceptance/v6280-connectors.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../../catalog/connector-center.js", import.meta.url), "utf8");
const context = vm.createContext({ AbortController, Intl, Date });
vm.runInContext(source, context, { filename: "connector-center.js" });
const model = context.GM_CONNECTOR_MODEL;
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
const data = (overrides = {}) => ({ items: [{ id: "github", name: "GitHub", status: "connected", connected: true, account: "current-account", capabilities: [], actions: [], ...overrides }], checkedAt: "2026-12-01T12:00:00.000Z" });

test("Stored credentials and Google identity never become verified tool connections", () => {
  const stored = model.normalizeConnector({ id: "higgsfield", connected: true, status: "unknown", capabilities: [{ id: "generate_image", label: "Görsel üret", kind: "charge", available: true, verified: false }] });
  const google = model.normalizeConnector({ id: "google", connected: true, status: "linked", category: "identity", capabilities: [{ id: "drive", label: "Drive dosyaları", kind: "read", available: false }] });
  assert.equal(model.matches(stored, "", "connected"), false);
  assert.equal(model.matches(google, "", "connected"), false);
  assert.equal(stored.capabilities[0].verified, false);
  assert.equal(stored.capabilities[0].kind, "charge");
  assert.equal(google.capabilities[0].available, false);
  assert.equal(google.category, "productivity");
});

test("Requested scopes remain distinct from a verified grant; unknown effects fail closed", () => {
  const item = model.normalizeConnector({ id: "canva", status: "toString", scopes: { requested: ["design:content:write"], granted: null, verified: false }, capabilities: [{ id: "unrecognized", label: "Yeni iş", kind: "constructor" }] });
  assert.equal(item.status, "unknown");
  assert.equal(item.scopes.requested[0], "design:content:write");
  assert.equal(item.scopes.granted, null);
  assert.equal(item.scopes.verified, false);
  assert.equal(item.capabilities[0].kind, "unknown");
  assert.equal(item.capabilities[0].available, false);
  assert.equal(model.normalizeCatalog({ items: [null, { id: "github" }, { id: "github" }] }).items.length, 1);
});

test("A late provider response cannot overwrite a newer check even when abort is ignored", async () => {
  const pending = [], states = [];
  const resource = model.createCatalogResource({ load: options => { const next = deferred(); pending.push({ ...next, options }); return next.promise; }, onChange: snapshot => states.push(snapshot) });
  resource.setScope("account-a");
  const first = resource.refresh(), second = resource.refresh({ fresh: true, provider: "github" });
  assert.equal(pending[0].options.signal.aborted, true);
  assert.equal(pending[1].options.provider, "github");
  pending[1].resolve(data({ account: "new-account-label" })); await second;
  pending[0].resolve(data({ account: "obsolete-account-label" })); await first;
  assert.equal(resource.getSnapshot().items[0].account, "new-account-label");
  assert.equal(states.some(snapshot => snapshot.items?.[0]?.account === "obsolete-account-label"), false);
});

test("Switching accounts immediately clears data and ignores pending requests from the former account", async () => {
  const pending = [];
  const resource = model.createCatalogResource({ load: () => { const next = deferred(); pending.push(next); return next.promise; } });
  resource.setScope("account-a"); const initial = resource.refresh(); pending[0].resolve(data({ account: "private-account-a" })); await initial;
  const oldRefresh = resource.refresh(); resource.setScope("account-b");
  assert.equal(resource.getSnapshot().items, null);
  assert.equal(resource.getSnapshot().scope, "account-b");
  const newRefresh = resource.refresh(); pending[2].resolve(data({ account: "account-b" })); await newRefresh;
  pending[1].resolve(data({ account: "private-account-a" })); await oldRefresh;
  assert.equal(resource.getSnapshot().items[0].account, "account-b");
  resource.setScope("");
  assert.equal(await resource.refresh(), null);
  assert.equal(resource.getSnapshot().items, null);
});

test("Failed or malformed refreshes retain last data with a visible error and recover on retry", async () => {
  const pending = [];
  const resource = model.createCatalogResource({ load: () => { const next = deferred(); pending.push(next); return next.promise; } });
  resource.setScope("account-a");
  const initial = resource.refresh(); pending[0].resolve(data()); await initial;
  const retained = resource.getSnapshot().items;
  const failed = resource.refresh({ fresh: true }); pending[1].reject(new Error("provider failed")); await failed;
  assert.equal(resource.getSnapshot().items, retained);
  assert.match(resource.getSnapshot().error.message, /yeniden dene/);
  const malformed = resource.refresh(); pending[2].resolve({ ok: true }); await malformed;
  assert.equal(resource.getSnapshot().items, retained);
  assert.ok(resource.getSnapshot().error);
  const retry = resource.refresh(); pending[3].resolve(data({ status: "expired" })); await retry;
  assert.equal(resource.getSnapshot().error, null);
  assert.equal(resource.getSnapshot().items[0].status, "expired");
});

test("Disposal aborts transport and prevents late UI updates", async () => {
  const pending = deferred(), states = [];
  let signal;
  const resource = model.createCatalogResource({ load: options => { signal = options.signal; return pending.promise; }, onChange: snapshot => states.push(snapshot) });
  resource.setScope("account-a"); const request = resource.refresh(); const length = states.length;
  resource.dispose(); pending.resolve(data()); await request;
  assert.equal(signal.aborted, true);
  assert.equal(states.length, length);
  assert.equal(await resource.refresh(), null);
});

// Minimal hook host: exercise the actual rendered handlers with deterministic
// asynchronous responses. Native dialog/focus layout is covered by browser QA.
function componentHarness(initialProps = {}, createComponent) {
  const slots = [], pendingEffects = [];
  let cursor = 0, props = initialProps;
  const React = {
    Fragment: Symbol("Fragment"),
    createElement(type, attributes, ...children) {
      const attrs = attributes || {};
      if (attrs.ref && !attrs.ref.current) attrs.ref.current = { open: false, isConnected: true, showModal() { this.open = true; }, close() { this.open = false; }, focus() {}, getBoundingClientRect() { return { left: 0, top: 0, right: 600, bottom: 600 }; } };
      return { type, props: attrs, children };
    },
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { value: typeof initial === "function" ? initial() : initial };
      return [slots[index].value, next => { slots[index].value = typeof next === "function" ? next(slots[index].value) : next; }];
    },
    useRef(initial) { const index = cursor++; if (!(index in slots)) slots[index] = { current: initial }; return slots[index]; },
    useId() { const index = cursor++; return "connector-fixture-" + index; },
    useCallback(fn, deps) {
      const index = cursor++, old = slots[index];
      if (!old || deps.some((value, position) => !Object.is(value, old.deps[position]))) slots[index] = { value: fn, deps: [...deps] };
      return slots[index].value;
    },
    useEffect(effect, deps) {
      const index = cursor++, old = slots[index];
      if (!old || deps.some((value, position) => !Object.is(value, old.deps[position]))) {
        slots[index] = { deps: [...deps], cleanup: old?.cleanup };
        pendingEffects.push(() => { slots[index].cleanup?.(); slots[index].cleanup = effect(); });
      }
    }
  };
  const Center = createComponent ? createComponent(React) : context.GM_CONNECTOR_CENTER({ React });
  const flush = () => { while (pendingEffects.length) pendingEffects.shift()(); };
  return {
    render(next = props, effects = true) { props = next; cursor = 0; const tree = Center(props); if (effects) flush(); return tree; },
    flush,
    dispose() { for (const slot of slots) slot?.cleanup?.(); }
  };
}
function* nodes(value) {
  if (Array.isArray(value)) { for (const child of value) yield* nodes(child); }
  else if (value && typeof value === "object" && value.props) { yield value; yield* nodes(value.children); }
}
function plain(value) {
  if (Array.isArray(value)) return value.map(plain).join(" ");
  if (value && typeof value === "object" && value.props) return plain(value.children);
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
const find = (tree, predicate) => [...nodes(tree)].find(predicate);
const clickCard = (tree, name) => find(tree, node => node.props["aria-label"] === name + " bağlantısını incele").props.onClick({ currentTarget: { isConnected: true, focus() {} } });
const tick = async () => { await Promise.resolve(); await Promise.resolve(); };

test("Rendering after an account switch hides private data before effects run", async () => {
  const request = deferred();
  const initialProps = { accountKey: "a", signedIn: true, loadConnectors: () => request.promise };
  const fixture = componentHarness(initialProps);
  fixture.render(); request.resolve(data({ account: "private-a@example.test" })); await tick();
  const loaded = fixture.render(); assert.match(plain(loaded), /private-a@example.test/);
  const newAccount = fixture.render({ ...initialProps, accountKey: "b" }, false);
  assert.doesNotMatch(plain(newAccount), /private-a@example.test/);
  fixture.flush(); fixture.dispose();
});

test("A resolved connection action does not invent success; refreshKey reads the server again", async () => {
  const requests = [], actions = [];
  const props = { accountKey: "a", signedIn: true, refreshKey: 0, loadConnectors: options => { const next = deferred(); requests.push({ ...next, options }); return next.promise; }, onAction: async request => { actions.push(request); return { refresh: false }; } };
  const fixture = componentHarness(props); fixture.render();
  requests[0].resolve(data({ status: "disconnected", connected: false, account: null, actions: [{ id: "connect", kind: "api_key", label: "Bağla", target: "/api/connect/github-token", method: "PUT", enabled: true }] })); await tick();
  let tree = fixture.render(); clickCard(tree, "GitHub"); tree = fixture.render();
  const connect = find(tree, node => node.type === "button" && plain(node).trim() === "Bağla");
  await connect.props.onClick(); tree = fixture.render();
  assert.equal(actions.length, 1);
  assert.equal(actions[0].action.target, "/api/connect/github-token");
  assert.equal(actions[0].action.method, "PUT");
  assert.equal(requests.length, 1, "The host owns completion of its key dialog");
  assert.match(plain(tree), /Bağlı değil/);
  fixture.render({ ...props, refreshKey: 1 });
  assert.equal(requests.length, 2);
  assert.equal(requests[1].options.fresh, true);
  requests[1].resolve(data({ status: "connected", account: "real-server-account" })); await tick();
  assert.match(plain(fixture.render({ ...props, refreshKey: 1 })), /real-server-account/);
  fixture.dispose();
});

test("Unavailable capabilities cannot launch a task and Google identity explains its limits", async () => {
  const request = deferred(), prompts = [];
  const fixture = componentHarness({ accountKey: "a", signedIn: true, loadConnectors: () => request.promise, onPrompt: (...args) => prompts.push(args) });
  fixture.render(); request.resolve(data({ id: "google", name: "Google", status: "linked", capabilities: [{ id: "drive", label: "Drive dosyaları", kind: "read", available: false, prompt: "Dosyamı aç", reason: "Google ile giriş bu izni vermez." }] })); await tick();
  let tree = fixture.render(); clickCard(tree, "Google"); tree = fixture.render();
  assert.match(plain(tree), /Giriş hesabı/);
  assert.match(plain(tree), /Google Drive, Gmail ve Takvim erişimi sağlamaz/);
  assert.match(plain(tree), /Google ile giriş bu izni vermez/);
  assert.equal(find(tree, node => node.type === "button" && plain(node).includes("Sohbete taşı")), undefined);
  assert.equal(prompts.length, 0);
  fixture.dispose();
});

test("Retry reads one provider and does not repeat a connection mutation", async () => {
  const requests = [], actions = [];
  const fixture = componentHarness({ accountKey: "a", signedIn: true, loadConnectors: options => { const next = deferred(); requests.push({ ...next, options }); return next.promise; }, onAction: event => actions.push(event) });
  fixture.render(); requests[0].resolve(data({ status: "error", actions: [{ id: "retry", label: "Yeniden kontrol et", enabled: true }] })); await tick();
  let tree = fixture.render(); clickCard(tree, "GitHub"); tree = fixture.render();
  const retry = find(tree, node => node.type === "button" && plain(node).trim() === "Yeniden kontrol et");
  const operation = retry.props.onClick();
  assert.equal(requests[1].options.provider, "github");
  assert.equal(requests[1].options.fresh, true);
  assert.equal(actions.length, 0);
  requests[1].reject(new Error("network unavailable")); await operation;
  const failed = fixture.render();
  const dialog = find(failed, node => node.type === "dialog");
  assert.ok(find(dialog, node => node.props.role === "alert"), "Refresh errors must be visible inside the open modal");
  assert.match(plain(dialog), /Son alınan bilgiler gösteriliyor/);
  assert.match(plain(dialog), /current-account/);
  fixture.dispose();
});

test("A queued action handler from a previous account cannot mutate the new account", async () => {
  const request = deferred(), actions = [];
  const props = { accountKey: "a", signedIn: true, loadConnectors: () => request.promise, onAction: event => actions.push(event) };
  const fixture = componentHarness(props); fixture.render();
  request.resolve(data({ status: "disconnected", actions: [{ id: "connect", label: "Bağla", enabled: true }] })); await tick();
  let tree = fixture.render(); clickCard(tree, "GitHub"); tree = fixture.render();
  const oldAction = find(tree, node => node.type === "button" && plain(node).trim() === "Bağla").props.onClick;
  fixture.render({ ...props, accountKey: "b" }, false);
  await oldAction();
  assert.equal(actions.length, 0);
  fixture.flush(); fixture.dispose();
});

const hostSource = fs.readFileSync(new URL("../../catalog/connector-host.js", import.meta.url), "utf8");
function hostHarness(callbacks = {}) {
  const global = { GM_CONNECTOR_CENTER: () => function Center() {} };
  vm.runInNewContext(hostSource, { window: global, URLSearchParams });
  return componentHarness({ auth: { user: { id: "a" } }, toast() {}, go() {}, openAuth() {}, ...callbacks }, React =>
    global.GM_CONNECTOR_HOST({ React, html: (strings, ...values) => ({ strings, values }), Icon() {}, UiDialog() {},
      GhTokenForm() {}, AppIntegrationsPage() {}, api() { throw new Error("Unexpected provider call"); }, LS: {}, API: "" }));
}
function templateValue(tree, name) {
  if (Array.isArray(tree)) {
    for (const value of tree) { const match = templateValue(value, name); if (match !== undefined) return match; }
  } else if (tree?.strings) {
    const index = tree.strings.findIndex(part => new RegExp("\\b" + name + "=$").test(part));
    return index >= 0 ? tree.values[index] : templateValue(tree.values, name);
  }
}

test("Conversation handoff waits for the host and propagates a failed handoff", async () => {
  const request = deferred(), calls = [];
  const fixture = hostHarness({ onPrompt: (...args) => { calls.push(args); return request.promise; } });
  const prompt = templateValue(fixture.render(), "onPrompt"), metadata = { connectorId: "github", capabilityId: "repository" };
  const result = prompt("Depoyu incele", metadata);
  assert.equal(result, request.promise, "The connector must not announce completion before the conversation accepts the request");
  assert.deepEqual(calls, [["Depoyu incele", metadata]]);
  const rejected = assert.rejects(result, /Çalışma alanı açılamadı/);
  request.reject(new Error("Çalışma alanı açılamadı")); await rejected; fixture.dispose();
});

test("Managing a provider reports an asynchronous workspace failure to the connector", async () => {
  const request = deferred(), calls = [];
  const fixture = hostHarness({ onUseProvider: id => { calls.push(id); return request.promise; } });
  const action = templateValue(fixture.render(), "onAction");
  const result = action({ connector: { id: "canva" }, action: { id: "manage", kind: "workspace" } });
  assert.deepEqual(calls, ["canva"]);
  const rejected = assert.rejects(result, /Tasarım açılamadı/);
  request.reject(new Error("Tasarım açılamadı")); await rejected; fixture.dispose();
});

test("A refused provider workspace is not reported as a completed management action", async () => {
  const fixture = hostHarness({ onUseProvider: async () => false });
  const action = templateValue(fixture.render(), "onAction");
  assert.equal(await action({ connector: { id: "higgsfield" }, action: { id: "manage", kind: "workspace" } }), false);
  fixture.dispose();
});

test("A refused conversation handoff restores its details and does not announce success", async () => {
  const request = deferred(), events = [];
  const fixture = componentHarness({ accountKey: "a", signedIn: true, loadConnectors: () => request.promise,
    onPrompt: async () => false, onEvent: name => events.push(name) });
  fixture.render(); request.resolve(data({ capabilities: [{ id: "repository", label: "Depoyu incele", kind: "read", available: true, verified: true, prompt: "Depoyu incele" }] })); await tick();
  let tree = fixture.render(); clickCard(tree, "GitHub"); tree = fixture.render();
  const transfer = find(tree, node => node.type === "button" && plain(node).trim() === "Sohbete taşı");
  await transfer.props.onClick(); tree = fixture.render();
  const dialog = find(tree, node => node.type === "dialog");
  assert.equal(dialog.props.ref.current.open, true, "The caller may refuse before React renders the intermediate closed state");
  assert.match(plain(dialog), /İstek çalışma alanına aktarılamadı/);
  assert.equal(events.includes("connector_prompt_prepared"), false);
  assert.equal(events.includes("connector_handoff_failed"), true);
  fixture.dispose();
});

function keyHarness(props, api) {
  const start = hostSource.indexOf("function KeyDialog("), end = hostSource.indexOf("      return html`", start);
  assert.ok(start >= 0 && end > start);
  return componentHarness(props, React => {
    const environment = vm.createContext({ ...React, paths: { higgsfield: "/api/connect/higgsfield" }, api });
    vm.runInContext(hostSource.slice(start, end) + "return {save,setValue,state:{busy,error}};}", environment);
    return environment.KeyDialog;
  });
}

test("A queued key submission cannot attach the previous account's key after an account switch", async () => {
  const requests = [], props = { provider: { id: "higgsfield" }, auth: { user: { id: "a" }, patch() {} }, onSaved() {} };
  const fixture = keyHarness(props, (...args) => requests.push(args));
  let form = fixture.render(); form.setValue("previous-account-key"); form = fixture.render();
  fixture.render({ ...props, auth: { ...props.auth, user: { id: "b" } } });
  await form.save({ preventDefault() {} });
  assert.equal(requests.length, 0);
  fixture.dispose();
});

test("A failed key completion callback is handled without an unhandled rejection", async () => {
  const props = { provider: { id: "higgsfield" }, auth: { user: { id: "a" }, patch() {} }, onSaved: async () => { throw new Error("Hesap yenilenemedi"); } };
  const fixture = keyHarness(props, async () => ({ last4: "1234" }));
  let form = fixture.render(); form.setValue("current-account-key"); form = fixture.render();
  await form.save({ preventDefault() {} });
  assert.equal(fixture.render().state.busy, false);
  assert.match(fixture.render().state.error, /Hesap yenilenemedi/);
  fixture.dispose();
});

test("Contextual provider selection waits for account data and does not reopen after closing", async () => {
  const pending = [], props = { accountKey: "a", signedIn: true, initialProvider: "github", refreshKey: 0,
    loadConnectors: () => { const request = deferred(); pending.push(request); return request.promise; } };
  const fixture = componentHarness(props);
  let tree = fixture.render();
  assert.equal(find(tree, node => node.type === "dialog").props.ref.current.open, false);
  pending[0].resolve(data()); await tick(); fixture.render(); tree = fixture.render();
  const dialog = find(tree, node => node.type === "dialog");
  assert.equal(dialog.props.ref.current.open, true);
  assert.match(plain(dialog), /current-account/);
  find(tree, node => node.props["aria-label"] === "Bağlantı ayrıntılarını kapat").props.onClick();
  tree = fixture.render();
  assert.equal(find(tree, node => node.type === "dialog").props.ref.current.open, false);
  fixture.render({ ...props, refreshKey: 1 }); pending[1].resolve(data({ account: "refreshed" })); await tick();
  fixture.render({ ...props, refreshKey: 1 }); tree = fixture.render({ ...props, refreshKey: 1 });
  assert.equal(find(tree, node => node.type === "dialog").props.ref.current.open, false);
  fixture.dispose();
});

test("The connector host forwards the provider requested from contextual navigation", () => {
  const fixture = hostHarness({ initialProvider: "canva" });
  assert.equal(templateValue(fixture.render(), "initialProvider"), "canva");
  fixture.dispose();
});
