import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { briefArt, starter } from "../spectrum/seven-starters.js";

const root = new URL("../",import.meta.url);
const window = {};
runInNewContext(readFileSync(new URL("catalog/premium-mobile-50.js",root),"utf8"),{window});
const briefs=window.GM_PREMIUM_MOBILE_50.TEMPLATES;
const render=brief=>starter({brief,name:brief.title,id:"brief-"+brief.id,features:brief.screens});
const script=html=>html.match(/<script>([\s\S]*?)<\/script>/)[1];

test("All 50 premium briefs have their own three screens, working documents and bundled artwork",()=>{
 const firstScreens=new Set();
 assert.equal(briefs.length,50);
 for(const brief of briefs){
  const html=render(brief);
  assert.equal(briefArt(brief.id).endsWith(".webp"),true,brief.id);
  assert.ok(existsSync(new URL(briefArt(brief.id),root)),brief.id);
  assert.ok(html.includes('data-brief="'+brief.id+'"'));
  assert.equal(html.match(/<section /g).length,3);
  assert.equal(html.match(/ hidden>/g).filter(Boolean).length>=2,true);
  for(const screen of brief.screens)assert.ok(html.includes('aria-label="'+screen+'"'),screen);
  const first=html.match(/<section [^>]+>([\s\S]*?)<\/section>/)[1];
  firstScreens.add(first);
  assert.doesNotMatch(first,/class="chart"|undefined/);
  assert.doesNotMatch(script(html),/\b(?:fetch|localStorage|sessionStorage|XMLHttpRequest)\b/);
  assert.doesNotThrow(()=>new Function(script(html)));
 }
 assert.equal(firstScreens.size,50);
 assert.equal(briefArt("__proto__"),"");
});

test("Brief navigation preserves the selected variant and updates cart totals without checkout",()=>{
 const html=render(briefs.find(b=>b.id==="ecom-atelier-lux"));
 const buttons=()=>[0,1,2].map(()=>({setAttribute(name,value){this[name]=value}}));
 const tabs=buttons(),pages=[{},{},{}],choices=buttons();
 const group={children:choices,dataset:{group:"variant"}};
 choices.forEach((b,i)=>{b.parentElement=group;b.dataset={choice:["XS","S","M"][i]}});
 const box={dataset:{counter:"units",value:"0",min:"0",max:"12",rate:"2890",unit:"₺"}};
 const steps=["-1","1"].map(step=>({dataset:{step},parentElement:box}));
 const outputs=["variant","units","unitsTotal"].map(key=>({dataset:{key}}));
 const elements={"nav button":tabs,section:pages,"[data-choice]":choices,"[data-step]":steps,output:outputs};
 runInNewContext(script(html),{document:{querySelectorAll:s=>elements[s]||[]}});
 choices[2].onclick();
 steps[1].onclick(); steps[1].onclick();
 tabs[2].onclick();
 assert.deepEqual(pages.map(p=>p.hidden),[true,true,false]);
 assert.equal(tabs[2]["aria-pressed"],"true");
 assert.equal(outputs[0].textContent,"M");
 assert.equal(outputs[2].textContent,(5780).toLocaleString("tr-TR")+" ₺");
 steps[0].onclick();steps[0].onclick();steps[0].onclick();
 assert.equal(outputs[1].textContent,0);
});

test("Injected brief labels are text, not executable page content",()=>{
 const html=render({...briefs[0],title:"</title><script>bad()</script>",metric:"<img src=x>"});
 assert.equal(html.match(/<script>/g).length,1);
 assert.ok(html.includes("&lt;img src=x&gt;"));
 assert.ok(html.includes("&lt;/title&gt;"));
});
