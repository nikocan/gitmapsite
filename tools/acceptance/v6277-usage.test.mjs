// Render the actual usage dock with malformed API replies; no browser or live API.
// node --test tools/acceptance/v6277-usage.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source=fs.readFileSync(new URL("../../index.html",import.meta.url),"utf8");
const start=source.indexOf("function GitmappDock("),end=source.indexOf("\n// v6.2 — Kod Ajanı",start);
assert.ok(start>=0&&end>start,"The actual GitmappDock component must be present.");
const valid={credits:85,summary:{today:{s:3,n:2},week:{s:14,n:9},month:{s:31,n:20},byKind:[]}};

function harness(payload){
 const states=[],requests=[];let cursor=0,response=valid;
 const context={
  useDockCtx:()=>({}),useFindBar:()=>({}),useEffect(){},useRef:value=>({current:value}),
  useState:initial=>{const index=cursor++;if(!(index in states))states[index]=index===3?payload:typeof initial==="function"?initial():initial;return[states[index],next=>{states[index]=typeof next==="function"?next(states[index]):next}];},
  location:{hash:"#studio?panel=kullanim"},history:{replaceState(){}},URLSearchParams,
  LS:{get:(_key,fallback)=>fallback,set(){}},DOCK_CORNERS:["tr","tl","br","bl"],
  dockSpot:()=>({x:0,y:0,ax:"0",ay:"0"}),document:{getElementById:()=>null,body:{}},
  React:{Fragment:"fragment"},ReactDOM:{createPortal:value=>value},Icon:"icon",
  html:(strings,...values)=>({strings:[...strings],values}),
  api:(method,path)=>{requests.push({method,path});return Promise.resolve(response);},
 };
 vm.createContext(context);vm.runInContext(source.slice(start,end)+";globalThis.renderDock=GitmappDock;",context);
 const render=()=>{cursor=0;return context.renderDock({auth:{user:{credits:85}},go(){},toast(){}})};
 return{render,requests,states,setResponse:value=>{response=value}};
}
function text(node){
 if(node==null||typeof node==="function"||typeof node==="boolean")return"";
 if(Array.isArray(node))return node.map(text).join("");
 if(node.strings)return node.strings.map((part,i)=>part+text(node.values[i])).join("");
 return typeof node==="object"?"":String(node);
}
function handler(node,label){
 if(!node||typeof node!=="object")return;
 if(Array.isArray(node)){for(const child of node){const result=handler(child,label);if(result)return result}return}
 if(!node.strings)return;
 for(let i=0;i<node.values.length;i++){
  const match=node.strings[i].match(/aria-label="([^"]+)"[^<]*onClick=$/);
  if(match?.[1]===label&&typeof node.values[i]==="function")return node.values[i];
  const result=handler(node.values[i],label);if(result)return result;
 }
}

test("Malformed usage replies keep the app and recovery controls available without inventing zero statistics",()=>{
 for(const payload of [{},{summary:{}},{summary:{today:{s:1,n:1},week:{s:2,n:2}}},{summary:{today:{s:"3",n:2},week:{s:14,n:9},month:{s:31,n:20}}}]){
  const tree=harness(payload).render(),output=text(tree);
  assert.match(output,/role="alert"/);assert.match(output,/Kullanım bilgileri alınamadı/);
  assert.doesNotMatch(output,/Kalan kredi|0 kredi|Bu hafta henüz harcama yok/);
  assert.equal(typeof handler(tree,"Yenile"),"function");assert.equal(typeof handler(tree,"Kapat"),"function");
 }
});

test("Retry replaces the error with returned statistics and Close still dismisses the panel",async()=>{
 const rig=harness({});handler(rig.render(),"Yenile")();
 assert.match(text(rig.render()),/Yükleniyor/);await Promise.resolve();await Promise.resolve();
 assert.deepEqual(rig.requests,[{method:"GET",path:"/api/me/usage"}]);
 const tree=rig.render(),output=text(tree);
 assert.doesNotMatch(output,/Kullanım bilgileri alınamadı/);
 assert.match(output,/3 kredi/);assert.match(output,/14 kredi/);assert.match(output,/31 kredi/);assert.match(output,/>85<\/b>/);
 handler(tree,"Kapat")();assert.doesNotMatch(text(rig.render()),/role="dialog" aria-label="Kullanım"/);
});

test("A genuine zero-usage reply stays valid, and a malformed optional breakdown cannot crash it",()=>{
 const payload={credits:85,summary:{today:{s:0,n:0},week:{s:0,n:0},month:{s:0,n:0},byKind:"invalid"}};
 const output=text(harness(payload).render());
 assert.doesNotMatch(output,/Kullanım bilgileri alınamadı/);assert.match(output,/0 kredi/);assert.match(output,/Bu hafta henüz harcama yok/);
});
