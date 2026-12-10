import { decode } from "./depo.mjs";

const clean = (value, length) => decode(String(value || "").replace(/<[^>]*>/g, ""))
  .replace(/\s+/g, " ").trim().slice(0, length);

export function registerFlowResearch({ route, need, reserve, publicUrl, braveKey, fetcher = fetch }) {
  route("POST", "/api/research/web", async ({ body, res, user }) => {
    const query = typeof body?.query === "string" ? body.query.trim() : "";
    need(query.length >= 2 && query.length <= 500 && query.split(/\s+/).length <= 75, 400,
      "2–500 karakter ve en fazla 75 kelimelik bir arama sorgusu yaz.");
    const release = reserve(user);

    const url = new URL(braveKey ? "https://api.search.brave.com/res/v1/web/search" : "https://tr.wikipedia.org/w/api.php");
    const params = braveKey
      ? { q: query, country: "ALL", search_lang: "tr", count: "6", text_decorations: "false", result_filter: "web" }
      : { action: "query", list: "search", srsearch: query, srlimit: "6", srnamespace: "0", format: "json" };
    url.search = new URLSearchParams(params);
    const controller = new AbortController();
    const cancel = () => { if (!res.writableEnded) controller.abort(); };
    res.once("close", cancel);
    try {
      const response = await fetcher(url, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        redirect: "error",
        headers: { Accept: "application/json", ...(braveKey
          ? { "X-Subscription-Token": braveKey }
          : { "User-Agent": "Gitmapp-WebResearch/1.0 (https://gitmapp.com)" }) }
      });
      need(response.ok, response.status === 429 ? 429 : 502, "Arama sağlayıcısı şu anda yanıt veremiyor. Yeniden dene.");
      const data = await response.json();
      const results = braveKey ? data?.web?.results ?? [] : data?.query?.search;
      need(Array.isArray(results) && !data.error, 502, "Arama sağlayıcısının yanıtı okunamadı. Yeniden dene.");
      const seen = new Set();
      const sources = [];
      for (const item of results.slice(0, 20)) {
        if (!item || (!braveKey && (!Number.isSafeInteger(item.pageid) || item.pageid < 1))) continue;
        const link = publicUrl(braveKey ? item.url : "https://tr.wikipedia.org/?curid=" + item.pageid);
        const title = clean(item.title, 180);
        if (!link || !title || seen.has(link.href)) continue;
        seen.add(link.href);
        sources.push({ url: link.href, title, snippet: clean(braveKey ? item.description : item.snippet, 320) });
        if (sources.length === 6) break;
      }
      return { provider: braveKey ? "Brave Search" : "Türkçe Vikipedi", sources };
    } catch (error) {
      if (controller.signal.aborted) return null;
      if (error?.code >= 400 && error.code <= 599) throw error;
      need(false, error?.name === "TimeoutError" ? 504 : 502, "Arama sağlayıcısına ulaşılamadı. Yeniden dene.");
    } finally {
      res.removeListener("close", cancel);
      release();
    }
  });
}
