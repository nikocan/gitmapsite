// OpenAI Image API only. Account credentials never leave the server.
// https://developers.openai.com/api/reference/resources/images/methods/generate
import { createHash, randomUUID } from "node:crypto";
import { DEFAULT_RATES } from "./gopilot-pricing.mjs";
import { openAIKey } from "./studio-gpt.mjs";

const OPENAI_API = "https://api.openai.com/v1";
export const OPENAI_IMAGE_MODELS = Object.freeze([
  { id: "gpt-image-2.6-flare", alias: "image-fast", label: "Hızlı görsel", description: "OpenAI ile görsel üret ve düzenle", credits: DEFAULT_RATES.image, capabilities: { transparent: true, svgLayering: true, upscale: true, maxResolution: "4K" } },
  { id: "gpt-image-2.6-sunburst", alias: "image-detail", label: "Ayrıntılı görsel", description: "Ayrıntılı kompozisyon ve görsel düzenleme", credits: DEFAULT_RATES.image, capabilities: { transparent: true, svgLayering: true, upscale: true, maxResolution: "4K" } },
  { id: "gpt-image-2.5-flare", alias: "image-fast-2.5", label: "Hızlı görsel 2.5", description: "OpenAI görsel üretimi", credits: DEFAULT_RATES.image, capabilities: { transparent: true, svgLayering: false, upscale: true, maxResolution: "2K" } },
  { id: "gpt-image-2.5-sunburst", alias: "image-detail-2.5", label: "Ayrıntılı görsel 2.5", description: "OpenAI görsel düzenleme", credits: DEFAULT_RATES.image, capabilities: { transparent: true, svgLayering: false, upscale: true, maxResolution: "2K" } }
]);
export const OPENAI_IMAGE_ASPECTS = Object.freeze(["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3"]);
export const OPENAI_IMAGE_RESOLUTIONS = Object.freeze(["1K", "2K", "4K"]);
export const OPENAI_IMAGE_TASKS = Object.freeze(["GENERATE", "SVG_LAYERING", "UPSCALE"]);
export const OPENAI_IMAGE_BACKGROUNDS = Object.freeze(["AUTO", "TRANSPARENT"]);
export const OPENAI_STYLE_PRESETS = Object.freeze({
  editorial: "Editorial composition, balanced studio lighting and refined negative space.",
  "3d": "Detailed 3D render with precise lighting, materials and clean geometry.",
  product: "Commercial product photography with realistic textures and a clean backdrop.",
  minimal: "Minimal composition with a restrained palette and generous negative space.",
  ui: "Clear interface artwork with legible typography and a balanced hierarchy.",
  spatial: "Frameless spatial artwork with subtle depth and luminous dark surfaces.",
  motion: "Dynamic composition with clearly separated foreground and background.",
  mascot3d: "Playful personal AI assistant mascot with tactile 3D materials, no text.",
  sticker: "Modern character badge illustration with smooth shapes and no text.",
  appicon: "Square mobile app icon with a centered symbol and generous safe padding, no text.",
  atmosphere: "Calm fluid aurora waves and soft light on a deep midnight background, no text."
});
export const normalizeAspect = value => OPENAI_IMAGE_ASPECTS.includes(String(value)) ? String(value) : "1:1";
export const normalizeResolution = value => OPENAI_IMAGE_RESOLUTIONS.includes(String(value || "").toUpperCase()) ? String(value).toUpperCase() : "1K";
export const normalizeBackground = value => value === true || /^(transparent|seffaf|şeffaf)$/i.test(String(value)) ? "TRANSPARENT" : "AUTO";
export function normalizeTask(value) {
  const task = String(value || "").toUpperCase().replaceAll("-", "_");
  if (["SVG", "SVG_LAYERING", "SVGLAYERING"].includes(task)) return "SVG_LAYERING";
  return ["UPSCALE", "4K_UPSCALE"].includes(task) ? "UPSCALE" : "GENERATE";
}
export function resolveOpenAIImageModel(requested, available = OPENAI_IMAGE_MODELS) {
  const id = String(requested || "").trim().toLowerCase().replace(/^openai\//, "");
  const exact = available.find(model => model.id === id || model.alias === id);
  if (exact) return exact;
  const legacy = /^(?:google\/)?gemini-.*(?:image|banana)|^(?:nano-?banana|nanobanana|nb3)(?:-?(?:pro|3))?$/.test(id);
  if (!["", "auto", "image-auto", "image-fast", "image-detail"].includes(id) && !legacy) return null;
  const detailed = id === "image-detail" || legacy && /pro|banana-?3|nb3/.test(id);
  return available.find(model => model.id.includes(detailed ? "sunburst" : "flare")) || available[0] || null;
}
function decodeBase64(value, maxBytes) {
  if (typeof value !== "string" || !value || value.length > Math.ceil(maxBytes / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4 === 1) return null;
  const bytes = Buffer.from(value, "base64");
  if (!bytes.length || bytes.length > maxBytes || bytes.toString("base64").replace(/=+$/, "") !== value.replace(/=+$/, "")) return null;
  return bytes;
}
function rasterMime(bytes) {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}
export function parseReferenceImage(value) {
  if (value == null || value === "") return null;
  const match = typeof value === "string" && /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(value.trim());
  if (!match) throw new TypeError("Referans görsel PNG, JPEG veya WebP olmalı.");
  const bytes = decodeBase64(match[2], 4_000_000);
  if (!bytes || rasterMime(bytes) !== match[1]) throw new TypeError("Referans görsel geçersiz veya 4 MB sınırını aşıyor.");
  return { mimeType: match[1], data: match[2], bytes };
}
// Accept static SVG only; reject executable markup, alternate namespaces and CSS escapes.
export function sanitizeSvgMarkup(value) {
  const svg = String(value || "").trim().replace(/^<\?xml[^>]*\?>\s*/i, "");
  if (!svg || svg.length > 1_000_000 || !/^<svg\b[\s\S]*<\/svg>$/i.test(svg)) return "";
  const tags = new Set("svg g path rect circle ellipse line polyline polygon text tspan defs lineargradient radialgradient stop clippath mask pattern use title desc filter feblend fecolormatrix fecomponenttransfer fecomposite feconvolvematrix fediffuselighting fedisplacementmap fedistantlight fedropshadow feflood fefunca fefuncb fefuncg fefuncr fegaussianblur femerge femergenode femorphology feoffset fepointlight fespecularlighting fespotlight fetile feturbulence".split(" "));
  if ([...svg.matchAll(/<\s*\/?\s*([A-Za-z_][\w:.-]*)/g)].some(match => !tags.has(match[1].toLowerCase()))) return "";
  if (/<!|<\?|\\|\son[a-z]+\s*=|javascript:|vbscript:|@import|expression\s*\(|\bxml:base\s*=/i.test(svg)) return "";
  if ([...svg.matchAll(/\bxmlns(?::([\w.-]+))?\s*=\s*(["'])(.*?)\2/gi)].some(match => match[1] ? match[1] !== "xlink" || match[3] !== "http://www.w3.org/1999/xlink" : match[3] !== "http://www.w3.org/2000/svg")) return "";
  if (/&#|&(?!(?:amp|lt|gt|quot|apos);)/i.test(svg)) return "";
  if ([...svg.matchAll(/(?:href|src)\s*=\s*(["'])(.*?)\1/gi)].some(match => !/^#[\w:.-]+$/.test(match[2]))) return "";
  if ([...svg.matchAll(/url\s*\(\s*([^)]*)\)/gi)].some(match => !/^["']?#[\w:.-]+["']?$/.test(match[1].trim()))) return "";
  if (/(?:href|src)\s*=\s*[^\s"']/i.test(svg)) return "";
  return svg;
}
const SIZES = {
  "1K": ["1024x1024", "1536x864", "864x1536", "1152x864", "864x1152", "1536x1024", "1024x1536"],
  "2K": ["2048x2048", "2048x1152", "1152x2048", "2048x1536", "1536x2048", "1920x1280", "1280x1920"],
  "4K": ["2880x2880", "3840x2160", "2160x3840", "3264x2448", "2448x3264", "3456x2304", "2304x3456"]
};
export function buildOpenAIImagePayload({ prompt, model, aspect, style, background, resolution, task }) {
  const selectedTask = normalizeTask(task), format = selectedTask === "SVG_LAYERING" ? "svg" : "png";
  const directions = [OPENAI_STYLE_PRESETS[String(style || "").toLowerCase()]];
  if (selectedTask === "UPSCALE") directions.push("Enhance the supplied image while preserving its composition, geometry, colors and identity.");
  if (selectedTask === "SVG_LAYERING") directions.push("Create a static vector graphic with editable shapes and logically grouped elements. Do not include scripts or external resources.");
  return { model: model.id, prompt: [String(prompt).trim(), ...directions.filter(Boolean)].join("\n\n"), n: 1,
    size: SIZES[normalizeResolution(resolution)][OPENAI_IMAGE_ASPECTS.indexOf(normalizeAspect(aspect))],
    quality: model.id.includes("sunburst") ? "high" : "medium", output_format: format,
    background: normalizeBackground(background) === "TRANSPARENT" ? "transparent" : "auto" };
}
export function extractOpenAIImages(json, format = "png") {
  const images = [], layers = [];
  for (const item of (Array.isArray(json?.data) ? json.data : []).slice(0, 1)) {
    const bytes = decodeBase64(item?.b64_json, 32_000_000);
    if (!bytes) continue;
    let mimeType = rasterMime(bytes), encoded = bytes.toString("base64");
    if (format === "svg") {
      const svg = sanitizeSvgMarkup(bytes.toString("utf8"));
      if (!svg) continue;
      mimeType = "image/svg+xml"; encoded = Buffer.from(svg).toString("base64");
    }
    if (!mimeType) continue;
    const data = `data:${mimeType};base64,${encoded}`;
    images.push({ mimeType, data, url: data });
    if (format === "svg") layers.push({ index: 0, label: "SVG görseli", mimeType, data });
  }
  return { images, layers };
}
export function registerOpenAIImageRoutes({ route, need, str, q, decKey, getPlatformKey, useAi, fetchImpl = fetch, getModels, imageRate = () => DEFAULT_RATES.image }) {
  q("CREATE TABLE IF NOT EXISTS generated_media(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,mime_type TEXT NOT NULL,body BLOB NOT NULL,model TEXT,created TEXT DEFAULT (datetime('now')))").run();
  const catalogueCache = new Map(), activeUsers = new Set();
  const ownedAsset = (user, id) => {
    if (!user?.id || !/^img_[0-9a-f-]{36}$/.test(String(id || ""))) return null;
    const row = q("SELECT id,mime_type,body,model,created FROM generated_media WHERE id=? AND user_id=?").get(id, user.id);
    return row ? { id: row.id, mimeType: row.mime_type, data: "data:" + row.mime_type + ";base64," + Buffer.from(row.body).toString("base64"), model: row.model, created: row.created } : null;
  };
  route("GET", "/api/media/assets/:id", ({ user, params, res }) => {
    res?.setHeader?.("Cache-Control", "private, no-store");
    need(user, 401, "Giriş yapın"); const asset = ownedAsset(user, params.id);
    need(asset, 404, "Görsel bulunamadı."); return asset;
  });
  const validateKey = value => {
    const key = openAIKey(value);
    need(key, 412, "Kayıtlı anahtar OpenAI bağlantısı için geçerli değil. OpenAI API anahtarını kontrol et.");
    return key;
  };
  const resolveKey = (user, requested) => {
    need(!requested || ["gitmapp", "openai"].includes(requested), 400, "Görsel üretimi için Gitmapp veya kendi OpenAI hesabını seç.");
    const row = q("SELECT enc FROM user_keys WHERE user_id=? AND provider='openai'").get(user.id);
    if (requested !== "gitmapp" && row?.enc) return { key: validateKey(decKey(row.enc)), source: "byok" };
    need(requested !== "openai", 412, "Kendi OpenAI hesabını seçtin. Önce Hesabım bölümünden OpenAI API anahtarını bağla.");
    const key = String(getPlatformKey?.() || "").trim();
    return key ? { key: validateKey(key), source: "platform" } : null;
  };
  const failUpstream = (response, json) => {
    const code = json?.error?.code;
    if (code === "moderation_blocked" || code === "content_policy_violation") need(false, 400, "Bu görsel isteği üretilemedi. Tarifi veya referans görseli değiştirip tekrar dene.");
    if ([401, 403].includes(response.status)) need(false, 412, "OpenAI anahtarının bu görsel modeline erişimi yok. OpenAI bağlantısını ve proje izinlerini kontrol et.");
    if (response.status === 429) need(false, 429, code === "insufficient_quota" ? "OpenAI kullanım bakiyesi veya harcama sınırı yetersiz. Hesabındaki API kullanımını kontrol et." : "OpenAI görsel istek sınırına ulaşıldı. Biraz sonra tekrar dene.");
    if (response.status === 404) need(false, 412, "Seçilen OpenAI görsel modeli bu hesapta kullanılamıyor. Model listesini yenile.");
    if (response.status === 400) need(false, 400, "OpenAI görsel isteğini kabul etmedi. Tarifi, boyutu ve referans görseli kontrol et.");
    need(false, 502, "OpenAI görsel hizmeti yanıt veremedi. Biraz sonra tekrar dene.");
  };
  const catalogue = async credentials => {
    const cacheKey = createHash("sha256").update(credentials.key).digest("hex"), cached = catalogueCache.get(cacheKey);
    if (cached?.expires > Date.now()) return cached.models;
    let ids;
    if (getModels) ids = await getModels(credentials.key);
    else {
      const response = await fetchImpl(OPENAI_API + "/models", { headers: { Authorization: "Bearer " + credentials.key }, redirect: "error", signal: AbortSignal.timeout(15000) }).catch(() => null);
      need(response, 502, "OpenAI görsel modelleri alınamadı. Bağlantıyı kontrol edip tekrar dene.");
      const json = await response.json().catch(() => ({})); if (!response.ok) failUpstream(response, json);
      ids = (json.data || []).map(item => item.id);
    }
    const available = new Set((Array.isArray(ids) ? ids : []).map(item => typeof item === "string" ? item : item?.id));
    const models = OPENAI_IMAGE_MODELS.filter(model => available.has(model.id));
    if (catalogueCache.size >= 128) catalogueCache.delete(catalogueCache.keys().next().value);
    catalogueCache.set(cacheKey, { expires: Date.now() + 300000, models }); return models;
  };
  const getCatalogue = async ({ user, url }) => {
    need(user, 401, "Giriş yapın"); const credentials = resolveKey(user, url?.searchParams?.get("provider"));
    let models = [], error = null;
    if (credentials) try { models = await catalogue(credentials); } catch (err) { error = err.message; }
    return { provider: "openai", available: models.length > 0, configured: !!credentials, source: credentials?.source || null,
      models: models.map(m => ({...m,credits: credentials.source === "platform" ? imageRate() : 0})), aspects: OPENAI_IMAGE_ASPECTS, styles: Object.keys(OPENAI_STYLE_PRESETS),
      resolutions: models.some(model => model.capabilities.maxResolution === "4K") ? OPENAI_IMAGE_RESOLUTIONS : ["1K", "2K"],
      tasks: models.some(model => model.capabilities.svgLayering) ? OPENAI_IMAGE_TASKS : ["GENERATE", "UPSCALE"],
      backgrounds: OPENAI_IMAGE_BACKGROUNDS, defaultSpatialModel: models[0]?.id || null,
      error: error || (credentials && !models.length ? "Bu OpenAI hesabında desteklenen bir görsel modeli bulunamadı." : null) };
  };
  const generate = async ({ user, body }) => {
    need(user, 401, "Giriş yapın");
    need(body?.kind !== "video" && body?.type !== "video", 409, "Bu sürümde yeni video üretimi kullanılamıyor. Mevcut videonu yükleyip düzenleyebilirsin.");
    const prompt = (str(body?.prompt, 2000, "Görsel tarifi", true) || "").trim();
    need(prompt.length >= 3, 400, "Üretilecek görseli en az 3 karakterle tarif et.");
    let reference; try { reference = parseReferenceImage(body?.referenceImage || body?.image); } catch (err) { need(false, 400, err.message); }
    const task = normalizeTask(body?.task), resolution = normalizeResolution(body?.resolution || body?.imageSize);
    need(task !== "UPSCALE" || reference, 400, "Görseli iyileştirmek için önce bir referans görsel ekle.");
    need(task !== "SVG_LAYERING" || normalizeBackground(body?.background) !== "TRANSPARENT", 400, "SVG için arka planı Otomatik seç. Şeffaf PNG için Görsel Üret seçeneğini kullan.");
    const credentials = resolveKey(user, body?.provider);
    need(credentials, 412, "Görsel üretmek için Hesabım bölümünden OpenAI API bağlantısını ekle veya yöneticiden platform bağlantısını tamamlamasını iste.");
    need(!activeUsers.has(user.id), 409, "Bir görsel işlemin devam ediyor. Tamamlanınca tekrar dene."); activeUsers.add(user.id);
    try {
      const models = await catalogue(credentials), model = resolveOpenAIImageModel(body?.model, models);
      need(model, 412, "İstenen OpenAI görsel modeli bu hesapta kullanılamıyor. Kullanılabilir modellerden birini seç.");
      need(task !== "SVG_LAYERING" || model.capabilities.svgLayering, 400, "SVG oluşturmak için erişimi olan bir GPT Image 2.6 modeli seç.");
      need(resolution !== "4K" || model.capabilities.maxResolution === "4K", 400, "4K çıktı için erişimi olan bir GPT Image 2.6 modeli seç.");
      const credits = credentials.source === "platform" ? imageRate() : 0;
      if (body.rateQuote != null) need(body.rateQuote === credits,409,"Görsel bedeli değişti. Tarifeyi yenile.");
      if (credits) { const balance = Number(q("SELECT credits FROM users WHERE id=?").get(user.id)?.credits || 0); need(balance >= credits, 402, `Görsel için ${credits} kredi gerekiyor; hesabında ${balance} kredi var.`); }
      useAi?.((credentials.source === "byok" ? "k:" : "u:") + user.id, credentials.source === "byok" ? 500 : 300, false);
      const payload = buildOpenAIImagePayload({ ...body, prompt, model, task, resolution });
      let requestBody = JSON.stringify(payload), path = "/images/generations";
      const headers = { Authorization: "Bearer " + credentials.key };
      if (reference) {
        const form = new FormData(); for (const [key, value] of Object.entries(payload)) form.set(key, String(value));
        form.set("image[]", new Blob([reference.bytes], { type: reference.mimeType }), "reference." + reference.mimeType.split("/")[1]);
        requestBody = form; path = "/images/edits";
      } else headers["Content-Type"] = "application/json";
      const response = await fetchImpl(OPENAI_API + path, { method: "POST", headers, body: requestBody, redirect: "error", signal: AbortSignal.timeout(150000) }).catch(() => null);
      need(response, 502, "OpenAI görsel hizmetine ulaşılamadı. Biraz sonra tekrar dene.");
      const json = await response.json().catch(() => ({})); if (!response.ok) failUpstream(response, json);
      const parsed = extractOpenAIImages(json, payload.output_format);
      need(parsed.images.length, 502, "OpenAI geçerli bir görsel döndürmedi. Kredi düşülmedi; farklı bir tarifle tekrar dene.");
      q("SAVEPOINT openai_image").run();
      try {
        for (const item of parsed.images) {
          const id = "img_" + randomUUID(); item.assetId = id;
          q("INSERT INTO generated_media(id,user_id,mime_type,body,model) VALUES(?,?,?,?,?)").run(id, user.id, item.mimeType, Buffer.from(item.data.split(",")[1], "base64"), model.id);
        }
        if (credits) {
          const changed = q("UPDATE users SET credits=credits-? WHERE id=? AND COALESCE(credits,0)>=?").run(credits, user.id, credits);
          need(changed.changes > 0, 402, "Kredin yetersiz; lütfen kredi yükle.");
          q("INSERT INTO credit_log(user_id,amount,reason) VALUES(?,?,?)").run(user.id, -credits, "openai-image:" + model.id);
        }
        q("INSERT INTO usage(user_id,kind,provider,model,tokens,credits,requested,served) VALUES(?,?,?,?,?,?,?,?)").run(user.id, "image", "openai", model.id, Math.max(0, Number(json.usage?.total_tokens) || 0), credits, String(body?.model || "auto"), model.id);
        q("RELEASE openai_image").run();
      } catch (err) { q("ROLLBACK TO openai_image").run(); q("RELEASE openai_image").run(); throw err; }
      return { ok: true, provider: "openai", model: model.id, requestedModel: body?.model || "auto", servedModel: model.id,
        fallbackFrom: null, alias: model.alias, label: model.label, aspect: normalizeAspect(body?.aspect), background: normalizeBackground(body?.background), resolution, task,
        source: credentials.source, credits, remainingCredits: Number(q("SELECT credits FROM users WHERE id=?").get(user.id)?.credits || 0), ...parsed, text: "" };
    } finally { activeUsers.delete(user.id); }
  };
  for (const path of ["/api/media/openai-image", "/api/media/gemini-image"]) {
    route("GET", path + "/models", getCatalogue); route("POST", path, generate);
  }
  route("POST", "/api/media/higgsfield", generate);
  return { ownedAsset };
}
