import test from "node:test";
import assert from "node:assert/strict";
import { chooseGpt, platformConnection, GPT_MODELS, OPENAI_BASE, openAIBase, openAIKey } from "./studio-gpt.mjs";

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

test("Bilinen yabancı anahtarlar geçerli OpenAI alanında olsa bile ağ öncesinde reddedilir", () => {
  for (const prefix of ["sk-hstgr-", "sk-ant-", "sk-or-", "sk-lms-", "lms-sk-", "AIza", "gsk_"]) {
    const key = prefix + "fixture-only";
    assert.equal(openAIKey(key), "");
    assert.equal(platformConnection({OPENAI_API_KEY:key, AI_BASE:OPENAI_BASE, AI_KEY:"another-account"}).key, "");
    assert.equal(platformConnection({AI_BASE:OPENAI_BASE, AI_KEY:key}).key, "");
  }
  assert.equal(openAIKey(" "), "");
  assert.equal(openAIKey("key\nother"), "");
  assert.equal(openAIKey("sk-proj-example-only"), "sk-proj-example-only");
});

test("Yerel test adresi yalnız test bağlamında açılır; production adresi sabittir", () => {
  const local = "http://127.0.0.1:9911/v1";
  assert.deepEqual(platformConnection({AI_BASE:local,AI_KEY:"local"}), {base:OPENAI_BASE,key:""});
  assert.deepEqual(platformConnection({AI_BASE:local,AI_KEY:"local",NODE_ENV:"test"}), {base:local,key:"local"});
  assert.equal(platformConnection({OPENAI_API_KEY:"local",TEST_OPENAI_BASE:local,NODE_ENV:"test"}).base, local);
  assert.equal(openAIBase({TEST_PROVIDER_BASE:local}), OPENAI_BASE);
  assert.equal(openAIBase({TEST_PROVIDER_BASE:local,NODE_ENV:"test"}), local);
  assert.equal(openAIBase({TEST_PROVIDER_BASE:"https://other.example/v1",NODE_ENV:"test"}), OPENAI_BASE);
  for (const env of [{NODE_ENV:"production"}, {NODE_ENV:"production",NODE_TEST_CONTEXT:"child-v8"}]) {
    const config = {...env,AI_BASE:local,AI_KEY:"local",OPENAI_API_KEY:"direct",TEST_PROVIDER_BASE:local,TEST_OPENAI_BASE:local};
    assert.deepEqual(platformConnection(config), {base:OPENAI_BASE,key:"direct"});
    assert.equal(openAIBase(config), OPENAI_BASE);
  }
});

import {catalogIssue} from "./studio-gpt.mjs";
import {modelPayload} from "./model-policy.mjs";
test("OpenAI limit hataları yoğunluktan ayrılır, araç kullanan Luna isteği doğru hazırlanır",()=>{
  for (const code of ["insufficient_quota","credit_balance_exhausted","project_spend_limit_exceeded","organization_usage_limit_exceeded","api_key_spend_limit_exceeded"])
    assert.match(catalogIssue(429,code),/bakiyesi/);
  assert.match(catalogIssue(429,"rate_limit_exceeded"),/istek sınırı/);
  const args={model:"gpt-6-luna",tools:[{type:"function"}],max_tokens:300};
  const body=modelPayload("openai","https://api.openai.com/v1",args,"high");
  assert.equal(body.reasoning_effort,"none");
  assert.equal(body.max_completion_tokens,300);
  assert.equal(chooseGpt(["gpt-5.2","gpt-5-mini"],"build","site"),"gpt-5-mini");
  assert.equal(chooseGpt(["gpt-5.2","gpt-5-mini"],"build","app"),"gpt-5.2");
});
