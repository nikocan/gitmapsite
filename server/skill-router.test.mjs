import { test } from "node:test";
import assert from "node:assert/strict";
import { routeSkills } from "./skill-router.mjs";
const published=["plan-randevu","plan-crm","plan-stok","plan-e-ticaret","kalite-temiz-mimari"];
const run = (prompt, overrides={}) => routeSkills({prompt,published,...overrides});
test("automatic matching recognizes Turkish and English requests",()=>{
  assert.deepEqual(run("Randevu sistemi oluştur").ids,["plan-randevu"]);
  assert.deepEqual(run("CRM ve stok takibi oluştur").ids,["plan-crm","plan-stok"]);
  assert.deepEqual(run("Build an appointment app").ids,["plan-randevu"]);
});
test("manual selections retain priority, including opt-out",()=>{
  assert.deepEqual(run("Randevu sistemi",{explicit:["plan-crm","plan-crm"],enabled:false}),{mode:"explicit",ids:["plan-crm"]});
});
test("disabled, irrelevant, removed and visual-only requests do not expand scope",()=>{
  for(const [prompt,opts] of [
    ["Randevu sistemi",{enabled:false}],["Randevu sistemi",{kind:"site"}],
    ["CRM ekleme",{}],["CRM nedir",{}],
    ["CRM ekranında buton rengini değiştir",{editing:true}],
    ["Randevu ekranını düzelt",{editing:true}]
  ]) assert.deepEqual(run(prompt,opts).ids,[]);
});
test("only published IDs are selected automatically",()=>{
  assert.deepEqual(run("Randevu sistemi",{published:[]}).ids,[]);
  assert.deepEqual(run("CRM ve stok takibi",{published:["plan-stok"]}).ids,["plan-stok"]);
});
test("generic new app gets only quality guidance",()=>{
  assert.deepEqual(run("Basit uygulama yap").ids,["kalite-temiz-mimari"]);
});
