window.GitmappSpectrumWorkspace = function ({ React, html, Icon }) {
  const text = node => {
    if (!node) return "";
    const copy = node.cloneNode(true);
    copy.querySelectorAll("input,textarea,select,script,style").forEach(field => field.remove());
    return copy.textContent.replace(/\s+/g, " ").trim().slice(0, 160);
  };
  function readForms(source) {
    const template = document.createElement("template");
    template.innerHTML = String(source || "");
    const doc = template.content;
    const labels = new Map([...doc.querySelectorAll("label[for]")].map(label => [label.htmlFor, label]));
    const forms = [...doc.querySelectorAll("form")];
    return { total: forms.length, forms: forms.slice(0, 20).map((form, i) => {
      const all = [...form.querySelectorAll("input,textarea,select")].filter(field => !["hidden", "submit", "reset", "button", "image"].includes(field.type));
      return { title: form.getAttribute("aria-label")?.slice(0, 160) || text(form.querySelector("legend")) || `Form ${i + 1}`, total: all.length,
        fields: all.slice(0, 100).map((field, j) => ({ label: field.getAttribute("aria-label")?.slice(0, 160) || text(field.id && labels.get(field.id)) || text(field.closest("label")) || `Alan ${j + 1}`,
          type: field.tagName === "TEXTAREA" ? "Uzun metin" : field.tagName === "SELECT" ? "Seçim" : ({ password: "Parola", email: "E-posta", number: "Sayı", date: "Tarih", checkbox: "Onay kutusu", radio: "Tek seçim", file: "Dosya" })[field.type] || "Metin", required: field.required })) };
    }) };
  }
  function FormOutput({ source, preview, draft }) {
    const result = React.useMemo(() => readForms(source), [source]);
    return html`<section class="spectrum-form-output" aria-label="Form çıktıları">
      <header><div><p class="spectrum-eyebrow">Magic Workspace</p><h2>Formlar</h2><p>Kaynak belgedeki alan yapısı. Etkileşim ve doğrulamayı canlı önizlemede dene.</p></div><div style=${{display:"flex",alignItems:"center",gap:"8px"}}>${window.GitmappInfoHelp?.render?.("form")}<button type="button" class="spectrum-action" onClick=${preview}><${Icon} n="eye" s=${16}/> Canlıda dene</button></div></header>
      ${result.total ? html`<p class="spectrum-form-note">${result.total} form${result.total > 20 ? " · ilk 20 gösteriliyor" : ""}</p>${result.forms.map((form, i) => html`<article key=${i} class="spectrum-surface"><h3>${form.title}</h3><ul>${form.fields.map((field, j) => html`<li key=${j}><span><b>${field.label}</b><small>${field.type}</small></span>${field.required && html`<em>Zorunlu</em>`}</li>`)}</ul>${form.total > 100 && html`<p>İlk 100 alan gösteriliyor.</p>`}${!form.total && html`<p>Bu formda statik alan bulunamadı.</p>`}</article>`)}` : html`<div class="spectrum-form-empty spectrum-surface"><${Icon} n="layout" s=${32}/><h3>Kaynakta form bulunamadı</h3><p>JavaScript ile açılan formları canlı önizlemede görebilirsin. İstersen mevcut projene form eklemek için bir istek hazırla.</p><button type="button" class="spectrum-action" data-variant="quiet" onClick=${() => draft("Mevcut projenin amacına uygun bir form öner. Alanları, doğrulama kurallarını ve kaydetme davranışını açıkla. Ben onaylamadan veri gönderme veya dış servis bağlama.")}>Form isteği hazırla</button></div>`}
    </section>`;
  }
  return { FormOutput, readForms };
};
