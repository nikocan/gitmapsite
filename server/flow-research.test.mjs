import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { registerFlowResearch } from "./flow-research.mjs";
import { publicUrl } from "./web-reference.mjs";

function harness(fetcher, braveKey) {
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
  });
  const res = new EventEmitter();
  return { search: body => handler({ body, res }), res, hits: () => limits, active: () => active };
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

test("without a key, Turkish Wikipedia attribution and permanent links are explicit", async () => {
  const app = harness(async url => {
    assert.equal(url.hostname, "tr.wikipedia.org");
    assert.equal(url.searchParams.get("srsearch"), "İstanbul");
    return Response.json({ query: { search: [{ pageid: 12, title: "İstanbul", snippet: "<span>Şehir</span>" }] } });
  });
  assert.deepEqual(await app.search({ query: "İstanbul" }), {
    provider: "Türkçe Vikipedi",
    sources: [{ url: "https://tr.wikipedia.org/?curid=12", title: "İstanbul", snippet: "Şehir" }],
  });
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
