/* Shared, source-attributed previews. Images are supplied by the publisher, never invented. */
(function (root) {
  "use strict";
  const categories = { ai: "Yapay zekâ", web: "Web", design: "Tasarım", product: "Ürün", mobile: "Mobil", saas: "İş yazılımları", oss: "Açık kaynak", devops: "Geliştirme" };

  function webUrl(value) {
    if (typeof value !== "string" || value.length > 2048 || /[\s\\]/.test(value)) return "";
    try {
      const url = new URL(value);
      const host = url.hostname.toLowerCase();
      if (!/^https?:$/.test(url.protocol) || url.username || url.password || !host.includes(".") ||
        /^(?:localhost|0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|\[)/.test(host) || /\.(?:local|internal|localhost)$/.test(host)) return "";
      return url.href;
    } catch { return ""; }
  }

  function sourceInfo(item = {}) {
    const url = webUrl(item.url);
    const domain = url ? new URL(url).hostname.replace(/^www\./, "") : "";
    const publication = typeof item.publishedAt === "string" && Number.isFinite(Date.parse(item.publishedAt)) ? item.publishedAt : "";
    return { ...item, url, domain,
      siteName: String(item.siteName || domain || item.source || "Kaynak").slice(0, 100),
      imageUrl: webUrl(item.imageUrl || item.image || item.thumbnail),
      faviconUrl: webUrl(item.faviconUrl) || (url ? new URL("/favicon.ico", url).href : ""),
      discussionUrl: webUrl(item.discussionUrl), publishedAt: publication,
      title: String(item.title || domain).slice(0, 350),
      description: String(item.description || item.snippet || item.summary || "").slice(0, 400),
      categoryLabel: categories[item.category] || "",
    };
  }

  function create({ React, html, Icon }) {
    const { useState } = React;
    function PublisherMark({ url, faviconUrl, name, showName = true }) {
      const source = sourceInfo({ url, faviconUrl, siteName: name });
      const [stage, setStage] = useState(0);
      const fallbackFav = source.domain ? "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(source.domain) + "&sz=64" : "";
      const activeSrc = stage === 0 ? (source.faviconUrl || fallbackFav) : stage === 1 ? fallbackFav : "";
      const handleError = () => {
        if (stage === 0 && fallbackFav && activeSrc !== fallbackFav) setStage(1);
        else setStage(2);
      };
      return html`<span class="gm-publisher">
        ${activeSrc && stage < 2 && html`<img class="gm-publisher-icon" src=${activeSrc} alt="" width="20" height="20" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError=${handleError} />`}
        ${showName && html`<span>${source.siteName}</span>`}
      </span>`;
    }

    function SourceCard({ item, featured = false, compact = false, onAsk, onUse, onOpen, children }) {
      const source = sourceInfo(item);
      const [failedImage, setFailedImage] = useState("");
      const withImage = !!source.imageUrl && failedImage !== source.imageUrl;
      const open = event => {
        if (!onOpen || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault(); onOpen(source);
      };
      const date = source.publishedAt ? new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(source.publishedAt)) : "";
      return html`<article data-spectrum-owned class=${"gm-source-card" + (featured ? " is-featured" : "") + (compact ? " is-compact" : "") + (withImage ? " has-image" : " no-image")}>
        ${withImage && html`<a class="gm-source-cover" href=${source.url || undefined} target="_blank" rel="noopener noreferrer" tabIndex=${-1} aria-hidden="true" onClick=${open}>
          <img src=${source.imageUrl} alt="" width="720" height="405" loading=${featured ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" onError=${() => setFailedImage(source.imageUrl)} />
        </a>`}
        <div class="gm-source-content">
          <div class="gm-source-byline"><${PublisherMark} url=${source.url} faviconUrl=${source.faviconUrl} name=${source.siteName}/>${source.categoryLabel && html`<span class="gm-source-category">${source.categoryLabel}</span>`}</div>
          <h3>${source.url ? html`<a href=${source.url} target="_blank" rel="noopener noreferrer" onClick=${open}>${source.title}</a>` : source.title}</h3>
          ${source.description && html`<p class="gm-source-description">${source.description}</p>`}
          <div class="gm-source-meta">${date && html`<time dateTime=${source.publishedAt}>${date}</time>`}
            ${source.discussionUrl ? html`<a href=${source.discussionUrl} target="_blank" rel="noopener noreferrer">${source.source || "Tartışma"}${source.score != null ? " · " + source.score + " puan" : ""}</a>` : source.domain && html`<span>${source.domain}</span>`}
          </div>
          ${(onAsk || onUse || children) && html`<div class="gm-source-actions">
            ${onAsk && html`<button type="button" onClick=${() => onAsk(source)}><${Icon} n="chat" s=${15}/> Oti’ye sor</button>`}
            ${onUse && html`<button type="button" onClick=${() => onUse(source)}><${Icon} n="arrow" s=${15}/> Fikre dönüştür</button>`}
            ${children}
          </div>`}
        </div>
      </article>`;
    }
    return { SourceCard, PublisherMark };
  }
  root.GitmappSourceCards = { create, sourceInfo, webUrl, categories };
})(typeof window !== "undefined" ? window : globalThis);
