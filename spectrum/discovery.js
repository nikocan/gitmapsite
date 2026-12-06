/* Dependency-free React factory; shell callbacks own navigation and project creation. */
window.GitmappSpectrumDiscovery = function ({ React, html, Icon }) {
  const effects = [
    { id: "aurora", name: "Aurora ışık sahnesi", copy: "Renkli ışık katmanlarıyla sinematik açılış.", prompt: "Özgün Aurora açılış sahnesi tasarla: katmanlı renk ışıkları, okunabilir başlık, düşük hareket tercihi ve mobil uyum. Mevcut işlevleri koru." },
    { id: "liquid", name: "Liquid Glass", copy: "Yarı saydam, derinlikli yüzeyler.", prompt: "Seçili bileşende Liquid Glass görsel dili uygula; kontrastı koru, backdrop-filter için opak yedek sağla, gereksiz çerçeve ekleme." },
    { id: "editorial", name: "Editorial geçiş", copy: "Tipografi odaklı zarif sahne.", prompt: "Tipografi odaklı editorial sahne geçişi tasarla; içerik ve klavye odağını koru, hareketi isteğe bağlı tut." },
    { id: "jelly", name: "Jelly etkileşim", copy: "Renkli, esnek mikro etkileşim.", prompt: "Birincil düğmeye kısa yay benzeri mikro etkileşim ekle; dokunma hedefi en az 44 CSS piksel olsun, azaltılmış harekette kapat." },
    { id: "light", name: "Odak ışığı", copy: "Fareyi izleyen yumuşak renkli ışık.", prompt: "Başlık alanına fare konumunu izleyen yumuşak bir ışık ekle; tek requestAnimationFrame kullan, dokunmatik ve azaltılmış harekette kapat." },
    { id: "reveal", name: "Yumuşak giriş", copy: "İçeriği kısa bir geçişle karşıla.", prompt: "Yeni açılan içeriğe kısa opaklık ve 8 piksel giriş geçişi ekle. İçerik animasyon olmadan da görünür ve erişilebilir olsun." },
    { id: "lift", name: "Hafif yükselme", copy: "Etkileşimli kartlara derinlik kat.", prompt: "Etkileşimli kartları fareyle üzerine gelince en fazla 3 piksel yükselt. Klavye odağını görünür tut; dokunmatik ve azaltılmış harekette dönüşüm kullanma." },
    { id: "gradient", name: "Renk akışı", copy: "Geniş yüzeylerde sakin bir atmosfer.", prompt: "Seçili başlık yüzeyine yavaş, düşük kontrastlı renk geçişi ekle. Yazı kontrastını koru; görünmez sekmede animasyonu durdur ve prefers-reduced-motion tercihine uy." },
    { id: "pulse", name: "Durum nabzı", copy: "Yalnız süren işleri hafifçe vurgula.", prompt: "Yalnız gerçek işlem sürerken küçük bir durum işaretinin opaklığını yumuşakça değiştir. Yanına metinle işlem durumunu yaz, bittiğinde durdur; azaltılmış harekette sabit göster." },
    { id: "glow", name: "Yumuşak parıltı", copy: "Eylemleri ince bir ışıkla öne çıkar.", prompt: "Birincil eyleme klavye odağı ve hover sırasında yumuşak bir ışık ekle. Kontrolün erişilebilir adını ve odak çizgisini koru; sürekli hareket ekleme." }
  ];
  function EffectsPage({ go }) {
    const [query, setQuery] = React.useState("");
    const [playing, setPlaying] = React.useState(false);
    const shown = effects.filter(effect => (effect.name + " " + effect.copy).toLocaleLowerCase("tr").includes(query.trim().toLocaleLowerCase("tr")));
    return html`<section class="spectrum-effects spectrum-enter" data-spectrum-owned>
      <header class="spectrum-collection-hero spectrum-surface spectrum-atmosphere" data-spectrum-light><div><p class="spectrum-eyebrow">Creative Collection / Motion Lab</p><h1>Efektler</h1><p>Biraz hareket, daha canlı bir deneyim. Önce dene, sonra projen için düzenlenebilir bir istekle başla.</p></div></header>
      <div class="spectrum-effect-tools"><label>Efekt ara<input type="search" value=${query} onInput=${event => setQuery(event.target.value)} placeholder="Işık, giriş, kart…"/></label><button type="button" class="spectrum-action" data-variant="quiet" aria-pressed=${playing} onClick=${() => setPlaying(!playing)}>${playing ? "Önizlemeleri durdur" : "Hareketi dene"}</button></div>
      <p class="spectrum-effect-note">Hareket azaltma tercihin her zaman öncelikli. Burada seçim yapmak mevcut projeni değiştirmez.</p>
      <div class="spectrum-effects-grid">${shown.map(effect => html`<article key=${effect.id} class="spectrum-effect spectrum-surface">
        <div class=${"spectrum-effect-demo effect-" + effect.id + (playing ? " playing" : "")} data-spectrum-light=${effect.id === "light" ? "" : undefined} aria-hidden="true"><span><${Icon} n="sparkles" s=${34}/></span><i></i></div>
        <div class="spectrum-effect-copy"><h2>${effect.name}</h2><p>${effect.copy}</p><button type="button" class="spectrum-action" data-variant="quiet" aria-label=${effect.name + " için Stüdyo’da istek hazırla"} onClick=${() => go("studio", { skillRequest: effect.prompt })}>Stüdyo’da kullan <${Icon} n="arrowRight" s=${15}/></button></div>
      </article>`)}</div>
      ${!shown.length && html`<p role="status">Bu aramayla eşleşen efekt yok.</p>`}
    </section>`;
  }
  return { EffectsPage };
};
