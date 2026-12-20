/* Gitmapp Apple 50 — Bölüm 5 (41–50): Seyahat, Doğa, Akıllı Ev ve Eğitim */
(function (root) {
  "use strict";
  const reg = root.GitmappApple50 && root.GitmappApple50.register;
  if (!reg) return;

  // 41. HavaRadar — Çok Şehirli Hava & Saatlik Eğri
  reg("apple-weather", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="wt-cities" class="ap-scroll-x"></div>
  <div class="ap-card ap-col" style="align-items:center;text-align:center">
    <strong id="wt-name" class="ap-h2">İstanbul</strong>
    <div id="wt-temp" class="ap-kpi" style="font-size:52px">14°</div>
    <span id="wt-desc" class="ap-muted">Parçalı bulutlu · Hissedilen 13°</span>
  </div>
  <div class="ap-grid3">
    <div class="ap-card-soft"><small class="ap-muted">Rüzgâr</small><strong id="wt-wind">18 km/s</strong></div>
    <div class="ap-card-soft"><small class="ap-muted">Nem</small><strong id="wt-hum">%68</strong></div>
    <div class="ap-card-soft"><small class="ap-muted">UV</small><strong id="wt-uv">2 · Düşük</strong></div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">Saatlik sıcaklık eğrisi</h2><div id="wt-svg"></div></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div id="wt-days" class="ap-list"></div>
</section>`,
    js: `
var cities=[
  {n:"İstanbul",t:14,d:"Parçalı bulutlu · Hissedilen 13°",w:"18 km/s",h:"%68",uv:"2 · Düşük",hrs:[12,13,14,15,14,12,11],days:[["Bugün",10,15],["Pzt",9,14],["Sal",11,16],["Çar",12,17],["Per",10,14]]},
  {n:"İzmir",t:19,d:"Açık ve güneşli · Hissedilen 19°",w:"14 km/s",h:"%54",uv:"4 · Orta",hrs:[15,17,19,20,19,17,15],days:[["Bugün",13,20],["Pzt",14,21],["Sal",13,19],["Çar",12,18],["Per",14,20]]},
  {n:"Ankara",t:7,d:"Serin ve açık · Hissedilen 5°",w:"12 km/s",h:"%48",uv:"3 · Orta",hrs:[3,5,7,8,7,4,2],days:[["Bugün",1,8],["Pzt",0,7],["Sal",2,9],["Çar",1,8],["Per",-1,6]]},
  {n:"Antalya",t:21,d:"Ilık ve güneşli · Hissedilen 21°",w:"10 km/s",h:"%60",uv:"5 · Orta",hrs:[17,19,21,22,20,18,16],days:[["Bugün",15,22],["Pzt",15,23],["Sal",14,21],["Çar",15,22],["Per",14,20]]}
];
var cur=0;
function render(){
  $("#wt-cities").innerHTML=cities.map(function(c,i){return '<button type="button" class="ap-pill" data-wc="'+i+'" aria-pressed="'+(cur===i)+'">'+c.n+'</button>'}).join("");
  $$("[data-wc]").forEach(function(b){b.onclick=function(){cur=+b.dataset.wc;render()}});
  var c=cities[cur];
  $("#wt-name").textContent=c.n;$("#wt-temp").textContent=c.t+"°";$("#wt-desc").textContent=c.d;
  $("#wt-wind").textContent=c.w;$("#wt-hum").textContent=c.h;$("#wt-uv").textContent=c.uv;
  var mn=Math.min.apply(null,c.hrs)-2,mx=Math.max.apply(null,c.hrs)+2;
  var pts=c.hrs.map(function(v,i){return (18+i*42)+","+(96-(v-mn)/(mx-mn)*72)}).join(" ");
  $("#wt-svg").innerHTML='<svg viewBox="0 0 292 118" style="width:100%"><polyline points="'+pts+'" fill="none" stroke="var(--accent)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>'+c.hrs.map(function(v,i){return '<text x="'+(18+i*42)+'" y="112" text-anchor="middle" fill="var(--muted)" font-size="10">'+v+'°</text>'}).join("")+'</svg>';
  $("#wt-days").innerHTML=c.days.map(function(d){return '<div class="ap-item"><strong>'+d[0]+'</strong><span class="ap-badge">'+d[1]+'° / '+d[2]+'°</span></div>'}).join("");
}
initTabs();render();
`
  });

  // 42. KentRota Harita — Çoklu Ulaşım & SVG Rota
  reg("apple-maps", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col">
    <div id="mp-svg"></div>
    <div class="ap-grid2">
      <label class="ap-label">Başlangıç<select id="mp-a" class="ap-select"><option>Kadıköy</option><option>Moda</option><option>Üsküdar</option></select></label>
      <label class="ap-label">Varış<select id="mp-b" class="ap-select"><option>Beşiktaş</option><option>Karaköy</option><option>Taksim</option></select></label>
    </div>
  </div>
  <div id="mp-modes" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">Karşılaştırma</h2><div id="mp-cmp" class="ap-list"></div></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-list">
    <div class="ap-item"><div><strong>Ev → Ofis</strong><small>Metro · 24 dk</small></div><span class="ap-badge">Kayıtlı</span></div>
    <div class="ap-item"><div><strong>Moda Sahil Yürüyüşü</strong><small>Yürüyüş · 38 dk</small></div><span class="ap-badge">Favori</span></div>
  </div>
</section>`,
    js: `
function render(){
  var a=$("#mp-a").value,b=$("#mp-b").value;
  var dist=a==="Moda"?6.4:a==="Üsküdar"?4.8:5.6;if(b==="Taksim")dist+=2.2;
  $("#mp-svg").innerHTML='<svg viewBox="0 0 320 120" style="width:100%;background:var(--card);border-radius:12px"><path d="M26 88 Q110 28 190 70 T294 34" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round"/><circle cx="26" cy="88" r="8" fill="var(--accent2)"/><circle cx="294" cy="34" r="8" fill="var(--accent)"/><text x="26" y="109" fill="var(--ink)" font-size="11" font-weight="700">'+esc(a)+'</text><text x="294" y="20" text-anchor="end" fill="var(--ink)" font-size="11" font-weight="700">'+esc(b)+'</text></svg>';
  var modes=[["Metro / Vapur",Math.round(dist*4),"0,2 kg CO₂"],["Bisiklet",Math.round(dist*5.2),"0 kg CO₂"],["Yürüyüş",Math.round(dist*12),"0 kg CO₂"],["Araç",Math.round(dist*3.6+8),(dist*0.18).toFixed(1)+" kg CO₂"]];
  $("#mp-modes").innerHTML=modes.map(function(m){return '<div class="ap-item"><div><strong>'+m[0]+'</strong><small>'+dist.toFixed(1)+' km · '+m[2]+'</small></div><span class="ap-badge">'+m[1]+' dk</span></div>'}).join("");
  $("#mp-cmp").innerHTML=modes.map(function(m){return '<div class="ap-item"><strong>'+m[0]+'</strong><span>'+m[1]+' dk · '+m[2]+'</span></div>'}).join("");
}
$("#mp-a").onchange=render;$("#mp-b").onchange=render;
initTabs();render();
`
  });

  // 43. UçuşPanosu — Uçuş Takibi & Biniş Kartı
  reg("apple-flight", {
    css: `.fl-seat{min-height:38px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:inherit;font-size:12px;font-weight:700;cursor:pointer}.fl-seat[aria-pressed="true"]{background:var(--accent);color:var(--on-accent);border-color:transparent}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col">
    <div class="ap-row"><span class="ap-badge">Zamanında</span><strong class="ap-muted">TK 2314</strong></div>
    <div class="ap-row"><div class="ap-kpi" style="font-size:28px">IST</div><span class="ap-muted">——— 1sa 10dk ———</span><div class="ap-kpi" style="font-size:28px">ADB</div></div>
    <div class="ap-prog"><i style="width:65%"></i></div>
    <div class="ap-grid3">
      <div class="ap-card-soft"><small class="ap-muted">Kalkış</small><strong>08:15</strong></div>
      <div class="ap-card-soft"><small class="ap-muted">Kapı</small><strong>B14</strong></div>
      <div class="ap-card-soft"><small class="ap-muted">Koltuk</small><strong id="fl-cur-seat">12A</strong></div>
    </div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">Koltuk seçimi</h2><div id="fl-seats" class="ap-grid3"></div></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <span class="ap-badge" style="align-self:flex-start">Biniş Kartı</span>
    <h2 class="ap-h2">IST → ADB · Kapı B14</h2>
    <div class="ap-item"><strong>Yolcu</strong><span>Deniz Kaya</span></div>
    <div class="ap-item"><strong>Koltuk</strong><strong id="fl-bp-seat">12A</strong></div>
    <div style="height:36px;border-radius:8px;background:repeating-linear-gradient(90deg,var(--ink) 0 2px,transparent 2px 5px,var(--ink) 5px 7px,transparent 7px 11px)" aria-hidden="true"></div>
  </div>
</section>`,
    js: `
var seats=["12A","12B","12C","13A","13B","13C","14A","14B","14C"],sel="12A";
function render(){
  $("#fl-cur-seat").textContent=sel;$("#fl-bp-seat").textContent=sel;
  $("#fl-seats").innerHTML=seats.map(function(s){return '<button type="button" class="fl-seat" data-st="'+s+'" aria-pressed="'+(sel===s)+'">'+s+'</button>'}).join("");
  $$("[data-st]").forEach(function(b){b.onclick=function(){sel=b.dataset.st;toast("Koltuk "+sel+" seçildi");render()}});
}
initTabs();render();
`
  });

  // 44. Şarj & Otopark — EV Şarj & Otopark Sayacı
  reg("apple-evpark", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-list">
    <div class="ap-item"><div><strong>Moda Sahil DC 120 kW</strong><small>0,8 km · 2/4 boş</small></div><span class="ap-badge">Müsait</span></div>
    <div class="ap-item"><div><strong>Kalamış Marina AC 22 kW</strong><small>1,4 km · 4/6 boş</small></div><span class="ap-badge">Müsait</span></div>
    <div class="ap-item"><div><strong>Söğütlüçeşme Hızlı DC</strong><small>2,1 km · 0/2 boş</small></div><span class="ap-badge">Dolu</span></div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Şarj süresi & maliyet</h2>
    <label class="ap-label">Mevcut şarj: %<span id="ev-a-v">25</span><input id="ev-a" class="ap-range" type="range" min="5" max="80" value="25"></label>
    <label class="ap-label">Hedef şarj: %<span id="ev-b-v">80</span><input id="ev-b" class="ap-range" type="range" min="30" max="100" value="80"></label>
    <div class="ap-grid2">
      <div class="ap-card-soft"><small class="ap-muted">Tahmini süre</small><strong id="ev-time" class="ap-h2">28 dk</strong></div>
      <div class="ap-card-soft"><small class="ap-muted">Maliyet</small><strong id="ev-cost" class="ap-h2">₺320</strong></div>
    </div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col" style="align-items:center">
    <span class="ap-muted">Park süresi sayacı</span>
    <div id="pk-tm" class="ap-kpi">00:00</div>
    <label class="ap-label" style="width:100%">Park konumu notu<input id="pk-note" class="ap-input" type="text" placeholder="Örn. B2 Katı · Kolon C4"></label>
    <button type="button" id="pk-go" class="ap-btn ap-btn-primary" style="width:100%">Park sayacını başlat</button>
  </div>
</section>`,
    js: `
function calc(){
  var a=+$("#ev-a").value||25,b=Math.max(a+5,+$("#ev-b").value||80);
  $("#ev-a-v").textContent=a;$("#ev-b-v").textContent=b;
  var kwh=(b-a)*0.64;
  $("#ev-time").textContent=Math.round(kwh/1.2)+" dk";
  $("#ev-cost").textContent=fmtTRY(kwh*8.9);
}
$("#ev-a").oninput=calc;$("#ev-b").oninput=calc;
var pt=null,sec=0;
$("#pk-go").onclick=function(){if(pt){clearInterval(pt);pt=null;this.textContent="Devam et"}else{this.textContent="Durdur";pt=setInterval(function(){sec++;$("#pk-tm").textContent=String(Math.floor(sec/60)).padStart(2,"0")+":"+String(sec%60).padStart(2,"0")},1000)}};
initTabs();calc();
`
  });

  // 45. AkıllıEv Hub — Oda Kontrol & Sahneler
  reg("apple-homekit", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-grid2">
    <button type="button" class="ap-card-soft" data-scn="100,22" style="text-align:left;cursor:pointer"><strong>Günaydın</strong><small class="ap-muted" style="display:block">Aydınlık · 22°C</small></button>
    <button type="button" class="ap-card-soft" data-scn="25,21" style="text-align:left;cursor:pointer"><strong>Film Akşamı</strong><small class="ap-muted" style="display:block">Loş ışık · 21°C</small></button>
    <button type="button" class="ap-card-soft" data-scn="80,20" style="text-align:left;cursor:pointer"><strong>Çalışma</strong><small class="ap-muted" style="display:block">Odak · 20°C</small></button>
    <button type="button" class="ap-card-soft" data-scn="0,19" style="text-align:left;cursor:pointer"><strong>Uyku</strong><small class="ap-muted" style="display:block">Kapalı · 19°C</small></button>
  </div>
  <div class="ap-card ap-col">
    <div class="ap-row"><strong>Termostat</strong><div class="ap-row-wrap"><button type="button" id="hm-dn" class="ap-btn ap-btn-sm">−</button><strong id="hm-tmp" class="ap-h2">22°C</strong><button type="button" id="hm-up" class="ap-btn ap-btn-sm">+</button></div></div>
    <span class="ap-muted">Anlık toplam tüketim: <strong id="hm-kw">1,4 kW</strong></span>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div id="hm-rooms" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">Haftalık tüketim (kWh)</h2><div style="display:flex;align-items:flex-end;gap:6px;height:130px" aria-hidden="true">${[48,62,40,74,58,86,52].map(h=>`<i style="flex:1;height:${h}%;background:var(--accent);border-radius:6px"></i>`).join("")}</div></div>
</section>`,
    js: `
var temp=22,rooms=[{n:"Salon",on:true,br:80},{n:"Çalışma Odası",on:true,br:65},{n:"Mutfak",on:false,br:0},{n:"Yatak Odası",on:false,br:0}];
function render(){
  $("#hm-tmp").textContent=temp+"°C";
  var kw=0.6+rooms.reduce(function(a,r){return a+(r.on?r.br/100*0.35:0)},0);
  $("#hm-kw").textContent=kw.toFixed(1).replace(".",",")+" kW";
  $("#hm-rooms").innerHTML=rooms.map(function(r,i){return '<div class="ap-card ap-col"><div class="ap-row"><strong>'+esc(r.n)+'</strong><button type="button" class="ap-pill" data-rm="'+i+'" aria-pressed="'+r.on+'">'+(r.on?"Açık":"Kapalı")+'</button></div><input class="ap-range" type="range" min="0" max="100" value="'+r.br+'" data-rb="'+i+'" aria-label="'+esc(r.n)+' parlaklık"></div>'}).join("");
  $$("[data-rm]").forEach(function(b){b.onclick=function(){var i=+b.dataset.rm;rooms[i].on=!rooms[i].on;rooms[i].br=rooms[i].on?70:0;render()}});
  $$("[data-rb]").forEach(function(inp){inp.oninput=function(){var i=+inp.dataset.rb;rooms[i].br=+inp.value;rooms[i].on=rooms[i].br>0;render()}});
}
$$("[data-scn]").forEach(function(b){b.onclick=function(){var p=b.dataset.scn.split(",");var br=+p[0];temp=+p[1];rooms.forEach(function(r){r.br=br;r.on=br>0});toast(b.querySelector("strong").textContent+" sahnesi aktif");render()}});
$("#hm-dn").onclick=function(){temp=Math.max(16,temp-1);render()};
$("#hm-up").onclick=function(){temp=Math.min(28,temp+1);render()};
initTabs();render();
`
  });

  // 46. ÇeviriAsistan — 5 Dilli Sözlük & İfade
  reg("apple-translate", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col">
    <div class="ap-row"><select id="tl-lang" class="ap-select" aria-label="Hedef dil"><option value="en">İngilizce</option><option value="de">Almanca</option><option value="fr">Fransızca</option><option value="es">İspanyolca</option></select></div>
    <label class="ap-label">Türkçe ifade seç<select id="tl-phr" class="ap-select"></select></label>
    <div id="tl-out" class="ap-card-soft"><strong id="tl-res" class="ap-h2" style="font-size:20px">Hello, how are you?</strong><small id="tl-pro" class="ap-muted" style="display:block;margin-top:4px"></small></div>
    <button type="button" id="tl-fav" class="ap-btn ap-btn-primary">Favoriye kaydet</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div id="tl-guide" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div id="tl-favs" class="ap-list"></div>
</section>`,
    js: `
var dict=[
  {tr:"Merhaba, nasılsınız?",en:"Hello, how are you?",de:"Hallo, wie geht es Ihnen?",fr:"Bonjour, comment allez-vous ?",es:"Hola, ¿cómo está?"},
  {tr:"Hesabı alabilir miyim?",en:"Could I have the bill?",de:"Die Rechnung, bitte.",fr:"L'addition, s'il vous plaît.",es:"La cuenta, por favor."},
  {tr:"Havaalanına nasıl giderim?",en:"How do I get to the airport?",de:"Wie komme ich zum Flughafen?",fr:"Comment aller à l'aéroport ?",es:"¿Cómo llego al aeropuerto?"},
  {tr:"Teşekkür ederim, harikaydı.",en:"Thank you, it was wonderful.",de:"Vielen Dank, es war wunderbar.",fr:"Merci, c'était merveilleux.",es:"Gracias, fue maravilloso."}
];
var favs=[];
$("#tl-phr").innerHTML=dict.map(function(d,i){return '<option value="'+i+'">'+esc(d.tr)+'</option>'}).join("");
function render(){
  var lang=$("#tl-lang").value,i=+$("#tl-phr").value||0,d=dict[i];
  $("#tl-res").textContent=d[lang];$("#tl-pro").textContent=d.tr;
  $("#tl-guide").innerHTML=dict.map(function(x){return '<div class="ap-item"><div><strong>'+esc(x.tr)+'</strong><small>'+esc(x[lang])+'</small></div></div>'}).join("");
  $("#tl-favs").innerHTML=favs.length?favs.map(function(f){return '<div class="ap-item"><strong>'+esc(f)+'</strong></div>'}).join(""):'<p class="ap-empty">Henüz favori ifade yok.</p>';
}
$("#tl-lang").onchange=render;$("#tl-phr").onchange=render;
$("#tl-fav").onclick=function(){var t=$("#tl-res").textContent;if(favs.indexOf(t)<0){favs.unshift(t);toast("Favorilere eklendi");render()}};
initTabs();render();
`
  });

  // 47. KartTekrar SRS — 3D Çevirme & Aralıklı Tekrar
  reg("apple-flashcards", {
    css: `.fc-box{min-height:176px;border-radius:20px;background:linear-gradient(145deg,var(--card),var(--surface));border:1px solid var(--line);display:grid;place-items:center;text-align:center;padding:20px;cursor:pointer;font:inherit;color:var(--ink);width:100%}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-row"><span id="fc-cnt" class="ap-muted">Kart 1 / 4</span><span id="fc-int" class="ap-badge">Aralık: 1 gün</span></div>
  <button type="button" id="fc-card" class="fc-box"><strong id="fc-txt" style="font-size:22px">Serendipity</strong></button>
  <div class="ap-grid3">
    <button type="button" class="ap-btn" data-rate="1">Zor</button>
    <button type="button" class="ap-btn" data-rate="2">İyi</button>
    <button type="button" class="ap-btn ap-btn-primary" data-rate="3">Kolay</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div id="fc-deck" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Yeni kart ekle</h2>
    <label class="ap-label">Ön yüz<input id="fc-f" class="ap-input" type="text" placeholder="Kavram"></label>
    <label class="ap-label">Arka yüz<input id="fc-b" class="ap-input" type="text" placeholder="Açıklama"></label>
    <button type="button" id="fc-add" class="ap-btn ap-btn-primary">Desteye ekle</button>
  </div>
</section>`,
    js: `
var cards=[
  {f:"Serendipity",b:"Beklenmedik güzel tesadüf",d:1},
  {f:"Resilience",b:"Zorluklara karşı esneklik ve dayanıklılık",d:2},
  {f:"Hierarchy",b:"Görsel önem sıralaması",d:1},
  {f:"Clarity",b:"Yalınlık ve anlaşılırlık",d:3}
];
var idx=0,flip=false;
function render(){
  var c=cards[idx];
  $("#fc-cnt").textContent="Kart "+(idx+1)+" / "+cards.length;
  $("#fc-int").textContent="Aralık: "+c.d+" gün";
  $("#fc-txt").textContent=flip?c.b:c.f;
  $("#fc-deck").innerHTML=cards.map(function(x){return '<div class="ap-item"><div><strong>'+esc(x.f)+'</strong><small>'+esc(x.b)+'</small></div><span class="ap-badge">'+x.d+'g</span></div>'}).join("");
}
$("#fc-card").onclick=function(){flip=!flip;render()};
$$("[data-rate]").forEach(function(b){b.onclick=function(){
  var r=+b.dataset.rate;cards[idx].d=r===1?1:r===2?Math.max(2,cards[idx].d*2):cards[idx].d*3;
  flip=false;idx=(idx+1)%cards.length;toast("Sonraki tekrar planlandı");render();
}});
$("#fc-add").onclick=function(){var f=($("#fc-f").value||"").trim(),b=($("#fc-b").value||"").trim();if(!f||!b)return;cards.push({f:f,b:b,d:1});$("#fc-f").value="";$("#fc-b").value="";toast("Kart eklendi");render()};
initTabs();render();
`
  });

  // 48. Gökyüzü Atlası — Takımyıldız & Ay Evresi
  reg("apple-sky", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col">
    <svg viewBox="0 0 320 180" style="width:100%;background:#050914;border-radius:14px" role="img" aria-label="Takımyıldız haritası">
      <line x1="64" y1="120" x2="112" y2="82" stroke="#a5b4fc" stroke-width="1.5"/>
      <line x1="112" y1="82" x2="174" y2="96" stroke="#a5b4fc" stroke-width="1.5"/>
      <line x1="174" y1="96" x2="226" y2="54" stroke="#a5b4fc" stroke-width="1.5"/>
      <line x1="226" y1="54" x2="264" y2="84" stroke="#a5b4fc" stroke-width="1.5"/>
      <circle cx="64" cy="120" r="4" fill="#fcd34d"/><circle cx="112" cy="82" r="5" fill="#fff"/>
      <circle cx="174" cy="96" r="4" fill="#a5b4fc"/><circle cx="226" cy="54" r="5" fill="#fcd34d"/><circle cx="264" cy="84" r="3.5" fill="#fff"/>
      <circle cx="42" cy="40" r="1.5" fill="#fff" opacity=".6"/><circle cx="145" cy="36" r="1.3" fill="#fff" opacity=".7"/><circle cx="282" cy="144" r="1.6" fill="#fff" opacity=".5"/>
    </svg>
    <div id="sk-btns" class="ap-row-wrap"></div>
    <p id="sk-info" class="ap-muted">Büyük Ayı — Kuzey yarımkürede yıl boyu kolayca gözlemlenebilir.</p>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col" style="align-items:center">
    <h2 class="ap-h2">Ay evresi simülatörü</h2>
    <div id="sk-moon"></div>
    <label class="ap-label" style="width:100%">Ay günü: <span id="sk-day-v">15</span> / 29<input id="sk-day" class="ap-range" type="range" min="1" max="29" value="15"></label>
    <span id="sk-phase" class="ap-badge">Dolunay</span>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-list">
    <div class="ap-item"><strong>Görünürlük</strong><span class="ap-badge">İyi (%84)</span></div>
    <div class="ap-item"><strong>En iyi saat</strong><span>21:30 – 00:45</span></div>
    <div class="ap-item"><strong>Işık kirliliği</strong><span>Düşük (Kırsal)</span></div>
  </div>
</section>`,
    js: `
var stars=[
  ["Büyük Ayı","Kuzey yarımkürede yıl boyu kolayca gözlemlenebilir."],
  ["Avcı (Orion)","Kış gökyüzünün en parlak kuşağını oluşturan üç yıldızı içerir."],
  ["Kassiopeia","W biçimli yapısıyla kuzey ufkunda rahatça ayırt edilir."]
];
$("#sk-btns").innerHTML=stars.map(function(s,i){return '<button type="button" class="ap-pill" data-sk="'+i+'" aria-pressed="'+(i===0)+'">'+s[0]+'</button>'}).join("");
$$("[data-sk]").forEach(function(b){b.onclick=function(){var i=+b.dataset.sk;$("#sk-info").textContent=stars[i][0]+" — "+stars[i][1];$$("[data-sk]").forEach(function(x){x.setAttribute("aria-pressed",String(x===b))})}});
function moon(){
  var d=+$("#sk-day").value||15;$("#sk-day-v").textContent=d;
  var phase=d<3?"Yeni Ay":d<11?"İlk Dördün":d<18?"Dolunay":d<26?"Son Dördün":"Hilal";
  $("#sk-phase").textContent=phase;
  var off=Math.round((d-15)*4.6);
  $("#sk-moon").innerHTML='<svg viewBox="0 0 120 120" width="120" height="120"><circle cx="60" cy="60" r="42" fill="#fcd34d"/><circle cx="'+(60+off)+'" cy="60" r="40" fill="#0e1526"/></svg>';
}
$("#sk-day").oninput=moon;
initTabs();moon();
`
  });

  // 49. Gelgit & Rüzgâr — Denizcilik Gelgit & Beaufort
  reg("apple-tide", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col">
    <div class="ap-row"><strong id="td-loc" class="ap-h2">Bodrum Marina</strong><span id="td-h" class="ap-badge">1.4 m</span></div>
    <svg viewBox="0 0 300 110" style="width:100%" role="img" aria-label="24 saatlik gelgit eğrisi">
      <path d="M0 78 Q38 22 75 56 T150 40 T225 76 T300 32" fill="none" stroke="var(--accent)" stroke-width="3.5" stroke-linecap="round"/>
      <circle id="td-dot" cx="150" cy="40" r="6" fill="var(--accent2)"/>
    </svg>
    <label class="ap-label">Saat: <span id="td-hr-v">12:00</span><input id="td-hr" class="ap-range" type="range" min="0" max="23" value="12"></label>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">Rüzgâr & Beaufort</h2><div class="ap-kpi">14 knot</div><p class="ap-muted">Kuzeybatı (Karayel) · Beaufort 4 · Hafif dalgalı</p></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div id="td-locs" class="ap-list"></div>
</section>`,
    js: `
var locs=[["Bodrum Marina",0],["Çeşme Koyu",0.2],["Kaş Limanı",-0.1],["Marmaris Körfezi",0.3]],cur=0;
function render(){
  var hr=+$("#td-hr").value||12,l=locs[cur];
  $("#td-loc").textContent=l[0];$("#td-hr-v").textContent=String(hr).padStart(2,"0")+":00";
  var h=1.2+Math.sin(hr/24*Math.PI*4)*0.45+l[1];
  $("#td-h").textContent=h.toFixed(2).replace(".",",")+" m";
  $("#td-dot").setAttribute("cx",String(hr/23*300));
  $("#td-dot").setAttribute("cy",String(58-Math.sin(hr/24*Math.PI*4)*26));
  $("#td-locs").innerHTML=locs.map(function(x,i){return '<button type="button" class="ap-item" data-tl="'+i+'"><strong>'+esc(x[0])+'</strong><span class="ap-badge">'+(cur===i?"Seçili":"Aç")+'</span></button>'}).join("");
  $$("[data-tl]").forEach(function(b){b.onclick=function(){cur=+b.dataset.tl;render();$('[data-ap-tab="0"]').click()}});
}
$("#td-hr").oninput=render;
initTabs();render();
`
  });

  // 50. BitkiBakım — Botanik Sulama & Işık
  reg("apple-plantcare", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="pl-list" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Yeni bitki ekle</h2>
    <label class="ap-label">Bitki adı<input id="pl-n" class="ap-input" type="text" placeholder="Örn. Paşa Kılıcı"></label>
    <label class="ap-label">Sulama aralığı (gün)<input id="pl-d" class="ap-input" type="number" min="1" max="30" value="7"></label>
    <button type="button" id="pl-add" class="ap-btn ap-btn-primary">Takvime ekle</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Oda ışık tanısı</h2>
    <div class="ap-row-wrap"><button type="button" class="ap-pill" data-lt="Aydınlık doğrudan">Güneşli</button><button type="button" class="ap-pill" data-lt="Dolaylı parlak ışık" aria-pressed="true">Dolaylı</button><button type="button" class="ap-pill" data-lt="Yarı gölge">Gölge</button></div>
    <p id="pl-lt-out" class="ap-muted">Dolaylı parlak ışık: Monstera, Kauçuk ve Salon Palmiyesi için idealdir.</p>
  </div>
</section>`,
    js: `
var plants=[
  {n:"Monstera Deliciosa",due:0,every:7,light:"Dolaylı ışık"},
  {n:"Paşa Kılıcı",due:3,every:14,light:"Az/Orta ışık"},
  {n:"Barış Çiçeği",due:1,every:5,light:"Yarı gölge"},
  {n:"Fesleğen (Balkon)",due:0,every:2,light:"Bol güneş"}
];
function render(){
  $("#pl-list").innerHTML=plants.map(function(p,i){
    var msg=p.due===0?"Bugün sulanmalı":p.due+" gün kaldı";
    return '<div class="ap-item"><div><strong>'+esc(p.n)+'</strong><small>'+esc(p.light)+' · '+msg+'</small></div><button type="button" class="ap-btn ap-btn-sm'+(p.due===0?" ap-btn-primary":"")+'" data-pw="'+i+'">'+(p.due===0?"Suladım":"Tamam")+'</button></div>';
  }).join("");
  $$("[data-pw]").forEach(function(b){b.onclick=function(){var i=+b.dataset.pw;plants[i].due=plants[i].every;toast(plants[i].n+" sulandı");render()}});
}
$("#pl-add").onclick=function(){var n=($("#pl-n").value||"").trim(),d=Math.max(1,+$("#pl-d").value||7);if(!n)return;plants.unshift({n:n,due:0,every:d,light:"Dolaylı ışık"});$("#pl-n").value="";toast("Bitki eklendi");render();$('[data-ap-tab="0"]').click()};
$$("[data-lt]").forEach(function(b){b.onclick=function(){
  var k=b.dataset.lt;$$("[data-lt]").forEach(function(x){x.setAttribute("aria-pressed",String(x===b))});
  $("#pl-lt-out").textContent=k+": "+(k.indexOf("doğrudan")>=0?"Kaktüs, Sukulent ve Biberiye için idealdir.":k.indexOf("gölge")>=0?"Zamiokulkas ve Paşa Kılıcı için idealdir.":"Monstera, Kauçuk ve Salon Palmiyesi için idealdir.");
}});
initTabs();render();
`
  });
})(typeof window !== "undefined" ? window : globalThis);
