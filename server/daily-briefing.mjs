import { attrs } from "./depo.mjs";
import { createFeedMedia, feedAssetUrl, feedPublicationDate } from "./feed-media.mjs";
import { publicUrl } from "./web-explorer.mjs";

const DAY_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

const DEFAULT_TOPICS = ["web", "ai", "design", "product"];
const MAX_FEED_BYTES = 262144;
const REFRESH_COOLDOWN_MS = 5 * 60 * 1000;
const DIGEST_SOURCE_VERSION = 2;
const PRIVATE_HOST_RE = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|::1|\[|172\.(1[6-9]|2\d|3[01])\.)/i;

export function todayIstanbul(now = Date.now()) {
  return DAY_FMT.format(new Date(Number(now) || Date.now()));
}

export function nextIstanbulMidnightMs(now = Date.now()) {
  const curDay = todayIstanbul(now);
  let t = Number(now) || Date.now();
  // Step forward in 15-minute increments up to 26h to find exact Istanbul midnight cleanly
  for (let i = 1; i <= 104; i++) {
    const candidate = t + i * 15 * 60 * 1000;
    if (todayIstanbul(candidate) !== curDay) {
      // Binary refine to ~1 minute precision
      let lo = candidate - 15 * 60 * 1000;
      let hi = candidate;
      while (hi - lo > 60000) {
        const mid = Math.floor((lo + hi) / 2);
        if (todayIstanbul(mid) === curDay) lo = mid;
        else hi = mid;
      }
      return hi;
    }
  }
  return t + 24 * 60 * 60 * 1000;
}

const clip = (s, n = 400) => String(s ?? "").trim().slice(0, n);
const sourceKey = value => {
  const url = publicUrl(typeof value === "string" ? value : "");
  if (!url) return "";
  url.hash = "";
  return url.href;
};
const sourceMedia = item => Object.fromEntries([
  "siteName", "domain", "faviconUrl", "imageUrl", "imageAlt", "publishedAt", "pageTitle", "description",
  "resolvedUrl", "metadataStatus", "discussionUrl", "discoveredAt", "commentCount", "score", "summary",
].filter(key => item?.[key] !== undefined).map(key => [key, item[key]]));
const trendFromSource = item => ({
  ...sourceMedia(item), title: item.title, source: item.source, url: item.url,
  impact: item.summary || "", category: item.category || "web",
});
const withDiscussionSource = item => item?.source === "Hacker News" && /^hn-\d+$/.test(item.id || "")
  ? { ...item, discussionUrl: `https://news.ycombinator.com/item?id=${item.id.slice(3)}` }
  : item;
const isGithubDiscovery = item => item?.source === "GitHub Trending" || /^gh-/.test(item?.id || "");

function decodeEntities(raw) {
  return String(raw || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, d) => String.fromCharCode(Number(d) || 32))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function classifyTechTopic(text) {
  const t = String(text || "").toLowerCase();
  if (/\b(ai|llm|gpt|claude|gemini|model|agent|inference|neural|openai|anthropic|diffusion)\b/.test(t)) return "ai";
  if (/\b(css|design|ui|ux|figma|3d|webgl|canvas|animation|typography|tailwind)\b/.test(t)) return "design";
  if (/\b(product|startup|launch|growth|saas|pricing|retention|analytics|user|revenue)\b/.test(t)) return "product";
  return "web";
}

function parseRssItems(xml, sourceName, maxItems = 6) {
  const raw = String(xml || "");
  if (!raw) return [];
  const blocks = raw.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
  const out = [];
  for (const b of blocks.slice(0, maxItems)) {
    const title = decodeEntities((b.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
    let url = decodeEntities((b.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || "");
    if (!url) {
      const hrefMatch = b.match(/<link[^>]+href=["']([^"']+)["']/i);
      if (hrefMatch) url = hrefMatch[1].trim();
    }
    const desc = decodeEntities(
      (b.match(/<description[^>]*>([\s\S]*?)<\/description>/i) ||
        b.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i) ||
        b.match(/<content[^>]*>([\s\S]*?)<\/content>/i) || [])[1] || ""
    );
    if (!title || !sourceKey(url)) continue;
    const category = classifyTechTopic(title + " " + desc);
    const media = [...b.matchAll(/<(?:media:(?:content|thumbnail)|enclosure)\b[^>]*>/gi)]
      .map(match => attrs(match[0]))
      .filter(data => !data.type || /^image\//i.test(data.type))
      .map(data => feedAssetUrl(data.url, url)).find(Boolean) || "";
    const published = (b.match(/<(?:pubDate|published)\b[^>]*>([\s\S]*?)<\/(?:pubDate|published)>/i) || [])[1] || "";
    out.push({
      id: sourceName.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + out.length,
      source: sourceName,
      title: clip(title, 180),
      url: clip(url, 2000),
      summary: clip(desc || title, 260),
      imageUrl: media,
      publishedAt: feedPublicationDate(decodeEntities(published)),
      category,
      tags: [category, sourceName],
      score: 100 - out.length * 5
    });
  }
  return out;
}

export function registerDailyBriefing({
  db, route, need,
  ghRead = null, githubToken = "",
  chatgpt = null, planCompletion = null,
  dotOpenAIKeys = null, chatWith = null, chat = null,
  hasPlatformAi = () => false, openaiBase = () => "https://api.openai.com/v1",
  fetcher = fetch, clock = Date.now, allowLocal = false,
  sourcesConfig = null, mediaResolver = null
}) {
  const q = sql => db.prepare(sql);
  const media = mediaResolver || createFeedMedia({ clock });

  db.exec(`
    CREATE TABLE IF NOT EXISTS daily_global_digest (
      day TEXT PRIMARY KEY,
      generated_at INTEGER NOT NULL,
      source_count INTEGER NOT NULL DEFAULT 0,
      digest_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_user_briefings (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      day TEXT NOT NULL,
      generated_at INTEGER NOT NULL,
      engine TEXT NOT NULL,
      briefing_json TEXT NOT NULL,
      PRIMARY KEY (user_id, day)
    );
    CREATE INDEX IF NOT EXISTS daily_user_briefings_day ON daily_user_briefings(user_id, generated_at DESC);

    CREATE TABLE IF NOT EXISTS daily_briefing_prefs (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      focus_topics TEXT NOT NULL DEFAULT '["web","ai","design","product"]',
      include_github INTEGER NOT NULL DEFAULT 1,
      auto_refresh INTEGER NOT NULL DEFAULT 1,
      updated INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_briefing_state (
      k TEXT PRIMARY KEY,
      v TEXT NOT NULL
    );
  `);

  function isSafeExternalUrl(raw) {
    let u;
    try { u = new URL(raw); } catch { return false; }
    if (u.protocol !== "https:" && !(allowLocal && u.protocol === "http:")) return false;
    const h = u.hostname.toLowerCase();
    if (!allowLocal && (PRIVATE_HOST_RE.test(h) || /\.(local|internal|localhost)$/i.test(h))) return false;
    return true;
  }

  async function safeFetchText(url, accept = "application/json, application/xml, text/xml;q=0.9") {
    if (!isSafeExternalUrl(url)) return null;
    try {
      const res = await fetcher(url, {
        headers: { Accept: accept, "User-Agent": "gitmapp-daily-briefing/7.5" },
        redirect: "error",
        signal: AbortSignal.timeout(10000)
      });
      if (!res?.ok) {
        await res?.body?.cancel?.().catch(() => { });
        return null;
      }
      if (res.body?.getReader) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let text = "";
        let bytes = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const remaining = MAX_FEED_BYTES - bytes;
          if (value.length > remaining) {
            text += decoder.decode(value.subarray(0, remaining), { stream: false });
            await reader.cancel().catch(() => { });
            break;
          }
          bytes += value.length;
          text += decoder.decode(value, { stream: true });
        }
        return text;
      }
      const txt = await res.text();
      return Buffer.byteLength(txt, "utf8") > MAX_FEED_BYTES
        ? Buffer.from(txt, "utf8").subarray(0, MAX_FEED_BYTES).toString("utf8")
        : txt;
    } catch {
      return null;
    }
  }

  async function fetchHackerNews() {
    const base = sourcesConfig?.hnBase || "https://hacker-news.firebaseio.com/v0";
    const listRaw = await safeFetchText(`${base}/topstories.json`, "application/json");
    if (!listRaw) return [];
    let ids = [];
    try { ids = JSON.parse(listRaw); } catch { return []; }
    if (!Array.isArray(ids)) return [];
    const topIds = ids.slice(0, 8);
    const items = await Promise.all(topIds.map(async (id, idx) => {
      const raw = await safeFetchText(`${base}/item/${encodeURIComponent(String(id))}.json`, "application/json");
      if (!raw) return null;
      try {
        const obj = JSON.parse(raw);
        if (!obj?.title) return null;
        const url = obj.url && /^https?:\/\//i.test(obj.url)
          ? obj.url
          : `https://news.ycombinator.com/item?id=${encodeURIComponent(String(id))}`;
        if (!sourceKey(url)) return null;
        const category = classifyTechTopic(obj.title);
        return {
          id: "hn-" + id,
          source: "Hacker News",
          title: clip(obj.title, 180),
          url: clip(url, 2000),
          discussionUrl: `https://news.ycombinator.com/item?id=${encodeURIComponent(String(id))}`,
          discoveredAt: Number(obj.time) > 0 ? new Date(Number(obj.time) * 1000).toISOString() : "",
          commentCount: Math.max(0, Number(obj.descendants) || 0),
          summary: `${obj.score || 0} puan · ${obj.descendants || 0} yorum`,
          category,
          tags: [category, "HN"],
          score: Number(obj.score) || (90 - idx * 4)
        };
      } catch {
        return null;
      }
    }));
    return items.filter(Boolean);
  }

  async function fetchGithubTrending(day) {
    if (typeof ghRead !== "function") return [];
    const since = new Date(Date.parse(day + "T00:00:00Z") - 7 * 86400000).toISOString().slice(0, 10);
    try {
      const r = await ghRead(
        githubToken || null,
        `/search/repositories?q=${encodeURIComponent(`is:public stars:>200 pushed:>=${since}`)}&sort=stars&order=desc&per_page=8`
      );
      if (!r?.ok || !Array.isArray(r.data?.items)) return [];
      return r.data.items.filter(repo => repo.private === false && (!repo.visibility || repo.visibility === "public"))
        .slice(0, 8).map(repo => {
        const desc = clip(repo.description || repo.full_name, 240);
        const category = classifyTechTopic(`${repo.full_name} ${desc} ${(repo.topics || []).join(" ")}`);
        return {
          id: "gh-" + repo.full_name,
          source: "GitHub Trending",
          repositoryVisibility: "public",
          title: clip(`${repo.full_name}${repo.language ? ` (${repo.language})` : ""}`, 180),
          url: clip(repo.html_url || `https://github.com/${repo.full_name}`, 2000),
          summary: `${desc} · ★ ${Number(repo.stargazers_count || 0).toLocaleString("en-US")}`,
          category,
          tags: [category, repo.language || "GitHub"].filter(Boolean),
          score: Math.min(500, Math.round(Number(repo.stargazers_count || 0) / 100) + 50)
        };
      });
    } catch {
      return [];
    }
  }

  async function hydrateDigest(digest) {
    const items = await media.enrich((digest.items || [])
      .filter(item => !isGithubDiscovery(item) || item.repositoryVisibility === "public").map(withDiscussionSource));
    return { ...digest, items, mediaPending: items.some(item => item.metadataStatus === "pending") };
  }

  let globalRefresh = null, forcedRefresh = null;
  function runGlobalRefresh(force) {
    const task = readGlobalDigest(force).finally(() => { if (globalRefresh === task) globalRefresh = null; });
    globalRefresh = task;
    return task;
  }
  function refreshGlobalDigest(force = false) {
    // A forced request must not silently join a cache-only hydration. It queues one real refresh.
    if (forcedRefresh) return forcedRefresh;
    if (!force) return globalRefresh || runGlobalRefresh(false);
    const previous = globalRefresh;
    const task = (previous ? previous.catch(() => {}).then(() => runGlobalRefresh(true)) : runGlobalRefresh(true))
      .finally(() => { if (forcedRefresh === task) forcedRefresh = null; });
    forcedRefresh = task;
    return task;
  }

  async function readGlobalDigest(force = false) {
    const day = todayIstanbul(clock());
    if (!force) {
      const cached = q("SELECT * FROM daily_global_digest WHERE day=?").get(day);
      if (cached) {
        try {
          const digest = JSON.parse(cached.digest_json);
          // Old token-backed searches did not prove public visibility. Rebuild before anonymous exposure.
          if (digest.sourceVersion === DIGEST_SOURCE_VERSION) return await hydrateDigest(digest);
        } catch { }
      }
    }
    const rssFeeds = sourcesConfig?.feeds || [
      ["MDN Web Docs", "https://developer.mozilla.org/en-US/blog/rss.xml"],
      ["Smashing Magazine", "https://www.smashingmagazine.com/feed/"],
      ["web.dev", "https://web.dev/feed.xml"]
    ];
    const settled = await Promise.allSettled([
      fetchHackerNews(),
      fetchGithubTrending(day),
      ...rssFeeds.map(async ([name, url]) => parseRssItems(await safeFetchText(url), name, 5))
    ]);

    const seen = new Set();
    const items = [];
    let sourceCount = 0;
    for (const res of settled) {
      if (res.status !== "fulfilled" || !Array.isArray(res.value) || !res.value.length) continue;
      sourceCount++;
      for (const item of res.value) {
        const key = String(item.url || item.title).toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        items.push(item);
      }
    }

    const digest = await hydrateDigest({
      day,
      sourceVersion: DIGEST_SOURCE_VERSION,
      generatedAt: clock(),
      sourceCount,
      items: items.slice(0, 24)
    });
    q(`INSERT INTO daily_global_digest(day,generated_at,source_count,digest_json) VALUES(?,?,?,?)
       ON CONFLICT(day) DO UPDATE SET generated_at=excluded.generated_at, source_count=excluded.source_count, digest_json=excluded.digest_json`)
      .run(day, digest.generatedAt, sourceCount, JSON.stringify(digest));
    q("INSERT INTO daily_briefing_state(k,v) VALUES('last_global_day',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(day);
    return digest;
  }

  function readPrefs(userId) {
    const row = q("SELECT * FROM daily_briefing_prefs WHERE user_id=?").get(userId);
    if (!row) {
      return { focusTopics: [...DEFAULT_TOPICS], includeGithub: true, autoRefresh: true, updated: 0 };
    }
    let focusTopics = [...DEFAULT_TOPICS];
    try {
      const parsed = JSON.parse(row.focus_topics);
      if (Array.isArray(parsed) && parsed.length) {
        focusTopics = parsed.map(x => clip(x, 32)).filter(Boolean).slice(0, 8);
      }
    } catch { }
    return {
      focusTopics,
      includeGithub: row.include_github !== 0,
      autoRefresh: row.auto_refresh !== 0,
      updated: row.updated || 0
    };
  }

  async function collectUserGithub(user, includeGithub = true) {
    let apps = [];
    try {
      apps = q("SELECT id, title, slug, category, status, github_repo, pages_url, updated FROM apps WHERE owner_id=? ORDER BY updated DESC LIMIT 8")
        .all(user.id)
        .map(a => ({
          id: a.id,
          title: clip(a.title, 100),
          slug: a.slug || "",
          category: a.category || "app",
          status: a.status || "draft",
          repo: a.github_repo || "",
          pagesUrl: a.pages_url || "",
          updated: a.updated || ""
        }));
    } catch {
      apps = [];
    }

    const result = {
      connected: !!(user.github_token && includeGithub),
      linked: !!user.github_token,
      dataAvailable: false,
      dataStatus: !includeGithub ? "disabled" : !user.github_token ? "not_connected" : "unavailable",
      login: user.github_login || null,
      repos: [],
      recentEvents: [],
      apps,
      stats: { repoCount: 0, openIssues: 0, pushed24h: 0, activeLanguages: [] }
    };
    if (!includeGithub || !user.github_token || typeof ghRead !== "function") return result;

    try {
      const rRepos = await ghRead(user.github_token, "/user/repos?sort=pushed&per_page=8");
      if (rRepos?.ok && Array.isArray(rRepos.data)) {
        result.dataAvailable = true;
        result.dataStatus = "ready";
        const dayCutoff = clock() - 86400000;
        const langs = new Set();
        let openIssues = 0;
        let pushed24h = 0;
        result.repos = rRepos.data.slice(0, 8).map(repo => {
          if (repo.language) langs.add(repo.language);
          openIssues += Number(repo.open_issues_count || 0);
          const pushedAt = Date.parse(repo.pushed_at || "") || 0;
          if (pushedAt >= dayCutoff) pushed24h++;
          return {
            fullName: repo.full_name,
            description: clip(repo.description || "", 180),
            language: repo.language || "",
            stars: Number(repo.stargazers_count || 0),
            openIssues: Number(repo.open_issues_count || 0),
            pushedAt: repo.pushed_at || "",
            url: repo.html_url || `https://github.com/${repo.full_name}`,
            private: !!repo.private
          };
        });
        result.stats = {
          repoCount: result.repos.length,
          openIssues,
          pushed24h,
          activeLanguages: [...langs].slice(0, 6)
        };
      }
    } catch { }

    if (user.github_login) {
      try {
        const rEvents = await ghRead(user.github_token, `/users/${encodeURIComponent(user.github_login)}/events?per_page=15`);
        if (rEvents?.ok && Array.isArray(rEvents.data)) {
          result.recentEvents = rEvents.data.slice(0, 12).map(ev => ({
            type: ev.type || "Event",
            repo: ev.repo?.name || "",
            createdAt: ev.created_at || "",
            summary: ev.type === "PushEvent"
              ? `${ev.payload?.size || 1} commit · ${ev.repo?.name || ""}`
              : ev.type === "PullRequestEvent"
                ? `PR ${ev.payload?.action || ""} · ${ev.repo?.name || ""}`
                : `${ev.type || "Etkinlik"} · ${ev.repo?.name || ""}`
          }));
        }
      } catch { }
    }
    return result;
  }

  function heuristicBriefing({ day, globalDigest, githubReport, prefs }) {
    const items = globalDigest.items || [];
    const topTrendTitles = items.slice(0, 3).map(x => x.title).join(", ");
    const repoCount = githubReport.repos.length;
    const appCount = githubReport.apps.length;
    const execParts = [];
    if (repoCount > 0) {
      execParts.push(`GitHub hesabında ${repoCount} aktif depo izleniyor (${githubReport.stats.pushed24h} son 24 saatte güncellendi, ${githubReport.stats.openIssues} açık konu).`);
    } else if (!prefs.includeGithub) {
      execParts.push("GitHub raporu bu brifing için tercihlerinde kapalı.");
    } else if (githubReport.linked && !githubReport.dataAvailable) {
      execParts.push("GitHub depo verileri şu anda alınamadı; bağlantının durumunu Bağlantılar'dan inceleyebilirsin.");
    } else if (githubReport.linked) {
      execParts.push("GitHub hesabında bu bağlantıyla görüntülenebilen depo bulunmuyor.");
    } else {
      execParts.push("GitHub henüz bağlı değil; Bağlantılar'dan tek tıkla bağlayarak depo ve PR özetlerini brifinge ekleyebilirsin.");
    }
    if (appCount > 0) {
      execParts.push(`Gitmapp üzerinde ${appCount} projen bulunuyor (son: ${githubReport.apps[0].title}).`);
    }
    if (items.length > 0) {
      execParts.push(`Bugünün (${day}) küresel teknoloji gündeminde ${items.length} başlık öne çıkıyor: ${clip(topTrendTitles, 180)}.`);
    } else {
      execParts.push(`Bugünün (${day}) teknoloji ve ürün geliştirme özeti hazırlandı.`);
    }

    const githubHighlights = [];
    for (const r of githubReport.repos.slice(0, 3)) {
      githubHighlights.push({
        title: r.fullName,
        detail: `${r.language ? r.language + " · " : ""}${r.openIssues} açık issue${r.description ? " — " + r.description : ""}`,
        repo: r.fullName
      });
    }
    for (const a of githubReport.apps.slice(0, 2)) {
      githubHighlights.push({
        title: `Gitmapp Projesi · ${a.title}`,
        detail: `Durum: ${a.status}${a.repo ? " · " + a.repo : ""}`,
        repo: a.repo || a.slug || ""
      });
    }

    const techTrends = items.slice(0, 8).map(trendFromSource);

    const focusLabel = prefs.focusTopics.join(", ");
    const leadProject = githubReport.apps[0]?.title || githubReport.repos[0]?.fullName || "Gitmapp projesi";
    const leadTrend = items[0]?.title || "yapay zekâ destekli etkileşimli akışlar";
    const productIdeas = [
      {
        title: `${leadProject} için Günlük Yapay Zekâ Asistan Modülü`,
        whyNow: `Gündemdeki "${clip(leadTrend, 80)}" yaklaşımını ürün içine taşıyarak kullanıcı tutulumunu artır.`,
        effort: "Orta",
        impact: "Yüksek",
        studioPrompt: `${leadProject} için odak alanlarına (${focusLabel}) uygun, kullanıcıların günlük görevlerini ve verilerini tek ekranda özetleyen etkileşimli bir AI kontrol paneli tasarla.`
      },
      {
        title: "Hızlı Onboarding ve Örnek Şablon Vitrini",
        whyNow: "İlk 30 saniyede değer gösteren akışlar dönüşüm oranını belirgin biçimde yükseltir.",
        effort: "Düşük",
        impact: "Yüksek",
        studioPrompt: `${leadProject} için ziyaretçilerin kayıt olmadan 3 örnek senaryoyu tek tıkla deneyebileceği modern, mobil uyumlu bir başlangıç vitrini oluştur.`
      },
      {
        title: "Canlı Geri Bildirim & Ürün Yol Haritası Sayfası",
        whyNow: `Dünya teknoloji gündemindeki (${focusLabel}) hızlı iterasyon döngüsünü kullanıcılarınla paylaş.`,
        effort: "Düşük",
        impact: "Orta",
        studioPrompt: `${leadProject} için kullanıcı oylaması, durum rozetleri (Planlandı / Geliştiriliyor / Yayında) ve sürüm notları içeren sade bir herkese açık yol haritası sayfası yap.`
      }
    ];

    const todayChecklist = [
      githubReport.repos[0] ? `${githubReport.repos[0].fullName} deposundaki açık konu ve son commit'leri gözden geçir.` : "GitHub hesabını bağlayarak günlük depo takibini etkinleştir.",
      items[0] ? `Gündemden "${clip(items[0].title, 90)}" başlığını incele.` : "Odak konularını güncelleyerek yarınki brifingi özelleştir.",
      "Önerilen ürün fikirlerinden birini tek tıkla Stüdyo'da prototiple."
    ];

    return {
      executiveSummary: execParts.join(" "),
      githubHighlights,
      techTrends,
      productIdeas,
      todayChecklist
    };
  }

  function normalizeSynthesized(parsed, fallback, sourceItems) {
    const safeArr = (val, mapFn, fb) => {
      const values = Array.isArray(val) ? val.map(mapFn).filter(Boolean).slice(0, 8) : [];
      return values.length ? values : fb;
    };
    const known = new Map(sourceItems.map(item => [sourceKey(item.url), item]).filter(([key]) => key));
    return {
      executiveSummary: typeof parsed?.executiveSummary === "string" && parsed.executiveSummary.trim()
        ? clip(parsed.executiveSummary, 1000)
        : fallback.executiveSummary,
      githubHighlights: safeArr(parsed?.githubHighlights, x => x?.title ? ({
        title: clip(x.title, 140),
        detail: clip(x.detail || "", 320),
        repo: clip(x.repo || "", 120)
      }) : null, fallback.githubHighlights),
      techTrends: safeArr(parsed?.techTrends, x => {
        const source = known.get(sourceKey(x?.url));
        // The model may suggest an application; it may not invent a headline, publisher or URL.
        return source ? { ...trendFromSource(source), impact: clip(x?.impact || source.summary || "", 320) } : null;
      }, fallback.techTrends),
      productIdeas: safeArr(parsed?.productIdeas, x => x?.title ? ({
        title: clip(x.title, 140),
        whyNow: clip(x.whyNow || "", 360),
        effort: clip(x.effort || "Orta", 24),
        impact: clip(x.impact || "Yüksek", 24),
        studioPrompt: clip(x.studioPrompt || x.title, 600)
      }) : null, fallback.productIdeas).slice(0, 4),
      todayChecklist: safeArr(parsed?.todayChecklist, x => typeof x === "string" && x.trim() ? clip(x, 220) : null, fallback.todayChecklist).slice(0, 5)
    };
  }

  async function synthesizeBriefing({ user, day, globalDigest, githubReport, prefs }) {
    const fallback = heuristicBriefing({ day, globalDigest, githubReport, prefs });
    const promptPayload = {
      day,
      focusTopics: prefs.focusTopics,
      github: {
        connected: githubReport.connected,
        login: githubReport.login,
        stats: githubReport.stats,
        repos: githubReport.repos.slice(0, 5),
        recentEvents: githubReport.recentEvents.slice(0, 5)
      },
      apps: githubReport.apps.slice(0, 5),
      worldTechHeadlines: (globalDigest.items || []).slice(0, 12).map(x => ({
        title: x.title, source: x.source, url: x.url, category: x.category, summary: x.summary
      }))
    };
    const messages = [
      {
        role: "system",
        content: [
          "Sen Gitmapp Günlük Teknoloji ve Ürün Brifingi asistanısın.",
          "Kullanıcının GitHub raporunu, Gitmapp projelerini ve dünya teknoloji gündemini birleştirerek Türkçe günlük özet ve uygulanabilir ürün geliştirme fikirleri üret.",
          "techTrends yalnızca verilen worldTechHeadlines kaynaklarından seçilmeli. Başlık, kaynak adı ve URL aynen korunmalı; yeni haber, tarih, logo ya da görsel uydurma. impact alanı kullanıcıya yönelik bir öneridir, yeni bir haber iddiası değildir.",
          "Yalnızca geçerli JSON nesnesi döndür; açıklama veya kod bloğu ekleme.",
          "Şema: {\"executiveSummary\":string,\"githubHighlights\":[{\"title\":string,\"detail\":string,\"repo\":string}],\"techTrends\":[{\"title\":string,\"source\":string,\"url\":string,\"impact\":string,\"category\":string}],\"productIdeas\":[{\"title\":string,\"whyNow\":string,\"effort\":\"Düşük|Orta|Yüksek\",\"impact\":\"Orta|Yüksek\",\"studioPrompt\":string}],\"todayChecklist\":[string]}"
        ].join(" ")
      },
      { role: "user", content: JSON.stringify(promptPayload) }
    ];

    const parseJson = raw => {
      const cleaned = String(raw || "").trim().replace(/^```(?:json)?\s*|\s*```$/gi, "");
      return JSON.parse(cleaned);
    };

    // 1. Kullanıcının bağlı ChatGPT Planı
    if (chatgpt?.enabled && typeof chatgpt.access === "function" && typeof planCompletion === "function") {
      try {
        const token = await chatgpt.access(user.id);
        if (token) {
          const out = await planCompletion(openaiBase(), {
            method: "POST",
            headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
            body: JSON.stringify({ model: "gpt-5.2-codex", messages, stream: false })
          }, fetcher);
          const content = out?.choices?.[0]?.message?.content;
          const parsed = parseJson(content);
          return { engine: "chatgpt_plan", content: normalizeSynthesized(parsed, fallback, globalDigest.items || []) };
        }
      } catch { }
    }

    // 2. Kullanıcının kişisel OpenAI anahtarı
    if (typeof dotOpenAIKeys === "function" && typeof chatWith === "function") {
      try {
        const key = dotOpenAIKeys(user)?.[0];
        if (key) {
          const out = await chatWith({ provider: "openai", base: openaiBase(), key, model: "gpt-4.1-mini" }, messages, 1600);
          const parsed = parseJson(out?.text);
          return { engine: "openai_key", content: normalizeSynthesized(parsed, fallback, globalDigest.items || []) };
        }
      } catch { }
    }

    // 3. Gitmapp Platform AI yedeği
    if (hasPlatformAi() && typeof chat === "function") {
      try {
        const out = await chat(messages, 1600);
        const parsed = parseJson(out?.text);
        return { engine: "gitmapp_ai", content: normalizeSynthesized(parsed, fallback, globalDigest.items || []) };
      } catch { }
    }

    // 4. Belirlenimci yerel özet
    return { engine: "heuristic", content: fallback };
  }

  async function generateUserBriefing(user, { forceGlobal = false, day = todayIstanbul(clock()) } = {}) {
    const prefs = readPrefs(user.id);
    const [globalDigest, githubReport] = await Promise.all([
      refreshGlobalDigest(forceGlobal),
      collectUserGithub(user, prefs.includeGithub)
    ]);
    const synth = await synthesizeBriefing({ user, day, globalDigest, githubReport, prefs });
    const nowMs = clock();
    const record = {
      day,
      generatedAt: nowMs,
      engine: synth.engine,
      ...synth.content,
      github: githubReport,
      digestItems: globalDigest.items || [],
      sourceCount: globalDigest.sourceCount || 0,
      digestSourceVersion: DIGEST_SOURCE_VERSION,
      mediaPending: !!globalDigest.mediaPending
    };
    q(`INSERT INTO daily_user_briefings(user_id,day,generated_at,engine,briefing_json) VALUES(?,?,?,?,?)
       ON CONFLICT(user_id,day) DO UPDATE SET generated_at=excluded.generated_at, engine=excluded.engine, briefing_json=excluded.briefing_json`)
      .run(user.id, day, nowMs, synth.engine, JSON.stringify(record));
    return record;
  }

  async function hydrateBriefing(briefing, user) {
    // Old saved briefings gain media without another model call or changing their generation date.
    const input = briefing.digestItems || [];
    const trustedVersion = briefing.digestSourceVersion === DIGEST_SOURCE_VERSION;
    const removedDiscovery = input.some(item => isGithubDiscovery(item) && (!trustedVersion || item.repositoryVisibility !== "public"))
      || !trustedVersion && (briefing.techTrends || []).some(isGithubDiscovery);
    const digestItems = await media.enrich(input
      .filter(item => !isGithubDiscovery(item) || trustedVersion && item.repositoryVisibility === "public")
      .map(withDiscussionSource));
    const known = new Map(digestItems.map(item => [sourceKey(item.url), item]).filter(([key]) => key));
    const techTrends = (briefing.techTrends || []).flatMap(trend => {
      const source = known.get(sourceKey(trend?.url));
      return source ? [{ ...trendFromSource(source), impact: clip(trend.impact || source.summary || "", 320) }] : [];
    });
    const github = briefing.github ? { ...briefing.github } : undefined;
    if (github && typeof github.dataAvailable !== "boolean") {
      // A legacy cached zero may mean a failed request. Only existing repo data proves availability.
      github.dataAvailable = Array.isArray(github.repos) && github.repos.length > 0;
      github.dataStatus = github.dataAvailable ? "ready" : !github.linked ? "not_connected" : !github.connected ? "disabled" : "unavailable";
    }
    // Unverified private discovery names may also have reached prose. Rebuild that prose locally.
    const safeProse = removedDiscovery ? { ...heuristicBriefing({
      day: briefing.day || todayIstanbul(clock()), globalDigest: { items: digestItems }, prefs: readPrefs(user.id),
      githubReport: github || { repos: [], apps: [], stats: { pushed24h: 0, openIssues: 0 }, linked: false },
    }), engine: "heuristic" } : {};
    return { ...briefing, ...safeProse, ...(github ? { github } : {}), digestItems,
      digestSourceVersion: DIGEST_SOURCE_VERSION,
      techTrends: removedDiscovery ? safeProse.techTrends : techTrends.length ? techTrends : digestItems.slice(0, 8).map(trendFromSource),
      mediaPending: digestItems.some(item => item.metadataStatus === "pending"),
    };
  }

  function historyDaysFor(userId) {
    return q("SELECT day, engine, generated_at FROM daily_user_briefings WHERE user_id=? ORDER BY day DESC LIMIT 14")
      .all(userId)
      .map(r => ({ day: r.day, engine: r.engine, generatedAt: r.generated_at }));
  }

  // ---- Routes (statik rotalar :day parametreli rotadan önce gelir) ----

  route("GET", "/api/daily-briefing/public", async () => {
    const digest = await refreshGlobalDigest(false);
    return {
      day: digest.day,
      generatedAt: digest.generatedAt,
      sourceCount: digest.sourceCount || 0,
      mediaPending: !!digest.mediaPending,
      items: digest.items || [],
      highlights: (digest.items || []).slice(0, 3),
      nextRefreshAt: nextIstanbulMidnightMs(clock())
    };
  });

  route("GET", "/api/me/daily-briefing", async ({ user }) => {
    need(user, 401, "Giriş yapın");
    const day = todayIstanbul(clock());
    let row = q("SELECT * FROM daily_user_briefings WHERE user_id=? AND day=?").get(user.id, day);
    let briefing;
    if (row) {
      try { briefing = JSON.parse(row.briefing_json); } catch { briefing = null; }
    }
    briefing = briefing ? await hydrateBriefing(briefing, user) : await generateUserBriefing(user, { day });
    return {
      day,
      briefing,
      prefs: readPrefs(user.id),
      historyDays: historyDaysFor(user.id),
      nextRefreshAt: nextIstanbulMidnightMs(clock()),
      chatgptConnected: !!chatgpt?.enabled
    };
  });

  route("POST", "/api/me/daily-briefing/refresh", async ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const nowMs = clock();
    const stateKey = "refresh:" + user.id;
    const prev = q("SELECT v FROM daily_briefing_state WHERE k=?").get(stateKey);
    const lastTs = prev ? Number(prev.v) || 0 : 0;
    if (lastTs && nowMs - lastTs < REFRESH_COOLDOWN_MS) {
      const waitSec = Math.ceil((REFRESH_COOLDOWN_MS - (nowMs - lastTs)) / 1000);
      need(false, 429, `Brifing kısa süre önce yenilendi; ${waitSec} saniye sonra tekrar dene.`);
    }
    q("INSERT INTO daily_briefing_state(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(stateKey, String(nowMs));
    const day = todayIstanbul(nowMs);
    const briefing = await generateUserBriefing(user, { forceGlobal: !!body?.forceGlobal, day });
    return {
      ok: true,
      day,
      briefing,
      prefs: readPrefs(user.id),
      historyDays: historyDaysFor(user.id),
      nextRefreshAt: nextIstanbulMidnightMs(nowMs),
      chatgptConnected: !!chatgpt?.enabled
    };
  });

  route("PUT", "/api/me/daily-briefing/prefs", ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const rawTopics = Array.isArray(body?.focusTopics) ? body.focusTopics : DEFAULT_TOPICS;
    const focusTopics = [...new Set(rawTopics.map(x => clip(x, 32).toLowerCase()).filter(Boolean))].slice(0, 8);
    need(focusTopics.length >= 1, 400, "En az bir odak konusu seçmelisin.");
    const includeGithub = body?.includeGithub === false ? 0 : 1;
    const autoRefresh = body?.autoRefresh === false ? 0 : 1;
    const updated = clock();
    q(`INSERT INTO daily_briefing_prefs(user_id,focus_topics,include_github,auto_refresh,updated) VALUES(?,?,?,?,?)
       ON CONFLICT(user_id) DO UPDATE SET focus_topics=excluded.focus_topics, include_github=excluded.include_github, auto_refresh=excluded.auto_refresh, updated=excluded.updated`)
      .run(user.id, JSON.stringify(focusTopics), includeGithub, autoRefresh, updated);
    return { ok: true, prefs: readPrefs(user.id) };
  });

  route("GET", "/api/me/daily-briefing/:day", async ({ user, params }) => {
    need(user, 401, "Giriş yapın");
    const day = String(params.day || "");
    need(/^\d{4}-\d{2}-\d{2}$/.test(day), 400, "Tarih YYYY-AA-GG biçiminde olmalı.");
    const row = q("SELECT * FROM daily_user_briefings WHERE user_id=? AND day=?").get(user.id, day);
    need(row, 404, "Bu güne ait kayıtlı brifing bulunamadı.");
    let briefing = null;
    try { briefing = JSON.parse(row.briefing_json); } catch { }
    need(briefing, 404, "Brifing verisi okunamadı.");
    briefing = await hydrateBriefing(briefing, user);
    return {
      day,
      briefing,
      prefs: readPrefs(user.id),
      historyDays: historyDaysFor(user.id),
      nextRefreshAt: nextIstanbulMidnightMs(clock()),
      chatgptConnected: !!chatgpt?.enabled
    };
  });

  let timer = null;
  function startDailyBriefing() {
    if (timer) return () => clearInterval(timer);
    const tick = () => {
      const today = todayIstanbul(clock());
      const last = q("SELECT v FROM daily_briefing_state WHERE k='last_global_day'").get()?.v || "";
      if (last !== today) {
        refreshGlobalDigest(false).catch(() => { });
      }
    };
    timer = setInterval(tick, 15 * 60 * 1000);
    if (typeof timer.unref === "function") timer.unref();
    return () => {
      clearInterval(timer);
      timer = null;
    };
  }

  return { startDailyBriefing, refreshGlobalDigest, generateUserBriefing, todayIstanbul };
}
