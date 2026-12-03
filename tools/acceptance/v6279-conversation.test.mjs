// Actual Studio routing: questions stay in the thread and plans never generate before approval.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source=fs.readFileSync(new URL("../../index.html",import.meta.url),"utf8");
function section(start,end){const a=source.indexOf(start),b=source.indexOf(end,a);assert.ok(a>=0&&b>a,start);return source.slice(a,b)}
const intent=source.match(/^const ACK_W=.*$/m)[0]+"\n"+section("const GO_W=","function chatReply(");
const gen=section("async function gen(text)"," genRef.current=gen;");
function harness({html="",mode="hizli",picked=null,pending=false}={}){
 const calls=[],st={html,title:"Test projesi",msgs:pending?[{log:{pending:true,job:"same-job"}}]:[]};
 const context={String,Set,Date,Math,st,stRef:{current:st},picked,mode,ensureModel:()=>true,
  prefs:{kind:"app",mode,autoMode:false,autoModel:false,provider:"gitmapp"},prefsRef:{current:{kind:"app"}},
  detachRef:{current:false},renderEpoch:1,epoch:{current:1},designOpen:false,editing:false,busy:false,todo:null,plan:null,input:"",atts:[],
  GMD:{buzz(){}},ONB:{mark(){}},TASTE:{note(){}},ghFind:()=>null,ghWantsTakeover:()=>false,
  lastAsk:()=>"",API_ON:true,escOk:{current:true},setEsc(){},setInput:value=>calls.push(["input",value]),track(){},
  takeImages:()=>({}),askStudio:async(...args)=>calls.push(["ask",...args]),requestPlan:async(...args)=>calls.push(["plan",...args]),
  build:async(...args)=>calls.push(["build",...args]),agent:async(...args)=>calls.push(["agent",...args]),
  setPicked(){},setVeMode(){},toast:message=>calls.push(["toast",message]),curModel:"test-model",
 };
 vm.createContext(context);vm.runInContext(intent+"\n"+gen,context);
 return {context,calls,st,run:text=>context.gen(text),intent:(text,ctx)=>context.promptIntent(text,ctx)};
}

test("Turkish questions do not match action verb prefixes, including long questions",async()=>{
 for(const text of ["Yapay zekâ nedir?","Ne yapabilirsin?","Bu yazı neden görünmüyor?","Bana neler yapabileceğini anlat","Bu kodu nasıl yazabilirim?","Bu işlemin nasıl çalıştığını anlatır mısın?", "Bu yazı neden görünmüyor? "+"Uygulamanın ayrıntılarını merak ediyorum. ".repeat(18)]){
  const h=harness({html:"<html>working</html>"});assert.equal(h.intent(text,{}).k,"ask",text);
  await h.run(text);assert.equal(h.calls.filter(x=>x[0]==="ask").length,1,text);
  assert.equal(h.calls.filter(x=>x[0]==="build").length,0,text);
  assert.equal(h.st.html,"<html>working</html>");
 }
});

test("Explicit and polite action requests still generate; mixed questions keep the requested change",async()=>{
 for(const text of ["Bir stok uygulaması yap","Bir stok uygulaması yapabilir misin?","Bir menü ekler misin?","Bu alanı değiştirir misin?","Başlığı düzelt, neden bozulduğunu da açıkla"]){
  const h=harness();await h.run(text);assert.equal(h.calls.filter(x=>x[0]==="build").length,1,text);
  assert.equal(h.calls.filter(x=>x[0]==="ask").length,0,text);
 }
});

test("Existing-project planning matches its intent label and never calls generation",async()=>{
 const prompt="Bu proje için sıradaki adımların planını çıkar: eksikleri, iyileştirmeleri ve öncelik sırasını yaz.";
 for(const picked of [null,{sel:"h1",tag:"h1",html:"<h1>Başlık</h1>"}]){
  const h=harness({html:"<html>working</html>",mode:"planli",picked});
  assert.equal(h.intent(prompt,{html:true,mode:"planli",picked:!!picked}).k,"plan");
  await h.run(prompt);assert.equal(h.calls.filter(x=>x[0]==="plan").length,1);
  assert.equal(h.calls.filter(x=>x[0]==="build").length,0);assert.equal(h.st.html,"<html>working</html>");
 }
});

test("An element selection does not turn a question into an edit",async()=>{
 const h=harness({html:"<html>working</html>",picked:{sel:"h1",tag:"h1",html:"<h1>Başlık</h1>"}});
 await h.run("Bu yazı neden görünmüyor?");assert.equal(h.calls.filter(x=>x[0]==="ask").length,1);
 assert.equal(h.calls.filter(x=>x[0]==="build").length,0);
});

test("A disconnected job blocks duplicate generation while preserving the typed request",async()=>{
 const h=harness({pending:true});await h.run("Bir stok uygulaması yap");
 assert.equal(h.calls.length,1);assert.equal(h.calls[0][0],"toast");assert.match(h.calls[0][1],/İşi kontrol et/);
});

test("The real plan request includes current HTML/history, stores approval state and leaves HTML intact",async()=>{
 const requests=[],plans=[],st={html:"<html><body>Working app</body></html>",msgs:[]};
 const c={st,api:async(method,path,body)=>{requests.push({method,path,body});return {plan:"1. Eksikleri incele\n2. Tasarımı iyileştir"}},
  aiBody:()=>({provider:"gitmapp",model:"chosen"}),stripInternal:x=>x,recentAsks:()=>["Mevcut başlangıç"],
  effRef:{current:"theme"},prefsRef:{current:{kind:"app"}},sector:"test",designPayload:()=>({name:"Test"}),
  splitStudioPlan:text=>text.split("\n"),studioPlanText:items=>items.join("\n"),savePlan:plan=>plans.push(plan),
  runActivity:async(_kind,_text,execute,done)=>done(await execute(new AbortController().signal)),AbortController};
 vm.createContext(c);vm.runInContext(section("function requestPlan("," // Ekli görselleri gönderilecek"),c);
 await c.requestPlan("Eksikleri planla",{});
 assert.equal(requests.length,1);assert.equal(requests[0].path,"/api/ai/plan");
 assert.equal(requests[0].body.html,st.html);assert.equal(requests[0].body.history[0],"Mevcut başlangıç");
 assert.equal(plans[0].prompt,"Eksikleri planla");assert.match(plans[0].text,/Eksikleri incele/);
 assert.equal(st.html,"<html><body>Working app</body></html>");
});

test("In-thread questions use the selected model and read-only conversation contract",async()=>{
 const requests=[],activities=[],st={html:"existing",title:"My project",msgs:[{role:"user",content:"Önceki soru"},{role:"assistant",content:"Başarısız",err:true}]};
 const c={st,picked:null,aiBody:()=>({provider:"anthropic",model:"chosen",projectContext:{name:"My project"}}),outlineOf:x=>x,stripInternal:x=>x,
  apiStream:async(path,body)=>{requests.push({path,body});return {reply:"Yanıt"}},
  runActivity:async(kind,text,execute,done)=>{activities.push({kind,text});return done(await execute())}};
 vm.createContext(c);vm.runInContext(section("function askStudio("," function requestPlan("),c);
 assert.equal(await c.askStudio("Ne yapabilirsin?",{}),"Yanıt");
 assert.equal(activities[0].kind,"chat");assert.equal(requests[0].path,"/api/ai/copilot");
 const b=requests[0].body;assert.equal(b.mode,"sohbet");assert.equal(b.caps,false);assert.equal(b.model,"chosen");assert.equal(b.provider,"anthropic");
 assert.equal(b.messages.length,2);assert.equal(b.messages[0].content,"Önceki soru");assert.equal(st.html,"existing");
});
