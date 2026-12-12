// Gitmapp v6.94.2 — Nano Banana (Google Gemini Image) Görsel Üretim Modülü
// Dış bağımlılık yok; Node 22 standart fetch ve yerleşik doğrulamalarla çalışır.

export const GEMINI_IMAGE_MODELS = Object.freeze([
  {
    id: "gemini-2.5-flash-image",
    alias: "nano-banana",
    label: "Nano Banana",
    description: "Hızlı ve yüksek kaliteli görsel üretim (Gemini 2.5 Flash Image)",
    credits: 2
  },
  {
    id: "gemini-3-pro-image-preview",
    alias: "nano-banana-pro",
    label: "Nano Banana Pro",
    description: "Yüksek detay, tipografi ve stüdyo kalitesi (Gemini 3 Pro Image)",
    credits: 3
  },
  {
    id: "gemini-2.0-flash-preview-image-generation",
    alias: "gemini-2-image",
    label: "Gemini 2.0 Image",
    description: "Uyumlu yedek Gemini görsel üretim modeli",
    credits: 2
  }
]);

export const GEMINI_IMAGE_ASPECTS = Object.freeze(["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3"]);

export const GEMINI_STYLE_PRESETS = Object.freeze({
  editorial: "Editorial art direction, balanced studio lighting, refined negative space, crisp composition.",
  "3d": "High-craft 3D architectural render, subtle translucent glass reflections, precision lighting, clean geometry.",
  product: "Commercial studio product photography, soft directional rim light, tactile textures, clean backdrop.",
  minimal: "Minimalist modern visual language, restrained palette, clean hairline geometry, calm balance.",
  ui: "Clean high-resolution interface showcase artwork, crisp typography clarity, balanced visual hierarchy.",
  mascot3d: "Playful tactile 3D iridescent glass and soft matte personal AI assistant mascot, centered composition, studio rim lighting, clean dark neutral backdrop, no text.",
  sticker: "Modern playful flat-3D character badge illustration, smooth rounded shapes, vibrant harmonious palette, clean centered emblem, no text.",
  appicon: "Clean square mobile app icon emblem, centered minimalist 3D symbol with generous safe padding for maskable crop, luminous gradient depth, no text.",
  atmosphere: "Serene minimalist 3D fluid aurora waves and soft luminous bokeh light trails on deep midnight background, calm futuristic ambient backdrop, no text."
});

const MODEL_LOOKUP = new Map();
for (const entry of GEMINI_IMAGE_MODELS) {
  MODEL_LOOKUP.set(entry.id.toLowerCase(), entry);
  MODEL_LOOKUP.set(entry.alias.toLowerCase(), entry);
}

const DATA_IMAGE_RE = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;
const MAX_REF_BYTES = 4_000_000;
const MAX_OUTPUT_BYTES = 8_000_000;

export function resolveGeminiImageModel(requested) {
  const raw = String(requested || "").trim().toLowerCase().replace(/^google\//, "");
  if (!raw) return GEMINI_IMAGE_MODELS[0];
  return MODEL_LOOKUP.get(raw) || null;
}

export function normalizeAspect(aspect) {
  const value = String(aspect || "1:1").trim();
  return GEMINI_IMAGE_ASPECTS.includes(value) ? value : "1:1";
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

export function buildGeminiImagePayload({ prompt, aspect = "1:1", style = "", referenceImage = null }) {
  const cleanPrompt = String(prompt || "").trim();
  const styleHint = GEMINI_STYLE_PRESETS[String(style || "").trim().toLowerCase()] || "";
  const fullPrompt = styleHint ? `${cleanPrompt}\n\nVisual direction: ${styleHint}` : cleanPrompt;
  const parts = [{ text: fullPrompt }];
  if (referenceImage) {
    parts.push({ inlineData: { mimeType: referenceImage.mimeType, data: referenceImage.data } });
  }
  return {
    contents: [{ role: "user", parts }],
    generationConfig: {
      responseModalities: ["TEXT", "IMAGE"],
      imageConfig: {
        aspectRatio: normalizeAspect(aspect)
      }
    }
  };
}

export function extractGeminiImages(responseJson) {
  const candidates = Array.isArray(responseJson?.candidates) ? responseJson.candidates : [];
  const images = [];
  const texts = [];
  let blockReason = responseJson?.promptFeedback?.blockReason || "";

  for (const cand of candidates) {
    if (!blockReason && cand?.finishReason && ["SAFETY", "IMAGE_SAFETY", "PROHIBITED_CONTENT"].includes(cand.finishReason)) {
      blockReason = cand.finishReason;
    }
    const parts = Array.isArray(cand?.content?.parts) ? cand.content.parts : [];
    for (const part of parts) {
      if (typeof part?.text === "string" && part.text.trim()) {
        texts.push(part.text.trim());
      }
      const inline = part?.inlineData || part?.inline_data;
      if (inline && typeof inline.data === "string" && inline.data.length > 16) {
        const mime = String(inline.mimeType || inline.mime_type || "image/png").split(";")[0].toLowerCase();
        if (!/^image\/(png|jpeg|webp)$/.test(mime)) continue;
        const approxBytes = Math.floor((inline.data.length * 3) / 4);
        if (approxBytes > MAX_OUTPUT_BYTES) continue;
        images.push({
          mimeType: mime,
          data: `data:${mime};base64,${inline.data}`
        });
      }
    }
  }

  return {
    images,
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
  fetchImpl = fetch
}) {
  const resolveKey = (user) => {
    const row = q("SELECT enc FROM user_keys WHERE user_id=? AND provider='gemini'").get(user.id);
    if (row?.enc) return { key: decKey(row.enc), source: "byok" };
    const platform = String(getPlatformKey?.() || "").trim();
    if (platform) return { key: platform, source: "platform" };
    return null;
  };

  route("GET", "/api/media/gemini-image/models", ({ user }) => {
    need(user, 401, "Giriş yapın");
    const resolved = resolveKey(user);
    return {
      available: !!resolved,
      source: resolved?.source || null,
      models: GEMINI_IMAGE_MODELS,
      aspects: GEMINI_IMAGE_ASPECTS,
      styles: Object.keys(GEMINI_STYLE_PRESETS)
    };
  });

  route("POST", "/api/media/gemini-image", async ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    const prompt = (str(body?.prompt, 2000, "Görsel tarifi", true) || "").trim();
    need(prompt.length >= 3, 400, "Üretilecek görseli en az 3 karakterle tarif et");

    const modelDef = resolveGeminiImageModel(body?.model);
    need(modelDef, 400, "Geçersiz Nano Banana / Gemini görsel modeli seçildi");

    const aspect = normalizeAspect(body?.aspect);
    const style = typeof body?.style === "string" ? body.style.trim().toLowerCase() : "";
    let refImage = null;
    try {
      refImage = parseReferenceImage(body?.referenceImage);
    } catch (err) {
      need(false, 400, err.message);
    }

    const keyInfo = resolveKey(user);
    need(
      keyInfo,
      412,
      "Görsel üretmek için Hesabım › API anahtarları bölümünden Google Gemini anahtarını bağla veya sunucuda GEMINI_API_KEY tanımla."
    );

    const requiredCredits = keyInfo.source === "platform" ? modelDef.credits : 0;
    if (requiredCredits > 0) {
      const row = q("SELECT credits FROM users WHERE id=?").get(user.id);
      const balance = Number(row?.credits ?? 0);
      need(
        balance >= requiredCredits,
        402,
        `Krediniz yetersiz (gereken ${requiredCredits}, kalan ${balance}). Kredi yükleyebilir ya da kendi Google Gemini anahtarını bağlayabilirsin.`
      );
    }

    useAi?.(keyInfo.source === "byok" ? "k:" + user.id : "u:" + user.id, keyInfo.source === "byok" ? 500 : 300, false);

    const base = String(getBaseUrl?.() || "https://generativelanguage.googleapis.com").replace(/\/+$/, "");
    const endpoint = `${base}/v1beta/models/${encodeURIComponent(modelDef.id)}:generateContent`;
    const payload = buildGeminiImagePayload({ prompt, aspect, style, referenceImage: refImage });

    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-goog-api-key": keyInfo.key
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(45000)
    }).catch(() => null);

    need(response, 502, "Google Gemini görsel servisine ulaşılamadı; biraz sonra tekrar dene.");
    const json = await response.json().catch(() => ({}));

    if (!response.ok) {
      const upstreamMsg = String(json?.error?.message || response.status).slice(0, 180);
      if (response.status === 401 || response.status === 403) {
        need(false, 400, "Google Gemini API anahtarı geçersiz veya görsel üretme yetkisi yok.");
      }
      if (response.status === 429) {
        need(false, 429, "Google Gemini görsel üretim kotasına ulaşıldı; biraz sonra tekrar dene.");
      }
      if (response.status === 400) {
        need(false, 400, "Görsel isteği kabul edilmedi: " + upstreamMsg);
      }
      need(false, 502, "Google Gemini görsel üretimi tamamlanamadı: " + upstreamMsg);
    }

    const parsed = extractGeminiImages(json);
    if (!parsed.images.length) {
      if (parsed.blockReason) {
        need(false, 400, "Görsel isteği güvenlik politikası nedeniyle üretilemedi. Farklı bir tarif dene.");
      }
      need(false, 502, parsed.text || "Model görsel çıktısı döndürmedi; tarifi biraz daha netleştirip tekrar dene.");
    }

    let charged = 0;
    if (requiredCredits > 0) {
      const upd = q("UPDATE users SET credits=credits-? WHERE id=? AND COALESCE(credits,0)>=?").run(requiredCredits, user.id, requiredCredits);
      need(upd.changes > 0, 402, "Krediniz yetersiz; lütfen kredi yükleyin.");
      q("INSERT INTO credit_log(user_id,amount,reason) VALUES(?,?,?)").run(user.id, -requiredCredits, "gemini-image:" + modelDef.id);
      q("INSERT INTO usage(user_id,kind,provider,model,tokens,credits,requested,served) VALUES(?,?,?,?,?,?,?,?)").run(
        user.id,
        "image",
        "gemini",
        modelDef.id,
        0,
        requiredCredits,
        modelDef.alias,
        "gemini"
      );
      charged = requiredCredits;
    }

    return {
      ok: true,
      model: modelDef.id,
      alias: modelDef.alias,
      label: modelDef.label,
      aspect,
      source: keyInfo.source,
      credits: charged,
      images: parsed.images,
      text: parsed.text
    };
  });
}
