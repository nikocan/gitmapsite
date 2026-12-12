import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  GEMINI_IMAGE_MODELS,
  resolveGeminiImageModel,
  parseReferenceImage,
  buildGeminiImagePayload,
  extractGeminiImages
} from "./gemini-image.mjs";

const serverPath = fileURLToPath(new URL("server.mjs", import.meta.url));
// 1x1 şeffaf PNG (geçerli minimal görsel)
const SAMPLE_PNG_B64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

test("Nano Banana model çözümleyici, istek gövdesi ve yanıt ayrıştırıcısı doğru çalışır", () => {
  assert.ok(GEMINI_IMAGE_MODELS.length >= 2);
  assert.equal(resolveGeminiImageModel("").id, "gemini-2.5-flash-image");
  assert.equal(resolveGeminiImageModel("nano-banana").id, "gemini-2.5-flash-image");
  assert.equal(resolveGeminiImageModel("nano-banana-pro").id, "gemini-3-pro-image-preview");
  assert.equal(resolveGeminiImageModel("google/gemini-2.5-flash-image").id, "gemini-2.5-flash-image");
  assert.equal(resolveGeminiImageModel("unknown-image-model"), null);

  const ref = parseReferenceImage("data:image/png;base64," + SAMPLE_PNG_B64);
  assert.equal(ref.mimeType, "image/png");
  assert.throws(() => parseReferenceImage("https://example.com/a.png"), TypeError);

  const payload = buildGeminiImagePayload({
    prompt: "Cam efektli 3B kahve fincanı",
    aspect: "16:9",
    style: "3d",
    referenceImage: ref
  });
  assert.equal(payload.generationConfig.imageConfig.aspectRatio, "16:9");
  assert.deepEqual(payload.generationConfig.responseModalities, ["TEXT", "IMAGE"]);
  assert.equal(payload.contents[0].parts.length, 2);
  assert.match(payload.contents[0].parts[0].text, /3D architectural render/i);

  const extracted = extractGeminiImages({
    candidates: [{
      content: {
        parts: [
          { text: "Hazır görsel." },
          { inlineData: { mimeType: "image/png", data: SAMPLE_PNG_B64 } }
        ]
      }
    }]
  });
  assert.equal(extracted.images.length, 1);
  assert.equal(extracted.images[0].data, "data:image/png;base64," + SAMPLE_PNG_B64);
  assert.equal(extracted.text, "Hazır görsel.");

  const blocked = extractGeminiImages({
    promptFeedback: { blockReason: "SAFETY" },
    candidates: []
  });
  assert.equal(blocked.images.length, 0);
  assert.equal(blocked.blockReason, "SAFETY");

  for (const [preset, expectedRe] of [
    ["mascot3d", /personal AI assistant mascot/i],
    ["sticker", /character badge illustration/i],
    ["appicon", /mobile app icon emblem/i],
    ["atmosphere", /fluid aurora waves/i]
  ]) {
    const p = buildGeminiImagePayload({ prompt: "Kişisel ajan", aspect: "1:1", style: preset });
    assert.match(p.contents[0].parts[0].text, expectedRe);
  }
});

test("/api/media/gemini-image: platform anahtarıyla kredi düşer, hatada kesmez, BYOK 0 kredi harcar", async (t) => {
  const received = [];
  let mode = "ok";
  const mockGemini = http.createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : {};
    received.push({ url: req.url, headers: req.headers, body });
    res.setHeader("Content-Type", "application/json");
    if (req.url.endsWith("/models")) {
      return res.end(JSON.stringify({ data: [{ id: "gemini-2.5-flash" }] }));
    }
    if (mode === "rate_limit") {
      res.writeHead(429);
      return res.end(JSON.stringify({ error: { message: "Quota exceeded" } }));
    }
    if (mode === "safety") {
      res.writeHead(200);
      return res.end(JSON.stringify({ promptFeedback: { blockReason: "SAFETY" }, candidates: [] }));
    }
    res.writeHead(200);
    res.end(JSON.stringify({
      candidates: [{
        content: {
          parts: [
            { text: "Nano Banana görseli oluşturuldu." },
            { inlineData: { mimeType: "image/png", data: SAMPLE_PNG_B64 } }
          ]
        }
      }]
    }));
  });
  mockGemini.listen(0, "127.0.0.1");
  await once(mockGemini, "listening");

  const dir = mkdtempSync(join(tmpdir(), "gitmapp-nb-"));
  const env = {
    ...process.env,
    PORT: "0",
    DB_PATH: join(dir, "db"),
    SECRET: crypto.randomBytes(32).toString("hex"),
    GEMINI_API_KEY: "test-platform-gemini-key",
    TEST_GEMINI_IMAGE_BASE: "http://127.0.0.1:" + mockGemini.address().port,
    OPENROUTER_API_KEY: "",
    ANTHROPIC_API_KEY: "",
    OPENAI_API_KEY: "",
    DEEPSEEK_API_KEY: ""
  };
  const child = spawn(process.execPath, [serverPath], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => {
    mockGemini.close();
    if (child.exitCode === null) {
      const end = once(child, "exit");
      child.kill();
      await end;
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const base = "http://127.0.0.1:" + (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const req = async (method, path, body, token) => {
    const r = await fetch(base + "/api/" + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: body == null ? undefined : JSON.stringify(body)
    });
    return { status: r.status, ...(await r.json().catch(() => ({}))) };
  };

  // Girişsiz istek reddedilir
  assert.equal((await req("POST", "media/gemini-image", { prompt: "3B küre" })).status, 401);

  const reg = await req("POST", "auth/register", { email: "nb@example.test", password: "uzun-bir-sifre-1", name: "NB" });
  assert.equal(reg.status, 200);
  const token = reg.token;
  const initialCredits = reg.user.credits;

  const models = await req("GET", "media/gemini-image/models", null, token);
  assert.equal(models.status, 200);
  assert.equal(models.available, true);
  assert.equal(models.source, "platform");

  // Kısa istem 400 döner
  assert.equal((await req("POST", "media/gemini-image", { prompt: "ab" }, token)).status, 400);

  // Platform anahtarıyla Nano Banana üretimi (2 kredi)
  const gen = await req("POST", "media/gemini-image", {
    prompt: "Modern 3B cam arayüz çekirdeği",
    model: "nano-banana",
    aspect: "16:9",
    style: "3d"
  }, token);
  assert.equal(gen.status, 200);
  assert.equal(gen.model, "gemini-2.5-flash-image");
  assert.equal(gen.source, "platform");
  assert.equal(gen.credits, 2);
  assert.equal(gen.images.length, 1);
  assert.ok(gen.images[0].data.startsWith("data:image/png;base64,"));

  // API anahtarı URL'de değil, yalnızca x-goog-api-key başlığında gider
  const lastCall = received.at(-1);
  assert.equal(lastCall.headers["x-goog-api-key"], "test-platform-gemini-key");
  assert.ok(!lastCall.url.includes("test-platform-gemini-key"));
  assert.equal(lastCall.body.generationConfig.imageConfig.aspectRatio, "16:9");

  const afterPlatform = await req("GET", "auth/me", null, token);
  assert.equal(afterPlatform.user.credits, initialCredits - 2);

  // Upstream 429 ve güvenlik blokunda kredi kesilmez
  mode = "rate_limit";
  assert.equal((await req("POST", "media/gemini-image", { prompt: "Test kota" }, token)).status, 429);
  mode = "safety";
  assert.equal((await req("POST", "media/gemini-image", { prompt: "Test güvenlik" }, token)).status, 400);
  const afterErrors = await req("GET", "auth/me", null, token);
  assert.equal(afterErrors.user.credits, initialCredits - 2, "hatalı isteklerde kredi kesilmemeli");

  // Nano Banana Pro (3 kredi)
  mode = "ok";
  const pro = await req("POST", "media/gemini-image", {
    prompt: "Editoryal kahve dükkanı vitrini",
    model: "nano-banana-pro",
    aspect: "1:1"
  }, token);
  assert.equal(pro.status, 200);
  assert.equal(pro.model, "gemini-3-pro-image-preview");
  assert.equal(pro.credits, 3);
  const afterPro = await req("GET", "auth/me", null, token);
  assert.equal(afterPro.user.credits, initialCredits - 5);
});

test("registerGeminiImageRoutes: BYOK anahtarı 0 kredi harcar, anahtar yoksa 412 döner", async () => {
  const { registerGeminiImageRoutes } = await import("./gemini-image.mjs");
  const handlers = new Map();
  let hasByok = false;
  let capturedKey = "";
  const route = (method, path, fn) => handlers.set(method + " " + path, fn);
  const need = (cond, status, message) => {
    if (!cond) {
      const err = new Error(message);
      err.status = status;
      throw err;
    }
  };
  const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
  const q = (sql) => ({
    get() {
      if (sql.includes("user_keys")) return hasByok ? { enc: "enc-byok-key" } : null;
      return { credits: 10 };
    },
    run() { return { changes: 1 }; }
  });

  registerGeminiImageRoutes({
    route,
    need,
    str,
    q,
    decKey: () => "AIza-user-byok-secret-123456",
    getPlatformKey: () => "",
    getBaseUrl: () => "https://generativelanguage.googleapis.com",
    fetchImpl: async (url, opt) => {
      capturedKey = opt.headers["x-goog-api-key"];
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: SAMPLE_PNG_B64 } }] } }]
        })
      };
    }
  });

  const post = handlers.get("POST /api/media/gemini-image");
  const getModels = handlers.get("GET /api/media/gemini-image/models");
  const user = { id: "u-byok" };

  // Anahtar yokken available: false ve POST 412 döner
  assert.equal(getModels({ user }).available, false);
  await assert.rejects(() => post({ user, body: { prompt: "Test görsel" } }), (err) => err.status === 412);

  // Kullanıcı kendi Gemini anahtarını bağladığında source: "byok" ve credits: 0
  hasByok = true;
  assert.equal(getModels({ user }).source, "byok");
  const res = await post({ user, body: { prompt: "3B neon cam küre", model: "nano-banana", aspect: "1:1" } });
  assert.equal(res.source, "byok");
  assert.equal(res.credits, 0);
  assert.equal(capturedKey, "AIza-user-byok-secret-123456");
  assert.equal(res.images.length, 1);
});

test("v7.3.0: Nano Banana 3 çözünürlük/şeffaf zemin/SVG XSS temizliği ve 404 otomatik yedek zinciri", async () => {
  const nb = await import("./gemini-image.mjs");
  assert.equal(nb.resolveGeminiImageModel("nano-banana-3").id, "gemini-nano-banana-3");
  assert.equal(nb.resolveGeminiImageModel("nb3").id, "gemini-nano-banana-3");
  assert.equal(nb.resolveGeminiImageModel("").id, "gemini-2.5-flash-image");

  const payload = nb.buildGeminiImagePayload({
    prompt: "Cam efektli ürün logosu",
    aspect: "16:9",
    style: "spatial",
    background: "TRANSPARENT",
    resolution: "4K",
    task: "SVG_LAYERING"
  });
  assert.equal(payload.generationConfig.imageConfig.background, "TRANSPARENT");
  assert.equal(payload.generationConfig.imageConfig.imageSize, "4K");
  assert.equal(payload.generationConfig.imageConfig.task, "SVG_LAYERING");

  const basePayload = nb.buildGeminiImagePayload({ prompt: "Basit sahne", aspect: "1:1" });
  assert.deepEqual(basePayload.generationConfig.imageConfig, { aspectRatio: "1:1" });

  const dirtySvg = `<svg viewBox="0 0 24 24" onload="alert(1)"><script>evil()</script><iframe src="https://x.test"></iframe><a href="javascript:alert(2)"><rect width="10" height="10"/></a></svg>`;
  const cleanSvg = nb.sanitizeSvgMarkup(dirtySvg);
  assert.doesNotMatch(cleanSvg, /<script|<iframe|onload=|javascript:/i);
  assert.match(cleanSvg, /<rect width="10" height="10"\/>/);

  const parsedSvg = nb.extractGeminiImages({
    candidates: [{
      content: {
        parts: [{ text: "Katmanlı çıktı:\n```svg\n" + dirtySvg + "\n```" }]
      }
    }]
  });
  assert.equal(parsedSvg.layers.length, 1);
  assert.equal(parsedSvg.images.length, 1);
  assert.equal(parsedSvg.images[0].mimeType, "image/svg+xml");

  // 404 otomatik yedek testi (NB3 4 kredi -> Pro 3 kredi kesilir, ekstra alanlar temizlenir)
  const calls = [];
  let remainingCredits = 10;
  const routes = new Map();
  nb.registerGeminiImageRoutes({
    route: (m, p, fn) => routes.set(m + " " + p, fn),
    need: (cond, status, msg) => { if (!cond) { const e = new Error(msg); e.status = status; throw e; } },
    str: (v, max) => (typeof v === "string" ? v.slice(0, max) : ""),
    q: (sql) => ({
      get() {
        if (sql.includes("user_keys")) return null;
        return { credits: remainingCredits };
      },
      run(...args) {
        if (sql.includes("UPDATE users SET credits")) {
          remainingCredits -= Number(args[0] || 0);
        }
        return { changes: 1 };
      }
    }),
    decKey: () => "",
    getPlatformKey: () => "plat-test-key",
    getBaseUrl: () => "https://generativelanguage.googleapis.com",
    fetchImpl: async (url, opt) => {
      const parsedBody = JSON.parse(opt.body);
      calls.push({ url: String(url), body: parsedBody });
      if (String(url).includes("gemini-nano-banana-3")) {
        return {
          ok: false,
          status: 404,
          json: async () => ({ error: { message: "Model not found" } })
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: SAMPLE_PNG_B64 } }] } }]
        })
      };
    }
  });

  const user = { id: "u-fallback" };
  const modelsRes = routes.get("GET /api/media/gemini-image/models")({ user });
  assert.deepEqual(modelsRes.resolutions, ["1K", "2K", "4K"]);
  assert.equal(modelsRes.defaultSpatialModel, "nano-banana-3");

  const postRes = await routes.get("POST /api/media/gemini-image")({
    user,
    body: {
      prompt: "Şeffaf 3B neon ikon",
      model: "nano-banana-3",
      aspect: "16:9",
      style: "spatial",
      background: "TRANSPARENT",
      resolution: "4K",
      task: "SVG_LAYERING"
    }
  });
  assert.equal(calls.length, 2);
  assert.ok(calls[0].url.includes("gemini-nano-banana-3"));
  assert.equal(calls[0].body.generationConfig.imageConfig.imageSize, "4K");
  assert.ok(calls[1].url.includes("gemini-3-pro-image-preview"));
  assert.equal(calls[1].body.generationConfig.imageConfig.imageSize, undefined);
  assert.equal(postRes.fallbackFrom, "gemini-nano-banana-3");
  assert.equal(postRes.servedModel, "gemini-3-pro-image-preview");
  assert.equal(postRes.credits, 3);
  assert.equal(remainingCredits, 7);
});

