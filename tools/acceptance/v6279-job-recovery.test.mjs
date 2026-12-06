// Runs the actual stream parser and Studio recovery handlers in a VM.
// No live API, provider calls, browser state or production job is used.
// node --test tools/acceptance/v6279-job-recovery.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const developmentContext = fs.readFileSync(new URL("../../catalog/development-context.js", import.meta.url), "utf8");
function between(first, next) {
  const start = source.indexOf(first), end = source.indexOf(next, start + first.length);
  assert.ok(start >= 0 && end > start, `Actual source boundaries: ${first} → ${next}`);
  return source.slice(start, end);
}
const streams = between("const netErr=", "const STUDIO_ACTIVITY=");
const activity = between(" async function runActivity(", " function runStream(");
const startStream = between(" function runStream(", ' useEffect(()=>{dispatchEvent(new CustomEvent("gm:busy"');
const cancelControl = between(" async function stopGen(", ' useEffect(()=>{if(!busy)return;const k=');
const statuses = between("const STUDIO_ACTIVITY=", "// v5.14 — Claude Code tarzı işlem kartı");
const serialize = between("function chatSlim(", "// Stüdyo içinden kendi eylem işleyicisine");
const retryControl = between(" function retryMsg(", " async function gen(");
const generateControl = between(" async function gen(", " genRef.current=gen;");
const queueControl = between(" useEffect(()=>{if(!API_ON||busy||sceneWorking", " function lastAsk(");
const plain = value => JSON.parse(JSON.stringify(value));
const networkFailure = () => new TypeError("Failed to fetch");
const OLD = "<!doctype html><html><body><h1>Saved application</h1></body></html>";
const NEW = "<!doctype html><html><body><h1>Updated application</h1></body></html>";
const JOB = "01".repeat(12);
const WORKSPACE = JSON.stringify(["owner-1", "project-1", "feature/recovery"]);
const done = (extra = {}) => ({ t: "done", html: NEW, summary: "Updated", model: "test-model", spent: 2, ...extra });
const sse = (...events) => new Response(events.map(event => "data:" + JSON.stringify(event) + "\n\n").join(""), {
  status: 200, headers: { "Content-Type": "text/event-stream" }
});
const httpError = (status, error) => new Response(JSON.stringify({ error }), {
  status, headers: { "Content-Type": "application/json" }
});

function timers(automatic = true) {
  let id = 0;
  const pending = new Map(), delays = [];
  const fire = key => { const timer = pending.get(key); if (timer) { pending.delete(key); timer.fn(); } };
  return {
    pending, delays,
    setTimeout(fn, delay) { const key = ++id; delays.push(delay); pending.set(key, { fn, delay }); if (automatic) queueMicrotask(() => fire(key)); return key; },
    clearTimeout(key) { pending.delete(key); },
    fireAll() { for (const key of [...pending.keys()]) fire(key); }
  };
}
async function waitFor(check) {
  for (let i = 0; i < 100; i++) { if (check()) return; await new Promise(resolve => setImmediate(resolve)); }
  assert.fail("The controlled asynchronous operation did not reach the expected state.");
}

function harness(reply, { automaticTimers = true, initialMessage, guard } = {}) {
  const clock = timers(automaticTimers), requests = [], phases = [], credits = [], charged = [], notifications = [], writes = [], deleted = [], storage = new Map();
  const messages = initialMessage ? [plain(initialMessage)] : [];
  const context = {
    AbortController, DOMException, Blob, TextDecoder, TypeError, Event,
    crypto: { getRandomValues: bytes => { bytes.fill(1); return bytes; } },
    API: "https://gitmapp.test", TOK: { get: () => "test-session" },
    setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout,
    fetch: async (url, init) => {
      const call = { url, method: init.method, body: init.body ? JSON.parse(init.body) : null, signal: init.signal };
      requests.push(call);
      if (init.signal?.aborted) throw new DOMException("Aborted", "AbortError");
      return reply(call, requests.length, context);
    },
    crEvent: value => credits.push(plain(value)),
    st: { html: OLD, title: "Saved application", tokens: null, msgs: messages },
    stRef: { current: null },
    setSt(update) { context.st = typeof update === "function" ? update(context.st) : update; context.stRef.current = context.st; },
    busy: false, todo: null, requestInfo: false, renderEpoch: 0, sceneWorking: false, health: { ok: true },
    epoch: { current: 0 }, detachRef: { current: false }, abortRef: { current: null },
    jobRef: { current: null }, streamClock: { current: null }, liveRef: { current: "" },
    lastRetry: { current: null }, followChat: { current: false }, stopRef: { current: false },
    account: "owner-1", scope: WORKSPACE, auth: { user: { id: "owner-1" } },
    ensureModel: () => true, routeChoice: { provider: "gitmapp", model: "test-model", autoModel: false },
    prefs: { kind: "app", mode: "hizli" }, curModel: "test-model", SKILL_NAMES: {}, SKILL_FOCUS: null,
    selectedModel: () => "test-model", projectSkills: [], skillLabel: id => id,
    promptScope: () => ({ kind: "region", target: "selected-title", label: "Change title only" }),
    setBusy(value) { context.busy = value; }, setT0() {}, setLive(value) { context.live = value; },
    setFlowOpen() {}, setRequestInfo() {},
    outOf: (before, after) => ({ changed: before !== after }),
    spent: value => charged.push(plain(value)), failAuth: value => { context.authFailure = value; },
    LS: {
      get(key, fallback) { return storage.has(key) ? storage.get(key) : fallback; },
      set(key, value) { const snapshot = plain(value); storage.set(key, snapshot); writes.push({ key, value: snapshot }); },
      del(key) { storage.delete(key); deleted.push(key); }
    },
    dispatchEvent() {},
    htmlGuard: guard || (html => ({ ok: true, html })),
    designTokens: () => ({ theme: "test" }),
    versions: [], setVersions(update) { context.versions = typeof update === "function" ? update(context.versions) : update; },
    rejected: null, setRejected(value) { context.rejected = value; },
    toast: value => notifications.push(value)
  };
  context.stRef.current = context.st;
  context.window = context;
  vm.createContext(context);
  vm.runInContext(developmentContext, context);
  vm.runInContext(streams + statuses + serialize + activity + startStream + cancelControl + ";globalThis.handlers={apiStream,apiJobStream,runActivity,resumeJob,runStream,stopGen,studioStatus,studioFailed,chatSlim,upsertActivity,activityVerification};", context);
  const h = context.handlers;
  const message = () => context.st.msgs.findLast(item => item.log);
  return { context, clock, requests, phases, credits, charged, notifications, storage, writes, deleted, message, ...h,
    start({ onDone = result => result.summary } = {}) {
      return h.runStream("build", "Update the title", "/api/ai/generate", { prompt: "Update the title" }, onDone);
    }
  };
}
function pendingMessage() {
  return { id: 77, role: "assistant", content: "Connection lost", log: {
    kind: "build", job: JOB, pending: true, running: false, model: "test-model", start: Date.now() - 4000, events: ["connected"]
  } };
}
function controls(rig) {
  const effects = [], calls = [], context = rig.context;
  Object.assign(context, {
    input: "Keep this new request", queue: ["Next requested change"], plan: null, atts: [], picked: null,
    designOpen: false, editing: false, API_ON: true, prefsRef: { current: context.prefs },
    escOk: { current: true }, GMD: { buzz() {} }, ONB: { mark() {} }, TASTE: { note() {} },
    ghFind: () => false, isQuestion: () => false, promptIntent: () => ({ k: "build" }), lastAsk: () => "",
    setInput: value => { context.input = value; }, setEsc() {}, track() {}, takeImages: () => ({}),
    setQueue: update => { context.queue = typeof update === "function" ? update(context.queue) : update; },
    useEffect: effect => effects.push(effect),
    build: (...args) => { calls.push({ type: "build", args }); },
    review: () => { calls.push({ type: "review" }); }
  });
  vm.runInContext(retryControl + generateControl + queueControl + ";globalThis.inputHandlers={retryMsg,gen};", context);
  return { ...context.inputHandlers, effect: effects[0], calls };
}

test("An SSE EOF without a terminal result is a recoverable network error and does not report a charge", async () => {
  const rig = harness(() => sse({ t: "delta", d: "Partial output" }));
  await assert.rejects(rig.apiStream("/api/ai/jobs/" + JOB + "/stream", null, () => {}, new AbortController().signal), error => {
    assert.equal(error.net, true); assert.equal(error.status, 0); return true;
  });
  assert.equal(rig.credits.length, 0);
});

test("The first request is the only POST; interrupted SSE resumes with GET for the server's same job", async () => {
  const seen = [], rig = harness((_call, attempt) => attempt === 1
    ? sse({ t: "job", id: JOB }, { t: "delta", d: "partial" })
    : sse({ t: "delta", d: "complete" }, done()));
  const result = await rig.apiJobStream("/api/ai/generate", { job: true }, value => seen.push(value), new AbortController().signal,
    phase => rig.phases.push(phase));
  assert.equal(result.html, NEW);
  assert.deepEqual(rig.requests.map(({ method, url, body }) => ({ method, url, body })), [
    { method: "POST", url: "https://gitmapp.test/api/ai/generate", body: { job: true, stream: true } },
    { method: "GET", url: "https://gitmapp.test/api/ai/jobs/" + JOB + "/stream", body: null }
  ]);
  assert.deepEqual(rig.phases, ["job:" + JOB, "reconnecting"]);
  assert.deepEqual(seen, ["partial", "complete"]);
  assert.equal(rig.credits.length, 1);
});

test("Three reconnect attempts are bounded and never repeat the generation POST", async () => {
  const rig = harness(() => { throw networkFailure(); });
  await assert.rejects(rig.apiJobStream("/api/ai/generate", { job: true, jobId: JOB }, () => {}, new AbortController().signal,
    phase => rig.phases.push(phase)), error => error.net === true);
  assert.deepEqual(rig.requests.map(call => call.method), ["POST", "GET", "GET", "GET"]);
  assert.ok(rig.requests.slice(1).every(call => call.url.endsWith("/" + JOB + "/stream") && call.body === null));
  assert.deepEqual(rig.clock.delays, [1000, 2000, 4000]);
  assert.deepEqual(rig.phases, ["reconnecting", "reconnecting", "reconnecting"]);
});

test("Cancellation during reconnect backoff prevents any further request", async () => {
  const controller = new AbortController(), rig = harness(() => { throw networkFailure(); }, { automaticTimers: false });
  const request = rig.apiJobStream("/api/ai/generate", { job: true, jobId: JOB }, () => {}, controller.signal);
  await waitFor(() => rig.clock.pending.size === 1);
  const rejected = assert.rejects(request, error => error.name === "AbortError");
  controller.abort(); await rejected; rig.clock.fireAll();
  assert.equal(rig.requests.length, 1);
  assert.equal(rig.clock.pending.size, 0);
});

test("Terminal HTTP and SSE errors stop recovery instead of starting or polling another job", async () => {
  for (const response of [() => httpError(403, "Permission denied"), () => sse({ t: "error", status: 409, error: "Job failed" })]) {
    const rig = harness(response);
    await assert.rejects(rig.apiJobStream("/api/ai/generate", { job: true, jobId: JOB }, () => {}, new AbortController().signal),
      error => error.status === 403 || error.status === 409);
    assert.equal(rig.requests.length, 1); assert.equal(rig.clock.delays.length, 0);
  }
});

test("A request without a known persistent job never retries a POST after network failure", async () => {
  const rig = harness(() => { throw networkFailure(); });
  await assert.rejects(rig.apiJobStream("/api/ai/generate", { prompt: "Guest request" }, () => {}, new AbortController().signal),
    error => error.net === true);
  assert.equal(rig.requests.length, 1); assert.equal(rig.clock.delays.length, 0);
});

test("Exhausted initial recovery preserves the pending job and its workspace even if the first response was lost", async () => {
  let applied = 0;
  const rig = harness(() => { throw networkFailure(); });
  await rig.start({ onDone: () => { applied++; return "Ready"; } });
  const message = rig.message(), saved = rig.storage.get("bgJob");
  assert.equal(applied, 0); assert.equal(rig.charged.length, 0); assert.equal(rig.context.st.html, OLD);
  assert.equal(message.log.running, false); assert.equal(message.log.pending, true);
  assert.equal(message.err, undefined); assert.equal(message.log.error, undefined);
  assert.equal(rig.studioFailed(message.log), true); assert.equal(rig.studioStatus(message.log), "İşin durumu bekleniyor");
  assert.equal(saved.id, JOB); assert.equal(saved.account, "owner-1"); assert.equal(saved.scope, WORKSPACE);
  assert.notDeepEqual(saved.scope, plain(message.log.scope), "Request region metadata must not replace the workspace identity");
  assert.equal(rig.context.jobRef.current, JOB); assert.equal(rig.context.abortRef.current, null); assert.equal(rig.context.busy, false);
  assert.equal(rig.requests.filter(call => call.method === "POST").length, 1);
  assert.match(message.content, /İşi kontrol et/);
});

test("A resumed stream replaces the partial tail and persists the actual workspace on the job phase", async () => {
  const rig = harness((_call, attempt) => attempt === 1
    ? sse({ t: "job", id: JOB }, { t: "delta", d: "discarded partial output" })
    : sse({ t: "delta", d: "replayed complete output" }, done()));
  await rig.start();
  const message = rig.message(), saved = rig.writes.find(write => write.key === "bgJob").value;
  assert.equal(saved.scope, WORKSPACE);
  assert.equal(message.log.res.tail, "replayed complete output");
  assert.equal(message.log.running, false); assert.ok(message.log.events.includes("preview"));
  assert.equal(rig.storage.has("bgJob"), false); assert.equal(rig.context.jobRef.current, null);
  assert.equal(rig.charged.length, 1);
});

test("A terminal failure clears a job's background marker and remains a visible failure", async () => {
  const rig = harness(() => sse({ t: "job", id: JOB }, { t: "error", status: 422, error: "Output cannot be used" }));
  await rig.start();
  assert.equal(rig.requests.length, 1); assert.equal(rig.context.st.html, OLD);
  assert.equal(rig.message().log.error, true); assert.equal(rig.message().err, true);
  assert.equal(rig.studioStatus(rig.message().log), "İşlem tamamlanamadı");
  assert.equal(rig.storage.has("bgJob"), false); assert.equal(rig.context.jobRef.current, null);
});

test("Rejected activity output is not marked as a successful preview or successful completion", async () => {
  const rig = harness(() => sse(done()));
  await rig.start({ onDone: result => { result.rejected = true; return "New version was not applied"; } });
  const log = rig.message().log;
  assert.equal(log.rejected, true); assert.equal(rig.studioFailed(log), true);
  assert.equal(rig.studioStatus(log), "Önizleme uygulanmadı");
  assert.equal(log.events.includes("preview"), false); assert.equal(log.kb, ""); assert.equal(log.out, null);
  assert.equal(rig.context.st.html, OLD);
});

test("Checking a still unreachable pending job performs only GET and keeps its stored identity", async () => {
  const initial = pendingMessage(), rig = harness(() => { throw networkFailure(); }, { initialMessage: initial });
  rig.storage.set("bgJob", { id: JOB, account: "owner-1", scope: WORKSPACE });
  await rig.resumeJob(rig.message());
  assert.deepEqual(rig.requests.map(call => call.method), ["GET", "GET", "GET", "GET"]);
  assert.ok(rig.requests.every(call => call.url.endsWith("/" + JOB + "/stream")));
  assert.equal(rig.context.st.msgs.length, 1); assert.equal(rig.message().id, initial.id);
  assert.equal(rig.message().log.pending, true); assert.equal(rig.message().log.running, false);
  assert.equal(rig.storage.get("bgJob").scope, WORKSPACE); assert.equal(rig.context.jobRef.current, JOB);
  assert.equal(rig.context.busy, false); assert.equal(rig.context.abortRef.current, null); assert.equal(rig.charged.length, 0);
});

test("A completed pending job updates its original message and preview without creating a new job", async () => {
  const rig = harness(() => sse(done()), { initialMessage: pendingMessage() });
  rig.storage.set("bgJob", { id: JOB, account: "owner-1", scope: WORKSPACE });
  await rig.resumeJob(rig.message());
  assert.deepEqual(rig.requests.map(call => call.method), ["GET"]);
  assert.equal(rig.context.st.msgs.length, 1); assert.equal(rig.message().id, 77);
  assert.equal(rig.context.st.html, NEW); assert.deepEqual(plain(rig.context.versions), [OLD]);
  assert.equal(rig.message().log.pending, false); assert.equal(rig.message().log.resumed, true);
  assert.ok(rig.message().log.events.includes("preview")); assert.equal(rig.storage.has("bgJob"), false);
});

test("A resumed job rejected by the HTML guard preserves the last good preview and reports no success", async () => {
  const rig = harness(() => sse(done()), { initialMessage: pendingMessage(), guard: () => ({ ok: false, why: "Required content was removed" }) });
  await rig.resumeJob(rig.message());
  assert.equal(rig.context.st.html, OLD); assert.deepEqual(rig.context.versions, []);
  assert.equal(rig.message().log.rejected, true); assert.equal(rig.studioStatus(rig.message().log), "Önizleme uygulanmadı");
  assert.equal(rig.message().log.events.includes("preview"), false);
  assert.equal(rig.notifications.length, 1); assert.match(rig.notifications[0], /uygulanmadı/);
  assert.doesNotMatch(rig.notifications[0], /tamamlandı|önizleme güncellendi/);
});

test("Cancellation while checking a pending job stops reconnection and is not an application error", async () => {
  const rig = harness(() => { throw networkFailure(); }, { initialMessage: pendingMessage(), automaticTimers: false });
  rig.storage.set("bgJob", { id: JOB, account: "owner-1", scope: WORKSPACE });
  const request = rig.resumeJob(rig.message());
  await waitFor(() => rig.clock.pending.size === 1);
  rig.context.abortRef.current.abort(); await request; rig.clock.fireAll();
  assert.equal(rig.requests.length, 1); assert.equal(rig.message().log.stopped, true);
  assert.equal(rig.message().log.error, false); assert.equal(rig.message().err, false);
  assert.equal(rig.storage.has("bgJob"), false); assert.equal(rig.context.jobRef.current, null);
});

test("A late result from another workspace cannot update or finish the current workspace", async () => {
  let release;
  const rig = harness(() => new Promise(resolve => { release = resolve; }));
  const request = rig.start();
  await waitFor(() => typeof release === "function");
  rig.context.epoch.current++;
  rig.context.st = { html: "Other workspace", msgs: [], title: "Other" }; rig.context.stRef.current = rig.context.st;
  release(sse(done())); await request;
  assert.equal(rig.context.st.html, "Other workspace"); assert.deepEqual(rig.context.st.msgs, []);
  assert.equal(rig.charged.length, 0);
});

test("Cloud chat serialization preserves running and pending jobs so another device can resume them", async () => {
  const rig = harness(() => { throw networkFailure(); });
  await rig.start();
  const [pending] = plain(rig.chatSlim([rig.message()]));
  assert.equal(pending.log.job, JOB);
  assert.equal(pending.log.pending, true, "Losing pending during chatFlush would make a cloud-restored job look completed");
  assert.equal(pending.log.running, false);
  assert.equal(rig.studioStatus(pending.log), "İşin durumu bekleniyor");
  const running = pendingMessage(); running.log.pending = false; running.log.running = true;
  const [inProgress] = plain(rig.chatSlim([running]));
  assert.equal(inProgress.log.running, true);
  assert.equal(inProgress.log.job, JOB);
});

test("Cloud chat serialization cannot turn a rejected preview into a successful completion", async () => {
  const rig = harness(() => sse(done()));
  await rig.start({ onDone: result => { result.rejected = true; return "Not applied"; } });
  const [saved] = plain(rig.chatSlim([rig.message()]));
  assert.equal(saved.log.rejected, true);
  assert.equal(rig.studioFailed(saved.log), true);
  assert.equal(rig.studioStatus(saved.log), "Önizleme uygulanmadı");
});

test("Retry on a pending message resumes its same job before any legacy generation callback", async () => {
  let legacy = 0;
  const rig = harness(() => sse(done()), { initialMessage: pendingMessage() }), input = controls(rig);
  rig.context.lastRetry.current = { id: 77, run: () => { legacy++; } };
  await input.retryMsg(rig.message());
  assert.equal(legacy, 0); assert.equal(input.calls.length, 0);
  assert.deepEqual(rig.requests.map(call => call.method), ["GET"]);
  assert.ok(rig.requests[0].url.endsWith("/" + JOB + "/stream"));
});

test("A new request stays in the composer while a pending job needs to be checked", async () => {
  const rig = harness(() => sse(done()), { initialMessage: pendingMessage() }), input = controls(rig);
  await input.gen("Generate another version");
  assert.equal(rig.context.input, "Keep this new request");
  assert.deepEqual(rig.context.queue, ["Next requested change"]);
  assert.equal(input.calls.length, 0); assert.equal(rig.requests.length, 0);
  assert.match(rig.notifications.at(-1), /İşi kontrol et/);
});

test("The automatic queue remains intact while a pending job exists and advances after it is resolved", async () => {
  const rig = harness(() => sse(done()), { initialMessage: pendingMessage(), automaticTimers: false }), input = controls(rig);
  input.effect(); assert.equal(rig.clock.pending.size, 0); assert.deepEqual(rig.context.queue, ["Next requested change"]);
  rig.context.st.msgs = []; rig.context.stRef.current = rig.context.st;
  input.effect(); assert.equal(rig.clock.pending.size, 1);
  rig.clock.fireAll(); await Promise.resolve();
  assert.equal(input.calls.length, 1); assert.equal(input.calls[0].type, "build");
  assert.equal(input.calls[0].args[0], "Next requested change"); assert.deepEqual(plain(rig.context.queue), []);
  assert.equal(rig.context.input, "Keep this new request");
});

test("A pending job arriving during the queue delay cannot silently consume the queued request", async () => {
  const rig = harness(() => sse(done()), { automaticTimers: false }), input = controls(rig);
  input.effect(); assert.equal(rig.clock.pending.size, 1);
  // Keep the scheduled callback's render snapshot unchanged; only the current workspace ref advances.
  rig.context.stRef.current = { ...rig.context.st, msgs: [pendingMessage()] };
  rig.clock.fireAll(); await Promise.resolve();
  assert.equal(input.calls.length, 0); assert.equal(rig.requests.length, 0);
  assert.deepEqual(plain(rig.context.queue), ["Next requested change"], "The guard must run before dequeue, not only inside gen()");
});

test("Activity replay updates one row and cannot regress a newer operation or mix runs", () => {
  const { upsertActivity } = harness(() => sse(done()));
  const event = { id: "run:syntax", runId: "run", seq: 2, kind: "tool", status: "running", text: "Kod kontrol ediliyor", tool: "check" };
  const first = upsertActivity([], event);
  const completed = upsertActivity(first, { ...event, seq: 4, status: "completed", text: "Kod kontrol edildi" });
  assert.equal(completed.length, 1); assert.equal(completed[0].status, "completed");
  assert.equal(upsertActivity(completed, event), completed);
  assert.equal(upsertActivity(completed, { ...event, runId: "other", seq: 8 }), completed);
  assert.equal(upsertActivity(completed, { ...event, seq: NaN }), completed);
});

test("A failed static check stays visible and browser verification is never inferred from stream completion", async () => {
  const verification = { status: "failed", checks: [{ id: "syntax", label: "Sözdizimi", status: "failed" }, { id: "runtime", label: "Tarayıcı", status: "not_run" }], note: "Tarayıcı testi yapılmadı." };
  const rig = harness(() => sse(done({ outcome: "needs_attention", verification })));
  await rig.start();
  assert.equal(rig.message().log.outcome, "needs_attention");
  assert.equal(rig.message().log.verification.checks[1].status, "not_run");
  assert.match(rig.studioStatus(rig.message().log), /kontrol gerekiyor/);
});

test("A partial response followed by a provider error stays failed with its partial text", async () => {
  const rig = harness(() => sse({ t: "delta", d: "Partial provider output" }, { t: "error", error: "Sağlayıcı bağlantısı kesildi", status: 502 }));
  await rig.start();
  assert.equal(rig.message().log.error, true); assert.equal(rig.message().err, true);
  assert.match(rig.message().log.res.tail, /Partial provider output/);
  assert.equal(rig.charged.length, 0);
});

test("Cancelling acknowledgement keeps watching until the terminal cancellation arrives", async () => {
  let reject;
  const rig = harness(() => sse(done()));
  rig.context.api = async () => ({ status: "cancelling" });
  const promise = rig.runActivity("build", "Change title", () => new Promise((_, no) => { reject = no; }), () => assert.fail("Cancelled job applied output"), { job: JOB });
  rig.context.jobRef.current = JOB;
  await rig.stopGen();
  assert.equal(rig.context.abortRef.current.signal.aborted, false);
  assert.equal(rig.message().log.cancelling, true); assert.equal(rig.message().log.running, true);
  reject(Object.assign(new Error("İşlem durduruldu"), { status: 499 }));
  await promise;
  assert.equal(rig.message().log.stopped, true); assert.equal(rig.message().log.running, false);
});

test("An unsuccessful cancel request does not falsely mark the job stopped", async () => {
  let resolve;
  const rig = harness(() => sse(done()));
  rig.context.api = async () => { throw new Error("Offline"); };
  const promise = rig.runActivity("build", "Change title", () => new Promise(yes => { resolve = yes; }), value => value.summary, { job: JOB });
  rig.context.jobRef.current = JOB;
  await rig.stopGen();
  assert.equal(rig.message().log.cancelling, false); assert.equal(rig.message().log.stopped, undefined);
  assert.match(rig.notifications.at(-1), /Durdurma doğrulanamadı/);
  resolve(done()); await promise;
  assert.equal(rig.message().log.error, undefined); assert.equal(rig.message().log.stopped, undefined);
});

test("A producer that ignores abort cannot apply a late successful result", async () => {
  let resolve, applied = 0;
  const rig = harness(() => sse(done()));
  const promise = rig.runActivity("chat", "Explain this", () => new Promise(yes => { resolve = yes; }), () => { applied++; return "Incorrect completion"; });
  await rig.stopGen(); resolve({ reply: "Late answer" }); await promise;
  assert.equal(applied, 0); assert.equal(rig.message().log.stopped, true); assert.equal(rig.charged.length, 0);
});
