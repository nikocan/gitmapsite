// Büyük HTML dosyalarını (ör. Canlı Web Explorer'dan yakalanan tasarımlar) seçilen dil modelinin
// bağlam bütçesine göre kayıpsız yer tutucularla (placeholder) özetler ve model yanıtından sonra
// orijinal blokları birebir geri doldurur. Harici bağımlılık yok.

export function modelHtmlBudget(model = "", mode = "build") {
  const id = String(model || "").toLowerCase();
  const readOnly = mode === "plan" || mode === "chat";
  // Gemini 2.5 / 3+ ailesi 1M+ token bağlama sahip
  if (/gemini-(?:2\.[5-9]|[3-9])|google\/gemini/i.test(id)) {
    return readOnly ? 140_000 : 320_000;
  }
  // Claude, GPT-5/6+, o-serisi, Kimi, Grok: geniş bağlamlı (200K–400K+) modeller
  if (/claude|anthropic|gpt-[5-9]|\bo[134](?:[-.]|$)|kimi|moonshot|grok/i.test(id)) {
    return readOnly ? 90_000 : 180_000;
  }
  // DeepSeek, Qwen, Mistral, Llama, LM Studio ve diğer modeller (64K–128K)
  return readOnly ? 60_000 : 100_000;
}

function replaceAllLiteral(haystack, needle, replacement) {
  if (!needle || !haystack.includes(needle)) return haystack;
  return haystack.split(needle).join(replacement);
}

function snapCutStart(str, idx, window = 600) {
  if (idx <= 0) return 0;
  const from = Math.max(0, idx - window);
  const slice = str.slice(from, idx);
  const nl = slice.lastIndexOf("\n");
  if (nl >= 0) return from + nl + 1;
  const tag = slice.lastIndexOf(">");
  if (tag >= 0) return from + tag + 1;
  return idx;
}

function snapCutEnd(str, idx, window = 600) {
  if (idx >= str.length) return str.length;
  const to = Math.min(str.length, idx + window);
  const slice = str.slice(idx, to);
  const nl = slice.indexOf("\n");
  if (nl >= 0) return idx + nl;
  const tag = slice.indexOf("<");
  if (tag >= 0) return idx + tag;
  return idx;
}

function findFocusOffset(body, prompt, target) {
  const candidates = [];
  if (target?.snippet) {
    const clean = String(target.snippet).trim();
    if (clean.length >= 12) candidates.push(clean.slice(0, 80));
  }
  if (target?.selector) {
    const idMatch = String(target.selector).match(/#([a-zA-Z0-9_-]{3,})/);
    if (idMatch) candidates.push(`id="${idMatch[1]}"`, `id='${idMatch[1]}'`);
    const clsMatch = String(target.selector).match(/\.([a-zA-Z0-9_-]{4,})/);
    if (clsMatch) candidates.push(clsMatch[1]);
  }
  if (target?.label && String(target.label).trim().length >= 4) {
    candidates.push(String(target.label).trim().slice(0, 48));
  }
  const lower = body.toLowerCase();
  for (const needle of candidates) {
    const i = lower.indexOf(needle.toLowerCase());
    if (i >= 0) return i;
  }
  if (prompt) {
    const words = String(prompt)
      .toLowerCase()
      .match(/[a-zçğıöşü0-9_-]{5,}/gi) || [];
    const stop = new Set(["lütfen", "tasarım", "sayfa", "bölüm", "değiştir", "düzelt", "yap", "ekle", "kaldır", "renk", "yazı", "boşluk", "başlık", "önizleme", "mobil", "ekran", "mevcut"]);
    for (const w of words) {
      if (stop.has(w)) continue;
      const i = lower.indexOf(w);
      if (i >= 0) return i;
    }
  }
  return -1;
}

export function extractSectionOutline(rawHtml) {
  const body = (String(rawHtml || "").match(/<body\b[^>]*>([\s\S]*)<\/body>/i) || [, String(rawHtml || "")])[1];
  const items = [];
  const tagRe = /<(header|nav|main|section|article|aside|footer|form)\b([^>]*)>([\s\S]{0,6000}?)(?=<(?:header|nav|section|article|footer)\b|<\/body>|$)/gi;
  let m;
  while ((m = tagRe.exec(body)) && items.length < 80) {
    const tag = m[1].toLowerCase();
    const attrStr = m[2] || "";
    const slice = m[3] || "";
    const id = (attrStr.match(/\bid\s*=\s*["']([^"']{1,48})["']/i) || [])[1] || "";
    const cls = ((attrStr.match(/\bclass\s*=\s*["']([^"']{1,64})["']/i) || [])[1] || "").split(/\s+/).filter(Boolean)[0] || "";
    const heading = ((slice.match(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/i) || [])[1] || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 64);
    const textSample = slice
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 84);
    const label = heading || textSample || id || cls || tag;
    if (!label) continue;
    items.push(`${items.length + 1}. <${tag}${id ? "#" + id : cls ? "." + cls : ""}> ${label}`);
  }
  return items.length > 36 ? [...items.slice(0, 28), ...items.slice(-8)] : items;
}

export function prepareHtmlForModel(html, { model = "", mode = "build", prompt = "", target = null, maxChars = 0 } = {}) {
  const raw = typeof html === "string" ? html : "";
  const budget = maxChars > 0 ? maxChars : modelHtmlBudget(model, mode);
  if (!raw || raw.length <= budget) {
    return {
      html: raw,
      compacted: false,
      originalLength: raw.length,
      sentLength: raw.length,
      budget,
      placeholders: new Map(),
      outline: [],
      note: "",
      stats: { blobs: 0, data: 0, svgs: 0, styles: 0, scripts: 0, chunks: 0 },
    };
  }

  const placeholders = new Map();
  const stats = { blobs: 0, data: 0, svgs: 0, styles: 0, scripts: 0, chunks: 0 };
  const outline = extractSectionOutline(raw);
  let seq = 0;
  const stash = (kind, original, wrapLeft = "{{", wrapRight = "}}") => {
    const token = `${wrapLeft}GM_${kind}_${++seq}${wrapRight}`;
    placeholders.set(token, original);
    return token;
  };

  let work = raw;

  // 1) Büyük base64 data URI'leri yer tutucuya al (görsel/font verisi model bağlamını hızla doldurur)
  work = work.replace(/data:[a-z0-9.+-]+\/[a-z0-9.+-]+(?:;[a-z0-9.=+-]+)*;base64,[A-Za-z0-9+/=\s]{256,}/gi, (m) => {
    stats.blobs++;
    return stash("BLOB", m, "{{", "}}");
  });

  // 2) Büyük JSON / LD+JSON / hidrasyon veri betiklerini sakla
  if (work.length > budget) {
    work = work.replace(
      /(<script\b[^>]*\btype\s*=\s*["']application\/(?:ld\+)?json["'][^>]*>)([\s\S]*?)(<\/script>)/gi,
      (m, open, inner, close) => {
        if (inner.length < 800) return m;
        stats.data++;
        return `${open}${stash("DATA", inner, "/*{{", "}}*/")}${close}`;
      }
    );
  }

  // 3) Uzun HTML yorumlarını sıkıştır (ÖZET veya GM yer tutucularına dokunma)
  if (work.length > budget) {
    work = work.replace(/<!--([\s\S]*?)-->/g, (m, inner) => {
      if (inner.length < 120 || /^\s*ÖZET:|GM_[A-Z]+_\d+/.test(inner)) return m;
      return "";
    });
  }

  // 4) Büyük SVG içeriklerini sakla (<svg ...> etiketi ve öznitelikleri görünür kalır)
  if (work.length > budget) {
    work = work.replace(/(<svg\b[^>]*>)([\s\S]*?)(<\/svg>)/gi, (m, open, inner, close) => {
      if (inner.length < 1000) return m;
      stats.svgs++;
      return `${open}${stash("SVG", inner, "<!--{{", "}}-->")}${close}`;
    });
  }

  // 5) Büyük <style> bloklarını (özellikle web'den yakalanan gömülü CSS'leri) kısalt:
  //    başlangıçtaki :root / ilk kurallar görünür kalır, geri kalanı kayıpsız yer tutucuda saklanır
  if (work.length > budget) {
    const keepCss = mode === "plan" || mode === "chat" ? 600 : 1800;
    work = work.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (m, open, css, close) => {
      if (css.length <= keepCss + 1200) return m;
      // data-gm-dna-tokens ve tema override gibi küçük/kritik stillere dokunma
      if (/data-gm-(?:dna-tokens|theme-override)/i.test(open) && css.length < 6000) return m;
      const cut = snapCutStart(css, keepCss, 300);
      const head = css.slice(0, cut);
      const tail = css.slice(cut);
      if (tail.length < 600) return m;
      stats.styles++;
      return `${open}${head}${stash("STYLE", tail, "/*{{", "}}*/")}${close}`;
    });
  }

  // 6) Büyük <script> gövdelerini tek parça olarak kayıpsız sakla (küçültülmüş JS sözdizimini bölmeden)
  if (work.length > budget) {
    work = work.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (m, open, js, close) => {
      if (js.length <= 2400 || /GM_DATA_\d+/.test(js)) return m;
      stats.scripts++;
      return `${open}${stash("SCRIPT", js, "/*{{", "}}*/")}${close}`;
    });
  }

  // 6b) <body> bölümlerini kesmemek için orta boy satır içi SVG ikon yollarını da yer tutucuya al
  if (work.length > budget) {
    work = work.replace(/(<svg\b[^>]*>)([\s\S]*?)(<\/svg>)/gi, (m, open, inner, close) => {
      if (inner.length < 260 || /GM_SVG_\d+/.test(inner)) return m;
      stats.svgs++;
      return `${open}${stash("SVG", inner, "<!--{{", "}}-->")}${close}`;
    });
  }

  // 7) Hâlâ bütçeyi aşıyorsa <body> içindeki dokunulmayan orta gövdeyi kayıpsız dilimle
  if (work.length > budget) {
    const bodyOpen = work.match(/<body\b[^>]*>/i);
    const bodyCloseIdx = work.search(/<\/body>/i);
    if (bodyOpen && bodyCloseIdx > bodyOpen.index + bodyOpen[0].length) {
      const bStart = bodyOpen.index + bodyOpen[0].length;
      const before = work.slice(0, bStart);
      const body = work.slice(bStart, bodyCloseIdx);
      const after = work.slice(bodyCloseIdx);
      const availableForBody = Math.max(4000, budget - before.length - after.length - 400);

      if (body.length > availableForBody) {
        const fullPageIntent = /uygulamaya\s*çevir|web\s*sayfasına|sonuna\s*kadar|baştan\s*sona|tüm\s*sayfa|tamamını/i.test(String(prompt || ""));
        const focus = fullPageIntent ? Math.floor(body.length * 0.5) : findFocusOffset(body, prompt, target);
        const headSpan = Math.floor(availableForBody * (focus > 0 ? 0.38 : 0.62));
        const tailSpan = Math.floor(availableForBody * (fullPageIntent ? 0.28 : 0.22));
        const focusSpan = focus > 0 ? Math.floor(availableForBody * (fullPageIntent ? 0.34 : 0.32)) : 0;

        const hEnd = snapCutStart(body, Math.min(headSpan, body.length), 500);
        const tStart = snapCutEnd(body, Math.max(hEnd, body.length - tailSpan), 500);

        if (focus > hEnd + 400 && focus < tStart - 400 && focusSpan >= 1200) {
          const fStart = snapCutEnd(body, Math.max(hEnd, focus - Math.floor(focusSpan / 2)), 400);
          const fEnd = snapCutStart(body, Math.min(tStart, fStart + focusSpan), 400);
          const mid1 = body.slice(hEnd, fStart);
          const mid2 = body.slice(fEnd, tStart);
          let nextBody = body.slice(0, hEnd);
          if (mid1.length > 200) {
            stats.chunks++;
            nextBody += stash("CHUNK", mid1, "<!--{{", "}}-->");
          } else {
            nextBody += mid1;
          }
          nextBody += body.slice(fStart, fEnd);
          if (mid2.length > 200) {
            stats.chunks++;
            nextBody += stash("CHUNK", mid2, "<!--{{", "}}-->");
          } else {
            nextBody += mid2;
          }
          nextBody += body.slice(tStart);
          work = before + nextBody + after;
        } else if (tStart > hEnd + 200) {
          const mid = body.slice(hEnd, tStart);
          stats.chunks++;
          work = `${before}${body.slice(0, hEnd)}${stash("CHUNK", mid, "<!--{{", "}}-->")}${body.slice(tStart)}${after}`;
        }
      }
    }
  }

  // 8) Son güvenlik kalkanı: <head> bile çok büyükse veya <body> etiketi yoksa orta kısmı kayıpsız kes
  if (work.length > budget) {
    const keepHead = Math.max(2000, Math.floor(budget * 0.65));
    const keepTail = Math.max(1000, Math.floor(budget * 0.25));
    if (work.length > keepHead + keepTail + 200) {
      const a = snapCutStart(work, keepHead, 400);
      const b = snapCutEnd(work, work.length - keepTail, 400);
      if (b > a + 200) {
        const mid = work.slice(a, b);
        stats.chunks++;
        work = `${work.slice(0, a)}${stash("CHUNK", mid, "<!--{{", "}}-->")}${work.slice(b)}`;
      }
    }
  }

  const outlineNote = outline.length
    ? `\n- SAYFA BAŞTAN SONA BÖLÜM HARİTASI (${outline.length} bölüm — üstten en alt footer'a kadar): ${outline.join(" | ")}. Kullanıcı sayfayı uygulamaya veya web sayfasına çevirmek / baştan sona tasarlamak istediğinde bu bölüm akışını sayfanın sonuna kadar eksiksiz kapsa.`
    : "";

  const note =
    `\n- BÜYÜK DOSYA ÖZETİ: Mevcut HTML dosyası (~${Math.round(raw.length / 1000)} KB) modelin bağlam sınırına sığması için sunucuda kayıpsız yer tutucularla (~${Math.round(work.length / 1000)} KB) kısaltıldı (${placeholders.size} korunan blok: {{GM_BLOB_*}}, /*{{GM_STYLE_*}}*/, <!--{{GM_SVG_*}}-->, /*{{GM_SCRIPT_*}}*/, /*{{GM_DATA_*}}*/, <!--{{GM_CHUNK_*}}-->). ` +
    `Bu yer tutucular yanıtın uygulandığında orijinal içerikle birebir geri doldurulur. Kısmi düzenlemede yer tutucuları SİLME ve değiştirme; ` +
    `değişiklikleri görünür HTML/CSS üzerinde <<<ARA ... === ... >>>YAZ bloklarıyla yap veya </head> öncesine yeni <style> bloğu ekle. ` +
    `Eğer istek tüm tasarımı baştan sona uygulamaya ya da yeni bir web sayfasına dönüştürmeyi gerektiriyorsa <!DOCTYPE html> ile tam çalışan yeni belge döndürebilirsin.` +
    outlineNote;

  return {
    html: work,
    compacted: true,
    originalLength: raw.length,
    sentLength: work.length,
    budget,
    placeholders,
    outline,
    note,
    stats,
  };
}

export function restoreHtmlPlaceholders(html, placeholders) {
  if (!html || !placeholders || placeholders.size === 0) return html;
  // Ters sırada geri yükle: dış CHUNK blokları açılınca içlerindeki STYLE/SVG/BLOB yer tutucuları da birebir geri gelir
  const entries = [...placeholders.entries()].reverse();
  let out = html;
  for (const [token, original] of entries) {
    out = replaceAllLiteral(out, token, original);
  }
  return out;
}
