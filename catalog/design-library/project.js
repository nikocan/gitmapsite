const esc = value => String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
const safeJson = value => JSON.stringify(value).replace(/</g,"\\u003c");
let stylesheet;

async function embedImage(url) {
 const response=await fetch(url);
 if(!response.ok)throw new Error("Örnek görseli yüklenemedi.");
 const blob=await response.blob();
 return await new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(reader.result);
  reader.onerror=()=>reject(reader.error);
  reader.readAsDataURL(blob);
 });
}

export async function makeDesignProject(example,{embedArt=false}={}) {
 const url = new URL("./project.css",import.meta.url);
 url.search = new URL(import.meta.url).search;
 stylesheet ??= fetch(url).then(response=>{
  if(!response.ok)throw new Error("Örnek stilleri yüklenemedi.");
  return response.text();
 }).catch(error=>{stylesheet=null;throw error});
 const css = await stylesheet;
 const records = await Promise.all(example.entries.map(async entry=>{
  if(!entry.art)return entry;
  const url=new URL("../../templates/"+entry.art,import.meta.url).href;
  return {...entry,art:embedArt?await embedImage(url):url};
 }));
 return `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Gitmapp hazır şablonu · Tasarım Kütüphanesi -->
<title>${esc(example.name)}</title><style>${css}</style></head>
<body data-layout="${example.layout}" style="--base:${example.background};--ink:${example.text};--accent:${example.accent}">
<header class="shell"><button type="button" class="wordmark" data-page="browse">${esc(example.name)}</button><nav aria-label="Örnek sayfaları" id="navigation"></nav></header>
<main id="stage"></main><p id="notice" class="notice" role="status" aria-live="polite"></p>
<script>const key="gitmapp-${example.id}";
(${runDesign.toString()})(${safeJson({...example,entries:records})},key);</script></body></html>`;
}

function runDesign(config,key) {
 const stage = document.getElementById("stage");
 const navigation = document.getElementById("navigation");
 const notice = document.getElementById("notice");
 const escape = value => String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
 const {layout,entries} = config;
 const money = new Intl.NumberFormat("tr-TR",{style:"currency",currency:"TRY",maximumFractionDigits:0});
 const pageNames = {
  threads:["Konuşmalar","Arşiv"],feed:["Beğenilenler","Hareketler"],media:["İzleme sırası","Hareketler"],
  commerce:["Sepet","Siparişler"],booking:["Rezervasyonlar","Geçmiş"],board:["Tamamlananlar","Değişiklikler"],
  learn:["Ders planı","İlerleme"],studio:["Taslaklar","Değişiklikler"],ledger:["Kontrol edilenler","Geçmiş"],notes:["Notlar","Değişiklikler"]
 };
 let state = {selected:{},notes:{},records:[],extra:[],log:[]};
 try{state={...state,...JSON.parse(localStorage.getItem(key)||"{}")}}catch{}
 let page="browse", active=0, filter="", scene="split", frame=0, playing=false, timer, playback;
 const items=()=>[...entries,...state.extra];
 const navLabels={browse:config.browse,saved:pageNames[layout][0],history:pageNames[layout][1]};
 const button=(label,attrs="",type="")=>`<button type="button" class="${type}" ${attrs}>${escape(label)}</button>`;
 const picture=(entry,cls="")=>entry.art?`<img class="${cls}" src="${escape(entry.art)}" alt="" decoding="async">`:"";
 const tag=(text)=>`<span class="tag">${escape(text)}</span>`;
 const heading=(title,description="")=>`<div class="intro"><h1>${escape(title)}</h1>${description?`<p>${escape(description)}</p>`:""}</div>`;
 const empty=(message)=>`<p class="empty">${escape(message)}</p>`;
 const selected=id=>state.selected[id]||0;
 const showNotice=message=>{
  clearTimeout(timer);notice.textContent=message;
  timer=setTimeout(()=>{notice.textContent=""},2700);
 };
 function update(message){
  state.log=[message,...state.log].slice(0,50);
  try{localStorage.setItem(key,JSON.stringify(state))}catch{}
  stage.dispatchEvent(new Event("gitmapp-save",{bubbles:true}));
  showNotice(message);
 }
 function card(entry,id,{withArt=false,caption="",action="Aç"}={}){
  return `<article class="item">${withArt?picture(entry):""}<div><h2>${escape(entry.title)}</h2><p>${escape(entry.detail)}</p>${caption?tag(caption):""}${button(action,`data-open="${id}" aria-label="${escape(entry.title+": "+action)}"`,"open")}</div></article>`;
 }
 const list=(values,options={})=>values.length?`<div class="items">${values.map(([entry,id])=>card(entry,id,typeof options==="function"?options(entry,id):options)).join("")}</div>`:empty("Eşleşen sonuç bulunamadı.");
 const filtered=()=>items().map((entry,id)=>[entry,id]).filter(([entry])=>(entry.title+" "+entry.detail).toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr")));
 const search=`<label class="search">Ara <input id="filter" type="search" placeholder="Başlık veya konu"></label>`;
 const addForm=(label,extra="")=>`<form id="new-item" class="entry-form"><label>${escape(label)} <input name="title" required maxlength="80"></label>${extra}<button class="primary">Ekle</button></form>`;
 const recap=(label,value)=>`<div class="summary"><strong>${escape(value)}</strong><span>${escape(label)}</span></div>`;
 const columns=["Sırada","Yapılıyor","Tamamlandı"];

 const layouts={
  threads(){
   return `<div class="inbox"><aside>${heading(config.browse,config.description)}${search}<div data-results>${list(filtered(),(_,id)=>({caption:state.notes[id]?.length?state.notes[id].length+" mesaj":"",action:"Sohbeti aç"}))}</div></aside>
    <section class="conversation">${thread(active)}</section></div>`;
  },
  feed(){
   return `<div class="feed-page"><aside>${heading(config.name,config.description)}${search}${addForm(config.field)}</aside><div data-results>${list(filtered(),{withArt:true,action:"Gönderiyi aç"})}</div></div>`;
  },
  media(){
   return `<section class="media-hero">${picture(entries[0])}<div>${heading(config.name,config.description)}${button("İlk içeriği aç",'data-open="0"',"primary")}</div></section><section class="browse-media"><h2>Seçki</h2>${list(filtered(),{withArt:true,action:"İçeriği aç"})}</section>`;
  },
  commerce(){
   return `<div class="shop-top">${heading("Mağaza",config.description)}${search}</div><div class="shop-display" data-results>${list(filtered(),entry=>({withArt:true,caption:money.format(entry.value),action:"Ürünü incele"}))}</div>`;
  },
  booking(){
   return `<div class="booking-layout"><section>${heading("Ziyaret planla",config.description)}${picture(entries[0],"booking-art")}${list(filtered(),{action:"Saatleri gör"})}</section><aside class="booking-panel">${bookingForm(active)}</aside></div>`;
  },
  board(){
   return `<div class="board-head">${heading("İş panosu",config.description)}${addForm(config.field)}</div><div class="board">${columns.map((title,status)=>`<section><h2>${title}</h2>${list(filtered().filter(([,id])=>selected(id)===status),{action:"Görevi aç"})}</section>`).join("")}</div>`;
  },
  learn(){
   const progress=entries.filter((_,id)=>selected(id)).length;
   return `<section class="lesson-intro">${heading("Ders planı",config.description)}<div>${recap("Tamamlanan ders",progress+" / "+entries.length)}<progress aria-label="Ders ilerlemesi" max="${entries.length}" value="${progress}"></progress></div></section><div class="syllabus">${list(filtered(),(_,id)=>({caption:selected(id)?"Tamamlandı":"Ders "+(id+1),action:"Dersi aç"}))}</div>`;
  },
  studio(){
   return `<div class="studio"><aside>${heading("Tuval",config.description)}${list(filtered(),{action:"Sahneyi aç"})}</aside><section class="canvas-space">${canvas(active)}</section></div>`;
  },
  ledger(){
   const total=items().reduce((sum,entry)=>sum+entry.value,0);
   return `<div class="ledger-head">${heading("Hareketler",config.description)}${recap("Kayıt toplamı",money.format(total))}</div>
    ${addForm(config.field,'<label>Tutar (₺) <input type="number" min="1" max="10000000" step="1" required name="value"></label>')}
    <div class="ledger-list" data-results>${list(filtered(),(entry,id)=>({caption:money.format(entry.value)+(selected(id)?" · Kontrol edildi":""),action:"Kaydı aç"}))}</div>`;
  },
  notes(){
   return `<div class="notes-desk"><aside>${heading("Çalışma alanı",config.description)}${search}<div data-results>${list(filtered(),{action:"Belgeyi aç"})}</div></aside><section class="note-paper">${note(active)}</section></div>`;
  }
 };

 function thread(id){
  const entry=items()[id];
  return `<div class="detail-title"><h2>${escape(entry.title)}</h2><p>${escape(entry.detail)}</p></div><div class="messages">${(state.notes[id]||[]).map(line=>`<p>${escape(line)}</p>`).join("")||empty("Bu konuşmaya ilk mesajı bırak.")}</div>
   <form id="write" class="entry-form"><label>${escape(config.field)} <input required maxlength="400" name="text" autocomplete="off"></label><button class="primary">${config.action}</button></form>`;
 }
 function bookingForm(id){
  const entry=items()[id], now=new Date();
  const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
  return `<h2>${escape(entry.title)}</h2><p>${escape(entry.detail)}</p><form id="booking"><label>Tarih <input name="day" type="date" min="${today}" required></label><label>Saat <select name="time"><option>10:00</option><option>14:00</option><option>18:00</option></select></label><label>${config.field} <input name="guest" required maxlength="60"></label><button class="primary">${config.action}</button></form>`;
 }
 function canvas(id){
  const entry=items()[id];
  return `<div class="canvas-tools" role="group" aria-label="Tuval düzeni">${[["split","Yan yana"],["poster","Tam görsel"],["type","Yazı önde"]].map(([value,label])=>button(label,`data-scene="${value}" aria-pressed="${scene===value}"`)).join("")}</div>
   <figure class="canvas" data-scene="${scene}">${picture(entry)}<figcaption><h2>${escape(entry.title)}</h2><p>${escape(entry.detail)}</p></figcaption></figure>${button(config.action,'data-apply',"primary")}`;
 }
 function note(id){
  const entry=items()[id];
  return `<h2>${escape(entry.title)}</h2><p>${escape(entry.detail)}</p><form id="write"><label>${config.field}<textarea name="text" rows="8" maxlength="3000" required>${escape(state.notes[id])}</textarea></label><button class="primary">${config.action}</button></form>`;
 }
 function detail(){
  const entry=items()[active], count=selected(active);
  const back=button("← "+config.browse,'data-page="browse"',"back");
  if(layout==="threads")return `<section class="detail">${back}${thread(active)}</section>`;
  if(layout==="booking")return `<section class="detail with-art">${back}${picture(entry)}<div class="booking-panel">${bookingForm(active)}</div></section>`;
  if(layout==="studio")return `<section class="detail canvas-space">${back}${canvas(active)}</section>`;
  if(layout==="notes")return `<section class="detail note-paper">${back}${note(active)}</section>`;
  const status={commerce:count?count+" adet sepette":"",board:columns[count],ledger:money.format(entry.value),learn:count?"Tamamlandı":"Ders "+(active+1)}[layout];
  const label={feed:count?"Tepkiyi kaldır":config.action,media:count?"Sıradan çıkar":config.action,board:count===2?"Sıraya döndür":config.action,ledger:count?"İşareti kaldır":config.action,learn:count?"İlerlemeyi geri al":config.action}[layout]||config.action;
  const media=layout==="media"?`<div class="media-player"><div class="media-stage">${picture(entry)}<p class="frame-caption">${escape(entry.title)}</p></div>
   <div class="media-controls">${button("Görsel anlatımı oynat",'data-play')}${button("Sonraki kare",'data-next')}<progress aria-label="Sahne sırası" value="1" max="${entries.length}"></progress></div></div>`:picture(entry,"detail-art");
  return `<section class="detail">${back}${media}${heading(entry.title,entry.detail)}
   ${status?tag(status):""}${layout==="learn"?`<p>Önce konuya ait bir örnek düşün. Örneğini tamamladıktan sonra dersi işaretle.</p>`:""}
   <div class="detail-actions">${button(label,'data-apply',"primary")}${layout==="commerce"&&count?button("Bir adet çıkar",'data-minus'):""}</div></section>`;
 }
 function saved(){
  if(layout==="booking")return `${heading(navLabels.saved)}${records()}`;
  const savedItems=items().map((entry,id)=>[entry,id]).filter(([,id])=>layout==="notes"||layout==="threads"?state.notes[id]?.length:layout==="board"?selected(id)===2:!!selected(id));
  const total=savedItems.reduce((sum,[entry,id])=>sum+entry.value*selected(id),0);
  const body=savedItems.length?list(savedItems,(entry,id)=>({withArt:!!entry.art,caption:layout==="commerce"?selected(id)+" × "+money.format(entry.value):layout==="studio"?state.selected[id]:"",action:"Aç"})):empty("Henüz burada bir kayıt yok.");
  return `<section class="saved">${heading(navLabels.saved)}${layout==="commerce"&&savedItems.length?`<div class="checkout">${recap("Sepet toplamı",money.format(total))}${button("Deneme siparişi oluştur",'data-checkout',"primary")}</div>`:""}${body}</section>`;
 }
 function records(){
  return state.records.length?`<ul class="log">${state.records.map(record=>`<li>${escape(record.text)}</li>`).join("")}</ul>`:empty("Henüz kayıt yok.");
 }
 function render(focus=false){
  navigation.innerHTML=Object.entries(navLabels).map(([id,label])=>button(label,`data-page="${id}" ${page===id?'aria-current="page"':""}`)).join("");
  const screens={browse:layouts[layout],detail,saved,history:()=>`<section class="saved">${heading(navLabels.history)}${layout==="commerce"||layout==="booking"?records():state.log.length?`<ul class="log">${state.log.map(message=>`<li>${escape(message)}</li>`).join("")}</ul>`:empty("Henüz hareket yok.")}</section>`};
  stage.innerHTML=screens[page]();
  const input=stage.querySelector("#filter");
  if(input)input.value=filter;
  if(focus){
   const heading=stage.querySelector("h1,h2");
   heading?.setAttribute("tabindex","-1");
   heading?.focus({preventScroll:true});
   window.scrollTo(0,0);
  }
 }
 function showFrame(){
  const entry=entries[(active+frame)%entries.length];
  stage.querySelector(".media-stage img").src=entry.art;
  stage.querySelector(".frame-caption").textContent=entry.title+" · "+entry.detail;
  stage.querySelector(".media-player progress").value=frame+1;
 }
 function stopPlayback(){
  clearInterval(playback);
  playing=false;
  const control=stage.querySelector("[data-play]");
  if(!control)return;
  control.textContent="Görsel anlatımı oynat";
  stage.querySelector(".media-stage").classList.remove("playing");
 }
 function open(next,id){
  stopPlayback();
  if(id!==undefined)active=id;
  page=next;frame=0;render(true);
 }
 document.addEventListener("click",event=>{
  const control=event.target.closest("button");
  if(!control)return;
  const action=control.dataset;
  if(action.page)open(action.page);
  if(action.open!==undefined){
   const id=Number(action.open);
   scene=typeof state.selected[id]==="string"?state.selected[id]:"split";
   open("detail",id);
  }
  if(action.scene){scene=action.scene;document.querySelector(".canvas").dataset.scene=scene;stage.querySelectorAll("[data-scene][aria-pressed]").forEach(node=>node.setAttribute("aria-pressed",String(node.dataset.scene===scene)))}
  if(action.play!==undefined){
   if(playing){stopPlayback();return}
   if(frame===entries.length-1)frame=0;
   playing=true;showFrame();
   control.textContent="Görsel anlatımı durdur";
   stage.querySelector(".media-stage").classList.add("playing");
   playback=setInterval(()=>{
    if(frame===entries.length-1){stopPlayback();return}
    frame++;showFrame();
   },3600);
  }
  if(action.next!==undefined){
   stopPlayback();frame=(frame+1)%entries.length;showFrame();
  }
  if(action.apply!==undefined||action.minus!==undefined){
   const count=selected(active),title=items()[active].title;
   if(layout==="studio")state.selected[active]=scene;
   else if(layout==="board")state.selected[active]=(count+1)%3;
   else if(layout==="commerce")state.selected[active]=count+(action.minus!==undefined?-1:1);
   else state.selected[active]=Number(!count);
   const message=layout==="commerce"?title+" · "+state.selected[active]+" adet sepette":layout==="board"?title+" · "+columns[state.selected[active]]:title+" · "+(state.selected[active]?"Kaydedildi":"Kayıt kaldırıldı");
   stopPlayback();frame=0;update(message);render(true);
  }
  if(action.checkout!==undefined){
   const rows=items().flatMap((entry,id)=>selected(id)?[entry.title+" × "+selected(id)]:[]);
   if(!rows.length)return;
   state.records.unshift({text:"Deneme siparişi · "+rows.join(", ")});
   state.selected={};update("Deneme siparişi kaydedildi.");open("history");
  }
 });
 stage.addEventListener("input",event=>{
  if(event.target.id!=="filter")return;
  filter=event.target.value;
  const options={
   threads:(_,id)=>({caption:state.notes[id]?.length?state.notes[id].length+" mesaj":"",action:"Sohbeti aç"}),
   feed:{withArt:true,action:"Gönderiyi aç"},
   commerce:entry=>({withArt:true,caption:money.format(entry.value),action:"Ürünü incele"}),
   notes:{action:"Belgeyi aç"}
  };
  stage.querySelector("[data-results]").innerHTML=list(filtered(),options[layout]);
 });
 stage.addEventListener("submit",event=>{
  event.preventDefault();
  const form=event.target,data=new FormData(form);
  if(!form.reportValidity())return;
  if(form.id==="booking"){
   const day=data.get("day"),time=data.get("time"),guest=data.get("guest").trim();
   if(!guest){showNotice("Bir ziyaretçi adı gir.");return}
   if(state.records.some(record=>record.id===active&&record.day===day&&record.time===time)){showNotice("Bu saat dolu. Başka bir saat seç.");return}
   state.records.unshift({id:active,day,time,text:[items()[active].title,day,time,guest].join(" · ")});
   update("Deneme rezervasyonu kaydedildi.");open("saved");return;
  }
  if(form.id==="write"){
   const text=data.get("text").trim();
   if(!text)return;
   state.notes[active]=layout==="threads"?[...(state.notes[active]||[]),text].slice(-50):text;
   update(layout==="threads"?"Mesaj eklendi.":"Not kaydedildi.");render();
   stage.querySelector('#write [name="text"]')?.focus();return;
  }
  const title=data.get("title")?.trim();
  if(!title)return;
  state.extra.push({title,detail:config.subject,value:Number(data.get("value"))||0});
  filter="";update(title+" · Eklendi");render();
  stage.querySelector('#new-item [name="title"]')?.focus();
 });
 render();
}
