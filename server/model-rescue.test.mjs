import test from "node:test";
import assert from "node:assert/strict";
import { modelDetail, rescueCandidates } from "./model-rescue.mjs";

const orch = { plannerModel: "gemini-4-neon", executorModel: "claude-haiku-5-5", plannerBase: "https://p", plannerKey: "k" };

test("boş yanıtta önce akıl yürütmesiz aynı model, sonra planlayıcı, sonra ana model", () => {
  const rt = { provider: "gitmapp", model: "claude-haiku-5-5", reasoningEffort: "high", orchestrator: orch, base: "b", key: "x" };
  const list = rescueCandidates(rt, { text: "", finish: "length" }, { fallbackModel: "default-m", base: "B", key: "K" });
  assert.deepEqual(list.map(x => x.c.model), ["claude-haiku-5-5", "gemini-4-neon", "default-m"]);
  assert.equal(list[0].c.reasoningEffort, undefined);
  assert.equal(list[1].c.base, "https://p");
  assert.equal(list[2].c.base, "B");
});

test("yanıt doluysa veya sohbet işiyse kurtarma yok", () => {
  const rt = { provider: "gitmapp", model: "m", reasoningEffort: "high" };
  assert.equal(rescueCandidates(rt, { text: "<html>" }).length, 0);
  assert.equal(rescueCandidates({ ...rt, chatOnly: true }, { text: "" }).length, 0);
});

test("kendi anahtarında yalnız aynı model akıl yürütmesiz denenir (kredi harcanmaz)", () => {
  const rt = { provider: "gemini", model: "g", reasoningEffort: "high" };
  const list = rescueCandidates(rt, { text: "" }, { fallbackModel: "default-m" });
  assert.deepEqual(list.map(x => x.c.model), ["g"]);
});

test("yinelenen aday eklenmez", () => {
  const rt = { provider: "gitmapp", model: "default-m" };
  assert.equal(rescueCandidates(rt, { text: "" }, { fallbackModel: "default-m" }).length, 0);
});

test("Neon Orkestratör rol etiketi", () => {
  assert.equal(modelDetail({ model: "claude-haiku-5-5", orchestrator: orch }), "Neon Orkestratör → Hydrogen yazıcı · claude-haiku-5-5");
  assert.equal(modelDetail({ model: "gemini-4-neon", orchestrator: orch }), "Neon Orkestratör → Neon planlayıcı · gemini-4-neon");
  assert.equal(modelDetail({ model: "x" }), "x");
});
