import { esc } from "./catalog.js";
import { projectStyle } from "./project-style.js";

const ICONS = {
  home:"M3 11l9-7 9 7v9h-6v-6H9v6H3z",
  grid:"M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z",
  add:"M12 5v14M5 12h14",
  list:"M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  arrow:"M4 12h15m-6-6 6 6-6 6",
  clock:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
};
const icon = (name,size=18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
const navItem = (destination,label,glyph) => `<a href="#${destination}"${destination==="home"?' aria-current="location"':""}>${icon(glyph)}${label}</a>`;

function runProject(key){
  const form = document.querySelector("form");
  const filter = document.querySelector("#record-filter");
  const statusFilter = document.querySelector("#status-filter");
  const list = document.querySelector("#records");
  const feedback = document.querySelector("#feedback");
  const formTitle = document.querySelector("#form-title");
  const saveButton = form.querySelector("[type=submit]");
  const cancelButton = document.querySelector("#cancel-edit");
  const createTitle = formTitle.textContent;
  const number = new Intl.NumberFormat("tr-TR");
  let editing = null;
  let entries;
  try{
    const stored = JSON.parse(localStorage.getItem(key) || "null");
    if(Array.isArray(stored))entries = stored.filter(row=>row && typeof row.title === "string");
  }catch{}
  entries ??= [ ...form.elements.option.options ].map((option,i)=>({
    title:option.value, option:option.value, date:"", done:i===1,
  }));

  function resetEditor(){
    editing = null;
    form.reset();
    formTitle.textContent = createTitle;
    saveButton.textContent = "Deneme kaydı oluştur";
    cancelButton.hidden = true;
  }

  function editRecord(row){
    editing = row;
    formTitle.textContent = "Kaydı düzenle";
    form.elements.title.value = row.title;
    form.elements.option.value = row.option;
    form.elements.date.value = row.date || "";
    saveButton.textContent = "Değişiklikleri kaydet";
    cancelButton.hidden = false;
    form.elements.title.focus();
  }

  function render(focusRow=null){
    const search = filter.value.trim().toLocaleLowerCase("tr");
    const status = statusFilter.value;
    const visible = entries.filter(row=>{
      const text = [row.title,row.option,row.date].join(" ").toLocaleLowerCase("tr");
      return text.includes(search) && (status==="" || Boolean(row.done)===(status==="done"));
    });
    list.replaceChildren();
    let target;
    for(const row of visible){
      const article = document.createElement("article");
      article.className = "record";
      const group = document.createElement("div");
      group.className = "record-title";
      const title = document.createElement("strong");
      title.textContent = row.title;
      const detail = document.createElement("p");
      const date = row.date ? new Date(row.date+"T12:00").toLocaleDateString("tr-TR") : "";
      detail.textContent = [row.title!==row.option && row.option,date].filter(Boolean).join(" · ");
      detail.hidden = !detail.textContent;
      const state = document.createElement("span");
      state.className = row.done ? "state done" : "state";
      state.textContent = row.done ? "Tamamlandı" : "Açık";
      group.append(title,detail,state);

      const actions = document.createElement("div");
      actions.className = "record-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "quiet";
      edit.textContent = "Düzenle";
      edit.setAttribute("aria-label","Düzenle · "+row.title);
      edit.addEventListener("click",()=>editRecord(row));
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "secondary";
      toggle.textContent = row.done ? "Yeniden aç" : "Tamamla";
      toggle.setAttribute("aria-label",toggle.textContent+" · "+row.title);
      toggle.addEventListener("click",()=>{
        row.done = !row.done;
        update(row.done ? "Kayıt tamamlandı." : "Kayıt yeniden açıldı.",row);
      });
      if(row===focusRow)target = toggle;
      actions.append(edit,toggle);
      article.append(group,actions);
      list.append(article);
    }

    const empty = document.querySelector("#empty");
    empty.hidden = visible.length > 0;
    empty.textContent = entries.length ? "Aramaya uygun kayıt yok." : "Henüz kayıt yok. Bir deneme kaydı oluştur.";
    const completed = entries.filter(row=>row.done).length;
    document.querySelector("#count").textContent = number.format(entries.length);
    document.querySelector("#open-count").textContent = number.format(entries.length-completed);
    document.querySelector("#done").textContent = number.format(completed);
    document.querySelector("#visible-count").textContent = number.format(visible.length)+" kayıt";
    if(focusRow)(target || statusFilter).focus({preventScroll:true});
  }

  function update(message,focusRow){
    try{localStorage.setItem(key,JSON.stringify(entries))}catch{}
    feedback.textContent = message;
    render(focusRow);
  }

  filter.addEventListener("input",()=>render());
  statusFilter.addEventListener("change",()=>render());
  document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener("click",event=>{
    const hash = link.getAttribute("href");
    const section = document.getElementById(hash.slice(1));
    if(!section)return;
    event.preventDefault();
    section.scrollIntoView({block:"start"});
    section.tabIndex = -1;
    section.focus({preventScroll:true});
    document.querySelectorAll("nav a").forEach(destination=>{
      if(destination.getAttribute("href")===hash)destination.setAttribute("aria-current","location");
      else destination.removeAttribute("aria-current");
    });
  }));
  cancelButton.addEventListener("click",()=>{
    resetEditor();
    form.elements.title.focus();
  });
  document.querySelectorAll("[data-pick]").forEach(button=>button.addEventListener("click",()=>{
    resetEditor();
    form.elements.option.value = button.dataset.pick;
    form.elements.title.focus();
  }));
  form.addEventListener("submit",event=>{
    event.preventDefault();
    const fields = new FormData(form);
    const title = fields.get("title").trim();
    if(!title){form.elements.title.focus();return}
    const draft = {title,option:fields.get("option"),date:fields.get("date")};
    const message = editing ? "Değişiklikler kaydedildi." : "Deneme kaydı eklendi.";
    if(editing)Object.assign(editing,draft);
    else entries.unshift({...draft,done:false});
    resetEditor();
    update(message);
  });
  render();
}

export function buildProject(design,{thumbnail=false}={}){
  const name = esc(design.name);
  const navigation = navItem("home","Genel bakış","home")+navItem("options","Seçenekler","grid")+navItem("list","Kayıtlar","list");
  const options = design.options.map((option,i)=>`<button type="button" class="option" data-pick="${esc(option)}">
    <span class="module-icon">${icon(i===0?"clock":"grid")}</span><span class="option-copy"><strong>${esc(option)}</strong><small>Kayıt oluştur</small></span>${icon("arrow",16)}
  </button>`).join("");
  return `<!doctype html>
<html lang="tr" data-catalog-theme><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name}</title><!-- Gitmapp hazır şablonu · Sektör Kataloğu -->
<style>:root{--accent:${design.accent}}${projectStyle}</style></head>
<body data-format="${design.format}"><header class="top" id="home"><a class="brand" href="#home"><span>${icon("grid")}</span>${name}</a>
<nav class="top-nav" aria-label="Üst menü">${navigation}</nav><div class="top-actions"><a class="primary" href="#new-record">${icon("add",16)} Yeni kayıt</a></div></header>
<main class="layout">
  ${design.format==="premium"?`<nav class="rail" aria-label="Çalışma alanı">${navigation}</nav>`:""}
  <div class="content">
    <section class="hero"><div class="hero-copy"><span class="eyebrow">${esc(design.sector.name)}</span><h1>${name}</h1>
      <p>${esc(design.summary)}</p><a class="primary" href="#options">${design.meta.action} ${icon("arrow",16)}</a></div>
      <div class="hero-art"><img src="${esc(design.art)}" alt="" width="560" height="278"></div>
    </section>
    ${design.format==="premium"?`<div class="metrics" aria-label="Kayıt özeti"><div class="metric"><output id="count">${design.options.length}</output>Toplam kayıt</div><div class="metric"><output id="open-count">${design.options.length-1}</output>Açık kayıt</div><div class="metric"><output id="done">1</output>Tamamlandı</div></div>`:'<div hidden><span id="count"></span><span id="open-count"></span><span id="done"></span></div>'}
    <section id="options" aria-labelledby="option-title"><div class="section-head"><h2 id="option-title">Seçenekler</h2><span>${design.options.length} seçenek</span></div><div class="modules">${options}</div></section>
    <div class="work"><section class="panel" id="new-record" aria-labelledby="form-title"><div class="panel-head"><h2 id="form-title">${esc(design.record)}</h2></div>
      <form><label>Kayıt başlığı<input name="title" required maxlength="80" placeholder="Örnek kayıt"></label>
      <label>Seçenek<select name="option">${design.options.map(option=>`<option>${esc(option)}</option>`).join("")}</select></label>
      <label>Tarih <small>(isteğe bağlı)</small><input type="date" name="date"></label>
      <div class="form-actions"><button class="primary" type="submit">Deneme kaydı oluştur</button><button type="button" class="secondary" id="cancel-edit" hidden>Vazgeç</button></div></form>
      <p id="feedback" role="status"></p></section>
    <section class="panel" id="list" aria-labelledby="list-title"><div class="panel-head"><h2 id="list-title">Kayıtlar</h2><span id="visible-count"></span></div>
      <div class="queue-controls"><label>Kayıtlarda ara<input type="search" id="record-filter" placeholder="Başlık veya seçenek"></label>
      <label>Durum<select id="status-filter"><option value="">Tümü</option><option value="open">Açık</option><option value="done">Tamamlandı</option></select></label></div>
      <p id="empty" hidden></p><div id="records"></div></section></div>
  </div>
</main>
<footer>${name} · Örnek çalışma alanı</footer>
${design.format==="mobile"?`<nav class="bottom-tabs" aria-label="Hızlı menü">${navItem("home","Ana sayfa","home")}${navItem("new-record","Yeni kayıt","add")}${navItem("list","Kayıtlar","list")}</nav>`:""}
${thumbnail?"":`<script>const key="gitmapp-${design.id}";(${runProject.toString()})(key);</script>`}</body></html>`;
}

export function toStudio(design){
  return {
    id:design.id, name:design.name, desc:design.summary, sector:design.sector.name,
    feat:[...design.options,"Kayıt oluşturma ve takibi"], pr:design.accent, ac:design.accent,
    kind:design.meta.kind, workflow:true, previewDevice:design.meta.device,
    templateSource:buildProject(design),
    projectPrompt:`${design.name} taslağını kendi işletmeme uyarlamak istiyorum. İşletme adı: …\n${design.options.join(" ve ")} seçeneklerini işletmeme göre düzenle. İhtiyacım olan ek işlevler: …\nMevcut açık renkli arayüzü koru. Form alanlarını ve kayıt akışını gözden geçir, ardından telefon ve masaüstü görünümünü kontrol et.`,
  };
}
