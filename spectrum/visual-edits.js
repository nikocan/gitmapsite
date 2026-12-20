/* Önizlemede kredisiz görsel düzenleme ve konumlu blok ekleme motoru (UMD).
   Tarayıcıda window.GitmappVisualEdits, Node testlerinde module.exports olarak çalışır.
   Hiçbir AI çağrısı yapmaz ve iç önizleme betiklerini (data-gm-*) kalıcı koda yazmaz. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.GitmappVisualEdits = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : null), function () {
  "use strict";

  const BLOCKS_CSS = [
    ".gm-ve-sec{box-sizing:border-box;width:100%;padding:clamp(40px,6vw,72px) clamp(16px,4vw,32px);color:inherit;font-family:inherit;line-height:1.55;position:relative}",
    ".gm-ve-sec *{box-sizing:border-box}",
    ".gm-ve-wrap{max-width:1120px;margin:0 auto;width:100%}",
    ".gm-ve-eyebrow{display:inline-flex;align-items:center;gap:6px;margin:0 0 12px;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;opacity:.75}",
    ".gm-ve-h2{margin:0 0 12px;font-size:clamp(26px,3.6vw,40px);line-height:1.15;letter-spacing:-.02em;font-weight:700}",
    ".gm-ve-lead{margin:0;max-width:640px;font-size:clamp(15px,1.5vw,18px);opacity:.82}",
    ".gm-ve-actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:24px}",
    ".gm-ve-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:10px 20px;border-radius:10px;border:1px solid color-mix(in srgb,currentColor 24%,transparent);background:transparent;color:inherit;font-weight:600;font-size:14px;text-decoration:none;cursor:pointer}",
    ".gm-ve-btn-primary{background:currentColor;border-color:transparent}",
    ".gm-ve-btn-primary>span{filter:invert(1);mix-blend-mode:difference}",
    ".gm-ve-grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:28px}",
    ".gm-ve-grid-4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}",
    ".gm-ve-card{display:flex;flex-direction:column;gap:10px;padding:22px;border-radius:14px;border:1px solid color-mix(in srgb,currentColor 14%,transparent);background:color-mix(in srgb,currentColor 4%,transparent)}",
    ".gm-ve-card h3{margin:0;font-size:17px;line-height:1.3;font-weight:650}",
    ".gm-ve-card p{margin:0;font-size:14px;opacity:.8}",
    ".gm-ve-ico{display:inline-grid;place-items:center;width:36px;height:36px;border-radius:10px;border:1px solid color-mix(in srgb,currentColor 16%,transparent);background:color-mix(in srgb,currentColor 6%,transparent)}",
    ".gm-ve-stat{padding:20px;border-radius:12px;border:1px solid color-mix(in srgb,currentColor 14%,transparent);background:color-mix(in srgb,currentColor 4%,transparent)}",
    ".gm-ve-stat strong{display:block;font-size:clamp(26px,3.2vw,36px);line-height:1.1;letter-spacing:-.02em;font-weight:750}",
    ".gm-ve-stat span{display:block;margin-top:6px;font-size:13px;opacity:.76}",
    ".gm-ve-price{font-size:clamp(26px,3vw,34px);font-weight:750;letter-spacing:-.02em;margin:4px 0}",
    ".gm-ve-price small{font-size:13px;font-weight:500;opacity:.7}",
    ".gm-ve-list{margin:8px 0 12px;padding:0;list-style:none;display:grid;gap:8px;font-size:14px;opacity:.86}",
    ".gm-ve-list li{display:flex;align-items:center;gap:8px}",
    ".gm-ve-card-featured{border-color:color-mix(in srgb,currentColor 40%,transparent);background:color-mix(in srgb,currentColor 7%,transparent)}",
    ".gm-ve-quote{margin:0;font-size:14.5px;line-height:1.6}",
    ".gm-ve-author{margin-top:auto;padding-top:12px;border-top:1px solid color-mix(in srgb,currentColor 12%,transparent);font-size:13px}",
    ".gm-ve-author strong{display:block;font-weight:650}",
    ".gm-ve-author span{opacity:.72}",
    ".gm-ve-faq{display:grid;gap:10px;margin-top:24px}",
    ".gm-ve-faq details{border:1px solid color-mix(in srgb,currentColor 14%,transparent);border-radius:12px;background:color-mix(in srgb,currentColor 4%,transparent);padding:14px 18px}",
    ".gm-ve-faq summary{cursor:pointer;font-weight:650;font-size:15px;list-style:none}",
    ".gm-ve-faq summary::-webkit-details-marker{display:none}",
    ".gm-ve-faq details p{margin:10px 0 0;font-size:14px;opacity:.82}",
    ".gm-ve-cta{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:20px;padding:clamp(24px,4vw,40px);border-radius:16px;border:1px solid color-mix(in srgb,currentColor 18%,transparent);background:color-mix(in srgb,currentColor 5%,transparent)}",
    ".gm-ve-cta .gm-ve-actions{margin-top:0}",
    ".gm-ve-form{display:grid;gap:14px;max-width:560px;margin-top:24px}",
    ".gm-ve-field{display:grid;gap:6px;font-size:13px;font-weight:600}",
    ".gm-ve-field input,.gm-ve-field textarea{width:100%;min-height:44px;padding:10px 12px;border-radius:10px;border:1px solid color-mix(in srgb,currentColor 22%,transparent);background:transparent;color:inherit;font:inherit;font-weight:400}",
    ".gm-ve-field textarea{min-height:110px;resize:vertical}",
    "@media (max-width:860px){.gm-ve-grid-4{grid-template-columns:repeat(2,minmax(0,1fr))}}",
    "@media (max-width:720px){.gm-ve-grid-3,.gm-ve-grid-4{grid-template-columns:1fr}.gm-ve-cta{flex-direction:column;align-items:flex-start}}"
  ].join("\n");

  const SVG_CHECK = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  const SVG_COMPASS = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6z"/></svg>';
  const SVG_CLOCK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const SVG_SHIELD = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v6c0 5 3.5 8 7 9 3.5-1 7-4 7-9V6z"/><path d="m9 12 2 2 4-4"/></svg>';

  const VISUAL_BLOCKS = [
    {
      id: "hero",
      label: "Karşılama",
      desc: "Başlık, özet ve 2 eylem",
      icon: "layout",
      html: `<section class="gm-ve-sec gm-ve-hero" data-gm-ve-block="hero"><div class="gm-ve-wrap"><p class="gm-ve-eyebrow">Yeni sürüm yayında</p><h2 class="gm-ve-h2">Ekipler için sade planlama ve takip ekranı</h2><p class="gm-ve-lead">Görevleri, teslim tarihlerini ve müşteri onaylarını tek çalışma alanında yönetin. Kurulum dakikalar içinde tamamlanır.</p><div class="gm-ve-actions"><a class="gm-ve-btn gm-ve-btn-primary" href="#iletisim"><span>Ücretsiz dene</span></a><a class="gm-ve-btn" href="#ozellikler">Nasıl çalışır?</a></div></div></section>`
    },
    {
      id: "features",
      label: "Özellikler",
      desc: "3 sütunlu avantaj kartı",
      icon: "grid",
      html: `<section class="gm-ve-sec gm-ve-features" id="ozellikler" data-gm-ve-block="features"><div class="gm-ve-wrap"><h2 class="gm-ve-h2">Günlük işleri yalınlaştıran üç adım</h2><p class="gm-ve-lead">Dağınık tabloları ve e-posta zincirlerini tek düzenli akışta toplayın.</p><div class="gm-ve-grid-3"><article class="gm-ve-card"><span class="gm-ve-ico">${SVG_COMPASS}</span><h3>Net iş planı</h3><p>Her görevin sahibi, önceliği ve bitiş tarihi aynı görünümde açıkça durur.</p></article><article class="gm-ve-card"><span class="gm-ve-ico">${SVG_CLOCK}</span><h3>Hızlı durum takibi</h3><p>Geciken adımları anında görün, ekibe gereksiz toplantı açmadan ilerleyin.</p></article><article class="gm-ve-card"><span class="gm-ve-ico">${SVG_SHIELD}</span><h3>Denetimli onay</h3><p>Müşteri ve yönetici onayları tarih damgasıyla kayıt altına alınır.</p></article></div></div></section>`
    },
    {
      id: "stats",
      label: "Sayılar",
      desc: "4 sütunlu metrik şeridi",
      icon: "star",
      html: `<section class="gm-ve-sec gm-ve-stats" data-gm-ve-block="stats"><div class="gm-ve-wrap"><div class="gm-ve-grid-4"><div class="gm-ve-stat"><strong>480+</strong><span>Aktif çalışma ekibi</span></div><div class="gm-ve-stat"><strong>%99,4</strong><span>Zamanında teslim oranı</span></div><div class="gm-ve-stat"><strong>3,2 sa</strong><span>Haftalık kazanılan süre</span></div><div class="gm-ve-stat"><strong>12 dk</strong><span>Ortalama kurulum süresi</span></div></div></div></section>`
    },
    {
      id: "pricing",
      label: "Paketler",
      desc: "3 planlı fiyat karşılaştırma",
      icon: "layers",
      html: `<section class="gm-ve-sec gm-ve-pricing" id="paketler" data-gm-ve-block="pricing"><div class="gm-ve-wrap"><h2 class="gm-ve-h2">Ekibinizin büyüklüğüne uygun planlar</h2><p class="gm-ve-lead">Gizli ücret yoktur. İhtiyacınız değiştiğinde paketinizi her ay güncelleyebilirsiniz.</p><div class="gm-ve-grid-3"><article class="gm-ve-card"><h3>Başlangıç</h3><div class="gm-ve-price">₺490 <small>/ ay</small></div><p>Küçük ekipler ve bağımsız çalışanlar için temel takip.</p><ul class="gm-ve-list"><li>${SVG_CHECK}<span>3 kullanıcıya kadar</span></li><li>${SVG_CHECK}<span>Sınırsız görev panosu</span></li><li>${SVG_CHECK}<span>E-posta desteği</span></li></ul><a class="gm-ve-btn" href="#iletisim">Başlangıç seç</a></article><article class="gm-ve-card gm-ve-card-featured"><h3>Ekip</h3><div class="gm-ve-price">₺1.290 <small>/ ay</small></div><p>Büyüyen ekipler için onay akışı ve raporlama.</p><ul class="gm-ve-list"><li>${SVG_CHECK}<span>15 kullanıcıya kadar</span></li><li>${SVG_CHECK}<span>Müşteri onay ekranı</span></li><li>${SVG_CHECK}<span>Haftalık özet rapor</span></li></ul><a class="gm-ve-btn gm-ve-btn-primary" href="#iletisim"><span>Ekip planını seç</span></a></article><article class="gm-ve-card"><h3>Kurumsal</h3><div class="gm-ve-price">Teklif <small>/ özel</small></div><p>Özel entegrasyon, rol yönetimi ve öncelikli destek.</p><ul class="gm-ve-list"><li>${SVG_CHECK}<span>Sınırsız kullanıcı</span></li><li>${SVG_CHECK}<span>Özel alan adı ve yedek</span></li><li>${SVG_CHECK}<span>Atanmış müşteri uzmanı</span></li></ul><a class="gm-ve-btn" href="#iletisim">Görüşme planla</a></article></div></div></section>`
    },
    {
      id: "testimonials",
      label: "Yorumlar",
      desc: "3 gerçekçi müşteri görüşü",
      icon: "list",
      html: `<section class="gm-ve-sec gm-ve-testimonials" data-gm-ve-block="testimonials"><div class="gm-ve-wrap"><h2 class="gm-ve-h2">Kullanan ekipler ne söylüyor?</h2><div class="gm-ve-grid-3"><article class="gm-ve-card"><p class="gm-ve-quote">“Müşterilerden gelen revizyonlar artık tek listede toplanıyor. Cuma raporlarını hazırlamak yarı yarıya kısaldı.”</p><div class="gm-ve-author"><strong>Selin Karataş</strong><span>Operasyon Müdürü, Kuzey Mimarlık</span></div></article><article class="gm-ve-card"><p class="gm-ve-quote">“Karmaşık bir eğitim süreci olmadan ilk gün kullanmaya başladık. Saha ekibi mobilden rahatça güncelliyor.”</p><div class="gm-ve-author"><strong>Murat Özdemir</strong><span>Kurucu Ortak, Boğaziçi Teknik</span></div></article><article class="gm-ve-card"><p class="gm-ve-quote">“Hangi işin kimde beklediğini görmek için artık mesaj aramıyoruz. Tüm onaylar düzenli biçimde arşivleniyor.”</p><div class="gm-ve-author"><strong>Derya Aydın</strong><span>Proje Lideri, Atlas Danışmanlık</span></div></article></div></div></section>`
    },
    {
      id: "faq",
      label: "SSS",
      desc: "Açılır soru-cevap bölümü",
      icon: "help",
      html: `<section class="gm-ve-sec gm-ve-faq-sec" id="sss" data-gm-ve-block="faq"><div class="gm-ve-wrap"><h2 class="gm-ve-h2">Sık sorulan sorular</h2><div class="gm-ve-faq"><details open><summary>Kurulum için teknik bilgi gerekiyor mu?</summary><p>Hayır. Hesabınızı açtıktan sonra hazır şablonlarla birkaç dakika içinde ilk panonuzu oluşturabilirsiniz.</p></details><details><summary>Mevcut verilerimi içeri aktarabilir miyim?</summary><p>Excel veya CSV dosyalarınızı doğrudan yükleyip sütunları eşleştirerek kayıtlarınızı aktarabilirsiniz.</p></details><details><summary>İstediğim zaman iptal edebilir miyim?</summary><p>Evet. Sözleşme taahhüdü yoktur; dilediğiniz dönemde aboneliğinizi tek tıkla durdurabilirsiniz.</p></details></div></div></section>`
    },
    {
      id: "cta",
      label: "Çağrı Bandı",
      desc: "Tek odaklı eylem satırı",
      icon: "sparkles",
      html: `<section class="gm-ve-sec" data-gm-ve-block="cta"><div class="gm-ve-wrap"><div class="gm-ve-cta"><div><h2 class="gm-ve-h2" style="margin-bottom:6px">İlk projenizi bugün açın</h2><p class="gm-ve-lead">14 gün boyunca tüm özellikleri kredi kartı gerekmeden deneyin.</p></div><div class="gm-ve-actions"><a class="gm-ve-btn gm-ve-btn-primary" href="#iletisim"><span>Hemen başla</span></a></div></div></div></section>`
    },
    {
      id: "contact",
      label: "İletişim",
      desc: "Erişilebilir iletişim formu",
      icon: "link",
      html: `<section class="gm-ve-sec gm-ve-contact" id="iletisim" data-gm-ve-block="contact"><div class="gm-ve-wrap"><h2 class="gm-ve-h2">Bize ulaşın</h2><p class="gm-ve-lead">Sorularınız veya özel kurulum talepleriniz için kısa bir not bırakın, aynı iş günü içinde dönüş yapalım.</p><form class="gm-ve-form" action="#" method="post"><label class="gm-ve-field"><span>Ad soyad</span><input type="text" name="name" placeholder="Örn. Emre Yılmaz" required/></label><label class="gm-ve-field"><span>E-posta adresi</span><input type="email" name="email" placeholder="ornek@firma.com" required/></label><label class="gm-ve-field"><span>Mesajınız</span><textarea name="message" placeholder="Nasıl yardımcı olabiliriz?" required></textarea></label><div><button class="gm-ve-btn gm-ve-btn-primary" type="submit"><span>Mesajı gönder</span></button></div></form></div></section>`
    }
  ];

  const DESIGN_BLOCK_RE = /\n?<!-- gitmapp-design:v1 -->[\s\S]*?<!-- \/gitmapp-design -->/;
  const PROTECTED_TAGS = new Set(["html", "body", "head", "script", "style", "meta", "link", "title"]);
  const SKIP_SIBLING_TAGS = new Set(["script", "style", "template", "noscript"]);
  const SECTION_TAGS = new Set(["section", "article", "header", "footer", "aside", "nav", "form"]);

  function listBlocks() {
    return VISUAL_BLOCKS.map(({ id, label, desc, icon }) => ({ id, label, desc, icon }));
  }

  function getBlock(id) {
    return VISUAL_BLOCKS.find(block => block.id === id) || null;
  }

  function stripControl(value) {
    return String(value ?? "").replace(/[\u0000-\u001f\u007f]+/g, "").trim();
  }

  function sanitizeHref(raw) {
    const value = stripControl(raw);
    if (!value) return { ok: false, error: "Bağlantı adresi boş olamaz" };
    if (value.length > 500) return { ok: false, error: "Bağlantı adresi en fazla 500 karakter olabilir" };
    const compact = value.replace(/\s+/g, "").toLowerCase();
    if (/^(javascript|vbscript|data):/.test(compact)) {
      return { ok: false, error: "Güvenli olmayan bağlantı protokolü engellendi" };
    }
    if (/^(https?:\/\/|mailto:|tel:|#|\/|\.\/|\.\.\/)/.test(value)) return { ok: true, value };
    if (/^[a-z0-9][a-z0-9/_?#&=.-]*$/i.test(value)) return { ok: true, value };
    return { ok: false, error: "Geçerli bir bağlantı adresi girin (https://, /, # veya mailto:)" };
  }

  function sanitizeImageSrc(raw) {
    const value = stripControl(raw);
    if (!value) return { ok: false, error: "Görsel adresi boş olamaz" };
    if (value.length > 1000) return { ok: false, error: "Görsel adresi çok uzun" };
    const compact = value.replace(/\s+/g, "").toLowerCase();
    if (/^(javascript|vbscript):/.test(compact)) {
      return { ok: false, error: "Güvenli olmayan görsel adresi engellendi" };
    }
    if (/^data:/i.test(value)) {
      if (/^data:image\/(?:png|jpeg|jpg|webp|gif|svg\+xml);base64,[a-z0-9+/=\s]+$/i.test(value)) {
        return { ok: true, value };
      }
      return { ok: false, error: "Yalnız güvenli görsel data URL değerleri kabul edilir" };
    }
    if (/^(https?:\/\/|\/|\{\{IMG_[A-Za-z0-9_-]+\}\})/.test(value)) return { ok: true, value };
    if (/^(?:\.\/|\.\.\/)?[a-z0-9][a-z0-9/_.-]*$/i.test(value)) return { ok: true, value };
    return { ok: false, error: "Geçerli bir görsel adresi girin (https:// veya /)" };
  }

  function splitDesignBlock(rawHtml) {
    const html = String(rawHtml || "");
    const match = DESIGN_BLOCK_RE.exec(html);
    if (!match) return { base: html, designBlock: "" };
    return {
      base: html.slice(0, match.index) + html.slice(match.index + match[0].length),
      designBlock: match[0]
    };
  }

  function joinDesignBlock(baseHtml, designBlock) {
    const base = String(baseHtml || "");
    if (!designBlock) return base;
    const closing = /<\/body\s*>\s*(?:<\/html\s*>)?\s*$/i.exec(base);
    return closing ? base.slice(0, closing.index) + designBlock + base.slice(closing.index) : base + designBlock;
  }

  function injectBlockStyle(rawHtml) {
    const html = String(rawHtml || "");
    if (/data-gm-ve-blocks/i.test(html)) return html;
    const tag = `<style data-gm-ve-blocks="1">\n${BLOCKS_CSS}\n</style>`;
    const headEnd = /<\/head\s*>/i.exec(html);
    if (headEnd) return html.slice(0, headEnd.index) + tag + "\n" + html.slice(headEnd.index);
    const bodyStart = /<body[^>]*>/i.exec(html);
    if (bodyStart) {
      const at = bodyStart.index + bodyStart[0].length;
      return html.slice(0, at) + "\n" + tag + html.slice(at);
    }
    return tag + "\n" + html;
  }

  function cssEscape(value) {
    const s = String(value ?? "");
    if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(s);
    return s.replace(/([^\w-])/g, "\\$1");
  }

  function buildSelector(path) {
    if (!Array.isArray(path) || !path.length) return "";
    return path.map(step => {
      const tag = String(step?.tag || "").toLowerCase();
      if (!/^[a-z][a-z0-9-]*$/.test(tag)) return "";
      if (step.id) return `${tag}#${cssEscape(step.id)}`;
      const classes = Array.isArray(step.classes) ? step.classes.map(c => "." + cssEscape(c)).join("") : "";
      const attr = step.attr?.name && typeof step.attr.value === "string"
        ? `[${cssEscape(step.attr.name)}="${String(step.attr.value).replace(/"/g, '\\"')}"]`
        : "";
      const nth = Number.isSafeInteger(step.index) && step.index > 0 ? `:nth-of-type(${step.index})` : "";
      return tag + classes + attr + nth;
    }).filter(Boolean).join(" > ");
  }

  function tagOf(node) {
    return String(node?.tagName || node?.localName || "").toLowerCase();
  }

  function resolvePathNode(doc, path) {
    if (!doc || !Array.isArray(path) || !path.length) return null;
    if (typeof doc.querySelector === "function") {
      const sel = buildSelector(path);
      if (sel) {
        try {
          const found = doc.querySelector(sel);
          if (found) return found;
        } catch {}
      }
    }
    let node = doc.body;
    for (let i = 0; i < path.length; i++) {
      if (!node) return null;
      const step = path[i];
      if (!step) return null;
      const tag = String(step.tag || "").toLowerCase();
      if (i === 0 && step.id && typeof doc.getElementById === "function") {
        const byId = doc.getElementById(step.id);
        if (byId) { node = byId; continue; }
      }
      if (i === 0 && tag === "body" && !step.id) {
        node = doc.body;
        continue;
      }
      if (step.id && typeof doc.getElementById === "function") {
        const byId = doc.getElementById(step.id);
        if (byId) { node = byId; continue; }
      }
      const children = Array.from(node.children || []);
      const matching = children.filter(el => !tag || tagOf(el) === tag);
      const idx = Math.max(1, Number(step.index || 1)) - 1;
      node = matching[idx] || children[idx] || null;
    }
    return node;
  }

  function findSectionAnchor(node, doc) {
    if (!node || !doc) return null;
    const body = doc.body;
    let cur = node;
    while (cur && cur !== body && cur !== doc.documentElement) {
      const tag = tagOf(cur);
      const parent = cur.parentNode || cur.parentElement;
      if (SECTION_TAGS.has(tag)) return cur;
      if (parent === body || tagOf(parent) === "main") return cur;
      cur = parent;
    }
    return null;
  }

  function defaultParser(html) {
    if (typeof DOMParser === "undefined") return null;
    return new DOMParser().parseFromString(html, "text/html");
  }

  function serializeDoc(doc, hasDoctype) {
    const outer = doc.documentElement.outerHTML;
    return hasDoctype ? "<!doctype html>\n" + outer : outer;
  }

  function stripDuplicateIds(node) {
    if (!node) return;
    if (typeof node.removeAttribute === "function" && node.getAttribute?.("id")) {
      node.removeAttribute("id");
    }
    const descendants = node.querySelectorAll ? Array.from(node.querySelectorAll("[id]")) : [];
    for (const el of descendants) {
      el.removeAttribute?.("id");
    }
  }

  function findVisibleSibling(node, dir) {
    let cur = dir < 0 ? node.previousElementSibling : node.nextElementSibling;
    while (cur) {
      if (!SKIP_SIBLING_TAGS.has(tagOf(cur))) return cur;
      cur = dir < 0 ? cur.previousElementSibling : cur.nextElementSibling;
    }
    return null;
  }

  function visibleChildCount(parent) {
    return Array.from(parent?.children || []).filter(el => !SKIP_SIBLING_TAGS.has(tagOf(el))).length;
  }

  function insertBlockAtPath(rawHtml, path, position, blockId, opts = {}) {
    const pos = position === "before" ? "before" : "after";
    const block = getBlock(blockId);
    if (!block) return { ok: false, error: "Blok bulunamadı" };
    const raw = String(rawHtml || "");
    if (!raw.trim()) return { ok: false, error: "Önizleme belgesi boş" };

    const { base, designBlock } = splitDesignBlock(raw);
    const hasDoctype = /<!doctype\s+html/i.test(base);
    const parseHtml = typeof opts.parseHtml === "function" ? opts.parseHtml : defaultParser;
    const doc = parseHtml ? parseHtml(base) : null;

    if (!doc || !doc.body || !doc.documentElement) {
      const styled = injectBlockStyle(base);
      const closing = /<\/body\s*>\s*(?:<\/html\s*>)?\s*$/i.exec(styled);
      const inserted = closing
        ? styled.slice(0, closing.index) + "\n" + block.html + "\n" + styled.slice(closing.index)
        : styled + "\n" + block.html;
      return {
        ok: true,
        html: joinDesignBlock(inserted, designBlock),
        block: { id: block.id, label: block.label },
        position: pos,
        anchorTag: "body"
      };
    }

    const fragmentDoc = parseHtml(`<!doctype html><html><body>${block.html}</body></html>`);
    const newNode = fragmentDoc?.body?.firstElementChild;
    if (!newNode) return { ok: false, error: "Blok oluşturulamadı" };

    const target = resolvePathNode(doc, path);
    const anchor = target ? findSectionAnchor(target, doc) : null;
    const toInsert = typeof doc.importNode === "function" ? doc.importNode(newNode, true) : newNode;

    let anchorTag = "body";
    if (anchor && anchor.parentNode) {
      anchorTag = tagOf(anchor);
      if (pos === "before") {
        anchor.parentNode.insertBefore(toInsert, anchor);
      } else {
        anchor.parentNode.insertBefore(toInsert, anchor.nextSibling || null);
      }
    } else {
      doc.body.appendChild(toInsert);
    }

    const out = joinDesignBlock(injectBlockStyle(serializeDoc(doc, hasDoctype)), designBlock);
    return {
      ok: true,
      html: out,
      block: { id: block.id, label: block.label },
      position: pos,
      anchorTag
    };
  }

  function mutateElementAtPath(rawHtml, path, action, payload = {}, opts = {}) {
    const raw = String(rawHtml || "");
    if (!raw.trim()) return { ok: false, error: "Önizleme belgesi boş" };
    const { base, designBlock } = splitDesignBlock(raw);
    const hasDoctype = /<!doctype\s+html/i.test(base);
    const parseHtml = typeof opts.parseHtml === "function" ? opts.parseHtml : defaultParser;
    const doc = parseHtml ? parseHtml(base) : null;
    if (!doc || !doc.body || !doc.documentElement) {
      return { ok: false, error: "Bu ortamda HTML ayrıştırıcı bulunamadı" };
    }

    const node = resolvePathNode(doc, path);
    if (!node) return { ok: false, error: "Seçili öğe kaynak kodda bulunamadı" };
    const tag = tagOf(node);
    if (PROTECTED_TAGS.has(tag)) {
      return { ok: false, error: "Bu temel öğe değiştirilemez" };
    }

    const parent = node.parentNode || node.parentElement;
    if (!parent && action !== "set-attr") {
      return { ok: false, error: "Öğe ebeveyni bulunamadı" };
    }

    let label = "Öğe güncellendi";
    if (action === "duplicate") {
      const clone = node.cloneNode(true);
      stripDuplicateIds(clone);
      parent.insertBefore(clone, node.nextSibling || null);
      label = "Öğe çoğaltıldı";
    } else if (action === "move-up") {
      const prev = findVisibleSibling(node, -1);
      if (!prev) return { ok: false, error: "Öğe zaten en üstte" };
      parent.insertBefore(node, prev);
      label = "Yukarı taşındı";
    } else if (action === "move-down") {
      const next = findVisibleSibling(node, 1);
      if (!next) return { ok: false, error: "Öğe zaten en altta" };
      parent.insertBefore(node, next.nextSibling || null);
      label = "Aşağı taşındı";
    } else if (action === "delete") {
      if (parent === doc.body && visibleChildCount(doc.body) <= 1) {
        return { ok: false, error: "Sayfadaki son bölüm silinemez" };
      }
      if (typeof node.remove === "function") node.remove();
      else parent.removeChild(node);
      label = "Öğe silindi";
    } else if (action === "set-attr") {
      const attr = String(payload?.attr || "");
      if (attr === "href") {
        const res = sanitizeHref(payload?.value);
        if (!res.ok) return res;
        node.setAttribute("href", res.value);
        label = "Bağlantı güncellendi";
      } else if (attr === "alt") {
        node.setAttribute("alt", String(payload?.value ?? "").slice(0, 300));
        label = "Alt metin güncellendi";
      } else if (attr === "src") {
        const res = sanitizeImageSrc(payload?.value);
        if (!res.ok) return res;
        node.removeAttribute?.("srcset");
        node.setAttribute("src", res.value);
        label = "Görsel adresi güncellendi";
      } else {
        return { ok: false, error: "Desteklenmeyen özellik" };
      }
    } else {
      return { ok: false, error: "Bilinmeyen düzenleme işlemi" };
    }

    const out = joinDesignBlock(serializeDoc(doc, hasDoctype), designBlock);
    return { ok: true, html: out, action, label };
  }

  return {
    BLOCKS_CSS,
    VISUAL_BLOCKS,
    listBlocks,
    getBlock,
    sanitizeHref,
    sanitizeImageSrc,
    splitDesignBlock,
    joinDesignBlock,
    injectBlockStyle,
    buildSelector,
    resolvePathNode,
    findSectionAnchor,
    insertBlockAtPath,
    mutateElementAtPath
  };
});
