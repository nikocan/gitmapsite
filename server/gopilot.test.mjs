import test from "node:test";
import assert from "node:assert/strict";
import {defaults,routeFor,validatePolicy} from "./gopilot.mjs";
import {gptCatalog} from "./studio-gpt.mjs";
import {modelPayload} from "./model-policy.mjs";

test("Astra plans, site and game use separate routes, approved tasks cannot trigger a second plan",()=>{
 const astra="gpt-6.3-astra", fast="gpt-5.4-mini";
 const ids=gptCatalog([astra,fast,"other","gpt-6.3-astra-pro","gemini-4-neon"]);
 assert.deepEqual(ids,[fast,astra]);
 const policy={...defaults,strategy:"neon",plan:astra,app:fast,site:fast,game:astra,review:astra};
 assert.ok(validatePolicy(policy,ids));
 const automatic={...defaults,strategy:"neon"};
 assert.equal(routeFor(ids,"build",{kind:"site"},automatic).orchestrator.plannerModel,astra);
 assert.equal(routeFor(ids,"review",{},automatic).model,astra);
 assert.equal(routeFor(ids,"copilot",{},automatic).model,fast);
 assert.equal(routeFor(ids,"build",{kind:"game"},policy).model,astra);
 assert.equal(routeFor(ids,"build",{kind:"game"},policy).orchestrator.runPlanPhase,false);
 const site=routeFor(ids,"build",{kind:"site"},policy);
 assert.equal(site.orchestrator.plannerModel,astra);
 assert.equal(site.model,fast);
 assert.equal(site.orchestrator.runPlanPhase,true);
 for(const flag of ["hasApprovedPlan","isPatch","fromTodo"])
   assert.equal(routeFor(ids,"build",{[flag]:true},policy).orchestrator.runPlanPhase,false);
 assert.equal(routeFor([fast],"build",{},policy).model,null);
 assert.equal(routeFor(ids,"review",{},policy).model,astra);
 const req=modelPayload("openai","https://api.openai.com/v1",{model:astra,max_tokens:90,temperature:0.6},"max");
 assert.equal(req.reasoning_effort,"max");assert.equal(req.max_completion_tokens,90);assert.equal(req.temperature,undefined);
});
