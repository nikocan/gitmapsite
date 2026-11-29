import { test } from "node:test";
import assert from "node:assert/strict";
import { featureCount, planFingerprint, validatePlan, approvePlan, canStart } from "./workspace-plan.mjs";

const policy = { authorized:true, budgetAllowed:true, alreadyStarted:false };
function draft() {
  const plan = { id:"p1", revision:1, analysisStatus:"ready",
    features:Array.from({length:6},(_,i)=>({id:"f"+i,title:"Feature "+i,selected:true})),
    ideas:[], conflicts:[],
    design:{layout:"dashboard",style:"minimal",palette:"natural",appearance:"both",customPrompt:""} };
  return preview(plan);
}
function preview(plan) {
  plan.preview = {status:"ready", artifactId:"mock-preview", fingerprint:planFingerprint(plan)};
  return plan;
}
test("design is not an application feature",()=>{
  const p=draft(); p.design.style="modern";
  assert.equal(featureCount(p),6);
  p.features.push({id:"assistant",title:"Assistant",selected:true});
  assert.equal(featureCount(p),7);
  p.features[0].selected=false;
  assert.equal(featureCount(p),6);
});
test("analysis, design, ideas and preview are required",()=>{
  const p=draft(); p.analysisStatus="pending"; p.design.layout="";
  p.ideas.push({originalText:"My own feature",status:"pending"});
  assert.ok(validatePlan(p).includes("analysis_pending"));
  assert.ok(validatePlan(p).includes("design_incomplete"));
  assert.ok(validatePlan(p).includes("ideas_pending"));
  assert.ok(validatePlan(p).includes("preview_stale"));
  assert.equal(approvePlan(p).ok,false);
});
test("approval binds to exact design and feature revision",()=>{
  const p=draft(), a=approvePlan(p);
  assert.equal(a.ok,true);
  assert.equal(canStart(p,a.approval,policy).ok,true);
  p.design.customPrompt="Thin header";
  assert.equal(canStart(p,a.approval,policy).ok,false);
  preview(p);
  assert.ok(validatePlan(p).includes("design_analysis_pending"));
  p.design.analysis={status:"ready",rules:["Thin header"],conflicts:[]};
  preview(p);
  assert.ok(canStart(p,a.approval,policy).errors.includes("approval_required"));
  assert.equal(canStart(p,approvePlan(p).approval,policy).ok,true);
  p.features[0].selected=false; p.revision++;
  assert.equal(canStart(p,a.approval,policy).ok,false);
});
test("permission, budget, duplicate execution and conflicts block start",()=>{
  const p=draft(), a=approvePlan(p).approval;
  assert.equal(canStart(p,a,{}).ok,false);
  assert.equal(canStart(p,a,{...policy,alreadyStarted:true}).ok,false);
  p.conflicts.push({blocking:true,resolved:false}); preview(p);
  assert.ok(validatePlan(p).includes("blocking_conflict"));
});
test("empty selection and duplicate ids are rejected",()=>{
  const p=draft(); p.features.forEach(f=>f.selected=false); preview(p);
  assert.ok(validatePlan(p).includes("no_features"));
  p.features[1].id=p.features[0].id; preview(p);
  assert.ok(validatePlan(p).includes("invalid_feature"));
});
test("replaced preview artifact invalidates an otherwise unchanged approval",()=>{
  const p=draft(),a=approvePlan(p).approval;
  p.preview.artifactId="different-preview";
  assert.ok(canStart(p,a,policy).errors.includes("approval_required"));
});
