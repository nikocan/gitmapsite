import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { registerFlowResearch, searchWeb } from "./flow-research.mjs";
import { publicUrl } from "./web-reference.mjs";

function harness(fetcher, braveKey, get) {
  let handler;
  let limits = 0, active = 0;
  registerFlowResearch({
    route: (method, path, fn) => {
      assert.deepEqual([method, path], ["POST", "/api/research/web"]);
      handler = fn;
    },
    need: (value, code, message) => {
      if (!value) throw Object.assign(new Error(message), { code });
    },
    reserve: () => { limits++; active++; return () => active--; },
    publicUrl,
    braveKey,
    fetcher,
    get,
  });
  const res = new EventEmitter();
  return { search: (body, user = { id: "reader" }) => handler({ body, res, user }), res, hits: () => limits, active: () => active };
}

test("configured web search sends only the query and returns distinct public source links", async () => {
  const app = harness(async (url, options) => {
    assert.equal(url.hostname, "api.search.brave.com");
    assert.equal(url.searchParams.get("q"), "MDN Web Share API");
    assert.equal(url.searchParams.has("history"), false);
    assert.equal(options.headers["X-Subscription-Token"], "test-token");
    assert.equal(options.redirect, "error");
    return Response.json({ web: { results: [
      { url: "javascript:alert(1)", title: "invalid" },
      { url: "http://127.0.0.1/panel", title: "invalid" },
      { url: "https://example.org/doc", title: "<b>Share</b>", description: "A &amp; B" },
      { url: "https://example.org/doc", title: "duplicate" },
    ] } });
  }, "test-token");
  assert.deepEqual(await app.search({ query: " MDN Web Share API ", history: ["private"] }), {
    provider: "Brave Search",
    sources: [{ url: "https://example.org/doc", title: "Share", snippet: "A & B" }],
  });
  assert.equal(app.hits(), 1);
  assert.equal(app.res.listenerCount("close"), 0);
  assert.equal(app.active(), 0);
});

test("provider thumbnails and actual source identity survive without extra page requests", async () => {
  let requests = 0;
  const app = harness(async () => {
    requests++;
    return Response.json({ web: { results: [
      { url: "https://example.org/article", title: "Source article", description: "Original snippet",
        thumbnail: { src: "https://cdn.example.org/article.jpg" },
        meta_url: { favicon: "https://cdn.example.org/favicon.png" },
        profile: { name: "Example &amp; Journal", url: "https://www.example.org/", img: "https://cdn.example.org/profile.png" },
      },
      { url: "https://example.org/invalid", title: "Invalid metadata",
        thumbnail: { src: "https://127.0.0.1/private.jpg", original: "javascript:alert(1)" },
        meta_url: { favicon: "data:image/svg+xml,private" },
        profile: { name: "Unrelated identity", url: "https://unrelated.example/", img: "https://unrelated.example/logo.png" },
      },
      { url: "https://example.net/news", title: "Profile icon only",
        profile: { name: "Example News", url: "https://example.net/", img: "https://assets.example.net/mark.svg" },
      },
    ] } });
  }, "test-token", () => assert.fail("Search media must not trigger page fanout"));
  const result = await app.search({ query: "source article" });
  assert.equal(requests, 1);
  assert.deepEqual(result.sources[0], {
    url: "https://example.org/article", title: "Source article", snippet: "Original snippet",
    imageUrl: "https://cdn.example.org/article.jpg", faviconUrl: "https://cdn.example.org/favicon.png", siteName: "Example & Journal",
  });
  assert.deepEqual(result.sources[1], { url: "https://example.org/invalid", title: "Invalid metadata", snippet: "" });
  assert.equal(result.sources[2].faviconUrl, "https://assets.example.net/mark.svg");
  assert.equal(result.sources[2].siteName, "Example News");
  assert.equal(result.sources[2].imageUrl, undefined, "a source profile icon must not become an article cover");
});

const duckResults = `<html><div class="result"><a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fterapika.com.tr%2F&amp;rut=123">Terapika</a>
<a class="result__snippet">Masaj ve <b>terapi</b> hizmetleri</a></div></html>`;

test("without a key, real web results are read from DuckDuckGo and redirects are unwrapped", async () => {
  const app = harness(async (url, options) => {
    assert.equal(url.hostname, "html.duckduckgo.com");
    assert.equal(url.searchParams.get("q"), "Terapika web sitesi");
    assert.equal(options.headers["X-Subscription-Token"], undefined);
    assert.equal(options.redirect, "error");
    return new Response(duckResults + `<a class="result__a" href="http://127.0.0.1/private">Private</a>
      <a class="result__a" href="javascript:alert(1)">Script</a><a class="result__a" href="https://terapika.com.tr/">Duplicate</a>`);
  });
  assert.deepEqual(await app.search({ query: "Terapika web sitesi", history: ["private"] }), {
    provider: "DuckDuckGo",
    sources: [{ url: "https://terapika.com.tr/", title: "Terapika", snippet: "Masaj ve terapi hizmetleri" }],
  });
});

test("a failed configured provider falls back without leaking its key", async () => {
  const seen = [];
  const app = harness(async (url, options) => {
    seen.push(url.hostname);
    if (url.hostname === "api.search.brave.com") return new Response(null, { status: 503 });
    assert.equal(options.headers["X-Subscription-Token"], undefined);
    assert.deepEqual([...url.searchParams.keys()].sort(), ["kl", "q"]);
    return new Response(duckResults);
  }, "private-provider-key");
  const result = await app.search({ query: "Terapika sitesi" });
  assert.deepEqual(seen, ["api.search.brave.com", "html.duckduckgo.com"]);
  assert.equal(result.provider, "DuckDuckGo");
  assert.equal(result.sources[0].url, "https://terapika.com.tr/");
  assert.match(result.warning, /DuckDuckGo/);
  assert.equal(app.active(), 0);
});

test("search operators remain queries and missing snippets are not borrowed from another result", async () => {
  const app = harness(async url => {
    assert.equal(url.searchParams.get("q"), "site:terapika.com.tr");
    return new Response(`<a class="result__a" href="https://terapika.com.tr/">Home</a>
      <a class="result__a" href="https://terapika.com.tr/about">About</a><a class="result__snippet">About snippet</a>`);
  });
  const result = await app.search({ query: "site:terapika.com.tr" });
  assert.deepEqual(result.sources.map(source => source.snippet), ["", "About snippet"]);
});

test("upstream challenges and oversized bodies fail honestly instead of returning fabricated or empty results", async () => {
  for (const response of ["<form id=challenge>verify you are human</form>", "a".repeat(700001)]) {
    const app = harness(async () => new Response(response));
    await assert.rejects(app.search({ query: "site örneği" }), { code: 502 });
    assert.equal(app.active(), 0);
    assert.equal(app.res.listenerCount("close"), 0);
  }
  const empty = harness(async () => new Response('<div class="no-results">No results found</div>'));
  assert.deepEqual(await empty.search({ query: "unfindable query" }), { provider: "DuckDuckGo", sources: [] });
});

test("direct URLs read the actual page with bounded safe fetches, never forward a URL to a search provider", async () => {
  let fetches = 0;
  const app = harness(async () => { throw new Error("No provider request expected"); }, undefined, async (url, options) => {
    fetches++;
    assert.equal(url.href, "https://www.terapika.com.tr/");
    assert.equal(options.max, 700000);
    assert.equal(options.truncate, true);
    assert.ok(options.signal instanceof AbortSignal);
    return { url: "https://terapika.com.tr/", status: 200, type: "text/html", buf: Buffer.from(`<!doctype html>
      <head><title>Terapika</title><meta name="description" content="Profesyonel terapi hizmetleri"><meta property="og:image" content="/cover.jpg"></head>
      <body><h1>Terapi hizmetleri</h1><script>maliciousScript()</script><img src="/team.jpg" alt="Ekip"><img src="http://127.0.0.1/private"></body>`) };
  });
  const result = await app.search({ query: "www.terapika.com.tr" });
  assert.equal(fetches, 1);
  assert.equal(result.provider, "Doğrudan web");
  assert.equal(result.sources[0].snippet, "Profesyonel terapi hizmetleri");
  assert.equal(result.page.text, "Terapi hizmetleri");
  assert.deepEqual(result.images.map(image => image.url), ["https://terapika.com.tr/cover.jpg", "https://terapika.com.tr/team.jpg"]);
});

test("guests can search keywords but direct page reads preserve the signed-in reference boundary", async () => {
  let reads = 0;
  const app = harness(async () => new Response(duckResults), "", async () => {
    reads++;
    return { status: 200, type: "text/html", url: "https://terapika.com.tr/", buf: Buffer.from("<title>Terapika</title>") };
  });
  await assert.rejects(app.search({ query: "https://terapika.com.tr/" }, null), { code: 401 });
  assert.equal(reads, 0);
  assert.equal(app.hits(), 0);
  assert.equal((await app.search({ query: "terapika web sitesi" }, null)).provider, "DuckDuckGo");
  assert.equal((await app.search({ query: "https://terapika.com.tr/" })).provider, "Doğrudan web");
  assert.equal(reads, 1);
});

test("private direct URLs and private final redirects cannot become research results", async () => {
  let fetches = 0;
  const app = harness(async () => { fetches++; throw new Error("Must not reach provider"); }, undefined,
    async () => { fetches++; return { url: "http://127.0.0.1/", status: 200, type: "text/html", buf: Buffer.from("private") }; });
  for (const url of ["http://127.0.0.1/", "http://[::1]/", "https://192.168.1.2/", "http://host.local/", "https://example.com:8443/", "javascript:alert(1)"]) {
    await assert.rejects(app.search({ query: url }), { code: 400 });
  }
  assert.equal(fetches, 0);
  await assert.rejects(app.search({ query: "https://example.com" }), { code: 400 });
  assert.equal(fetches, 1);
});

test("a verified raster URL is returned as an image while HTML claiming an image MIME is rejected", async () => {
  const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO0Z2ioAAAAASUVORK5CYII=", "base64");
  let buffer = bytes;
  const app = harness(() => assert.fail("No provider request"), "", async () => ({
    status: 200, type: "image/png", url: "https://example.com/image.png", buf: buffer,
  }));
  const result = await app.search({ query: "https://example.com/image.png" });
  assert.equal(result.provider, "Doğrudan görsel");
  assert.equal(result.images[0].url, "https://example.com/image.png");
  buffer = Buffer.from("<html><script>alert(1)</script></html>");
  await assert.rejects(app.search({ query: "https://example.com/image.png" }), { code: 422 });
});

test("Brave image search keeps source pages separate from validated image and thumbnail URLs", async () => {
  const app = harness(async (url, options) => {
    assert.equal(url.pathname, "/res/v1/images/search");
    assert.equal(url.searchParams.get("safesearch"), "strict");
    assert.equal(options.headers["X-Subscription-Token"], "images-key");
    return Response.json({ results: [
      { url: "https://example.com/coffee", title: "Coffee", properties: { url: "https://cdn.example.com/coffee.jpg" }, thumbnail: { src: "https://cdn.example.com/thumb.jpg" } },
      { url: "https://example.com/private", title: "Private", properties: { url: "http://127.0.0.1/private.png" } },
      { url: "javascript:alert(1)", title: "Unsafe source", properties: { url: "https://example.com/image.png" } },
    ] });
  }, "images-key");
  const result = await app.search({ query: "coffee", type: "images" });
  assert.equal(result.provider, "Brave Images");
  assert.equal(result.images.length, 1);
  assert.equal(result.sources[0].url, "https://example.com/coffee");
  assert.equal(result.sources[0].image, "https://cdn.example.com/coffee.jpg");
  assert.equal(result.images[0].thumbnail, "https://cdn.example.com/thumb.jpg");
});

test("image search without a key returns Commons images with source and attribution", async () => {
  const app = harness(async url => {
    assert.equal(url.hostname, "commons.wikimedia.org");
    assert.equal(url.searchParams.get("gsrnamespace"), "6");
    assert.equal(url.searchParams.get("gsrsearch"), "coffee");
    return Response.json({ batchcomplete: "", query: { pages: {
      1: { title: "File:Coffee.jpg", index: 1, imageinfo: [{ url: "https://upload.wikimedia.org/coffee.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:Coffee.jpg", mime: "image/jpeg",
        extmetadata: { LicenseShortName: { value: "CC BY-SA 4.0" }, Artist: { value: "<a>Photographer</a>" } } }] },
      2: { title: "File:Video.mp4", index: 2, imageinfo: [{ url: "https://upload.wikimedia.org/video.mp4", descriptionurl: "https://commons.wikimedia.org/wiki/File:Video.mp4", mime: "video/mp4" }] },
    } } });
  });
  const result = await app.search({ query: "coffee", type: "images" });
  assert.equal(result.provider, "Wikimedia Commons");
  assert.equal(result.images.length, 1);
  assert.equal(result.images[0].license, "CC BY-SA 4.0");
  assert.equal(result.images[0].credit, "Photographer");
  assert.equal(result.sources[0].url, "https://commons.wikimedia.org/wiki/File:Coffee.jpg");
});

test("Commons searches Turkish image subjects including manual commands without stripping meaningful terms", async () => {
  const queries = [];
  const app = harness(async url => {
    assert.equal(url.hostname, "commons.wikimedia.org");
    queries.push(url.searchParams.get("gsrsearch"));
    return Response.json({ batchcomplete: "" });
  });
  const cases = [
    ["kahve görselleri", "kahve"],
    ["kahve görselleri ara", "kahve"],
    ["Kahve FOTOĞRAFLARI gösterir misiniz lütfen?", "Kahve"],
    ["kahve resimleri bulabilir misin?", "kahve"],
    ["kahve görsellerini arayabilir misin", "kahve"],
    ["kahve resimleri lütfen", "kahve"],
    ["ara görselleri", "ara"],
    ["ara görselleri ara", "ara"],
    ["görsel tasarım", "görsel tasarım"],
    ["görsel tasarım göster", "görsel tasarım göster"],
    ["kahve görselleri ara kuşu", "kahve görselleri ara kuşu"],
    ["resimler", "resimler"],
  ];
  for (const [query] of cases) {
    const body = { query, type: "images" };
    await app.search(body);
    assert.equal(body.query, query);
  }
  assert.deepEqual(queries, cases.map(([, subject]) => subject));
});

test("the reusable service honours an already cancelled operation before any network work", async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(searchWeb("site örneği", { publicUrl, signal: controller.signal, fetcher: () => assert.fail("No request after abort") }), { name: "AbortError" });
});

test("invalid input, quota failures and cancellation preserve the operation's outcome", async () => {
  const app = harness(async () => new Response(null, { status: 429 }), "test-token");
  await assert.rejects(app.search({ query: " " }), { code: 400 });
  assert.equal(app.hits(), 0);
  await assert.rejects(app.search({ query: "Firefox" }), { code: 429 });

  const running = harness(async (_, { signal }) => new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  }));
  const pending = running.search({ query: "Firefox" });
  running.res.emit("close");
  assert.equal(await pending, null);
  assert.equal(running.res.listenerCount("close"), 0);
  assert.equal(running.active(), 0);
});
