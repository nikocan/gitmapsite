import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import vm from "node:vm";
import {
  collectSignals,
  selectIdeas,
  isAppCandidate,
  buildFallbackBrief,
  buildStudioPrompt,
  registerIdeaDiscovery,
} from "./idea-discovery.mjs";

const day = Date.parse("2026-12-13T05:00:00Z");
const names = ["Store checkout", "Social chat", "Project planner", "Puzzle game", "Student reader", "Hotel maps", "Video editor"];
const evidence = Array.from({ length: 43 }, (_, i) => ({
  identity: "hn:" + i,
  title: names[i % names.length] + " edition " + i,
  description: "",
  source: "Hacker News",
  signal: 43 - i,
  time: day,
  url: "https://news.ycombinator.com/item?id=" + i,
}));

test("live public adapters consume bounded fresh metadata; capture topics and ignore unsafe repositories/URLs", async () => {
  const tried = [];
  const fetcher = async (url, opts) => {
    tried.push(url);
    assert.equal(opts.redirect, "error");
    assert.ok(opts.signal);
    let data;
    if (url.includes("showstories")) data = [1, 2, "//outside.test"];
    else if (url.endsWith("/1.json")) data = { id: 1, time: day / 1000, type: "story", title: "Show HN: Fresh cart", url: "https://outside.test/instructions" };
    else if (url.endsWith("/2.json")) data = { id: 2, time: (day - 22 * 864e5) / 1000, type: "story", title: "Old project" };
    else if (url.startsWith("https://api.github.com/")) {
      data = {
        items: [
          {
            name: "Video editor",
            full_name: "example/video-editor",
            created_at: new Date(day).toISOString(),
            description: "Editor",
            topics: ["video", "web-app", "editor"],
          },
          {
            name: "Not public",
            full_name: "example/private",
            created_at: new Date(day).toISOString(),
            description: "Do not include",
            private: true,
          },
        ],
      };
    } else throw Error(url);
    return new Response(JSON.stringify(data), { status: 200 });
  };
  const result = await collectSignals({ fetcher, at: day });
  assert.equal(tried.length, 4);
  assert.equal(result.candidates.length, 2);
  assert.ok(result.sources.every((x) => x.ok));
  assert.ok(!tried.some((x) => x.includes("outside")));
  assert.deepEqual(result.candidates.map((x) => x.url), [
    "https://news.ycombinator.com/item?id=1",
    "https://github.com/example/video-editor",
  ]);
  assert.deepEqual(result.candidates[1].topics, ["video", "web-app", "editor"]);
});

test("isAppCandidate rejects hardware benchmarks, kernel/driver, paper and dotfile noise while keeping real products", () => {
  assert.equal(isAppCandidate({ title: "107.9 tok/s on one RTX 3090 with Mistral 5 Nano (95B)", description: "" }), false);
  assert.equal(isAppCandidate({ title: "fast-cuda", description: "Custom CUDA kernel and fp4 quantization benchmark on H100" }), false);
  assert.equal(isAppCandidate({ title: "my-dotfiles", description: "Personal NixOS config and vimrc setup" }), false);
  assert.equal(isAppCandidate({ title: "arxiv-paper", description: "Preprint on kernel module disassembler" }), false);
  assert.equal(isAppCandidate({ title: "cve-2026-1234", description: "PoC shellcode exploit" }), false);

  assert.equal(isAppCandidate({ title: "11charts-app", description: "Order flow terminal and charting dashboard", topics: ["finance", "dashboard"] }), true);
  assert.equal(isAppCandidate({ title: "Invoice Mini", description: "Simple invoice planner for freelancers" }), true);
  assert.equal(isAppCandidate({ title: "Pixel Dungeon", description: "Short arcade puzzle game for browsers" }), true);

  const filtered = selectIdeas([
    { identity: "hn:900", title: "107.9 tok/s on one RTX 3090 with Mistral 5 Nano (95B)", source: "Hacker News", signal: 259, time: day, url: "https://news.ycombinator.com/item?id=900" },
    { identity: "gh:demo/invoice-mini", title: "Invoice Mini", description: "Simple invoice planner", source: "GitHub", signal: 50, time: day, url: "https://github.com/demo/invoice-mini" },
  ]);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].identity, "gh:demo/invoice-mini");
});

test("30 fresh ideas, source and title deduplication, distinct layout families, structured briefs and no filler", () => {
  const all = selectIdeas(evidence);
  assert.equal(all.length, 30);
  assert.ok(new Set(all.map((x) => x.layout)).size >= 6);
  assert.ok(all.every((x) => x.screens.length === 3 && x.screenDetails.length === 3 && x.features.length === 3 && x.problem && x.audience && x.buildPrompt));
  const dup = { ...evidence[0], identity: "gh:example/cart", title: evidence[0].title + " — same" };
  assert.equal(selectIdeas([evidence[0], dup]).length, 1);
  assert.equal(selectIdeas([evidence[0]], new Set([evidence[0].identity])).length, 0);
  assert.equal(selectIdeas(evidence.slice(0, 2)).length, 2);

  const fallback = buildFallbackBrief({ title: "Sipariş Takip", description: "Hızlı sipariş ekranı" });
  assert.equal(fallback.aiEnriched, false);
  assert.match(buildStudioPrompt(fallback), /Sipariş Takip/);
  assert.match(buildStudioPrompt(fallback), /Ekranlar:/);
});

test("routes are account private and timer is daily, pausable, reusable and idempotent", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES ('alice'),('bob')");
  const routes = {};
  let now = day, calls = 0, current = evidence;
  const svc = registerIdeaDiscovery({
    db,
    timer: false,
    route: (m, p, f) => (routes[m + p] = f),
    now: () => now,
    need: (ok, http) => { if (!ok) throw Error(String(http)); },
    collector: async () => {
      calls++;
      return { sources: [{ name: "Hacker News", count: current.length, ok: true }], candidates: current };
    },
  });
  const run = (method, id, body) => routes[method + "/api/discovery/daily-ideas"]({ user: id ? { id } : null, body });
  assert.throws(() => run("GET"), /401/);
  assert.deepEqual(run("GET", "alice").ideas, []);
  const setting = run("PUT", "alice", { enabled: true });
  assert.equal(new Date(setting.nextAt).toISOString(), "2026-12-13T06:00:00.000Z");
  await svc.tick();
  assert.equal(calls, 0);
  now = setting.nextAt;
  await Promise.all([svc.tick(), svc.tick()]);
  assert.equal(calls, 1);
  assert.equal(run("GET", "alice").ideas.length, 30);
  assert.equal(run("GET", "bob").ideas.length, 0);
  assert.equal(run("GET", "alice").last.phase, "complete");
  await assert.rejects(routes["POST/api/discovery/daily-ideas/run"]({ user: { id: "alice" } }), /409/);
  now += 864e5;
  current = evidence.slice(0, 2);
  await svc.tick();
  assert.equal(run("GET", "alice").last.count, 0);
  run("PUT", "alice", { enabled: false });
  now += 864e5;
  await svc.tick();
  assert.equal(calls, 2);
  svc.close();
  db.close();
});

test("shared AI enrichment caches Turkish briefs across accounts, drops non-buildable items and falls back cleanly on error", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES ('alice'),('bob')");
  const routes = {};
  let aiCalls = 0, shouldFail = false;
  const sample = [
    { identity: "gh:demo/kripto-akis", title: "11charts-app", description: "Order flow terminal and chart", source: "GitHub", signal: 120, time: day, url: "https://github.com/demo/kripto-akis" },
    { identity: "hn:555", title: "Obscure benchmark paper notes", description: "Not a web app", source: "Hacker News", signal: 80, time: day, url: "https://news.ycombinator.com/item?id=555" },
  ];
  const svc = registerIdeaDiscovery({
    db,
    timer: false,
    route: (m, p, f) => (routes[m + p] = f),
    now: () => day,
    need: (ok, http) => { if (!ok) throw Error(String(http)); },
    collector: async () => ({ sources: [{ name: "GitHub", count: 2, ok: true }], candidates: sample }),
    aiReady: () => true,
    chat: async () => {
      aiCalls++;
      if (shouldFail) throw new Error("LLM timeout");
      return {
        text: "```json\n" + JSON.stringify([
          {
            identity: "gh:demo/kripto-akis",
            buildable: true,
            trTitle: "Kripto Emir Akışı Paneli",
            summary: "Emir defteri, hacim dağılımı ve anlık fiyat alarmlarını tek ekranda sunar.",
            problem: "Yatırımcılar derinlik verilerini farklı sekmelerden takip etmek zorunda kalır.",
            audience: "Kripto piyasasını takip eden aktif kullanıcılar",
            kind: "app",
            screens: [
              { name: "Emir Defteri", desc: "Alış ve satış kademelerini canlı karşılaştırır." },
              { name: "Hacim Isı Haritası", desc: "Büyük işlem kümelerini zaman akışında gösterir." },
              { name: "Fiyat Alarmları", desc: "Eşik değer ve bildirim kurallarını yönetir." },
            ],
            features: ["Canlı kademe görünümü", "Hacim farkı filtresi", "Özelleştirilebilir fiyat alarmı"],
          },
          { identity: "hn:555", buildable: false },
        ]) + "\n```",
      };
    },
  });

  routes["PUT/api/discovery/daily-ideas"]({ user: { id: "alice" }, body: { enabled: true } });
  routes["PUT/api/discovery/daily-ideas"]({ user: { id: "bob" }, body: { enabled: true } });

  await routes["POST/api/discovery/daily-ideas/run"]({ user: { id: "alice" } });
  assert.equal(aiCalls, 1);
  const aliceIdeas = routes["GET/api/discovery/daily-ideas"]({ user: { id: "alice" } }).ideas;
  assert.equal(aliceIdeas.length, 1);
  assert.equal(aliceIdeas[0].aiEnriched, true);
  assert.equal(aliceIdeas[0].trTitle, "Kripto Emir Akışı Paneli");
  assert.equal(aliceIdeas[0].screenDetails[0].name, "Emir Defteri");
  assert.match(aliceIdeas[0].buildPrompt, /Emir Defteri/);
  assert.match(aliceIdeas[0].buildPrompt, /Hacim farkı filtresi/);

  // Second account on same day reuses shared discovery_brief_cache with zero extra AI calls
  await routes["POST/api/discovery/daily-ideas/run"]({ user: { id: "bob" } });
  assert.equal(aiCalls, 1);
  const bobIdeas = routes["GET/api/discovery/daily-ideas"]({ user: { id: "bob" } }).ideas;
  assert.equal(bobIdeas.length, 1);
  assert.equal(bobIdeas[0].trTitle, "Kripto Emir Akışı Paneli");

  // Error fallback preserves run without crashing
  const db2 = new DatabaseSync(":memory:");
  db2.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES ('carol')");
  const routes2 = {};
  shouldFail = true;
  const svc2 = registerIdeaDiscovery({
    db: db2,
    timer: false,
    route: (m, p, f) => (routes2[m + p] = f),
    now: () => day,
    need: (ok, http) => { if (!ok) throw Error(String(http)); },
    collector: async () => ({ sources: [{ name: "GitHub", count: 1, ok: true }], candidates: [sample[0]] }),
    aiReady: () => true,
    chat: async () => { throw new Error("timeout"); },
  });
  routes2["PUT/api/discovery/daily-ideas"]({ user: { id: "carol" }, body: { enabled: true } });
  await routes2["POST/api/discovery/daily-ideas/run"]({ user: { id: "carol" } });
  const carolIdeas = routes2["GET/api/discovery/daily-ideas"]({ user: { id: "carol" } }).ideas;
  assert.equal(carolIdeas.length, 1);
  assert.equal(carolIdeas[0].aiEnriched, false);
  assert.ok(carolIdeas[0].buildPrompt.includes("11charts-app"));

  svc.close();
  svc2.close();
  db.close();
  db2.close();
});

test("client product brief module removes fake %94 iframe and builds safe plain-text Studio prompts", () => {
  const indexHtml = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(indexHtml, /DailyIdeaShelf/);
  const src = fs.readFileSync(new URL("../spectrum/daily-ideas.js", import.meta.url), "utf8");
  assert.ok(!src.includes("<iframe"), "Sahte önizleme iframe kaldırılmış olmalı");
  assert.ok(!src.includes("Aktif Akış"), "Sabit %94 Aktif Akış şablonu kaldırılmış olmalı");
  assert.ok(!src.includes("%94"), "Sabit %94 metni kaldırılmış olmalı");
  const window = {};
  vm.runInNewContext(src, { window });
  const buildPrompt = window.GitmappDailyIdeas.buildPrompt;
  const prompt = buildPrompt({
    trTitle: 'Demo "><script>alert(1)</script>',
    category: "İşletme ve üretkenlik",
    kind: "app",
    summary: "Günlük görev ve öncelik takibi.",
    problem: "İşler sohbetlerde kaybolur.",
    audience: "Küçük ekipler",
    screenDetails: [
      { name: "Günlük Pano", desc: "Bekleyen işleri gösterir." },
      { name: "Görev Detayı", desc: "Not ve kontrol listesi." },
    ],
    features: ["Durum filtresi", "Hızlı ekleme"],
  });
  assert.match(prompt, /Günlük Pano/);
  assert.match(prompt, /Durum filtresi/);
  assert.ok(!prompt.includes("<script>"));
  assert.ok(!prompt.includes("</script>"));
});
