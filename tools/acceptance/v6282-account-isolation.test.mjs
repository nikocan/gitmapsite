// Execute production handlers with delayed responses; no accounts, network or browser.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source=fs.readFileSync(new URL("../../index.html",import.meta.url),"utf8");
function section(start,end){
  const a=source.indexOf(start),b=source.indexOf(end,a);
  assert.ok(a>=0&&b>a,"Production handler boundaries must exist: "+start);
  return source.slice(a,b);
}
const plain=value=>JSON.parse(JSON.stringify(value));
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no});return {promise,resolve,reject}};
const turn=()=>new Promise(resolve=>setImmediate(resolve));

function chatHarness(){
  let token="session-a";
  const calls=[],timers=new Map(),cleanups=[],listeners=new Map();let timerId=0;
  const context=vm.createContext({
    API:"https://api.example.test",Date,auth:{user:{id:"account-a"}},scope:"account-a:app:one",busy:false,
    st:{msgs:[{role:"user",content:"Account A draft"}]},chatSlim:plain,
    TOK:{get:()=>token},useRef:initial=>({current:initial}),
    useEffect:run=>{const cleanup=run();if(cleanup)cleanups.push(cleanup);},
    setTimeout:run=>{const id=++timerId;timers.set(id,run);return id;},clearTimeout:id=>timers.delete(id),
    addEventListener:(name,run)=>listeners.set(name,run),removeEventListener:name=>listeners.delete(name),
    api:async(method,path,body)=>{calls.push({method,path,body:plain(body),token});},
    fetch:async(url,request)=>{calls.push({url,...request,body:JSON.parse(request.body)});}
  });
  vm.runInContext(section(" const chatPushT=useRef(0),chatPend=useRef(null);"," const resolve=h=>")+
    "\nthis.flush=chatFlush;this.pending=chatPend;",context);
  return {calls,timers,cleanups,context,setToken:value=>{token=value;}};
}

for(const keep of [false,true]){
  test(`Queued chat ${keep?"page-close":"normal"} writes never use a replacement account's session`,()=>{
    const h=chatHarness();assert.equal(h.context.pending.current.token,"session-a");
    h.setToken("session-b");h.context.flush(keep);
    assert.equal(h.calls.length,0,"The old draft must not reach the new account");
    assert.equal(h.context.pending.current,null);assert.equal(h.timers.size,0);
    assert.equal(h.context.st.msgs[0].content,"Account A draft","Local content is preserved");
  });
  test(`Queued chat ${keep?"page-close":"normal"} writes still save once in the original session`,()=>{
    const h=chatHarness();h.context.flush(keep);h.context.flush(keep);
    assert.equal(h.calls.length,1);assert.equal(h.calls[0].body.key,"account-a:app:one");
    assert.equal(h.calls[0].body.msgs[0].content,"Account A draft");
    if(keep){assert.equal(h.calls[0].headers.Authorization,"Bearer session-a");assert.equal(h.calls[0].keepalive,true);}
    else assert.equal(h.calls[0].token,"session-a");
  });
}

test("Logout cleanup drops only the obsolete cloud write and leaves the saved conversation intact",()=>{
  const h=chatHarness();h.setToken("");for(const cleanup of h.cleanups)cleanup();
  assert.equal(h.calls.length,0);assert.equal(h.timers.size,0);
  assert.equal(h.context.st.msgs.length,1);
});

function appsHarness(){
  let token="session-a",snapshot={account:null,token:"",items:[]},cleanup,effectDeps;
  const calls=[];
  const setState=value=>{snapshot=typeof value==="function"?value(snapshot):value;};
  const context=vm.createContext({
    apiOn:true,auth:{phase:"ready",entry:0,user:{id:"account-a"}},sessAcct:"account-a",view:"uygulamalarim",ns:null,addPage:null,
    TOK:{get:()=>token,set:value=>{token=value;}},useState:()=>[snapshot,setState],setMyApps:setState,
    generation:{current:0},workspaceForgetTab(){},
    setEntry:update=>{context.auth.entry=update(context.auth.entry);},
    setUser:user=>{context.auth.user=user;context.sessAcct=user?.id||"guest";},setPhase:phase=>{context.auth.phase=phase;},
    useEffect:(run,deps)=>{if(!effectDeps||deps.some((value,index)=>!Object.is(value,effectDeps[index]))){cleanup?.();effectDeps=[...deps];cleanup=run();}},
    api:()=>{const request=deferred();calls.push(request);return request.promise;}
  });
  const stateCode=section("const [myAppsState,setMyApps]=","const [pubApp,setPubApp]");
  vm.runInContext("this.read=()=>{"+stateCode+"return myApps;};this.load=()=>{"+
    section(" // Keep projects scoped to the verified account, including before effect cleanup runs."," const adminPage=")+"};",context);
  const login=section("  login:(t,u)=>","  logout:").trim().slice("login:".length).replace(/,$/,"");
  vm.runInContext("this.login="+login+";",context);
  const run=()=>context.load();
  const account=(id,session,phase="ready")=>{token=session;context.sessAcct=id||"guest";context.auth={...context.auth,phase,user:id?{id}:null};};
  return {calls,run,account,read:()=>plain(context.read()),setToken:value=>{token=value;},
    navigate:view=>{context.view=view;run();},login:session=>context.login(session,context.auth.user),dispose:()=>cleanup?.()};
}

test("Project lists disappear on account change before effects, and a late old result cannot replace the new list",async()=>{
  const h=appsHarness();h.run();h.calls[0].resolve({apps:[{id:"a-one"}]});await turn();
  assert.deepEqual(h.read(),[{id:"a-one"}]);
  h.navigate("studio");const old=h.calls[1];
  h.account("account-b","session-b");assert.deepEqual(h.read(),[],"No frame displays the previous account's projects");
  h.run();h.calls[2].resolve({apps:[{id:"b-one"}]});await turn();old.resolve({apps:[{id:"a-late"}]});await turn();
  assert.deepEqual(h.read(),[{id:"b-one"}]);h.dispose();
});

test("A project response is ignored when its token changes before account/effect cleanup",async()=>{
  const h=appsHarness();h.run();h.setToken("session-b");h.calls[0].resolve({apps:[{id:"a-late"}]});await turn();
  assert.deepEqual(h.read(),[]);h.dispose();
});

test("Project refresh keeps the current account's list, but stops reads while identity is being checked",async()=>{
  const h=appsHarness();h.run();h.calls[0].resolve({apps:[{id:"a-one"}]});await turn();
  h.navigate("studio");assert.deepEqual(h.read(),[{id:"a-one"}],"Ordinary navigation does not blank a current list");
  h.account("account-a","session-a","checking");assert.deepEqual(h.read(),[]);h.run();
  assert.equal(h.calls.length,2,"An unverified session cannot fetch account projects");
  h.calls[1].resolve({apps:[{id:"a-late"}]});await turn();
  h.account(null,"");h.run();assert.deepEqual(h.read(),[]);h.dispose();
});

test("Logging into the same account with a renewed session reloads projects without navigation",async()=>{
  const h=appsHarness();h.run();h.calls[0].resolve({apps:[{id:"a-before-renewal"}]});await turn();
  assert.deepEqual(h.read(),[{id:"a-before-renewal"}]);
  h.login("session-a-renewed");assert.deepEqual(h.read(),[],"The old token's snapshot stays hidden");h.run();
  assert.equal(h.calls.length,2,"The real auth.login entry change must reload the same account on the same page");
  h.calls[1].resolve({apps:[{id:"a-after-renewal"}]});await turn();
  assert.deepEqual(h.read(),[{id:"a-after-renewal"}]);h.run();
  assert.equal(h.calls.length,2,"Rendering the accepted list does not create a request loop");h.dispose();
});

function apiHarness(){
  let token="session-a";const requests=[],events=[];
  const context=vm.createContext({
    API:"https://api.example.test",TOK:{get:()=>token},
    fetch:(_url,options)=>{const request=deferred();requests.push({...request,options});return request.promise;},
    CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}},dispatchEvent:event=>events.push(event)
  });
  vm.runInContext(section("async function api(method,path,body,signal){","// ---------- v5.11")+"\nthis.call=api;",context);
  return {context,requests,events,setToken:value=>{token=value;},reply:(index,data)=>requests[index].resolve({ok:true,json:async()=>data})};
}

test("A delayed API credit response cannot update a replacement account's balance",async()=>{
  const h=apiHarness(),request=h.context.call("POST","/api/ai/example",{});
  h.setToken("session-b");h.reply(0,{credits:17,spent:3});
  assert.deepEqual(plain(await request),{credits:17,spent:3},"Callers retain their response for their own lifecycle checks");
  assert.equal(h.events.length,0);
});

test("Current API credit responses still publish once, while admin balance reads remain excluded",async()=>{
  const h=apiHarness(),request=h.context.call("GET","/api/me/usage");h.reply(0,{credits:42});await request;
  assert.equal(h.events.length,1);assert.equal(h.events[0].type,"gm:credits");assert.equal(h.events[0].detail.credits,42);
  const admin=h.context.call("GET","/api/admin/credits");h.reply(1,{credits:999});await admin;
  assert.equal(h.events.length,1);
});

function mediaHarness(onAdd){
  let alive=true,closed=0;const requests=[],errors=[],busy=[];
  const result={url:"https://media.example.test/finished.png",kind:"image",from:"Higgsfield"};
  const context=vm.createContext({
    result,lock:{current:false},valid:()=>alive,setBusy:value=>busy.push(value),setErr:value=>errors.push(value),
    api:()=>{const request=deferred();requests.push(request);return request.promise;},
    onAdd,close:()=>closed++,window:{open(){}},toast(){}
  });
  vm.runInContext(section(" async function addToStage(){"," const seg=(items,val,set)=>")+"\nthis.add=addToStage;",context);
  return {context,requests,errors,busy,closed:()=>closed,unmount:()=>{alive=false;},result};
}

test("A rejected media addition keeps the result open and a successful retry closes it",async()=>{
  let accepted=false;const h=mediaHarness(()=>accepted),adding=h.context.add();
  h.requests[0].resolve({data:"data:image/png;base64,AA=="});await adding;
  assert.equal(h.closed(),0);assert.match(h.errors.at(-1),/Sonucun burada korunuyor/);
  assert.equal(h.context.result,h.result);assert.equal(h.context.lock.current,false);
  accepted=true;const retry=h.context.add();h.requests[1].resolve({data:"data:image/png;base64,AA=="});await retry;
  assert.equal(h.closed(),1);
});

test("Media addition awaits the host's Promise and prevents a second import while saving",async()=>{
  const saved=deferred(),h=mediaHarness(()=>saved.promise),adding=h.context.add();
  h.requests[0].resolve({data:"data:image/png;base64,AA=="});await turn();await h.context.add();
  assert.equal(h.requests.length,1);assert.equal(h.closed(),0);assert.equal(h.context.lock.current,true);
  saved.resolve(true);await adding;assert.equal(h.closed(),1);
});

test("Media addition failures and a missing destination keep the generated result available",async()=>{
  for(const onAdd of [()=>Promise.reject(new Error("Proje kayıt sınırı doldu")),undefined]){
    const h=mediaHarness(onAdd),adding=h.context.add();h.requests[0].resolve({data:"data:image/png;base64,AA=="});await adding;
    assert.equal(h.closed(),0);assert.ok(h.errors.length);assert.equal(h.context.result,h.result);
  }
});

test("An old media save cannot close or report an error into a new account after its host finishes",async()=>{
  const saved=deferred(),h=mediaHarness(()=>saved.promise),adding=h.context.add();
  h.requests[0].resolve({data:"data:image/png;base64,AA=="});await turn();h.unmount();saved.resolve(false);await adding;
  assert.equal(h.closed(),0);assert.equal(h.errors.length,0);
});

test("Successful media hosts that return no value retain their existing completion behavior",async()=>{
  const h=mediaHarness(()=>{}),adding=h.context.add();h.requests[0].resolve({data:"data:image/png;base64,AA=="});await adding;
  assert.equal(h.closed(),1);
});

test("Studio propagates a failed media save and opens the workshop only after storage accepts it",()=>{
  const marker="onAdd=${m=>{if(!saveWorkspaceImage(m))",a=source.indexOf(marker),b=source.indexOf("}}/>",a);
  assert.ok(a>=0&&b>a);const handler=source.slice(a+"onAdd=${".length,b+1);
  let accepted=false;const opened=[],notices=[];
  const context=vm.createContext({saveWorkspaceImage:()=>accepted,openImageWorkspace:value=>opened.push(value),toast:value=>notices.push(value)});
  vm.runInContext("this.add="+handler+";",context);
  const media={url:"data:image/png;base64,AA=="};assert.equal(context.add(media),false);assert.equal(opened.length,0);assert.equal(notices.length,0);
  accepted=true;assert.equal(context.add(media),true);assert.equal(opened.length,1);assert.equal(notices.length,1);
});
