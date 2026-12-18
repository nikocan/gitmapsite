import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  GEMINI_IMAGE_MODELS,
  resolveGeminiImageModel,
  parseReferenceImage,
  buildGeminiImagePayload,
  extractGeminiImages,
  sanitizeSvgMarkup,
  registerGeminiImageRoutes
} from "./gemini-image.mjs";

const SAMPLE_PNG_B64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const KEY = "AIzaSyTestGeminiImageKey123456789";

function imageFixture(t, { fetchImpl } = {}) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, credits INTEGER);
    CREATE TABLE user_keys(user_id TEXT, provider TEXT, enc TEXT);
    CREATE TABLE credit_log(user_id TEXT, amount INTEGER, reason TEXT);
    CREATE TABLE usage(user_id TEXT, kind TEXT, provider TEXT, model TEXT, tokens INTEGER, credits INTEGER, requested TEXT, served TEXT);
    INSERT INTO users VALUES('u1', 10), ('u2', 0), ('admin-1', 0);
  `);
  const routes = new Map();
  const calls = [];
  registerGeminiImageRoutes({
    route: (m, p, fn) => routes.set(m + " " + p, fn),
    need: (cond, status, msg) => {
      if (!cond) throw Object.assign(new Error(msg), { status });
    },
    str: (v, max, name, req) => {
      if (v == null || v === "") {
        if (req) throw Object.assign(new Error(name + " gerekli"), { status: 400 });
        return null;
      }
      if (typeof v !== "string" || v.length > max) throw Object.assign(new Error(name + " geçersiz"), { status: 400 });
      return v;
    },
    q: sql => db.prepare(sql),
    decKey: v => v,
    getPlatformKey: () => KEY,
    getBaseUrl: () => "https://mock-gemini.example",
    isAdmin: u => u?.id === "admin-1",
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), init, body: init?.body ? JSON.parse(init.body) : null });
      if (fetchImpl) return fetchImpl(url, init);
      return new Response(JSON.stringify({
        candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: SAMPLE_PNG_B64 } }] } }]
      }), { status: 200 });
    }
  });
  return {
    db,
    calls,
    call: (method, path, body, user = { id: "u1" }, extra = {}) =>
      routes.get(method + " " + path)({ user, body, params: extra.params || {}, url: extra.url, res: extra.res })
  };
}

test("gemini-image helpers: resolve model, reject GPT/OpenAI, sanitize SVG and extract image", () => {
  assert.ok(GEMINI_IMAGE_MODELS.length >= 3);
  assert.equal(resolveGeminiImageModel("").id, "gemini-2.5-flash-image");
  assert.equal(resolveGeminiImageModel("auto").id, "gemini-2.5-flash-image");
  assert.equal(resolveGeminiImageModel("image-detail").id, "gemini-nano-banana-3");
  assert.equal(resolveGeminiImageModel("nano-banana-pro").id, "gemini-3-pro-image-preview");
  assert.equal(resolveGeminiImageModel("gpt-image-2.6-flare"), null);
  assert.equal(resolveGeminiImageModel("dall-e-3"), null);

  const ref = parseReferenceImage("data:image/png;base64," + SAMPLE_PNG_B64);
  assert.equal(ref.mimeType, "image/png");
  assert.throws(() => parseReferenceImage("https://example.com/a.png"), TypeError);

  const payload = buildGeminiImagePayload({
    prompt: "Cam efektli ikon",
    aspect: "16:9",
    style: "spatial",
    background: "TRANSPARENT",
    resolution: "4K",
    task: "SVG_LAYERING"
  });
  assert.equal(payload.generationConfig.imageConfig.aspectRatio, "16:9");
  assert.equal(payload.generationConfig.imageConfig.background, "TRANSPARENT");
  assert.equal(payload.generationConfig.imageConfig.imageSize, "4K");
  assert.equal(payload.generationConfig.imageConfig.task, "SVG_LAYERING");

  const dirtySvg = `<svg viewBox="0 0 24 24" onload="alert(1)"><script>evil()</script><a href="javascript:alert(2)"><rect width="10" height="10"/></a></svg>`;
  const cleanSvg = sanitizeSvgMarkup(dirtySvg);
  assert.doesNotMatch(cleanSvg, /<script|onload=|javascript:/i);
  assert.match(cleanSvg, /<rect width="10" height="10"\/>/);

  const extracted = extractGeminiImages({
    candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: SAMPLE_PNG_B64 } }] } }]
  });
  assert.equal(extracted.images.length, 1);
  assert.equal(extracted.images[0].data, "data:image/png;base64," + SAMPLE_PNG_B64);
});

test("gemini-image routes: generates image, persists asset, charges member, spares admin, and retires openai-image", async t => {
  const f = imageFixture(t);

  // Retired OpenAI image endpoints always return 410
  await assert.rejects(() => f.call("GET", "/api/media/openai-image/models"), { status: 410 });
  await assert.rejects(() => f.call("POST", "/api/media/openai-image", { prompt: "Logo" }), { status: 410 });
  await assert.rejects(() => f.call("POST", "/api/media/gemini-image", { prompt: "Logo", provider: "openai" }), { status: 410 });
  await assert.rejects(() => f.call("POST", "/api/media/gemini-image", { prompt: "Logo", provider: "chatgpt" }), { status: 410 });

  // Normal member generates image, gets assetId, pays credits
  const res = await f.call("POST", "/api/media/gemini-image", { prompt: "Modern minimal logo", aspect: "16:9" }, { id: "u1" });
  assert.equal(res.ok, true);
  assert.equal(res.provider, "gemini");
  assert.equal(res.credits, 2);
  assert.equal(res.images.length, 1);
  const assetId = res.images[0].assetId;
  assert.match(assetId, /^img_/);
  assert.equal(f.db.prepare("SELECT credits FROM users WHERE id='u1'").get().credits, 8);

  // Asset belongs only to owner
  const fetched = await f.call("GET", "/api/media/assets/:id", null, { id: "u1" }, { params: { id: assetId } });
  assert.equal(fetched.id, assetId);
  await assert.rejects(() => f.call("GET", "/api/media/assets/:id", null, { id: "u2" }, { params: { id: assetId } }), { status: 404 });

  // Member with 0 credits gets 402; admin with 0 credits succeeds with 0 credits charged
  await assert.rejects(() => f.call("POST", "/api/media/gemini-image", { prompt: "Logo" }, { id: "u2" }), { status: 402 });
  const adminRes = await f.call("POST", "/api/media/gemini-image", { prompt: "Logo" }, { id: "admin-1" });
  assert.equal(adminRes.credits, 0);
  assert.equal(f.db.prepare("SELECT credits FROM users WHERE id='admin-1'").get().credits, 0);
});
