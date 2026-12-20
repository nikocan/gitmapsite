/* Gitmapp Apple 50 — Bölüm 2 (11–20): Sağlık & Yaşam uygulamaları */
(function (root) {
  "use strict";
  const reg = root.GitmappApple50 && root.GitmappApple50.register;
  if (!reg) return;

  // 11. AktiviteHalkası — Konsantrik Aktivite Halkaları
  reg("apple-fitness", {
    css: `.fit-wrap{display:grid;place-items:center;padding:8px 0}.fit-svg{width:208px;height:208px}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card fit-wrap">
    <svg class="fit-svg" viewBox="0 0 200 200" role="img" aria-label="Aktivite halkaları">
      <circle cx="100" cy="100" r="80" fill="none" stroke="rgba(250,45,85,0.2)" stroke-width="18"/>
      <circle cx="100" cy="100" r="59" fill="none" stroke="rgba(164,255,0,0.2)" stroke-width="18"/>
      <circle cx="100" cy="100" r="38" fill="none" stroke="rgba(56,189,248,0.2)" stroke-width="18"/>
      <circle id="ring-move" cx="100" cy="100" r="80" fill="none" stroke="#fa2d55" stroke-width="18" stroke-linecap="round" stroke-dasharray="502.6" stroke-dashoffset="160" transform="rotate(-90 100 100)"/>
      <circle id="ring-ex" cx="100" cy="100" r="59" fill="none" stroke="#a4ff00" stroke-width="18" stroke-linecap="round" stroke-dasharray="370.7" stroke-dashoffset="120" transform="rotate(-90 100 100)"/>
      <circle id="ring-st" cx="100" cy="100" r="38" fill="none" stroke="#38bdf8" stroke-width="18" stroke-linecap="round" stroke-dasharray="238.7" stroke-dashoffset="80" transform="rotate(-90 100 100)"/>
    </svg>
  </div>
  <div class="ap-grid3">
    <div class="ap-card-soft"><small class="ap-muted">Hareket</small><div id="ft-m" class="ap-h2" style="color:#fa2d55">410</div></div>
    <div class="ap-card-soft"><small class="ap-muted">Egzersiz</small><div id="ft-e" class="ap-h2" style="color:#a4ff00">22 dk</div></div>
    <div class="ap-card-soft"><small class="ap-muted">Duruş</small><div id="ft-s" class="ap-h2" style="color:#38bdf8">8 / 12</div></div>
  </div>
  <div class="ap-row-wrap"><button type="button" id="ft-walk" class="ap-btn ap-btn-primary">+20 dk Yürüyüş</button><button type="button" id="ft-run" class="ap-btn">+150 kcal Koşu</button></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Günlük hedefler</h2>
    <label class="ap-label">Hareket hedefi: <span id="ft-gm-v">600</span> kcal<input id="ft-gm" class="ap-range" type="range" min="300" max="1200" step="50" value="600"></label>
    <label class="ap-label">Egzersiz hedefi: <span id="ft-ge-v">30</span> dk<input id="ft-ge" class="ap-range" type="range" min="15" max="90" step="5" value="30"></label>
    <button type="button" id="ft-add-st" class="ap-btn">+1 Duruş saati ekle</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-list">
    <div class="ap-item"><div><strong>7 Günlük Seri</strong><small>Tüm halkalar kapalı</small></div><span class="ap-badge">Kazanıldı</span></div>
    <div class="ap-item"><div><strong>İlk 5K Koşu</strong><small>Cumartesi · 27:40</small></div><span class="ap-badge">Rozet</span></div>
    <div class="ap-item"><div><strong>Aralık Hedefi</strong><small>18 / 22 aktif gün</small></div><span class="ap-badge">%82</span></div>
  </div>
</section>`,
    js: `
var st={m:410,e:22,s:8,gm:600,ge:30};
function draw(){
  var pm=Math.min(1,st.m/st.gm),pe=Math.min(1,st.e/st.ge),ps=Math.min(1,st.s/12);
  $("#ring-move").setAttribute("stroke-dashoffset",String(502.6*(1-pm)));
  $("#ring-ex").setAttribute("stroke-dashoffset",String(370.7*(1-pe)));
  $("#ring-st").setAttribute("stroke-dashoffset",String(238.7*(1-ps)));
  $("#ft-m").textContent=st.m+" kcal";$("#ft-e").textContent=st.e+" dk";$("#ft-s").textContent=st.s+" / 12";
  $("#ft-gm-v").textContent=st.gm;$("#ft-ge-v").textContent=st.ge;
}
$("#ft-walk").onclick=function(){st.e+=20;st.m+=95;toast("20 dk yürüyüş eklendi");draw()};
$("#ft-run").onclick=function(){st.m+=150;st.e+=15;toast("Koşu kaydedildi");draw()};
$("#ft-add-st").onclick=function(){st.s=Math.min(16,st.s+1);draw()};
$("#ft-gm").oninput=function(){st.gm=+this.value;draw()};
$("#ft-ge").oninput=function(){st.ge=+this.value;draw()};
initTabs();draw();
`
  });

  // 12. UykuRitmi — Uyku Döngüsü & Gece
  reg("apple-sleep", {
    css: `.sl-bars{display:flex;align-items:flex-end;gap:4px;height:86px;padding:8px 0}.sl-bars i{flex:1;border-radius:6px;display:block}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col">
    <span class="ap-muted">Önerilen yatış saatleri (90 dk döngü)</span>
    <label class="ap-label">Uyanma saati<input id="sl-wake" class="ap-input" type="time" value="07:00"></label>
    <div id="sl-cycles" class="ap-list"></div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <div class="ap-row"><h2 class="ap-h2">Son gece evreleri</h2><span class="ap-badge">Skor: 86</span></div>
    <div class="ap-kpi">7sa 40dk</div>
    <div id="sl-stage-bars" class="sl-bars" aria-hidden="true"></div>
    <div class="ap-grid3">
      <div class="ap-card-soft"><small class="ap-muted">Derin</small><strong>1sa 45dk</strong></div>
      <div class="ap-card-soft"><small class="ap-muted">REM</small><strong>1sa 55dk</strong></div>
      <div class="ap-card-soft"><small class="ap-muted">Hafif</small><strong>4sa 00dk</strong></div>
    </div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Gece hazırlık listesi</h2>
    <div id="sl-chk" class="ap-list"></div>
  </div>
</section>`,
    js: `
var checks=[{t:"Ekran ışığını kısalt",d:false},{t:"Oda sıcaklığını 19°C yap",d:true},{t:"Kafeini 16:00 öncesi kes",d:true},{t:"10 dk kitap oku",d:false}];
function calc(){
  var val=($("#sl-wake").value||"07:00").split(":");
  var mins=(+val[0]||7)*60+(+val[1]||0);
  var out=[6,5,4].map(function(n){
    var bed=(mins-n*90-15+1440)%1440;
    var hh=String(Math.floor(bed/60)).padStart(2,"0"),mm=String(bed%60).padStart(2,"0");
    return '<div class="ap-item"><div><strong>'+hh+':'+mm+'</strong><small>'+n+' döngü · '+(n*1.5).toFixed(1).replace(".",",")+' saat uyku</small></div><span class="ap-badge">'+(n===5?"İdeal":n===6?"Dinç":"Kısa")+'</span></div>';
  });
  $("#sl-cycles").innerHTML=out.join("");
}
function drawBars(){
  var vals=[[35,"#6e8bff"],[58,"#4f46e5"],[92,"#312e81"],[55,"#a78bfa"],[40,"#6e8bff"],[84,"#312e81"],[62,"#a78bfa"],[48,"#6e8bff"],[70,"#a78bfa"],[30,"#94a3b8"]];
  $("#sl-stage-bars").innerHTML=vals.map(function(v){return '<i style="height:'+v[0]+'%;background:'+v[1]+'"></i>'}).join("");
}
function drawChk(){
  $("#sl-chk").innerHTML=checks.map(function(c,i){return '<div class="ap-item"><strong>'+esc(c.t)+'</strong><button type="button" class="ap-pill" data-sc="'+i+'" aria-pressed="'+c.d+'">'+(c.d?"Tamam":"Bekliyor")+'</button></div>'}).join("");
  $$("[data-sc]").forEach(function(b){b.onclick=function(){var i=+b.dataset.sc;checks[i].d=!checks[i].d;drawChk()}});
}
$("#sl-wake").oninput=calc;
initTabs();calc();drawBars();drawChk();
`
  });

  // 13. NefesDenge — Biyogeribildirim Nefes
  reg("apple-breath", {
    css: `.br-stage{display:grid;place-items:center;height:210px}.br-orb{width:110px;height:110px;border-radius:50%;background:radial-gradient(circle,var(--accent),var(--accent2));display:grid;place-items:center;color:#082026;font-weight:750;font-size:15px;transition:transform 1s ease-in-out;opacity:.92}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col" style="align-items:center">
    <div class="br-stage"><div id="br-orb" class="br-orb">Hazır</div></div>
    <strong id="br-phase" class="ap-h2">Başlamak için dokun</strong>
    <span id="br-sub" class="ap-muted">Kutu nefesi · 4-4-4-4</span>
    <div class="ap-grid2" style="width:100%"><button type="button" id="br-go" class="ap-btn ap-btn-primary">Başlat</button><button type="button" id="br-stop" class="ap-btn">Durdur</button></div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-list">
    <button type="button" class="ap-item" data-tech="4,4,4,4:Kutu nefesi"><div><strong>Kutu nefesi (4-4-4-4)</strong><small>Odaklanma ve denge için</small></div><span class="ap-badge">Seç</span></button>
    <button type="button" class="ap-item" data-tech="4,7,8,0:4-7-8 Uyku"><div><strong>4-7-8 Rahatlama</strong><small>Uykuya geçişi kolaylaştırır</small></div><span class="ap-badge">Seç</span></button>
    <button type="button" class="ap-item" data-tech="5,0,5,0:Kalp dengesi"><div><strong>Denge ritmi (5-5)</strong><small>Gün içi sakinleşme</small></div><span class="ap-badge">Seç</span></button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">Tamamlanan nefes</h2><div id="br-rounds" class="ap-kpi">3 tur</div><p class="ap-muted">Bugün sakin nefes serin: <span id="br-min">4 dk</span></p></div>
</section>`,
    js: `
var seq=[4,4,4,4],techName="Kutu nefesi",names=["Nefes al","Tut","Nefes ver","Bekle"],t=null,pi=0,rem=0,rounds=3;
function tick(){
  if(rem<=0){
    do{pi=(pi+1)%4;if(pi===0){rounds++;$("#br-rounds").textContent=rounds+" tur";$("#br-min").textContent=(rounds+1)+" dk"}}while(seq[pi]===0);
    rem=seq[pi];playTone(pi===0?440:pi===2?330:392,0.12,"sine",0.04);
  }
  $("#br-phase").textContent=names[pi];$("#br-orb").textContent=rem+" sn";
  $("#br-orb").style.transform=pi===0||pi===1?"scale(1.42)":"scale(0.92)";
  rem--;
}
$("#br-go").onclick=function(){if(t)return;pi=-1;rem=0;tick();t=setInterval(tick,1000)};
$("#br-stop").onclick=function(){clearInterval(t);t=null;$("#br-orb").textContent="Hazır";$("#br-orb").style.transform="scale(1)";$("#br-phase").textContent="Duraklatıldı"};
$$("[data-tech]").forEach(function(b){b.onclick=function(){
  clearInterval(t);t=null;var p=b.dataset.tech.split(":");
  seq=p[0].split(",").map(Number);techName=p[1];$("#br-sub").textContent=techName+" · "+seq.join("-");toast(techName+" seçildi");$('[data-ap-tab="0"]').click();
}});
initTabs();
`
  });

  // 14. Günlükİz — Ruh Hali & Yansıma Günlüğü
  reg("apple-journal", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="jn-list" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <div class="ap-row"><h2 class="ap-h2">Günün yansıması</h2><button type="button" id="jn-rnd" class="ap-btn ap-btn-sm">Yeni soru</button></div>
    <p id="jn-prompt" class="ap-muted">Bugün seni küçük de olsa gülümseten ne oldu?</p>
    <div id="jn-moods" class="ap-row-wrap" role="group" aria-label="Ruh hali seç"></div>
    <label class="ap-label">Günlük notun<textarea id="jn-text" class="ap-textarea" placeholder="Birkaç cümleyle yaz..."></textarea></label>
    <button type="button" id="jn-save" class="ap-btn ap-btn-primary">Günlüğe ekle</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">Ruh hali dağılımı</h2><div id="jn-stats" class="ap-list"></div></div>
</section>`,
    js: `
var moods=["Sakin","Mutlu","Yorgun","Odaklı","Şükran"],prompts=["Bugün seni küçük de olsa gülümseten ne oldu?","Yarına taşımak istemediğin düşünce nedir?","Bu hafta kendinle gurur duyduğun an hangisi?"];
var selMood="Sakin",entries=[
  {mood:"Mutlu",text:"Sahilde yarım saat yürüyüp sıcak filtre kahve içtim.",date:"19 Aralık"},
  {mood:"Odaklı",text:"Erteleme yapmadan zor raporu öğleden önce bitirdim.",date:"18 Aralık"},
  {mood:"Sakin",text:"Akşam telefonumu başka odada bırakıp kitap okudum.",date:"17 Aralık"}
];
function render(){
  $("#jn-moods").innerHTML=moods.map(function(m){return '<button type="button" class="ap-pill" data-md="'+esc(m)+'" aria-pressed="'+(selMood===m)+'">'+esc(m)+'</button>'}).join("");
  $$("[data-md]").forEach(function(b){b.onclick=function(){selMood=b.dataset.md;render()}});
  $("#jn-list").innerHTML=entries.map(function(e){return '<div class="ap-card ap-col"><div class="ap-row"><span class="ap-badge">'+esc(e.mood)+'</span><small class="ap-muted">'+esc(e.date)+'</small></div><p>'+esc(e.text)+'</p></div>'}).join("");
  var counts={};entries.forEach(function(e){counts[e.mood]=(counts[e.mood]||0)+1});
  $("#jn-stats").innerHTML=Object.keys(counts).map(function(k){return '<div class="ap-item"><strong>'+esc(k)+'</strong><span class="ap-badge">'+counts[k]+' kayıt</span></div>'}).join("");
}
$("#jn-rnd").onclick=function(){$("#jn-prompt").textContent=prompts[Math.floor(Math.random()*prompts.length)]};
$("#jn-save").onclick=function(){
  var t=($("#jn-text").value||"").trim();if(!t){toast("Kısa bir not yaz");return}
  entries.unshift({mood:selMood,text:t,date:"Bugün"});$("#jn-text").value="";toast("Anı kaydedildi");render();$('[data-ap-tab="0"]').click();
};
initTabs();render();
`
  });

  // 15. AlışkanlıkIsı — 28 Günlük Isı Haritası
  reg("apple-habits", {
    css: `.hb-map{display:grid;grid-template-columns:repeat(7,1fr);gap:5px}.hb-cell{aspect-ratio:1;border-radius:7px;border:1px solid var(--line);background:var(--card);cursor:pointer;padding:0}.hb-cell[aria-pressed="true"]{background:var(--accent);border-color:transparent}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="hb-list" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <div class="ap-row"><h2 class="ap-h2">28 günlük ısı haritası</h2><span id="hb-streak" class="ap-badge">0 gün</span></div>
    <select id="hb-sel" class="ap-select" aria-label="Alışkanlık seç"></select>
    <div id="hb-map" class="hb-map" role="group" aria-label="28 gün işaretleme"></div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Alışkanlık ekle</h2>
    <label class="ap-label">Ad<input id="hb-in" class="ap-input" type="text" placeholder="Örn. 20 sayfa kitap"></label>
    <button type="button" id="hb-add" class="ap-btn ap-btn-primary">Ekle</button>
  </div>
</section>`,
    js: `
var habits=[
  {name:"Sabah yürüyüşü",days:[1,1,1,0,1,1,1,1,1,0,1,1,1,1,1,1,0,1,1,1,1,1,1,1,0,1,1,1]},
  {name:"2L Su içmek",days:[1,1,0,1,1,1,1,1,0,1,1,1,1,0,1,1,1,1,1,1,1,1,0,1,1,1,1,1]},
  {name:"Kitap okuma",days:[1,0,1,1,1,0,1,1,1,1,0,1,1,1,0,1,1,1,1,1,0,1,1,1,1,1,1,0]}
];
var cur=0;
function streak(arr){var s=0;for(var i=arr.length-1;i>=0;i--){if(arr[i])s++;else break}return s}
function render(){
  $("#hb-list").innerHTML=habits.map(function(h,i){
    var on=h.days[27]===1;
    return '<div class="ap-item"><div><strong>'+esc(h.name)+'</strong><small>Aktif seri: '+streak(h.days)+' gün</small></div><button type="button" class="ap-pill" data-ht="'+i+'" aria-pressed="'+on+'">'+(on?"Bugün tamam":"İşaretle")+'</button></div>';
  }).join("");
  $$("[data-ht]").forEach(function(b){b.onclick=function(){var i=+b.dataset.ht;habits[i].days[27]=habits[i].days[27]?0:1;render()}});
  $("#hb-sel").innerHTML=habits.map(function(h,i){return '<option value="'+i+'"'+(i===cur?" selected":"")+'>'+esc(h.name)+'</option>'}).join("");
  var h=habits[cur]||habits[0];
  $("#hb-streak").textContent=streak(h.days)+" gün seri";
  $("#hb-map").innerHTML=h.days.map(function(d,i){return '<button type="button" class="hb-cell" data-hc="'+i+'" aria-pressed="'+(d===1)+'" aria-label="Gün '+(i+1)+'"></button>'}).join("");
  $$("[data-hc]").forEach(function(b){b.onclick=function(){var i=+b.dataset.hc;h.days[i]=h.days[i]?0:1;render()}});
}
$("#hb-sel").onchange=function(){cur=+this.value;render()};
$("#hb-add").onclick=function(){
  var n=($("#hb-in").value||"").trim();if(!n){toast("Alışkanlık adı yaz");return}
  var d=[];for(var i=0;i<28;i++)d.push(0);habits.push({name:n,days:d});cur=habits.length-1;$("#hb-in").value="";toast("Eklendi");render();$('[data-ap-tab="0"]').click();
};
initTabs();render();
`
  });

  // 16. MakroTabak — Kalori, Makro & Su Takibi
  reg("apple-nutrition", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col">
    <div class="ap-row"><span class="ap-muted">Kalan kalori</span><span id="nt-goal-lbl" class="ap-badge">Hedef 2.100</span></div>
    <div id="nt-rem" class="ap-kpi">460 kcal</div>
    <div class="ap-prog"><i id="nt-pbar" style="width:78%"></i></div>
    <div class="ap-grid3">
      <div class="ap-card-soft"><small class="ap-muted">Protein</small><strong id="nt-p">96 g</strong></div>
      <div class="ap-card-soft"><small class="ap-muted">Karb</small><strong id="nt-c">168 g</strong></div>
      <div class="ap-card-soft"><small class="ap-muted">Yağ</small><strong id="nt-f">54 g</strong></div>
    </div>
  </div>
  <div class="ap-card ap-row"><div><strong>Su takibi</strong><small class="ap-muted" style="display:block"><span id="nt-water">6</span> / 8 bardak</small></div><button type="button" id="nt-wadd" class="ap-btn ap-btn-primary">+1 Bardak</button></div>
  <div id="nt-meals" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Öğün ekle</h2>
    <label class="ap-label">Yemek adı<input id="nt-name" class="ap-input" type="text" placeholder="Örn. Izgara somon"></label>
    <div class="ap-grid2">
      <label class="ap-label">Kalori<input id="nt-kcal" class="ap-input" type="number" min="10" value="320"></label>
      <label class="ap-label">Protein (g)<input id="nt-pg" class="ap-input" type="number" min="0" value="28"></label>
    </div>
    <button type="button" id="nt-add" class="ap-btn ap-btn-primary">Günlüğe ekle</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Günlük kalori hedefi</h2>
    <label class="ap-label">Hedef: <span id="nt-gv">2100</span> kcal<input id="nt-gr" class="ap-range" type="range" min="1400" max="3200" step="50" value="2100"></label>
  </div>
</section>`,
    js: `
var goal=2100,water=6,meals=[
  {n:"Yulaf ve muz",k:420,p:16,c:62,f:10},
  {n:"Tavuklu salata",k:580,p:46,c:38,f:22},
  {n:"Mercimek çorbası + ekmek",k:640,p:34,c:68,f:22}
];
function render(){
  var tk=0,tp=0,tc=0,tf=0;meals.forEach(function(m){tk+=m.k;tp+=m.p;tc+=m.c;tf+=m.f});
  var rem=goal-tk;
  $("#nt-rem").textContent=(rem>=0?rem:0)+" kcal";
  $("#nt-goal-lbl").textContent="Hedef "+goal;
  $("#nt-gv").textContent=goal;
  $("#nt-pbar").style.width=Math.min(100,Math.round(tk/goal*100))+"%";
  $("#nt-p").textContent=tp+" g";$("#nt-c").textContent=tc+" g";$("#nt-f").textContent=tf+" g";
  $("#nt-water").textContent=water;
  $("#nt-meals").innerHTML=meals.map(function(m,i){return '<div class="ap-item"><div><strong>'+esc(m.n)+'</strong><small>'+m.p+'g P · '+m.c+'g K · '+m.f+'g Y</small></div><span class="ap-badge">'+m.k+' kcal</span></div>'}).join("");
}
$("#nt-wadd").onclick=function(){water=Math.min(14,water+1);toast("1 bardak su eklendi");render()};
$("#nt-gr").oninput=function(){goal=+this.value;render()};
$("#nt-add").onclick=function(){
  var n=($("#nt-name").value||"").trim(),k=+$("#nt-kcal").value||0,p=+$("#nt-pg").value||0;
  if(!n||k<=0){toast("Yemek adı ve kalori gir");return}
  meals.unshift({n:n,k:k,p:p,c:Math.round(k*0.4/4),f:Math.round(k*0.25/9)});
  $("#nt-name").value="";toast("Öğün eklendi");render();$('[data-ap-tab="0"]').click();
};
initTabs();render();
`
  });

  // 17. ŞefMutfak — Porsiyon Ölçekli Tarif
  reg("apple-recipe", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="rc-list" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <h2 id="rc-title" class="ap-h2">Zeytinyağlı Enginar</h2>
    <div class="ap-row"><span class="ap-muted">Porsiyon sayısı</span><div class="ap-row-wrap"><button type="button" id="rc-minus" class="ap-btn ap-btn-sm">−</button><strong id="rc-srv">4</strong><button type="button" id="rc-plus" class="ap-btn ap-btn-sm">+</button></div></div>
    <div id="rc-ing" class="ap-list"></div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <div class="ap-row"><h2 class="ap-h2">Pişirme adımları</h2><button type="button" id="rc-tmr" class="ap-btn ap-btn-sm ap-btn-primary">5 dk sayaç</button></div>
    <div id="rc-tdisp" class="ap-muted">Sayaç hazır</div>
    <div id="rc-steps" class="ap-list"></div>
  </div>
</section>`,
    js: `
var recipes=[
  {name:"Zeytinyağlı Enginar",time:"30 dk",base:4,ings:[["Enginar",4,"adet"],["Havuç",1,"adet"],["Patates",1,"adet"],["Zeytinyağı",4,"yemek kaşığı"]],steps:["Sebzeleri küp doğrayın.","Tencereye enginarları dizin.","Limonlu su ve zeytinyağı ekleyip 25 dk pişirin."]},
  {name:"Ekşi Mayalı Avokado",time:"10 dk",base:2,ings:[["Ekşi maya dilimi",2,"dilim"],["Olgun avokado",1,"adet"],["Limon suyu",1,"tatlı kaşığı"],["Çeri domates",4,"adet"]],steps:["Ekmekleri kızartın.","Avokadoyu limon ve tuzla ezin.","Üzerine domates ve karabiber ekleyin."]}
];
var cur=0,srv=4,rt=null;
function render(){
  $("#rc-list").innerHTML=recipes.map(function(r,i){return '<button type="button" class="ap-item" data-rs="'+i+'"><div><strong>'+esc(r.name)+'</strong><small>'+r.time+' · '+r.ings.length+' malzeme</small></div><span class="ap-badge">'+(cur===i?"Seçili":"Aç")+'</span></button>'}).join("");
  $$("[data-rs]").forEach(function(b){b.onclick=function(){cur=+b.dataset.rs;srv=recipes[cur].base;render();$('[data-ap-tab="1"]').click()}});
  var r=recipes[cur];$("#rc-title").textContent=r.name;$("#rc-srv").textContent=srv;
  $("#rc-ing").innerHTML=r.ings.map(function(ing){
    var amt=(ing[1]*srv/r.base);var fmt=amt%1===0?amt:amt.toFixed(1).replace(".",",");
    return '<div class="ap-item"><strong>'+esc(ing[0])+'</strong><span>'+fmt+' '+esc(ing[2])+'</span></div>';
  }).join("");
  $("#rc-steps").innerHTML=r.steps.map(function(s,i){return '<div class="ap-item"><div><strong>Adım '+(i+1)+'</strong><small>'+esc(s)+'</small></div></div>'}).join("");
}
$("#rc-minus").onclick=function(){srv=Math.max(1,srv-1);render()};
$("#rc-plus").onclick=function(){srv=Math.min(12,srv+1);render()};
$("#rc-tmr").onclick=function(){
  if(rt){clearInterval(rt);rt=null;$("#rc-tdisp").textContent="Sayaç durduruldu";return}
  var left=300;rt=setInterval(function(){if(left>0){left--;$("#rc-tdisp").textContent=Math.floor(left/60)+":"+String(left%60).padStart(2,"0")+" kaldı"}else{clearInterval(rt);rt=null;playTone(660,0.25);toast("Pişirme süresi doldu")}},1000);
};
initTabs();render();
`
  });

  // 18. MarketReyon — Reyon Bazlı Alışveriş
  reg("apple-grocery", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="gr-cats" class="ap-scroll-x"></div>
  <div id="gr-list" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Ürün ekle</h2>
    <label class="ap-label">Ürün adı<input id="gr-n" class="ap-input" type="text" placeholder="Örn. Zeytinyağı"></label>
    <div class="ap-grid2">
      <label class="ap-label">Reyon<select id="gr-c" class="ap-select"><option>Manav</option><option>Süt & Kahvaltı</option><option>Fırın</option><option>Temizlik</option></select></label>
      <label class="ap-label">Tahmini ₺<input id="gr-p" class="ap-input" type="number" min="1" value="65"></label>
    </div>
    <button type="button" id="gr-add" class="ap-btn ap-btn-primary">Listeye ekle</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Sepet bütçesi</h2>
    <div id="gr-tot" class="ap-kpi">0 ₺</div>
    <p id="gr-cnt" class="ap-muted">0 kalan ürün</p>
    <button type="button" id="gr-clr" class="ap-btn">Alınanları temizle</button>
  </div>
</section>`,
    js: `
var items=[
  {n:"Avokado (2 adet)",c:"Manav",p:95,d:false},
  {n:"Yunan yoğurdu",c:"Süt & Kahvaltı",p:78,d:false},
  {n:"Ekşi maya ekmek",c:"Fırın",p:45,d:true},
  {n:"Bulaşık deterjanı",c:"Temizlik",p:110,d:false}
];
var cat="Tümü";
function render(){
  var cats=["Tümü","Manav","Süt & Kahvaltı","Fırın","Temizlik"];
  $("#gr-cats").innerHTML=cats.map(function(c){return '<button type="button" class="ap-pill" data-gc="'+esc(c)+'" aria-pressed="'+(cat===c)+'">'+esc(c)+'</button>'}).join("");
  $$("[data-gc]").forEach(function(b){b.onclick=function(){cat=b.dataset.gc;render()}});
  var vis=items.filter(function(x){return cat==="Tümü"||x.c===cat}).sort(function(a,b){return Number(a.d)-Number(b.d)});
  $("#gr-list").innerHTML=vis.map(function(x){
    var idx=items.indexOf(x);
    return '<div class="ap-item" style="opacity:'+(x.d?.55:1)+'"><div><strong>'+esc(x.n)+'</strong><small>'+esc(x.c)+' · '+fmtTRY(x.p)+'</small></div><button type="button" class="ap-pill" data-gd="'+idx+'" aria-pressed="'+x.d+'">'+(x.d?"Alındı":"Al")+'</button></div>';
  }).join("");
  $$("[data-gd]").forEach(function(b){b.onclick=function(){var i=+b.dataset.gd;items[i].d=!items[i].d;render()}});
  var sum=items.reduce(function(a,x){return a+x.p},0),left=items.filter(function(x){return !x.d}).length;
  $("#gr-tot").textContent=fmtTRY(sum);$("#gr-cnt").textContent=left+" kalan · "+items.length+" toplam ürün";
}
$("#gr-add").onclick=function(){
  var n=($("#gr-n").value||"").trim(),p=+$("#gr-p").value||0;if(!n){toast("Ürün adı yaz");return}
  items.unshift({n:n,c:$("#gr-c").value,p:p,d:false});$("#gr-n").value="";toast("Ürün eklendi");render();$('[data-ap-tab="0"]').click();
};
$("#gr-clr").onclick=function(){items=items.filter(function(x){return !x.d});toast("Alınanlar temizlendi");render()};
initTabs();render();
`
  });

  // 19. KapsülDolap — Kombin & Giyim Maliyeti
  reg("apple-wardrobe", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col">
    <div class="ap-row"><h2 class="ap-h2">Günün kombini</h2><button type="button" id="wd-mix" class="ap-btn ap-btn-sm ap-btn-primary">Karıştır</button></div>
    <div id="wd-outfit" class="ap-list"></div>
    <button type="button" id="wd-save" class="ap-btn">Kombini kaydet</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div id="wd-items" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Giyim başı maliyet</h2>
    <div id="wd-cpw" class="ap-list"></div>
  </div>
</section>`,
    js: `
var tops=[{n:"Krem keten gömlek",p:1400,w:14},{n:"Antrasit kazak",p:2100,w:22},{n:"Beyaz pamuk tişört",p:650,w:30}];
var bots=[{n:"Lacivert chino",p:1800,w:18},{n:"Koyu indigo jean",p:2200,w:35},{n:"Bej kumaş pantolon",p:1950,w:12}];
var shoes=[{n:"Deri sneaker",p:3400,w:42},{n:"Kahve loafer",p:3800,w:19}];
var ti=0,bi=0,si=0,saved=0;
function render(){
  var picks=[["Üst",tops[ti]],["Alt",bots[bi]],["Ayakkabı",shoes[si]]];
  $("#wd-outfit").innerHTML=picks.map(function(p){return '<div class="ap-item"><div><small>'+p[0]+'</small><strong>'+esc(p[1].n)+'</strong></div><span class="ap-badge">'+Math.round(p[1].p/p[1].w)+' ₺/giyim</span></div>'}).join("");
  var all=tops.concat(bots,shoes);
  $("#wd-items").innerHTML=all.map(function(x){return '<div class="ap-item"><div><strong>'+esc(x.n)+'</strong><small>'+x.w+' kez giyildi</small></div><span>'+fmtTRY(x.p)+'</span></div>'}).join("");
  $("#wd-cpw").innerHTML=all.slice().sort(function(a,b){return a.p/a.w-b.p/b.w}).map(function(x){return '<div class="ap-item"><strong>'+esc(x.n)+'</strong><span class="ap-badge">'+Math.round(x.p/x.w)+' ₺ / kez</span></div>'}).join("");
}
$("#wd-mix").onclick=function(){ti=(ti+1)%tops.length;bi=(bi+2)%bots.length;si=(si+1)%shoes.length;render()};
$("#wd-save").onclick=function(){saved++;toast("Kombin kaydedildi (#"+saved+")")};
initTabs();render();
`
  });

  // 20. PatiSağlık — Evcil Hayvan Aşı & Kilo
  reg("apple-petcare", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="pt-sel" class="ap-row-wrap"></div>
  <div id="pt-card" class="ap-card ap-col"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div id="pt-vac" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Kilo geçmişi</h2>
    <div id="pt-chart"></div>
    <div class="ap-row"><input id="pt-kg" class="ap-input" type="number" step="0.1" value="6.4" aria-label="Yeni kilo (kg)"><button type="button" id="pt-addkg" class="ap-btn ap-btn-primary">Ekle</button></div>
  </div>
</section>`,
    js: `
var pets=[
  {name:"Pamuk",kind:"Kedi · 3 yaş",w:[5.9,6.0,6.2,6.3,6.4],vac:[{n:"Kuduz aşısı",d:"Ocak 2027",ok:true},{n:"Karma aşı",d:"Mart 2027",ok:false},{n:"İç-dış parazit",d:"Bu hafta",ok:false}]},
  {name:"Fındık",kind:"Köpek · 5 yaş",w:[12.2,12.5,12.4,12.6,12.8],vac:[{n:"Kuduz aşısı",d:"Nisan 2027",ok:true},{n:"Bronşit aşısı",d:"Şubat 2027",ok:true}]}
];
var cur=0;
function render(){
  $("#pt-sel").innerHTML=pets.map(function(p,i){return '<button type="button" class="ap-pill" data-ps="'+i+'" aria-pressed="'+(cur===i)+'">'+esc(p.name)+'</button>'}).join("");
  $$("[data-ps]").forEach(function(b){b.onclick=function(){cur=+b.dataset.ps;render()}});
  var p=pets[cur],last=p.w[p.w.length-1];
  $("#pt-card").innerHTML='<span class="ap-badge">'+esc(p.kind)+'</span><div class="ap-kpi">'+last.toFixed(1).replace(".",",")+' kg</div><p class="ap-muted">Güncel takip: '+p.vac.filter(function(v){return !v.ok}).length+' yaklaşan aşı</p>';
  $("#pt-vac").innerHTML=p.vac.map(function(v,i){return '<div class="ap-item"><div><strong>'+esc(v.n)+'</strong><small>'+esc(v.d)+'</small></div><button type="button" class="ap-pill" data-pv="'+i+'" aria-pressed="'+v.ok+'">'+(v.ok?"Yapıldı":"Bekliyor")+'</button></div>'}).join("");
  $$("[data-pv]").forEach(function(b){b.onclick=function(){var i=+b.dataset.pv;p.vac[i].ok=!p.vac[i].ok;render()}});
  var mx=Math.max.apply(null,p.w),mn=Math.min.apply(null,p.w)-0.4;
  var pts=p.w.map(function(v,i){return (20+i*(240/Math.max(1,p.w.length-1)))+","+(92-(v-mn)/(mx-mn+0.4)*70)}).join(" ");
  $("#pt-chart").innerHTML='<svg viewBox="0 0 280 110" style="width:100%"><polyline points="'+pts+'" fill="none" stroke="var(--accent)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
$("#pt-addkg").onclick=function(){var v=parseFloat($("#pt-kg").value);if(v>0){pets[cur].w.push(v);toast("Kilo kaydedildi");render()}};
initTabs();render();
`
  });
})(typeof window !== "undefined" ? window : globalThis);
