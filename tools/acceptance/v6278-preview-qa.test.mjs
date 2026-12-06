// Actual Studio QA effects and iframe producer: hidden frame reports cannot trigger a false blank warning.
// node --test tools/acceptance/v6278-preview-qa.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const start = source.indexOf('useEffect(()=>{const h=e=>{const d=e.data;if(!d||d.gm!=="qa"');
const end = source.indexOf("const [picker,setPicker]", start);
const producerStart = source.indexOf("function inspectPreviewQuality(revision){");
const producerEnd = source.indexOf("const QA_SCRIPT=", producerStart);
assert.ok(start >= 0 && end > start && producerStart >= 0 && producerEnd > producerStart);
const blank = { gm: "qa", revision: "current", w: 600, h: 730, scheme: "light", settled: true, errors: ["Script failed"], issues: [{ k: "bos", t: "Empty preview" }], screens: [] };

function host() {
  const effects = [], accepted = [], requests = [], handlers = new Map();
  const state = { rects: [{}], width: 600, height: 730, visibility: "visible" };
  const frame = {
    contentWindow: {}, getClientRects: () => state.rects,
    getBoundingClientRect: () => ({ width: state.width, height: state.height })
  };
  const context = vm.createContext({
    frameRef: { current: frame }, st: { html: "<html><body></body></html>" }, paneOpen: true, outputTab: "preview", qaRevision: "current",
    getComputedStyle: () => ({ visibility: state.visibility }), setQa: value => accepted.push(value),
    toFrame: value => requests.push(value), useEffect: fn => effects.push(fn),
    addEventListener: (name, fn) => handlers.set(name, fn), removeEventListener: name => handlers.delete(name)
  });
  vm.runInContext(source.slice(start, end), context);
  const cleanup = effects[0]();
  return { state, frame, context, accepted, requests, cleanup, recheck: effects[1],
    receive: (data = blank, sender = frame.contentWindow) => handlers.get("message")?.({ data, source: sender }) };
}

test("Hidden or zero-size outer frames cannot replace the current QA result", () => {
  for (const hidden of [{ rects: [] }, { width: 0 }, { height: 0 }, { visibility: "hidden" }]) {
    const h = host(); Object.assign(h.state, hidden); h.receive();
    assert.equal(h.accepted.length, 0, JSON.stringify(hidden));
    Object.assign(h.state, { rects: [{}], width: 600, height: 730, visibility: "visible" });
    h.receive(); assert.equal(h.accepted.length, 1, "Showing the same iframe makes its subsequent audit usable");
  }
});

test("A visible frame still reports real blank-page and JavaScript failures; sender validation and cleanup remain", () => {
  const h = host();
  h.receive(blank, {}); h.receive({ gm: "other" }); h.receive({...blank,revision:"earlier",w:620});
  h.receive({...blank,w:0}); assert.equal(h.accepted.length, 0);
  h.receive();
  assert.equal(h.accepted[0].issues[0].k, "bos"); assert.equal(h.accepted[0].errors[0], "Script failed");
  assert.equal(h.accepted[0].source, h.context.st.html);
  assert.equal(h.accepted[0].h,730);
  h.cleanup(); h.receive(); assert.equal(h.accepted.length, 1);
});

test("Returning to visible Preview requests a fresh audit without changing the iframe", () => {
  const h = host(), originalFrame = h.frame;
  for (const [paneOpen, outputTab] of [[false, "preview"], [true, "design"], [true, "image"], [true, "code"]]) {
    h.context.paneOpen = paneOpen; h.context.outputTab = outputTab; h.recheck();
  }
  assert.equal(h.requests.length, 0);
  h.context.paneOpen = true; h.context.outputTab = "preview"; h.recheck();
  assert.equal(h.requests.length, 1); assert.equal(h.requests[0].gm, "qa-run");
  assert.equal(h.context.frameRef.current, originalFrame);
});

test("The actual iframe producer accepts rechecks only from its parent and retains real error/blank detection", () => {
  const handlers = new Map(), timers = new Map(), messages = [];
  let nextTimer = 0;
  const parent = { postMessage: message => messages.push(message) };
  const context = vm.createContext({
    parent, window: {}, innerWidth: 600, innerHeight: 730,
    document: { body: { querySelectorAll: () => [] }, documentElement: { scrollWidth: 600 }, querySelectorAll: () => [] },
    addEventListener: (name, fn) => handlers.set(name, fn),
    setTimeout: (fn, delay) => { const id = ++nextTimer; timers.set(id, { fn, delay }); return id; },
    clearTimeout: id => timers.delete(id)
  });
  vm.runInContext(source.slice(producerStart, producerEnd) + 'inspectPreviewQuality("probe");', context);
  handlers.get("message")({ source: {}, data: { gm: "qa-run" } });
  handlers.get("message")({ source: parent, data: { gm: "other" } });
  assert.equal(timers.size, 0);
  handlers.get("error")({ message: "Real script error", lineno: 9 });
  handlers.get("message")({ source: parent, data: { gm: "qa-run" } });
  assert.equal(timers.size, 1);
  const timer = [...timers.values()][0]; assert.equal(timer.delay, 160); timer.fn();
  assert.equal(messages.length, 1); assert.equal(messages[0].gm, "qa");
  assert.equal(messages[0].issues[0].k, "bos");
  assert.equal(messages[0].revision, "probe");
  assert.match(messages[0].errors[0], /Real script error.*9/);
});

test("Repair comparison requires a settled result at the same dimensions and theme", () => {
  const start = source.indexOf("function previewAuditProblems(");
  const end = source.indexOf("\n", source.indexOf("function previewAuditLabel(",start));
  const context = vm.createContext({});
  vm.runInContext(source.slice(start,end),context);
  const baseline = {w:390,h:844,scheme:"light",theme:"",count:1};
  const after = {...baseline,settled:true,errors:[],issues:[]};
  assert.equal(context.previewAuditMatches(baseline,after),true);
  for(const mismatch of [{w:768},{h:820},{scheme:"dark"},{theme:"light"},{settled:false}]){
    assert.equal(context.previewAuditMatches(baseline,{...after,...mismatch}),false);
  }
  assert.equal(context.previewAuditProblems(after).length,0);
});
