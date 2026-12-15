import { attrs, decode, makeFetcher } from "./depo.mjs";
import { isPrivateIp, publicUrl } from "./web-explorer.mjs";
import http from "node:http";
import https from "node:https";

const HTML_LIMIT = 262_144;
const CACHE_TTL = 24 * 60 * 60 * 1000;
const FAILURE_TTL = 30 * 60 * 1000;
const USER_AGENT = "Gitmapp-SourcePreview/1.0 (+https://gitmapp.com)";
const clean = (value, max = 180) => decode(String(value || ""))
  .replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f\u007f]/g, " ")
  .replace(/\s+/g, " ").trim().slice(0, max);

/** Only source-declared, public HTTPS assets are rendered by the HTTPS shell. */
export function feedAssetUrl(value, base) {
  const url = publicUrl(typeof value === "string" ? value : "", base);
  return url?.protocol === "https:" ? url.href : "";
}

export function feedPublicationDate(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 100) return "";
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : "";
}

function emptyMedia(rawUrl, metadataStatus = "unavailable") {
  const url = publicUrl(typeof rawUrl === "string" ? rawUrl : "");
  return {
    domain: url?.hostname || "",
    siteName: url?.hostname.replace(/^www\./i, "") || "",
    faviconUrl: url ? feedAssetUrl("/favicon.ico", url) : "",
    imageUrl: "", imageAlt: "", publishedAt: "", pageTitle: "", description: "",
    resolvedUrl: url?.href || "", metadataStatus,
  };
}

/** Metadata is evidence from a page, never an inferred brand or a generated image. */
export function parseFeedMedia(html, pageUrl) {
  const result = emptyMedia(pageUrl);
  if (!result.domain) return result;
  // Do not interpret examples in comments, scripts, templates or article bodies as head metadata.
  const raw = String(html || "").slice(0, HTML_LIMIT)
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, "");
  const head = raw.match(/<head\b[^>]*>([\s\S]*?)(?:<\/head\s*>|$)/i)?.[1]
    ?? raw.split(/<body\b/i, 1)[0];
  const tags = [...head.matchAll(/<(?:meta|link)\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi)].slice(0, 500);
  const meta = new Map();
  const icons = [];
  for (const match of tags) {
    const data = attrs(match[0]);
    if (/^<meta\b/i.test(match[0])) {
      const key = String(data.property || data.name || data.itemprop || "").toLowerCase();
      if (key && data.content && !meta.has(key)) meta.set(key, data.content);
    } else if (/(?:^|\s)(?:icon|apple-touch-icon)(?:\s|$)/i.test(data.rel || "")) {
      const url = feedAssetUrl(data.href, pageUrl);
      if (url) icons.push({ url, rank: /(?:^|\s)icon(?:\s|$)/i.test(data.rel) ? 2 : 1 });
    }
  }
  const pick = (...keys) => keys.map(key => meta.get(key)).find(Boolean) || "";
  const imageKeys = ["og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src"];
  result.imageUrl = imageKeys.map(key => feedAssetUrl(meta.get(key), pageUrl)).find(Boolean) || "";
  result.imageAlt = result.imageUrl ? clean(pick("og:image:alt", "twitter:image:alt"), 240) : "";
  result.siteName = clean(pick("og:site_name", "application-name"), 100) || result.siteName;
  result.pageTitle = clean(pick("og:title", "twitter:title") || head.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1], 200);
  result.description = clean(pick("og:description", "twitter:description", "description"), 320);
  result.publishedAt = feedPublicationDate(pick("article:published_time", "datepublished", "pubdate", "publication_date"));
  result.faviconUrl = icons.sort((a, b) => b.rank - a.rank)[0]?.url || result.faviconUrl;
  result.metadataStatus = "ready";
  return result;
}

function waitFor(promise, signal) {
  if (!signal) return promise;
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason || new Error("İstek durduruldu."));
    signal.addEventListener("abort", abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

/**
 * Reusable resolver for already-authorized source URLs. This does not register a crawler endpoint.
 * The socket lookup and every redirect validate the actual address; no check-then-fetch DNS gap.
 * Calls share a small cache, in-flight work and a four-request network limit across batches.
 */
export function createFeedMedia({ get, clock = Date.now, timeoutMs = 2500, concurrency = 4, maxEntries = 256 } = {}) {
  const limit = Math.max(1, Math.min(4, Number(concurrency) || 4));
  const capacity = Math.max(8, Math.min(256, Number(maxEntries) || 256));
  const timeout = Math.max(50, Math.min(5000, Number(timeoutMs) || 2500));
  const cache = new Map(), pending = new Map(), queue = [];
  let active = 0;
  const safeGet = get || makeFetcher({
    isPrivate: isPrivateIp,
    // Explicit agents keep DNS validation at the socket even if a host opts into a global proxy agent.
    agents: { "http:": new http.Agent({ keepAlive: false }), "https:": new https.Agent({ keepAlive: false }) },
    validateUrl(url) {
      if (!publicUrl(url.href)) throw Object.assign(new Error("Kaynak adresi herkese açık değil."), { code: "EPRIVATE" });
    },
  });

  const keyFor = value => {
    const url = publicUrl(typeof value === "string" ? value : "");
    if (!url) return "";
    url.hash = "";
    return url.href;
  };
  function cached(key) {
    const entry = cache.get(key);
    if (!entry || entry.until <= clock()) { cache.delete(key); return null; }
    // Touch only the bounded cache, not the URL or remote request.
    cache.delete(key); cache.set(key, entry);
    return entry.value;
  }

  async function read(key) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error("Kaynak önizlemesi zaman aşımına uğradı.")), timeout);
    try {
      const response = await waitFor(Promise.resolve().then(() => safeGet(key, {
        max: HTML_LIMIT, truncate: true, accept: "text/html,application/xhtml+xml",
        userAgent: USER_AGENT, signal: controller.signal,
      })), controller.signal);
      if (!publicUrl(response?.url || "") || response.status < 200 || response.status >= 300
          || !/^(?:text\/html|application\/xhtml\+xml)$/.test(response.type || "")
          || !Buffer.isBuffer(response.buf)) return emptyMedia(key);
      return parseFeedMedia(response.buf.subarray(0, HTML_LIMIT).toString("utf8"), response.url);
    } catch {
      return emptyMedia(key);
    } finally {
      clearTimeout(timer);
    }
  }

  function pump() {
    while (active < limit && queue.length) {
      const job = queue.shift();
      active++;
      read(job.key).then(value => {
        cache.set(job.key, { value, until: clock() + (value.metadataStatus === "ready" ? CACHE_TTL : FAILURE_TTL) });
        while (cache.size > capacity) cache.delete(cache.keys().next().value);
        job.finish(value);
      }).finally(() => {
        pending.delete(job.key);
        active--;
        pump();
      });
    }
  }

  function resolve(value, { signal } = {}) {
    signal?.throwIfAborted();
    const key = keyFor(value);
    if (!key) return Promise.resolve(emptyMedia(""));
    const ready = cached(key);
    if (ready) return waitFor(Promise.resolve({ ...ready }), signal);
    let task = pending.get(key);
    if (!task) {
      if (pending.size >= capacity) return Promise.resolve(emptyMedia(key));
      let finish;
      task = new Promise(done => { finish = done; });
      pending.set(key, task);
      queue.push({ key, finish });
      pump();
    }
    return waitFor(task.then(result => ({ ...result })), signal);
  }

  async function enrich(items, { budgetMs = 2800 } = {}) {
    const input = Array.isArray(items) ? items.slice(0, 24) : [];
    const jobs = input.map(item => resolve(item?.url));
    let timer;
    try {
      await Promise.race([
        Promise.all(jobs),
        new Promise(done => { timer = setTimeout(done, Math.max(0, Math.min(5000, Number(budgetMs) || 0))); }),
      ]);
    } finally { clearTimeout(timer); }
    return input.map(item => {
      const key = keyFor(item?.url);
      const media = cached(key) || emptyMedia(key, pending.has(key) ? "pending" : "unavailable");
      // RSS/API media remain usable when a publisher blocks HTML previews.
      return { ...item, ...media,
        imageUrl: media.imageUrl || feedAssetUrl(item?.imageUrl, key),
        imageAlt: media.imageAlt || clean(item?.imageAlt, 240),
        publishedAt: media.publishedAt || feedPublicationDate(item?.publishedAt),
        faviconUrl: media.faviconUrl || feedAssetUrl(item?.faviconUrl, key),
      };
    });
  }

  return { resolve, enrich };
}
