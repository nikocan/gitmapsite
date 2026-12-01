// Beceriler sayfası: Logo · Mikro ERP modül tarayıcısı, beceri bulucu ve üretimde otomatik beceri önerisi.
// Ana betikteki html, useState, useMemo, useEffect, LS, Icon, UiDialog ve skillsOn küresellerini çalışma anında kullanır.

const SKILL_TYPE = {erp:["ERP modülü","package"], plan:["Uygulama planı","layers"], is:["İş süreci","briefcase"], akis:["Sektör iş akışı","branch"], hizli:["Hızlı ayar","zap"], tasarim:["Tasarım","palette"], kalite:["Kalite","check"]};
const ERP_CAT_NAME = Object.fromEntries(GitmappErp.categories.map(c => [c.id, c.name]));

// Tüm becerileri tek dizinde topla: ERP modülleri, iş süreçleri, hızlı ayarlar, sunucudaki planlar ve sektör iş akışları
function skillFinderDocs(serverSkills = []) {
  const docs = [];
  for (const s of businessSkills) docs.push(s.group === "ERP" && s.vendors
    ? {id:s.id, type:"erp", n:s.n, d:s.d, kw:s.kw, cat:ERP_CAT_NAME[s.cat], body:s.p, ref:s}
    : {id:s.id, type:"is", n:s.n, d:s.d, cat:s.group, body:s.p, ref:s});
  for (const s of (typeof LEGACY_SKILLS !== "undefined" ? LEGACY_SKILLS : [])) docs.push({id:s.id, type:"hizli", n:s.label || s.n, d:s.d, body:s.p, ref:s});
  for (const s of serverSkills) docs.push({id:s.id, type:s.kind === "gelistirme" ? "plan" : s.kind, n:s.name, d:s.who, body:s.body, ref:s});
  if (typeof GitmappSkills !== "undefined") for (const f of GitmappSkills.workflows)
    docs.push({id:"akis:" + f.id, type:"akis", n:f.name, d:f.states, kw:f.aliases.join(" "), cat:GitmappSkills.sectorById.get(f.sector)?.name, body:f.inputs, ref:f});
  return docs;
}
const FINDER_FIELDS = {n:3, kw:2.4, cat:1.4, d:1.2, body:0.35};
function skillFinderIndex(serverSkills = []) {
  // Bileşenin useMemo'su dizini korur; yeni içerik aynı sayıda beceri içerse de yeniden dizinlenir.
  return GitmappFinder.createIndex(skillFinderDocs(serverSkills), FINDER_FIELDS);
}
// Var olan listeyi (SkillsModal) motorla sıralar: kimlik → puan
function rankSkillList(list, query) {
  const ix = GitmappFinder.createIndex(list, {n:3, group:1.4, d:1.2, body:0.35, kw:2.4});
  return new Map(ix.search(query, {limit:list.length}).map((r, i) => [r.doc.id, i]));
}

// Üretim isteğinden yüksek güvenle eşleşen ERP/iş becerilerini seç (en fazla 2). Kapatılabilir: LS skillAuto=false
const ERP_ONLY_INDEX = () => {
  if (!ERP_ONLY_INDEX.ix) ERP_ONLY_INDEX.ix = GitmappFinder.createIndex(GitmappErp.skills.map(s => ({id:s.id, n:s.n, d:s.d, kw:s.kw, cat:ERP_CAT_NAME[s.cat]})), {n:3, kw:2.4, cat:1.4, d:1.2});
  return ERP_ONLY_INDEX.ix;
};
function autoSkillIds(request, selected = []) {
  if (!request || LS.get("skillAuto", true) === false) return [];
  const results = GitmappFinder.confidence(ERP_ONLY_INDEX().search(request, {limit:6}));
  const picked = results.filter(r => r.level === "yüksek" && r.score >= 14 && r.coverage >= 0.5 && !selected.includes(r.doc.id)).slice(0, 2);
  if (picked.length) LS.set("skillAutoLast", {at:Date.now(), request:String(request).slice(0, 140), ids:picked.map(r => r.doc.id), why:picked.map(r => GitmappFinder.explain(r))});
  return picked.map(r => r.doc.id);
}

function useSkillToggle(toast) {
  const [on, setOn] = useState(skillsOn);
  useEffect(() => { const h = () => setOn(skillsOn()); addEventListener("gm:skills", h); return () => removeEventListener("gm:skills", h); }, []);
  const save = next => { const uniq = [...new Set(next)]; if (LS.set("skills", uniq) === false) return toast("Beceri tercihi bu tarayıcıda kaydedilemedi."); setOn(uniq); dispatchEvent(new Event("gm:skills")); };
  const toggle = (id, name) => { const has = on.includes(id); save(has ? on.filter(x => x !== id) : [...on, id]); toast(has ? "Beceri kaldırıldı" : (name ? name + " yüklendi" : "Beceri yüklendi") + " · yeni üretimlerde kullanılacak"); };
  const addMany = (ids, label) => { track("skill_find", {category:"toplu-yukle", query:label || ""}); const add = ids.filter(id => !on.includes(id)); save([...on, ...add]); toast(add.length ? add.length + " beceri yüklendi" + (label ? " · " + label : "") : "Bu beceriler zaten yüklü"); };
  const removeMany = ids => { save(on.filter(x => !ids.includes(x))); toast("Beceriler kaldırıldı"); };
  return {on, toggle, addMany, removeMany};
}

function ErpVendorPills({skill, compact}) {
  return html`<div class="erp-pills">${GitmappErp.vendors.map(v => {
    const list = skill.vendors[v.id] || [];
    if (!list.length) return null;
    return html`<span key=${v.id} class=${"erp-v erp-v-" + v.id} title=${list.map(GitmappErp.productLabel).join(", ")}><b>${v.name}</b>${compact ? " " + list.length + " ürün" : " · " + list.map(c => GitmappErp.productLabel(c).replace(/^(Logo|Mikro) /, "")).join(", ")}</span>`;
  })}</div>`;
}

function ErpModuleDetail({skill, on, toggle, close, go, toast}) {
  const loaded = on.includes(skill.id);
  const related = useMemo(() => ERP_ONLY_INDEX().search(skill.n + " " + skill.kw, {limit:5}).filter(r => r.doc.id !== skill.id).slice(0, 3), [skill.id]);
  const [instruction, check] = skill.p.replace(/^\[[^\]]+\]\s*/, "").split(" Kabul senaryosu: ");
  return html`<${UiDialog} label=${skill.n} width="640px" close=${close}><div class="skill-detail erp-detail">
    <div class="eng-head"><div><span class="erp-kicker">${ERP_CAT_NAME[skill.cat]}</span><h2>${skill.n}</h2></div><button type="button" class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x"/></button></div>
    <p>${skill.d}</p>
    <div class="adapter-actions"><button type="button" class="btn" onClick=${() => toggle(skill.id, skill.n)}>${loaded ? "Beceriyi kaldır" : "Beceriyi yükle"}</button>
      <button type="button" class="btn g" onClick=${() => { if (!loaded) toggle(skill.id, skill.n); close(); go("studio", {prompt:skill.n + " modülü olan bir uygulama yap; örnek verilerle dolu olsun ve kabul senaryosunu ekranda doğrulanabilir kıl."}); }}>Bununla Stüdyo'da başla</button></div>
    <dl class="skl-body"><div><dt>Ne yapar</dt><dd>${instruction}</dd></div><div><dt>Kabul senaryosu</dt><dd>${(check || skill.check).split(" Logo ve Mikro")[0]}</dd></div></dl>
    <h3>Bu modül hangi üründe var</h3>
    <div class="erp-prod">${GitmappErp.vendors.map(v => html`<div key=${v.id}><b class=${"erp-v-" + v.id}>${v.name}</b><span>${(skill.vendors[v.id] || []).map(c => GitmappErp.productLabel(c)).join(" · ") || "—"}</span></div>`)}</div>
    <p class="erp-note">Ürün eşlemesi üreticilerin genel tanıtımlarına dayanır; paket kapsamı sürüme ve lisansa göre değişebilir. Gitmapp bu modülün iş kurallarını özgün bir uygulama olarak üretir, ürünlerin kodunu veya ekranlarını kopyalamaz.</p>
    ${related.length > 0 && html`<h3>İlgili modüller</h3><div class="adapter-actions">${related.map(r => html`<button type="button" class="chip" key=${r.doc.id} onClick=${() => toggle(r.doc.id, r.doc.n)}>${on.includes(r.doc.id) ? "✓ " : "+ "}${r.doc.n}</button>`)}</div>`}
  </div></${UiDialog}>`;
}

function ErpModulesView({go, toast}) {
  const {on, toggle, addMany, removeMany} = useSkillToggle(toast);
  const [cat, setCat] = useState(() => LS.get("erpCat", "") || "");
  const [vendor, setVendor] = useState("");
  const [product, setProduct] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState("");
  const all = GitmappErp.skills;
  const pickCat = id => { setCat(id); LS.set("erpCat", id); };
  const inVendor = s => (!vendor || s.vendors[vendor].length) && (!product || [...s.vendors.logo, ...s.vendors.mikro].includes(product));
  const ranked = useMemo(() => q.trim() ? ERP_ONLY_INDEX().search(q, {limit:60}) : null, [q]);
  const list = ranked ? ranked.map(r => ({skill:GitmappErp.byId.get(r.doc.id), why:GitmappFinder.explain(r)})).filter(x => inVendor(x.skill))
    : all.filter(s => (!cat || s.cat === cat) && inVendor(s)).map(skill => ({skill}));
  const loadedErp = on.filter(id => GitmappErp.byId.has(id));
  const catInfo = GitmappErp.categories.find(c => c.id === cat);
  const prodOptions = Object.entries(GitmappErp.products).filter(([, [v]]) => !vendor || v === vendor);
  const selected = open && GitmappErp.byId.get(open);
  const countIn = id => all.filter(s => s.cat === id && inVendor(s)).length;
  const loadedIn = id => loadedErp.filter(x => GitmappErp.byId.get(x).cat === id).length;

  return html`<div class="erp">
    <div class="erp-intro box">
      <div><b>Logo ve Mikro modül haritası</b><span>${all.length} modül becerisi, ${GitmappErp.categories.length} kategori. Logo (GO 3, Tiger 3, Netsis, j-HR, Flow, Mind) ve Mikro (Run, Jump, Fly) ürünlerindeki modüllerin iş kurallarını uygulamana ekle.</span></div>
      <div class="erp-seg" role="group" aria-label="Üretici">${[["", "Tümü"], ...GitmappErp.vendors.map(v => [v.id, v.name])].map(([id, l]) => html`<button type="button" key=${id} aria-pressed=${vendor === id} class=${vendor === id ? "on" : ""} onClick=${() => { setVendor(id); setProduct(""); }}>${l}</button>`)}</div>
    </div>

    <div class="erp-bundles" aria-label="Hazır paketler">${GitmappErp.bundles.map(b => {
      const done = b.ids.every(id => on.includes(id));
      return html`<div class="erp-bundle" key=${b.id}><b>${b.name}</b><span>${b.desc}</span><small>${b.ids.length} modül</small>
        <button type="button" class=${"btn s" + (done ? " g" : "")} onClick=${() => done ? removeMany(b.ids) : addMany(b.ids, b.name + " paketi")}>${done ? "Paketi kaldır" : "Paketi yükle"}</button></div>`;
    })}</div>

    <div class="erp-tools">
      <label class="skm-q erp-q"><${Icon} n="search" s=${16}/><input aria-label="Modül ara" placeholder="Modül ara: maaş, çek ciro, e-irsaliye, depo transferi…" value=${q} onInput=${e => setQ(e.target.value)}/>${q && html`<button type="button" class="ib sm" aria-label="Aramayı temizle" onClick=${() => setQ("")}><${Icon} n="x" s=${13}/></button>`}</label>
      <select class="in erp-sel" aria-label="Ürün" value=${product} onChange=${e => setProduct(e.target.value)}><option value="">Tüm ürünler</option>${prodOptions.map(([code, [, name, note]]) => html`<option key=${code} value=${code}>${name} · ${note}</option>`)}</select>
    </div>

    <div class="erp-body">
      <nav class="erp-cats" aria-label="Kategoriler">
        <button type="button" class=${!cat && !ranked ? "on" : ""} aria-current=${!cat && !ranked ? "true" : undefined} onClick=${() => { pickCat(""); setQ(""); }}><${Icon} n="grid" s=${16}/><span>Tüm modüller</span><em>${all.filter(inVendor).length}</em></button>
        ${GitmappErp.categories.map(c => html`<button type="button" key=${c.id} class=${cat === c.id && !ranked ? "on" : ""} aria-current=${cat === c.id && !ranked ? "true" : undefined} onClick=${() => { pickCat(c.id); setQ(""); }}>
          <${Icon} n=${c.icon} s=${16}/><span>${c.name}</span><em>${loadedIn(c.id) ? html`<i>${loadedIn(c.id)}✓</i> ` : ""}${countIn(c.id)}</em></button>`)}
      </nav>
      <div class="erp-main">
        <div class="erp-head">${ranked ? html`<div><h2>“${q}” için ${list.length} modül</h2><p class="sub">Sonuçlar beceri bulma motoruyla sıralandı: eş anlamlılar, ekler ve yazım hataları dikkate alınır.</p></div>`
          : html`<div><h2>${catInfo ? catInfo.name : "Tüm modüller"}</h2><p class="sub">${catInfo ? catInfo.desc : "Kategori seç ya da modül ara."}</p></div>
            ${catInfo && list.length > 0 && html`<button type="button" class="btn g s" onClick=${() => list.every(x => on.includes(x.skill.id)) ? removeMany(list.map(x => x.skill.id)) : addMany(list.map(x => x.skill.id), catInfo.name)}>${list.every(x => on.includes(x.skill.id)) ? "Kategoriyi kaldır" : "Kategorinin tümünü yükle"}</button>`}`}</div>
        ${!list.length && html`<div class="box skl-empty">Bu filtreyle modül yok. Üretici ya da ürün filtresini kaldırmayı veya farklı bir kelime denemeyi düşün.</div>`}
        <div class="erp-grid">${list.map(({skill, why}) => {
          const loaded = on.includes(skill.id);
          return html`<article class=${"erp-card" + (loaded ? " on" : "")} key=${skill.id}>
            <button type="button" class="erp-card-open" onClick=${() => setOpen(skill.id)}>
              <span class="erp-kicker">${ERP_CAT_NAME[skill.cat]}</span><b>${skill.n}</b><span>${skill.d}</span>${why && html`<small class="erp-why">${why}</small>`}
            </button>
            <div class="erp-card-foot"><${ErpVendorPills} skill=${skill} compact=${true}/>
              <button type="button" class=${"erp-tog" + (loaded ? " on" : "")} aria-pressed=${loaded} aria-label=${(loaded ? "Kaldır: " : "Yükle: ") + skill.n} onClick=${() => toggle(skill.id, skill.n)}>${loaded ? html`<${Icon} n="check" s=${14}/> Yüklü` : html`<${Icon} n="plus" s=${14}/> Yükle`}</button></div>
          </article>`;
        })}</div>
        <details class="erp-src"><summary>Kaynaklar ve kapsam</summary>
          ${GitmappErp.vendors.map(v => html`<p key=${v.id}><b>${v.name}:</b> ${v.desc} ${v.sources.map(([t, u], i) => html`<span key=${u}>${i ? " · " : ""}<a href=${u} target="_blank" rel="noopener noreferrer">${t}</a></span>`)}</p>`)}
          <p>Modül listesi üreticilerin herkese açık ürün sayfalarından ve broşürlerinden derlendi. Mikro'nun paket bazında modül listesi herkese açık olarak yayımlanmadığı için Run, Jump ve Fly eşlemesi ölçeğe göre tipik kapsamı gösterir. Kurulumdan önce kendi lisansınızı doğrulayın.</p>
        </details>
      </div>
    </div>

    ${loadedErp.length > 0 && html`<div class="erp-dock" role="status"><span><b>${loadedErp.length}</b> ERP modülü yüklü · yeni üretimlerde tek veri modelinde birleştirilir</span>
      <button type="button" class="btn g s" onClick=${() => removeMany(loadedErp)}>Temizle</button>
      <button type="button" class="btn s" onClick=${() => go("studio", {prompt:"Yüklü ERP modüllerini (" + loadedErp.slice(0, 8).map(id => GitmappErp.byId.get(id).n).join(", ") + ") tek uygulamada birleştir; ortak cari, malzeme ve belge yapısı kullan, örnek verilerle doldur."})}>Stüdyo'da birleşik uygulama yap</button></div>`}
    ${selected && html`<${ErpModuleDetail} skill=${selected} on=${on} toggle=${toggle} close=${() => setOpen("")} go=${go} toast=${toast}/>`}
  </div>`;
}

const FINDER_EXAMPLES = ["Toptan gıda dağıtıyorum; bayi siparişi, plasiyer ve çek takibi lazım", "Küçük bir üretim atölyesi için reçete, iş emri ve maliyet",
  "Kuaför salonum için randevu ve kasa", "Maaş bordrosu ve izin takibi", "e-Fatura kesen ön muhasebe", "İthalat yapan firma için masraf dağıtımı"];

function SkillFinderView({go, toast, serverSkills}) {
  const {on, toggle, addMany} = useSkillToggle(toast);
  const [text, setText] = useState(() => (location.hash.match(/[?&]q=([^&]+)/) || [])[1] ? decodeURIComponent(location.hash.match(/[?&]q=([^&]+)/)[1]) : "");
  const [types, setTypes] = useState("");
  const [auto, setAuto] = useState(() => LS.get("skillAuto", true) !== false);
  const last = LS.get("skillAutoLast", null);
  const index = useMemo(() => skillFinderIndex(serverSkills || []), [serverSkills]);
  const results = useMemo(() => text.trim().length > 1 ? GitmappFinder.confidence(index.search(text, {limit:40})) : [], [text, index]);
  const typeCounts = results.reduce((a, r) => (a[r.doc.type] = (a[r.doc.type] || 0) + 1, a), {});
  const activeType = types && typeCounts[types] ? types : "";
  const shown = results.filter(r => !activeType || r.doc.type === activeType);
  const changeText = value => { setText(value); setTypes(""); };
  const loadable = r => r.doc.type !== "akis";
  const high = shown.filter(r => r.level === "yüksek" && loadable(r)).map(r => r.doc.id);
  const setAutoPref = v => { setAuto(v); LS.set("skillAuto", v); toast(v ? "Otomatik beceri önerisi açık" : "Otomatik beceri önerisi kapalı"); };
  const act = r => r.doc.type === "akis"
    ? html`<button type="button" class="erp-tog" onClick=${() => go("studio", {prompt:GitmappSkills.planPrompt(r.doc.ref)})}><${Icon} n="arrowRight" s=${14}/> Planı aktar</button>`
    : html`<button type="button" class=${"erp-tog" + (on.includes(r.doc.id) ? " on" : "")} aria-pressed=${on.includes(r.doc.id)} aria-label=${(on.includes(r.doc.id) ? "Kaldır: " : "Yükle: ") + r.doc.n} onClick=${() => toggle(r.doc.id, r.doc.n)}>${on.includes(r.doc.id) ? html`<${Icon} n="check" s=${14}/> Yüklü` : html`<${Icon} n="plus" s=${14}/> Yükle`}</button>`;

  return html`<div class="finder">
    <div class="box finder-ask">
      <label for="finder-text"><b>İşini ya da yapmak istediğin uygulamayı anlat</b><span>Motor Logo · Mikro modüllerini, uygulama planlarını, iş süreçlerini ve ${typeof GitmappSkills !== "undefined" ? GitmappSkills.workflows.length : 0} sektör iş akışını tarar.</span></label>
      <textarea id="finder-text" class="in" rows="3" aria-controls="finder-results" placeholder="Örn: Toptan gıda dağıtıyorum; bayilerden sipariş alıp plasiyerle tahsilat yapıyorum" value=${text} onInput=${e => changeText(e.target.value)}></textarea>
      <div class="sugg">${FINDER_EXAMPLES.map(x => html`<button type="button" class="chip" key=${x} onClick=${() => changeText(x)}>${x}</button>`)}</div>
    </div>

    ${results.length > 0 && html`<div class="finder-bar">
      <div class="erp-seg" role="group" aria-label="Beceri türü"><button type="button" aria-pressed=${!activeType} class=${!activeType ? "on" : ""} onClick=${() => setTypes("")}>Tümü ${results.length}</button>
        ${Object.entries(typeCounts).map(([t, n]) => html`<button type="button" key=${t} aria-pressed=${activeType === t} class=${activeType === t ? "on" : ""} onClick=${() => setTypes(t)}>${SKILL_TYPE[t]?.[0] || t} ${n}</button>`)}</div>
      <span class="finder-acts">${high.length > 0 && html`<button type="button" class="btn s" onClick=${() => addMany(high, "en uygun eşleşmeler")}>Yüksek eşleşenleri yükle (${high.length})</button>`}
        <button type="button" class="btn g s" onClick=${() => { addMany(high, ""); go("studio", {prompt:text}); }}>Bununla Stüdyo'da başla</button></span>
    </div>`}

    ${text.trim().length > 1 && html`<p class="sub" role="status" aria-atomic="true">${shown.length} beceri bulundu${activeType ? " · " + (SKILL_TYPE[activeType]?.[0] || activeType) : ""}.</p>`}
    ${text.trim().length > 1 && !shown.length && html`<div class="box skl-empty"><p>Eşleşen beceri bulunamadı. Daha genel bir kelime dene (ör. “stok”, “fatura”, “randevu”) veya bu istekle Stüdyo'da başla.</p><button type="button" class="btn g s" onClick=${() => go("studio", {prompt:text})}>Stüdyo'da başla</button></div>`}
    <ol class="finder-list" id="finder-results" aria-label="Beceri sonuçları">${shown.map(r => html`<li key=${r.doc.id} class="finder-item">
      <span class=${"finder-lv lv-" + (r.level === "yüksek" ? "hi" : r.level === "orta" ? "mid" : "lo")} title="Eşleşme düzeyi">${r.level}</span>
      <div><span class="erp-kicker"><${Icon} n=${SKILL_TYPE[r.doc.type]?.[1] || "sparkles"} s=${12}/> ${SKILL_TYPE[r.doc.type]?.[0] || r.doc.type}${r.doc.cat ? " · " + r.doc.cat : ""}</span>
        <b>${r.doc.n}</b>${r.doc.d && html`<span class="finder-d">${r.doc.d}</span>`}<small class="erp-why">Neden: ${GitmappFinder.explain(r)}</small>
        ${r.doc.type === "erp" && html`<${ErpVendorPills} skill=${r.doc.ref} compact=${false}/>`}</div>
      ${act(r)}</li>`)}</ol>

    <div class="box finder-auto">
      <div><b>Üretimde otomatik beceri önerisi</b><span>Stüdyo'ya yazdığın istek bir ERP modülüyle yüksek düzeyde eşleşirse, o modülün kuralları (en fazla 2) o üretime kendiliğinden eklenir. Yüklediğin becerilere dokunmaz.</span>
        ${last && last.ids && html`<small class="erp-why">Son otomatik ekleme: ${last.ids.map(id => GitmappErp.byId.get(id)?.n || id).join(", ")} · “${last.request}”</small>`}</div>
      <label class="finder-switch"><input type="checkbox" checked=${auto} onChange=${e => setAutoPref(e.target.checked)}/><span>${auto ? "Açık" : "Kapalı"}</span></label>
    </div>
    <details class="erp-src"><summary>Beceri bulma motoru nasıl çalışır</summary><ol>
      <li><b>Normalleştirme:</b> büyük-küçük harf, Türkçe karakterler ve noktalama eşitlenir (“Çek” = “cek”).</li>
      <li><b>Kök bulma:</b> çoğul ve hâl ekleri atılır (“faturalarımız” → “fatura”, “depolar” → “depo”).</li>
      <li><b>Eş anlamlılar:</b> ${GitmappFinder.synonyms.size} terim için iş dili sözlüğü (“maaş” → bordro, “toptancı” → bayi, “demirbaş” → amortisman).</li>
      <li><b>Yazım toleransı:</b> 5+ harfli kelimelerde 1, 8+ harflide 2 harf hata ve harf yer değiştirmesi kabul edilir (“bodro” → bordro).</li>
      <li><b>Puanlama:</b> BM25 alan ağırlıklı puan (ad ×3, anahtar kelime ×2.4, kategori ×1.4, açıklama ×1.2, içerik ×0.35); tüm kelimeleri karşılayan ve tam ifadeyi içeren sonuç öne çıkar.</li>
      <li><b>Güven düzeyi:</b> en iyi sonuca göre yüksek / orta / düşük; otomatik öneri yalnız yüksek eşleşmeleri kullanır.</li></ol></details>
  </div>`;
}
