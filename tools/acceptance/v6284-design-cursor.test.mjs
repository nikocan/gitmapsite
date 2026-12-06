// Exercise the real iframe activity runtime and delayed design requests without a provider.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";
import {createRequire} from "node:module";

const require=createRequire(import.meta.url);
const plain=value=>JSON.parse(JSON.stringify(value));
const titlePath=[{tag:"h1",id:"title"}],otherPath=[{tag:"p",id:"copy"}];

function events(){
 const listeners=new Map();
 return {
  addEventListener(name,fn){if(!listeners.has(name))listeners.set(name,new Set());listeners.get(name).add(fn);},
  removeEventListener(name,fn){listeners.get(name)?.delete(fn);},
  dispatch(name,event={}){for(const fn of [...(listeners.get(name)||[])])fn(event);},
  listenerCount(){return [...listeners.values()].reduce((sum,set)=>sum+set.size,0);}
 };
}

function runtimeHarness({reduced=false,serialized=false}={}){
 const created=[],htmlWrites=[],observers=[],frames=new Map(),timers=new Map(),results=[];
 let serial=0,now=0;
 const style=()=>{
  const values=new Map();
  return new Proxy({setProperty:(key,value)=>values.set(key,String(value)),getPropertyValue:key=>values.get(key)||"",removeProperty:key=>values.delete(key)}, {
   set(object,key,value){values.set(key,String(value));object[key]=value;return true;},
   get(object,key){return key in object?object[key]:values.get(key)||"";}
  });
 };
 class Element {
  constructor(tag){Object.assign(this,events());this.tagName=tag.toUpperCase();this.localName=tag;this.children=[];this.childNodes=this.children;this.attributes=new Map();this.style=style();this.dataset={};this.hidden=false;this.text="";this.rect={left:0,top:0,right:200,bottom:36,width:200,height:36,x:0,y:0};this.nodeType=1;created.push(this);
   const classes=new Set();this.classList={add:(...names)=>names.forEach(n=>classes.add(n)),remove:(...names)=>names.forEach(n=>classes.delete(n)),contains:n=>classes.has(n),toggle:(n,on)=>{const add=on??!classes.has(n);add?classes.add(n):classes.delete(n);return add;}};
  }
  setAttribute(name,value){this.attributes.set(name,String(value));if(name==="class")this.className=String(value);if(name.startsWith("data-"))this.dataset[name.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=String(value);}
  getAttribute(name){return this.attributes.get(name)??null;}
  querySelector(){return null;}
  removeAttribute(name){this.attributes.delete(name);}
  toggleAttribute(name,force){const on=force??!this.attributes.has(name);on?this.setAttribute(name,""):this.removeAttribute(name);return on;}
  append(...nodes){for(let child of nodes){if(typeof child==="string")child={nodeType:3,textContent:child};child.parentElement=this;child.parentNode=this;this.children.push(child);}}
  appendChild(child){this.append(child);return child;}
  remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(x=>x!==this);this.parentElement.childNodes=this.parentElement.children;}this.parentElement=null;this.parentNode=null;}
  replaceChildren(...nodes){for(const child of [...this.children])child.remove?.();this.children=[];this.childNodes=this.children;this.append(...nodes);}
  attachShadow(){const shadow=new Element("shadow-root");shadow.host=this;this.shadowRoot=shadow;return shadow;}
  get isConnected(){return this===document.documentElement||!!(this.host?.isConnected||this.parentElement?.isConnected);}
  get textContent(){return this.text+this.children.map(x=>x.textContent||"").join("");}
  set textContent(value){this.text=String(value);this.children=[];this.childNodes=this.children;}
  set innerHTML(value){htmlWrites.push(String(value));this.text=String(value);}
  get innerHTML(){return this.text;}
  getBoundingClientRect(){return {...this.rect};}
  getClientRects(){return this.isConnected?[this.getBoundingClientRect()]:[];}
  get offsetWidth(){return this.rect.width;}
  get offsetHeight(){return this.rect.height;}
  contains(node){return node===this||this.children.some(child=>child.contains?.(node));}
 }
 const document={...events(),visibilityState:"visible",createElement:tag=>new Element(tag),createElementNS:(_ns,tag)=>new Element(tag),createTextNode:text=>({nodeType:3,textContent:String(text)})};
 document.documentElement=new Element("html");document.documentElement.clientWidth=800;document.documentElement.clientHeight=600;
 document.head=new Element("head");document.body=new Element("body");document.documentElement.append(document.head,document.body);
 const target=new Element("h1");target.id="title";target.rect={left:120,top:160,right:420,bottom:208,width:300,height:48,x:120,y:160};document.body.append(target);
 const other=new Element("p");other.id="copy";other.rect={left:40,top:250,right:340,bottom:290,width:300,height:40,x:40,y:250};document.body.append(other);
 const targets=new Map([[JSON.stringify(titlePath),target],[JSON.stringify(otherPath),other]]);
 const media={...events(),matches:reduced};
 class Observer{
  constructor(callback){this.callback=callback;this.targets=new Set();this.disconnected=false;observers.push(this);}
  observe(element){this.disconnected=false;this.targets.add(element);}
  unobserve(element){this.targets.delete(element);}
  disconnect(){this.disconnected=true;this.targets.clear();}
  fire(){if(!this.disconnected)this.callback([...this.targets].map(target=>({target})));}
 }
 const window={...events(),document,innerWidth:800,innerHeight:600,
  matchMedia:query=>{assert.equal(query,"(prefers-reduced-motion: reduce)");return media;},
  requestAnimationFrame:fn=>{const id=++serial;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id),
  setTimeout:(fn,delay=0)=>{const id=++serial;timers.set(id,{fn,at:now+delay});return id;},clearTimeout:id=>timers.delete(id),
  ResizeObserver:Observer,MutationObserver:Observer,
  getComputedStyle:element=>({display:element.hidden?"none":"block",visibility:"visible",getPropertyValue:()=>"",...element.style}),
  CSS:{supports:()=>true},HTMLElement:Element
 };
 const context=vm.createContext({window,document,ResizeObserver:Observer,MutationObserver:Observer,HTMLElement:Element,
  requestAnimationFrame:window.requestAnimationFrame,cancelAnimationFrame:window.cancelAnimationFrame,
  setTimeout:window.setTimeout,clearTimeout:window.clearTimeout,matchMedia:window.matchMedia,
  getComputedStyle:window.getComputedStyle,performance:{now:()=>now},CSS:window.CSS});
 const api=require("../../catalog/design-activity.js");
 const create=serialized?vm.runInContext("("+api.createRuntime.toString()+")",context):api.createRuntime;
 const runtime=create({window,document,resolveTarget:path=>targets.get(JSON.stringify(path))||null,onResult:value=>results.push(plain(value)),theme:{accent:"rgb(228, 255, 61)",text:"rgb(244, 244, 239)",background:"rgb(21, 21, 21)",error:"rgb(245, 158, 11)",radius:"8px",gap:"6px",pad:"8px"}});
 const frame=()=>{const pending=[...frames];frames.clear();for(const [,fn]of pending)fn(now);};
 const advance=ms=>{now+=ms;for(const [id,timer]of [...timers])if(timer.at<=now){timers.delete(id);timer.fn();}frame();};
 const host=()=>document.documentElement.children.find(el=>el!==document.head&&el!==document.body);
 return {runtime,document,window,created,htmlWrites,results,observers,frames,timers,media,target,other,targets,host,frame,advance,
  move(rect){target.rect={...target.rect,...rect};window.dispatch("scroll");frame();},
  resize(width,height){window.innerWidth=width;window.innerHeight=height;document.documentElement.clientWidth=width;document.documentElement.clientHeight=height;window.dispatch("resize");frame();},
  reduce(value){media.matches=value;media.dispatch("change",{matches:value});frame();}
 };
}

for(const serialized of [false,true])test(`Activity runtime ${serialized?"serialized into an isolated frame":"loaded from its module"} reports success only after the matching application acknowledgement`,()=>{
 const h=runtimeHarness({serialized}),activity={requestId:1,path:titlePath,label:"Başlık"};
 h.runtime.update({...activity,phase:"thinking"});h.frame();
 assert.ok(h.host(),"The activity belongs to the iframe's own document");
 assert.equal(h.host().parentElement,h.document.documentElement);
 assert.equal(h.document.body.contains(h.host()),false,"Vector export walks the body and must not capture activity UI");
 h.runtime.complete({...activity,ok:true});
 assert.equal(h.results.filter(result=>result.ok).length,0,"Receiving a suggestion is not a completed DOM edit");
 h.runtime.update({...activity,phase:"applying"});h.frame();
 h.runtime.complete({...activity,ok:true});h.frame();
 assert.equal(h.results.filter(result=>result.ok).length,1);
 assert.equal(h.results.at(-1).requestId,1);
 h.runtime.complete({...activity,ok:true});
 assert.equal(h.results.filter(result=>result.ok).length,1,"A repeated acknowledgement must not report completion twice");
 h.runtime.dispose();
});

test("A superseded request or a different selected path cannot finish the active edit",()=>{
 const h=runtimeHarness();
 h.runtime.update({requestId:7,path:titlePath,phase:"thinking",label:"İlk başlık"});
 h.runtime.update({requestId:8,path:otherPath,phase:"thinking",label:"Yeni seçim"});
 h.runtime.update({requestId:8,path:otherPath,phase:"applying",label:"Yeni seçim"});
 h.runtime.complete({requestId:7,path:titlePath,ok:true});
 h.runtime.complete({requestId:8,path:titlePath,ok:true});
 assert.equal(h.results.filter(result=>result.ok).length,0);
 h.runtime.complete({requestId:8,path:otherPath,ok:true});
 assert.equal(h.results.filter(result=>result.ok).length,1);
 assert.equal(h.results.at(-1).requestId,8);
 h.runtime.dispose();
});

test("Invalidation cannot be undone by old queued activity messages",()=>{
 const h=runtimeHarness(),old={requestId:12,path:titlePath,label:"Eski seçim"};
 h.runtime.update({...old,phase:"thinking"});h.runtime.invalidate();
 for(const phase of ["thinking","applying"])h.runtime.update({...old,phase});
 h.runtime.complete({...old,ok:true});
 assert.equal(h.results.filter(result=>result.ok).length,0,"A cancelled selection must not restart at the same ticket");
 const next={requestId:13,path:otherPath,label:"Yeni seçim"};
 h.runtime.update({...next,phase:"thinking"});h.runtime.update({...next,phase:"applying"});h.runtime.complete({...next,ok:true});
 assert.equal(h.results.filter(result=>result.ok).length,1);
 h.runtime.dispose();
});

test("A removed or replaced DOM target cannot receive an applied result",()=>{
 for(const replace of [false,true]){
  const h=runtimeHarness(),activity={requestId:2,path:titlePath,label:"Başlık"};
  h.runtime.update({...activity,phase:"thinking"});h.runtime.update({...activity,phase:"applying"});
  assert.equal(h.runtime.canApply(activity),true);
  if(replace)h.targets.set(JSON.stringify(titlePath),h.other);else h.target.remove();
  assert.equal(h.runtime.canApply(activity),false,"The original target must be checked before applying any DOM edits");
  h.runtime.complete({...activity,ok:true});h.frame();
  assert.equal(h.results.filter(result=>result.ok).length,0,replace?"A replacement at the same selector is a different target":"The original target is disconnected");
  h.runtime.dispose();
 }
});

test("Provider failure and user labels are displayed as text and never report success",()=>{
 const h=runtimeHarness(),unsafe='<img src=x onerror="window.attack=1">';
 h.runtime.update({requestId:3,path:titlePath,phase:"thinking",label:unsafe});
 h.runtime.update({requestId:3,path:titlePath,phase:"error",label:unsafe});h.frame();
 assert.equal(h.results.filter(result=>result.ok).length,0);
 assert.equal(h.htmlWrites.some(value=>value.includes(unsafe)),false,"Labels must use textContent");
 assert.equal(h.created.some(element=>element.localName==="img"),false,"A label cannot create executable markup");
 h.runtime.dispose();
});

test("Disposal removes the preview-only cursor, pending work and observer subscriptions",()=>{
 const h=runtimeHarness();
 h.runtime.update({requestId:5,path:titlePath,phase:"thinking",label:"Başlık"});h.frame();
 h.runtime.dispose();h.runtime.dispose();
 assert.equal(h.host(),undefined);
 assert.equal(h.window.listenerCount(),0);
 assert.equal(h.document.listenerCount(),0);
 assert.equal(h.media.listenerCount(),0);
 assert.equal(h.frames.size,0);
 assert.equal(h.timers.size,0);
 assert.ok(h.observers.every(observer=>observer.disconnected));
 h.runtime.update({requestId:6,path:titlePath,phase:"thinking",label:"Kapalı sahne"});h.frame();
 assert.equal(h.host(),undefined,"An old scene may not recreate its cursor after unmount");
 assert.equal(h.results.filter(result=>result.ok).length,0);
});

test("The cursor follows its actual element on scroll and resize and hides when that element is outside the canvas",()=>{
 const h=runtimeHarness(),activity={requestId:4,path:titlePath,label:"Başlık"};
 h.runtime.update({...activity,phase:"thinking"});h.frame();
 const host=h.host(),left=Number.parseFloat(host.style.left),top=Number.parseFloat(host.style.top);
 assert.equal(host.hidden,false);
 assert.ok(left>=h.target.rect.left&&left<=h.target.rect.right,"Cursor starts at the selected element's horizontal edge");
 assert.ok(top>=h.target.rect.top&&top<=h.target.rect.bottom,"Cursor starts within the selected element's vertical bounds");
 h.move({top:60,bottom:108});
 assert.equal(Number.parseFloat(host.style.top),top-100,"Scrolling follows the DOM target rather than a remembered screen coordinate");
 h.resize(320,240);
 assert.ok(Number.parseFloat(host.style.left)>=0&&Number.parseFloat(host.style.left)<320,"The cursor remains inside a resized mobile canvas");
 h.move({top:-80,bottom:-32});
 assert.equal(host.hidden,true,"An offscreen target does not leave a floating misleading cursor");
 h.move({left:30,right:230,top:90,bottom:138});
 assert.equal(host.hidden,false,"Scrolling the same target back into view restores its cursor");
 h.target.rect={...h.target.rect,top:120,bottom:168};
 for(const observer of h.observers)observer.fire();h.frame();
 assert.ok(Number.parseFloat(host.style.top)>=120,"Layout mutations and target resizing also update the anchor");
 h.runtime.dispose();
});

test("Reduced-motion preferences update without removing activity status or changing its target",()=>{
 const h=runtimeHarness({reduced:true});
 h.runtime.update({requestId:6,path:titlePath,phase:"thinking",label:"Başlık hazırlanıyor"});h.frame();
 const host=h.host(),position=[host.style.left,host.style.top];
 assert.equal(host.getAttribute("data-reduced-motion"),"");
 assert.equal(host.hidden,false);
 h.reduce(false);assert.equal(host.getAttribute("data-reduced-motion"),null);
 h.reduce(true);assert.equal(host.getAttribute("data-reduced-motion"),"");
 assert.deepEqual([host.style.left,host.style.top],position);
 assert.equal(host.getAttribute("data-phase"),"thinking","Changing accessibility preferences must not complete or reset work");
 h.runtime.dispose();
});

test("A previous success timeout cannot hide a newer in-flight edit",()=>{
 const h=runtimeHarness(),first={requestId:20,path:titlePath,label:"Başlık"};
 h.runtime.update({...first,phase:"applying"});h.runtime.complete({...first,ok:true});
 h.runtime.update({requestId:21,path:otherPath,phase:"thinking",label:"Sonraki öğe"});
 h.advance(6000);
 assert.equal(h.host().hidden,false);
 assert.equal(h.host().getAttribute("data-phase"),"thinking");
 assert.equal(h.results.filter(result=>result.ok).length,1);
 h.runtime.dispose();
});

test("An unavailable element never creates a positioned success cursor",()=>{
 const h=runtimeHarness(),missing={requestId:30,path:[{tag:"section",id:"missing"}],label:"Silinmiş bölüm"};
 h.runtime.update({...missing,phase:"thinking"});h.runtime.update({...missing,phase:"applying"});
 h.runtime.complete({...missing,ok:true});h.frame();
 assert.equal(h.host().hidden,true);
 assert.equal(h.results.filter(result=>result.ok).length,0);
 h.runtime.dispose();
});

test("A style transition is acknowledged only after its computed values settle",()=>{
 for(const serialized of [false,true]){
  const h=runtimeHarness({serialized}),operation={requestId:35,path:titlePath,label:"Başlık"};
  let settled=false,probes=0;
  h.runtime.update({...operation,phase:"applying"});
  h.runtime.verify(operation,()=>{probes++;return settled;});
  assert.equal(probes,1,"The rendered values are checked immediately");
  assert.deepEqual(h.results,[],"An intermediate transition value is neither success nor terminal failure");
  h.advance(40);h.advance(40);
  assert.deepEqual(h.results,[]);
  assert.equal(h.host().getAttribute("data-phase"),"applying");
  settled=true;h.advance(40);
  assert.equal(h.results.length,1);
  assert.equal(h.results[0].ok,true);
  const completedProbes=probes;
  for(let step=0;step<30;step++)h.advance(40);
  assert.equal(probes,completedProbes,"A successful verification does not continue polling");
  assert.equal(h.results.length,1);
  h.runtime.dispose();
 }
});

test("Computed values that never settle end in a bounded verification failure",()=>{
 const h=runtimeHarness(),operation={requestId:36,path:titlePath,label:"Başlık"};
 let probes=0;
 h.runtime.update({...operation,phase:"applying"});
 h.runtime.verify(operation,()=>{probes++;return false;});
 for(let step=0;step<10;step++)h.advance(40);
 assert.deepEqual(h.results,[],"Brief transitions have time to settle before failure");
 for(let step=0;step<20&&h.results.length===0;step++)h.advance(40);
 assert.equal(h.results.length,1,"A stuck transition must not leave the edit applying forever");
 assert.equal(h.results[0].ok,false);
 assert.equal(h.host().getAttribute("data-phase"),"error");
 assert.ok(probes<=27,"Retries are bounded to approximately one second");
 const completedProbes=probes;h.advance(40);
 assert.equal(probes,completedProbes);
 h.runtime.dispose();
});

test("Invalidation, a newer request, an explicit error and disposal cancel pending verification probes",()=>{
 for(const cancel of ["invalidate","new-request","error","dispose"]){
  const h=runtimeHarness(),operation={requestId:37,path:titlePath,label:"Başlık"};
  let probes=0,settled=false;
  h.runtime.update({...operation,phase:"applying"});
  h.runtime.verify(operation,()=>{probes++;return settled;});h.advance(40);
  if(cancel==="new-request")h.runtime.update({requestId:38,path:otherPath,phase:"thinking"});
  else if(cancel==="error")h.runtime.update({...operation,phase:"error"});
  else h.runtime[cancel]();
  const cancelledProbes=probes;settled=true;
  for(let step=0;step<30;step++)h.advance(40);
  assert.equal(probes,cancelledProbes,cancel+" must cancel its verification timer");
  assert.deepEqual(h.results,[],cancel+" must not acknowledge stale work after cancellation");
  if(cancel==="new-request")assert.equal(h.host().getAttribute("data-phase"),"thinking");
  h.runtime.dispose();
 }
});

// Execute the production scene handlers, including its real postMessage source
// boundary. The fake API and clock let late answers arrive deterministically.
const source=fs.readFileSync(process.env.GITMAPP_AUDIT_SOURCE||new URL("../../index.html",import.meta.url),"utf8");
const sceneStart=source.indexOf("function DesignScene(");
function section(start,end,from=sceneStart){
 const a=source.indexOf(start,from),b=source.indexOf(end,a);
 assert.ok(a>=from&&b>a,"Actual production boundary must be present: "+start);
 return source.slice(a,b);
}
const cursorSource=section("  // A completion belongs to one request"," const changed=");
const fieldsSource=section(" const fieldRevision=useRef({});","\n function canLeave()");
const suggestSource=section(" async function suggest(chosen=skill,text=prompt,fromChat=false){"," // Only create trusted DOM nodes:");
const applySource=section("  function apply(){"," function finish()");
const receiveSource=section(" useEffect(()=>{\n   function receive(e){"," function nextRules()");
const unmountSource=section("  useEffect(()=>{\n    alive.current=true;"," useEffect(()=>{\n   function receive(e){");
const validSource=section("function validTarget(path){","const { Panel:ElementToolsPanel",0);

function sceneHarness({confirm=()=>true}={}){
 let delta={},feedback="",recipe=null,token="session-a",clock=0,serial=0,effectIndex=0;
 const requests=[],messages=[],posted=[],timers=new Map(),effects=[],writes=[],spent=[],authFailures=[];
 const window=events(),frameWindow={};
 const context={
  window,frame:{current:{contentWindow:frameWindow}},exportRequested:{current:false},
  elementIntent:{current:null},elementTools:{dismiss(){}},
  account:"account-a",TOK:{get:()=>token},skill:"",prompt:"",catalog:[],
  target:{label:"Original",tag:"h1",leaf:true,path:titlePath,original:"Original",current:{text:"Original",fontSize:28}},
  selecting:true,pending:false,id:JSON.stringify(titlePath),asking:false,request:{current:0},
  device:"auto",project:{html:"<h1>Original</h1>"},values:{text:"Original",fontSize:28},autoModel:false,
  useRef:current=>({current}),
  useEffect:(fn,deps)=>{
   const at=effectIndex++,previous=effects[at];
   if(previous&&deps&&previous.deps&&deps.length===previous.deps.length&&deps.every((value,index)=>Object.is(value,previous.deps[index])))return;
   previous?.cleanup?.();effects[at]={deps,cleanup:fn()};
  },
  setRecipe:value=>{writes.push("recipe");recipe=typeof value==="function"?value(recipe):value;},
  setAsking:value=>{writes.push("asking");context.asking=value;},
  setFeedback:value=>{writes.push("feedback");feedback=value;},
  setDelta:update=>{writes.push("delta");delta=typeof update==="function"?update(delta):update;context.pending=Object.keys(delta).length>0;},
  setSkill:value=>{context.skill=value;},setPrompt:value=>{context.prompt=value;},
  setTarget:value=>{context.target=value;context.id=JSON.stringify(value?.path);},setSections(){},
  confirm,downloadVectors(){throw Error("Unexpected export");},
  api:(method,url,body)=>new Promise((resolve,reject)=>requests.push({method,url,body:plain(body),resolve,reject})),
  aiBody:()=>({projectContext:{project:"Forma"}}),designTokens:()=>({}),
  spent:value=>spent.push(plain(value)),report:(role,content)=>messages.push({role,content}),failAuth:error=>authFailures.push(error.message),
  post:message=>posted.push(plain(message)),
  nextRules:()=>[{path:context.target.path,original:context.target.original,values:delta}],
  checkpoint(){},showRules:next=>{context.handlers.sendRules(next);context.setDelta({});},
  setTimeout:(fn,delay=0)=>{const id=++serial;timers.set(id,{fn,at:clock+delay});return id;},clearTimeout:id=>timers.delete(id),
 };
 vm.createContext(context);
 vm.runInContext(validSource+cursorSource+fieldsSource+suggestSource+applySource+unmountSource+receiveSource+
  ";globalThis.handlers={setField,setFields,suggest,apply,sendRules,cursorResult,clearCursor,currentCursor,beginCursor,queueCursor,cursor,identity,alive};",context);
 const handlers=context.handlers;
 const rerender=()=>{effectIndex=0;vm.runInContext("{const sessionToken=TOK.get();identity.current={account,token:sessionToken};"+unmountSource+receiveSource+"}",context);};
 const emit=(data,source=frameWindow)=>window.dispatch("message",{data,source});
 const result=(extra={},sender=frameWindow)=>emit({gm:"design-activity-result",requestId:context.request.current,path:context.target.path,ok:true,...extra},sender);
 return {context,requests,messages,posted,timers,writes,spent,authFailures,window,frameWindow,...handlers,
  state:()=>plain({delta,feedback,recipe,asking:context.asking}),
  emit,result,
  flushRules(){handlers.sendRules([{path:context.target.path,original:context.target.original,values:delta}]);return posted.at(-1);},
  advance(ms){clock+=ms;for(const [id,timer]of [...timers])if(timer.at<=clock){timers.delete(id);timer.fn();}},
  token(value){token=value;rerender();},
  account(value){context.account=value;rerender();},
  unmount(){for(const effect of effects.splice(0))effect.cleanup?.();},
 };
}

test("A real suggestion stays in progress until the frame confirms the matching DOM edit",async()=>{
 const h=sceneHarness(),pending=h.suggest("","Make this title clearer",true);
 assert.equal(h.requests[0].url,"/api/ai/design");
 assert.equal(h.posted.at(-1).phase,"thinking");
 h.requests[0].resolve({values:{text:"Clear title",fontSize:32},recipe:"Clearer heading"});await pending;
 assert.equal(h.state().asking,true);
 assert.equal(h.posted.at(-1).phase,"applying");
 assert.deepEqual(h.messages,[],"An API response must not claim the canvas is updated");
 const operation=h.flushRules().activity;
 assert.deepEqual(operation.values,{text:"Clear title",fontSize:32});
 assert.deepEqual(operation.path,titlePath);
 h.result();
 assert.equal(h.state().asking,false);
 assert.match(h.messages.at(-1).content,/taslakta güncellendi/);
 assert.equal(h.state().recipe.applied,false,"Canvas confirmation must not claim the draft was saved");
 assert.equal(h.timers.size,0);
 h.flushRules();assert.equal(h.posted.at(-1).activity,undefined,"An operation is attached to one render only");
 h.result();assert.equal(h.messages.length,1,"Duplicate frame results do not duplicate chat confirmation");
 h.unmount();
});

test("A wrong frame, ticket or selected path cannot acknowledge a scene change",async()=>{
 const h=sceneHarness(),pending=h.suggest("","Change the title",true);
 h.requests[0].resolve({values:{text:"New title"}});await pending;h.flushRules();
 h.result({},{});
 h.result({requestId:h.context.request.current-1});
 h.result({path:otherPath});
 assert.deepEqual(h.messages,[]);
 assert.equal(h.state().asking,true);
 h.result();assert.equal(h.state().asking,false);assert.equal(h.messages.length,1);
 h.unmount();
});

test("A recipe becomes applied only after manual application receives a successful canvas acknowledgement",async()=>{
 for(const ok of [false,true]){
  const h=sceneHarness(),pending=h.suggest("","Change the title",true);
  h.requests[0].resolve({values:{text:"Suggested title"},recipe:"Clear title recipe"});await pending;h.flushRules();h.result();
  assert.equal(h.state().recipe.applied,false,"Previewing a suggestion does not commit its recipe");
  h.apply();
  assert.equal(h.state().asking,true);
  assert.equal(h.state().recipe.applied,false,"Starting manual application still needs canvas confirmation");
  h.result({ok});
  assert.equal(h.state().recipe.applied,ok,"A failed canvas application must not enable saving an applied recipe");
  h.unmount();
 }
});

test("Missing or failed DOM acknowledgement reports failure without losing the user's draft",async()=>{
 for(const timeout of [false,true]){
  const h=sceneHarness(),pending=h.suggest("","Change the title",true);
  h.requests[0].resolve({values:{text:"Waiting title"}});await pending;h.flushRules();
  if(timeout)h.advance(3100);else h.result({ok:false});
  assert.equal(h.state().asking,false);
  assert.equal(h.state().delta.text,"Waiting title");
  assert.match(h.messages.at(-1).content,/doğrulama|doğrulanamadı/);
  assert.equal(h.messages.some(message=>/taslakta güncellendi/.test(message.content)),false);
  h.result();assert.equal(h.messages.length,1,"A late success after failure must not undo the reported result");
  h.unmount();
 }
});

test("Changing the selection through the real frame receiver cancels the old request",async()=>{
 const h=sceneHarness(),pending=h.suggest("","Change the title",true);
 const next={gm:"design-pick",path:otherPath,tag:"p",label:"Paragraph",original:"Paragraph",leaf:true,current:{text:"Paragraph",fontSize:16}};
 h.emit(next);
 h.requests[0].resolve({values:{text:"Old title response",fontSize:40}});await pending;
 assert.deepEqual(h.context.target.path,otherPath);
 assert.deepEqual(h.state().delta,{});
 assert.deepEqual(h.messages,[]);
 assert.equal(h.state().asking,false);
 assert.equal(h.spent.length,0,"A stale request cannot update the new context's usage state");
 assert.equal(h.posted.at(-1).phase,"idle");
 h.unmount();
});

// Link the production iframe pick/message handlers to the production scene receiver.
// The scene owns confirmation; the iframe's temporary outline is not an accepted selection.
function selectionBridge(scene,frame){
 const runtimeStart=source.indexOf("function designRuntime(");
 const describeSource=section(" function describe(el){"," function tryOption(option){",runtimeStart);
 const pickSource=section(" function pick(el) {",' window.addEventListener("click",',runtimeStart);
 const messageSource=section("   if(e.source!==parent || !e.data) return;","\n });",runtimeStart);
 const picks=[],rendered=[];
 const parent={postMessage:message=>picks.push(plain(message))};
 const document=Object.assign(Object.create(frame.document),{querySelector:path=>frame.targets.get(path)||null});
 const context={activity:frame.runtime,active:frame.target,selecting:true,document,parent,
  HTMLElement:frame.window.HTMLElement,original:new Map(),rules:[],
  selector:path=>JSON.stringify(path),nodePath:el=>el===frame.target?titlePath:otherPath,
  labelNode:()=>null,vectors:()=>({}),
  getComputedStyle:()=>({color:"rgb(0, 0, 0)",backgroundColor:"rgb(255, 255, 255)",backgroundImage:"none",
    paddingTop:"0px",borderTopLeftRadius:"0px",fontSize:"28px",display:"block",getPropertyValue:()=>""}),
  render:()=>rendered.push(plain(context.rules)),applied:()=>true,
 };
 vm.createContext(context);vm.runInContext(describeSource+pickSource+"globalThis.pick=pick;globalThis.receive=e=>{"+messageSource+"};",context);
 let postedAt=0,resultAt=0;
 return {picks,rendered,context,
  pick:element=>context.pick(element),
  deliverPick:()=>scene.emit(picks.shift()),
  flush(){
   while(postedAt<scene.posted.length)context.receive({source:parent,data:scene.posted[postedAt++]});
   while(resultAt<frame.results.length)scene.emit({gm:"design-activity-result",...frame.results[resultAt++]});
  },
 };
}

for(const accept of [false,true])test(`A ${accept?"confirmed":"cancelled"} discard decision ${accept?"invalidates":"preserves"} the real pending cursor request`,async()=>{
 let confirmations=0;
 const scene=sceneHarness({confirm:()=>{confirmations++;return accept;}}),frame=runtimeHarness();
 const bridge=selectionBridge(scene,frame),pending=scene.suggest("","Change the original title",true);
 bridge.flush();
 scene.setField("padding",12);
 assert.equal(scene.state().asking,true);
 assert.equal(frame.host().getAttribute("data-phase"),"thinking");
 const ticket=scene.context.request.current;

 bridge.pick(frame.other);
 assert.equal(frame.host().getAttribute("data-phase"),"thinking","The provisional iframe outline must not cancel before the parent decides");
 bridge.deliverPick();bridge.flush();
 assert.equal(confirmations,1,"Pending manual edits require the actual discard decision");
 if(accept){
  assert.deepEqual(scene.context.target.path,otherPath);
  assert.ok(scene.context.request.current>ticket);
  assert.equal(frame.host().getAttribute("data-phase"),null,"Accepting selection change still invalidates the old frame operation");
 }else{
  assert.deepEqual(scene.context.target.path,titlePath);
  assert.equal(scene.context.request.current,ticket);
  assert.equal(bridge.context.active,frame.target,"Cancel restores the original highlighted element");
  assert.equal(scene.state().delta.padding,12,"Cancel preserves manual edits");
  assert.equal(frame.host().getAttribute("data-phase"),"thinking");
 }

 scene.requests[0].resolve({values:{text:"Original request completed",fontSize:32}});await pending;
 bridge.flush();
 if(accept){
  assert.deepEqual(scene.state().delta,{});
  assert.deepEqual(bridge.rendered,[]);
  assert.deepEqual(scene.messages,[],"The discarded response cannot report completion for the new selection");
  assert.deepEqual(frame.results,[]);
 }else{
  assert.equal(scene.state().asking,true,"A preserved response still waits for real canvas acknowledgement");
  scene.flushRules();bridge.flush();
  assert.equal(frame.results.at(-1).ok,true);
  assert.equal(frame.results.at(-1).requestId,ticket);
  assert.equal(frame.host().getAttribute("data-phase"),"applied");
  assert.deepEqual(bridge.rendered.at(-1)[0].values,{padding:12,text:"Original request completed",fontSize:32});
  assert.equal(scene.state().asking,false);
  assert.equal(scene.timers.size,0,"Successful continuation removes the acknowledgement timeout");
  scene.advance(3100);
  assert.equal(scene.messages.length,1);
  assert.match(scene.messages[0].content,/taslakta güncellendi/);
 }
 scene.unmount();frame.runtime.dispose();
});

test("A changed account or sign-in token discards an earlier provider response",async()=>{
 for(const change of [h=>h.account("account-b"),h=>h.token("session-b")]){
  const h=sceneHarness(),pending=h.suggest("","Change the title",true);
  change(h);
  h.requests[0].resolve({values:{text:"Other account's result"},recipe:"Old session recipe"});await pending;
  assert.deepEqual(h.state().delta,{});
  assert.equal(h.state().recipe,null);
  assert.deepEqual(h.messages,[]);
  assert.equal(h.spent.length,0);
  assert.equal(h.posted.at(-1).phase,"idle");
  h.unmount();
 }
});

test("A stale failure cannot sign out or notify the current account",async()=>{
 const h=sceneHarness(),pending=h.suggest("","Change the title",true);
 h.token("session-b");h.requests[0].reject(new Error("Expired earlier session"));await pending;
 assert.deepEqual(h.authFailures,[]);
 assert.deepEqual(h.messages,[]);
 assert.equal(h.state().feedback,"");
 assert.equal(h.cursor.current,null,"A discarded provider failure must not leave a perpetual thinking cursor");
 assert.equal(h.state().asking,false);
 h.unmount();
});

test("Changing sessions while the canvas acknowledgement is pending releases the busy scene",async()=>{
 for(const change of [h=>h.account("account-b"),h=>h.token("session-b")]){
  const h=sceneHarness(),pending=h.suggest("","Change the title",true);
  h.requests[0].resolve({values:{text:"Queued old-session title"}});await pending;h.flushRules();
  assert.equal(h.state().asking,true);
  change(h);
  assert.equal(h.cursor.current,null,"The session effect cancels activity as soon as the account or token changes");
  h.result();h.advance(3100);
  assert.equal(h.state().asking,false,"A stale acknowledgement cannot leave the new session permanently busy");
  assert.equal(h.cursor.current,null);
  assert.equal(h.timers.size,0);
  assert.deepEqual(h.messages,[]);
  h.unmount();
 }
});

test("Leaving a scene detaches its message receiver and discards both late replies and timers",async()=>{
 const h=sceneHarness(),pending=h.suggest("","Change the title",true);
 h.unmount();
 const writes=h.writes.length,posts=h.posted.length;
 h.requests[0].resolve({values:{text:"Closed scene result"}});await pending;
 h.result();h.advance(5000);
 assert.equal(h.window.listenerCount(),0);
 assert.equal(h.timers.size,0);
 assert.equal(h.writes.length,writes,"An unmounted scene must not receive late React state updates");
 assert.equal(h.posted.length,posts,"An old scene must not post activity into a later frame");
 assert.deepEqual(h.messages,[]);
});

test("Leaving after application was queued cancels its pending acknowledgement timeout",async()=>{
 const h=sceneHarness(),pending=h.suggest("","Change the title",true);
 h.requests[0].resolve({values:{text:"Queued title"}});await pending;h.flushRules();
 assert.equal(h.timers.size,1);
 h.unmount();const writes=h.writes.length;
 assert.equal(h.timers.size,0);
 h.result();h.advance(5000);
 assert.equal(h.writes.length,writes);
 assert.deepEqual(h.messages,[]);
});

test("The saved design excludes the preview cursor factory while editing includes its self-contained runtime",()=>{
 const code=section("function designDocument(base,rules,editing=false) {","const designFields=",0);
 const api=require("../../catalog/design-activity.js");
 const context={window:{GM_DESIGN_ACTIVITY:api},document:{documentElement:{}},getComputedStyle:()=>({getPropertyValue:key=>({"--acc":"#ffaa00","--card":"#202020","--txt":"#f1f1f1"}[key]||"")}),
  designRuntime:function designRuntime(){},elementPath:function elementPath(){},sceneVectors:function sceneVectors(){}};
 vm.createContext(context);
 vm.runInContext(fs.readFileSync(new URL("../../spectrum/element-tools.js",import.meta.url),"utf8"), context);
 vm.runInContext(code+"globalThis.render=designDocument",context);
 const base="<!DOCTYPE html><html><head></head><body><h1>Title</h1></body></html>",rules=[{path:titlePath,values:{text:"Changed"},original:"Title"}];
 assert.equal(context.render(base,[],false),base);
 const saved=context.render(base,rules,false),preview=context.render(base,rules,true);
 assert.ok(saved.includes("Changed"),"The actual user change remains in the exported rules");
 assert.equal(saved.includes("function createRuntime("),false);
 assert.equal(saved.includes("data-gms-activity"),false);
 assert.ok(preview.includes("function createRuntime("));
 assert.ok(preview.includes("data-gms-activity"));
 assert.ok(preview.includes('"accent":"#ffaa00"'),"Preview styling uses the app's resolved theme tokens");
});

test("The real frame rule handler rejects a replacement target before changing rules or rendering",()=>{
 const h=runtimeHarness(),operation={requestId:50,path:titlePath,values:{fontSize:42},label:"Başlık"};
 const branch=section('    if(e.data.gm==="design-rules"){',"\n });",source.indexOf("function designRuntime("));
 const originalRules=[{path:otherPath,values:{padding:8}}],nextRules=[{path:titlePath,values:operation.values}];
 let renders=0,settled=false;
 const context={activity:h.runtime,rules:originalRules,render:()=>renders++,applied:()=>settled};
 vm.createContext(context);vm.runInContext("globalThis.receive=e=>{"+branch+"};",context);
 h.runtime.update({...operation,phase:"applying"});
 h.targets.set(JSON.stringify(titlePath),h.other);
 context.receive({data:{gm:"design-rules",rules:nextRules,activity:operation}});
 assert.equal(renders,0,"A replacement node must never receive the earlier selection's edits");
 assert.equal(context.rules,originalRules,"Rejected rules cannot be retained for a later render");
 assert.equal(h.results.at(-1).ok,false);
 const retry={...operation,requestId:51};
 h.runtime.update({...retry,phase:"applying"});
 context.receive({data:{gm:"design-rules",rules:nextRules,activity:retry}});
 assert.equal(renders,1,"A new selection of the replacement can explicitly accept a new edit");
 assert.equal(context.rules,nextRules);
 assert.equal(h.results.length,1,"The accepted edit waits for the real handler's computed-style verification");
 settled=true;h.advance(40);
 assert.equal(h.results.at(-1).ok,true);
 h.runtime.dispose();
});
