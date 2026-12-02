// Exercises the shipped stream parser, activity handlers, build and todo runner.
// Every provider response and clock is local; no generation or account is contacted.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const developmentContext = fs.readFileSync(new URL("../../catalog/development-context.js", import.meta.url), "utf8");
const between = (first, next) => {
  const start = source.indexOf(first), end = source.indexOf(next, start + first.length);
  assert.ok(start >= 0 && end > start, `Actual source: ${first} → ${next}`);
  return source.slice(start, end);
};
const streamCode = between("const netErr=", "const STUDIO_ACTIVITY=");
const statusCode = between("const STUDIO_ACTIVITY=", "// v5.14 — Claude Code tarzı işlem kartı");
const activityCode = between(" async function runActivity(", " function runStream(");
const startCode = between(" function runStream(", ' useEffect(()=>{dispatchEvent(new CustomEvent("gm:busy"');
const stopCode = between(" async function stopGen(", ' useEffect(()=>{if(!busy)return;const k=');
const buildCode = between(" const lastBuildOutcome=useRef(null);", " async function approvePlan(");
const todoCode = between(" async function runTodos(", " // Eğik çizgi komutları");
const conversationCode = between("function showActivity(", "function ConversationVerification(");
const todoCardCode = between("function TodoCard(", "// ---- Eğik çizgi komutları ----");
const OLD = "<!doctype html><html><body><h1>Saved application</h1></body></html>";
const NEW = OLD.replace("Saved application", "Updated application");
const MESSAGE = "Google Gemini şu anda yoğun veya geçici olarak kullanılamıyor. Biraz sonra tekrar dene.";
const FAILURE = { t: "error", error: MESSAGE, status: 503, upstreamStatus: 503, retryable: true, provider: "gemini", model: "gemma-test" };
const plain = value => JSON.parse(JSON.stringify(value));
const sse = (...events) => new Response(events.map(event => "data:" + JSON.stringify(event) + "\n\n").join(""), { headers: { "Content-Type": "text/event-stream" } });
const completed = () => sse({ t: "done", html: NEW, summary: "Updated", model: "gemma-test", spent: 0 });
const waitFor = async predicate => {
  for (let i = 0; i < 100; i++) { if (predicate()) return; await new Promise(resolve => setImmediate(resolve)); }
  assert.fail("The controlled operation did not reach its expected state");
};

function harness(response = () => sse(FAILURE), { automatic = true, setupThrows = false } = {}) {
  const pending = new Map(), requests = [], saves = [], notices = [], storage = new Map();
  let timerId = 0, jobId = 0;
  const fire = id => { const item = pending.get(id); if (item) { pending.delete(id); item.fn(); } };
  const context = {
    AbortController, DOMException, Blob, TextDecoder, TypeError, Event,
    crypto: { getRandomValues(bytes) { bytes.fill(++jobId); return bytes; } },
    API: "https://local.test", TOK: { get: () => "fixture" },
    setTimeout(fn, delay) { const id = ++timerId; pending.set(id, { fn, delay }); if (automatic) queueMicrotask(() => fire(id)); return id; },
    clearTimeout(id) { pending.delete(id); },
    fetch: async (url, init) => { const call = { url, method: init.method, body: init.body ? JSON.parse(init.body) : null }; requests.push(call); return response(call, requests.length, context); },
    st: { html: OLD, title: "Saved application", tokens: null, msgs: [] }, stRef: { current: null },
    input: "Keep my unsent draft", busy: false, renderEpoch: 0, requestInfo: false,
    todo: { prompt: "Improve the store", awaiting: true, running: false, items: [{ title: "Satın al", detail: "Add the requested action", state: "wait", focus: { skill: "store", module: "purchase" } }, { title: "Later step", state: "wait" }] },
    setSt(update) { context.st = typeof update === "function" ? update(context.st) : update; context.stRef.current = context.st; },
    setTodo(update) { context.todo = typeof update === "function" ? update(context.todo) : update; },
    saveTodo(value, key) { context.todo = value; saves.push({ value: plain(value), key }); storage.set("studioTodo:" + key, plain(value)); },
    setInput(value) { context.input = value; }, setOutputOpen() {},
    setBusy(value) { context.busy = value; }, setT0() {}, setLive() {}, setFlowOpen() {}, setRequestInfo() {},
    epoch: { current: 0 }, detachRef: { current: false }, abortRef: { current: null }, jobRef: { current: null },
    streamClock: { current: null }, liveRef: { current: "" }, lastRetry: { current: null }, stopRef: { current: false }, followChat: { current: false },
    account: "owner", scope: "project", editKey: "project:chat", auth: { user: { id: "owner" } },
    prefs: { provider: "gemini", model: "gemma-test", kind: "app", mode: "ajan" }, prefsRef: { current: null },
    selectedModel: () => context.prefsRef.current.model, curModel: "gemma-test",
    aiBody: () => ({ provider: context.prefsRef.current.provider, model: context.prefsRef.current.model }),
    SKILL_FOCUS: null, SKILL_NAMES: {}, projectSkills: [], skillLabel: id => id, promptScope: () => ({}),
    useRef: value => ({ current: value }), proposedTitle: { current: null }, effRef: { current: {} }, sector: "store",
    recentAsks: () => [], stripInternal: value => value, designPayload: () => ({}),
    designTokens: () => { if (setupThrows) throw new Error("Controlled build setup failure"); return {}; },
    htmlGuard: html => ({ ok: true, html }), setRejected() {}, setVersions() {}, outOf: () => ({}),
    spent() {}, crEvent() {}, failAuth() {}, dispatchEvent() {}, track() {},
    toast: value => notices.push(value), studioScope: () => "project", analysisKey: () => "project:chat",
    LS: { get: (key, fallback) => storage.get(key) ?? fallback, set(key, value) { storage.set(key, plain(value)); return true; }, del: key => storage.delete(key) },
    html: (parts, ...values) => ({ parts: [...parts], values }), Icon() {}, ActivityIcon() {}, ClSpark() {}
  };
  context.stRef.current = context.st; context.prefsRef.current = context.prefs; context.window = context;
  vm.createContext(context);
  vm.runInContext(developmentContext, context);
  vm.runInContext(streamCode + statusCode + activityCode + startCode + stopCode + buildCode + todoCode + conversationCode + todoCardCode + ";globalThis.actual={apiStream,apiJobStream,runActivity,resumeJob,runStream,stopGen,build,runTodos,studioFailure,ConversationActivity,TodoCard,get outcome(){return lastBuildOutcome.current}};", context);
  return { context, requests, pending, saves, notices, storage, fireAll() { for (const id of [...pending.keys()]) fire(id); }, ...context.actual };
}
const markupText = value => Array.isArray(value) ? value.map(markupText).join(" ") : value && typeof value === "object" ? markupText(value.parts) + " " + markupText(value.values) : typeof value === "string" || typeof value === "number" ? String(value) : "";

test("HTTP and live/replayed SSE failures retain the typed provider contract", async () => {
  for (const reply of [() => Response.json(FAILURE, { status: 503 }), () => sse(FAILURE)]) {
    const rig = harness(reply);
    for (const path of ["/api/ai/generate", "/api/ai/jobs/stored/stream"]) {
      await assert.rejects(rig.apiStream(path, path.endsWith("stream") ? null : {}, () => {}, new AbortController().signal), error => {
        assert.deepEqual(plain({ message: error.message, status: error.status, upstreamStatus: error.upstreamStatus, retryable: error.retryable, provider: error.provider, model: error.model }), { message: MESSAGE, status: 503, upstreamStatus: 503, retryable: true, provider: "gemini", model: "gemma-test" });
        return true;
      });
    }
  }
});

test("Legacy Gemini JSON arrays become one short message with technical detail kept separately", () => {
  const rig = harness(), raw = 'Yapay zekâ hatası (503): [{ "error": { "code": 503, "message": "This model is currently experiencing high demand.", "status": "UNAVAILABLE" } }]';
  const failure = rig.studioFailure(new Error(raw));
  assert.equal(failure.upstreamStatus, 503); assert.equal(failure.retryable, true);
  assert.match(failure.error, /model şu an yoğun/); assert.doesNotMatch(failure.error, /\[|\{|UNAVAILABLE|high demand/);
  assert.equal(failure.detail, raw);
});

test("A transient first failure visibly waits, retries once on the same route, then releases all running state", async () => {
  const rig = harness(undefined, { automatic: false });
  const running = rig.runTodos();
  await waitFor(() => rig.context.todo.retryWait);
  assert.equal(rig.requests.length, 1); assert.equal(rig.context.todo.items[0].state, "retry");
  assert.equal(rig.context.todo.retryWait.max, 1); assert.equal(rig.context.busy, false);
  assert.match(markupText(rig.TodoCard({ todo: rig.context.todo, busy: false })), /Yeniden deneme bekleniyor/);
  assert.match(markupText(rig.TodoCard({ todo: rig.context.todo, busy: false })), /Yeniden denemeyi iptal et/);
  // A catalog/preferences refresh cannot silently change the retry's billing route.
  rig.context.prefsRef.current = { ...rig.context.prefs, provider: "openai", model: "new-choice" };
  rig.fireAll(); assert.equal(await running, false);
  assert.equal(rig.requests.length, 2);
  assert.deepEqual(rig.requests.map(call => [call.method, call.body.provider, call.body.model]), [["POST", "gemini", "gemma-test"], ["POST", "gemini", "gemma-test"]]);
  assert.notEqual(rig.requests[0].body.jobId, rig.requests[1].body.jobId);
  assert.equal(rig.context.todo.running, false); assert.equal(rig.context.todo.retryWait, null);
  assert.deepEqual(rig.context.todo.items.map(item => item.state), ["err", "wait"]);
  assert.equal(rig.context.SKILL_FOCUS, null); assert.equal(rig.context.abortRef.current, null); assert.equal(rig.context.jobRef.current, null);
  assert.equal(rig.context.input, "Keep my unsent draft"); assert.equal(rig.context.st.html, OLD);
  const failures = rig.context.st.msgs.filter(message => message.err);
  assert.equal(failures.length, 2); assert.equal(failures.filter(message => !message.log.retried).length, 1);
  assert.equal(failures.at(-1).log.failure.upstreamStatus, 503);
});

test("Stopping during retry backoff cancels the timer immediately and keeps the failed step resumable", async () => {
  const rig = harness(undefined, { automatic: false }), running = rig.runTodos();
  await waitFor(() => rig.context.todo.retryWait);
  await rig.stopGen(); assert.equal(await running, false); rig.fireAll();
  assert.equal(rig.requests.length, 1); assert.equal(rig.pending.size, 0);
  assert.equal(rig.context.todo.running, false); assert.equal(rig.context.todo.items[0].state, "err");
  assert.equal(rig.context.SKILL_FOCUS, null); assert.equal(rig.context.abortRef.current, null);
  assert.match(markupText(rig.TodoCard({ todo: rig.context.todo, busy: false })), /Başarısız adımdan devam et/);
});

test("A partial stream followed by 503 never starts a fresh automatic generation", async () => {
  const rig = harness(() => sse({ t: "delta", d: "<html>partial" }, FAILURE));
  assert.equal(await rig.runTodos(), false);
  assert.equal(rig.requests.length, 1); assert.equal(rig.context.lastRetry.current.retryable, false);
  assert.equal(rig.context.st.msgs.at(-1).log.failure.partialOutput, true);
  assert.equal(rig.context.todo.running, false); assert.equal(rig.context.st.html, OLD);
});

test("A partial stream before reconnect is remembered even when the terminal replay has no delta", async () => {
  const rig = harness((_call, count) => count === 1 ? sse({ t: "delta", d: "partial" }) : sse(FAILURE));
  await assert.rejects(rig.apiJobStream("/api/ai/generate", { jobId: "same-job" }, () => {}, new AbortController().signal), error => error.partialOutput && !error.retryable);
  assert.deepEqual(rig.requests.map(call => call.method), ["POST", "GET"]);
});

test("Explicit nonretryable provider errors override a transient HTTP status", async () => {
  const rig = harness(() => sse({ ...FAILURE, retryable: false }));
  await rig.runTodos(); assert.equal(rig.requests.length, 1); assert.equal(rig.context.todo.items[0].state, "err");
});

test("An unexpected build setup exception clears todo and skill focus while preserving the draft and plan", async () => {
  const rig = harness(undefined, { setupThrows: true });
  assert.equal(await rig.runTodos(), false); assert.equal(rig.requests.length, 0);
  assert.equal(rig.context.todo.running, false); assert.equal(rig.context.todo.items[0].state, "err");
  assert.match(rig.context.todo.items[0].error, /Controlled build setup failure/);
  assert.equal(rig.context.SKILL_FOCUS, null); assert.equal(rig.context.input, "Keep my unsent draft");
  assert.equal(rig.saves.at(-1).value.items.length, 2); assert.equal(rig.context.st.html, OLD);
});

test("A route setup exception still releases the todo and retains the first pending step", async () => {
  const rig = harness(); rig.context.selectedModel = () => { throw new Error("Controlled route setup failure"); };
  assert.equal(await rig.runTodos(), false); assert.equal(rig.requests.length, 0);
  assert.equal(rig.context.todo.running, false); assert.equal(rig.context.todo.items[0].state, "err");
  assert.equal(rig.context.SKILL_FOCUS, null); assert.equal(rig.context.input, "Keep my unsent draft");
});

test("An exception while publishing a step state still persists a terminal, resumable todo", async () => {
  const rig = harness(), original = rig.context.setTodo;
  let updates = 0;
  rig.context.setTodo = value => { if (++updates === 2) throw new Error("Controlled state publication failure"); return original(value); };
  assert.equal(await rig.runTodos(), false); assert.equal(rig.requests.length, 0);
  assert.equal(rig.context.todo.running, false); assert.equal(rig.context.todo.items[0].state, "err");
  assert.equal(rig.context.SKILL_FOCUS, null); assert.equal(rig.saves.at(-1).value.running, false);
});

test("A request-context setup exception releases every controller and allows a later manual resume", async () => {
  const rig = harness(() => completed());
  rig.context.promptScope = () => { throw new Error("Controlled request context failure"); };
  assert.equal(await rig.runTodos(), false); assert.equal(rig.requests.length, 0);
  assert.equal(rig.context.todo.running, false); assert.equal(rig.context.todo.items[0].state, "err");
  assert.equal(rig.context.abortRef.current, null); assert.equal(rig.context.jobRef.current, null); assert.equal(rig.context.streamClock.current, null);
  assert.equal(rig.context.busy, false); assert.equal(rig.context.SKILL_FOCUS, null);
  rig.context.promptScope = () => ({});
  assert.equal(await rig.runTodos(), true); assert.equal(rig.requests.length, 2);
  assert.equal(rig.context.input, "Keep my unsent draft");
});

test("Leaving a workspace during backoff cannot update the new workspace or retry its request", async () => {
  const rig = harness(undefined, { automatic: false }), running = rig.runTodos();
  await waitFor(() => rig.context.todo.retryWait);
  const newTodo = { prompt: "New workspace", running: false, items: [] };
  rig.context.epoch.current++; rig.context.todo = newTodo; rig.context.SKILL_FOCUS = { skill: "new" };
  rig.fireAll(); assert.equal(await running, false);
  assert.equal(rig.requests.length, 1); assert.equal(rig.context.todo, newTodo);
  assert.deepEqual(rig.context.SKILL_FOCUS, { skill: "new" });
  assert.equal(rig.storage.get("studioTodo:project:chat").running, false);
});

test("Manual resume reads the newly selected provider/model and continues the failed step", async () => {
  let succeed = false;
  const rig = harness(() => succeed ? completed() : sse({ ...FAILURE, retryable: false }));
  await rig.runTodos();
  rig.context.prefsRef.current = { ...rig.context.prefs, provider: "openai", model: "gpt-new" }; succeed = true;
  assert.equal(await rig.runTodos(), true);
  assert.deepEqual(rig.requests.map(call => [call.body.provider, call.body.model]), [["gemini", "gemma-test"], ["openai", "gpt-new"], ["openai", "gpt-new"]]);
  assert.equal(rig.context.todo.items.every(item => item.state === "done"), true);
  assert.equal(rig.context.todo.running, false); assert.equal(rig.context.input, "Keep my unsent draft");
});

test("A failed activity outcome is not rendered a second time and connection wording is terminal", () => {
  const rig = harness(), event = { runId: "job", seq: 1, status: "failed" };
  const markup = markupText(rig.ConversationActivity({ failed: true, events: [{ ...event, id: "job:model-connection", kind: "tool", tool: "model", text: "Tamamlanamadı: Seçilen modele bağlanıyorum." }, { ...event, id: "job:outcome", kind: "commentary", text: MESSAGE }] }));
  assert.match(markup, /Model bağlantısı kurulamadı/); assert.doesNotMatch(markup, /bağlanıyorum|Google Gemini şu anda/);
});

test("Terminal failure while checking an existing job clears pending and records its provider", async () => {
  const rig = harness(), message = { id: 12, role: "assistant", log: { job: "existing", kind: "build", pending: true, events: [], start: Date.now() } };
  rig.context.st.msgs.push(message); await rig.resumeJob(message);
  const result = rig.context.st.msgs.at(-1);
  assert.equal(result.log.pending, false); assert.equal(result.log.running, false); assert.equal(result.log.error, true);
  assert.equal(result.log.failure.provider, "gemini"); assert.equal(result.content, MESSAGE);
  assert.deepEqual(rig.requests.map(call => call.method), ["GET"]); assert.equal(rig.context.abortRef.current, null);
});
