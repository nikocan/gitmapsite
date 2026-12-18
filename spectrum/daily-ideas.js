/* Account-private research and editable sample templates. Source strings are displayed as text. */
(function(root){
 const safeLayout=new Set(["ticaret","sosyal","is","oyun","egitim","kesfet","medya","arac"]);
 const safeSource=x=>/^https:\/\/(?:news\.ycombinator\.com\/item\?id=\d+|github\.com\/[a-z\d-]+\/[a-z\d._-]+)$/i.test(x||"")?x:null;
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const tone=x=>/^#[\da-f]{6}$/i.test(x||"")?x:"#60a5fa";
 const layoutBadge={
  ticaret:"Mağaza & Sepet",
  sosyal:"Topluluk & Akış",
  is:"İş & Yönetim",
  oyun:"Oyun & Skor",
  egitim:"Eğitim & Kurs",
  kesfet:"Keşif & Harita",
  medya:"Medya & İçerik",
  arac:"Yazılım & Araç"
 };
 function mockCanvas(layout,stepIdx){
  if(layout==="ticaret"){
   return '<div class="viz-grid"><div class="viz-card"><b>Ürün Vitrini</b><span class="viz-bar" style="width:76%"></span><span class="viz-pill">Sepete ekle</span></div><div class="viz-card"><b>Hızlı Özet</b><span class="viz-bar" style="width:58%"></span><span class="viz-pill alt">Adım 0'+(stepIdx+1)+'</span></div></div>';
  }
  if(layout==="oyun"){
   return '<div class="viz-arena"><div class="viz-tiles"><i></i><i></i><i></i><i></i></div><div class="viz-ball"></div><div class="viz-paddle"></div></div>';
  }
  if(layout==="sosyal"){
   return '<div class="viz-feed"><div class="viz-row"><span class="viz-dot"></span><div><b>Akış kartı</b><span class="viz-bar" style="width:84%"></span></div></div><div class="viz-row"><span class="viz-dot alt"></span><div><b>Topluluk yanıtı</b><span class="viz-bar" style="width:66%"></span></div></div></div>';
  }
  if(layout==="egitim"||layout==="medya"){
   return '<div class="viz-media"><div class="viz-play"><span>▶</span></div><div class="viz-list"><span class="viz-bar" style="width:88%"></span><span class="viz-bar" style="width:64%"></span><span class="viz-pill">Bölüm 0'+(stepIdx+1)+'</span></div></div>';
  }
  return '<div class="viz-dash"><div class="viz-kpis"><div><small>Aktif Akış</small><b>%94</b></div><div><small>Ekran</small><b>0'+(stepIdx+1)+'/03</b></div></div><div class="viz-bars"><i style="height:42%"></i><i style="height:68%"></i><i style="height:54%"></i><i style="height:86%"></i><i style="height:74%"></i></div></div>';
 }
 function draftHtml(d){
  const layout=safeLayout.has(d.layout)?d.layout:"arac";
  const screens=(Array.isArray(d.screens)&&d.screens.length?d.screens:["Başlangıç","Çalışma alanı","Sonuç"]).slice(0,3);
  const accent=tone(d.accent);
  const screenText=screens.map((x,i)=>'<section class="scene" '+(i?'hidden':'')+'><div class="scene-top"><span class="step-tag">Ekran 0'+(i+1)+' / 0'+screens.length+'</span><span class="mode-tag">'+esc(layoutBadge[layout]||"Tasarım")+'</span></div><h2>'+esc(x)+'</h2>'+mockCanvas(layout,i)+'<p class="goal">'+esc(d.goal)+'</p><div class="scene-actions">'+(i>0?'<button type="button" class="ghost" data-step="'+(i-1)+'">← Önceki</button>':'')+(i<screens.length-1?'<button type="button" data-step="'+(i+1)+'">Sonraki ekran →</button>':'<span class="done-note">Bu akışı Stüdyo’da kendi ürünün olarak düzenleyebilirsin.</span>')+'</div></section>').join("");
  return '<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(d.title)+'</title><style>*{box-sizing:border-box}html{color-scheme:dark;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.22) transparent}body{margin:0;background:radial-gradient(120% 90% at 90% 0%,color-mix(in srgb,var(--accent) 18%,transparent),transparent 60%),#0e121b;color:#f4f7fc;font:14px/1.5 Inter,system-ui,sans-serif;--accent:'+accent+'}main{max-width:740px;margin:auto;padding:clamp(14px,3.6vw,28px)}header{display:grid;gap:6px;margin-bottom:14px}.kicker{display:inline-flex;align-items:center;gap:6px;width:fit-content;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.04em;color:#dce7f8;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12)}h1{font-size:clamp(21px,4.5vw,30px);line-height:1.18;letter-spacing:-.025em;margin:2px 0 0;overflow-wrap:anywhere}header p{margin:0;color:#aeb9ce;font-size:13px}nav{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 14px}button{font:inherit;font-weight:600;cursor:pointer;color:#0e121b;border:0;border-radius:10px;background:var(--accent);padding:9px 14px;min-height:38px}nav button[aria-pressed=false],button.ghost{color:#e6edf9;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12)}button:focus-visible{outline:2px solid #fff;outline-offset:2px}.scene{border-radius:18px;background:rgba(24,30,44,.92);border:1px solid rgba(255,255,255,.11);padding:clamp(14px,3vw,22px);display:grid;gap:12px}.scene-top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.step-tag,.mode-tag{font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:999px;background:rgba(255,255,255,.07);color:#c7d3e8}.mode-tag{color:var(--accent)}.scene h2{margin:0;font-size:18px;letter-spacing:-.015em}.goal{margin:0;color:#c0cbe0;font-size:13.5px;line-height:1.55}.scene-actions{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:4px}.done-note{font-size:12px;color:#9eb0ce}.viz-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}.viz-card,.viz-row{padding:12px;border-radius:13px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);display:grid;gap:8px}.viz-bar{display:block;height:7px;border-radius:99px;background:rgba(255,255,255,.22)}.viz-pill{display:inline-flex;width:fit-content;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:600;background:color-mix(in srgb,var(--accent) 22%,transparent);color:var(--accent)}.viz-pill.alt{background:rgba(255,255,255,.09);color:#e4ecfa}.viz-arena{padding:16px;border-radius:14px;background:radial-gradient(circle at 50% 25%,color-mix(in srgb,var(--accent) 24%,transparent),#121629);display:grid;gap:16px;justify-items:center}.viz-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;width:100%}.viz-tiles i{height:14px;border-radius:6px;background:var(--accent);opacity:.65}.viz-ball{width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 0 12px var(--accent)}.viz-paddle{width:76px;height:9px;border-radius:99px;background:var(--accent)}.viz-feed{display:grid;gap:8px}.viz-row{grid-template-columns:28px 1fr;align-items:center}.viz-dot{width:28px;height:28px;border-radius:50%;background:var(--accent)}.viz-dot.alt{background:#34d399}.viz-media{display:grid;grid-template-columns:96px 1fr;gap:12px;align-items:center;padding:12px;border-radius:13px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09)}.viz-play{height:76px;border-radius:11px;background:color-mix(in srgb,var(--accent) 24%,transparent);display:grid;place-items:center;font-size:22px;color:var(--accent)}.viz-list{display:grid;gap:8px}.viz-dash{display:grid;grid-template-columns:1fr 1.2fr;gap:10px;padding:12px;border-radius:13px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09)}.viz-kpis{display:grid;grid-template-columns:1fr 1fr;gap:8px}.viz-kpis div{padding:10px;border-radius:10px;background:rgba(255,255,255,.05)}.viz-kpis small{display:block;color:#9eb0ce;font-size:11px}.viz-kpis b{font-size:18px;color:var(--accent)}.viz-bars{display:flex;align-items:flex-end;gap:8px;height:78px;padding:6px 4px 0}.viz-bars i{flex:1;border-radius:6px 6px 2px 2px;background:linear-gradient(180deg,var(--accent),color-mix(in srgb,var(--accent) 30%,transparent))}</style><body data-l="'+layout+'"><main><header><span class="kicker">GİTMAPP · ETKİLEŞİMLİ TASARIM ÖRNEĞİ</span><h1>'+esc(d.title)+'</h1><p>'+esc(d.category)+' · İlham amaçlı örnek ekranlar, gerçek kullanıcı verisi içermez.</p></header><nav aria-label="Örnek ekranlar">'+screens.map((x,i)=>'<button type="button" data-step="'+i+'" aria-pressed="'+(!i)+'">0'+(i+1)+' · '+esc(x)+'</button>').join("")+'</nav>'+screenText+'</main><script>const pages=[...document.querySelectorAll(".scene")],tabs=[...document.querySelectorAll("nav button")];document.addEventListener("click",e=>{const b=e.target.closest("[data-step]");if(!b)return;const i=+b.dataset.step;pages.forEach((p,j)=>p.hidden=i!==j);tabs.forEach((p,j)=>p.setAttribute("aria-pressed",String(i===j)));});<\/script></body></html>';
 }
 function factory({React,html,api}){
  const {useEffect,useRef,useState}=React;
  const vg=root.GitmappVisualGuide?root.GitmappVisualGuide({React,html}):null;
  const VisualPageHero=vg?.VisualPageHero;
  const CardVisual=vg?.CardVisual;
  return function DailyIdeas({manage=false,onStudio,account}){
   const [state,setState]=useState(null),[selected,select]=useState(null),[error,fail]=useState(""),[pending,wait]=useState(false),[filter,change]=useState("");
   const ref=useRef(null),request=useRef(0);
   async function reload(){const id=++request.current;try{const result=await api("GET","/api/discovery/daily-ideas");if(id===request.current){setState(result);fail("");}}catch(e){if(id===request.current)fail(e.message);}}
   useEffect(()=>{reload();const timer=manage?setInterval(reload,12000):null;return()=>{request.current++;if(timer)clearInterval(timer);};},[account,manage]);
   useEffect(()=>{
    const dlg=ref.current;
    if(!selected||!dlg)return;
    if(!dlg.open)dlg.showModal();
    let pressedOutside=false;
    const isOutside=e=>{const r=dlg.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom};
    const onDown=e=>{pressedOutside=isOutside(e)};
    const onUp=e=>{if(pressedOutside&&isOutside(e))select(null)};
    dlg.addEventListener("pointerdown",onDown);
    dlg.addEventListener("pointerup",onUp);
    return()=>{
     dlg.removeEventListener("pointerdown",onDown);
     dlg.removeEventListener("pointerup",onUp);
     if(dlg.open)dlg.close();
    };
   },[selected]);
   async function act(method,path,body){
    if(pending)return;
    wait(true);fail("");
    try{await api(method,"/api/discovery/daily-ideas"+path,body);await reload();}catch(e){fail(e.message);}finally{wait(false);}
   }
   if(!manage&&!state?.ideas?.length)return null;
   const ideas=state?.ideas||[],visible=ideas.filter(x=>!filter||x.category===filter).slice(0,manage?90:30);
   const categories=[...new Set(ideas.map(x=>x.category))];
   const heroActions=manage?html`
    <button class="btn" type="button" disabled=${pending||!state} onClick=${()=>act("PUT","",{enabled:!state.enabled})}>${state?.enabled?"Günlük araştırmayı durdur":"Günlük araştırmayı aç"}</button>
    <button class="btn g" type="button" disabled=${pending||!state?.enabled||state?.last?.phase==="running"} onClick=${()=>act("POST","/run",{})}>${pending?"Araştırılıyor…":"Şimdi yeni fikir tara"}</button>
   `:null;
   return html`<section class="gm-ideas-wrap" aria-label="Günlük fikirler">
    ${VisualPageHero?html`<${VisualPageHero}
      headingTag="h2"
      eyebrow=${manage?"Günlük Araştırma · Sana Özel":"Keşfet · İlham Kartları"}
      title=${manage?"Günlük Fikir Laboratuvarı":"Sana Özel Günlük Uygulama Fikirleri"}
      description=${manage?"GitHub ve teknoloji topluluklarından her sabah 09.00’da öne çıkan en fazla 30 ürün fikrini senin için derler, etkileşimli örnek ekran taslağına çevirir. Taslaklar yalnızca kendi hesabında görünür.":"İlham alabileceğin hazır uygulama konseptleri. Her kartın içinde tıklanabilir örnek ekranlar bulunur; beğendiğini tek dokunuşla Stüdyo’da kendi markana uyarlayabilirsin."}
      scene="daily-ideas"
      actions=${heroActions}
      steps=${[
       {title:"Kategorini seç",desc:"İş, e-ticaret, oyun veya yazılım araçları arasından ilgini çeken fikri filtrele."},
       {title:"Örnek ekranları incele",desc:"Bir karta dokununca 3 adımlı etkileşimli tasarım önizlemesi açılır."},
       {title:"Stüdyo’da taslağa al",desc:"Beğendiğin akışı kendi projen olarak açıp Türkçe talimatlarla özelleştir."}
      ]}
      legend=${[
       {label:"Etkileşim sayısı",text:"Topluluk ilgisini gösterir, satış veya gelir kanıtı değildir.",color:"#60a5fa"},
       {label:"Örnek ekranlar",text:"Yalnızca tasarım taslağıdır; gerçek müşteri verisi içermez.",color:"#34d399"}
      ]}
    />`:html`<h2>${manage?"Günlük Fikir Laboratuvarı":"Günlük fikirler · Sana özel"}</h2>`}

    ${manage&&(state?.nextAt||state?.last)&&html`<div class="gm-ideas-controls">
      <div class="gm-ideas-status">
       ${state?.nextAt&&html`<strong>Sonraki otomatik tarama: ${new Intl.DateTimeFormat("tr-TR",{timeZone:"Europe/Istanbul",dateStyle:"short",timeStyle:"short"}).format(state.nextAt)}</strong>`}
       ${state?.last&&html`<span role="status">${state.last.day} · ${state.last.phase==="running"?"Kaynaklar taranıyor…":state.last.count+" / 30 yeni fikir hazır"} · ${(state.last.sources||[]).map(s=>s.name+": "+(s.ok?s.count+" aday":"erişilemedi")).join(" · ")}</span>`}
      </div>
    </div>`}

    ${error&&html`<p role="alert" class="box">${error}</p>`}

    ${ideas.length>0&&html`<div class="gm-ideas-filter-bar">
      <label for="gm-daily-ideas-cat">Kategori</label>
      <select id="gm-daily-ideas-cat" value=${filter} onChange=${e=>change(e.target.value)}>
       <option value="">Tümü (${ideas.length})</option>
       ${categories.map(cat=>html`<option key=${cat} value=${cat}>${cat}</option>`)}
      </select>
    </div>`}

    ${visible.length>0?html`<div class="gm-ideas-grid">${visible.map(d=>{
     const c=tone(d.accent);
     return html`<button key=${d.identity} class="gm-idea-card" style=${{"--card-c":c}} type="button" aria-haspopup="dialog" onClick=${()=>select(d)}>
      ${CardVisual&&html`<${CardVisual} kind=${safeLayout.has(d.layout)?d.layout:"arac"} color=${c} tag=${d.category}/>`}
      <div class="gm-idea-card-head"><h3 class="gm-idea-card-title">${d.title}</h3></div>
      <p class="gm-idea-card-desc">${d.goal||d.description||"3 ekranlı etkileşimli uygulama taslağı; inceleyip Stüdyo’da kendi fikrine dönüştürebilirsin."}</p>
      <div class="gm-idea-card-foot">
       <span>${d.source||"Kaynak"}${d.signal?" · "+d.signal+" etkileşim":""}</span>
       <span class="gm-idea-card-cta">Örnek ekranları gör →</span>
      </div>
     </button>`;
    })}</div>`:manage&&html`<p class="sub">Henüz derlenmiş günlük fikir yok. Yukarıdan “Günlük araştırmayı aç” ve “Şimdi yeni fikir tara” adımlarıyla ilk fikir kartlarını oluşturabilirsin.</p>`}

    ${selected&&html`<dialog ref=${ref} class="gm-idea-dialog" closedby="any" onCancel=${()=>select(null)} aria-labelledby="gm-idea-dlg-title">
      <header class="gm-idea-dlg-head">
       <div>
        <span class="gm-vhero-eyebrow"><i aria-hidden="true"></i><span>${selected.category} · Etkileşimli Tasarım Örneği</span></span>
        <h1 id="gm-idea-dlg-title">${selected.title}</h1>
       </div>
       <button class="btn g s" type="button" onClick=${()=>select(null)}>Kapat</button>
      </header>
      <div class="gm-idea-dlg-body">
       <div class="gm-idea-explain">
        <span aria-hidden="true" style=${{fontSize:"18px",lineHeight:1}}>💡</span>
        <div><strong>Bu önizleme nedir?</strong> Aşağıda fikrin 3 örnek ekran akışını tıklayarak deneyebilirsin. Bu ekranlar gerçek veri içermez; beğenirsen <strong>Stüdyo’da taslağa al</strong> düğmesiyle kendi projen olarak açıp Türkçe komutlarla düzenleyebilirsin.</div>
       </div>
       ${(selected.description||selected.goal)&&html`<p style=${{margin:0,fontSize:"13.5px",lineHeight:1.55,color:"var(--vg-muted)"}}>${selected.description||selected.goal}</p>`}
       <div class="gm-idea-meta-strip">
        <span class="gm-idea-meta-pill">Kaynak: ${selected.source||"Topluluk"}</span>
        ${safeSource(selected.url)&&html`<a class="gm-idea-meta-pill" href=${safeSource(selected.url)} target="_blank" rel="noopener noreferrer">Kaynağı aç ↗</a>`}
        <span class="gm-idea-meta-pill">${selected.signal||0} etkileşim · yalnızca ilgi göstergesi (satış kanıtı değil)</span>
       </div>
       <div class="gm-idea-frame-wrap">
        <div class="gm-idea-frame-bar">
         <span class="gm-idea-frame-dots" aria-hidden="true"><i></i><i></i><i></i></span>
         <span>Etkileşimli Taslak Önizlemesi · Sekmelere tıklayarak ekranları gez</span>
        </div>
        <iframe title="Etkileşimli taslak" sandbox="allow-scripts" srcDoc=${draftHtml(selected)}/>
       </div>
      </div>
      <footer class="gm-idea-dlg-foot">
       <small>Stüdyo’da açıldığında kendi başlığın, renklerin ve özelliklerinle yeniden şekillendirebilirsin.</small>
       <button class="btn" type="button" onClick=${()=>onStudio({seven:true,title:selected.title,kind:selected.layout==="oyun"?"game":"app",html:draftHtml(selected),previewDevice:"desktop",templatePrompt:"Bu örnek akışı kendi ürünün için yeniden tasarla. Önce ekranları ve doğrulanması gereken varsayımları netleştir."})}>Stüdyo’da taslağa al</button>
      </footer>
     </dialog>`}
   </section>`;
  };
 }
 factory.draftHtml=draftHtml;
 root.GitmappDailyIdeas=factory;
})(typeof window==="undefined"?globalThis:window);
