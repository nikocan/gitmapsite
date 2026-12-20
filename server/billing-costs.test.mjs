import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createTaskRegistry } from "./background-tasks.mjs";
import { registerBillingCosts } from "./billing-costs.mjs";

function makeRouter() {
  const routes = [];
  const route = (m, path, fn) => routes.push({ m, path, fn });
  const find = (m, path) => routes.find((r) => r.m === m && r.path === path)?.fn;
  const need = (ok, code, msg) => {
    if (!ok) {
      const e = new Error(msg);
      e.code = code;
      throw e;
    }
  };
  return { route, find, need };
}

test("billing-costs.mjs: rateFor, recordModelCost (USD + TRY + cache write 1.25x), validation and /api/admin/costs", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE server_settings(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE usage(id INTEGER PRIMARY KEY, created TEXT DEFAULT(datetime('now')), credits REAL);
    INSERT INTO server_settings VALUES('usd_try', '40');
  `);
  const q = (sql) => db.prepare(sql);
  const { route, find, need } = makeRouter();
  const normId = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const reg = createTaskRegistry();
  const bc = registerBillingCosts({
    db, q, route, need, normId,
    listModels: async () => [],
    CFG: { aiKey: "", aiModel: "" },
    E: { AUTO_RATES: "0" },
    bgTasks: reg,
  });
  reg.closeAll();

  assert.equal(bc.costMonth("2026-12"), "2026-12");
  assert.throws(() => bc.costMonth("bad"), /ay/);
  assert.throws(() => bc.costNumber(-1), /kontrol/);
  assert.throws(() => bc.costName("   "), /1–180/);

  find("PUT", "/api/admin/costs/rate")({ body: { model: "openai/gpt-test-model", input: 2, output: 10, cached: 0.2, currency: "USD" } });
  find("PUT", "/api/admin/costs/rate")({ body: { model: "tr-model", input: 40, output: 80, cached: 4, currency: "TRY" } });
  assert.equal(bc.rateFor("openai/gpt-test-model")?.model, "openai/gpt-test-model");
  assert.equal(bc.rateFor("openai-gpt-test-model")?.model, "openai/gpt-test-model");
  assert.equal(bc.rateFor("openai/gpt-test-model-2026")?.model, "openai/gpt-test-model");

  bc.recordModelCost(
    { provider: "gitmapp", model: "openai/gpt-test-model", kind: "chat", uid: "u1" },
    { prompt_tokens: 1000, completion_tokens: 200, prompt_tokens_details: { cached_tokens: 100, cache_write_tokens: 200 } }
  );
  // (700*2 + 100*0.2 + 200*2.5 + 200*10) / 1e6 = 0.00392 USD
  const rowUsd = q("SELECT cost, currency FROM cost_events WHERE model='openai/gpt-test-model'").get();
  assert.equal(rowUsd.currency, "USD");
  assert.ok(Math.abs(rowUsd.cost - 0.00392) < 1e-9);

  bc.recordModelCost(
    { provider: "gitmapp", model: "tr-model", kind: "chat", uid: "u1" },
    { prompt_tokens: 1_000_000, completion_tokens: 0 }
  );
  const rowTry = q("SELECT cost FROM cost_events WHERE model='tr-model'").get();
  assert.ok(Math.abs(rowTry.cost - 1) < 1e-9, "40 TRY at fx=40 should store as 1 USD");

  const summary = find("GET", "/api/admin/costs")({ url: new URL("http://x/api/admin/costs?month=2026-12") });
  assert.equal(summary.fx, 40);
  assert.equal(summary.rates.length, 2);
});
