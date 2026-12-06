import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const window = {};
vm.runInNewContext(fs.readFileSync(new URL("../../spectrum/workspace.js", import.meta.url), "utf8"), {window});
const {makeElementRequest} = window.GitmappSpectrumWorkspace({});
test("requires a selection and nonempty user instruction",()=>{
  assert.equal(makeElementRequest(null,"change"),"");
  assert.equal(makeElementRequest({path:"main > button:nth-child(2)"},"  "),"");
});
test("includes structural target and user instruction",()=>{
  const result=makeElementRequest({path:"main > button:nth-child(2)",label:"UNTRUSTED SOURCE"},"Make it green");
  assert.ok(result.includes("main > button:nth-child(2)"));
  assert.ok(result.includes("Make it green"));
  assert.ok(!result.includes("UNTRUSTED SOURCE"));
});
