/* Gitmapp Apple 50 — Bölüm 4 (31–40): Medya & Tasarım uygulamaları */
(function (root) {
  "use strict";
  const reg = root.GitmappApple50 && root.GitmappApple50.register;
  if (!reg) return;

  // 31. MüzikStüdyo EQ — Müzik Çalar & 5 Bant EQ
  reg("apple-music", {
    css: `.mu-art{height:168px;border-radius:18px;background:linear-gradient(135deg,var(--accent),#2a1834);display:flex;flex-direction:column;justify-content:flex-end;padding:16px;color:#fff}.eq-row{display:grid;grid-template-columns:46px 1fr 40px;align-items:center;gap:8px;font-size:12px}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="mu-art"><span id="mu-alb" style="font-size:11px;opacity:.85">GECE OTURUMLARI</span><strong id="mu-t" style="font-size:22px">Mavi Şafak</strong><span id="mu-a" style="font-size:13px;opacity:.9">Ekin & Kıyı Topluluğu</span></div>
  <div class="ap-card ap-col">
    <div class="ap-row"><span id="mu-pos" class="ap-muted">01:12</span><span class="ap-muted">03:45</span></div>
    <input id="mu-seek" class="ap-range" type="range" min="0" max="225" value="72" aria-label="Parça ilerlemesi">
    <div class="ap-grid3"><button type="button" id="mu-prev" class="ap-btn">Önceki</button><button type="button" id="mu-play" class="ap-btn ap-btn-primary">Çal</button><button type="button" id="mu-next" class="ap-btn">Sonraki</button></div>
  </div>
  <div id="mu-list" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">5 bant ekolayzır</h2>
    <div id="mu-presets" class="ap-scroll-x"></div>
    <div id="mu-eq" class="ap-col"></div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">Eşzamanlı sözler</h2><div id="mu-lyr" class="ap-col"></div></div>
</section>`,
    js: `
var tracks=[
  {t:"Mavi Şafak",a:"Ekin & Kıyı",f:261,lyr:["Rüzgâr dinerken kıyıda","İlk ışık vurur sulara","Yolun sonu değil yeni başlangıç","Dinle şehrin sakin sesini"]},
  {t:"Kış Yağmuru",a:"Kuzey Trio",f:293,lyr:["Camda ince bir iz kalır","Kahve kokar küçük oda","Zaman yavaşlar bu akşam","Bir melodi taşır bizi"]},
  {t:"Son Vapur",a:"Moda Akustik",f:329,lyr:["İskelede son ışıklar","Martılar döner geriye","Uzakta parlar şehir","Bir şarkı daha çalalım"]}
];
var cur=0,playing=false,sec=72,pt=null,bands=[["60Hz",2],["230Hz",1],["910Hz",0],["3.6kHz",2],["14kHz",3]];
function render(){
  var tr=tracks[cur];$("#mu-t").textContent=tr.t;$("#mu-a").textContent=tr.a;
  $("#mu-pos").textContent=String(Math.floor(sec/60)).padStart(2,"0")+":"+String(sec%60).padStart(2,"0");
  $("#mu-seek").value=sec;
  $("#mu-list").innerHTML=tracks.map(function(x,i){return '<button type="button" class="ap-item" data-mt="'+i+'"><div><strong>'+esc(x.t)+'</strong><small>'+esc(x.a)+'</small></div><span class="ap-badge">'+(cur===i?"Seçili":"Çal")+'</span></button>'}).join("");
  $$("[data-mt]").forEach(function(b){b.onclick=function(){cur=+b.dataset.mt;sec=0;render()}});
  $("#mu-eq").innerHTML=bands.map(function(b,i){return '<label class="eq-row"><span>'+b[0]+'</span><input class="ap-range" type="range" min="-6" max="6" value="'+b[1]+'" data-eq="'+i+'"><strong>'+(b[1]>0?"+":"")+b[1]+'dB</strong></label>'}).join("");
  $$("[data-eq]").forEach(function(inp){inp.oninput=function(){bands[+inp.dataset.eq][1]=+inp.value;render()}});
  var activeLine=Math.min(tr.lyr.length-1,Math.floor(sec/56));
  $("#mu-lyr").innerHTML=tr.lyr.map(function(line,i){return '<p style="font-size:'+(i===activeLine?18:14)+'px;font-weight:'+(i===activeLine?750:500)+';opacity:'+(i===activeLine?1:0.5)+'">'+esc(line)+'</p>'}).join("");
}
var presets={"Düz":[0,0,0,0,0],"Bas+":[5,3,0,-1,1],"Vokal":[-1,1,4,3,0],"Akustik":[2,1,1,2,3]};
$("#mu-presets").innerHTML=Object.keys(presets).map(function(k){return '<button type="button" class="ap-pill" data-mp="'+k+'">'+k+'</button>'}).join("");
$$("[data-mp]").forEach(function(b){b.onclick=function(){presets[b.dataset.mp].forEach(function(v,i){bands[i][1]=v});toast(b.dataset.mp+" ön ayarı");render()}});
$("#mu-play").onclick=function(){
  playing=!playing;this.textContent=playing?"Duraklat":"Çal";
  if(playing){playTone(tracks[cur].f,0.22,"sine",0.05);pt=setInterval(function(){sec=(sec+1)%225;render()},1000)}
  else{clearInterval(pt);pt=null}
};
$("#mu-prev").onclick=function(){cur=(cur-1+tracks.length)%tracks.length;sec=0;render()};
$("#mu-next").onclick=function(){cur=(cur+1)%tracks.length;sec=0;render()};
$("#mu-seek").oninput=function(){sec=+this.value;render()};
initTabs();render();
`
  });

  // 32. PodcastAkış — Akıllı Hız & Bölüm İşaretleri
  reg("apple-podcasts", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col">
    <span class="ap-badge" style="align-self:flex-start">Bölüm #42 · Tasarım & Ürün</span>
    <h2 class="ap-h2">Mobil uygulamalarda hız ve sadelik</h2>
    <div class="ap-prog"><i id="pd-bar" style="width:32%"></i></div>
    <div class="ap-row"><span id="pd-time" class="ap-muted">12:00 / 38:00</span><strong id="pd-spd">1.5×</strong></div>
    <div class="ap-row-wrap">
      <button type="button" class="ap-pill" data-spd="1">1×</button>
      <button type="button" class="ap-pill" data-spd="1.25">1.25×</button>
      <button type="button" class="ap-pill" data-spd="1.5" aria-pressed="true">1.5×</button>
      <button type="button" class="ap-pill" data-spd="2">2×</button>
    </div>
    <button type="button" id="pd-go" class="ap-btn ap-btn-primary">Oynat / Duraklat</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <h2 class="ap-h2">Bölüm işaretleri</h2>
  <div id="pd-ch" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Zaman damgalı not</h2>
    <textarea id="pd-note" class="ap-textarea" aria-label="Zaman damgalı not" placeholder="Bu dakikaya not bırak..."></textarea>
    <button type="button" id="pd-save" class="ap-btn ap-btn-primary">Not ekle</button>
    <div id="pd-notes" class="ap-list"></div>
  </div>
</section>`,
    js: `
var pos=720,dur=2280,spd=1.5,pt=null,notes=[{t:"08:15",txt:"Boşluk kullanımı ilk ekranı ferah tutuyor."}];
var chaps=[{t:0,l:"Giriş ve haftanın konusu"},{t:495,l:"Dokunmatik hedefler neden 44px?"},{t:1140,l:"Karanlık modda kontrast hataları"},{t:1780,l:"Soru-cevap ve kapanış"}];
function fmt(s){return String(Math.floor(s/60)).padStart(2,"0")+":"+String(Math.floor(s%60)).padStart(2,"0")}
function render(){
  $("#pd-time").textContent=fmt(pos)+" / "+fmt(dur);
  $("#pd-spd").textContent=spd+"×";
  $("#pd-bar").style.width=Math.min(100,Math.round(pos/dur*100))+"%";
  $("#pd-ch").innerHTML=chaps.map(function(c){return '<button type="button" class="ap-item" data-ch="'+c.t+'"><strong>'+esc(c.l)+'</strong><span class="ap-badge">'+fmt(c.t)+'</span></button>'}).join("");
  $$("[data-ch]").forEach(function(b){b.onclick=function(){pos=+b.dataset.ch;toast("Bölüme atlandı");render();$('[data-ap-tab="0"]').click()}});
  $("#pd-notes").innerHTML=notes.map(function(n){return '<div class="ap-item"><div><strong>'+esc(n.txt)+'</strong><small>'+esc(n.t)+'</small></div></div>'}).join("");
}
$$("[data-spd]").forEach(function(b){b.onclick=function(){spd=parseFloat(b.dataset.spd);$$("[data-spd]").forEach(function(x){x.setAttribute("aria-pressed",String(x===b))});render()}});
$("#pd-go").onclick=function(){if(pt){clearInterval(pt);pt=null;toast("Duraklatıldı")}else{pt=setInterval(function(){pos=Math.min(dur,pos+spd*2);render()},1000);toast("Oynatılıyor")}};
$("#pd-save").onclick=function(){var v=($("#pd-note").value||"").trim();if(!v)return;notes.unshift({t:fmt(pos),txt:v});$("#pd-note").value="";render()};
initTabs();render();
`
  });

  // 33. SesKayıt Pro — Dalga Formu & Kırpma
  reg("apple-voicememos", {
    css: `.vm-wave{display:flex;align-items:center;gap:3px;height:110px;padding:10px;background:var(--card);border-radius:16px}.vm-wave i{flex:1;border-radius:4px;background:var(--accent);display:block;transition:height .18s ease}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col" style="align-items:center">
    <div id="vm-wave" class="vm-wave" style="width:100%" aria-hidden="true"></div>
    <div id="vm-dur" class="ap-kpi">00:00</div>
    <button type="button" id="vm-rec" class="ap-btn ap-btn-primary" style="width:100%">Kayıt başlat (Simülasyon)</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Kırpma aralığı</h2>
    <label class="ap-label">Başlangıç: <span id="vm-s-v">10</span>%<input id="vm-s" class="ap-range" type="range" min="0" max="45" value="10"></label>
    <label class="ap-label">Bitiş: <span id="vm-e-v">85</span>%<input id="vm-e" class="ap-range" type="range" min="55" max="100" value="85"></label>
    <button type="button" id="vm-trim" class="ap-btn ap-btn-primary">Kırpmayı uygula</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div id="vm-list" class="ap-list"></div>
</section>`,
    js: `
var rec=false,sec=0,rt=null,memos=[{n:"Müşteri brief notu",d:"01:42"},{n:"Melodi denemesi #4",d:"00:28"}];
var heights=[];for(var i=0;i<26;i++)heights.push(18+((i*17)%62));
function drawWave(){
  var s=+$("#vm-s").value||0,e=+$("#vm-e").value||100;
  $("#vm-s-v").textContent=s;$("#vm-e-v").textContent=e;
  $("#vm-wave").innerHTML=heights.map(function(h,i){
    var pct=i/heights.length*100,inRange=pct>=s&&pct<=e;
    return '<i style="height:'+h+'%;opacity:'+(inRange?1:0.25)+'"></i>';
  }).join("");
}
function drawList(){
  $("#vm-list").innerHTML=memos.map(function(m,i){return '<div class="ap-item"><div><strong>'+esc(m.n)+'</strong><small>'+esc(m.d)+'</small></div><button type="button" class="ap-btn ap-btn-sm" data-vd="'+i+'">Sil</button></div>'}).join("");
  $$("[data-vd]").forEach(function(b){b.onclick=function(){memos.splice(+b.dataset.vd,1);drawList()}});
}
$("#vm-rec").onclick=function(){
  if(rec){rec=false;clearInterval(rt);rt=null;var dur=String(Math.floor(sec/60)).padStart(2,"0")+":"+String(sec%60).padStart(2,"0");memos.unshift({n:"Yeni kayıt #"+(memos.length+1),d:dur});sec=0;this.textContent="Kayıt başlat (Simülasyon)";toast("Kayıt arşive eklendi");drawList()}
  else{rec=true;this.textContent="Kaydı durdur ve kaydet";rt=setInterval(function(){sec++;$("#vm-dur").textContent=String(Math.floor(sec/60)).padStart(2,"0")+":"+String(sec%60).padStart(2,"0");heights.shift();heights.push(14+Math.round(Math.random()*76));drawWave()},280)}
};
$("#vm-s").oninput=drawWave;$("#vm-e").oninput=drawWave;
$("#vm-trim").onclick=function(){toast("Kırpma aralığı uygulandı")};
initTabs();drawWave();drawList();
`
  });

  // 34. RitimPad 16 — 16 Adımlı Web Audio Ritim Sıralayıcı
  reg("apple-beatpad", {
    css: `.bp-row{display:grid;grid-template-columns:54px repeat(8,1fr);gap:4px;align-items:center}.bp-pad{aspect-ratio:1;border-radius:8px;border:1px solid var(--line);background:var(--card);cursor:pointer;padding:0;min-height:28px}.bp-pad[aria-pressed="true"]{background:var(--accent);border-color:transparent}.bp-pad.is-now{outline:2px solid var(--accent2)}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col">
    <div class="ap-row"><strong id="bp-bpm-lbl" class="ap-h2">120 BPM</strong><div class="ap-row-wrap"><button type="button" id="bp-play" class="ap-btn ap-btn-primary ap-btn-sm">Çal</button><button type="button" id="bp-clr" class="ap-btn ap-btn-sm">Temizle</button></div></div>
    <input id="bp-bpm" class="ap-range" type="range" min="80" max="160" value="120" aria-label="BPM hızı">
    <div id="bp-grid" class="ap-col"></div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-list">
    <button type="button" class="ap-item" data-pat="0"><div><strong>Temel Pop</strong><small>Dengeli 8 adım</small></div><span class="ap-badge">Yükle</span></button>
    <button type="button" class="ap-item" data-pat="1"><div><strong>Enerjik Elektronik</strong><small>Hızlı hi-hat deseni</small></div><span class="ap-badge">Yükle</span></button>
    <button type="button" class="ap-item" data-pat="2"><div><strong>Lo-Fi Akış</strong><small>Rahat ritim</small></div><span class="ap-badge">Yükle</span></button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">Kanal frekansları</h2><div class="ap-item"><strong>Kick</strong><span>110 Hz Sine</span></div><div class="ap-item"><strong>Snare</strong><span>220 Hz Triangle</span></div><div class="ap-item"><strong>Hi-Hat</strong><span>880 Hz Square</span></div><div class="ap-item"><strong>Synth</strong><span>440 Hz Sawtooth</span></div></div>
</section>`,
    js: `
var names=["Kick","Snare","Hi-Hat","Synth"],freqs=[110,220,880,440],types=["sine","triangle","square","sawtooth"];
var grid=[[1,0,0,0,1,0,0,0],[0,0,1,0,0,0,1,0],[1,1,1,1,1,1,1,1],[1,0,0,1,0,1,0,0]];
var pats=[
  [[1,0,0,0,1,0,0,0],[0,0,1,0,0,0,1,0],[1,1,1,1,1,1,1,1],[1,0,0,1,0,1,0,0]],
  [[1,0,1,0,1,0,1,0],[0,0,0,1,0,0,0,1],[1,1,1,1,1,1,1,1],[0,1,0,0,1,0,1,0]],
  [[1,0,0,0,0,1,0,0],[0,0,1,0,0,0,0,1],[1,0,1,0,1,0,1,0],[1,0,0,0,1,0,0,0]]
];
var step=-1,t=null,bpm=120;
function draw(){
  $("#bp-bpm-lbl").textContent=bpm+" BPM";
  $("#bp-grid").innerHTML=names.map(function(n,r){
    var pads=grid[r].map(function(v,c){return '<button type="button" class="bp-pad'+(c===step?" is-now":"")+'" data-p="'+r+':'+c+'" aria-pressed="'+(v===1)+'" aria-label="'+n+' adım '+(c+1)+'"></button>'}).join("");
    return '<div class="bp-row"><small style="font-weight:700">'+n+'</small>'+pads+'</div>';
  }).join("");
  $$("[data-p]").forEach(function(b){b.onclick=function(){var p=b.dataset.p.split(":");grid[+p[0]][+p[1]]=grid[+p[0]][+p[1]]?0:1;if(grid[+p[0]][+p[1]])playTone(freqs[+p[0]],0.08,types[+p[0]],0.05);draw()}});
}
function tick(){
  step=(step+1)%8;
  grid.forEach(function(row,r){if(row[step])playTone(freqs[r],0.09,types[r],0.05)});
  draw();
}
$("#bp-play").onclick=function(){if(t){clearInterval(t);t=null;step=-1;this.textContent="Çal";draw()}else{this.textContent="Durdur";tick();t=setInterval(tick,Math.round(60000/bpm/2))}};
$("#bp-bpm").oninput=function(){bpm=+this.value;if(t){clearInterval(t);t=setInterval(tick,Math.round(60000/bpm/2))}draw()};
$("#bp-clr").onclick=function(){grid=names.map(function(){return [0,0,0,0,0,0,0,0]});draw()};
$$("[data-pat]").forEach(function(b){b.onclick=function(){grid=pats[+b.dataset.pat].map(function(r){return r.slice()});toast("Desen yüklendi");draw();$('[data-ap-tab="0"]').click()}});
initTabs();draw();
`
  });

  // 35. AkorTuner — Gitar Akort & Metronom
  reg("apple-tuner", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col" style="align-items:center">
    <div id="tn-note" class="ap-kpi" style="font-size:48px">A4</div>
    <span id="tn-hz" class="ap-muted">440 Hz · Referans tonu</span>
    <div class="ap-grid3" style="width:100%">
      <button type="button" class="ap-btn" data-str="E2:82.4">E2</button>
      <button type="button" class="ap-btn" data-str="A2:110.0">A2</button>
      <button type="button" class="ap-btn" data-str="D3:146.8">D3</button>
      <button type="button" class="ap-btn" data-str="G3:196.0">G3</button>
      <button type="button" class="ap-btn" data-str="B3:246.9">B3</button>
      <button type="button" class="ap-btn" data-str="E4:329.6">E4</button>
    </div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col" style="align-items:center">
    <div id="ch-btns" class="ap-row-wrap"></div>
    <div id="ch-svg"></div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col" style="align-items:center">
    <div id="mt-v" class="ap-kpi">96 BPM</div>
    <input id="mt-r" class="ap-range" type="range" min="40" max="180" value="96" aria-label="Metronom hızı">
    <button type="button" id="mt-go" class="ap-btn ap-btn-primary" style="width:100%">Metronomu başlat</button>
  </div>
</section>`,
    js: `
$$("[data-str]").forEach(function(b){b.onclick=function(){var p=b.dataset.str.split(":");$("#tn-note").textContent=p[0];$("#tn-hz").textContent=p[1]+" Hz · Çalınıyor";playTone(parseFloat(p[1]),0.7,"triangle",0.09)}});
var chords={Am:[0,0,2,2,1,0],C:[0,3,2,0,1,0],G:[3,2,0,0,0,3],D:[0,0,0,2,3,2]},curCh="Am";
function drawChord(){
  $("#ch-btns").innerHTML=Object.keys(chords).map(function(k){return '<button type="button" class="ap-pill" data-chd="'+k+'" aria-pressed="'+(curCh===k)+'">'+k+'</button>'}).join("");
  $$("[data-chd]").forEach(function(b){b.onclick=function(){curCh=b.dataset.chd;drawChord()}});
  var frets=chords[curCh],s="";
  for(var i=0;i<6;i++)s+='<line x1="'+(30+i*28)+'" y1="20" x2="'+(30+i*28)+'" y2="140" stroke="var(--muted)" stroke-width="1.5"/>';
  for(var f=0;f<5;f++)s+='<line x1="30" y1="'+(20+f*30)+'" x2="170" y2="'+(20+f*30)+'" stroke="var(--muted)" stroke-width="'+(f===0?3:1.2)+'"/>';
  frets.forEach(function(fr,i){if(fr>0)s+='<circle cx="'+(30+i*28)+'" cy="'+(20+(fr-0.5)*30)+'" r="8" fill="var(--accent)"/>'});
  $("#ch-svg").innerHTML='<svg viewBox="0 0 200 160" width="180" height="144">'+s+'</svg>';
}
var mt=null,mbpm=96;
$("#mt-r").oninput=function(){mbpm=+this.value;$("#mt-v").textContent=mbpm+" BPM";if(mt){clearInterval(mt);mt=setInterval(function(){playTone(880,0.05,"square",0.04)},Math.round(60000/mbpm))}};
$("#mt-go").onclick=function(){if(mt){clearInterval(mt);mt=null;this.textContent="Metronomu başlat"}else{this.textContent="Durdur";mt=setInterval(function(){playTone(880,0.05,"square",0.04)},Math.round(60000/mbpm))}};
initTabs();drawChord();
`
  });

  // 36. KaranlıkOda Foto — Canlı Filtre & Önce/Sonra
  reg("apple-photos", {
    css: `.ph-stage{position:relative;border-radius:18px;overflow:hidden;height:210px;background:#111}.ph-layer{position:absolute;inset:0;width:100%;height:100%}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ph-stage">
    <svg id="ph-after" class="ph-layer" viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice">
      <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e3a8a"/><stop offset="1" stop-color="#f97316"/></linearGradient></defs>
      <rect width="400" height="220" fill="url(#sky)"/><circle cx="290" cy="82" r="34" fill="#fde047"/>
      <path d="M0 155 Q90 95 190 140 T400 120 V220 H0 Z" fill="#1e293b"/><path d="M0 175 Q120 135 260 168 T400 158 V220 H0 Z" fill="#0f172a"/>
    </svg>
  </div>
  <div class="ap-card ap-col">
    <label class="ap-label">Parlaklık: <span id="ph-b-v">100</span>%<input id="ph-b" class="ap-range" type="range" min="50" max="150" value="100"></label>
    <label class="ap-label">Kontrast: <span id="ph-c-v">100</span>%<input id="ph-c" class="ap-range" type="range" min="50" max="160" value="100"></label>
    <label class="ap-label">Doygunluk: <span id="ph-s-v">100</span>%<input id="ph-s" class="ap-range" type="range" min="0" max="180" value="100"></label>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-grid2">
    <button type="button" class="ap-btn" data-pf="100,100,100,0">Orijinal</button>
    <button type="button" class="ap-btn" data-pf="108,125,130,0">Sinema</button>
    <button type="button" class="ap-btn" data-pf="105,115,0,0">Siyah-Beyaz</button>
    <button type="button" class="ap-btn" data-pf="112,108,118,28">Sıcak Film</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">Renk histogramı</h2><div style="display:flex;align-items:flex-end;gap:3px;height:120px" aria-hidden="true">${[18,32,54,78,64,88,72,56,42,68,92,48,30,22].map((h,i)=>`<i style="flex:1;height:${h}%;background:${i<5?"#38bdf8":i<10?"#f59e0b":"#ef4444"};border-radius:4px"></i>`).join("")}</div></div>
</section>`,
    js: `
var sep=0;
function apply(){
  var b=$("#ph-b").value,c=$("#ph-c").value,s=$("#ph-s").value;
  $("#ph-b-v").textContent=b;$("#ph-c-v").textContent=c;$("#ph-s-v").textContent=s;
  $("#ph-after").style.filter="brightness("+b+"%) contrast("+c+"%) saturate("+s+"%) sepia("+sep+"%)";
}
["#ph-b","#ph-c","#ph-s"].forEach(function(id){$(id).oninput=apply});
$$("[data-pf]").forEach(function(btn){btn.onclick=function(){var v=btn.dataset.pf.split(",");$("#ph-b").value=v[0];$("#ph-c").value=v[1];$("#ph-s").value=v[2];sep=+v[3];apply();toast(btn.textContent+" uygulandı");$('[data-ap-tab="0"]').click()}});
initTabs();apply();
`
  });

  // 37. SerbestTuval — Canvas Çizim & Tahta
  reg("apple-freeform", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col" style="padding:10px">
    <canvas id="ff-cv" width="380" height="250" style="width:100%;height:auto;border-radius:12px;background:#ffffff;touch-action:none;border:1px solid var(--line)"></canvas>
    <div class="ap-row-wrap">
      <button type="button" class="ap-pill" data-fc="#2563eb" aria-pressed="true">Mavi</button>
      <button type="button" class="ap-pill" data-fc="#16a34a">Yeşil</button>
      <button type="button" class="ap-pill" data-fc="#dc2626">Kırmızı</button>
      <button type="button" class="ap-pill" data-fc="#111827">Siyah</button>
      <button type="button" id="ff-clr" class="ap-btn ap-btn-sm">Temizle</button>
    </div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <div class="ap-row"><input id="ff-ni" class="ap-input" type="text" placeholder="Yapışkan not ekle" aria-label="Yapışkan not"><button type="button" id="ff-na" class="ap-btn ap-btn-primary">Ekle</button></div>
    <div id="ff-notes" class="ap-list"></div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col"><label class="ap-label">Fırça kalınlığı: <span id="ff-sz-v">4</span> px<input id="ff-sz" class="ap-range" type="range" min="2" max="16" value="4"></label></div>
</section>`,
    js: `
var cv=$("#ff-cv"),ctx=cv&&cv.getContext?cv.getContext("2d"):null,color="#2563eb",size=4,drawOn=false;
var notes=["Ana sayfa akışını sadeleştir","Yeni ikon setini dene"];
function pos(e){var r=cv.getBoundingClientRect();return {x:(e.clientX-r.left)*(cv.width/r.width),y:(e.clientY-r.top)*(cv.height/r.height)}}
if(ctx){
  cv.onpointerdown=function(e){drawOn=true;var p=pos(e);ctx.beginPath();ctx.moveTo(p.x,p.y)};
  cv.onpointermove=function(e){if(!drawOn)return;var p=pos(e);ctx.strokeStyle=color;ctx.lineWidth=size;ctx.lineCap="round";ctx.lineTo(p.x,p.y);ctx.stroke()};
  cv.onpointerup=cv.onpointerleave=function(){drawOn=false};
}
$$("[data-fc]").forEach(function(b){b.onclick=function(){color=b.dataset.fc;$$("[data-fc]").forEach(function(x){x.setAttribute("aria-pressed",String(x===b))})}});
$("#ff-clr").onclick=function(){if(ctx)ctx.clearRect(0,0,cv.width,cv.height);toast("Tuval temizlendi")};
$("#ff-sz").oninput=function(){size=+this.value;$("#ff-sz-v").textContent=size};
function drawNotes(){$("#ff-notes").innerHTML=notes.map(function(n){return '<div class="ap-item" style="background:#fef3c7;color:#78350f"><strong>'+esc(n)+'</strong></div>'}).join("")}
$("#ff-na").onclick=function(){var v=($("#ff-ni").value||"").trim();if(!v)return;notes.unshift(v);$("#ff-ni").value="";drawNotes()};
initTabs();drawNotes();
`
  });

  // 38. KitapOkur — Tipografik E-Kitap Okuyucu
  reg("apple-books", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="bk-page" class="ap-card ap-col" style="line-height:1.72">
    <small id="bk-ch" class="ap-muted">Bölüm 1 · Sabah Işığı</small>
    <p id="bk-txt">Deniz kenarındaki küçük taş evde sabah her zaman aynı sessizlikle başlardı. Masanın üzerinde yarım kalmış bir defter ve soğumuş bir fincan dururdu.</p>
    <button type="button" id="bk-quote" class="ap-btn ap-btn-sm" style="align-self:flex-start">Alıntı olarak kaydet</button>
  </div>
  <div class="ap-row-wrap">
    <button type="button" class="ap-pill" data-bkt="paper">Kağıt</button>
    <button type="button" class="ap-pill" data-bkt="sepia" aria-pressed="true">Sepya</button>
    <button type="button" class="ap-pill" data-bkt="night">Gece</button>
    <button type="button" id="bk-fs-m" class="ap-btn ap-btn-sm">A−</button>
    <button type="button" id="bk-fs-p" class="ap-btn ap-btn-sm">A+</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div id="bk-chs" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <h2 class="ap-h2">Kaydedilen alıntılar</h2>
  <div id="bk-qs" class="ap-list"></div>
</section>`,
    js: `
var chs=[
  {t:"Bölüm 1 · Sabah Işığı",b:"Deniz kenarındaki küçük taş evde sabah her zaman aynı sessizlikle başlardı. Masanın üzerinde yarım kalmış bir defter ve soğumuş bir fincan dururdu."},
  {t:"Bölüm 2 · Harita",b:"Çekmeceden çıkarılan eski çizimlerde hiç gidilmemiş koyların adları yazılıydı. Her çizgi yeni bir yolculuğun sessiz daveti gibiydi."},
  {t:"Bölüm 3 · Akşamüstü",b:"Rüzgâr batıdan dönünce tepedeki çam ağaçları uğuldamaya başladı. Dönüş yolu beklenenden kısa sürdü."}
];
var cur=0,fs=16,quotes=[];
function render(){
  $("#bk-ch").textContent=chs[cur].t;$("#bk-txt").textContent=chs[cur].b;$("#bk-txt").style.fontSize=fs+"px";
  $("#bk-chs").innerHTML=chs.map(function(c,i){return '<button type="button" class="ap-item" data-bc="'+i+'"><strong>'+esc(c.t)+'</strong><span class="ap-badge">'+(cur===i?"Açık":"Oku")+'</span></button>'}).join("");
  $$("[data-bc]").forEach(function(b){b.onclick=function(){cur=+b.dataset.bc;render();$('[data-ap-tab="0"]').click()}});
  $("#bk-qs").innerHTML=quotes.length?quotes.map(function(q){return '<div class="ap-card"><p>“'+esc(q)+'”</p></div>'}).join(""):'<p class="ap-empty">Henüz alıntı kaydedilmedi.</p>';
}
$$("[data-bkt]").forEach(function(b){b.onclick=function(){
  var k=b.dataset.bkt,el=$("#bk-page");
  if(k==="paper"){el.style.background="#ffffff";el.style.color="#18181b"}
  else if(k==="sepia"){el.style.background="#fffaf0";el.style.color="#282018"}
  else{el.style.background="#18181b";el.style.color="#f4f4f5"}
  $$("[data-bkt]").forEach(function(x){x.setAttribute("aria-pressed",String(x===b))});
}});
$("#bk-fs-m").onclick=function(){fs=Math.max(13,fs-2);render()};
$("#bk-fs-p").onclick=function(){fs=Math.min(24,fs+2);render()};
$("#bk-quote").onclick=function(){quotes.unshift(chs[cur].b);toast("Alıntı kaydedildi");render()};
initTabs();render();
`
  });

  // 39. GündemBülten — Kürasyonlu Haber Okuyucu
  reg("apple-news", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="nw-cats" class="ap-scroll-x"></div>
  <div id="nw-list" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">Konular</h2><div class="ap-row-wrap"><span class="ap-badge">Teknoloji</span><span class="ap-badge">Tasarım</span><span class="ap-badge">Bilim</span><span class="ap-badge">Ekonomi</span></div></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <h2 class="ap-h2">Okuma listesi</h2>
  <div id="nw-saved" class="ap-list"></div>
</section>`,
    js: `
var items=[
  {id:1,c:"Teknoloji",t:"Yeni nesil mobil işlemcilerde pil ömrü artışı",m:"3 dk okuma",s:false},
  {id:2,c:"Tasarım",t:"2027 arayüz trendleri: sade tipografi ve yüksek kontrast",m:"4 dk okuma",s:true},
  {id:3,c:"Bilim",t:"Güneş enerjili depolamada yeni verimlilik rekoru",m:"5 dk okuma",s:false},
  {id:4,c:"Ekonomi",t:"KOBİ'lerde dijital ödeme alışkanlıkları raporu",m:"2 dk okuma",s:false}
];
var cat="Tümü";
function render(){
  var cats=["Tümü","Teknoloji","Tasarım","Bilim","Ekonomi"];
  $("#nw-cats").innerHTML=cats.map(function(c){return '<button type="button" class="ap-pill" data-nc="'+c+'" aria-pressed="'+(cat===c)+'">'+c+'</button>'}).join("");
  $$("[data-nc]").forEach(function(b){b.onclick=function(){cat=b.dataset.nc;render()}});
  var vis=items.filter(function(x){return cat==="Tümü"||x.c===cat});
  $("#nw-list").innerHTML=vis.map(function(x){return '<div class="ap-card ap-col"><div class="ap-row"><span class="ap-badge">'+esc(x.c)+'</span><button type="button" class="ap-btn ap-btn-sm" data-ns="'+x.id+'">'+(x.s?"Kayıtlı":"Kaydet")+'</button></div><strong style="font-size:15px">'+esc(x.t)+'</strong><small class="ap-muted">'+esc(x.m)+'</small></div>'}).join("");
  $$("[data-ns]").forEach(function(b){b.onclick=function(){var it=items.find(function(x){return x.id==b.dataset.ns});if(it){it.s=!it.s;render()}}});
  var sv=items.filter(function(x){return x.s});
  $("#nw-saved").innerHTML=sv.length?sv.map(function(x){return '<div class="ap-item"><div><strong>'+esc(x.t)+'</strong><small>'+esc(x.c)+'</small></div><span class="ap-badge">'+esc(x.m)+'</span></div>'}).join(""):'<p class="ap-empty">Henüz kayıtlı haber yok.</p>';
}
initTabs();render();
`
  });

  // 40. RenkKontrast WCAG — Renk Uyumu & WCAG
  reg("apple-colorstudio", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="wc-box" class="ap-card ap-col" style="padding:20px">
    <strong style="font-size:20px">Canlı kontrast önizlemesi</strong>
    <span style="font-size:13px">Metin okunabilirliği AA ve AAA düzeyinde ölçülür.</span>
  </div>
  <div class="ap-grid2">
    <label class="ap-label">Ön plan<input id="wc-fg" class="ap-input" type="color" value="#f8fafc"></label>
    <label class="ap-label">Arka plan<input id="wc-bg" class="ap-input" type="color" value="#0f172a"></label>
  </div>
  <div class="ap-row"><div id="wc-ratio" class="ap-kpi">17.8:1</div><span id="wc-grade" class="ap-badge">AAA Geçti</span><button type="button" id="wc-swap" class="ap-btn ap-btn-sm">Değiştir</button></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div id="wc-pal" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">Hazır çiftler</h2><div class="ap-grid2"><button type="button" class="ap-btn" data-wp="#ffffff:#1d4ed8">Mavi</button><button type="button" class="ap-btn" data-wp="#111827:#fef08a">Sarı</button><button type="button" class="ap-btn" data-wp="#ecfdf5:#065f46">Zümrüt</button><button type="button" class="ap-btn" data-wp="#f8fafc:#18181b">Antrasit</button></div></div>
</section>`,
    js: `
function rgb(h){var n=parseInt(h.slice(1),16);return [(n>>16)&255,(n>>8)&255,n&255]}
function lum(h){var a=rgb(h).map(function(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*a[0]+0.7152*a[1]+0.0722*a[2]}
function render(){
  var fg=$("#wc-fg").value,bg=$("#wc-bg").value;
  var l1=lum(fg),l2=lum(bg),r=(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
  $("#wc-box").style.color=fg;$("#wc-box").style.background=bg;
  $("#wc-ratio").textContent=r.toFixed(2)+":1";
  $("#wc-grade").textContent=r>=7?"AAA Geçti":r>=4.5?"AA Geçti":r>=3?"Büyük AA":"Düşük";
  var c=rgb(bg);
  $("#wc-pal").innerHTML=[0.2,0.5,1,1.3,1.6].map(function(m,i){
    var hex="#"+c.map(function(v){return Math.min(255,Math.round(v*m)).toString(16).padStart(2,"0")}).join("");
    return '<div class="ap-item"><span style="width:28px;height:28px;border-radius:8px;background:'+hex+';display:block;border:1px solid var(--line)"></span><strong>Ton '+(i+1)+'</strong><span>'+hex+'</span></div>';
  }).join("");
}
$("#wc-fg").oninput=render;$("#wc-bg").oninput=render;
$("#wc-swap").onclick=function(){var f=$("#wc-fg").value;$("#wc-fg").value=$("#wc-bg").value;$("#wc-bg").value=f;render()};
$$("[data-wp]").forEach(function(b){b.onclick=function(){var p=b.dataset.wp.split(":");$("#wc-fg").value=p[0];$("#wc-bg").value=p[1];render();$('[data-ap-tab="0"]').click()}});
initTabs();render();
`
  });
})(typeof window !== "undefined" ? window : globalThis);
