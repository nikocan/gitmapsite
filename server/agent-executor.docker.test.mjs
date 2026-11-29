import {test} from "node:test";
import assert from "node:assert/strict";
import {executeSnapshot} from "./agent-executor.mjs";
const image=process.env.AGENT_TEST_IMAGE;
const opts={skip:!image};
function run(code,timeoutMs=15000){
  return executeSnapshot({image,testPath:"isolation.test.mjs",snapshot:[{path:"isolation.test.mjs",content:code}],timeoutMs});
}
test("real Docker: non-root, no network, no capabilities, read-only workspace and root filesystem",opts,async()=>{
  const result=await run("import {test} from 'node:test'; import assert from 'node:assert/strict'; import {writeFileSync,readFileSync} from 'node:fs'; import {networkInterfaces} from 'node:os'; test('isolation',()=>{assert.equal(process.getuid(),65534); assert.deepEqual(Object.keys(networkInterfaces()).filter(x=>x!=='lo'),[]); assert.match(readFileSync('/proc/self/status','utf8'),/CapEff:\\s+0+\\b/); assert.throws(()=>writeFileSync('/workspace/change.txt','x')); assert.throws(()=>writeFileSync('/etc/change.txt','x')); assert.equal(process.env.GITHUB_TOKEN,undefined);});");
  assert.equal(result.status,"passed",result.output);assert.equal(result.cleanupRequired,false);
});
test("real Docker: failing tests propagate failure and clean up",opts,async()=>{
  const result=await run("import {test} from 'node:test'; test('fail',()=>{throw new Error('expected failure');});");
  assert.equal(result.status,"failed");assert.equal(result.cleanupRequired,false);
});
test("real Docker: timed-out process is removed",opts,async()=>{
  const result=await run("import {test} from 'node:test'; test('timeout',async()=>{await new Promise(r=>setTimeout(r,60000));});",2000);
  assert.equal(result.status,"timed_out",result.output);assert.equal(result.cleanupRequired,false);
});
