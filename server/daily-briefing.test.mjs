import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { registerDailyBriefing, todayIstanbul } from "./daily-briefing.mjs";

function makeBriefingHarness({ chatgptEnabled = false, gptAccess = null, planCompletion = null, fetcherImpl = null, ghReadImpl = null } = {}) {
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
        data: { items: [{ full_name: "acme/spatial-ui", language: "JavaScript", description: "3D web spatial cards", stargazers_count: 1450, html_url: "https://github.com/acme/spatial-ui" }] }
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
