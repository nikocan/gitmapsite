(function (global) {
  "use strict";

  const clip = (value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : "";
  const fold = value => String(value || "").toLocaleLowerCase("tr").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
  const IMAGE_NOUN = /\b(?:gorsel|resim|resm|fotograf)(?:(?:ler|lar)(?:i|ini)?|i|ini)?\b|\b(?:images?|photos?)\b/;
  // Match the server permission boundary. "Tarama yap" is an affirmative
  // request; the Turkish noun ending in -ma does not make it a refusal.
  const NO_WEB = new RegExp([
    /\b(?:acma|girme|bakma|erisme|gezme|baglanma|baglanmadan|kullanma|kullanmadan)\b/.source,
    /\b(?:ziyaret\s+etme(?:den)?|baglanti\s+kurma(?:dan)?)\b/.source,
    /\btarama\b(?!\s+(?:yap|baslat|gerceklestir)\w*)/.source,
    /\b(?:arama|tarama|arastirma)(?:si|sini|yi|ni)?\s+(?:yapma|istemiyorum)\b/.source,
    /\b(?:web|internet)(?:['’]?(?:i|e|ten|den|te|de))?\s+(?:kullanma|kullanmadan|olmadan)\b/.source,
    /\b(?:do\s+not|don['’]?t|without)\s+(?:open|opening|visit|visiting|browse|browsing|search|searching)\b/.source,
  ].join("|"), "i");

  // Preview addresses use the same public-web boundary as research. The server
  // validates DNS and redirects again before fetching any page or image.
  function publicAddress(value) {
    const raw = clip(value, 2001);
    if (!raw || raw.length > 2000 || /\s/.test(raw)) return "";
    try {
      const url = new URL(/^[a-z][a-z+.-]*:\/\//i.test(raw) ? raw : "https://" + raw);
      const host = url.hostname.replace(/\.$/, "").toLowerCase();
      if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return "";
      if (!host.includes(".") || /(?:^|\.)(?:localhost|local|internal|test|invalid|onion)$/.test(host)) return "";
      if (/^[\d.]+$/.test(host) || host.includes(":")) return "";
      if (!/\.[a-z]{2,24}$/i.test(host)) return "";
      return url.href;
    } catch { return ""; }
  }

  function findAddress(text) {
    const visible = String(text || "").replace(/```[\s\S]*?```|`[^`]*`/g, " ");
    const candidates = visible.match(/https?:\/\/[^\s<>"'’]+|(?:www\.)?(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}(?:\/[^\s<>"'’]*)?/gi) || [];
    for (const candidate of candidates) {
      const index = visible.indexOf(candidate);
      if (index > 0 && /[@\w.-]/.test(visible[index - 1])) continue;
      const raw = candidate.replace(/[)\]},.!?;:]+$/, "");
      if (!raw.includes("/") && !/^https?:|^www\./i.test(raw) && /\.(?:[cm]?js|jsx|tsx?|css|json|md|html|txt|sql|sh|py|png|jpe?g|webp|gif|svg)$/i.test(raw)) continue;
      const address = publicAddress(raw);
      if (address) return address;
    }
    return "";
  }

  // An explicit research command or search field already supplies the action.
  // Conversation intent still requires a search verb below.
  function isImageSearchQuery(value) {
    return IMAGE_NOUN.test(fold(clip(value, 8000)).replace(/['’]/g, ""));
  }

  function detectIntent(value) {
    const text = clip(value, 8000);
    if (!text) return null;
    const plain = fold(text).replace(/['’]/g, "");
    if (NO_WEB.test(plain)) return null;
    const url = findAddress(text);
    const directImage = !!url && /\.(?:png|jpe?g|webp|gif|avif)$/i.test(new URL(url).pathname);
    const slashSearch = /^\/(?:arastir|ara|search)\s/.test(plain);
    const explicitWebLocative = /\b(?:web(?:de|den|te|ten|\s+uzerinden?)|internet(?:te|ten|de|den|\s+uzerinden?)|google(?:da|dan|de|den)?|bing(?:de|den)?)\b/.test(plain);
    const withoutSearchPhrase = plain.replace(/\b(?:arama|arastirma|tarama)(?:si|sini|yi|ni)?\s+(?:yap|baslat|gerceklestir)\w*/g, " ");
    const changes = /\b(?:olustur|uret|tasarla|kodla|uygula|degistir|gelistir|duzelt|ekle|yap|kur|hazirla|build|create|implement)\b/.test(withoutSearchPhrase);
    const imageVerb = /\b(?:ara|arastir|bul|goster|search|find|show)\b/.test(plain);
    const image = isImageSearchQuery(text) && imageVerb && (!changes || explicitWebLocative || slashSearch);
    const searchLocativeMatch = explicitWebLocative
      && /\b(?:ara|arastir|tara|bul|(?:arama|arastirma|tarama)(?:si|sini|yi|ni)?\s+(?:yap|baslat|gerceklestir)\w*|search|find)\b/.test(plain);
    const searchBeforeTarget = !changes && (
      /\b(?:ara|arastir|tara|bul|search|find)\b.*\b(?:web|internet|site(?:ler|leri|si|lerini)?)\b/.test(plain)
      || /\bsite(?:ler|leri|si|lerini)\b.*\b(?:ara|arastir|tara|bul)\b/.test(plain)
    );
    const siteQuestion = /\b(?:nasil bir (?:web )?site|sitesini incele)\b/.test(plain);
    const search = searchLocativeMatch || searchBeforeTarget || siteQuestion || slashSearch;
    if (!url && !image && !search) return null;
    if (changes && !url && !slashSearch && !explicitWebLocative) return null;
    const inspectOnly = !changes;
    const wantComponents = /\b(?:bilesen|component|kart|navbar|hero|buton|menu|form|tablo|bolum|section)\w*/i.test(plain);
    const wantImages = IMAGE_NOUN.test(plain) || /\b(?:logo|ikon|icon|medya|media)\w*/i.test(plain);
    const wantDesign = /\b(?:tasarim|duzen|layout|renk|palet|font|tipografi|stil|tema|dna|benzer|ilham|gorunum)\w*/i.test(plain);
    const wantAll = /\b(?:her\s*sey|hepsi|tamami|komple|birebir|kopyala|klon|tum)\w*/i.test(plain);
    const captureNeeds = {
      components: wantComponents || wantAll,
      images: wantImages || wantAll || image || directImage,
      design: wantDesign || wantAll || (!!url && changes),
      full: wantAll
    };
    return { kind: image || directImage ? "images" : url ? "page" : "search", query: directImage ? url : text.slice(0, 500), ...(url ? { url } : {}), inspectOnly, captureNeeds, autoOpenPanel: !!(url || inspectOnly) };
  }

  function normalizeResearch(value) {
    if (!value || typeof value !== "object") return null;
    const query = clip(value.query, 500);
    const url = publicAddress(value.url || value.page?.url);
    const seen = new Set(), sources = [];
    for (const source of (Array.isArray(value.sources) ? value.sources : Array.isArray(value.results) ? value.results : []).slice(0, 24)) {
      const address = publicAddress(source?.url);
      if (!address || seen.has(address)) continue;
      seen.add(address);
      const item = { url: address, title: clip(source.title, 180) || new URL(address).hostname, snippet: clip(source.snippet || source.description, 500) };
      // Keep metadata attached to its own source; a neighboring result's image is never a fallback.
      const imageUrl = [source.imageUrl, source.image, source.thumbnail].map(publicAddress).find(value => value.startsWith("https://"));
      const faviconUrl = publicAddress(source.faviconUrl), discussionUrl = publicAddress(source.discussionUrl);
      if (imageUrl) item.imageUrl = imageUrl;
      if (faviconUrl.startsWith("https://")) item.faviconUrl = faviconUrl;
      if (discussionUrl) item.discussionUrl = discussionUrl;
      const siteName = clip(source.siteName, 100), imageAlt = clip(source.imageAlt, 240);
      if (siteName) item.siteName = siteName;
      if (imageUrl && imageAlt) item.imageAlt = imageAlt;
      if (typeof source.publishedAt === "string" && source.publishedAt.length <= 100 && Number.isFinite(Date.parse(source.publishedAt))) {
        item.publishedAt = new Date(source.publishedAt).toISOString();
      }
      sources.push(item);
      if (sources.length === 8) break;
    }
    const images = [], seenImages = new Set();
    for (const item of (Array.isArray(value.images) ? value.images : []).slice(0, 24)) {
      const imageUrl = publicAddress(item?.url || item?.imageUrl);
      if (!imageUrl || seenImages.has(imageUrl)) continue;
      seenImages.add(imageUrl);
      images.push({ url: imageUrl, sourceUrl: publicAddress(item.sourceUrl), thumbnail: publicAddress(item.thumbnail), title: clip(item.title, 180) || "Web görseli",
        ...(item.license ? { license: clip(item.license, 120) } : {}), ...(item.credit ? { credit: clip(item.credit, 180) } : {}) });
      if (images.length === 12) break;
    }
    const pages = [], seenPages = new Set();
    for (const p of (Array.isArray(value.pages) ? value.pages : []).slice(0, 6)) {
      const pUrl = publicAddress(p?.url);
      if (!pUrl || seenPages.has(pUrl)) continue;
      seenPages.add(pUrl);
      pages.push({
        url: pUrl,
        title: clip(p.title, 160) || new URL(pUrl).hostname,
        description: clip(p.description, 420),
        sections: (Array.isArray(p.sections) ? p.sections : []).slice(0, 6).map(s => ({ heading: clip(s?.heading, 100), text: clip(s?.text, 320) })).filter(s => s.heading || s.text),
        palette: (Array.isArray(p.palette) ? p.palette : []).slice(0, 6).map(c => clip(c, 24)).filter(Boolean),
        fonts: (Array.isArray(p.fonts) ? p.fonts : []).slice(0, 3).map(f => clip(f, 80)).filter(Boolean)
      });
    }
    if (!query && !url && !sources.length && !images.length) return null;
    const kind = ["page", "search", "images"].includes(value.kind) ? value.kind : images.length ? "images" : url ? "page" : "search";
    return { query, kind, url, sources, images, provider: clip(value.provider, 80), error: clip(value.error, 600), warning: clip(value.warning, 600),
      ...(Number.isInteger(value.status) ? { status: value.status } : typeof value.status === "string" ? { status: clip(value.status, 80) } : {}), requestId: clip(value.requestId, 120),
      ...(value.page && publicAddress(value.page.url) ? { page: value.page } : {}),
      ...(pages.length ? { pages } : {}) };
  }

  function resultKey(value) {
    return value.requestId || JSON.stringify([value.kind, value.url, value.query, value.sources.map(item => item.url), value.images.map(item => item.url), value.error, value.warning, value.status]);
  }

  global.GitmappStudioWeb = { publicAddress, findAddress, isImageSearchQuery, detectIntent, normalizeResearch, resultKey };
})(window);
