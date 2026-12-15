import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { registerDailyBriefing, todayIstanbul } from "./daily-briefing.mjs";
import { createFeedMedia } from "./feed-media.mjs";

function makeBriefingHarness({ chatgptEnabled = false, gptAccess = null, planCompletion = null, fetcherImpl = null, ghReadImpl = null, mediaGet = null, mediaResolverImpl = null } = {}) {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      github_login TEXT,
      github_token TEXT
    );
    CREATE TABLE apps (
      id TEXT PRIMARY KEY,
      owner_id TEXT,
      title TEXT NOT NULL,
      slug TEXT,
      category TEXT,
      status TEXT,
      github_repo TEXT,
      pages_url TEXT,
      updated TEXT
    );
  `);
  db.prepare("INSERT INTO users(id,email,github_login,github_token) VALUES(?,?,?,?)").run("u1", "dev@gitmapp.test", "alidev", "ghp_mock");
  db.prepare("INSERT INTO apps(id,owner_id,title,slug,category,status,github_repo,updated) VALUES(?,?,?,?,?,?,?,?)")
    .run("a1", "u1", "Kafe CRM", "kafe-crm", "app", "published", "alidev/kafe-crm", "2026-12-12");

  const routes = [];
  const route = (method, pat, fn) => {
    const keys = [];
    const re = pat instanceof RegExp
      ? pat
      : new RegExp("^" + pat.replace(/:(\w+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "$");
    routes.push({ method, re, keys, fn });
  };
  const need = (ok, code, msg) => {
    if (!ok) {
      const e = new Error(msg || "err");
      e.code = code;
      throw e;
    }
  };
  let nowMs = Date.UTC(2026, 11, 12, 10, 0, 0);

  const fetcher = fetcherImpl || (async (url) => {
    const u = String(url);
    if (u.endsWith("/topstories.json")) return new Response(JSON.stringify([101, 102]), { status: 200 });
    if (u.endsWith("/item/101.json")) return new Response(JSON.stringify({ id: 101, title: "AI Agents in Browser", url: "https://example.com/ai-browser", score: 210, descendants: 34 }), { status: 200 });
    if (u.endsWith("/item/102.json")) return new Response(JSON.stringify({ id: 102, title: "WebGPU 3D Shaders", url: "https://example.com/webgpu", score: 150, descendants: 12 }), { status: 200 });
    if (u.includes("developer.mozilla.org")) {
      return new Response(`<rss><channel><item><title>MDN CSS 3D Transforms</title><link>https://developer.mozilla.org/en-US/blog/css-3d</link><description>Perspective cards</description></item></channel></rss>`, { status: 200 });
    }
    if (u.includes("smashingmagazine.com") || u.includes("web.dev")) {
      return new Response("", { status: 503 });
    }
    return new Response("{}", { status: 404 });
  });

  const ghRead = ghReadImpl || (async (_tok, p) => {
    if (p.startsWith("/search/repositories")) {
      return {
        ok: true,
        status: 200,
        data: { items: [{ full_name: "acme/spatial-ui", private: false, visibility: "public", language: "JavaScript", description: "3D web spatial cards", stargazers_count: 1450, html_url: "https://github.com/acme/spatial-ui" }] }
      };
    }
    if (p.startsWith("/user/repos")) {
      return {
        ok: true,
        status: 200,
        data: [{ full_name: "alidev/kafe-crm", description: "CRM paneli", language: "JavaScript", open_issues_count: 3, stargazers_count: 14, pushed_at: new Date(nowMs - 3600000).toISOString(), html_url: "https://github.com/alidev/kafe-crm" }]
      };
    }
    if (p.includes("/events")) {
      return {
        ok: true,
        status: 200,
        data: [{ type: "PushEvent", repo: { name: "alidev/kafe-crm" }, payload: { size: 2 }, created_at: new Date(nowMs - 1800000).toISOString() }]
      };
    }
    return { ok: false, status: 404, data: null };
  });

  const api = registerDailyBriefing({
    db,
    route,
    need,
    ghRead,
    chatgpt: chatgptEnabled ? { enabled: true, access: gptAccess } : null,
    planCompletion,
    fetcher,
    mediaResolver: mediaResolverImpl || createFeedMedia({
      get: mediaGet || (async url => ({ url, status: 404, type: "text/html", buf: Buffer.from("") })),
      clock: () => nowMs,
    }),
    clock: () => nowMs
  });

  const call = (method, rawUrl, { user = null, body = {} } = {}) => {
    const url = new URL(rawUrl, "https://api.gitmapp.test");
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = r.re.exec(url.pathname);
      if (!m) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      return Promise.resolve(r.fn({ user, body, params, url }));
    }
    throw new Error("Route not found: " + method + " " + rawUrl);
  };

  return {
    db,
    call,
    api,
    advance: (ms) => { nowMs += ms; },
    user1: () => db.prepare("SELECT * FROM users WHERE id='u1'").get()
  };
}

test("todayIstanbul UTC+3 gün geçişini doğru hesaplar", () => {
  assert.equal(todayIstanbul(Date.parse("2026-06-15T20:59:59Z")), "2026-06-15");
  assert.equal(todayIstanbul(Date.parse("2026-06-15T21:00:01Z")), "2026-06-16");
});

test("Herkese açık gündem önbelleklenir ve kısmi feed hatalarını tolere eder", async () => {
  const h = makeBriefingHarness();
  const pub = await h.call("GET", "/api/daily-briefing/public");
  assert.equal(pub.day, "2026-12-12");
  assert.ok(pub.items.length >= 3);
  assert.ok(pub.items.some(i => i.source === "Hacker News"));
  assert.ok(pub.items.some(i => i.source === "GitHub Trending"));
  assert.ok(pub.items.some(i => i.source === "MDN Web Docs"));
});

test("Kullanıcı brifingi 401 kapısını korur, ChatGPT Plan ile üretir ve credits döndürmez", async () => {
  const planCalls = [];
  const h = makeBriefingHarness({
    chatgptEnabled: true,
    gptAccess: async () => "gpt-plan-tok",
    planCompletion: async (_base, init) => {
      planCalls.push(JSON.parse(init.body));
      return {
        choices: [{
          message: {
            content: JSON.stringify({
              executiveSummary: "ChatGPT Özet: alidev/kafe-crm deposu aktif ve WebGPU trendi öne çıkıyor.",
              githubHighlights: [{ title: "alidev/kafe-crm", detail: "2 yeni commit, 3 açık issue", repo: "alidev/kafe-crm" }],
              techTrends: [{ title: "WebGPU 3D Shaders", source: "Hacker News", url: "https://example.com/webgpu", impact: "3D arayüz performansı artıyor", category: "design" }],
              productIdeas: [{ title: "3B Müşteri Akışı", whyNow: "WebGPU ile etkileşim artışı", effort: "Düşük", impact: "Yüksek", studioPrompt: "Kafe CRM için 3B KPI kartları ekle" }],
              todayChecklist: ["alidev/kafe-crm açık issue listesini incele"]
            })
          }
        }]
      };
    }
  });

  await assert.rejects(() => h.call("GET", "/api/me/daily-briefing"), e => e.code === 401);

  const first = await h.call("GET", "/api/me/daily-briefing", { user: h.user1() });
  assert.equal("credits" in first, false);
  assert.equal(first.briefing.engine, "chatgpt_plan");
  assert.equal(planCalls.length, 1);
  assert.equal(first.briefing.github.stats.repoCount, 1);
  assert.equal(first.briefing.github.apps.length, 1);

  // Aynı gün tekrar çağrıda önbellekten gelir (ChatGPT Plan yeniden çağrılmaz)
  const second = await h.call("GET", "/api/me/daily-briefing", { user: h.user1() });
  assert.equal(planCalls.length, 1);
  assert.equal(second.briefing.productIdeas[0].studioPrompt, "Kafe CRM için 3B KPI kartları ekle");

  // Tercihler güncellenir ve geçmiş güne erişilir (:day ile statik rotalar çakışmaz)
  const prefs = await h.call("PUT", "/api/me/daily-briefing/prefs", {
    user: h.user1(),
    body: { focusTopics: ["ai", "fintech"], includeGithub: false }
  });
  assert.deepEqual(prefs.prefs.focusTopics, ["ai", "fintech"]);
  assert.equal(prefs.prefs.includeGithub, false);

  const byDay = await h.call("GET", "/api/me/daily-briefing/2026-12-12", { user: h.user1() });
  assert.equal(byDay.day, "2026-12-12");

  // Yenileme cooldown kontrolü
  const refreshed = await h.call("POST", "/api/me/daily-briefing/refresh", { user: h.user1(), body: { forceGlobal: true } });
  assert.equal(refreshed.ok, true);
  assert.equal(planCalls.length, 2);

  await assert.rejects(() => h.call("POST", "/api/me/daily-briefing/refresh", { user: h.user1(), body: {} }), e => e.code === 429);

  h.advance(6 * 60 * 1000);
  const refreshed2 = await h.call("POST", "/api/me/daily-briefing/refresh", { user: h.user1(), body: {} });
  assert.equal(refreshed2.ok, true);
});

const articleMedia = url => ({ url, status: 200, type: "text/html", buf: Buffer.from(`<head>
  <meta property="og:site_name" content="Example Journal">
  <meta property="og:image" content="/photos/source.jpg">
  <meta property="article:published_time" content="2026-12-05T08:00:00Z">
  <link rel="icon" href="/brand.png"></head>`) });

test("haber yayıncısı, görseli ve tarihi HN tartışma kaynağından ayrı döner", async () => {
  const h = makeBriefingHarness({ mediaGet: async url => articleMedia(url) });
  const pub = await h.call("GET", "/api/daily-briefing/public");
  const item = pub.items.find(value => value.id === "hn-101");
  assert.equal(item.source, "Hacker News");
  assert.equal(item.discussionUrl, "https://news.ycombinator.com/item?id=101");
  assert.equal(item.siteName, "Example Journal");
  assert.equal(item.domain, "example.com");
  assert.equal(item.faviconUrl, "https://example.com/brand.png");
  assert.equal(item.imageUrl, "https://example.com/photos/source.jpg");
  assert.equal(item.publishedAt, "2026-12-05T08:00:00.000Z");
  assert.notEqual(item.publishedAt.slice(0, 10), pub.day, "brifing günü haberin yayın tarihi değildir");
  assert.equal(pub.mediaPending, false);
});

test("yayıncı önizlemeyi engellese de RSS görseli ve gerçek yayın tarihi korunur", async () => {
  const h = makeBriefingHarness({
    ghReadImpl: async () => ({ ok: false }),
    fetcherImpl: async url => String(url).includes("developer.mozilla.org")
      ? new Response(`<rss><channel><item><title>Source article</title><link>https://developer.mozilla.org/en-US/blog/source</link>
        <description>From the source.</description><media:thumbnail url="https://developer.mozilla.org/photo.webp"/>
        <pubDate>Wed, 02 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>`, { status: 200 })
      : new Response("", { status: 503 }),
  });
  const pub = await h.call("GET", "/api/daily-briefing/public");
  assert.equal(pub.items.length, 1);
  assert.equal(pub.items[0].imageUrl, "https://developer.mozilla.org/photo.webp");
  assert.equal(pub.items[0].publishedAt, "2026-12-02T10:00:00.000Z");
  assert.equal(pub.items[0].metadataStatus, "unavailable");
});

test("kayıtlı eski brifing model çağrısı yapmadan gerçek medya ile zenginleşir", async () => {
  let calls = 0;
  const h = makeBriefingHarness({ chatgptEnabled: true, gptAccess: async () => "mock",
    planCompletion: async () => { calls++; throw new Error("yeniden üretmemeli"); },
    mediaGet: async url => articleMedia(url),
  });
  const source = { title: "Saved article", url: "https://example.com/saved", source: "Hacker News", category: "web", summary: "3 yorum", discussionUrl: "https://news.ycombinator.com/item?id=9" };
  const stored = { generatedAt: 17, day: "2026-12-12", engine: "chatgpt_plan", techTrends: [{ ...source, impact: "Kaydedilmiş öneri" }], digestItems: [source] };
  h.db.prepare("INSERT INTO daily_user_briefings(user_id,day,generated_at,engine,briefing_json) VALUES(?,?,?,?,?)")
    .run("u1", stored.day, stored.generatedAt, stored.engine, JSON.stringify(stored));
  const current = await h.call("GET", "/api/me/daily-briefing", { user: h.user1() });
  assert.equal(current.briefing.generatedAt, 17);
  assert.equal(current.briefing.engine, "chatgpt_plan");
  assert.equal(current.briefing.techTrends[0].imageUrl, "https://example.com/photos/source.jpg");
  assert.equal(current.briefing.techTrends[0].impact, "Kaydedilmiş öneri");
  assert.equal(current.briefing.techTrends[0].discussionUrl, source.discussionUrl);
  await h.call("GET", "/api/me/daily-briefing/2026-12-12", { user: h.user1() });
  assert.equal(calls, 0);
});

test("modelin eklediği haber, yayıncı ve URL doğrulanmış gündem kaynağının yerine geçmez", async () => {
  const urls = [];
  const h = makeBriefingHarness({ chatgptEnabled: true, gptAccess: async () => "mock",
    planCompletion: async () => ({ choices: [{ message: { content: JSON.stringify({ techTrends: [
      { title: "Invented headline", url: "https://unknown.example/invented", source: "Invented Publisher", impact: "Invented story" },
      { title: "Changed source title", url: "https://example.com/ai-browser", source: "Fake Publisher", impact: "Oti önerisi" },
    ] }) } }] }),
    mediaGet: async url => { urls.push(url); return articleMedia(url); },
  });
  const result = await h.call("GET", "/api/me/daily-briefing", { user: h.user1() });
  assert.equal(result.briefing.techTrends.length, 1);
  assert.equal(result.briefing.techTrends[0].title, "AI Agents in Browser");
  assert.equal(result.briefing.techTrends[0].source, "Hacker News");
  assert.equal(result.briefing.techTrends[0].impact, "Oti önerisi");
  assert.equal(urls.some(url => url.includes("unknown.example")), false);
});

test("GitHub erişim hatası gerçek sıfır depo sonucundan ayrılır", async () => {
  const unavailable = makeBriefingHarness({ ghReadImpl: async () => ({ ok: false, status: 503 }) });
  const failed = await unavailable.call("GET", "/api/me/daily-briefing", { user: unavailable.user1() });
  assert.equal(failed.briefing.github.dataAvailable, false);
  assert.equal(failed.briefing.github.dataStatus, "unavailable");
  assert.match(failed.briefing.executiveSummary, /verileri şu anda alınamadı/);
  assert.doesNotMatch(failed.briefing.executiveSummary, /tercihlerinden.*kapalı/);
  const available = makeBriefingHarness({ ghReadImpl: async (_token, path) => path.startsWith("/user/repos")
    ? { ok: true, data: [] } : { ok: false } });
  const zero = await available.call("GET", "/api/me/daily-briefing", { user: available.user1() });
  assert.equal(zero.briefing.github.dataAvailable, true);
  assert.equal(zero.briefing.github.dataStatus, "ready");
  assert.equal(zero.briefing.github.stats.repoCount, 0);
  assert.match(zero.briefing.executiveSummary, /görüntülenebilen depo bulunmuyor/);
});

test("anonim GitHub keşfi tokenın gördüğü özel, kurum içi veya belirsiz depoları yayımlamaz", async () => {
  const queries = [], fetched = [];
  const h = makeBriefingHarness({
    ghReadImpl: async (_token, path) => {
      queries.push(path);
      return { ok: true, data: { items: [
        { full_name: "team/public", private: false, visibility: "public", html_url: "https://github.com/team/public", description: "Public source" },
        { full_name: "team/secret-project", private: true, visibility: "private", html_url: "https://github.com/team/secret-project", description: "Secret detail" },
        { full_name: "team/internal-project", private: false, visibility: "internal", html_url: "https://github.com/team/internal-project" },
        { full_name: "team/unverified-project", html_url: "https://github.com/team/unverified-project" },
      ] } };
    },
    mediaGet: async url => { fetched.push(url); return articleMedia(url); },
  });
  const result = await h.call("GET", "/api/daily-briefing/public");
  assert.match(decodeURIComponent(queries[0]), /is:public/);
  assert.ok(result.items.some(item => item.url === "https://github.com/team/public"));
  assert.doesNotMatch(JSON.stringify(result), /secret-project|Secret detail|internal-project|unverified-project/);
  assert.equal(fetched.some(url => /secret-project|internal-project|unverified-project/.test(url)), false);
  const stored = h.db.prepare("SELECT digest_json FROM daily_global_digest").get().digest_json;
  assert.doesNotMatch(stored, /secret-project|Secret detail|internal-project|unverified-project/);
});

test("eski görünürlük kanıtı olmayan genel önbellek anonim yanıt öncesi yenilenir", async () => {
  const h = makeBriefingHarness();
  h.db.prepare("INSERT INTO daily_global_digest(day,generated_at,source_count,digest_json) VALUES(?,?,?,?)")
    .run("2026-12-12", 1, 1, JSON.stringify({ day: "2026-12-12", items: [
      { id: "gh-team/secret-project", source: "GitHub Trending", title: "Secret title", url: "https://github.com/team/secret-project" },
    ] }));
  const result = await h.call("GET", "/api/daily-briefing/public");
  assert.doesNotMatch(JSON.stringify(result), /Secret title|secret-project/);
  assert.ok(result.items.some(item => item.source === "Hacker News"));
  assert.equal(JSON.parse(h.db.prepare("SELECT digest_json FROM daily_global_digest").get().digest_json).sourceVersion, 2);
});

test("eski kişisel keşif kaydından doğrulanmamış depo ve ona bağlı metinler model çağrısı olmadan çıkarılır", async () => {
  let aiCalls = 0;
  const h = makeBriefingHarness({ chatgptEnabled: true, gptAccess: async () => "mock",
    planCompletion: async () => { aiCalls++; throw new Error("çağrılmamalı"); },
  });
  const news = { id: "hn-1", title: "Public news", source: "Hacker News", url: "https://example.com/public", category: "web" };
  const secret = { id: "gh-team/secret-project", title: "Secret project", source: "GitHub Trending", url: "https://github.com/team/secret-project" };
  const briefing = { day: "2026-12-12", generatedAt: 17, engine: "chatgpt_plan", executiveSummary: "Secret project özeti",
    techTrends: [{ ...news, impact: "Secret project için kullan" }, secret], digestItems: [news, secret],
    productIdeas: [{ title: "Secret project önerisi" }], todayChecklist: ["Secret project incele"],
    github: { linked: true, connected: true, repos: [], apps: [], stats: { pushed24h: 0, openIssues: 0 } },
  };
  h.db.prepare("INSERT INTO daily_user_briefings(user_id,day,generated_at,engine,briefing_json) VALUES(?,?,?,?,?)")
    .run("u1", briefing.day, 17, briefing.engine, JSON.stringify(briefing));
  const current = await h.call("GET", "/api/me/daily-briefing", { user: h.user1() });
  assert.doesNotMatch(JSON.stringify(current), /Secret project|secret-project/);
  assert.equal(current.briefing.generatedAt, 17);
  assert.equal(current.briefing.engine, "heuristic");
  assert.equal(current.briefing.github.dataAvailable, false);
  assert.equal(aiCalls, 0);
});

test("önbellek zenginleştirme sürerken zorunlu yenileme gerçek kaynak isteğini atlamaz", async () => {
  let enrichCalls = 0, sourceCalls = 0, resume;
  const blocked = new Promise(done => { resume = done; });
  const h = makeBriefingHarness({ ghReadImpl: async () => ({ ok: false }),
    fetcherImpl: async url => {
      if (String(url).endsWith("topstories.json")) { sourceCalls++; return new Response("[]"); }
      return new Response("", { status: 503 });
    },
    mediaResolverImpl: { enrich: async items => { enrichCalls++; if (enrichCalls === 2) await blocked; return items; } },
  });
  await h.api.refreshGlobalDigest(false);
  assert.equal(sourceCalls, 1);
  const cached = h.api.refreshGlobalDigest(false);
  const forced = h.api.refreshGlobalDigest(true);
  assert.equal(h.api.refreshGlobalDigest(true), forced, "eşzamanlı zorunlu istekler tek yenilemeyi paylaşır");
  await Promise.resolve();
  assert.equal(sourceCalls, 1);
  resume();
  await Promise.all([cached, forced]);
  assert.equal(sourceCalls, 2, "zorunlu yenileme eski önbellek sonucuyla tamamlanmamalı");
});
