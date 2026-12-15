import test from "node:test";
import assert from "node:assert/strict";
import { chooseGpt, platformConnection, GPT_MODELS } from "./studio-gpt.mjs";

test("Otomatik seçim iş türünü, hesap erişimini ve elle seçilen modeli gözetir", () => {
  for (const [op,kind,id] of [
    ["copilot","game","gpt-5.4-mini"],["plan","app","gpt-5.4-mini"],
    ["build","site","gpt-5.4-mini"],["build","app","gpt-5.4"],["build","game","gpt-5.5"]
  ]) assert.equal(chooseGpt(GPT_MODELS,op,kind),id);
  assert.equal(chooseGpt(["gpt-4.1","other"],"build","game"),"gpt-4.1");
  assert.equal(chooseGpt(["gpt-4.1"],"build","game","gpt-5.5"),null);
  assert.equal(chooseGpt(GPT_MODELS,"build","game","gpt-4.1-mini"),"gpt-4.1-mini");
  assert.equal(chooseGpt([],"build","app"),null);
});
test("Eski sağlayıcı anahtarı OpenAI'ye ve OpenAI anahtarı eski adrese gönderilmez", () => {
  const legacy = {AI_BASE:"https://legacy.example.test/v1",AI_KEY:"legacy"};
  assert.equal(platformConnection(legacy).key,"");
  const direct = {base:"https://api.openai.com/v1",key:"direct"};
  assert.deepEqual(platformConnection({...legacy,OPENAI_API_KEY:"direct"}),direct);
  assert.deepEqual(platformConnection({AI_BASE:direct.base+"/",AI_KEY:"direct"}),direct);
  assert.deepEqual(platformConnection({AI_BASE:"http://localhost:9001",AI_KEY:"legacy",OPENAI_API_KEY:"direct"}),direct);
});
