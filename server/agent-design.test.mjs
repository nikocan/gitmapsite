import {test} from "node:test";
import assert from "node:assert/strict";
import {createDesignEngine,contrast,designPreviewModel,applyDesignToPlan} from "./agent-design.mjs";
import {featureCount,planFingerprint,validatePlan} from "./workspace-plan.mjs";
const options={templates:[{id:"forma",version:"v1",layout:"dashboard"},{id:"mimari",version:"v2",layout:"top-nav"}],palettes:[{id:"natural",version:"v1",primary:"#748563",secondary:"#E4FF3D"}],recommended:{templateId:"forma",style:"minimal",palette:"natural"}};
const engine=()=>createDesignEngine(options);
test("automatic selection resolves catalog versions and accessible color pairs",()=>{
  const r=engine().resolve();assert.equal(r.design.templateId,"forma");assert.equal(r.design.paletteVersion,"v1");assert.equal(r.analysisStatus,"ready");
  assert.ok(contrast(r.tokens.primary,r.tokens.onPrimary)>=4.5);assert.ok(contrast(r.tokens.secondary,r.tokens.onSecondary)>=4.5);
});
test("layout style palette and appearance can be chosen independently",()=>{
  const r=engine().resolve({templateId:"mimari",style:"glass",palette:"custom",colors:{primary:"#FFFFFF",secondary:"#000000"},appearance:"dark"});
  assert.equal(r.design.layout,"top-nav");assert.equal(r.design.style,"glass");assert.equal(r.tokens.onPrimary,"#000000");assert.equal(r.tokens.onSecondary,"#ffffff");assert.equal(r.design.appearance,"dark");
});
test("unknown selections and invalid colors fail closed",()=>{
  for(const input of [{templateId:"missing"},{style:"custom-css"},{palette:"missing"},{appearance:"other"},{palette:"custom",colors:{primary:"url(x)",secondary:"#000000"}}])assert.throws(()=>engine().resolve(input));
});
test("original design prompt is preserved and preview blocks until analysis",()=>{
  const e=engine(),r=e.resolve({customPrompt:"  Üst menü ince olsun.  "});assert.equal(r.design.customPrompt,"  Üst menü ince olsun.  ");assert.throws(()=>designPreviewModel(r),/design_not_ready/);
  const a=e.acceptAnalysis(r,{fingerprint:r.fingerprint,rules:["İnce üst menü"],conflicts:[]});assert.equal(a.analysisStatus,"ready");assert.deepEqual(designPreviewModel(a).rules,["İnce üst menü"]);
});
test("conflicting design notes require resolution rather than silent expansion",()=>{
  const e=engine(),r=e.resolve({customPrompt:"Butonlar yeni ödeme sistemi açsın"});const a=e.acceptAnalysis(r,{fingerprint:r.fingerprint,rules:[],conflicts:[{description:"Yeni işlev talebi",blocking:true}]});assert.equal(a.analysisStatus,"blocked");assert.throws(()=>designPreviewModel(a));
});
test("old analysis cannot be applied after a design change",()=>{
  const e=engine(),a=e.resolve({customPrompt:"İnce menü"}),b=e.resolve({style:"modern",customPrompt:"İnce menü"});assert.notEqual(a.fingerprint,b.fingerprint);assert.throws(()=>e.acceptAnalysis(b,{fingerprint:a.fingerprint,rules:[],conflicts:[]}));
});
test("design changes do not increase business feature count",()=>{
  const e=engine(),plan={id:"p",revision:1,features:Array.from({length:6},(_,i)=>({id:"f"+i,selected:true})),design:e.resolve().design};const before=planFingerprint(plan);plan.design=e.resolve({style:"glass"}).design;assert.equal(featureCount(plan),6);assert.notEqual(planFingerprint(plan),before);
});
test("schematic never claims to be a rendered or approved artifact",()=>{
  const p=designPreviewModel(engine().resolve());assert.equal(p.kind,"design-schematic");assert.equal(p.artifactId,undefined);assert.equal(p.status,undefined);
});

test("applying design keeps features and invalidates preview and approval",()=>{
  const e=engine(),p={id:"p",revision:1,analysisStatus:"ready",features:[{id:"f",title:"Feature",selected:true}],ideas:[],conflicts:[],preview:{artifactId:"old"},approval:{revision:1}};
  const pending=e.resolve({customPrompt:"Ince menu"});
  const q=applyDesignToPlan(p,pending);
  assert.equal(q.revision,2);assert.deepEqual(q.features,p.features);assert.equal(q.preview,undefined);assert.equal(q.approval,undefined);
  assert.ok(validatePlan(q).includes("design_analysis_pending"));
  const ready=e.acceptAnalysis(pending,{fingerprint:pending.fingerprint,rules:["Thin header"],conflicts:[]});
  const next=applyDesignToPlan(q,ready);assert.equal(next.revision,3);assert.deepEqual(next.design.analysis.rules,["Thin header"]);
  next.preview={status:"ready",artifactId:"new",fingerprint:planFingerprint(next)};
  assert.deepEqual(validatePlan(next),[]);
  next.design.analysis.rules.push("Different rule");assert.ok(validatePlan(next).includes("preview_stale"));
});
