import { esc, formats, getCatalog } from "./catalog.js";
import { buildProject } from "./project.js";

const root=document.querySelector("#catalog");
const params=new URLSearchParams(location.search);
const pageSize=12;
const back='<a class="back" href="../../#magaza">← Gitmapp Keşfet</a> <a class="back" href="../../kilavuz/#sektor" target="_blank" rel="noopener">Sektör kataloğu kılavuzu</a>';
const mark='<img class="mark" src="../../brand/mark.svg?v=corp2" alt="Gitmapp" width="30" height="30">';
const guide=`
<dialog class="guide-dialog" aria-labelledby="guide-title"><div class="dialog-title"><h2 id="guide-title">Tasarımdan uygulamaya</h2><form method="dialog"><button type="submit" class="chip">Kapat</button></form></div>
<video controls preload="none" playsinline poster="art/group-1.webp" aria-label="Tasarımı Stüdyo’da uygulamaya dönüştürme videosu">
<source src="../../brand/film/sector-guide.mp4" type="video/mp4"><track kind="captions" src="../../brand/film/sector-guide-tr.vtt" srclang="tr" label="Türkçe"></video></dialog>`;
const instructions=`<section class="steps" aria-labelledby="steps-title"><div class="steps-top"><h2 id="steps-title">Tasarımdan uygulamaya</h2><button type="button" class="chip" data-guide>Videoyu izle</button></div><ol>
<li><strong>Canlı önizle.</strong> Örnek seçenekleri incele ve bir deneme kaydı oluştur.</li>
<li><strong>Stüdyo’da taslak aç.</strong> Çalışan ekranlar ve düzenleyebileceğin bir istek gelir.</li>
<li><strong>Kendi işine uyarla.</strong> İstekteki boşlukları doldur. Hazır olduğunda Gönder’e bas.</li>
<li><strong>Kontrol et ve yayınla.</strong> Telefon ve masaüstü görünümünü test et. Gerçek veri ve bağlantıları ekledikten sonra yayınla.</li></ol></section>`;

function connectGuide(){
  const dialog=root.querySelector("dialog");
  let trigger;
  root.querySelectorAll("[data-guide]").forEach(button=>button.addEventListener("click",()=>{
    trigger=button;dialog.showModal();
  }));
  dialog.addEventListener("close",()=>{
    dialog.querySelector("video").pause();
    trigger?.focus({preventScroll:true});
  });
}

function renderDetail(design){
  const previous=new URLSearchParams(params);
  previous.delete("design");
  const backURL=previous.size?"?"+previous:"./";
  root.innerHTML=`${back}<a class="back" href="${esc(backURL)}">← Sonuçlara dön</a>
  <header class="detail-head"><div><span class="kicker">${esc(design.meta.label)} · ${esc(design.sector.name)}</span><h1>${esc(design.name)}</h1>
  <p>${esc(design.summary)} ${esc(design.meta.description)}</p>
  <div class="actions"><a class="primary" href="../../?sector-template=${design.id}#magaza">Stüdyo’da taslak aç →</a><button type="button" class="chip" data-guide>Yardım videosu</button></div></div>
  </header>
  <section class="preview" aria-labelledby="preview-title"><div class="steps-top"><div><h2 id="preview-title">Canlı önizleme</h2><p>Örnek kayıtları incele, düzenle veya kendi kaydını ekle.</p></div>
  <div class="preview-devices" role="group" aria-label="Önizleme genişliği"><button class="chip" type="button" data-device="phone" aria-pressed="${design.format==="mobile"}">Telefon</button><button class="chip" type="button" data-device="desktop" aria-pressed="${design.format!=="mobile"}">Geniş ekran</button></div></div>
  <div class="preview-frame ${design.format==="mobile"?"phone":""}"><iframe title="${esc(design.name)} canlı önizleme" sandbox="allow-scripts allow-forms"></iframe></div></section>
  ${instructions}${guide}`;
  root.querySelector("iframe").srcdoc=buildProject(design);
  const devices=root.querySelector(".preview-devices");
  devices.addEventListener("click",event=>{
    const button=event.target.closest("[data-device]");
    if(!button)return;
    root.querySelector(".preview-frame").classList.toggle("phone",button.dataset.device==="phone");
    devices.querySelectorAll("button").forEach(item=>item.setAttribute("aria-pressed",String(item===button)));
  });
  connectGuide();
}

function card(design){
  const url=new URLSearchParams(location.search);url.set("design",design.id);
  return `<article class="card" style="--tone:${design.accent}">
    <a class="art" data-format="${design.format}" href="?${esc(url)}" tabindex="-1" aria-hidden="true"><span class="card-screen"><iframe title="" sandbox loading="lazy" tabindex="-1"></iframe></span></a>
    <div class="card-body"><span class="kicker">${esc(design.meta.label)}</span><h3><a href="?${esc(url)}">${esc(design.name)} <span class="sr-only">· ${esc(design.meta.label)}</span></a></h3><small>${esc(design.sector.name)}</small>
    <p>${esc(design.summary)}</p><a class="card-link" href="?${esc(url)}" aria-label="${esc(design.name)} · ${esc(design.meta.label)} önizle">Önizle →</a></div></article>`;
}

function renderCatalog(groups,entries){
  let page=1;
  root.innerHTML=`${back}<header class="catalog-hero"><div><h1>Sektör<br>kataloğu.</h1><p>İşine uygun tasarımı bul. Mobil, web ve cam görünümlü premium tasarımları canlı dene.</p>
    <div class="actions"><a class="primary" href="#filters">Tasarımları keşfet ↓</a><button type="button" class="chip" data-guide>Uygulamaya dönüştürme videosu</button></div></div>
    <img src="art/group-1.webp" alt="" width="560" height="278"><span class="signature">${mark}</span></header>
    <div class="catalog-count"><strong>${groups.length} ana kategori</strong><span>${entries.length/Object.keys(formats).length} sektör</span><span>${entries.length} tasarım</span><a href="../mobile-concepts/">10 özgün mobil prototip →</a></div>
    <form id="filters" class="filters"><label>Ara<input type="search" name="q" value="${esc(params.get("q")||"")}" placeholder="Randevu, e-ticaret, emlak…"></label>
     <label>Ana kategori<select name="group"><option value="">Tümü</option>${groups.map(g=>`<option value="${g.id}">${esc(g.name)}</option>`).join("")}</select></label>
     <label>Tasarım türü<select name="format"><option value="">Tümü</option>${Object.entries(formats).map(([key,{label}])=>`<option value="${key}">${label}</option>`).join("")}</select></label></form>
    <div class="results-head"><h2>Tasarımlar</h2><p role="status"></p></div><div id="results" class="grid"></div>
    <nav class="pages" aria-label="Sonuç sayfaları"><button type="button" class="chip" data-page="prev">← Önceki</button><span></span><button type="button" class="chip" data-page="next">Sonraki →</button></nav>
    ${instructions}${guide}`;
  const form=root.querySelector("form#filters");
  const results=root.querySelector("#results");
  const sizes=new ResizeObserver(entries=>{
    for(const {target,contentRect} of entries){
      const frame=target.querySelector("iframe");
      frame.style.setProperty("--scale",contentRect.width/Number(frame.width));
    }
  });
  const previews=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting)continue;
      previews.unobserve(target);
      const design=visible.find(item=>item.id===target.dataset.design);
      if(design)target.querySelector("iframe").srcdoc=buildProject(design,{thumbnail:true});
    }
  },{rootMargin:"220px"});
  let visible=[];
  form.elements.group.value=params.get("group")||"";
  form.elements.format.value=params.get("format")||"";
  const requestedPage=Number(params.get("page"));
  if(Number.isInteger(requestedPage)&&requestedPage>0)page=requestedPage;
  function refresh(){
    const q=form.elements.q.value.trim().toLocaleLowerCase("tr");
    const group=form.elements.group.value;
    const format=form.elements.format.value;
    const matching=entries.filter(d=>(!group||d.group===Number(group))&&(!format||d.format===format)&&(!q||[d.name,d.summary,d.groupName,d.sector.name,...d.sector.specialties,...d.options].join(" ").toLocaleLowerCase("tr").includes(q)));
    const total=Math.max(1,Math.ceil(matching.length/pageSize));
    page=Math.max(1,Math.min(page,total));
    const state=new URLSearchParams();
    if(q)state.set("q",form.elements.q.value.trim());
    if(group)state.set("group",group);
    if(format)state.set("format",format);
    if(page>1)state.set("page",page);
    history.replaceState(null,"",location.pathname+(state.size?"?"+state:"")+location.hash);
    root.querySelector(".results-head p").textContent=`${matching.length} tasarım`;
    visible=matching.slice((page-1)*pageSize,page*pageSize);
    sizes.disconnect();
    previews.disconnect();
    results.innerHTML=visible.length?visible.map(card).join(""):'<p>Bu filtrelerle eşleşen tasarım bulunamadı.</p>';
    results.querySelectorAll(".card-screen").forEach((screen,i)=>{
      const design=visible[i];
      screen.dataset.design=design.id;
      screen.querySelector("iframe").width=design.format==="mobile"?390:920;
      sizes.observe(screen);
      previews.observe(screen);
    });
    const controls=root.querySelector(".pages");
    controls.hidden=total===1;
    controls.querySelector("span").textContent=`Sayfa ${page} / ${total}`;
    controls.querySelector('[data-page="prev"]').disabled=page<=1;
    controls.querySelector('[data-page="next"]').disabled=page>=total;
  }
  form.addEventListener("submit",e=>e.preventDefault());
  form.addEventListener("input",()=>{page=1;refresh()});
  root.querySelector(".pages").addEventListener("click",event=>{
    const button=event.target.closest("[data-page]");
    if(!button)return;
    page+=button.dataset.page==="prev"?-1:1;refresh();
    root.querySelector(".results-head").scrollIntoView({block:"start"});
  });
  refresh();
  connectGuide();
}

try{
  const {groups,entries}=await getCatalog();
  const requested=params.get("design");
  const design=entries.find(entry=>entry.id===requested);
  if(design){document.title=design.name+" · Gitmapp Sektör Kataloğu";renderDetail(design)}
  else if(requested){root.innerHTML=back+'<h1>Tasarım bulunamadı</h1><a class="primary" href="./">Kataloğu aç</a>'}
  else renderCatalog(groups,entries);
}catch(error){
  root.innerHTML=back+`<p role="alert">${esc(error.message)}</p><a class="primary" href="./">Yeniden dene</a>`;
}
