import { attrs, decode, makeFetcher, sniff } from "./depo.mjs";
import { parseFeedMedia } from "./feed-media.mjs";

const MAX_RESPONSE_BYTES = 700_000;
const UA = "Gitmapp-WebResearch/1.1 (https://gitmapp.com)";
const clean = (value, length) => decode(String(value || "").replace(/<[^>]*>/g, " "))
  .replace(/\s+/g, " ").trim().slice(0, length);
const failure = (code, message) => Object.assign(new Error(message), { code, status: code });
const checkedQuery = value => {
  const query = typeof value === "string" ? value.trim() : "";
  if (query.length < 2 || query.length > 500 || query.split(/\s+/).length > 75) {
    throw failure(400, "2–500 karakter ve en fazla 75 kelimelik bir arama sorgusu yaz.");
  }
  return query;
};
const isAddressQuery = query => !/^(?:site|filetype|intitle|inurl|intext):/i.test(query) && !/\s/.test(query)
  && (/^[a-z][a-z0-9+.-]*:/i.test(query) || /^(?:www\.)?[^/@]+\.[^/@]+(?:\/.*)?$/i.test(query));

// Provider responses are untrusted and bounded before parsing, including decompressed bodies.
async function responseText(response, limit = MAX_RESPONSE_BYTES) {
  if (Number(response.headers?.get("content-length")) > limit) throw failure(502, "Arama yanıtı boyut sınırını aştı.");
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw failure(502, "Arama yanıtı boyut sınırını aştı.");
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks).toString("utf8");
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

async function request(url, { fetcher, signal, key, json = true }) {
  signal?.throwIfAborted();
  const response = await fetcher(url, {
    signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(7000)]),
    redirect: "error",
    headers: { Accept: json ? "application/json" : "text/html", "User-Agent": UA,
      ...(key ? { "X-Subscription-Token": key } : {}) },
  });
  if (!response.ok) throw failure(response.status === 429 ? 429 : 502, "Arama sağlayıcısı şu anda yanıt veremiyor. Yeniden dene.");
  const text = await responseText(response);
  if (!json) return text;
  try { return JSON.parse(text); }
  catch { throw failure(502, "Arama sağlayıcısının yanıtı okunamadı. Yeniden dene."); }
}

function sourcesFrom(items, publicUrl) {
  const sources = [], seen = new Set();
  for (const item of items.slice(0, 30)) {
    const url = publicUrl(item?.url);
    const title = clean(item?.title, 180);
    if (!url || !title || seen.has(url.href)) continue;
    seen.add(url.href);
    const asset = value => {
      const checked = typeof value === "string" ? publicUrl(value, url.href) : null;
      return checked?.protocol === "https:" ? checked.href : "";
    };
    // Preserve supplied provider media; never manufacture a cover or fetch each result again.
    const imageUrl = asset(item.thumbnail?.src) || asset(item.thumbnail?.original);
    const profileUrl = publicUrl(item.profile?.url);
    const sameSiteProfile = profileUrl?.hostname.replace(/^www\./i, "") === url.hostname.replace(/^www\./i, "")
      && profileUrl?.pathname === "/";
    const faviconUrl = asset(item.meta_url?.favicon) || (sameSiteProfile ? asset(item.profile?.img) : "");
    const suppliedName = item.site_name ?? item.siteName ?? (sameSiteProfile ? item.profile?.name : "");
    const siteName = typeof suppliedName === "string" ? clean(suppliedName, 100) : "";
    sources.push({ url: url.href, title, snippet: clean(item.snippet ?? item.description, 320),
      ...(imageUrl ? { imageUrl } : {}), ...(faviconUrl ? { faviconUrl } : {}), ...(siteName ? { siteName } : {}),
    });
    if (sources.length === 6) break;
  }
  return sources;
}

function imagesFrom(items, publicUrl) {
  const images = [], seen = new Set();
  for (const item of items.slice(0, 40)) {
    const url = publicUrl(item?.url), source = publicUrl(item?.sourceUrl);
    if (!url || !source || seen.has(url.href)) continue;
    seen.add(url.href);
    const thumb = publicUrl(item.thumbnail);
    images.push({ url: url.href, sourceUrl: source.href,
      title: clean(item.title, 180) || source.hostname,
      thumbnail: thumb?.href || url.href,
      ...(item.license ? { license: clean(item.license, 120) } : {}),
      ...(item.credit ? { credit: clean(item.credit, 180) } : {}),
    });
    if (images.length === 12) break;
  }
  return images;
}

function imageResult(provider, images) {
  return { provider, sources: images.slice(0, 6).map(image => ({
    url: image.sourceUrl, title: image.title, snippet: image.license || "Görsel kaynağı", image: image.url,
  })), images };
}

async function brave(query, options) {
  const imageSearch = options.type === "images";
  const url = new URL(`https://api.search.brave.com/res/v1/${imageSearch ? "images" : "web"}/search`);
  url.search = new URLSearchParams({ q: query, country: "ALL", search_lang: "tr", count: imageSearch ? "12" : "6",
    ...(imageSearch ? { safesearch: "strict" } : { text_decorations: "false", result_filter: "web" }) });
  const data = await request(url, { ...options, key: options.braveKey });
  const results = imageSearch ? data?.results : data?.web?.results ?? [];
  const valid = imageSearch ? Array.isArray(data?.results)
    : Array.isArray(data?.web?.results) || data?.type === "search" && data?.query && !data?.web;
  if (!valid || !Array.isArray(results) || data.error) throw failure(502, "Arama sağlayıcısının yanıtı okunamadı. Yeniden dene.");
  if (imageSearch) return imageResult("Brave Images", imagesFrom(results.map(item => ({
    url: item?.properties?.url, sourceUrl: item?.url, title: item?.title, thumbnail: item?.thumbnail?.src,
  })), options.publicUrl));
  return { provider: "Brave Search", sources: sourcesFrom(results, options.publicUrl) };
}

// DuckDuckGo's documented HTML search is a real web index, not an encyclopedia substitute.
// A challenge or changed HTML is reported as unavailable; it is never treated as an empty success.
async function duckDuckGo(query, options) {
  const url = new URL("https://html.duckduckgo.com/html/");
  url.search = new URLSearchParams({ q: query, kl: "tr-tr" });
  const text = await request(url, { ...options, json: false });
  const items = [];
  const links = [...text.matchAll(/<a\b[^>]*>[\s\S]*?<\/a\s*>/gi)];
  for (const match of links) {
    const a = attrs(match[0].slice(0, match[0].indexOf(">") + 1));
    if (!/(?:^|\s)result__a(?:\s|$)/.test(a.class || "")) continue;
    let link;
    try {
      link = new URL(a.href, url);
      if (/(?:^|\.)duckduckgo\.com$/i.test(link.hostname) && link.searchParams.has("uddg")) link = new URL(link.searchParams.get("uddg"));
    } catch { continue; }
    let tail = text.slice(match.index + match[0].length, match.index + match[0].length + 5000);
    const nextResult = tail.search(/<a\b[^>]*class=["'][^"']*\bresult__a\b/i);
    if (nextResult !== -1) tail = tail.slice(0, nextResult);
    const snippet = tail.match(/<(?:a|div|span)\b[^>]*class=["'][^"']*\bresult__snippet\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:a|div|span)\s*>/i)?.[1] || "";
    items.push({ url: link.href, title: match[0], snippet });
    if (items.length === 20) break;
  }
  if (!items.length && !/no-results|no results (?:found|for)|sonuç bulunamadı/i.test(text)) {
    throw failure(502, "Web araması şu anda sonuç döndüremiyor. Bir site adresiyle yeniden deneyebilirsin.");
  }
  return { provider: "DuckDuckGo", sources: sourcesFrom(items, options.publicUrl) };
}

// The unauthenticated image fallback is explicit about its Commons-only coverage.
async function commons(query, options) {
  // Commons treats the media label as a required content term. Keep the user's
  // query intact outside this provider, but search its actual subject here.
  const words = query.split(/\s+/);
  const normalized = words.map(word => word.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/[.!?,;:]+$/, ""));
  const mediaWord = /^(?:gorsel(?:i|ler|leri|lerini)?|resim(?:ler|leri|lerini)?|resm(?:i|ini)|fotograf(?:i|lar|lari|larini)?|images?|photos?)$/;
  const requestSuffix = /^(?:(?:ara(?:r|yabilir)?|goster(?:ir|ebilir)?|bul(?:ur|abilir)?)(?: misin(?:iz)?)?(?: lutfen)?|lutfen)?$/;
  let subject = query;
  // Only remove a final media label followed by at most three request words.
  // A leading subject such as "ara" must not itself be treated as a command.
  for (let index = Math.max(1, words.length - 4); index < words.length; index++) {
    if (mediaWord.test(normalized[index]) && requestSuffix.test(normalized.slice(index + 1).join(" "))) {
      subject = words.slice(0, index).join(" ");
      break;
    }
  }
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.search = new URLSearchParams({ action: "query", generator: "search", gsrsearch: subject, gsrnamespace: "6", gsrlimit: "12",
    prop: "imageinfo", iiprop: "url|mime|extmetadata", iiurlwidth: "600", format: "json" });
  const data = await request(url, options);
  if (data?.error || !data || typeof data !== "object" || (!data.query && !Object.hasOwn(data, "batchcomplete"))) {
    throw failure(502, "Görsel aramasının yanıtı okunamadı. Yeniden dene.");
  }
  const pages = Object.values(data.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
  const images = imagesFrom(pages.flatMap(page => {
    const item = page?.imageinfo?.[0];
    if (!item || !/^image\/(?:jpeg|png|webp|gif)$/.test(item.mime || "")) return [];
    return [{ url: item.url, sourceUrl: item.descriptionurl, thumbnail: item.thumburl,
      title: String(page.title || "").replace(/^File:/, ""),
      license: item.extmetadata?.LicenseShortName?.value, credit: item.extmetadata?.Artist?.value }];
  }), options.publicUrl);
  return imageResult("Wikimedia Commons", images);
}

function publicFetcher(publicUrl) {
  return makeFetcher({
    isPrivate: address => !publicUrl(`https://${address.includes(":") ? `[${address}]` : address}/`),
    validateUrl(url) {
      if (!publicUrl(url.href)) throw Object.assign(new Error("Geçersiz web yönlendirmesi"), { code: "EPRIVATE" });
    },
  });
}

async function directPage(target, options) {
  const get = options.get || publicFetcher(options.publicUrl);
  const response = await get(target, { max: MAX_RESPONSE_BYTES, truncate: true, accept: "text/html,application/xhtml+xml,image/png,image/jpeg,image/webp,image/gif", signal: options.signal });
  if (!options.publicUrl(response.url)) throw failure(400, "Bu adres herkese açık web aramasında açılamaz.");
  if (response.status >= 200 && response.status < 300 && /^image\/(?:png|jpeg|webp|gif)$/.test(response.type || "")) {
    const image = sniff(response.buf);
    if (!image || image.mime !== response.type || !image.w || !image.h) throw failure(422, "Görsel adresi doğrulanamadı.");
    const name = new URL(response.url).pathname.split("/").pop() || "Web görseli";
    return imageResult("Doğrudan görsel", imagesFrom([{ url: response.url, sourceUrl: response.url, title: name }], options.publicUrl));
  }
  if (response.status < 200 || response.status >= 300 || !/^(?:text\/html|application\/xhtml\+xml)$/.test(response.type || "")) {
    throw failure(422, "Bu adreste okunabilir bir web sayfası bulunamadı.");
  }
  const raw = response.buf.toString("utf8");
  const media = parseFeedMedia(raw, response.url);
  const title = media.pageTitle || clean(raw.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1], 180) || target.hostname;
  const metas = [...raw.matchAll(/<meta\b[^>]*>/gi)].map(m => attrs(m[0]));
  const description = metas.find(m => /^(?:description|og:description)$/i.test(m.name || m.property || ""))?.content;
  const body = raw.replace(/<(script|style|noscript|template|svg|head)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, " ");
  const text = clean(body, 5000);
  const images = imagesFrom([
    ...metas.filter(m => /^(?:og:image|twitter:image)$/i.test(m.property || m.name || "")).map(m => ({ src: m.content, alt: title })),
    ...[...body.matchAll(/<img\b[^>]*>/gi)].slice(0, 30).map(m => attrs(m[0])),
  ].map(image => ({ url: options.publicUrl(image.src, response.url)?.href, sourceUrl: response.url, title: image.alt || title })), options.publicUrl);
  return { provider: "Doğrudan web", sources: [{ url: response.url, title, snippet: clean(description || text, 320),
    siteName: media.siteName, faviconUrl: media.faviconUrl, imageUrl: media.imageUrl, imageAlt: media.imageAlt, publishedAt: media.publishedAt }],
    page: { url: response.url, title, text }, ...(images.length ? { images } : {}) };
}

/** Reusable, provider-independent research. No conversation history or credentials leave this function. */
export async function searchWeb(value, { publicUrl, braveKey = process.env.BRAVE_SEARCH_API_KEY, fetcher = fetch, signal, type = "web", get } = {}) {
  const query = checkedQuery(value);
  if (typeof publicUrl !== "function") throw new TypeError("publicUrl is required");
  const options = { publicUrl, braveKey, fetcher, type: type === "images" ? "images" : "web", get,
    signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(15000)]) };
  options.signal.throwIfAborted();
  if (isAddressQuery(query)) {
    const target = publicUrl(/^https?:\/\//i.test(query) ? query : "https://" + query);
    if (!target || /^[a-z][a-z0-9+.-]*:/i.test(query) && !/^https?:\/\//i.test(query)) throw failure(400, "Herkese açık bir web sitesi adresi gir.");
    try { return await directPage(target, options); }
    catch (error) {
      if (options.signal.aborted) throw options.signal.reason;
      if (error?.code === "EPRIVATE") throw failure(400, "Bu adres herkese açık web aramasında açılamaz.");
      if (error?.status) throw error;
      throw failure(422, "Web sayfası yüklenemedi. Adresi kontrol edip yeniden dene.");
    }
  }
  let firstError;
  if (braveKey) {
    try { return await brave(query, options); }
    catch (error) { options.signal.throwIfAborted(); firstError = error; }
  }
  try {
    const result = await (options.type === "images" ? commons(query, options) : duckDuckGo(query, options));
    return firstError ? { ...result, warning: `Birincil arama sağlayıcısı kullanılamadı; sonuçlar ${result.provider} üzerinden alındı.` } : result;
  } catch (error) {
    options.signal.throwIfAborted();
    if (firstError?.code === 429 && !error?.status) throw firstError;
    throw error?.status ? error : failure(error?.name === "TimeoutError" ? 504 : 502, "Arama sağlayıcısına ulaşılamadı. Yeniden dene.");
  }
}

export function registerFlowResearch({ route, need, reserve, publicUrl, braveKey, fetcher = fetch, get }) {
  route("POST", "/api/research/web", async ({ body, res, user }) => {
    let query;
    try { query = checkedQuery(body?.query); } catch (error) { need(false, error.code, error.message); }
    if (isAddressQuery(query)) need(user, 401, "Web sitesini incelemek için giriş yap.");
    const release = reserve(user);
    const controller = new AbortController();
    const cancel = () => { if (!res.writableEnded) controller.abort(); };
    res.once("close", cancel);
    try {
      return await searchWeb(query, { publicUrl, braveKey: braveKey || "", fetcher, signal: controller.signal, type: body?.type, get });
    } catch (error) {
      if (controller.signal.aborted) return null;
      need(false, error?.status || (error?.name === "TimeoutError" ? 504 : 502), error?.status ? error.message : "Arama sağlayıcısına ulaşılamadı. Yeniden dene.");
    } finally {
      res.removeListener("close", cancel);
      release();
    }
  });
}
