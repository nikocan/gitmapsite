const root = document.querySelector("#showcase");
const params = new URLSearchParams(location.search);
const concept = MOBILE_CONCEPTS.find(({id}) => id === params.get("app"));
const isCapture = params.get("capture") === "1";
const iconPaths = {
  arrow:"M4 12h15m-6-6 6 6-6 6",
  back:"M20 12H5m6-6-6 6 6 6",
  bag:"M6 8h12l2 12H4L6 8Zm3 1V6a3 3 0 0 1 6 0v3",
  home:"m3 11 9-7 9 7m-16-1v10h14V10m-9 10v-6h4v6",
  grid:"M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z",
  heart:"M20 9c0-4-5-5-8-1-3-4-8-3-8 1 0 4 8 9 8 9s8-5 8-9Z",
  calendar:"M5 6h14v14H5zM8 4v5m8-5v5M5 11h14",
  bolt:"m13 2-8 12h6l-1 8 9-12h-7l1-8Z",
  compass:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-6-3-2 4-4 2 2-4 4-2Z",
  check:"m5 12 5 5 9-10"
};
const icon = (name, size=20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPaths[name]}"/></svg>`;
const colors = (d) => d.palette.map((color,i) => `--${["paper","ink","accent","pop"][i]}:${color}`).join(";");
const preview = (d) => `images/${d.id}-preview.webp`;
const cover = (d) => `images/${d.id}.webp`;
const groupIcons={shop:"bag",food:"bag",health:"heart",fitness:"bolt",travel:"compass"};
const sectors=[...new Set(MOBILE_CONCEPTS.map(d => d.sector))];
const sectionNames={shop:"Koleksiyonu keşfet",food:"Menüden seç",health:"Öne çıkanlar",fitness:"Programı keşfet",travel:"Öne çıkan duraklar"};

function showGallery() {
  let sector=sectors.find(name => name === params.get("sector")) || "";
  const allSectors=["Tümü",...sectors];
  const cards=() => MOBILE_CONCEPTS.filter(d => !sector || d.sector === sector).map(d => `<a class="concept-card" style="${colors(d)}" href="?app=${d.id}">
    <div class="concept-art"><img src="${preview(d)}" alt="${d.name} mobil ana ekranı" width="390" height="740" loading="lazy"></div>
    <div class="concept-label"><span><b>${d.name}</b><small>${d.kind}</small></span>${icon("arrow")}</div>
  </a>`).join("");
  root.innerHTML=`<div class="gallery-shell">
    <a class="back-link" href="../../#magaza">${icon("back")} Gitmapp Keşfet</a> <a class="back-link" href="../../kilavuz/#mobil" target="_blank" rel="noopener">Seçki kılavuzu</a>
    <header class="gallery-hero"><div><h1>Mobil tasarım<br>seçkisi.</h1><p>Beş sektörde on uygulama. Bir tasarım seç, telefondaki akışını dene.</p></div><div class="gallery-hero-art" aria-hidden="true"><img src="${preview(MOBILE_CONCEPTS[0])}" alt=""><img src="${preview(MOBILE_CONCEPTS[3])}" alt=""><img src="${preview(MOBILE_CONCEPTS[8])}" alt=""></div></header>
    <nav class="sector-filter" aria-label="Sektör filtreleri">${allSectors.map((name,i)=>`<button type="button" data-sector="${i}" aria-pressed="${i===sectors.indexOf(sector)+1}">${name}</button>`).join("")}</nav>
    <div class="concept-grid">${cards()}</div>
  </div>`;
  root.querySelector(".sector-filter").addEventListener("click", e => {
    const button=e.target.closest("[data-sector]");
    if(!button)return;
    sector=sectors[Number(button.dataset.sector)-1] || "";
    root.querySelectorAll("[data-sector]").forEach(b => b.setAttribute("aria-pressed", String(b===button)));
    root.querySelector(".concept-grid").innerHTML=cards();
  });
}

function showPrototype(d) {
  let view="home", category=0, itemIndex=0, entries=[], notice="";
  const navButton=(id,title,glyph) => `<button type="button" data-view="${id}" aria-current="${view===id?"page":"false"}">${icon(glyph,20)}<span>${title}</span></button>`;
  const itemButton=(item,i) => `<button type="button" class="item-row" data-item="${i}"><span class="item-ic">${icon(groupIcons[d.type],19)}</span><span class="item-copy"><strong>${item[0]}</strong><small>${item[1]}</small></span><strong class="item-value">${item[2]}</strong></button>`;
  const render = (focus=false) => {
    const item=d.items[itemIndex];
    const home=`<header class="app-hero">
      <img class="hero-photo" src="${cover(d)}" alt="${d.alt}" fetchpriority="high">
      <div class="app-hero-copy"><h1 tabindex="-1">${d.title}</h1><p>${d.copy}</p><button type="button" class="hero-button" data-item="0">İncele ${icon("arrow",18)}</button></div>
    </header>
    <div class="app-body"><nav class="app-tabs" aria-label="İçerik filtreleri">${d.tabs.map((tab,i)=>`<button type="button" data-tab="${i}" aria-pressed="${i===category}">${tab}</button>`).join("")}</nav>
      <h2>${category ? d.tabs[category] : sectionNames[d.type]}</h2><div class="app-list">${d.items.map((row,i)=>!category||category===i+1?itemButton(row,i):"").join("")}</div></div>`;
    const detail=`<div class="app-body subview">
      <button type="button" class="app-back" data-view="home">${icon("back",18)} Geri</button>
      ${itemIndex===0?`<img class="detail-photo" src="${cover(d)}" alt="${d.alt}">`:""}
      <h1 tabindex="-1">${item[0]}</h1><p>${item[1]} <strong>${item[2]}</strong></p>
      <form><fieldset><legend>${d.detail}</legend><div class="choices">${item.slice(3).map((option,i)=>`<label><input type="radio" name="option" value="${i}" required><span>${option}</span></label>`).join("")}</div></fieldset>
        <button class="app-primary" type="submit">${d.action} ${icon("arrow",18)}</button>
      </form>
    </div>`;
    const tray=`<div class="app-body subview"><h1 tabindex="-1">${d.tray}</h1>
      <p class="notice" role="status">${notice?icon("check",18)+notice:""}</p>
      ${entries.length?entries.map((entry,i)=>`<article class="tray-row"><div><strong>${entry.name}</strong><p>${entry.option}</p></div><button type="button" data-remove="${i}" aria-label="${entry.name} öğesini kaldır">Kaldır</button></article>`).join(""):"<p>Henüz bir seçim eklenmedi.</p>"}
      <button type="button" data-view="home" class="app-primary">Keşfetmeye dön ${icon("arrow",18)}</button>
    </div>`;
    root.querySelector(".prototype").innerHTML=`<header class="app-top"><span class="app-logo">${icon(groupIcons[d.type],20)}</span><b>${d.name}</b><button type="button" class="top-tray" data-view="tray" aria-label="${d.tray}">${icon(d.type==="shop"||d.type==="food"?"bag":"calendar")}${entries.length?`<sup>${entries.length}</sup>`:""}</button></header>
      <div class="app-content">${view==="home"?home:view==="detail"?detail:tray}</div>
      <nav class="app-nav" aria-label="Uygulama menüsü">${navButton("home","Ana sayfa","home")}${navButton("list",d.tabs[0],"grid")}${navButton("tray",d.tray,d.type==="shop"||d.type==="food"?"bag":"calendar")}</nav>`;
    if(focus)root.querySelector(".prototype h1").focus({preventScroll:true});
  };
  document.title=`${d.name} · Gitmapp Mobil Tasarım Seçkisi`;
  document.body.classList.toggle("capture",isCapture);
  root.innerHTML=`<div class="preview-shell">
    ${isCapture?"":`<aside class="preview-copy"><a class="back-link" href="./">${icon("back")} Mobil tasarım seçkisi</a><p>${d.sector}</p><h1>${d.name}</h1><span>${d.kind}</span><p>Bu etkileşimli demoda yaptığın seçimler sayfa açıkken saklanır.</p></aside>`}
    <section class="prototype" data-font="${d.font}" data-layout="${d.layout}" style="${colors(d)}" aria-label="${d.name} uygulama demosu"></section>
  </div>`;
  root.addEventListener("click", e => {
    const button=e.target.closest("button");
    if(!button)return;
    if(button.dataset.tab!==undefined){
      category=Number(button.dataset.tab);render();
      root.querySelector(`[data-tab="${category}"]`).focus();
    } else if(button.dataset.item!==undefined) {
      itemIndex=Number(button.dataset.item);view="detail";render(true);
    } else if(button.dataset.remove!==undefined) {
      entries.splice(Number(button.dataset.remove),1);notice="Seçim kaldırıldı.";render(true);
    } else if(button.dataset.view) {
      const target=button.dataset.view;view=target==="list"?"home":target;notice="";render(target!=="list");
      if(target==="list"){const tab=root.querySelector(".app-tabs button");tab.focus();tab.scrollIntoView({block:"nearest"});}
    }
  });
  root.addEventListener("submit", e => {
    e.preventDefault();
    const item=d.items[itemIndex];
    const option=item[3+Number(new FormData(e.target).get("option"))];
    if(!option)return;
    entries.push({name:item[0],option});notice=d.success;view="tray";render(true);
  });
  render();
}

if (concept) showPrototype(concept);
else showGallery();
