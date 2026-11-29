import { test } from "node:test";
import assert from "node:assert/strict";
import { runAgent, jsonDecisionAdapter } from "./agent-core.mjs";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Script } from "node:vm";
const allow = () => true;
const finish = { type: "finish", summary: "done" };
const tool = (name, args = {}) => ({ type: "tool", name, args });
const sequence = (...actions) => () => actions.shift() || finish;

test("agent edits a real fixture, fails verification, repairs it and verifies independently", async () => {
  const dir = await mkdtemp(join(tmpdir(), "gitmap-agent-"));
  const file = join(dir, "app.js");
  try {
    await writeFile(file, "const value = ;");
    const r = await runAgent({ goal: "Fix syntax", authorize: allow,
      decide: sequence(tool("read"), finish, tool("edit", { code: "const value = 42;" }), finish),
      tools: { read: { run: async () => ({ ok: true, code: await readFile(file, "utf8") }) }, edit: { run: async ({ code }) => { await writeFile(file, code); return { ok: true }; } } },
      verify: async () => { try { new Script(await readFile(file, "utf8")); return { ok: true, evidence: ["JavaScript syntax check passed"] }; } catch { return { ok: false, reason: "syntax" }; } } });
    assert.equal(r.status, "verified"); assert.equal(r.steps, 4);
    assert.ok(r.events.some(e => e.type === "verification_failed")); assert.equal(await readFile(file, "utf8"), "const value = 42;");
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test("model completion alone or empty evidence cannot mark work verified", async () => {
  const r = await runAgent({ goal: "test", authorize: allow, decide: () => finish, verify: () => ({ ok: true, evidence: [] }), maxSteps: 2 });
  assert.equal(r.status, "step_limit"); assert.equal(r.steps, 2);
});
test("unknown and denied tools never execute", async () => {
  let calls = 0;
  const r = await runAgent({ goal: "test", authorize: () => false, decide: sequence(tool("unknown"), tool("edit")), tools: { edit: { run: () => { calls++; } } }, verify: () => ({ ok: false }), maxSteps: 2 });
  assert.equal(calls, 0); assert.ok(r.events.some(e => e.type === "tool_denied"));
});
test("repeated failed actions are bounded and canonicalized", async () => {
  let calls = 0;
  const r = await runAgent({ goal: "test", authorize: allow, decide: sequence(tool("edit", { a: 1, b: 2 }), tool("edit", { b: 2, a: 1 }), tool("edit", { a: 1, b: 2 })), tools: { edit: { run: () => { calls++; return { ok: false }; } } }, verify: () => ({ ok: false }), maxSteps: 3 });
  assert.equal(calls, 2); assert.equal(r.status, "step_limit");
});
test("cancellation and timeout stop the loop", async () => {
  const ctl = new AbortController(); ctl.abort();
  const cfg = { goal: "test", authorize: allow, decide: () => new Promise(() => {}), verify: () => ({ ok: false }) };
  assert.equal((await runAgent({ ...cfg, signal: ctl.signal })).status, "cancelled");
  // Keep the event loop alive because AbortSignal.timeout uses an unref timer.
  const timer = setTimeout(() => {}, 100);
  try { assert.equal((await runAgent({ ...cfg, timeoutMs: 10 })).status, "timed_out"); } finally { clearTimeout(timer); }
});
test("JSON provider adapter gives structured decisions and rejects malformed responses", async () => {
  const a = jsonDecisionAdapter(async messages => { assert.equal(messages[0].role, "system"); return { text: JSON.stringify(tool("read")) }; });
  assert.deepEqual(await a({ goal: "test", tools: [], history: [], remaining: 2 }), tool("read"));
  assert.deepEqual(await jsonDecisionAdapter(async () => "not JSON")({ goal: "test", tools: [], history: [] }), { type: "invalid" });
});
