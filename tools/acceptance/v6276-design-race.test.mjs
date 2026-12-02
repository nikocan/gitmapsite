// Executes the actual DesignScene handlers in a Node VM. No browser or live API.
// Usage: node --test design-race.test.mjs
// Optional: GITMAPP_AUDIT_SOURCE=/absolute/index.html node --test design-race.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import test from "node:test";

const sourcePath=process.env.GITMAPP_AUDIT_SOURCE||path.resolve("index.html");
const source=fs.readFileSync(sourcePath,"utf8");
const sceneStart=source.indexOf("function DesignScene(");
const revisedStart=source.indexOf(" const fieldRevision=useRef({});",sceneStart);
const fieldsStart=revisedStart>=0?revisedStart:source.indexOf(" const setField=",sceneStart);
const fieldsEnd=source.indexOf("\n function canLeave()",fieldsStart);
const suggestStart=source.indexOf(" async function suggest(chosen=skill,text=prompt,fromChat=false){",sceneStart);
const suggestEnd=source.indexOf(" // Only create trusted DOM nodes:",suggestStart);
const cursorStart=source.indexOf("  // A completion belongs to one request",sceneStart);
const cursorEnd=cursorStart>=0?source.indexOf(" const changed=",cursorStart):-1;
const cursorSource=cursorStart>=0&&cursorEnd>cursorStart?source.slice(cursorStart,cursorEnd):"";
assert.ok(sceneStart>=0&&fieldsStart>sceneStart&&fieldsEnd>fieldsStart&&suggestStart>fieldsEnd&&suggestEnd>suggestStart,"Actual DesignScene handler boundaries must be present.");

const plain=value=>JSON.parse(JSON.stringify(value));
function harness(){
 let delta={},feedback="",recipe=null;
 const requests=[],messages=[];
 const context={
  skill:"",prompt:"",catalog:[],target:{label:"Original",tag:"h1",leaf:true,path:[{tag:"h1",id:"title"}],current:{text:"Original",fontSize:28}},
  asking:false,request:{current:0},device:"auto",project:{html:"<h1>Original</h1>"},values:{text:"Original",fontSize:28},autoModel:false,
  useRef:current=>({current}),
  setRecipe:value=>{recipe=value;},setAsking:value=>{context.asking=value;},setFeedback:value=>{feedback=value;},
  setDelta:update=>{
   delta=typeof update==="function"?update(delta):update;
   // v6.28.4 waits for the frame to acknowledge the accepted DOM changes.
   // This earlier field-race suite models that successful frame response;
   // delayed, failed and mismatched acknowledgements have their own suite.
   context.handlers?.sendRules?.([{path:context.target.path,values:delta}]);
  },
  account:"test-account",TOK:{get:()=>"test-session"},
  setTimeout:()=>1,clearTimeout(){},
  post:message=>{
   if(message.gm==="design-rules"&&message.activity)
    context.handlers.cursorResult({...message.activity,ok:true});
  },
  api:(method,url,body)=>new Promise((resolve,reject)=>requests.push({method,url,body:plain(body),resolve,reject})),
  aiBody:()=>({projectContext:{project:"Forma"}}),designTokens:()=>({}),spent(){},report:(role,content)=>messages.push({role,content}),failAuth(){},
 };
 vm.createContext(context);
 vm.runInContext(cursorSource+source.slice(fieldsStart,fieldsEnd)+source.slice(suggestStart,suggestEnd)+
  ";globalThis.handlers={setField,setFields:typeof setFields==='function'?setFields:null,suggest,sendRules:typeof sendRules==='function'?sendRules:null,cursorResult:typeof cursorResult==='function'?cursorResult:null};",context);
 return {context,requests,messages,...context.handlers,state:()=>plain({delta,feedback,recipe,asking:context.asking})};
}

test("A late AI text suggestion preserves newer manual text while applying untouched style fields",async()=>{
 const rig=harness(),pending=rig.suggest("","Improve the title",true);
 rig.setField("text","My later manual title");
 rig.requests[0].resolve({values:{text:"Late AI title",fontFamily:"Georgia"}});await pending;
 assert.equal(rig.state().delta.text,"My later manual title");
 assert.equal(rig.state().delta.fontFamily,"Georgia");
 assert.match(rig.state().feedback,/elle düzenlemelerin korundu/);
 assert.equal(rig.state().asking,false);
});

test("A user who manually restores the original value is still protected from a late AI reply",async()=>{
 const rig=harness(),pending=rig.suggest("","Change the title");
 rig.setField("text","Temporary manual title");rig.setField("text","Original");
 rig.requests[0].resolve({values:{text:"Late AI title"}});await pending;
 assert.equal(rig.state().delta.text,"Original");
});

test("A manual style preset wins only on its changed fields",async()=>{
 const rig=harness(),pending=rig.suggest("","Make it compact");
 assert.equal(typeof rig.setFields,"function","Presets must use the shared manual-edit helper.");
 rig.setFields({fontSize:20,padding:8});
 rig.requests[0].resolve({values:{fontSize:36,padding:24,color:"#202020"}});await pending;
 assert.deepEqual(rig.state().delta,{fontSize:20,padding:8,color:"#202020"});
 assert.match(source,/if\(e\.target\.value\)setFields\(designPresets\[e\.target\.value\]\)/,"The real preset event must call the shared helper.");
});

test("An untouched request applies normally and a subsequent request may update previously edited fields",async()=>{
 const rig=harness();rig.setField("text","Earlier manual title");rig.context.values.text="Earlier manual title";
 const pending=rig.suggest("","Rewrite it now",true);
 assert.equal(rig.requests[0].body.current.text,"Earlier manual title");
 rig.requests[0].resolve({values:{text:"Accepted new title"},recipe:"Rewrite elegantly"});await pending;
 assert.equal(rig.state().delta.text,"Accepted new title");
 assert.equal(rig.state().recipe.instruction,"Rewrite elegantly");
 assert.match(rig.messages.at(-1).content,/taslakta güncellendi/);
});

test("A suggestion entirely superseded by manual edits reports preservation rather than an applied result",async()=>{
 const rig=harness(),pending=rig.suggest("","Change the title",true);
 rig.setField("text","Keep this manual title");
 rig.requests[0].resolve({values:{text:"Discarded AI title"},recipe:"Unapplied recipe"});await pending;
 assert.equal(rig.state().delta.text,"Keep this manual title");
 assert.equal(rig.state().recipe,null);
 assert.match(rig.messages.at(-1).content,/elle değiştirdiğin alanlar korundu/);
});

test("Changing the selection invalidates the entire old result",async()=>{
 const rig=harness(),pending=rig.suggest("","Change selected title",true);
 rig.context.request.current++;rig.setField("text","Other selection");
 rig.requests[0].resolve({values:{text:"Old selection response",fontFamily:"Georgia"}});await pending;
 assert.deepEqual(rig.state().delta,{text:"Other selection"});
 assert.deepEqual(rig.messages,[]);
});

test("An API failure leaves newer manual edits intact and reports the actual failure",async()=>{
 const rig=harness(),pending=rig.suggest("","Improve title",true);
 rig.setField("text","Manual title during failure");
 rig.requests[0].reject(new Error("Temporary provider failure"));await pending;
 assert.equal(rig.state().delta.text,"Manual title during failure");
 assert.equal(rig.state().asking,false);
 assert.match(rig.messages.at(-1).content,/Temporary provider failure/);
});
