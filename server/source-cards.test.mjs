import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const window = {};
vm.runInNewContext(read("spectrum/source-cards.js"), { window, URL });
vm.runInNewContext(read("spectrum/work-journal.js"), { window, URL });
const cards = window.GitmappSourceCards;
const { cleanSources } = window.GitmappWorkJournal;
const plain = value => JSON.parse(JSON.stringify(value));

// Record the real template arguments, including event handlers, without a DOM or external dependencies.
const html = (strings, ...values) => ({ strings: Array.from(strings), values });
const templates = node => Array.isArray(node) ? node.flatMap(templates)
  : node?.strings ? [node, ...node.values.flatMap(templates)] : [];
const text = node => typeof node === "string" || typeof node === "number" ? String(node)
  : Array.isArray(node) ? node.map(text).join("")
  : node?.strings ? node.strings.map((part, index) => part + text(node.values[index])).join("") : "";
const prop = (node, name) => {
  const index = node.strings.findIndex(part => part.endsWith(" " + name + "="));
  assert.ok(index >= 0, "Expected dynamic property " + name);
  return node.values[index];
};
const findTemplate = (node, pattern) => templates(node).find(item => pattern.test(item.strings.join("")));

function componentHarness() {
  const states = [];
  let cursor = 0;
  const React = { useState(initial) {
    const index = cursor++;
    if (!(index in states)) states[index] = typeof initial === "function" ? initial() : initial;
    return [states[index], next => { states[index] = typeof next === "function" ? next(states[index]) : next; }];
  } };
  const components = cards.create({ React, html, Icon: () => null });
  return (name, props) => { cursor = 0; return components[name](props); };
}

test("source links and media exclude executable, credentialed and private addresses", () => {
  for (const url of [
    "javascript:alert(1)", "data:image/svg+xml,<svg/>", "file:///etc/passwd", "//example.com/image.png",
    "https://user:password@example.com/article", "https://example.com/a b", "https://example.com\\@localhost/",
    "http://localhost/", "https://printer.local/", "https://host.internal/", "https://server.localhost/",
    "http://0.0.0.0/", "https://127.0.0.1/", "https://2130706433/", "https://0x7f000001/",
    "https://10.1.2.3/", "https://172.16.0.1/", "https://172.31.255.254/", "https://192.168.1.1/",
    "http://169.254.169.254/latest/meta-data/", "http://[::1]/", "http://[::ffff:127.0.0.1]/",
  ]) {
    assert.equal(cards.webUrl(url), "", url);
    const source = cards.sourceInfo({ url, imageUrl: url, faviconUrl: url, discussionUrl: url });
    for (const key of ["url", "imageUrl", "faviconUrl", "discussionUrl"]) assert.equal(source[key], "", key + ": " + url);
  }
  assert.equal(cards.webUrl("https://publisher.example.com/news?id=17#detail"), "https://publisher.example.com/news?id=17#detail");
  assert.equal(cards.webUrl("https://example.com/" + "x".repeat(2048)), "");
});

test("an unknown publisher uses its actual hostname and favicon origin without fabricated imagery", () => {
  const source = cards.sourceInfo({
    url: "https://www.research.example.com/security/article?from=rss",
    source: "Hacker News", title: "An article about another company", faviconUrl: "javascript:alert(1)",
  });
  assert.equal(source.siteName, "research.example.com");
  assert.equal(source.domain, "research.example.com");
  assert.equal(source.faviconUrl, "https://www.research.example.com/favicon.ico");
  assert.equal(source.imageUrl, "", "the article title and aggregator must not create a stock cover");
  assert.equal(source.discussionUrl, "");
  assert.equal(cards.sourceInfo({ ...source, publishedAt: "not a date" }).publishedAt, "");
});

test("a failed publisher icon leaves the source name without replacing it with an invented logo", () => {
  const render = componentHarness();
  const props = { url: "https://research.example.com/article" };
  let mark = render("PublisherMark", props);
  const icon = findTemplate(mark, /<img class="gm-publisher-icon"/);
  assert.ok(icon);
  assert.equal(prop(icon, "src"), "https://research.example.com/favicon.ico");
  prop(icon, "onError")();
  mark = render("PublisherMark", props);
  assert.match(text(mark), /research\.example\.com/);
  assert.doesNotMatch(text(mark), /<img|<svg|data:image/);
  const next = render("PublisherMark", { url: "https://another.example.com/article" });
  assert.equal(prop(findTemplate(next, /<img class="gm-publisher-icon"/), "src"), "https://another.example.com/favicon.ico");
});

test("unavailable article media collapses cleanly and keeps the original source link usable", () => {
  const render = componentHarness();
  const item = { url: "https://publisher.example.com/story", title: "Source article" };
  let tree = render("SourceCard", { item });
  assert.match(prop(tree, "class"), /\bno-image\b/);
  assert.equal(findTemplate(tree, /class="gm-source-cover"/), undefined);
  const withMedia = { ...item, imageUrl: "https://cdn.example.com/story.jpg" };
  tree = render("SourceCard", { item: withMedia, featured: true });
  const cover = findTemplate(tree, /class="gm-source-cover"/);
  assert.equal(prop(cover, "href"), item.url);
  assert.equal(prop(cover, "src"), withMedia.imageUrl);
  assert.equal(prop(cover, "loading"), "eager");
  prop(cover, "onError")();
  tree = render("SourceCard", { item: withMedia, featured: true });
  assert.match(prop(tree, "class"), /\bno-image\b/);
  assert.equal(findTemplate(tree, /class="gm-source-cover"/), undefined);
  const titleLink = findTemplate(tree, /^<a href=/);
  assert.equal(prop(titleLink, "href"), item.url);
});

test("ask, reuse and in-app open actions carry the article URL rather than its discussion or image", () => {
  const render = componentHarness();
  const article = "https://publisher.example.com/articles/42?source=rss#section-two";
  const asked = [], used = [], opened = [];
  const item = {
    url: article, title: "Source article", imageUrl: "https://cdn.example.com/article.webp",
    discussionUrl: "https://news.ycombinator.com/item?id=42", source: "Hacker News",
  };
  const tree = render("SourceCard", { item, onAsk: source => asked.push(source), onUse: source => used.push(source), onOpen: source => opened.push(source) });
  prop(findTemplate(tree, /^<button[^]*Oti’ye sor/), "onClick")();
  prop(findTemplate(tree, /^<button[^]*Fikre dönüştür/), "onClick")();
  for (const list of [asked, used]) {
    assert.equal(list.length, 1);
    assert.equal(list[0].url, article);
    assert.equal(list[0].title, item.title);
    assert.equal(list[0].discussionUrl, item.discussionUrl);
  }
  const titleLink = findTemplate(tree, /^<a href=/);
  const open = prop(titleLink, "onClick");
  let prevented = 0;
  open({ preventDefault: () => { prevented++; } });
  assert.equal(prevented, 1);
  assert.equal(opened[0].url, article);
  for (const modifier of ["ctrlKey", "metaKey", "shiftKey", "altKey"]) {
    open({ [modifier]: true, preventDefault: () => assert.fail("Modified links must retain browser navigation") });
  }
  assert.equal(opened.length, 1);
  const ordinary = render("SourceCard", { item });
  prop(findTemplate(ordinary, /^<a href=/), "onClick")({ preventDefault: () => assert.fail("A source without onOpen keeps its normal link") });
});

test("saved research preserves verified media metadata and the original minimal source shape", () => {
  const minimal = { url: "https://publisher.example.com/article", title: "Article", snippet: "Summary" };
  assert.deepEqual(plain(cleanSources([minimal])), [minimal]);
  const supplied = {
    ...minimal, imageUrl: "https://cdn.example.com/image.webp", faviconUrl: "https://publisher.example.com/icon.png",
    discussionUrl: "https://news.ycombinator.com/item?id=42", siteName: "  Publisher  ", imageAlt: "  Article cover  ", publishedAt: "2026-12-15T09:30:00Z",
    html: "<script>private()</script>", providerToken: "fixture-private-field",
  };
  const [saved] = cleanSources([supplied, { ...minimal, title: "Duplicate must not replace first result" }]);
  assert.deepEqual(plain(saved), {
    ...minimal, imageUrl: supplied.imageUrl, faviconUrl: supplied.faviconUrl, discussionUrl: supplied.discussionUrl,
    siteName: "Publisher", imageAlt: "Article cover", publishedAt: supplied.publishedAt,
  });
  assert.equal(cleanSources([supplied, { ...minimal, url: "https://publisher.example.com/next" }], 1).length, 1);
});

test("unsafe optional media is discarded while useful source text remains bounded and intact", () => {
  const [source] = cleanSources([{
    url: "https://publisher.example.com/article", title: "T".repeat(240), snippet: "S".repeat(440),
    imageUrl: "http://127.0.0.1/private.png", faviconUrl: "data:image/svg+xml,<svg/>", discussionUrl: "https://user:password@example.com/",
    siteName: "N".repeat(150), imageAlt: "A".repeat(250), publishedAt: "invalid date",
  }]);
  assert.equal(source.url, "https://publisher.example.com/article");
  for (const key of ["imageUrl", "faviconUrl", "discussionUrl", "publishedAt"]) assert.equal(Object.hasOwn(source, key), false, key);
  assert.equal(source.title.length, 180);
  assert.equal(source.snippet.length, 320);
  assert.equal(source.siteName.length, 100);
  assert.equal(source.imageAlt.length, 200);
  for (const key of ["image", "thumbnail"]) {
    const [fallback] = cleanSources([{ url: source.url, title: "Image", imageUrl: "javascript:alert(1)", [key]: "https://cdn.example.com/preview.png" }]);
    assert.equal(fallback.imageUrl, "https://cdn.example.com/preview.png");
  }
  assert.equal(cleanSources([{ url: "javascript:alert(1)", title: "Unsafe" }, { url: source.url, title: " " }]).length, 0);
});

test("detecting a newer release never reloads a conversation on a timer", async () => {
  const page = read("index.html");
  const start = page.indexOf(" const [newBuild,setNewBuild]");
  const end = page.indexOf(" const config=useRemoteData", start);
  assert.ok(start >= 0 && end > start, "release detection block is available");
  const timers = [], effects = [], listeners = new Map(), states = [];
  let cursor = 0, reloads = 0;
  const notices = [];
  const ctx = {
    window: { __gmStudio: {} }, VERSION: "8.17.0", apiOn: true, health: { build: "999.0.0" },
    useState(initial) {
      const index = cursor++;
      states[index] = index === 0 ? "999.0.0" : initial;
      return [states[index], next => { states[index] = typeof next === "function" ? next(states[index]) : next; }];
    },
    useEffect: fn => effects.push(fn), ping: async () => ({ ok: true, build: "999.0.0" }),
    setInterval: fn => { timers.push(fn); return timers.length; }, clearInterval() {},
    addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name),
    document: { visibilityState: "visible", querySelector: () => null, addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) },
    LS: { get: (_key, fallback) => fallback, set() {} }, navigator: {},
    location: { reload: () => { reloads++; } }, toast: message => notices.push(message),
  };
  const { doUpdate } = vm.runInNewContext(page.slice(start, end) + "\n({doUpdate})", ctx);
  const cleanups = effects.map(fn => fn());
  for (let tick = 0; tick < 25; tick++) for (const fn of timers) await fn();
  for (const fn of listeners.values()) await fn();
  await Promise.resolve();
  assert.equal(reloads, 0, "finding a release must never discard an open conversation draft");
  assert.equal(states[0], "999.0.0");
  ctx.window.__gmStudio = { tasarim: { kaydedilmemis: true } };
  assert.equal(doUpdate(), false);
  assert.equal(reloads, 0, "an explicit update must also protect unsaved design work");
  assert.equal(notices.length, 1);
  ctx.window.__gmStudio = {};
  assert.equal(doUpdate(), true);
  assert.equal(reloads, 1, "only an explicit safe update reloads the page");
  for (const cleanup of cleanups) cleanup?.();
});

test("verification and update notices are scoped to their relevant management screens", () => {
  const page = read("index.html");
  const verification = page.match(/\$\{([^{}]+)&&html`<div class="vbar /)?.[1];
  const update = page.match(/\$\{([^{}]+)&&html`<section class="upd-bar"/)?.[1];
  assert.ok(verification && update, "notice visibility conditions are explicit");
  for (const view of ["ana", "studio", "gunluk", "posta"]) {
    assert.equal(vm.runInNewContext(verification, { view, auth: { user: { verified: false } }, vbarOff: false }), false, view);
    assert.equal(vm.runInNewContext(update, { view, newBuild: "999.0.0" }), false, view);
  }
  assert.equal(vm.runInNewContext(verification, { view: "hesabim", auth: { user: { verified: false } }, vbarOff: false }), true);
  assert.equal(vm.runInNewContext(update, { view: "guncel", newBuild: "999.0.0" }), true);
});
