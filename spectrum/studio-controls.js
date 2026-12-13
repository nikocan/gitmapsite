/* Typed Studio and Dot commands share the same visible controls and permission checks. */
(function(root){
 "use strict";
 const fold=s=>String(s||"").trim().toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replaceAll("ı","i").replace(/\s+/g," ");
 const pages=new Map(),panes=new Map([
  ["onizleme","preview"],["on izleme","preview"],["canli onizleme","preview"],
  ["web","web"],["canli web","web"],["web gezgini","web"],["web izleme","web"],
  ["kod","code"],["kod ve dosyalar","code"],["tasarim","design"],["formlar","form"],
  ["gorsel atolyesi","image"],["proje alani","activity"],["calisma paneli","work"]
 ]);
 function register(items){
  pages.clear();
  for(const row of items){
   if(!Array.isArray(row))continue;
   const [id,name]=row;
   if(!name||!id||id.startsWith("$"))continue;
   const label=fold(name).replace(/ \(ipad\)$/,"");
   if(!pages.has(label))pages.set(label,id);
  }
 }
 function parse(raw){
  const input=String(raw||"").trim();
  if(!input||input.length>750)return null;
  const text=fold(input).replace(/^(?:dot[ ,]+|lutfen )+/,"").replace(/[.!?]+$/,"").replace(/ lutfen$/,"");
  if(/^(?:(?:en son|son olarak|bu projede|simdiye kadar) )?(?:ne(?:ler)? yaptin|ne(?:ler)? degisti|ne(?:leri)? degistirdin|ne yapiyorsun|yaptiklarini ozetle|son calismayi ozetle|ne asamadasin)$/.test(text))return {kind:"recap"};
  const fill=input.match(/^(?:dot[, ]+)?(?:(önizlemede|ön izlemede|onizlemede|formda)\s+)?(.{1,64}?)\s+(?:alanına|alanina|kutusuna|alanını|alanini)\s+(.{1,500}?)\s+(?:yaz|doldur|gir)[.!]?$/iu);
  if(fill)return {kind:fill[1]?"previewFill":"fill",label:fill[2].trim(),value:fill[3].trim().replace(/^["“](.*)["”]$/,"$1")};
  const step=text.match(/^(sonraki|onceki) (sayfa|sekme)(?:ya|ye)?(?: gec| ac)?$/);
  if(step)return {kind:step[2]==="sayfa"?"pageStep":"tabStep",dir:step[1]==="sonraki"?1:-1};
  if(/^(?:ekrani|sahneyi|onizlemeyi) (?:buyut|tam ekran yap)$/.test(text))return {kind:"size",full:true};
  if(/^(?:bolunmus ekrana gec|yan yana goster|sahneyi kucult|tam ekrandan cik)$/.test(text))return {kind:"size",full:false};
  const match=text.match(/^(.+?) (ac|goster|gec|getir|kapat)$/);
  if(!match)return null;
  const name=match[1].replace(/ (?:sayfa|ekran|panel|sekme|bolum)(?:si|i|u|sini|sina|ini|ine|unu|une|e|sine)?$/,"");
  const is=base=>[match[1],name].some(term=>term.startsWith(base)&&/^['’]?(?:yi|yu|i|u|a|e|ya|ye|na|ne|ni)?$/.test(term.slice(base.length)));
  const close=match[2]==="kapat";
  if(["sol menu","sol panel","yan menu","sol cekmece"].some(is))return {kind:"left",close};
  if(["sag panel","sag menu","calisma bolmesi","sahne"].some(is))return {kind:"pane",tab:"current",close};
  for(const [base,tab] of panes)if(is(base))return {kind:"pane",tab,close};
  if(["sohbet","gelistir","studyo","ana sayfa"].some(is)){
   const view=is("sohbet")?"chat":is("ana sayfa")?"ana":"studio";
   return {kind:"page",view,close};
  }
  for(const [label,view] of pages)if(is(label))return {kind:"page",view,close};
  return null;
 }

 // Runs inside the generated, sandboxed preview too. No reads back to the parent.
 function fillField(container,label,value){
  const norm=s=>String(s||"").trim().toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replaceAll("ı","i").replace(/[:*\s]+$/,"");
  const forbidden=/password|passcode|parola|sifre|gizli|secret|token|kimlik|anahtar|dogrulama|kredi kart|kart numar|e-?mail|e-?posta|telefon|hesap|account|odeme|card|payment|cvv|otp|iban|api.key|one-time|cc-/;
  const key=norm(label);
  if(!container||!key||forbidden.test(key)||typeof value!=="string"||!value.trim()||value.length>500)return "blocked";
  const matches=[];
  for(const el of container.querySelectorAll("input,textarea")){
   if(!["text","search","textarea"].includes(el.type)||el.disabled||el.readOnly||!el.getClientRects().length||
      el.closest("[inert],[hidden],[aria-hidden=true],.gm-dot,.gm-dot-stage-bg")||getComputedStyle(el).visibility==="hidden")continue;
   const names=[el.getAttribute("aria-label"),el.placeholder,...Array.from(el.labels||[],l=>l.innerText)].map(norm);
   if(names.includes(key)&&!forbidden.test(norm([el.name,el.id,el.autocomplete,...names].join(" "))))matches.push(el);
  }
  if(matches.length!==1)return matches.length?"ambiguous":"missing";
  const field=matches[0];
  if(field.value&&field.value!==value)return "occupied";
  if(field.maxLength>=0&&value.length>field.maxLength)return "blocked";
  if(field.value!==value){
   const setter=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field),"value")?.set;
   if(!setter)return "blocked";
   setter.call(field,value);
   field.dispatchEvent(new Event("input",{bubbles:true}));
  }
  return field.isConnected&&field.value===value?"filled":"blocked";
 }
 function bridge(fill){
  if(window.parent===window||location.href!=="about:srcdoc")return;
  window.addEventListener("message",event=>{
   const msg=event.data;
   if(event.source!==parent||msg?.gm!=="studio-fill"||!event.ports[0])return;
   const port=event.ports[0];
   port.onmessage=({data})=>{
    port.postMessage(fill(document,data.label,data.value));
    port.close();
   };
   port.postMessage("ready");
  });
 }
 const previewScript="<script data-gm-stage>("+bridge.toString()+")("+fillField.toString()+")<"+"/script>";
 function fillPreview(frame,label,value){
  if(!frame?.contentWindow||!frame.hasAttribute("srcdoc")||!frame.getClientRects().length)return Promise.resolve("missing");
  return new Promise(resolve=>{
   const channel=new MessageChannel();
   const done=result=>{clearTimeout(timer);channel.port1.close();resolve(result)};
   const timer=setTimeout(()=>done("missing"),1600);
   channel.port1.onmessage=e=>{
    if(e.data!=="ready"||!frame.isConnected||!frame.getClientRects().length)return done("missing");
    channel.port1.onmessage=result=>done(frame.isConnected?result.data:"missing");
    channel.port1.postMessage({label,value});
   };
   frame.contentWindow.postMessage({gm:"studio-fill"},"*",[channel.port2]);
  });
 }
 const messages={filled:"Alanı doldurdum. Formu göndermedim.",occupied:"Alan zaten dolu. İçeriğini korudum.",ambiguous:"Aynı adlı birden fazla alan var. Tek bir alan seç.",missing:"Açık görünümde bu adı taşıyan bir alan bulamadım.",blocked:"Bu alanı otomatik dolduramıyorum."};
 async function run(command){
  const app=document.querySelector(".app[data-screen]");
  const here=app?.classList.contains("cp-on")?"chat":app?.dataset.screen;
  const studio=here==="studio"?root.__gmStudio:null;
  const {kind,view,close,tab}=command;
  const fail="Görünüm değişmedi. Açık işlemi veya erişim iznini kontrol et.";
  if(kind==="recap")return studio?.recap?.()||"Önce ilgili Stüdyo sohbetini aç.";
  if(kind==="page"){
   if(close&&here!==view)return "Bu sayfa zaten kapalı.";
   const destination=close?(here==="chat"?"studio":"ana"):view;
   if(destination===here)return "Bu sayfa zaten açık.";
   return await root.GitmappNight.navigate(destination)?"Sayfayı açtım.":fail;
  }
  if(kind==="fill"||kind==="previewFill"){
   if(app?.classList.contains("management-shell")||["hesabim","siparislerim","paketler","baglantilar"].includes(here)||
      root.GM_CONVERSATION_TOOLS?.hasCredentials?.(command.value)||/(?:\d[ -]?){11,}|\S+@\S+\.\S+/.test(command.value))return messages.blocked;
   const result=kind==="previewFill"?
    (studio?.paneOpen&&studio.outputTab==="preview"?await fillPreview(document.querySelector("#studio-output iframe[title='Önizleme']"),command.label,command.value):"missing"):
    fillField(app?.querySelector(".main"),command.label,command.value);
   return Object.hasOwn(messages,result)?messages[result]:messages.blocked;
  }
  const api=root.GitmappStudioControls.shell;
  if(kind==="left"){
   if(!api)return fail;
   if(close!==api.isLeftClosed())(close?api.closeLeft:api.openLeft)();
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   return close===root.GitmappStudioControls.shell.isLeftClosed()?(close?"Menüyü kapattım.":"Menüyü açtım."):fail;
  }
  if(kind==="pageStep"){
   const next=api?.pageStep(command.dir);
   return next&&await root.GitmappNight.navigate(next[0])?next[1]+" sayfasını açtım.":fail;
  }
  if(kind==="pane"&&tab==="work"){
   root.dispatchEvent(new CustomEvent("gm:magic-panel",{detail:{tab:"work",open:!close}}));
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   return close!==root.GitmappStudioControls.shell?.hasPanel()?(close?"Çalışma panelini kapattım.":"Çalışma panelini açtım."):fail;
  }
  if(kind==="pane"&&tab==="current"&&close&&api?.hasPanel()){api.closeRight();return "Paneli kapattım."}
  if(!studio)return "Bu işlem için önce Stüdyo’yu aç.";
  if(kind==="size")return studio.resizeStage(command.full)?"Görünümü değiştirdim.":"Önce bir önizleme aç.";
  if(kind==="tabStep")return studio.cycleTab(command.dir)||"Önce bir sekme aç.";
  if(kind!=="pane")return fail;
  if(close){
   if(!studio.paneOpen||(tab!=="current"&&studio.outputTab!==tab))return "Bu görünüm zaten kapalı.";
   studio.closePane();
  }else{
   if(tab==="form"&&!studio.acikUygulama)return "Önce bir uygulama oluştur.";
   if(api?.hasPanel())api.closeRight();
   if(tab==="current"&&!studio.paneOpen)studio.openWorkspace();
   else if(tab==="current")return "Görünüm zaten açık.";
   else if(tab==="design")studio.openDesign();
   else if(tab==="image")studio.openImage();
   else studio.openView(tab);
  }
  for(let i=0;i<16;i++){
   await new Promise(resolve=>setTimeout(resolve,40));
   if(app.dataset.screen!=="studio")break;
   const pane=document.querySelector("#studio-workspace-pane");
   const visible=!!pane?.getClientRects().length&&!pane.hidden;
   if(close?!visible:visible&&(tab==="current"||root.__gmStudio?.outputTab===tab))return close?"Görünümü kapattım.":"Görünümü açtım.";
  }
  return fail;
 }
 root.GitmappStudioControls={register,parse,run,previewScript,fillField};
})(typeof window!=="undefined"?window:globalThis);
