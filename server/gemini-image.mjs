// Antigravity / Google Gemini Image (Nano Banana) Görsel Üretim Modülü
// Dış bağımlılık yok; Node 22 standart fetch ve yerleşik doğrulamalarla çalışır.
import { randomUUID } from "node:crypto";
import { geminiKey, isBlockedOpenAIModel } from "./ai-providers.mjs";

export const GEMINI_IMAGE_MODELS = Object.freeze([
  {
    id: "gemini-2.5-flash-image",
    alias: "nano-banana",
    label: "Nano Banana",
    description: "Hızlı ve yüksek kaliteli görsel üretim (Gemini 2.5 Flash Image)",
    credits: 2,
    capabilities: { transparent: false, svgLayering: false, upscale: true, maxResolution: "2K" }
  },
  {
    id: "gemini-3-pro-image-preview",
    alias: "nano-banana-pro",
    label: "Nano Banana Pro",
    description: "Yüksek detay, tipografi ve stüdyo kalitesi (Gemini 3 Pro Image)",
    credits: 3,
    capabilities: { transparent: true, svgLayering: false, upscale: true, maxResolution: "2K" }
  },
  {
    id: "gemini-nano-banana-3",
    alias: "nano-banana-3",
    aliases: ["nb3", "nanobanana3", "nano-banana3"],
    label: "Nano Banana 3",
    description: "Yeni nesil 4K, şeffaf zemin ve katmanlı görsel üretim (Nano Banana 3)",
    credits: 4,
    capabilities: { transparent: true, svgLayering: true, upscale: true, maxResolution: "4K" }
  },
  {
    id: "gemini-2.0-flash-preview-image-generation",
    alias: "gemini-2-image",
    label: "Gemini 2.0 Image",
    description: "Uyumlu yedek Gemini görsel üretim modeli",
    credits: 2,
    capabilities: { transparent: false, svgLayering: false, upscale: false, maxResolution: "1K" }
  }
]);

export const GEMINI_IMAGE_ASPECTS = Object.freeze(["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3"]);
export const GEMINI_IMAGE_RESOLUTIONS = Object.freeze(["1K", "2K", "4K"]);
export const GEMINI_IMAGE_TASKS = Object.freeze(["GENERATE", "SVG_LAYERING", "UPSCALE"]);
export const GEMINI_IMAGE_BACKGROUNDS = Object.freeze(["AUTO", "TRANSPARENT"]);

export const GEMINI_STYLE_PRESETS = Object.freeze({
  editorial: "Editorial art direction, balanced studio lighting, refined negative space, crisp composition.",
  "3d": "High-craft 3D architectural render, subtle translucent glass reflections, precision lighting, clean geometry.",
  product: "Commercial studio product photography, soft directional rim light, tactile textures, clean backdrop.",
  minimal: "Minimalist modern visual language, restrained palette, clean hairline geometry, calm balance.",
  ui: "Clean high-resolution interface showcase artwork, crisp typography clarity, balanced visual hierarchy.",
  spatial: "Frameless widescreen spatial interface artwork, luminous dark obsidian glass planes, subtle chromatic rim lighting, floating depth.",
  motion: "Dynamic kinetic card sequence aesthetic, crisp motion-ready layers, high-contrast depth separation, clean edges.",
  mascot3d: "Playful tactile 3D iridescent glass and soft matte personal AI assistant mascot, centered composition, studio rim lighting, clean dark neutral backdrop, no text.",
  sticker: "Modern playful flat-3D character badge illustration, smooth rounded shapes, vibrant harmonious palette, clean centered emblem, no text.",
  appicon: "Clean square mobile app icon emblem, centered minimalist 3D symbol with generous safe padding for maskable crop, luminous gradient depth, no text.",
  atmosphere: "Serene minimalist 3D fluid aurora waves and soft luminous bokeh light trails on deep midnight background, calm futuristic ambient backdrop, no text."
});

const MODEL_LOOKUP = new Map();
for (const entry of GEMINI_IMAGE_MODELS) {
  MODEL_LOOKUP.set(entry.id.toLowerCase(), entry);
  MODEL_LOOKUP.set(entry.alias.toLowerCase(), entry);
  if (Array.isArray(entry.aliases)) {
    for (const extra of entry.aliases) {
      MODEL_LOOKUP.set(String(extra).toLowerCase(), entry);
    }
  }
}

const DATA_IMAGE_RE = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;
const MAX_REF_BYTES = 4_000_000;
const MAX_OUTPUT_BYTES = 8_000_000;
const MAX_SVG_CHARS = 512_000;
const FALLBACK_ERROR_RE = /not found|not supported|unknown name|unknown field|unrecognized|invalid.*(?:field|argument|imagesize|background|task|model)/i;

export function resolveGeminiImageModel(requested) {
  const raw = String(requested || "").trim().toLowerCase().replace(/^google\//, "");
  if (!raw || raw === "auto" || raw === "image-auto" || raw === "image-fast") {
    return GEMINI_IMAGE_MODELS[0];
  }
  if (raw === "image-detail") {
    return MODEL_LOOKUP.get("nano-banana-3") || GEMINI_IMAGE_MODELS[1];
  }
  if (isBlockedOpenAIModel(raw)) return null;
  return MODEL_LOOKUP.get(raw) || null;
}

export function normalizeAspect(aspect) {
  const value = String(aspect || "1:1").trim();
  return GEMINI_IMAGE_ASPECTS.includes(value) ? value : "1:1";
}

export function normalizeResolution(value) {
  const upper = String(value || "").trim().toUpperCase();
  return GEMINI_IMAGE_RESOLUTIONS.includes(upper) ? upper : "";
}

export function normalizeTask(value) {
  const raw = String(value || "").trim().toUpperCase().replace(/-/g, "_");
  if (raw === "SVG" || raw === "SVG_LAYERING" || raw === "SVGLAYERING") return "SVG_LAYERING";
  if (raw === "UPSCALE" || raw === "4K_UPSCALE") return "UPSCALE";
  return "GENERATE";
}

export function normalizeBackground(value) {
  if (value === true) return "TRANSPARENT";
  const raw = String(value || "").trim().toLowerCase();
  if (raw === "transparent" || raw === "seffaf" || raw === "şeffaf") return "TRANSPARENT";
  return "AUTO";
}

export function parseReferenceImage(dataUrl) {
  if (dataUrl == null || dataUrl === "") return null;
  if (typeof dataUrl !== "string") throw new TypeError("Referans görsel metin biçiminde olmalı.");
  const match = DATA_IMAGE_RE.exec(dataUrl.trim());
  if (!match) throw new TypeError("Referans görsel PNG, JPEG veya WebP veri adresi olmalı.");
  const [, mimeType, base64] = match;
  const approxBytes = Math.floor((base64.length * 3) / 4);
  if (approxBytes > MAX_REF_BYTES) throw new TypeError("Referans görsel en fazla 4 MB olabilir.");
  return { mimeType, data: base64 };
}

export function buildGeminiImagePayload({
  prompt,
  aspect = "1:1",
  style = "",
  referenceImage = null,
  background = "AUTO",
  resolution = "",
  task = "GENERATE",
  includeExtras = true
}) {
  const cleanPrompt = String(prompt || "").trim();
  const styleHint = GEMINI_STYLE_PRESETS[String(style || "").trim().toLowerCase()] || "";
  const normBg = normalizeBackground(background);
  const normRes = normalizeResolution(resolution);
  const normTask = normalizeTask(task);

  const directions = [];
  if (styleHint) directions.push("Visual direction: " + styleHint);
  if (normBg === "TRANSPARENT") {
    directions.push("Background requirement: Isolated subject on a clean transparent alpha background with crisp silhouettes and no studio backdrop.");
  }
  if (normTask === "SVG_LAYERING") {
    directions.push("Layer requirement: Modular vector-clean layered composition with clearly separated foreground, mid-ground, and UI accent elements.");
  } else if (normTask === "UPSCALE") {
    directions.push("Upscale requirement: Ultra-sharp high-resolution enhancement preserving geometry, textures, lighting, and edge clarity.");
  }

  const fullPrompt = directions.length ? `${cleanPrompt}\n\n${directions.join("\n")}` : cleanPrompt;
  const parts = [{ text: fullPrompt }];
  if (referenceImage) {
    parts.push({ inlineData: { mimeType: referenceImage.mimeType, data: referenceImage.data } });
  }

  const imageConfig = {
    aspectRatio: normalizeAspect(aspect)
  };
  if (includeExtras !== false) {
    if (normBg === "TRANSPARENT") imageConfig.background = "TRANSPARENT";
    if (normRes) imageConfig.imageSize = normRes;
    if (normTask !== "GENERATE") imageConfig.task = normTask;
  }

  return {
    contents: [{ role: "user", parts }],
    generationConfig: {
      responseModalities: ["TEXT", "IMAGE"],
      imageConfig
    }
  };
}

export function sanitizeSvgMarkup(svgText) {
  const raw = String(svgText || "").trim();
  if (!raw || raw.length > MAX_SVG_CHARS) return "";
  const match = /<svg\b[\s\S]*?<\/svg>/i.exec(raw);
  if (!match) return "";
  let cleaned = match[0];
  cleaned = cleaned.replace(/<\s*(script|iframe|object|embed|foreignObject)\b[\s\S]*?<\/\s*\1\s*>/gi, "");
  cleaned = cleaned.replace(/<\s*(script|iframe|object|embed|foreignObject)\b[^>]*\/?>/gi, "");
  cleaned = cleaned.replace(/<\s*use\b[^>]*(?:xlink:)?href\s*=\s*(?:"(?:https?:|\/\/|data:)[^"]*"|'(?:https?:|\/\/|data:)[^']*')[^>]*\/?>(?:\s*<\/\s*use\s*>)?/gi, "");
  cleaned = cleaned.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  cleaned = cleaned.replace(/(href|xlink:href|src)\s*=\s*(?:"\s*(?:javascript|vbscript|data:text\/html)[^"]*"|'\s*(?:javascript|vbscript|data:text\/html)[^']*')/gi, "$1=\"#\"");
  if (!/^<svg\b/i.test(cleaned) || !/<\/svg>$/i.test(cleaned)) return "";
  return cleaned;
}

export function extractGeminiImages(responseJson) {
  const candidates = Array.isArray(responseJson?.candidates) ? responseJson.candidates : [];
  const images = [];
  const layers = [];
  const texts = [];
  let blockReason = responseJson?.promptFeedback?.blockReason || "";

  const pushSvgLayer = (svgMarkup, alsoAddImage = true) => {
    const cleanSvg = sanitizeSvgMarkup(svgMarkup);
    if (!cleanSvg) return;
    const b64 = Buffer.from(cleanSvg, "utf8").toString("base64");
    const dataUrl = `data:image/svg+xml;base64,${b64}`;
    layers.push({
      index: layers.length,
      mimeType: "image/svg+xml",
      label: `Katman ${layers.length + 1}`,
      data: dataUrl
    });
    if (alsoAddImage) {
      images.push({
        mimeType: "image/svg+xml",
        data: dataUrl,
        url: dataUrl
      });
    }
  };

  for (const cand of candidates) {
    if (!blockReason && cand?.finishReason && ["SAFETY", "IMAGE_SAFETY", "PROHIBITED_CONTENT"].includes(cand.finishReason)) {
      blockReason = cand.finishReason;
    }
    const parts = Array.isArray(cand?.content?.parts) ? cand.content.parts : [];
    for (const part of parts) {
      if (typeof part?.text === "string" && part.text.trim()) {
        const textPart = part.text.trim();
        texts.push(textPart);
        const fencedSvg = /```svg\s*([\s\S]*?)```/gi;
        let foundFenced = false;
        let m;
        while ((m = fencedSvg.exec(textPart)) !== null) {
          foundFenced = true;
          pushSvgLayer(m[1], false);
        }
        if (!foundFenced && /<svg\b[\s\S]*?<\/svg>/i.test(textPart)) {
          const inlineSvgs = textPart.match(/<svg\b[\s\S]*?<\/svg>/gi) || [];
          for (const svgItem of inlineSvgs.slice(0, 6)) {
            pushSvgLayer(svgItem, false);
          }
        }
      }
      const inline = part?.inlineData || part?.inline_data;
      if (inline && typeof inline.data === "string" && inline.data.length > 16) {
        const mime = String(inline.mimeType || inline.mime_type || "image/png").split(";")[0].toLowerCase();
        if (mime === "image/svg+xml") {
          const approxBytes = Math.floor((inline.data.length * 3) / 4);
          if (approxBytes > MAX_OUTPUT_BYTES) continue;
          const decoded = Buffer.from(inline.data, "base64").toString("utf8");
          pushSvgLayer(decoded, true);
          continue;
        }
        if (!/^image\/(png|jpeg|webp)$/.test(mime)) continue;
        const approxBytes = Math.floor((inline.data.length * 3) / 4);
        if (approxBytes > MAX_OUTPUT_BYTES) continue;
        const data = `data:${mime};base64,${inline.data}`;
        images.push({
          mimeType: mime,
          data,
          url: data
        });
      }
    }
  }

  if (!images.length && layers.length) {
    images.push({
      mimeType: "image/svg+xml",
      data: layers[0].data,
      url: layers[0].data
    });
  }

  return {
    images,
    layers,
    text: texts.join("\n").trim(),
    blockReason
  };
}

export function registerGeminiImageRoutes({
  route,
  need,
  str,
  q,
  decKey,
  getPlatformKey,
  getBaseUrl,
  useAi,
  fetchImpl = fetch,
  isAdmin = () => false
}) {
  q("CREATE TABLE IF NOT EXISTS generated_media(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,mime_type TEXT NOT NULL,body BLOB NOT NULL,model TEXT,created TEXT DEFAULT (datetime('now')))").run();
  const activeUsers = new Set();

  const ownedAsset = (user, id) => {
    if (!user?.id || !/^img_[0-9a-f-]{36}$/.test(String(id || ""))) return null;
    const row = q("SELECT id,mime_type,body,model,created FROM generated_media WHERE id=? AND user_id=?").get(id, user.id);
    return row
      ? {
          id: row.id,
          mimeType: row.mime_type,
          data: "data:" + row.mime_type + ";base64," + Buffer.from(row.body).toString("base64"),
          model: row.model,
          created: row.created
        }
      : null;
  };

  route("GET", "/api/media/assets/:id", async ({ user, params, res }) => {
    res?.setHeader?.("Cache-Control", "private, no-store");
    need(user, 401, "Giriş yapın");
    const asset = ownedAsset(user, params.id);
    need(asset, 404, "Görsel bulunamadı.");
    return asset;
  });

  const validateKey = (value) => {
    const k = geminiKey(value);
    need(k, 412, "Kayıtlı anahtar Google Gemini bağlantısı için geçerli değil.");
    return k;
  };

  const resolveKey = (user, requested) => {
    if (requested === "openai" || requested === "chatgpt") {
      need(false, 410, "Bu görsel sağlayıcısı kaldırıldı. Antigravity görsel üretimini kullan.");
    }
    need(!requested || ["gitmapp", "gemini"].includes(requested), 400, "Görsel üretimi için Gitmapp veya Google Gemini hesabını seç.");
    const platform = String(getPlatformKey?.() || "").trim();
    if (requested === "gemini") {
      const row = q("SELECT enc FROM user_keys WHERE user_id=? AND provider='gemini'").get(user.id);
      need(row?.enc, 412, "Google Gemini API anahtarı bağlı değil.");
      return { key: validateKey(decKey(row.enc)), source: "byok" };
    }
    if (requested !== "gitmapp") {
      const row = q("SELECT enc FROM user_keys WHERE user_id=? AND provider='gemini'").get(user.id);
      if (row?.enc) return { key: validateKey(decKey(row.enc)), source: "byok" };
    }
    return platform ? { key: validateKey(platform), source: "platform" } : null;
  };

  const getCatalogue = ({ user, url }) => {
    need(user, 401, "Giriş yapın");
    const requested = url?.searchParams?.get("provider");
    const resolved = resolveKey(user, requested);
    return {
      provider: "gemini",
      available: !!resolved,
      configured: !!resolved,
      source: resolved?.source || null,
      models: resolved ? GEMINI_IMAGE_MODELS : [],
      aspects: GEMINI_IMAGE_ASPECTS,
      styles: Object.keys(GEMINI_STYLE_PRESETS),
      resolutions: GEMINI_IMAGE_RESOLUTIONS,
      tasks: GEMINI_IMAGE_TASKS,
      backgrounds: GEMINI_IMAGE_BACKGROUNDS,
      defaultSpatialModel: "nano-banana-3",
      error: resolved ? null : "Google Gemini görsel servisi yapılandırılmadı."
    };
  };

  const generate = async ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    need(body?.kind !== "video" && body?.type !== "video", 409, "Bu sürümde yeni video üretimi kullanılamıyor. Mevcut videonu yükleyip düzenleyebilirsin.");
    const prompt = (str(body?.prompt, 2000, "Görsel tarifi", true) || "").trim();
    need(prompt.length >= 3, 400, "Üretilecek görseli en az 3 karakterle tarif et");

    const modelDef = resolveGeminiImageModel(body?.model);
    need(modelDef, 400, "Geçersiz Nano Banana / Gemini görsel modeli seçildi");

    const aspect = normalizeAspect(body?.aspect);
    const style = typeof body?.style === "string" ? body.style.trim().toLowerCase() : "";
    const background = normalizeBackground(body?.background);
    const resolution = normalizeResolution(body?.resolution || body?.imageSize);
    const task = normalizeTask(body?.task);
    const hasExtras = background === "TRANSPARENT" || !!resolution || task !== "GENERATE";

    let refImage = null;
    try {
      refImage = parseReferenceImage(body?.referenceImage || body?.image);
    } catch (err) {
      need(false, 400, err.message);
    }
    need(task !== "UPSCALE" || refImage, 400, "Görseli iyileştirmek için önce bir referans görsel ekle.");

    const keyInfo = resolveKey(user, body?.provider);
    need(
      keyInfo,
      412,
      "Görsel üretmek için sunucuda GEMINI_API_KEY tanımlanmalı veya yönetici panelinden bağlanmalıdır."
    );

    const admin = !!isAdmin?.(user);
    const requiredCredits = !admin && keyInfo.source === "platform" ? modelDef.credits : 0;
    if (requiredCredits > 0) {
      const row = q("SELECT credits FROM users WHERE id=?").get(user.id);
      const balance = Number(row?.credits ?? 0);
      need(
        balance >= requiredCredits,
        402,
        `Krediniz yetersiz (gereken ${requiredCredits}, kalan ${balance}).`
      );
    }

    need(!activeUsers.has(user.id), 409, "Bir görsel işlemin devam ediyor. Tamamlanınca tekrar dene.");
    activeUsers.add(user.id);
    try {
      if (!admin) {
        useAi?.(keyInfo.source === "byok" ? "k:" + user.id : "u:" + user.id, keyInfo.source === "byok" ? 500 : 300, false);
      }

      const base = String(getBaseUrl?.() || "https://generativelanguage.googleapis.com").replace(/\/+$/, "");

      const attempts = modelDef.id === "gemini-nano-banana-3"
        ? [
            { def: modelDef, includeExtras: true },
            { def: resolveGeminiImageModel("nano-banana-pro"), includeExtras: false },
            { def: resolveGeminiImageModel("nano-banana"), includeExtras: false }
          ].filter((a) => a.def)
        : hasExtras
          ? [
              { def: modelDef, includeExtras: true },
              { def: modelDef, includeExtras: false }
            ]
          : [{ def: modelDef, includeExtras: false }];

      let servedDef = modelDef;
      let response = null;
      let json = {};
      for (let i = 0; i < attempts.length; i++) {
        const attempt = attempts[i];
        const endpoint = `${base}/v1beta/models/${encodeURIComponent(attempt.def.id)}:generateContent`;
        const payload = buildGeminiImagePayload({
          prompt,
          aspect,
          style,
          referenceImage: refImage,
          background,
          resolution,
          task,
          includeExtras: attempt.includeExtras
        });

        const res = await fetchImpl(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "x-goog-api-key": keyInfo.key
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(45000)
        }).catch(() => null);

        need(res, 502, "Google Gemini görsel servisine ulaşılamadı; biraz sonra tekrar dene.");
        const bodyJson = await res.json().catch(() => ({}));

        if (res.ok) {
          servedDef = attempt.def;
          response = res;
          json = bodyJson;
          break;
        }

        const upstreamMsg = String(bodyJson?.error?.message || res.status).slice(0, 180);
        const isFallbackable = res.status === 404 || (res.status === 400 && FALLBACK_ERROR_RE.test(upstreamMsg));
        if (isFallbackable && i < attempts.length - 1) {
          continue;
        }

        if (res.status === 401 || res.status === 403) {
          need(false, 400, "Google Gemini API anahtarı geçersiz veya görsel üretme yetkisi yok.");
        }
        if (res.status === 429) {
          need(false, 429, "Google Gemini görsel üretim kotasına ulaşıldı; biraz sonra tekrar dene.");
        }
        if (res.status === 400) {
          need(false, 400, "Görsel isteği kabul edilmedi: " + upstreamMsg);
        }
        need(false, 502, "Google Gemini görsel üretimi tamamlanamadı: " + upstreamMsg);
      }

      need(response?.ok, 502, "Google Gemini görsel üretimi tamamlanamadı.");

      const parsed = extractGeminiImages(json);
      if (!parsed.images.length) {
        if (parsed.blockReason) {
          need(false, 400, "Görsel isteği güvenlik politikası nedeniyle üretilemedi. Farklı bir tarif dene.");
        }
        need(false, 502, parsed.text || "Model görsel çıktısı döndürmedi; tarifi biraz daha netleştirip tekrar dene.");
      }

      const servedCredits = !admin && keyInfo.source === "platform" ? servedDef.credits : 0;
      let charged = 0;
      q("SAVEPOINT gemini_image").run();
      try {
        for (const item of parsed.images) {
          const id = "img_" + randomUUID();
          item.assetId = id;
          const b64Payload = item.data.split(",")[1] || "";
          q("INSERT INTO generated_media(id,user_id,mime_type,body,model) VALUES(?,?,?,?,?)")
            .run(id, user.id, item.mimeType, Buffer.from(b64Payload, "base64"), servedDef.id);
        }
        if (servedCredits > 0) {
          const upd = q("UPDATE users SET credits=credits-? WHERE id=? AND COALESCE(credits,0)>=?")
            .run(servedCredits, user.id, servedCredits);
          need(upd.changes > 0, 402, "Krediniz yetersiz; lütfen kredi yükleyin.");
          q("INSERT INTO credit_log(user_id,amount,reason) VALUES(?,?,?)")
            .run(user.id, -servedCredits, "gemini-image:" + servedDef.id);
          charged = servedCredits;
        }
        q("INSERT INTO usage(user_id,kind,provider,model,tokens,credits,requested,served) VALUES(?,?,?,?,?,?,?,?)").run(
          user.id,
          "image",
          "gemini",
          servedDef.id,
          0,
          charged,
          modelDef.alias,
          "gemini"
        );
        q("RELEASE gemini_image").run();
      } catch (err) {
        q("ROLLBACK TO gemini_image").run();
        q("RELEASE gemini_image").run();
        throw err;
      }

      return {
        ok: true,
        provider: "gemini",
        model: servedDef.id,
        requestedModel: modelDef.id,
        servedModel: servedDef.id,
        fallbackFrom: servedDef.id !== modelDef.id ? modelDef.id : null,
        alias: servedDef.alias,
        label: servedDef.label,
        aspect,
        background,
        resolution: resolution || null,
        task,
        source: keyInfo.source,
        credits: charged,
        remainingCredits: Number(q("SELECT credits FROM users WHERE id=?").get(user.id)?.credits || 0),
        images: parsed.images,
        layers: parsed.layers,
        text: parsed.text
      };
    } finally {
      activeUsers.delete(user.id);
    }
  };

  const retiredImage = async ({ user }) => {
    need(user, 401, "Giriş yapın");
    need(false, 410, "Bu görsel hizmeti kaldırıldı. Gitmapp görsel üretimini kullan.");
  };

  route("GET", "/api/media/gemini-image/models", getCatalogue);
  route("POST", "/api/media/gemini-image", generate);
  route("GET", "/api/media/openai-image/models", retiredImage);
  route("POST", "/api/media/openai-image", retiredImage);
  route("POST", "/api/media/higgsfield", generate);

  return { ownedAsset, generate };
}
