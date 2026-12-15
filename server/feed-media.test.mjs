import test from "node:test";
import assert from "node:assert/strict";
import dns from "node:dns";
import https from "node:https";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { createFeedMedia, parseFeedMedia } from "./feed-media.mjs";

const page = `<!doctype html><html><head>
  <meta property="og:site_name" content="Publisher &amp; Journal">
  <meta property="og:title" content="A real source title">
  <meta property="og:description" content="The publisher's own description.">
  <meta property="og:image" content="/media/article.jpg?size=960&amp;crop=wide">
  <meta property="og:image:alt" content="A satellite above Earth">
  <meta property="article:published_time" content="2026-12-10T11:30:00+03:00">
  <link rel="apple-touch-icon" href="/touch.png">
  <link rel="shortcut icon" href="https://assets.publisher.example/brand.svg">
</head><body><h1>Article</h1></body></html>`;
const response = (url, html = page) => ({ url, status: 200, type: "text/html", buf: Buffer.from(html) });

test("source metadata uses the publisher's actual cover, favicon and publication date", () => {
  const result = parseFeedMedia(page, "https://www.publisher.example/article");
  assert.equal(result.domain, "www.publisher.example");
  assert.equal(result.siteName, "Publisher & Journal");
  assert.equal(result.imageUrl, "https://www.publisher.example/media/article.jpg?size=960&crop=wide");
  assert.equal(result.faviconUrl, "https://assets.publisher.example/brand.svg");
  assert.equal(result.imageAlt, "A satellite above Earth");
  assert.equal(result.publishedAt, "2026-12-10T08:30:00.000Z");
  assert.equal(result.pageTitle, "A real source title");
  assert.equal(result.description, "The publisher's own description.");
  assert.equal(result.metadataStatus, "ready");
});

test("metadata cannot create private assets, executable URLs or an invented cover/date", () => {
  const result = parseFeedMedia(`<head>
    <!-- <meta property="og:image" content="https://fake.example/comment.jpg"> -->
    <script>const example = '<meta property="og:image" content="https://fake.example/script.jpg">';</script>
    <meta property="og:image" content="http://169.254.169.254/latest">
    <meta name="twitter:image" content="javascript:alert(1)">
    <meta property="article:published_time" content="invalid date">
    <link rel="icon" href="https://name:secret@publisher.example/icon.png">
    <title>Actual title</title></head>
    <body><meta name="twitter:image" content="https://fake.example/body.jpg"></body>`, "https://publisher.example/a");
  assert.equal(result.imageUrl, "");
  assert.equal(result.imageAlt, "");
  assert.equal(result.publishedAt, "");
  assert.equal(result.faviconUrl, "https://publisher.example/favicon.ico");
  assert.equal(result.pageTitle, "Actual title");
  assert.equal(result.siteName, "publisher.example");
  const twitter = parseFeedMedia('<meta name="twitter:image" content="//cdn.publisher.example/photo.webp">', "https://publisher.example/a");
  assert.equal(twitter.imageUrl, "https://cdn.publisher.example/photo.webp");
});

test("blocked URL forms never reach the network resolver", async () => {
  let calls = 0;
  const media = createFeedMedia({ get: async url => { calls++; return response(url); } });
  for (const url of [
    "file:///etc/passwd", "https://127.0.0.1/", "https://0x7f000001/", "https://2130706433/",
    "https://[::1]/", "https://[::ffff:127.0.0.1]/", "https://169.254.169.254/latest",
    "https://100.64.0.1/", "https://192.168.0.2/", "https://198.18.0.1/", "https://host.internal/",
    "https://localhost./", "https://user:password@publisher.example/", "https://publisher.example:8443/",
  ]) {
    const result = await media.resolve(url);
    assert.equal(result.metadataStatus, "unavailable", url);
    assert.equal(result.imageUrl, "", url);
    assert.equal(result.faviconUrl, "", url);
  }
  assert.equal(calls, 0);
});

test("socket DNS lookup rejects private resolution before connecting", async t => {
  let lookups = 0, transportCalls = 0;
  t.mock.method(dns, "lookup", (_host, _options, callback) => {
    lookups++;
    queueMicrotask(() => callback(null, [{ address: "1.1.1.1", family: 4 }, { address: "127.0.0.1", family: 4 }]));
  });
  t.mock.method(https, "get", (url, options) => {
    transportCalls++;
    assert.ok(options.agent instanceof https.Agent);
    assert.notEqual(options.agent, https.globalAgent);
    const request = new EventEmitter();
    request.destroy = () => {};
    options.lookup(url.hostname, { all: true }, error => request.emit("error", error));
    return request;
  });
  const result = await createFeedMedia().resolve("https://rebound.publisher.example/article");
  assert.equal(result.metadataStatus, "unavailable");
  assert.equal(result.imageUrl, "");
  assert.equal(lookups, 1);
  assert.equal(transportCalls, 1);
});

test("a redirect to a private address is rejected before a second request", async t => {
  const calls = [];
  t.mock.method(https, "get", (url, _options, callback) => {
    calls.push(url.href);
    const request = new EventEmitter();
    request.destroy = () => {};
    queueMicrotask(() => callback({ statusCode: 302, headers: { location: "https://169.254.169.254/latest" }, destroy() {} }));
    return request;
  });
  const result = await createFeedMedia().resolve("https://publisher.example/redirect");
  assert.equal(result.metadataStatus, "unavailable");
  assert.deepEqual(calls, ["https://publisher.example/redirect"]);
});

test("every redirected hostname is resolved and checked before opening its socket", async t => {
  const hosts = [];
  t.mock.method(dns, "lookup", (host, _options, callback) => {
    hosts.push(host);
    queueMicrotask(() => callback(null, [{ address: hosts.length === 1 ? "1.1.1.1" : "192.168.0.2", family: 4 }]));
  });
  t.mock.method(https, "get", (url, options, callback) => {
    const request = new EventEmitter();
    request.destroy = () => {};
    options.lookup(url.hostname, { all: true }, error => {
      if (error) request.emit("error", error);
      else callback({ statusCode: 307, headers: { location: "https://redirected.publisher.example/inside" }, destroy() {} });
    });
    return request;
  });
  const result = await createFeedMedia().resolve("https://publisher.example/start");
  assert.equal(result.metadataStatus, "unavailable");
  assert.deepEqual(hosts, ["publisher.example", "redirected.publisher.example"]);
});

test("concurrent batches share in-flight work, cache and four network workers", async () => {
  let calls = 0, active = 0, peak = 0, now = 1000;
  const media = createFeedMedia({ clock: () => now, get: async url => {
    calls++; active++; peak = Math.max(peak, active);
    await new Promise(done => setTimeout(done, 8));
    active--;
    return response(url);
  } });
  const items = Array.from({ length: 8 }, (_, index) => ({ title: `Article ${index}`, url: `https://publisher.example/${index}` }));
  const [first, second] = await Promise.all([media.enrich(items), media.enrich(items)]);
  assert.equal(calls, 8);
  assert.equal(peak, 4);
  assert.ok(first.every(item => item.metadataStatus === "ready" && item.imageUrl));
  assert.deepEqual(second, first);
  await media.enrich(items);
  assert.equal(calls, 8);
  now += 25 * 60 * 60 * 1000;
  await media.resolve(items[0].url);
  assert.equal(calls, 9);
});

test("redirect bodies and requests are destroyed before following the next source", async t => {
  let calls = 0, bodyDestroyed = false, requestDestroyed = false;
  t.mock.method(https, "get", (url, _options, callback) => {
    calls++;
    const request = new EventEmitter();
    request.destroy = () => { requestDestroyed = true; };
    if (calls === 1) {
      queueMicrotask(() => callback({ statusCode: 302, headers: { location: "/article" },
        destroy() { bodyDestroyed = true; },
        resume() { assert.fail("redirect response must not drain an unbounded body"); },
      }));
    } else {
      assert.equal(bodyDestroyed, true);
      assert.equal(requestDestroyed, true);
      const res = new PassThrough();
      res.statusCode = 200;
      res.headers = { "content-type": "text/html" };
      queueMicrotask(() => { callback(res); res.end(page); });
    }
    return request;
  });
  const result = await createFeedMedia().resolve("https://publisher.example/start");
  assert.equal(calls, 2);
  assert.equal(result.metadataStatus, "ready");
  assert.ok(result.imageUrl);
});

test("batch deadline returns pending media and later reads use the warmed cache", async () => {
  let finish;
  const media = createFeedMedia({ get: url => new Promise(done => { finish = () => done(response(url)); }) });
  const source = { url: "https://publisher.example/slow", title: "Slow source" };
  const first = await media.enrich([source], { budgetMs: 10 });
  assert.equal(first[0].metadataStatus, "pending");
  assert.equal(first[0].imageUrl, "");
  finish();
  const second = await media.enrich([source]);
  assert.equal(second[0].metadataStatus, "ready");
  assert.ok(second[0].imageUrl);
});

test("unavailable pages preserve genuine RSS images without inventing metadata", async () => {
  let calls = 0;
  const media = createFeedMedia({ get: async url => { calls++; return { ...response(url), status: 403 }; } });
  const source = { url: "https://publisher.example/blocked", imageUrl: "https://cdn.publisher.example/rss-photo.jpg", publishedAt: "2026-12-02T10:00:00Z" };
  const [result] = await media.enrich([source]);
  assert.equal(result.metadataStatus, "unavailable");
  assert.equal(result.imageUrl, source.imageUrl);
  assert.equal(result.publishedAt, "2026-12-02T10:00:00.000Z");
  await media.enrich([source]);
  assert.equal(calls, 1, "failed pages are negatively cached");
});

test("HTML response limits and cancellation are applied without leaking another reader's request", async () => {
  let options, finish;
  const media = createFeedMedia({ get: (url, value) => new Promise(done => { options = value; finish = () => done(response(url)); }) });
  const controller = new AbortController();
  const first = media.resolve("https://publisher.example/shared", { signal: controller.signal });
  const second = media.resolve("https://publisher.example/shared");
  await Promise.resolve();
  controller.abort();
  await assert.rejects(first, /abort/i);
  assert.equal(options.max, 262144);
  assert.equal(options.truncate, true);
  assert.equal(options.signal.aborted, false, "another reader still needs the shared source");
  finish();
  assert.equal((await second).metadataStatus, "ready");
});

test("an unresponsive transport is bounded and cannot occupy workers indefinitely", async () => {
  const media = createFeedMedia({ timeoutMs: 50, get: () => new Promise(() => {}) });
  const result = await media.resolve("https://publisher.example/never");
  assert.equal(result.metadataStatus, "unavailable");
  const large = parseFeedMedia(" ".repeat(262144) + '<meta property="og:image" content="https://publisher.example/beyond.jpg">', "https://publisher.example/large");
  assert.equal(large.imageUrl, "");
});
