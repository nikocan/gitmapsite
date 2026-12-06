// Actual Studio routing: questions stay in the thread and plans never generate before approval.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source=fs.readFileSync(new URL("../../index.html",import.meta.url),"utf8");
function section(start,end){const a=source.indexOf(start),b=source.indexOf(end,a);assert.ok(a>=0&&b>a,start);return source.slice(a,b)}
const intent=source.match(/^const ACK_W=.*$/m)[0]+"\n"+section("const GO_W=","function chatReply(");
const gen=section("const intentContext="," genRef.current=gen;");
function harness({html="",mode="hizli",autoMode=false,picked=null,pending=false,plan=null}={}){
 const calls=[],st={html,title:"Test projesi",msgs:pending?[{log:{pending:true,job:"same-job"}}]:[]};
 const context={String,Set,Date,Math,st,stRef:{current:st},picked,mode,ensureModel:()=>true,
  prefs:{kind:"app",mode,autoMode,autoModel:false,provider:"gitmapp"},prefsRef:{current:{kind:"app"}},projectSkills:[],
  detachRef:{current:false},renderEpoch:1,epoch:{current:1},designOpen:false,editing:false,busy:false,todo:null,plan,input:"",atts:[],STUDIO_PLAN_LIMIT:6000,abortRef:{current:null},
  GMD:{buzz(){}},ONB:{mark(){}},TASTE:{note(){}},ghFind:()=>null,ghWantsTakeover:()=>false,
  lastAsk:()=>"",API_ON:true,escOk:{current:true},setEsc(){},setInput:value=>calls.push(["input",value]),track(){},
  takeImages:()=>({}),askStudio:async(...args)=>calls.push(["ask",...args]),requestPlan:async(...args)=>calls.push(["plan",...args]),
  planImages:previous=>previous,approvePlan:()=>calls.push(["approve"]),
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
  if(picked)assert.equal(h.calls.find(x=>x[0]==="plan")[4].target.selector,"h1");
 }
});

test("A pending plan receives feedback and clarifications without treating acknowledgement as approval",async()=>{
 const plan={prompt:"Bir otel sitesi tasarla",text:"1. Oda sayfası",im:{send:["reference"]},review:{question:{text:"Rezervasyon nasıl başlayacak?"}}};
 const h=harness({plan,mode:"hizli",picked:{sel:"h1"}});
 await h.run("onayla");
 assert.deepEqual(h.calls.map(call=>call[0]),["toast"]);
 await h.run("Evet, rezervasyon tarih seçimiyle başlasın.");
 const [method,original,images,retry,revision]=h.calls.find(call=>call[0]==="plan");
 assert.equal(original,plan.prompt);assert.equal(images,plan.im);assert.equal(revision.draft,plan);
 assert.match(revision.feedback,/tarih seçimi/);assert.equal(retry,false);
 assert.equal(h.calls.some(call=>call[0]==="build"||call[0]==="approve"),false);
 h.context.plan={...plan,review:null};
 await h.run("tamam"); assert.equal(h.calls.some(call=>call[0]==="approve"),false);
 await h.run("Planı onayla"); assert.equal(h.calls.filter(call=>call[0]==="approve").length,1);
});

test("A request for design options uses plan routing even in Quick mode",async()=>{
 const h=harness({html:"<main>Önizleme</main>",picked:{sel:"main",text:"Ana alan"}});
 await h.run("Tasarım seçeneklerini karşılaştır.");
 const plan=h.calls.find(call=>call[0]==="plan");
 assert.equal(plan[4].target.selector,"main");
 assert.ok(!h.calls.some(call=>call[0]==="build"));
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
  track:()=>{},
  runActivity:async(_kind,_text,execute,done)=>done(await execute(new AbortController().signal)),AbortController};
 vm.createContext(c);vm.runInContext(section("function requestPlan("," // Ekli görselleri gönderilecek"),c);
 await c.requestPlan("Eksikleri planla",{});
 assert.equal(requests.length,1);assert.equal(requests[0].path,"/api/ai/plan");
 assert.equal(requests[0].body.html,st.html);assert.equal(requests[0].body.history[0],"Mevcut başlangıç");
 assert.equal(requests[0].body.collaborative,true);
 assert.equal(plans[0].prompt,"Eksikleri planla");assert.match(plans[0].text,/Eksikleri incele/);
 assert.equal(st.html,"<html><body>Working app</body></html>");
});

test("Plan refinements send the current manually edited version and keep the draft for question-only replies",async()=>{
 const requests=[],saves=[];
 const old={prompt:"İlk istek",text:"1. Elle düzenlediğim adım",items:["Elle düzenlediğim adım"],review:{question:{text:"Hangi yaklaşım?"}},target:{selector:"#title"}};
 const c={st:{html:"current"},stripInternal:x=>x,aiBody:()=>({}),recentAsks:()=>[],effRef:{},prefsRef:{current:{}},sector:"",designPayload:()=>null,track:()=>{},
  api:async(_method,_path,body)=>{requests.push(body);return {plan:"",review:{reply:"Bu yaklaşım içerik hiyerarşisini korur."}}},
  savePlan:plan=>saves.push(plan),runActivity:async(_kind,_text,execute,done)=>done(await execute()),splitStudioPlan:text=>[text],studioPlanText:items=>items.join("\n")};
 vm.createContext(c);vm.runInContext(section("function requestPlan("," // Ekli görselleri gönderilecek"),c);
 const answer=await c.requestPlan(old.prompt,{},false,{draft:old,feedback:"Neden bu yaklaşım?"});
 assert.match(answer,/hiyerarşisini/);assert.equal(saves.length,0);
 assert.equal(requests[0].draft,old.text);assert.equal(requests[0].pendingQuestion,"Hangi yaklaşım?");assert.equal(requests[0].planTarget.selector,"#title");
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
