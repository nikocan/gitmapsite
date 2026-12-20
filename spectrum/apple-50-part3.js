/* Gitmapp Apple 50 — Bölüm 3 (21–30): Finans, İş ve Günlük Araçlar */
(function (root) {
  "use strict";
  const reg = root.GitmappApple50 && root.GitmappApple50.register;
  if (!reg) return;

  // 21. CüzdanPass — Dijital Kartlar & NFC
  reg("apple-wallet", {
    css: `.wl-card{border-radius:18px;padding:18px;color:#fff;cursor:pointer;border:1px solid rgba(255,255,255,0.16);text-align:left;width:100%;font:inherit;min-height:112px;display:flex;flex-direction:column;justify-content:space-between}.wl-card.is-sel{box-shadow:0 0 0 2px var(--accent)}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="wl-stack" class="ap-col"></div>
  <button type="button" id="wl-nfc" class="ap-btn ap-btn-primary">Temassız Ödeme Hazırla (Demo)</button>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <h2 id="wl-tx-head" class="ap-h2">Son hareketler</h2>
  <div id="wl-tx" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Kart kontrolü</h2>
    <div class="ap-row"><span id="wl-frz-lbl">Kart aktif</span><button type="button" id="wl-frz" class="ap-pill" aria-pressed="false">Kartı dondur</button></div>
    <label class="ap-label">Günlük limit: <span id="wl-lim-v">15.000 ₺</span><input id="wl-lim" class="ap-range" type="range" min="1000" max="50000" step="1000" value="15000"></label>
  </div>
</section>`,
    js: `
var cards=[
  {name:"Ana Banka Kartı",num:"•••• 4821",bal:42800,bg:"linear-gradient(135deg,#1d4ed8,#0f172a)",tx:[["Kahve Dükkanı","-145 ₺"],["Market Alışverişi","-1.240 ₺"],["Maaş / Havale","+38.000 ₺"]]},
  {name:"Seyahat & Mil",num:"•••• 9034",bal:18450,bg:"linear-gradient(135deg,#0f766e,#062c2b)",tx:[["Uçak Bileti","-3.620 ₺"],["Otel Kapora","-2.100 ₺"]]},
  {name:"İstanbul Ulaşım",num:"PASS 109",bal:340,bg:"linear-gradient(135deg,#b45309,#451a03)",tx:[["Metro Geçişi","-27 ₺"],["Vapur Hattı","-32 ₺"]]}
];
var cur=0,frozen=false;
function render(){
  $("#wl-stack").innerHTML=cards.map(function(c,i){
    return '<button type="button" class="wl-card'+(cur===i?" is-sel":"")+'" data-wc="'+i+'" style="background:'+c.bg+'"><div class="ap-row"><strong>'+esc(c.name)+'</strong><span style="font-size:12px;opacity:.85">'+esc(c.num)+'</span></div><div class="ap-kpi" style="font-size:26px">'+fmtTRY(c.bal)+'</div></button>';
  }).join("");
  $$("[data-wc]").forEach(function(b){b.onclick=function(){cur=+b.dataset.wc;render()}});
  var c=cards[cur];$("#wl-tx-head").textContent=c.name+" hareketleri";
  $("#wl-tx").innerHTML=c.tx.map(function(t){return '<div class="ap-item"><strong>'+esc(t[0])+'</strong><span>'+esc(t[1])+'</span></div>'}).join("");
}
$("#wl-nfc").onclick=function(){if(frozen){toast("Kart dondurulmuş durumda");return}playTone(784,0.12,"sine",0.06);toast("Demo NFC sinyali hazır")};
$("#wl-frz").onclick=function(){frozen=!frozen;this.setAttribute("aria-pressed",String(frozen));this.textContent=frozen?"Donduruldu":"Kartı dondur";$("#wl-frz-lbl").textContent=frozen?"Kart geçici olarak kapalı":"Kart aktif"};
$("#wl-lim").oninput=function(){$("#wl-lim-v").textContent=fmtTRY(this.value)};
initTabs();render();
`
  });

  // 22. PiyasaNabız — Canlı Borsa & Portföy
  reg("apple-stocks", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col">
    <div class="ap-row"><div><strong id="st-sym" class="ap-h2">THYAO</strong><div id="st-name" class="ap-muted">Türk Hava Yolları</div></div><span id="st-chg" class="ap-badge">+%2,4</span></div>
    <div id="st-price" class="ap-kpi">₺312,50</div>
    <div id="st-chart"></div>
  </div>
  <div id="st-watch" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col"><span class="ap-muted">Sanal portföy değeri</span><div id="st-pval" class="ap-kpi">₺0</div><small id="st-cash" class="ap-muted">Nakit: ₺50.000</small></div>
  <div id="st-hold" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Demo emir girişi</h2>
    <p id="st-order-lbl" class="ap-muted">Seçili: THYAO</p>
    <label class="ap-label">Adet (pay)<input id="st-qty" class="ap-input" type="number" min="1" value="10"></label>
    <div class="ap-grid2"><button type="button" id="st-buy" class="ap-btn ap-btn-primary">Sanal Al</button><button type="button" id="st-sell" class="ap-btn">Sanal Sat</button></div>
  </div>
</section>`,
    js: `
var stocks=[
  {sym:"THYAO",name:"Türk Hava Yolları",price:312.5,chg:"+%2,4",pts:[298,301,300,305,309,308,312.5],qty:20},
  {sym:"ASELS",name:"Aselsan",price:78.4,chg:"+%1,8",pts:[75,76.2,75.8,77,76.5,77.9,78.4],qty:40},
  {sym:"GARAN",name:"Garanti BBVA",price:128.0,chg:"-%0,6",pts:[131,130,129.5,128.8,129.2,128.4,128],qty:0},
  {sym:"BIMAS",name:"BİM Mağazalar",price:518.0,chg:"+%3,1",pts:[498,502,505,503,510,514,518],qty:5}
];
var cur=0,cash=50000;
function render(){
  var s=stocks[cur];
  $("#st-sym").textContent=s.sym;$("#st-name").textContent=s.name;
  $("#st-price").textContent="₺"+s.price.toFixed(2).replace(".",",");
  $("#st-chg").textContent=s.chg;$("#st-order-lbl").textContent="Seçili: "+s.sym+" ("+s.price+" ₺)";
  var mn=Math.min.apply(null,s.pts),mx=Math.max.apply(null,s.pts);
  var pts=s.pts.map(function(v,i){return (i*46+8)+","+(84-(v-mn)/(mx-mn+1)*66)}).join(" ");
  $("#st-chart").innerHTML='<svg viewBox="0 0 292 94" style="width:100%"><polyline points="'+pts+'" fill="none" stroke="'+(s.chg[0]==="-"?"#ff453a":"#30d158")+'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  $("#st-watch").innerHTML=stocks.map(function(x,i){return '<button type="button" class="ap-item" data-sk="'+i+'"><div><strong>'+x.sym+'</strong><small>'+esc(x.name)+'</small></div><div style="text-align:right"><strong>₺'+x.price.toFixed(1).replace(".",",")+'</strong><small>'+x.chg+'</small></div></button>'}).join("");
  $$("[data-sk]").forEach(function(b){b.onclick=function(){cur=+b.dataset.sk;render()}});
  var total=cash;
  stocks.forEach(function(x){total+=x.qty*x.price});
  $("#st-pval").textContent=fmtTRY(total);$("#st-cash").textContent="Nakit: "+fmtTRY(cash);
  $("#st-hold").innerHTML=stocks.filter(function(x){return x.qty>0}).map(function(x){return '<div class="ap-item"><div><strong>'+x.sym+'</strong><small>'+x.qty+' pay</small></div><span>'+fmtTRY(x.qty*x.price)+'</span></div>'}).join("")||'<p class="ap-empty">Henüz hisse yok.</p>';
}
$("#st-buy").onclick=function(){var s=stocks[cur],q=Math.max(1,+$("#st-qty").value||1),cost=q*s.price;if(cost>cash){toast("Yetersiz demo nakit");return}cash-=cost;s.qty+=q;toast(q+" pay "+s.sym+" alındı (demo)");render()};
$("#st-sell").onclick=function(){var s=stocks[cur],q=Math.max(1,+$("#st-qty").value||1);if(q>s.qty){toast("Yetersiz pay");return}s.qty-=q;cash+=q*s.price;toast(q+" pay "+s.sym+" satıldı (demo)");render()};
initTabs();render();
`
  });

  // 23. ZarfBütçe — Sıfır Tabanlı Zarf Bütçe
  reg("apple-budget", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col"><span class="ap-muted">Dağıtılmamış gelir</span><div id="bg-rem" class="ap-kpi">₺0</div><small class="ap-muted">Aylık gelir: ₺48.500</small></div>
  <div id="bg-envs" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Gider kaydet</h2>
    <label class="ap-label">Zarf<select id="bg-sel" class="ap-select"></select></label>
    <label class="ap-label">Tutar (₺)<input id="bg-amt" class="ap-input" type="number" min="1" value="350"></label>
    <button type="button" id="bg-spend" class="ap-btn ap-btn-primary">Zarftan düş</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">Aylık bütçe özeti</h2><div id="bg-sum" class="ap-list"></div></div>
</section>`,
    js: `
var income=48500,envs=[
  {n:"Kira & Faturalar",plan:22000,spent:19500},
  {n:"Market & Mutfak",plan:11000,spent:6200},
  {n:"Ulaşım",plan:4500,spent:2100},
  {n:"Birikim Hedefi",plan:8000,spent:0}
];
function render(){
  var planned=envs.reduce(function(a,e){return a+e.plan},0);
  var left=income-planned;
  $("#bg-rem").textContent=fmtTRY(left);
  $("#bg-envs").innerHTML=envs.map(function(e,i){
    var pct=Math.min(100,Math.round(e.spent/Math.max(1,e.plan)*100));
    return '<div class="ap-card ap-col"><div class="ap-row"><strong>'+esc(e.n)+'</strong><span class="ap-badge">Kalan '+fmtTRY(e.plan-e.spent)+'</span></div><div class="ap-prog"><i style="width:'+pct+'%"></i></div><div class="ap-row"><small class="ap-muted">Plan '+fmtTRY(e.plan)+' · Harcanan '+fmtTRY(e.spent)+'</small><div class="ap-row-wrap"><button type="button" class="ap-btn ap-btn-sm" data-ep="-500:'+i+'">−</button><button type="button" class="ap-btn ap-btn-sm" data-ep="500:'+i+'">+</button></div></div></div>';
  }).join("");
  $$("[data-ep]").forEach(function(b){b.onclick=function(){var p=b.dataset.ep.split(":");envs[+p[1]].plan=Math.max(0,envs[+p[1]].plan+Number(p[0]));render()}});
  $("#bg-sel").innerHTML=envs.map(function(e,i){return '<option value="'+i+'">'+esc(e.n)+'</option>'}).join("");
  var totSpent=envs.reduce(function(a,e){return a+e.spent},0);
  $("#bg-sum").innerHTML='<div class="ap-item"><strong>Toplam planlanan</strong><span>'+fmtTRY(planned)+'</span></div><div class="ap-item"><strong>Toplam harcanan</strong><span>'+fmtTRY(totSpent)+'</span></div><div class="ap-item"><strong>Tasarruf oranı</strong><span class="ap-badge">%'+Math.round((income-totSpent)/income*100)+'</span></div>';
}
$("#bg-spend").onclick=function(){
  var i=+$("#bg-sel").value||0,amt=+$("#bg-amt").value||0;if(amt<=0)return;
  envs[i].spent+=amt;toast(fmtTRY(amt)+" düşüldü");render();$('[data-ap-tab="0"]').click();
};
initTabs();render();
`
  });

  // 24. SerbestFatura — Süre Sayacı & KDV/Stopaj
  reg("apple-invoice", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col" style="align-items:center">
    <span class="ap-muted">Canlı çalışma sayacı</span>
    <div id="inv-tm" class="ap-kpi" style="font-size:38px">01:24:00</div>
    <label class="ap-label" style="width:100%">Saatlik ücret (₺)<input id="inv-rate" class="ap-input" type="number" min="100" value="1500"></label>
    <div class="ap-grid2" style="width:100%"><button type="button" id="inv-go" class="ap-btn ap-btn-primary">Sayacı başlat</button><button type="button" id="inv-push" class="ap-btn">Kaleme aktar</button></div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <div class="ap-row"><h2 class="ap-h2">Fatura kalemleri</h2><button type="button" id="inv-kdv" class="ap-pill" aria-pressed="true">KDV %20</button></div>
    <button type="button" id="inv-stp" class="ap-pill" aria-pressed="false" style="align-self:flex-start">Stopaj %20 (Serbest Meslek)</button>
    <div id="inv-items" class="ap-list"></div>
    <div class="ap-row"><input id="inv-desc" class="ap-input" type="text" placeholder="Hizmet kalemi" aria-label="Hizmet kalemi"><input id="inv-amt" class="ap-input" type="number" value="4000" aria-label="Tutar" style="max-width:110px"></div>
    <button type="button" id="inv-add" class="ap-btn ap-btn-primary">Kalem ekle</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <span class="ap-badge" style="align-self:flex-start">Taslak Önizleme</span>
    <h2 class="ap-h2">Kıyı Tasarım · #FT-2026-041</h2>
    <div id="inv-sum" class="ap-list"></div>
  </div>
</section>`,
    js: `
var sec=5040,t=null,kdvOn=true,stpOn=false;
var rows=[{d:"UI/UX Tasarım Paketi",a:12000},{d:"Mobil Prototip Teslimi",a:6400}];
function fmt(s){return String(Math.floor(s/3600)).padStart(2,"0")+":"+String(Math.floor((s%3600)/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")}
function render(){
  $("#inv-tm").textContent=fmt(sec);
  $("#inv-items").innerHTML=rows.map(function(r,i){return '<div class="ap-item"><strong>'+esc(r.d)+'</strong><div class="ap-row-wrap"><span>'+fmtTRY(r.a)+'</span><button type="button" class="ap-btn ap-btn-sm" data-ir="'+i+'">Sil</button></div></div>'}).join("");
  $$("[data-ir]").forEach(function(b){b.onclick=function(){rows.splice(+b.dataset.ir,1);render()}});
  var sub=rows.reduce(function(a,r){return a+r.a},0),kdv=kdvOn?sub*0.2:0,stp=stpOn?sub*0.2:0,net=sub+kdv-stp;
  $("#inv-sum").innerHTML='<div class="ap-item"><strong>Ara toplam</strong><span>'+fmtTRY(sub)+'</span></div><div class="ap-item"><strong>KDV (%20)</strong><span>'+fmtTRY(kdv)+'</span></div><div class="ap-item"><strong>Stopaj (%20)</strong><span>−'+fmtTRY(stp)+'</span></div><div class="ap-item"><strong>Tahsil edilecek</strong><strong style="color:var(--accent-ink)">'+fmtTRY(net)+'</strong></div>';
}
$("#inv-go").onclick=function(){if(t){clearInterval(t);t=null;this.textContent="Devam et"}else{this.textContent="Durdur";t=setInterval(function(){sec++;$("#inv-tm").textContent=fmt(sec)},1000)}};
$("#inv-push").onclick=function(){var hrs=sec/3600,rate=+$("#inv-rate").value||1500;rows.push({d:"Zamanlı çalışma ("+hrs.toFixed(1)+" sa)",a:Math.round(hrs*rate)});toast("Kaleme aktarıldı");render()};
$("#inv-kdv").onclick=function(){kdvOn=!kdvOn;this.setAttribute("aria-pressed",String(kdvOn));render()};
$("#inv-stp").onclick=function(){stpOn=!stpOn;this.setAttribute("aria-pressed",String(stpOn));render()};
$("#inv-add").onclick=function(){var d=($("#inv-desc").value||"").trim(),a=+$("#inv-amt").value||0;if(!d||a<=0)return;rows.push({d:d,a:a});$("#inv-desc").value="";render()};
initTabs();render();
`
  });

  // 25. HesapBöl — Grup Masrafı Çözücü
  reg("apple-split", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="sp-list" class="ap-list"></div>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Ortak masraf ekle</h2>
    <label class="ap-label">Açıklama<input id="sp-d" class="ap-input" type="text" placeholder="Örn. Akşam yemeği"></label>
    <div class="ap-grid2">
      <label class="ap-label">Ödeyen<select id="sp-p" class="ap-select"><option>Deniz</option><option>Ela</option><option>Mert</option></select></label>
      <label class="ap-label">Tutar (₺)<input id="sp-a" class="ap-input" type="number" min="1" value="900"></label>
    </div>
    <button type="button" id="sp-add" class="ap-btn ap-btn-primary">Masrafı ekle</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <h2 class="ap-h2">Net bakiyeler</h2>
  <div id="sp-bal" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <h2 class="ap-h2">En az transfer planı</h2>
  <div id="sp-plan" class="ap-list"></div>
</section>`,
    js: `
var people=["Deniz","Ela","Mert"];
var exps=[{d:"Konaklama kapora",p:"Deniz",a:3600},{d:"Market alışverişi",p:"Ela",a:1200},{d:"Yakıt",p:"Mert",a:900}];
function render(){
  $("#sp-list").innerHTML=exps.map(function(e){return '<div class="ap-item"><div><strong>'+esc(e.d)+'</strong><small>Ödeyen: '+esc(e.p)+'</small></div><span class="ap-badge">'+fmtTRY(e.a)+'</span></div>'}).join("");
  var tot=exps.reduce(function(s,e){return s+e.a},0),share=tot/people.length;
  var bal={};people.forEach(function(p){bal[p]=-share});
  exps.forEach(function(e){bal[e.p]+=e.a});
  $("#sp-bal").innerHTML=people.map(function(p){var b=Math.round(bal[p]);return '<div class="ap-item"><strong>'+p+'</strong><span class="ap-badge" style="color:'+(b>=0?"#059669":"#c2410c")+'">'+(b>=0?"+":"")+fmtTRY(b)+'</span></div>'}).join("");
  var debtors=people.map(function(p){return {p:p,v:bal[p]}}).filter(function(x){return x.v<-1}).sort(function(a,b){return a.v-b.v});
  var creds=people.map(function(p){return {p:p,v:bal[p]}}).filter(function(x){return x.v>1}).sort(function(a,b){return b.v-a.v});
  var tx=[],i=0,j=0;
  while(i<debtors.length&&j<creds.length){
    var pay=Math.min(-debtors[i].v,creds[j].v);
    tx.push({from:debtors[i].p,to:creds[j].p,amt:Math.round(pay)});
    debtors[i].v+=pay;creds[j].v-=pay;
    if(Math.abs(debtors[i].v)<1)i++;if(Math.abs(creds[j].v)<1)j++;
  }
  $("#sp-plan").innerHTML=tx.length?tx.map(function(t){return '<div class="ap-item"><strong>'+t.from+' → '+t.to+'</strong><span class="ap-badge">'+fmtTRY(t.amt)+'</span></div>'}).join(""):'<p class="ap-empty">Herkes eşit durumda.</p>';
}
$("#sp-add").onclick=function(){var d=($("#sp-d").value||"").trim(),a=+$("#sp-a").value||0;if(!d||a<=0)return;exps.unshift({d:d,p:$("#sp-p").value,a:a});$("#sp-d").value="";toast("Masraf eklendi");render()};
initTabs();render();
`
  });

  // 26. HesapPro Bilimsel — Bilimsel Hesap & Çevirici
  reg("apple-calculator", {
    css: `.ca-disp{background:var(--card);border-radius:18px;padding:18px 16px;text-align:right}.ca-keys{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.ca-k{font:inherit;font-size:18px;font-weight:650;min-height:50px;border-radius:14px;border:1px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer}.ca-op{background:var(--accent);color:var(--on-accent);border-color:transparent}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ca-disp"><div id="ca-expr" class="ap-muted" style="min-height:18px">0</div><div id="ca-val" class="ap-kpi" style="font-size:38px">0</div></div>
  <div id="ca-keys" class="ca-keys"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-row"><h2 class="ap-h2">İşlem geçmişi</h2><button type="button" id="ca-clr" class="ap-btn ap-btn-sm">Temizle</button></div>
  <div id="ca-hist" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Birim çevirici</h2>
    <label class="ap-label">Tür<select id="cv-type" class="ap-select"><option value="len">Kilometre → Mil</option><option value="wt">Kilogram → Pound</option><option value="tmp">Santigrat → Fahrenheit</option></select></label>
    <label class="ap-label">Değer<input id="cv-in" class="ap-input" type="number" value="10"></label>
    <div id="cv-out" class="ap-kpi">6,21 mi</div>
  </div>
</section>`,
    js: `
var buf="0",hist=[],keys=[["C","k"],["√","k"],["x²","k"],["÷","op"],["7","k"],["8","k"],["9","k"],["×","op"],["4","k"],["5","k"],["6","k"],["−","op"],["1","k"],["2","k"],["3","k"],["+","op"],["π","k"],["0","k"],[".","k"],["=","op"]];
function safeEval(expr){
  var norm=expr.replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-").replace(/[^0-9+\\-*/().]/g,"");
  if(!norm)return 0;
  try{var v=Function("return ("+norm+")")();return Number.isFinite(v)?+v.toFixed(6):0}catch(e){return null}
}
function render(){
  $("#ca-val").textContent=buf;
  $("#ca-hist").innerHTML=hist.length?hist.map(function(h){return '<div class="ap-item"><strong>'+esc(h)+'</strong></div>'}).join(""):'<p class="ap-empty">Henüz işlem yapılmadı.</p>';
}
$("#ca-keys").innerHTML=keys.map(function(k){return '<button type="button" class="ca-k'+(k[1]==="op"?" ca-op":"")+'" data-k="'+k[0]+'">'+k[0]+'</button>'}).join("");
$$("[data-k]").forEach(function(b){b.onclick=function(){
  var k=b.dataset.k;
  if(k==="C"){buf="0";$("#ca-expr").textContent="0"}
  else if(k==="π"){buf=buf==="0"?"3.1416":buf+"3.1416"}
  else if(k==="√"){var r=safeEval(buf);if(r!==null&&r>=0){var sqr=Math.sqrt(r);hist.unshift("√("+buf+") = "+(+sqr.toFixed(4)));buf=String(+sqr.toFixed(4))}}
  else if(k==="x²"){var v=safeEval(buf);if(v!==null&&Number.isFinite(v)){var sq=+(v*v).toFixed(4);hist.unshift("("+buf+")² = "+sq);buf=String(sq)}}
  else if(k==="="){var res=safeEval(buf);if(res!==null&&Number.isFinite(res)){$("#ca-expr").textContent=buf+" =";hist.unshift(buf+" = "+res);buf=String(res)}else{toast("Geçersiz ifade")}}
  else{buf=buf==="0"&&/[0-9]/.test(k)?k:buf+k}
  render();
}});
$("#ca-clr").onclick=function(){hist=[];render()};
function conv(){
  var t=$("#cv-type").value,v=parseFloat($("#cv-in").value)||0,out="";
  if(t==="len")out=(v*0.621371).toFixed(2).replace(".",",")+" mi";
  else if(t==="wt")out=(v*2.20462).toFixed(2).replace(".",",")+" lb";
  else out=(v*9/5+32).toFixed(1).replace(".",",")+" °F";
  $("#cv-out").textContent=out;
}
$("#cv-type").onchange=conv;$("#cv-in").oninput=conv;
initTabs();render();conv();
`
  });

  // 27. OdaÖlçü & Boya — 2D Kroki & Boya Hesabı
  reg("apple-measure", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-card ap-col">
    <h2 class="ap-h2">2D oda krokisi</h2>
    <div id="ms-svg"></div>
    <div class="ap-grid3">
      <div class="ap-card-soft"><small class="ap-muted">Zemin</small><strong id="ms-area">20 m²</strong></div>
      <div class="ap-card-soft"><small class="ap-muted">Duvar</small><strong id="ms-wall">50 m²</strong></div>
      <div class="ap-card-soft"><small class="ap-muted">Çevre</small><strong id="ms-per">18 m</strong></div>
    </div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Oda ölçülerini gir</h2>
    <label class="ap-label">En (m): <span id="ms-wv">4.0</span><input id="ms-w" class="ap-range" type="range" min="2" max="10" step="0.5" value="4"></label>
    <label class="ap-label">Boy (m): <span id="ms-lv">5.0</span><input id="ms-l" class="ap-range" type="range" min="2" max="12" step="0.5" value="5"></label>
    <label class="ap-label">Tavan yüksekliği (m): <span id="ms-hv">2.8</span><input id="ms-h" class="ap-range" type="range" min="2.2" max="4" step="0.1" value="2.8"></label>
    <label class="ap-label">Kat sayısı<select id="ms-coat" class="ap-select"><option value="1">1 Kat</option><option value="2" selected>2 Kat</option><option value="3">3 Kat</option></select></label>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Malzeme listesi</h2>
    <div id="ms-mat" class="ap-list"></div>
  </div>
</section>`,
    js: `
function render(){
  var w=+$("#ms-w").value||4,l=+$("#ms-l").value||5,h=+$("#ms-h").value||2.8,coat=+$("#ms-coat").value||2;
  $("#ms-wv").textContent=w.toFixed(1);$("#ms-lv").textContent=l.toFixed(1);$("#ms-hv").textContent=h.toFixed(1);
  var area=w*l,per=2*(w+l),wall=Math.max(4,per*h-3.6);
  var liters=Math.ceil((wall*coat)/10);
  $("#ms-area").textContent=area.toFixed(1).replace(".",",")+" m²";
  $("#ms-wall").textContent=wall.toFixed(1).replace(".",",")+" m²";
  $("#ms-per").textContent=per.toFixed(1).replace(".",",")+" m";
  var rw=Math.min(200,w*22),rh=Math.min(130,l*15),x=(280-rw)/2,y=(160-rh)/2;
  $("#ms-svg").innerHTML='<svg viewBox="0 0 280 160" style="width:100%"><rect x="'+x+'" y="'+y+'" width="'+rw+'" height="'+rh+'" rx="4" fill="color-mix(in srgb,var(--accent) 14%,transparent)" stroke="var(--accent)" stroke-width="2.5"/><text x="140" y="'+(y-7)+'" text-anchor="middle" fill="var(--ink)" font-size="11" font-weight="700">'+w.toFixed(1)+' m</text><text x="'+(x-8)+'" y="84" text-anchor="end" fill="var(--ink)" font-size="11" font-weight="700">'+l.toFixed(1)+' m</text></svg>';
  $("#ms-mat").innerHTML='<div class="ap-item"><strong>Boya ihtiyacı ('+coat+' kat)</strong><span class="ap-badge">'+liters+' L</span></div><div class="ap-item"><strong>Tahmini boya tutarı</strong><span>'+fmtTRY(liters*240)+'</span></div><div class="ap-item"><strong>Süpürgelik uzunluğu</strong><span>'+per.toFixed(1)+' m</span></div>';
}
["#ms-w","#ms-l","#ms-h","#ms-coat"].forEach(function(id){$(id).oninput=render});
initTabs();render();
`
  });

  // 28. QRKart Stüdyo — Prosedürel QR & Kartvizit
  reg("apple-qr", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div id="qr-card" class="ap-card ap-col" style="background:#111827;color:#fff;min-height:150px;justify-content:space-between">
    <div id="qr-c-name" class="ap-kpi" style="font-size:24px">Deniz Kaya</div>
    <div><div id="qr-c-role" style="font-size:13px;opacity:.85">Ürün Tasarımcısı</div><div id="qr-c-mail" style="font-size:12px;opacity:.75">deniz@ornek.tr</div></div>
  </div>
  <label class="ap-label">Ad soyad<input id="qr-n" class="ap-input" type="text" value="Deniz Kaya"></label>
  <label class="ap-label">Unvan<input id="qr-r" class="ap-input" type="text" value="Ürün Tasarımcısı"></label>
  <label class="ap-label">E-posta<input id="qr-m" class="ap-input" type="email" value="deniz@ornek.tr"></label>
  <div class="ap-row-wrap">
    <button type="button" class="ap-pill" data-qbg="#111827">Antrasit</button>
    <button type="button" class="ap-pill" data-qbg="#1e3a8a">Lacivert</button>
    <button type="button" class="ap-pill" data-qbg="#065f46">Zümrüt</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col" style="align-items:center">
    <div id="qr-svg"></div>
    <p class="ap-muted">Girdiğiniz bilgilerden üretilmiş temsili QR matrisi</p>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">vCard çıktısı</h2><pre id="qr-vc" style="white-space:pre-wrap;font-size:12px;background:var(--card);padding:12px;border-radius:12px;margin:0"></pre></div>
</section>`,
    js: `
function hash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function render(){
  var n=$("#qr-n").value||"Ad Soyad",r=$("#qr-r").value||"",m=$("#qr-m").value||"";
  $("#qr-c-name").textContent=n;$("#qr-c-role").textContent=r;$("#qr-c-mail").textContent=m;
  var vc="BEGIN:VCARD\\nVERSION:3.0\\nFN:"+n+"\\nTITLE:"+r+"\\nEMAIL:"+m+"\\nEND:VCARD";
  $("#qr-vc").textContent=vc;
  var seed=hash(vc),rects="";
  for(var y=0;y<11;y++)for(var x=0;x<11;x++){
    var corner=(x<3&&y<3)||(x>7&&y<3)||(x<3&&y>7);
    seed=Math.imul(seed^13,1103515245)>>>0;
    if(corner||((seed>>16)&1))rects+='<rect x="'+(x*16+12)+'" y="'+(y*16+12)+'" width="13" height="13" rx="3" fill="#111827"/>';
  }
  $("#qr-svg").innerHTML='<svg viewBox="0 0 200 200" width="184" height="184" style="background:#fff;border-radius:16px">'+rects+'</svg>';
}
["#qr-n","#qr-r","#qr-m"].forEach(function(id){$(id).oninput=render});
$$("[data-qbg]").forEach(function(b){b.onclick=function(){$("#qr-card").style.background=b.dataset.qbg}});
initTabs();render();
`
  });

  // 29. GarajYakıt — Yakıt & Araç Bakım
  reg("apple-cargarage", {
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ap-grid2">
    <div class="ap-card-soft"><small class="ap-muted">Ortalama tüketim</small><div id="cg-avg" class="ap-kpi" style="font-size:24px">6,8 L</div></div>
    <div class="ap-card-soft"><small class="ap-muted">Km başı maliyet</small><div id="cg-cost" class="ap-kpi" style="font-size:24px">₺3,12</div></div>
  </div>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Dolum ekle</h2>
    <div class="ap-grid2">
      <label class="ap-label">Mesafe (km)<input id="cg-km" class="ap-input" type="number" min="10" value="480"></label>
      <label class="ap-label">Litre (L)<input id="cg-l" class="ap-input" type="number" min="1" step="0.5" value="32"></label>
    </div>
    <label class="ap-label">Litre fiyatı (₺)<input id="cg-p" class="ap-input" type="number" step="0.5" value="44.5"></label>
    <button type="button" id="cg-add" class="ap-btn ap-btn-primary">Dolumu kaydet</button>
  </div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col"><h2 class="ap-h2">Son dolumlar</h2><div id="cg-list" class="ap-list"></div></div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-list">
    <div class="ap-item"><div><strong>Yağ ve filtre bakımı</strong><small>2.400 km kaldı</small></div><span class="ap-badge">Yaklaşıyor</span></div>
    <div class="ap-item"><div><strong>Lastik değişimi</strong><small>Kış lastiği takılı</small></div><span class="ap-badge">Tamam</span></div>
    <div class="ap-item"><div><strong>Genel muayene</strong><small>8 ay kaldı</small></div><span class="ap-badge">Normal</span></div>
  </div>
</section>`,
    js: `
var logs=[{km:520,l:35.4,p:44.0},{km:490,l:33.1,p:44.2},{km:540,l:36.2,p:44.5}];
function render(){
  var tk=0,tl=0,tc=0;
  logs.forEach(function(x){tk+=x.km;tl+=x.l;tc+=x.l*x.p});
  $("#cg-avg").textContent=(tl/Math.max(1,tk)*100).toFixed(1).replace(".",",")+" L";
  $("#cg-cost").textContent="₺"+(tc/Math.max(1,tk)).toFixed(2).replace(".",",");
  $("#cg-list").innerHTML=logs.map(function(x){return '<div class="ap-item"><div><strong>'+x.km+' km · '+x.l+' L</strong><small>'+(x.l/x.km*100).toFixed(1).replace(".",",")+' L/100km</small></div><span>'+fmtTRY(x.l*x.p)+'</span></div>'}).join("");
}
$("#cg-add").onclick=function(){
  var km=+$("#cg-km").value||0,l=+$("#cg-l").value||0,p=+$("#cg-p").value||44;
  if(km<=0||l<=0)return;logs.unshift({km:km,l:l,p:p});toast("Dolum kaydedildi");render();
};
initTabs();render();
`
  });

  // 30. EtkinlikGeriSayım — Canlı Geri Sayım & Bilet
  reg("apple-eventpass", {
    css: `.ep-hero{background:linear-gradient(145deg,var(--accent),#2a1a42);color:#fff;border-radius:20px;padding:18px;display:flex;flex-direction:column;gap:8px}.ep-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center}.ep-box{background:rgba(255,255,255,0.16);border-radius:12px;padding:8px 4px}`,
    html: `
<section class="ap-panel" data-ap-panel="0" role="tabpanel" aria-labelledby="tab-0">
  <div class="ep-hero">
    <span style="font-size:11px;font-weight:700;opacity:.85">YAKLAŞAN ETKİNLİK</span>
    <strong id="ep-title" style="font-size:22px">Akustik Kış Konseri</strong>
    <div id="ep-cd" class="ep-grid"></div>
  </div>
  <div id="ep-list" class="ap-list"></div>
</section>
<section class="ap-panel" data-ap-panel="1" role="tabpanel" aria-labelledby="tab-1" hidden>
  <div class="ap-card ap-col">
    <span class="ap-badge" style="align-self:flex-start">Dijital Bilet</span>
    <h2 id="ep-bt" class="ap-h2">Akustik Kış Konseri</h2>
    <div class="ap-item"><strong>Mekân</strong><span>Harbiye Sahne</span></div>
    <div class="ap-item"><strong>Koltuk</strong><span>Blok A · Sıra 4 · No 12</span></div>
    <div class="ap-item"><strong>Kapı açılışı</strong><span>19:15</span></div>
  </div>
</section>
<section class="ap-panel" data-ap-panel="2" role="tabpanel" aria-labelledby="tab-2" hidden>
  <div class="ap-card ap-col">
    <h2 class="ap-h2">Yeni geri sayım ekle</h2>
    <label class="ap-label">Etkinlik adı<input id="ep-n" class="ap-input" type="text" placeholder="Örn. Ege Tatili"></label>
    <label class="ap-label">Kaç gün sonra<input id="ep-d" class="ap-input" type="number" min="1" max="365" value="18"></label>
    <button type="button" id="ep-add" class="ap-btn ap-btn-primary">Geri sayıma ekle</button>
  </div>
</section>`,
    js: `
var base=Date.now();
var evs=[
  {n:"Akustik Kış Konseri",ts:base+12*86400000+5*3600000,loc:"Harbiye Sahne"},
  {n:"Tasarım Zirvesi 2027",ts:base+29*86400000,loc:"Zorlu PSM"},
  {n:"Bahar Yürüyüşü",ts:base+64*86400000,loc:"Likya Yolu"}
];
var cur=0;
function render(){
  var e=evs[cur]||evs[0],diff=Math.max(0,e.ts-Date.now());
  var d=Math.floor(diff/86400000),h=Math.floor(diff%86400000/3600000),m=Math.floor(diff%3600000/60000),s=Math.floor(diff%60000/1000);
  $("#ep-title").textContent=e.n;$("#ep-bt").textContent=e.n;
  $("#ep-cd").innerHTML=[["Gün",d],["Saat",h],["Dk",m],["Sn",s]].map(function(x){return '<div class="ep-box"><strong style="font-size:20px;display:block">'+x[1]+'</strong><small style="font-size:10px">'+x[0]+'</small></div>'}).join("");
  $("#ep-list").innerHTML=evs.map(function(x,i){var days=Math.max(0,Math.ceil((x.ts-Date.now())/86400000));return '<button type="button" class="ap-item" data-ei="'+i+'"><div><strong>'+esc(x.n)+'</strong><small>'+esc(x.loc)+'</small></div><span class="ap-badge">'+days+' gün</span></button>'}).join("");
  $$("[data-ei]").forEach(function(b){b.onclick=function(){cur=+b.dataset.ei;render()}});
}
$("#ep-add").onclick=function(){var n=($("#ep-n").value||"").trim(),d=Math.max(1,+$("#ep-d").value||7);if(!n)return;evs.unshift({n:n,ts:Date.now()+d*86400000,loc:"Planlanan"});cur=0;$("#ep-n").value="";toast("Geri sayım eklendi");render();$('[data-ap-tab="0"]').click()};
initTabs();render();setInterval(render,1000);
`
  });
})(typeof window !== "undefined" ? window : globalThis);
