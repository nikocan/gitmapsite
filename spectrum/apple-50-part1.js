/* Gitmapp Apple 50 — Bölüm 1 (1–10): Üretkenlik uygulamaları */
(function (root) {
  "use strict";
  const reg = root.GitmappApple50 && root.GitmappApple50.register;
  if (!reg) return;

  // 1. NotDefteri Pro — Akıllı Not & Klasör
  reg("apple-notes", {
    css: `.n-meta{font-size:11.5px;color:var(--muted);display:flex;gap:8px;flex-wrap:wrap}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card-soft ap-col">
    <label class="ap-label">Notlarda ara<input id="n-q" class="ap-input" type="search" placeholder="Başlık veya içerik ara"></label>
    <div id="n-folders" class="ap-scroll-x" role="group" aria-label="Klasör filtresi"></div>
  </div>
  <div id="n-list" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-row"><h2 class="ap-h2">Sabitlenmiş notlar</h2><span id="n-pin-count" class="ap-badge">0</span></div>
  <div id="n-pinned" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Not düzenleyici</h2>
    <label class="ap-label">Başlık<input id="n-title" class="ap-input" type="text" placeholder="Örn. Haftalık değerlendirme"></label>
    <label class="ap-label">Klasör<select id="n-folder" class="ap-select"><option>Genel</option><option>İş</option><option>Kişisel</option><option>Fikirler</option></select></label>
    <label class="ap-label">İçerik<textarea id="n-body" class="ap-textarea" placeholder="Düşüncelerini yaz..."></textarea></label>
    <div class="ap-row"><span id="n-wc" class="ap-muted">0 kelime · 0 karakter</span><button type="button" id="n-save" class="ap-btn ap-btn-primary">Kaydet</button></div>
  </div>
</section>`,
    js: `
var notes=[
  {id:1,title:"Q1 Ürün Yol Haritası",folder:"İş",body:"Önce arama deneyimini sadeleştir, ardından mobil bildirim ayarlarını yayınla.",pinned:true,date:"19 Ara"},
  {id:2,title:"Datça hafta sonu listesi",folder:"Kişisel",body:"Güneş gözlüğü, keten gömlek, kitap, kahve termosu ve şarj kablosu.",pinned:true,date:"18 Ara"},
  {id:3,title:"Yeni uygulama fikirleri",folder:"Fikirler",body:"Küçük esnaf için sesli stok sayımı ve gün sonu kasa özeti aracı.",pinned:false,date:"16 Ara"},
  {id:4,title:"Toplantı özeti — Tasarım",folder:"İş",body:"Kontrast oranları yeniden kontrol edilecek; alt çubuk yüksekliği 44px kalacak.",pinned:false,date:"14 Ara"}
];
var activeFolder="Tümü",editId=null,nextId=5;
var folders=["Tümü","Genel","İş","Kişisel","Fikirler"];
function renderFolders(){
  $("#n-folders").innerHTML=folders.map(function(f){
    return '<button type="button" class="ap-pill" data-folder="'+esc(f)+'" aria-pressed="'+(activeFolder===f)+'">'+esc(f)+'</button>';
  }).join("");
  $$("[data-folder]").forEach(function(b){b.onclick=function(){activeFolder=b.dataset.folder;renderFolders();renderNotes()}});
}
function cardHtml(n){
  return '<article class="ap-card ap-col"><div class="ap-row"><div style="min-width:0"><strong style="font-size:15px">'+esc(n.title)+'</strong><div class="n-meta"><span>'+esc(n.folder)+'</span><span>'+esc(n.date)+'</span></div></div><button type="button" class="ap-btn ap-btn-sm" data-pin="'+n.id+'" aria-pressed="'+n.pinned+'">'+(n.pinned?"Sabitli":"Sabitle")+'</button></div><p class="ap-muted">'+esc(n.body)+'</p><div class="ap-row-wrap"><button type="button" class="ap-btn ap-btn-sm" data-edit="'+n.id+'">Düzenle</button><button type="button" class="ap-btn ap-btn-sm ap-btn-ghost" data-del="'+n.id+'">Sil</button></div></article>';
}
function bindActions(el){
  $$("[data-pin]",el).forEach(function(b){b.onclick=function(){var n=notes.find(function(x){return x.id==b.dataset.pin});if(n){n.pinned=!n.pinned;toast(n.pinned?"Not sabitlendi":"Sabitleme kaldırıldı");renderNotes()}}});
  $$("[data-del]",el).forEach(function(b){b.onclick=function(){notes=notes.filter(function(x){return x.id!=b.dataset.del});toast("Not silindi");renderNotes()}});
  $$("[data-edit]",el).forEach(function(b){b.onclick=function(){var n=notes.find(function(x){return x.id==b.dataset.edit});if(!n)return;editId=n.id;$("#n-title").value=n.title;$("#n-folder").value=n.folder;$("#n-body").value=n.body;countWords();$('[data-ap-tab="2"]').click()}});
}
function renderNotes(){
  var q=($("#n-q").value||"").trim().toLocaleLowerCase("tr");
  var items=notes.filter(function(n){return(activeFolder==="Tümü"||n.folder===activeFolder)&&(!q||(n.title+" "+n.body).toLocaleLowerCase("tr").indexOf(q)>=0)});
  $("#n-list").innerHTML=items.length?items.map(cardHtml).join(""):'<p class="ap-empty">Eşleşen not bulunamadı.</p>';
  bindActions($("#n-list"));
  var pinned=notes.filter(function(n){return n.pinned});
  $("#n-pin-count").textContent=pinned.length;
  $("#n-pinned").innerHTML=pinned.length?pinned.map(cardHtml).join(""):'<p class="ap-empty">Henüz sabitlenmiş not yok.</p>';
  bindActions($("#n-pinned"));
}
function countWords(){
  var v=($("#n-body").value||"").trim();
  var w=v?v.split(/\s+/).length:0;
  $("#n-wc").textContent=w+" kelime · "+v.length+" karakter";
}
$("#n-q").addEventListener("input",renderNotes);
$("#n-body").addEventListener("input",countWords);
$("#n-save").addEventListener("click",function(){
  var t=($("#n-title").value||"").trim(),b=($("#n-body").value||"").trim(),f=$("#n-folder").value;
  if(!t){toast("Lütfen başlık gir");return}
  if(editId){var n=notes.find(function(x){return x.id===editId});if(n){n.title=t;n.body=b;n.folder=f;n.date="Bugün"}editId=null;toast("Not güncellendi")}
  else{notes.unshift({id:nextId++,title:t,folder:f,body:b||"Not içeriği eklenecek.",pinned:false,date:"Bugün"});toast("Yeni not eklendi")}
  $("#n-title").value="";$("#n-body").value="";countWords();renderNotes();$('[data-ap-tab="0"]').click();
});
initTabs();renderFolders();renderNotes();countWords();
`
  });

  // 2. TakvimAkış — Aylık Takvim & Etkinlik
  reg("apple-calendar", {
    css: `.cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}.cal-dow{font-size:11px;font-weight:700;color:var(--muted);padding:4px 0}.cal-day{font:inherit;font-size:13px;font-weight:650;min-height:40px;border-radius:11px;border:1px solid transparent;background:transparent;color:var(--ink);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}.cal-day.is-sel{background:var(--accent);color:var(--on-accent)}.cal-dots{display:flex;gap:3px;height:5px}.cal-dots i{width:5px;height:5px;border-radius:50%;display:block}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col">
    <div class="ap-row"><h2 class="ap-h2">Aralık 2026</h2><span id="cal-sel-label" class="ap-badge">20 Aralık</span></div>
    <div class="cal-grid" aria-hidden="true"><span class="cal-dow">Pzt</span><span class="cal-dow">Sal</span><span class="cal-dow">Çar</span><span class="cal-dow">Per</span><span class="cal-dow">Cum</span><span class="cal-dow">Cmt</span><span class="cal-dow">Paz</span></div>
    <div id="cal-days" class="cal-grid" role="group" aria-label="Aralık günleri"></div>
  </div>
  <div id="cal-day-events" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <h2 class="ap-h2">Yaklaşan ajanda</h2>
  <div id="cal-agenda" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Etkinlik ekle</h2>
    <label class="ap-label">Başlık<input id="ev-title" class="ap-input" type="text" placeholder="Örn. Müşteri sunumu"></label>
    <div class="ap-grid2">
      <label class="ap-label">Gün (1–31)<input id="ev-day" class="ap-input" type="number" min="1" max="31" value="20"></label>
      <label class="ap-label">Saat<input id="ev-time" class="ap-input" type="time" value="14:00"></label>
    </div>
    <label class="ap-label">Kategori<select id="ev-cat" class="ap-select"><option value="#d93829">İş</option><option value="#2858c7">Kişisel</option><option value="#0f766e">Sağlık</option></select></label>
    <button type="button" id="ev-add" class="ap-btn ap-btn-primary">Takvime ekle</button>
  </div>
</section>`,
    js: `
var events=[
  {day:20,time:"10:30",title:"Tasarım gözden geçirme",cat:"#d93829",tag:"İş"},
  {day:20,time:"19:00",title:"Kadıköy koşu grubu",cat:"#0f766e",tag:"Sağlık"},
  {day:22,time:"14:00",title:"Tedarikçi görüşmesi",cat:"#d93829",tag:"İş"},
  {day:24,time:"20:00",title:"Aile yemeği",cat:"#2858c7",tag:"Kişisel"},
  {day:27,time:"11:00",title:"Yıl sonu planlama",cat:"#d93829",tag:"İş"}
];
var selected=20;
function renderCal(){
  // Dec 1, 2026 is Tuesday -> 1 leading blank (Mon)
  var html='<span></span>';
  for(var d=1;d<=31;d++){
    var list=events.filter(function(e){return e.day===d});
    var dots=list.slice(0,3).map(function(e){return '<i style="background:'+(d===selected?"currentColor":e.cat)+'"></i>'}).join("");
    html+='<button type="button" class="cal-day'+(d===selected?" is-sel":"")+'" data-day="'+d+'" aria-pressed="'+(d===selected)+'"><span>'+d+'</span><span class="cal-dots">'+dots+'</span></button>';
  }
  $("#cal-days").innerHTML=html;
  $$("[data-day]").forEach(function(b){b.onclick=function(){selected=+b.dataset.day;$("#ev-day").value=selected;renderCal()}});
  $("#cal-sel-label").textContent=selected+" Aralık";
  var dayEv=events.filter(function(e){return e.day===selected}).sort(function(a,b){return a.time.localeCompare(b.time)});
  $("#cal-day-events").innerHTML=dayEv.length?dayEv.map(function(e){return '<div class="ap-item"><div><strong>'+esc(e.title)+'</strong><small>'+esc(e.time)+' · '+esc(e.tag)+'</small></div><span class="ap-badge" style="color:'+e.cat+'">'+e.day+' Ara</span></div>'}).join(""):'<p class="ap-empty">Bu gün için planlı etkinlik yok.</p>';
  var sorted=events.slice().sort(function(a,b){return a.day-b.day||a.time.localeCompare(b.time)});
  $("#cal-agenda").innerHTML=sorted.map(function(e){return '<div class="ap-item"><div><strong>'+esc(e.title)+'</strong><small>'+e.day+' Aralık · '+esc(e.time)+'</small></div><span class="ap-badge" style="color:'+e.cat+'">'+esc(e.tag)+'</span></div>'}).join("");
}
$("#ev-add").addEventListener("click",function(){
  var t=($("#ev-title").value||"").trim(),d=Math.max(1,Math.min(31,+$("#ev-day").value||20)),tm=$("#ev-time").value||"10:00",c=$("#ev-cat").value;
  if(!t){toast("Etkinlik başlığı yaz");return}
  var tag=c==="#d93829"?"İş":c==="#0f766e"?"Sağlık":"Kişisel";
  events.push({day:d,time:tm,title:t,cat:c,tag:tag});
  selected=d;$("#ev-title").value="";toast("Etkinlik eklendi");renderCal();$('[data-ap-tab="0"]').click();
});
initTabs();renderCal();
`
  });

  // 3. Hatırlatıcı Akıllı — Akıllı Görev & Bayrak
  reg("apple-reminders", {
    css: `.rm-check{width:24px;height:24px;border-radius:50%;border:2px solid var(--accent);background:transparent;cursor:pointer;flex:none;display:grid;place-items:center;color:var(--on-accent);font-size:13px;padding:0}.rm-check[aria-pressed="true"]{background:var(--accent)}.rm-done strong{text-decoration:line-through;opacity:.55}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-grid3">
    <button type="button" class="ap-card-soft ap-col" data-rf="all" style="text-align:left;cursor:pointer"><span class="ap-muted">Tümü</span><strong id="rf-c-all" class="ap-kpi" style="font-size:24px">0</strong></button>
    <button type="button" class="ap-card-soft ap-col" data-rf="today" style="text-align:left;cursor:pointer"><span class="ap-muted">Bugün</span><strong id="rf-c-today" class="ap-kpi" style="font-size:24px">0</strong></button>
    <button type="button" class="ap-card-soft ap-col" data-rf="flagged" style="text-align:left;cursor:pointer"><span class="ap-muted">Bayraklı</span><strong id="rf-c-flag" class="ap-kpi" style="font-size:24px">0</strong></button>
  </div>
  <div class="ap-row"><span id="rm-label" class="ap-h3">Tüm görevler</span><button type="button" id="rm-toggle-done" class="ap-btn ap-btn-sm">Tamamlananları gizle</button></div>
  <div id="rm-list" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <h2 class="ap-h2">Bugün yapılacaklar</h2>
  <div id="rm-today-list" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Yeni hatırlatıcı</h2>
    <label class="ap-label">Görev adı<input id="rm-in" class="ap-input" type="text" placeholder="Örn. Faturayı onayla"></label>
    <div class="ap-grid2">
      <label class="ap-label">Zaman<select id="rm-when" class="ap-select"><option>Bugün</option><option>Yarın</option><option>Haftaya</option></select></label>
      <label class="ap-label">Öncelik<select id="rm-pri" class="ap-select"><option value="normal">Normal</option><option value="high">Yüksek</option></select></label>
    </div>
    <button type="button" id="rm-flag-opt" class="ap-pill" aria-pressed="false" style="align-self:flex-start">Bayrak ekle</button>
    <button type="button" id="rm-add" class="ap-btn ap-btn-primary">Listeye ekle</button>
  </div>
</section>`,
    js: `
var tasks=[
  {id:1,text:"Kargo etiketlerini yazdır",when:"Bugün",pri:"high",flag:true,done:false},
  {id:2,text:"Muhasebeye e-fatura gönder",when:"Bugün",pri:"normal",flag:false,done:false},
  {id:3,text:"Diş randevusunu onayla",when:"Yarın",pri:"normal",flag:true,done:false},
  {id:4,text:"Sunucu yedek raporunu incele",when:"Haftaya",pri:"high",flag:false,done:true}
];
var rf="all",hideDone=false,nextId=5,newFlag=false;
function itemRow(t){
  return '<div class="ap-item'+(t.done?" rm-done":"")+'"><div class="ap-row" style="justify-content:flex-start;min-width:0;flex:1"><button type="button" class="rm-check" data-chk="'+t.id+'" aria-pressed="'+t.done+'" aria-label="'+esc(t.text)+' tamamla">'+(t.done?"✓":"")+'</button><div style="min-width:0"><strong>'+esc(t.text)+'</strong><small>'+esc(t.when)+(t.pri==="high"?" · Yüksek öncelik":"")+'</small></div></div><button type="button" class="ap-pill" data-flg="'+t.id+'" aria-pressed="'+t.flag+'">'+(t.flag?"Bayraklı":"Bayrak")+'</button></div>';
}
function bindRows(el){
  $$("[data-chk]",el).forEach(function(b){b.onclick=function(){var t=tasks.find(function(x){return x.id==b.dataset.chk});if(t){t.done=!t.done;render()}}});
  $$("[data-flg]",el).forEach(function(b){b.onclick=function(){var t=tasks.find(function(x){return x.id==b.dataset.flg});if(t){t.flag=!t.flag;render()}}});
}
function render(){
  var open=tasks.filter(function(t){return !t.done});
  $("#rf-c-all").textContent=open.length;
  $("#rf-c-today").textContent=open.filter(function(t){return t.when==="Bugün"}).length;
  $("#rf-c-flag").textContent=open.filter(function(t){return t.flag}).length;
  var vis=tasks.filter(function(t){
    if(hideDone&&t.done)return false;
    if(rf==="today")return t.when==="Bugün";
    if(rf==="flagged")return t.flag;
    return true;
  });
  $("#rm-label").textContent=rf==="today"?"Bugün":rf==="flagged"?"Bayraklı görevler":"Tüm görevler";
  $("#rm-list").innerHTML=vis.length?vis.map(itemRow).join(""):'<p class="ap-empty">Bu görünümde görev yok.</p>';
  bindRows($("#rm-list"));
  var td=tasks.filter(function(t){return t.when==="Bugün"});
  $("#rm-today-list").innerHTML=td.length?td.map(itemRow).join(""):'<p class="ap-empty">Bugün için görev kalmadı.</p>';
  bindRows($("#rm-today-list"));
}
$$("[data-rf]").forEach(function(b){b.onclick=function(){rf=b.dataset.rf;render()}});
$("#rm-toggle-done").onclick=function(){hideDone=!hideDone;this.textContent=hideDone?"Tamamlananları göster":"Tamamlananları gizle";render()};
$("#rm-flag-opt").onclick=function(){newFlag=!newFlag;this.setAttribute("aria-pressed",String(newFlag))};
$("#rm-add").onclick=function(){
  var txt=($("#rm-in").value||"").trim();if(!txt){toast("Görev adı yaz");return}
  tasks.unshift({id:nextId++,text:txt,when:$("#rm-when").value,pri:$("#rm-pri").value,flag:newFlag,done:false});
  $("#rm-in").value="";newFlag=false;$("#rm-flag-opt").setAttribute("aria-pressed","false");toast("Hatırlatıcı eklendi");render();$('[data-ap-tab="0"]').click();
};
initTabs();render();
`
  });

  // 4. DünyaSaati Pro — Dünya Saati, Kronometre & Sayaç
  reg("apple-clock", {
    css: `.clk-big{font-size:44px;font-weight:750;letter-spacing:-0.05em;text-align:center;font-variant-numeric:tabular-nums;padding:18px 0}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="clk-cities" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card">
    <div id="sw-read" class="clk-big">00:00.00</div>
    <div class="ap-grid2"><button type="button" id="sw-start" class="ap-btn ap-btn-primary">Başlat</button><button type="button" id="sw-lap" class="ap-btn">Tur / Sıfırla</button></div>
  </div>
  <div id="sw-laps" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <div id="tm-read" class="clk-big">05:00</div>
    <div class="ap-row-wrap" style="justify-content:center">
      <button type="button" class="ap-pill" data-tm="60">1 dk</button>
      <button type="button" class="ap-pill" data-tm="300">5 dk</button>
      <button type="button" class="ap-pill" data-tm="900">15 dk</button>
      <button type="button" class="ap-pill" data-tm="1800">30 dk</button>
    </div>
    <div class="ap-grid2"><button type="button" id="tm-go" class="ap-btn ap-btn-primary">Başlat</button><button type="button" id="tm-rst" class="ap-btn">Sıfırla</button></div>
  </div>
</section>`,
    js: `
var cities=[["İstanbul","Europe/Istanbul","Bugün"],["Londra","Europe/London","-3 sa"],["New York","America/New_York","-8 sa"],["Tokyo","Asia/Tokyo","+6 sa"],["San Francisco","America/Los_Angeles","-11 sa"]];
function renderCities(){
  var now=new Date();
  $("#clk-cities").innerHTML=cities.map(function(c){
    var s;try{s=now.toLocaleTimeString("tr-TR",{timeZone:c[1],hour:"2-digit",minute:"2-digit",second:"2-digit"})}catch(e){s="09:41:00"}
    return '<div class="ap-item"><div><strong>'+esc(c[0])+'</strong><small>'+esc(c[2])+'</small></div><span class="ap-kpi" style="font-size:24px">'+esc(s)+'</span></div>';
  }).join("");
}
var swOn=false,swMs=0,swLast=0,swT=null,laps=[];
function fmtSw(ms){var m=Math.floor(ms/60000),s=Math.floor(ms/1000)%60,cs=Math.floor((ms%1000)/10);return String(m).padStart(2,"0")+":"+String(s).padStart(2,"0")+"."+String(cs).padStart(2,"0")}
$("#sw-start").onclick=function(){
  if(swOn){swOn=false;clearInterval(swT);this.textContent="Devam Et";$("#sw-lap").textContent="Sıfırla"}
  else{swOn=true;swLast=Date.now();this.textContent="Durdur";$("#sw-lap").textContent="Tur";swT=setInterval(function(){swMs+=Date.now()-swLast;swLast=Date.now();$("#sw-read").textContent=fmtSw(swMs)},40)}
};
$("#sw-lap").onclick=function(){
  if(swOn){laps.unshift(fmtSw(swMs));$("#sw-laps").innerHTML=laps.map(function(v,i){return '<div class="ap-item"><strong>Tur '+(laps.length-i)+'</strong><span>'+v+'</span></div>'}).join("")}
  else{swMs=0;laps=[];$("#sw-read").textContent="00:00.00";$("#sw-laps").innerHTML=""}
};
var tmSec=300,tmBase=300,tmT=null;
function fmtTm(sec){return String(Math.floor(sec/60)).padStart(2,"0")+":"+String(sec%60).padStart(2,"0")}
$$("[data-tm]").forEach(function(b){b.onclick=function(){clearInterval(tmT);tmT=null;tmBase=+b.dataset.tm;tmSec=tmBase;$("#tm-read").textContent=fmtTm(tmSec);$("#tm-go").textContent="Başlat"}});
$("#tm-go").onclick=function(){
  if(tmT){clearInterval(tmT);tmT=null;this.textContent="Başlat"}
  else{this.textContent="Durdur";tmT=setInterval(function(){if(tmSec>0){tmSec--;$("#tm-read").textContent=fmtTm(tmSec)}else{clearInterval(tmT);tmT=null;$("#tm-go").textContent="Başlat";playTone(880,0.25);toast("Süre doldu")}},1000)}
};
$("#tm-rst").onclick=function(){clearInterval(tmT);tmT=null;tmSec=tmBase;$("#tm-read").textContent=fmtTm(tmSec);$("#tm-go").textContent="Başlat"};
initTabs();renderCities();setInterval(renderCities,1000);
`
  });

  // 5. Kestirme Stüdyo — Görsel Otomasyon Akışı
  reg("apple-shortcuts", {
    css: `.sc-card{border-radius:18px;padding:14px;color:#fff;display:flex;flex-direction:column;gap:8px;cursor:pointer;border:1px solid rgba(255,255,255,0.14);text-align:left;font:inherit;width:100%}.sc-step{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="sc-grid" class="ap-grid2"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Adım dizisi</h2>
    <label class="ap-label">Akış adı<input id="sc-name" class="ap-input" type="text" placeholder="Örn. Toplantı modu"></label>
    <div id="sc-steps" class="ap-col"></div>
    <button type="button" id="sc-create" class="ap-btn ap-btn-primary">Akışı kaydet</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-row"><h2 class="ap-h2">Çalıştırma günlüğü</h2><button type="button" id="sc-clr" class="ap-btn ap-btn-sm">Temizle</button></div>
  <div id="sc-log" class="ap-list"></div>
</section>`,
    js: `
var flows=[
  {id:1,name:"Sabah Başlangıcı",color:"#4f46e5",steps:["Hava durumunu al","Günün 3 görevini göster","Odak müziğini aç"]},
  {id:2,name:"Hızlı Toplantı",color:"#0284c7",steps:["Sessize al","Takvim bağlantısını aç","Not şablonu hazırla"]},
  {id:3,name:"Gün Sonu Özeti",color:"#0d9488",steps:["Açık işleri say","Yarına taşı","Rapor metni kopyala"]},
  {id:4,name:"Eve Dönüş",color:"#d97706",steps:["Salon ışıklarını aç","Termostatı 22°C yap","Kapı durumunu kontrol et"]}
];
var draftSteps=[{name:"Bildirimleri sessize al",on:true},{name:"Ekran parlaklığını %40 yap",on:true},{name:"Odak sayacını başlat",on:false}];
var logs=[];
function renderGrid(){
  $("#sc-grid").innerHTML=flows.map(function(f){
    return '<button type="button" class="sc-card" data-run="'+f.id+'" style="background:linear-gradient(145deg,'+f.color+',#181c28)"><strong>'+esc(f.name)+'</strong><span style="font-size:12px;opacity:.85">'+f.steps.length+' adım · Çalıştır</span></button>';
  }).join("");
  $$("[data-run]").forEach(function(b){b.onclick=function(){
    var f=flows.find(function(x){return x.id==b.dataset.run});if(!f)return;
    logs.unshift({name:f.name,detail:f.steps.join(" → "),time:"Az önce",count:f.steps.length});
    playTone(587,0.12,"triangle");toast(f.name+" tamamlandı");renderLog();
  }});
}
function renderBuilder(){
  $("#sc-steps").innerHTML=draftSteps.map(function(s,i){
    return '<div class="sc-step"><span>'+esc((i+1)+". "+s.name)+'</span><button type="button" class="ap-pill" data-st="'+i+'" aria-pressed="'+s.on+'">'+(s.on?"Açık":"Kapalı")+'</button></div>';
  }).join("");
  $$("[data-st]").forEach(function(b){b.onclick=function(){var i=+b.dataset.st;draftSteps[i].on=!draftSteps[i].on;renderBuilder()}});
}
function renderLog(){
  $("#sc-log").innerHTML=logs.length?logs.map(function(l){
    return '<div class="ap-item"><div><strong>'+esc(l.name)+'</strong><small>'+esc(l.detail)+'</small></div><span class="ap-badge">'+l.count+' adım</span></div>';
  }).join(""):'<p class="ap-empty">Henüz bir akış çalıştırılmadı.</p>';
}
$("#sc-create").onclick=function(){
  var n=($("#sc-name").value||"").trim(),act=draftSteps.filter(function(s){return s.on}).map(function(s){return s.name});
  if(!n||!act.length){toast("Akış adı ve en az 1 açık adım gerekli");return}
  flows.unshift({id:Date.now(),name:n,color:"#6366f1",steps:act});
  $("#sc-name").value="";toast("Yeni kestirme eklendi");renderGrid();$('[data-ap-tab="0"]').click();
};
$("#sc-clr").onclick=function(){logs=[];renderLog()};
initTabs();renderGrid();renderBuilder();renderLog();
`
  });

  // 6. DosyaKasa — Belge & Etiket Gezgini
  reg("apple-files", {
    css: `.fl-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.fl-card{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:4px}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-row"><span id="fl-path" class="ap-muted">Belgeler / Tümü</span><button type="button" id="fl-view" class="ap-btn ap-btn-sm">Izgara</button></div>
  <label class="ap-label">Dosya ara<input id="fl-q" class="ap-input" type="search" placeholder="Dosya adı veya tür"></label>
  <div id="fl-wrap" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div id="fl-tags" class="ap-row-wrap"></div>
  <div id="fl-tag-list" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Depolama alanı</h2>
    <div class="ap-kpi">34,2 GB <span class="ap-muted">/ 128 GB</span></div>
    <div class="ap-prog"><i style="width:27%"></i></div>
    <div class="ap-list">
      <div class="ap-item"><strong>PDF & Belgeler</strong><span>12,4 GB</span></div>
      <div class="ap-item"><strong>Tasarım Dosyaları</strong><span>14,8 GB</span></div>
      <div class="ap-item"><strong>Tablolar & Arşiv</strong><span>7,0 GB</span></div>
    </div>
  </div>
</section>`,
    js: `
var files=[
  {name:"Sozlesme-2026.pdf",type:"PDF",size:"2,4 MB",tag:"Önemli"},
  {name:"Butce-Tablosu.xlsx",type:"Tablo",size:"840 KB",tag:"Finans"},
  {name:"Marka-Rehberi.fig",type:"Tasarım",size:"18,2 MB",tag:"Tasarım"},
  {name:"Urun-Sunumu.key",type:"Sunum",size:"9,6 MB",tag:"Önemli"},
  {name:"Fatura-Aralik.pdf",type:"PDF",size:"420 KB",tag:"Finans"},
  {name:"Ikon-Seti.svg",type:"Tasarım",size:"310 KB",tag:"Tasarım"}
];
var gridMode=false,activeTag="Tümü";
function render(){
  var q=($("#fl-q").value||"").trim().toLocaleLowerCase("tr");
  var items=files.filter(function(f){return !q||(f.name+" "+f.type+" "+f.tag).toLocaleLowerCase("tr").indexOf(q)>=0});
  var w=$("#fl-wrap");
  w.className=gridMode?"fl-grid":"ap-list";
  w.innerHTML=items.length?items.map(function(f){
    return gridMode?'<div class="fl-card"><span class="ap-badge">'+esc(f.type)+'</span><strong>'+esc(f.name)+'</strong><small class="ap-muted">'+esc(f.size)+' · '+esc(f.tag)+'</small></div>'
    :'<div class="ap-item"><div><strong>'+esc(f.name)+'</strong><small>'+esc(f.type)+' · '+esc(f.size)+'</small></div><span class="ap-badge">'+esc(f.tag)+'</span></div>';
  }).join(""):'<p class="ap-empty">Dosya bulunamadı.</p>';
  var tags=["Tümü","Önemli","Finans","Tasarım"];
  $("#fl-tags").innerHTML=tags.map(function(t){return '<button type="button" class="ap-pill" data-ft="'+esc(t)+'" aria-pressed="'+(activeTag===t)+'">'+esc(t)+'</button>'}).join("");
  $$("[data-ft]").forEach(function(b){b.onclick=function(){activeTag=b.dataset.ft;render()}});
  var tl=files.filter(function(f){return activeTag==="Tümü"||f.tag===activeTag});
  $("#fl-tag-list").innerHTML=tl.map(function(f){return '<div class="ap-item"><div><strong>'+esc(f.name)+'</strong><small>'+esc(f.size)+'</small></div><span class="ap-badge">'+esc(f.tag)+'</span></div>'}).join("");
}
$("#fl-view").onclick=function(){gridMode=!gridMode;this.textContent=gridMode?"Liste":"Izgara";render()};
$("#fl-q").addEventListener("input",render);
initTabs();render();
`
  });

  // 7. ŞifreKasa Pro — Kriptografik Parola & Kasa
  reg("apple-passwords", {
    css: `.pw-out{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:17px;letter-spacing:0.04em;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;text-align:center;word-break:break-all}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="pw-vault" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Güçlü parola üretici</h2>
    <div id="pw-out" class="pw-out">—</div>
    <label class="ap-label">Uzunluk: <span id="pw-len-v">16</span><input id="pw-len" class="ap-range" type="range" min="8" max="28" value="16"></label>
    <div class="ap-row-wrap">
      <button type="button" id="pw-num" class="ap-pill" aria-pressed="true">Rakamlar</button>
      <button type="button" id="pw-sym" class="ap-pill" aria-pressed="true">Semboller</button>
    </div>
    <div class="ap-row"><span id="pw-str" class="ap-badge">Güçlü · 104 bit</span><button type="button" id="pw-gen" class="ap-btn ap-btn-primary">Yeniden üret</button></div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Güvenlik denetimi</h2>
    <div class="ap-kpi" id="pw-score">84 / 100</div>
    <div class="ap-prog"><i style="width:84%"></i></div>
    <div class="ap-item"><strong>Güçlü parolalar</strong><span>3 hesap</span></div>
    <div class="ap-item"><strong>Zayıf / Kısa uyarı</strong><span style="color:#ff9f0a">1 hesap</span></div>
    <p class="ap-muted">Bu şablon örnek verilerle çalışır; gerçek parola saklamaz.</p>
  </div>
</section>`,
    js: `
var vault=[
  {site:"E-posta Hesabı",user:"deniz@ornek.tr",pw:"Kx9#mP2!qR7vL4",ok:true,show:false},
  {site:"Bulut Depolama",user:"deniz.kaya",pw:"Tz4$wN8@bC1fH9",ok:true,show:false},
  {site:"Banka Mobil",user:"Müşteri #4821",pw:"Qv7%jD3&nM5pK2",ok:true,show:false},
  {site:"Eski Forum",user:"dkaya",pw:"deniz1234",ok:false,show:false}
];
var useNum=true,useSym=true;
function renderVault(){
  $("#pw-vault").innerHTML=vault.map(function(v,i){
    var masked=v.show?v.pw:"••••••••••••";
    return '<div class="ap-item"><div style="min-width:0"><strong>'+esc(v.site)+'</strong><small>'+esc(v.user)+' · <span style="font-family:monospace">'+esc(masked)+'</span></small></div><button type="button" class="ap-btn ap-btn-sm" data-pws="'+i+'">'+(v.show?"Gizle":"Göster")+'</button></div>';
  }).join("");
  $$("[data-pws]").forEach(function(b){b.onclick=function(){var i=+b.dataset.pws;vault[i].show=!vault[i].show;renderVault()}});
}
function genPw(){
  var len=+$("#pw-len").value||16;
  $("#pw-len-v").textContent=len;
  var chars="abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
  if(useNum)chars+="23456789";
  if(useSym)chars+="!@#$%&*+-=?";
  var out="",arr=new Uint32Array(len);
  try{crypto.getRandomValues(arr)}catch(e){for(var k=0;k<len;k++)arr[k]=Math.floor(Math.random()*100000)}
  for(var i=0;i<len;i++)out+=chars[arr[i]%chars.length];
  $("#pw-out").textContent=out;
  var bits=Math.round(len*Math.log2(chars.length));
  $("#pw-str").textContent=(bits>=80?"Çok güçlü":bits>=60?"Güçlü":"Orta")+" · "+bits+" bit";
}
$("#pw-len").oninput=genPw;
$("#pw-num").onclick=function(){useNum=!useNum;this.setAttribute("aria-pressed",String(useNum));genPw()};
$("#pw-sym").onclick=function(){useSym=!useSym;this.setAttribute("aria-pressed",String(useSym));genPw()};
$("#pw-gen").onclick=function(){genPw();toast("Yeni parola üretildi")};
initTabs();renderVault();genPw();
`
  });

  // 8. SprintAkış — Çevik Sprint & Kanban
  reg("apple-kanban", {
    css: `.kb-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:8px}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="kb-cols" class="ap-scroll-x" role="group" aria-label="Durum filtresi"></div>
  <div id="kb-board" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Yeni iş kartı</h2>
    <label class="ap-label">Görev başlığı<input id="kb-t" class="ap-input" type="text" placeholder="Örn. Bildirim sesi ayarı"></label>
    <label class="ap-label">Öncelik<select id="kb-p" class="ap-select"><option>Yüksek</option><option>Orta</option><option>Düşük</option></select></label>
    <button type="button" id="kb-add" class="ap-btn ap-btn-primary">Sırada sütununa ekle</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Sprint özeti</h2>
    <div id="kb-pct" class="ap-kpi">%0</div>
    <div class="ap-prog"><i id="kb-bar" style="width:0%"></i></div>
    <div id="kb-stats" class="ap-list"></div>
  </div>
</section>`,
    js: `
var cols=["Sırada","Yapılıyor","Tamamlandı"];
var items=[
  {id:1,title:"Ödeme ekranı mobil kontrol",pri:"Yüksek",col:1},
  {id:2,title:"Arama çubuğu kısayolu",pri:"Orta",col:0},
  {id:3,title:"Yeni ikon seti aktarımı",pri:"Düşük",col:2},
  {id:4,title:"Karanlık mod kontrast denetimi",pri:"Yüksek",col:2},
  {id:5,title:"Hızlı başlangıç rehberi",pri:"Orta",col:0}
];
var curCol=0,nextId=6;
function render(){
  $("#kb-cols").innerHTML=cols.map(function(c,i){
    var cnt=items.filter(function(x){return x.col===i}).length;
    return '<button type="button" class="ap-pill" data-kc="'+i+'" aria-pressed="'+(curCol===i)+'">'+esc(c)+' ('+cnt+')</button>';
  }).join("");
  $$("[data-kc]").forEach(function(b){b.onclick=function(){curCol=+b.dataset.kc;render()}});
  var list=items.filter(function(x){return x.col===curCol});
  $("#kb-board").innerHTML=list.length?list.map(function(x){
    return '<div class="kb-card"><div class="ap-row"><strong>'+esc(x.title)+'</strong><span class="ap-badge">'+esc(x.pri)+'</span></div><div class="ap-row-wrap">'+(x.col>0?'<button type="button" class="ap-btn ap-btn-sm" data-mv="-1:'+x.id+'">← Geri</button>':'')+(x.col<2?'<button type="button" class="ap-btn ap-btn-sm ap-btn-primary" data-mv="1:'+x.id+'">İlerlet →</button>':'')+'</div></div>';
  }).join(""):'<p class="ap-empty">Bu sütunda kart yok.</p>';
  $$("[data-mv]").forEach(function(b){b.onclick=function(){
    var parts=b.dataset.mv.split(":"),dir=+parts[0],id=+parts[1];
    var it=items.find(function(x){return x.id===id});if(it){it.col=Math.max(0,Math.min(2,it.col+dir));toast("Kart taşındı");render()}
  }});
  var done=items.filter(function(x){return x.col===2}).length;
  var pct=items.length?Math.round(done/items.length*100):0;
  $("#kb-pct").textContent="%"+pct;$("#kb-bar").style.width=pct+"%";
  $("#kb-stats").innerHTML=cols.map(function(c,i){return '<div class="ap-item"><strong>'+esc(c)+'</strong><span>'+items.filter(function(x){return x.col===i}).length+' kart</span></div>'}).join("");
}
$("#kb-add").onclick=function(){
  var t=($("#kb-t").value||"").trim();if(!t){toast("Görev başlığı yaz");return}
  items.unshift({id:nextId++,title:t,pri:$("#kb-p").value,col:0});
  $("#kb-t").value="";curCol=0;toast("Kart eklendi");render();$('[data-ap-tab="0"]').click();
};
initTabs();render();
`
  });

  // 9. ToplantıDeşifre — Sesli Deşifre & Eylem
  reg("apple-transcript", {
    css: `.tr-mark{background:rgba(37,99,235,0.2);border-radius:4px;padding:0 2px}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <label class="ap-label">Dökümde ara<input id="tr-q" class="ap-input" type="search" placeholder="Örn. bütçe, tasarım, cuma"></label>
  <div id="tr-spk" class="ap-scroll-x"></div>
  <div id="tr-list" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-row"><h2 class="ap-h2">Eylem maddeleri</h2><span id="tr-ac-cnt" class="ap-badge">0</span></div>
  <div id="tr-actions" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Toplantı özeti</h2>
    <p>Yeni mobil arayüz testleri bu hafta tamamlanıyor. Pazarlama bütçesi tasarım onayı sonrası Cuma günü netleşecek.</p>
    <div class="ap-divider"></div>
    <div class="ap-item"><strong>Süre</strong><span>38 dakika</span></div>
    <div class="ap-item"><strong>Konuşmacı</strong><span>3 kişi</span></div>
  </div>
</section>`,
    js: `
var lines=[
  {id:1,spk:"Selin",t:"02:14",text:"Yeni mobil ana sayfanın tasarım onayını Çarşamba günü kapatabiliriz."},
  {id:2,spk:"Mert",t:"05:40",text:"Performans testleri temiz çıktı, Cuma gününe kadar yayın paketini hazırlayacağım."},
  {id:3,spk:"Ece",t:"09:05",text:"Bütçe dağılımını finans ekibiyle paylaşıp ilk raporu Pazartesi göndereceğim."},
  {id:4,spk:"Selin",t:"12:30",text:"Kullanıcı görüşmelerinde arama çubuğunun daha belirgin olması istendi."}
];
var spkFilter="Tümü",actions=[];
function render(){
  var spks=["Tümü","Selin","Mert","Ece"];
  $("#tr-spk").innerHTML=spks.map(function(s){return '<button type="button" class="ap-pill" data-sp="'+esc(s)+'" aria-pressed="'+(spkFilter===s)+'">'+esc(s)+'</button>'}).join("");
  $$("[data-sp]").forEach(function(b){b.onclick=function(){spkFilter=b.dataset.sp;render()}});
  var q=($("#tr-q").value||"").trim().toLocaleLowerCase("tr");
  var vis=lines.filter(function(l){return(spkFilter==="Tümü"||l.spk===spkFilter)&&(!q||l.text.toLocaleLowerCase("tr").indexOf(q)>=0)});
  $("#tr-list").innerHTML=vis.length?vis.map(function(l){
    var body=esc(l.text);
    if(q){var lo=l.text.toLocaleLowerCase("tr"),idx=lo.indexOf(q);if(idx>=0)body=esc(l.text.slice(0,idx))+'<span class="tr-mark">'+esc(l.text.slice(idx,idx+q.length))+'</span>'+esc(l.text.slice(idx+q.length))}
    var has=actions.indexOf(l.id)>=0;
    return '<div class="ap-card ap-col"><div class="ap-row"><strong style="font-size:13px">'+esc(l.spk)+' · '+esc(l.t)+'</strong><button type="button" class="ap-btn ap-btn-sm" data-act="'+l.id+'">'+(has?"Eklendi":"Eylem yap")+'</button></div><p>'+body+'</p></div>';
  }).join(""):'<p class="ap-empty">Eşleşen satır bulunamadı.</p>';
  $$("[data-act]").forEach(function(b){b.onclick=function(){var id=+b.dataset.act;if(actions.indexOf(id)<0){actions.push(id);toast("Eylem maddelerine eklendi");render()}}});
  $("#tr-ac-cnt").textContent=actions.length;
  $("#tr-actions").innerHTML=actions.length?actions.map(function(id){var l=lines.find(function(x){return x.id===id});return '<div class="ap-item"><div><strong>'+esc(l.text)+'</strong><small>'+esc(l.spk)+'</small></div><button type="button" class="ap-btn ap-btn-sm" data-rmac="'+id+'">Kaldır</button></div>'}).join(""):'<p class="ap-empty">Döküm sekmesinden satır seçerek eylem maddesi ekle.</p>';
  $$("[data-rmac]").forEach(function(b){b.onclick=function(){actions=actions.filter(function(x){return x!==+b.dataset.rmac});render()}});
}
$("#tr-q").addEventListener("input",render);
initTabs();render();
`
  });

  // 10. OdakZamanı — Pomodoro & Ortam Sesi
  reg("apple-pomodoro", {
    css: `.pm-ring{width:200px;height:200px;margin:10px auto;border-radius:50%;display:grid;place-items:center;background:conic-gradient(var(--accent) var(--p,100%),var(--line) 0)}.pm-ring>div{width:172px;height:172px;border-radius:50%;background:var(--surface);display:flex;flex-direction:column;align-items:center;justify-content:center}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col" style="align-items:center">
    <div class="ap-row-wrap">
      <button type="button" class="ap-pill" data-pm="1500" aria-pressed="true">Odak 25 dk</button>
      <button type="button" class="ap-pill" data-pm="300" aria-pressed="false">Mola 5 dk</button>
      <button type="button" class="ap-pill" data-pm="900" aria-pressed="false">Uzun 15 dk</button>
    </div>
    <div id="pm-ring" class="pm-ring" style="--p:100%"><div><strong id="pm-time" class="ap-kpi" style="font-size:38px">25:00</strong><span id="pm-mode" class="ap-muted">Odaklanma</span></div></div>
    <div class="ap-grid2" style="width:100%"><button type="button" id="pm-go" class="ap-btn ap-btn-primary">Başlat</button><button type="button" id="pm-rst" class="ap-btn">Sıfırla</button></div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Ortam sesleri (Web Audio)</h2>
    <div class="ap-grid2">
      <button type="button" class="ap-btn" data-snd="off" aria-pressed="true">Sessiz</button>
      <button type="button" class="ap-btn" data-snd="rain" aria-pressed="false">Yağmur tonu</button>
      <button type="button" class="ap-btn" data-snd="hum" aria-pressed="false">Derin odak</button>
      <button type="button" class="ap-btn" data-snd="wind" aria-pressed="false">Yumuşak esinti</button>
    </div>
    <label class="ap-label">Ses seviyesi<input id="pm-vol" class="ap-range" type="range" min="1" max="100" value="35"></label>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Günlük seanslar</h2>
    <div id="pm-cnt" class="ap-kpi">2 seans</div>
    <p class="ap-muted">Toplam odaklanma süresi: <span id="pm-tot">50 dk</span></p>
  </div>
  <div id="pm-hist" class="ap-list"></div>
</section>`,
    js: `
var base=1500,left=1500,timer=null,sessions=[{label:"Sabah odak bloğu",min:25},{label:"Tasarım gözden geçirme",min:25}];
function fmt(s){return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")}
function draw(){
  $("#pm-time").textContent=fmt(left);
  $("#pm-ring").style.setProperty("--p",Math.round(left/base*100)+"%");
  $("#pm-cnt").textContent=sessions.length+" seans";
  var tot=sessions.reduce(function(a,x){return a+x.min},0);
  $("#pm-tot").textContent=tot+" dk";
  $("#pm-hist").innerHTML=sessions.map(function(x){return '<div class="ap-item"><strong>'+esc(x.label)+'</strong><span class="ap-badge">'+x.min+' dk</span></div>'}).join("");
}
$$("[data-pm]").forEach(function(b){b.onclick=function(){
  clearInterval(timer);timer=null;base=+b.dataset.pm;left=base;
  $$("[data-pm]").forEach(function(x){x.setAttribute("aria-pressed",String(x===b))});
  $("#pm-mode").textContent=base===1500?"Odaklanma":"Mola";$("#pm-go").textContent="Başlat";draw();
}});
$("#pm-go").onclick=function(){
  if(timer){clearInterval(timer);timer=null;this.textContent="Devam Et"}
  else{this.textContent="Durdur";timer=setInterval(function(){
    if(left>0){left--;draw()}
    else{clearInterval(timer);timer=null;$("#pm-go").textContent="Başlat";sessions.unshift({label:"Tamamlanan seans",min:Math.round(base/60)});playTone(523,0.3);toast("Seans tamamlandı");draw()}
  },1000)}
};
$("#pm-rst").onclick=function(){clearInterval(timer);timer=null;left=base;$("#pm-go").textContent="Başlat";draw()};
$$("[data-snd]").forEach(function(b){b.onclick=function(){
  $$("[data-snd]").forEach(function(x){x.setAttribute("aria-pressed",String(x===b))});
  var k=b.dataset.snd;
  if(k!=="off"){var f=k==="rain"?220:k==="hum"?146:330;playTone(f,0.35,"sine",(+$("#pm-vol").value||35)/600);toast(b.textContent+" önizleniyor")}
  else toast("Ortam sesi kapatıldı");
}});
initTabs();draw();
`
  });
})(typeof window !== "undefined" ? window : globalThis);
