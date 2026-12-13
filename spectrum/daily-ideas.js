/* Account-private research and editable sample templates. Source strings are displayed as text. */
(function(root){
 const safeLayout=new Set(["ticaret","sosyal","is","oyun","egitim","kesfet","medya","arac"]);
 const safeSource=x=>/^https:\/\/(?:news\.ycombinator\.com\/item\?id=\d+|github\.com\/[a-z\d-]+\/[a-z\d._-]+)$/i.test(x||"")?x:null;
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const tone=x=>/^#[\da-f]{6}$/i.test(x||"")?x:"#c7b8ff";
 const motifs={ticaret:"▣",sosyal:"◌",is:"▤",oyun:"✦",egitim:"☰",kesfet:"⌖",medya:"◈",arac:"□"};
 function draftHtml(d){
  const layout=safeLayout.has(d.layout)?d.layout:"arac",screens=d.screens.slice(0,3);
  const screenText=screens.map((x,i)=>'<section class="scene" '+(i?'hidden':'')+'><small>0'+(i+1)+' / 03</small><h2>'+esc(x)+'</h2><div class="shape"><b>'+motifs[layout]+'</b><span>'+esc(d.title)+'</span></div><p>'+esc(d.goal)+'</p>'+(i<screens.length-1?'<button type="button" data-step="'+(i+1)+'">Sonraki ekran →</button>':'')+'</section>').join("");
  return '<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(d.title)+'</title><style>*{box-sizing:border-box}body{margin:0;background:#10121c;color:#f6f7fb;font:16px system-ui,sans-serif;--accent:'+tone(d.accent)+'}main{max-width:820px;margin:auto;padding:clamp(18px,5vw,60px)}header small,p{color:#bbc4da}h1{font-size:clamp(34px,8vw,68px);margin:.22em 0}.scene{border-radius:24px;background:#212637;padding:clamp(16px,4vw,35px)}button{font:inherit;cursor:pointer;color:#141621;border:0;border-radius:10px;background:var(--accent);padding:10px 14px}nav{display:flex;gap:6px;flex-wrap:wrap;margin:16px 0}nav button[aria-pressed=false]{color:#edf1fb;background:#30384c}.shape{display:grid;align-items:center;gap:14px;border-radius:14px;min-height:150px;background:#2d344c;padding:20px}.shape b{font-size:3rem;color:var(--accent)}body[data-l=kesfet] .shape{background-image:linear-gradient(50deg, transparent 44%, #4c4a6e 46%, transparent 50%),linear-gradient(135deg,transparent 33%,#4b515e 35%,transparent 39%);place-items:center}body[data-l=oyun] .shape{place-items:center;background:radial-gradient(circle at center,#5b3358,#231d38)}body[data-l=sosyal] .shape{grid-template-columns:80px 1fr;border-radius:100px}body[data-l=ticaret] .shape{grid-template-columns:1fr 2fr;background:linear-gradient(115deg,#44384c,#545263)}body[data-l=is] .shape{border-inline:8px solid var(--accent)}body[data-l=egitim] .shape{background:repeating-linear-gradient(0deg,#29384a 0 27px,#394b64 28px 29px)}body[data-l=medya] .shape{grid-template-columns:1fr 1fr;background:linear-gradient(145deg,#513e65 50%,#33384f 50%)}button:focus-visible{outline:3px solid white;outline-offset:3px}</style><body data-l="'+layout+'"><main><header><small>GİTMAPP · TASARIM ÖRNEĞİ</small><h1>'+esc(d.title)+'</h1><p>'+esc(d.category)+' · Örnek ekranlar, gerçek veri içermez.</p></header><nav aria-label="Ekranlar">'+screens.map((x,i)=>'<button type="button" data-step="'+i+'" aria-pressed="'+(!i)+'">'+esc(x)+'</button>').join("")+'</nav>'+screenText+'</main><script>const pages=[...document.querySelectorAll(".scene")],tabs=[...document.querySelectorAll("nav button")];document.addEventListener("click",e=>{const b=e.target.closest("[data-step]");if(!b)return;const i=+b.dataset.step;pages.forEach((p,j)=>p.hidden=i!==j);tabs.forEach((p,j)=>p.setAttribute("aria-pressed",String(i===j)));});<\/script></body></html>';
 }
 function factory({React,html,api}){
  const {useEffect,useRef,useState}=React;
  return function DailyIdeas({manage=false,onStudio,account}){
   const [state,setState]=useState(null),[selected,select]=useState(null),[error,fail]=useState(""),[pending,wait]=useState(false),[filter,change]=useState("");
   const ref=useRef(null),request=useRef(0);
   async function reload(){const id=++request.current;try{const result=await api("GET","/api/discovery/daily-ideas");if(id===request.current){setState(result);fail("");}}catch(e){if(id===request.current)fail(e.message);}}
   useEffect(()=>{reload();const timer=manage?setInterval(reload,12000):null;return()=>{request.current++;if(timer)clearInterval(timer);};},[account,manage]);
   useEffect(()=>{if(selected){ref.current.showModal();return()=>{if(ref.current?.open)ref.current.close();};}},[selected]);
   async function act(method,path,body){
    if(pending)return;
    wait(true);fail("");
    try{await api(method,"/api/discovery/daily-ideas"+path,body);await reload();}catch(e){fail(e.message);}finally{wait(false);}
   }
   if(!manage&&!state?.ideas?.length)return null;
   const ideas=state?.ideas||[],visible=ideas.filter(x=>!filter||x.category===filter).slice(0,manage?90:30);
   return html`<section class="box" style=${{padding:"18px",margin:"16px 0",overflowWrap:"anywhere"}} aria-label="Günlük fikirler">
    <h2>${manage?"Günlük Fikir Laboratuvarı":"Günlük fikirler · Sana özel"}</h2>
    ${manage&&html`<p>Her gün 09.00 Türkiye saatinde en çok 30 yeni fikir. Gerçek aday sayısı kaynaklara göre değişir. Taslaklar Keşfet ve Şablonlar’da yalnız hesabına görünür.</p>
     <div style=${{display:"flex",flexWrap:"wrap",gap:"8px"}}><button class="btn" type="button" disabled=${pending||!state} onClick=${()=>act("PUT","",{enabled:!state.enabled})}>${state?.enabled?"Durdur":"Otomasyonu aç"}</button><button class="btn g" type="button" disabled=${pending||!state?.enabled||state?.last?.phase==="running"} onClick=${()=>act("POST","/run",{})}>${pending?"İşleniyor…":"Şimdi araştır"}</button></div>
     ${state?.nextAt&&html`<p>Sonraki: ${new Intl.DateTimeFormat("tr-TR",{timeZone:"Europe/Istanbul",dateStyle:"short",timeStyle:"short"}).format(state.nextAt)}</p>`}
     ${state?.last&&html`<p role="status">${state.last.day} · ${state.last.phase==="running"?"Araştırılıyor":state.last.count+" / 30 yeni fikir"} ${state.last.sources.map(s=>s.name+": "+(s.ok?s.count+" kaynak adayı":"erişilemedi")).join(" · ")}</p>`}`}
    ${error&&html`<p role="alert">${error}</p>`}
    ${ideas.length>0&&html`<label>Kategori <select value=${filter} onChange=${e=>change(e.target.value)}><option value="">Tümü</option>${[...new Set(ideas.map(x=>x.category))].map(cat=>html`<option key=${cat}>${cat}</option>`)}</select></label>`}
    <div style=${{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,205px),1fr))",gap:"12px",marginTop:"14px"}}>${visible.map(d=>html`<button key=${d.identity} class="btn g" type="button" aria-haspopup="dialog" onClick=${()=>select(d)} style=${{padding:"14px",textAlign:"left",whiteSpace:"normal",display:"grid",gap:"4px"}}><span aria-hidden="true" style=${{fontSize:"30px",color:tone(d.accent)}}>${motifs[d.layout]||"□"}</span><b>${d.title}</b><small>${d.category} · Taslak</small></button>`)}</div>
    ${selected&&html`<dialog ref=${ref} onCancel=${()=>select(null)} aria-label="Araştırma taslağı" style=${{width:"min(720px,calc(100% - 24px))",maxHeight:"calc(100dvh - 20px)",padding:"18px"}}><button class="btn g" type="button" onClick=${()=>select(null)}>Kapat</button><h3>${selected.title}</h3><p>${selected.description||selected.goal}</p><p>${selected.source}: ${safeSource(selected.url)&&html`<a href=${safeSource(selected.url)} target="_blank" rel="noopener noreferrer">Kaynağı aç</a>`} · ${selected.signal} etkileşim, satış kanıtı değil.</p><iframe title="Etkileşimli taslak" sandbox="allow-scripts" srcDoc=${draftHtml(selected)} style=${{width:"100%",height:"min(48dvh,460px)",border:0}}/><button class="btn" type="button" onClick=${()=>onStudio({seven:true,title:selected.title,kind:selected.layout==="oyun"?"game":"app",html:draftHtml(selected),previewDevice:"desktop",templatePrompt:"Bu örnek akışı kendi ürünün için yeniden tasarla. Önce ekranları ve doğrulanması gereken varsayımları netleştir."})}>Stüdyo’da taslağa al</button></dialog>`}
   </section>`;
  };
 }
 factory.draftHtml=draftHtml;
 root.GitmappDailyIdeas=factory;
})(typeof window==="undefined"?globalThis:window);
