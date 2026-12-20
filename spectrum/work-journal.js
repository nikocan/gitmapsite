(function (global) {
  "use strict";

  const tools = [
    ["search", "Web araştırması", "Arama sonuçlarını bağlantılarıyla getirir. Güncel bilgi, resmi doküman veya örnek ararken kullan."],
    ["studioPreview", "Önizleme", "Oluşan siteyi veya uygulamayı çalıştırır. Düzeni ve etkileşimleri kontrol etmek için aç."],
    ["palette", "Tasarım", "Önizlemedeki bölümleri ve stilleri görsel olarak düzenlemeni sağlar."],
    ["image", "Görsel Atölyesi", "Görseli tam boy incele, düzenle veya proje medyasına kaydet."],
    ["code", "Kod", "Üretilen HTML, CSS ve JavaScript'i incele. Bir değişikliğin nasıl yapıldığını buradan öğrenebilirsin."],
    ["folder", "Proje alanı", "Çalışmanın önizlemesini, görsellerini ve kaydettiğin kaynakları bir arada gör."],
  ];

  const states = {
    thinking: ["Düşünüyor", "cpu"],
    working: ["Çalışıyor", "sparkles"],
    searching: ["Arıyor", "search"],
    reading: ["İnceliyor", "file"],
    progressing: ["İlerliyor", "arrowRight"],
    continuing: ["Devam ediyor", "refresh"],
    checking: ["Kontrol ediyor", "shield"],
    saving: ["Kaydediyor", "save"],
    waiting: ["Bekliyor", "clock"],
    completed: ["Tamamlandı", "check"],
    stopped: ["Durduruldu", "stop"],
    failed: ["Sorun oluştu", "alert"],
  };

  function researchQuery(text) {
    const value = String(text || "").trim();
    const command = /^\/(?:araştır|arastir)(?:\s+|$)/iu.exec(value);
    if (command) return value.slice(command[0].length).trim();
    const explicit = /^(?:web(?:'de|’de|de)?|internet(?:te|ten)?)\s+(?:araştır|arastir|ara)(?:[\s:]+|$)/iu.exec(value);
    if (explicit) return value.slice(explicit[0].length).trim();
    const request = /^(.*?)\s+(?:web(?:'de|’de|de)|internette|internetten)\s+(?:araştır|arastir|ara)(?:[.!?]+)?$/iu.exec(value);
    return request ? request[1].trim() : null;
  }

  function webLink(raw) {
    if (typeof raw !== "string" || raw.length > 2000) return "";
    try {
      const url = new URL(raw);
      return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url.href : "";
    } catch { return ""; }
  }

  function imageLink(raw) {
    return typeof raw === "string" && /^data:image\/(?:png|jpeg|webp|gif|avif);base64,[a-z0-9+/=]+$/i.test(raw) ? raw : webLink(raw);
  }

  function cleanSources(value, limit = 6) {
    const seen = new Set();
    const sources = [];
    for (const item of Array.isArray(value) ? value : []) {
      const url = webLink(item?.url);
      if (!url || seen.has(url) || typeof item.title !== "string" || !item.title.trim()) continue;
      seen.add(url);
      const source = { url, title: item.title.trim().slice(0, 180), snippet: String(item.snippet || "").slice(0, 320) };
      for (const key of ["imageUrl", "faviconUrl", "discussionUrl"]) {
        const value = global.GitmappSourceCards?.webUrl(item[key]);
        if (value) source[key] = value;
      }
      if (!source.imageUrl) {
        const image = global.GitmappSourceCards?.webUrl(item.image || item.thumbnail);
        if (image) source.imageUrl = image;
      }
      if (typeof item.siteName === "string") source.siteName = item.siteName.trim().slice(0, 100);
      if (typeof item.imageAlt === "string") source.imageAlt = item.imageAlt.trim().slice(0, 200);
      if (typeof item.publishedAt === "string" && Number.isFinite(Date.parse(item.publishedAt))) source.publishedAt = item.publishedAt;
      sources.push(source);
      if (sources.length >= limit) break;
    }
    return sources;
  }

  function researchImages(result) {
    const seen = new Set();
    return (Array.isArray(result?.images) ? result.images : []).filter(item => {
      const url = webLink(item?.url);
      if (!url || seen.has(url)) return false;
      seen.add(url); return true;
    }).slice(0, 12);
  }

  function researchSummary(result) {
    const sources = cleanSources(result?.sources), images = researchImages(result);
    const error = typeof result?.error === "string" ? result.error.trim().slice(0, 600) : "";
    const warning = typeof result?.warning === "string" ? result.warning.trim().slice(0, 600) : "";
    const summary = error || (images.length
      ? "Aramada " + images.length + " görsel" + (sources.length ? " ve " + sources.length + " kaynak" : "") + " buldum."
      : sources.length ? "Aramada " + sources.length + " kaynak buldum. İlk sonuç " + sources[0].title + "."
      : "Aramada sonuç bulamadım.");
    return [summary, warning !== error ? warning : ""].filter(Boolean).join(" ");
  }

  const isDesignDecision = item => /:(?:design-direction|design-skills|design-expertise)$/.test(item?.id || "");
  function designDecisions(entries) {
    return (entries || []).filter(item => item?.status === "completed" && item.text && isDesignDecision(item));
  }

  function journalRows(entries, { running, stopped, failed, phase, label }) {
    const previous = (entries || []).filter(item => item?.text && item.status !== "running" && !isDesignDecision(item));
    const latest = running && entries?.findLast(item => item?.status === "running");
    const rows = previous.map(item => ({
      id: item.id, text: item.text, detail: item.detail && !item.text.includes(item.detail) ? item.detail : "",
      state: { completed: "completed", failed: "failed", cancelled: "stopped", waiting: "waiting" }[item.status] || "progressing",
    }));
    if (!label && latest?.text) label = latest.text;
    if (label) rows.push({ id: "current", text: label, detail: latest?.text === label ? latest.detail : "", state: stopped ? "stopped" : failed ? "failed" : phase || (
      latest?.tool === "search" ? "searching" :
      ["read", "grep", "list", "repository"].includes(latest?.tool) ? "reading" :
      ["check", "checks", "validation"].includes(latest?.tool) ? "checking" :
      running ? "working" : "completed"
    ) });
    for (const row of rows) {
      if (!Object.hasOwn(states, row.state)) row.state = running ? "working" : "progressing";
    }
    return rows.slice(-6);
  }

  function makeComponents({ html, Icon, React = global.React }) {
    const { SourceCard } = global.GitmappSourceCards.create({ React, html, Icon });
    function WorkJournal({ entries, running, stopped, failed, phase, label, elapsed, context, children }) {
      const rows = journalRows(entries, { running, stopped, failed, phase, label });
      const decisions = designDecisions(entries);
      if (!rows.length && !decisions.length) return null;
      const recent = rows.at(-1);
      const [activity, symbol] = recent ? states[recent.state] : ["Tasarım kararları", "list"];
      return html`<section class="gm-journal" aria-label="Çalışma günlüğü">
        ${recent && html`<details class="gm8-log">
        <summary data-active=${running ? "true" : undefined}>
          <${Icon} n=${symbol} s=${16}/>
          <span role="status"><strong>${activity}</strong> ${recent.text===activity ? "" : recent.text}</span>
          ${context && html`<small class="gm-journal-context">${context}</small>`}
          ${Number.isFinite(elapsed) && html`<time aria-label="Geçen süre">${elapsed >= 60 ? Math.floor(elapsed / 60) + " dk " : ""}${elapsed % 60} sn</time>`}
        </summary>
        <ol aria-label="Son adımlar">
          ${rows.map(row => {
            const [title, icon] = states[row.state];
            const current = row.id === "current";
            return html`<li key=${row.id} data-state=${row.state} data-active=${current && running ? "true" : undefined}>
              <${Icon} n=${icon} s=${14}/>
              <span><b>${title}</b> <span>${row.text}</span>
                ${row.detail && html`<small>${row.detail}</small>`}
              </span>
            </li>`;
          })}
        </ol></details>`}
        ${decisions.length > 0 && html`
          <details class="gm-journal-decisions">
            <summary>Tasarım kararları ve beceriler</summary>
            <ul>${decisions.map(item => html`<li key=${item.id}>
              <${Icon} n=${item.tool === "design" ? "palette" : "brain"} s=${14}/>
              <span><b>${item.text}</b>${item.detail && html`<small>${item.detail}</small>`}</span>
            </li>`)}</ul>
          </details>
        `}
        ${children}
      </section>`;
    }

    function ToolGuide({ entries: selected = tools.map(item => item[0]), summary = "Hangi araç ne işe yarar?" }) {
      return html`<details class="gm-flow-guide"><summary>${summary}</summary><dl>
        ${tools.filter(([id]) => selected.includes(id)).map(([id, name, detail]) =>
          html`<div key=${id}><dt><${Icon} n=${id} s=${14}/>${name}</dt><dd>${detail}</dd></div>`)}
      </dl></details>`;
    }

    function ResearchSources({ result, onSave, onRemove, onOpen, saved = [], heading = "Kaynaklar" }) {
      if (!result) return null;
      const images = researchImages(result);
      const sources = cleanSources([...(Array.isArray(result.sources) ? result.sources : []),
        ...images.map(image => ({ url: image.sourceUrl, title: image.title || "Görsel kaynağı" }))], onRemove ? 30 : 6);
      const rawPages = Array.isArray(result.pages) && result.pages.length ? result.pages : (result.page && webLink(result.page.url) ? [result.page] : []);
      const readPages = rawPages.filter(p => p && webLink(p.url)).slice(0, 5);
      const error = typeof result.error === "string" ? result.error.trim().slice(0, 600) : "";
      const warning = typeof result.warning === "string" ? result.warning.trim().slice(0, 600) : "";
      const openTarget = (item) => {
        if (onOpen) onOpen(item);
        else global.dispatchEvent(new CustomEvent("gm:magic-panel", { detail: { tab: "web", url: item.url } }));
      };
      const hostLabel = (rawUrl) => {
        try { return new URL(rawUrl).hostname.replace(/^www\./i, ""); } catch { return rawUrl; }
      };
      const safeHex = (c) => /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(c || "").trim()) ? String(c).trim() : "";
      return html`<section class="gm-flow-sources" aria-label=${heading}>
        <header>
          <h3>${heading}</h3>
          <div class="gm-flow-source-stats">
            ${sources.length > 0 && html`<span class="gm-flow-stat-pill">${sources.length} kaynak</span>`}
            ${readPages.length > 0 && html`<span class="gm-flow-stat-pill is-accent">${readPages.length} sayfa okundu</span>`}
          </div>
          ${result.provider && html`<small>${result.provider}</small>`}
        </header>
        ${error && html`<p role="alert">${error}</p>`}
        ${warning && warning !== error && html`<p role="status">${warning}</p>`}
        ${images.length > 0 && html`<p>${images.length} görsel bulundu.</p>`}
        ${readPages.length >= 2 && html`<details class="gm-research-matrix" open>
          <summary>İncelenen siteler karşılaştırması (${readPages.length} site)</summary>
          <div class="gm-research-table-wrap" tabIndex="0" role="region" aria-label="İncelenen siteler tablosu">
            <table>
              <thead>
                <tr>
                  <th scope="col">Site</th>
                  <th scope="col">Özet</th>
                  <th scope="col">Bölümler</th>
                  <th scope="col">Renkler</th>
                </tr>
              </thead>
              <tbody>
                ${readPages.map((pg, idx) => {
                  const href = webLink(pg.url);
                  const dom = hostLabel(href);
                  const headings = (Array.isArray(pg.sections) ? pg.sections : []).map(s => s?.heading).filter(Boolean).slice(0, 3);
                  const swatches = (Array.isArray(pg.palette) ? pg.palette : []).map(safeHex).filter(Boolean).slice(0, 4);
                  return html`<tr key=${href + idx}>
                    <th scope="row">
                      <button type="button" class="gm-research-site-btn" onClick=${() => openTarget({ url: href, title: pg.title || dom })}>${dom}</button>
                    </th>
                    <td>${(pg.description || pg.title || "İçerik okundu").slice(0, 120)}</td>
                    <td>${headings.length ? headings.join(" · ") : ((pg.sections?.length || 0) + " bölüm")}</td>
                    <td>${swatches.length ? html`<span class="gm-research-dots" aria-label=${swatches.join(", ")}>${swatches.map((hex, i) => html`<i key=${hex + i} style=${{ backgroundColor: hex }} title=${hex}></i>`)}</span>` : "—"}</td>
                  </tr>`;
                })}
              </tbody>
            </table>
          </div>
        </details>`}
        ${sources.length ? html`<ul>${sources.map(source => {
          const stored = saved.some(item => item.url === source.url);
          const attribution = [...new Set(images.filter(image => webLink(image.sourceUrl) === source.url)
            .flatMap(image => [image.credit, image.license]).filter(value => typeof value === "string" && value.trim())
            .map(value => value.trim().slice(0, 180)).filter(value => value !== source.snippet))].join(" · ");
          // Only use an image already returned for this precise source URL.
          const image = images.find(item => webLink(item.sourceUrl) === source.url);
          const preview = { ...source, imageUrl: source.imageUrl || webLink(image?.thumbnail) || webLink(image?.url) };
          return html`<li key=${source.url}><${SourceCard} item=${preview} compact=${true} onOpen=${() => openTarget(source)}>
            ${attribution && html`<small>${attribution}</small>`}
            ${onRemove && html`<button type="button" aria-label=${source.title + " kaydını kaldır"} onClick=${() => onRemove(source)}>Kaldır</button>`}
            ${onSave && html`<button type="button" aria-label=${source.title + (stored ? " kaydedildi" : " kaydet")} disabled=${stored} onClick=${() => onSave({ ...source, ...(preview.imageUrl ? { imageUrl: preview.imageUrl } : {}) })}>${stored ? "Kaydedildi" : "Kaydet"}</button>`}
          </${SourceCard}></li>`;
        })}</ul>` : !error && !images.length && html`<p>Bu sorguda kaynak bulunamadı. Daha kısa bir terimle tekrar ara.</p>`}
        ${result.provider && html`<${ToolGuide} entries=${["search"]} summary="Web araştırması nasıl çalışır?"/>`}
      </section>`;
    }

    function FlowImages({ items, title, onPreview, onDesign, onSave, onShare, onDownload, saved }) {
      const images = (items || []).filter(item => item && (!item.type || item.type === "image") && imageLink(item.url));
      if (!images.length) return null;
      return html`<section class="gm-flow-images" aria-label="Üretilen görseller">
        ${images.map((item, i) => {
          const isSaved = saved.some(image => image.url === item.url);
          const label = item.name || title || "Üretilen görsel";
          return html`<figure key=${item.url + i}>
            <button class="gm-flow-image-preview" type="button" aria-label=${label + " önizle"} onClick=${() => onPreview(item)}>
              <img src=${imageLink(item.thumb) || imageLink(item.url)} alt=${label} loading="lazy"/>
            </button>
            <figcaption><span>${label}</span><div role="group" aria-label="Görsel işlemleri">
              <button type="button" onClick=${() => onDesign(item)}>Tasarımda aç</button>
              <button type="button" disabled=${isSaved} onClick=${() => onSave(item)}>${isSaved ? "Kaydedildi" : "Kaydet"}</button>
              ${onShare && html`<button type="button" onClick=${() => onShare(item)}>Paylaş</button>`}
              <button type="button" onClick=${() => onDownload(item)}>İndir</button>
            </div></figcaption>
          </figure>`;
        })}
      </section>`;
    }

    return { WorkJournal, ToolGuide, ResearchSources, FlowImages };
  }

  global.GitmappWorkJournal = { makeComponents, journalRows, designDecisions, researchQuery, researchSummary, cleanSources, imageLink, webLink };
})(typeof window !== "undefined" ? window : globalThis);
