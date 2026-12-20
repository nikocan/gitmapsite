import test from "node:test";
import assert from "node:assert/strict";
import { createTaskRegistry } from "./background-tasks.mjs";

test("background-tasks.mjs: overlap skip, error isolation, status snapshot, registerStop and closeAll", async () => {
  const reg = createTaskRegistry();
  let calls = 0;
  let release;
  const blocker = new Promise((r) => { release = r; });

  reg.schedule({
    name: "slow",
    intervalMs: 15,
    fn: async () => {
      calls++;
      await blocker;
    },
  });
  let errCount = 0;
  reg.schedule({
    name: "boom",
    intervalMs: 15,
    fn: async () => { throw new Error("patladı"); },
    onError: () => { errCount++; },
  });
  let stopped = 0;
  const stopExt = reg.registerStop("ext", () => { stopped++; });

  await new Promise((r) => setTimeout(r, 55));
  const snap = reg.status();
  const slow = snap.find((x) => x.name === "slow");
  const boom = snap.find((x) => x.name === "boom");
  assert.equal(calls, 1, "slow task must not overlap");
  assert.ok(slow.skipped >= 1, "overlapping ticks must increment skipped");
  assert.ok(boom.errors >= 1 && errCount >= 1, "errors must be isolated and counted");
  assert.match(boom.lastError, /patladı/);

  release();
  stopExt();
  stopExt(); // idempotent
  assert.equal(stopped, 1);

  reg.closeAll();
  reg.closeAll(); // idempotent
  const after = reg.status();
  assert.ok(after.every((x) => x.active === false));
});
