import { createHash } from "node:crypto";
import { geminiKey } from "./studio-gpt.mjs";

export const GEMINI_LIVE_MODEL = "gemini-4-live";
export const GEMINI_LIVE_API_ORIGIN = "https://generativelanguage.googleapis.com";
export const GEMINI_LIVE_WS_URL = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";
export const GEMINI_LIVE_DEFAULT_VOICE = "Kore";

const OPENAI_ONLY_VOICES = new Set([
  "alloy", "ash", "ballad", "coral", "echo", "fable", "marin", "cedar", "nova", "onyx", "sage", "shimmer", "verse"
]);

const SCHEMA_KEYS = new Set(["type", "description", "enum", "required", "properties", "items"]);

export function geminiLiveModel(value) {
  const requested = String(value || "").trim().replace(/^(?:models|gemini)\//i, "");
  return /^gemini-\d+(?:\.\d+)?(?:-flash)?-live(?:-[a-z0-9-]+)?$/i.test(requested)
    ? requested
    : GEMINI_LIVE_MODEL;
}

export function geminiLiveVoice(value) {
  const requested = String(value || "").trim();
  if (!requested || OPENAI_ONLY_VOICES.has(requested.toLowerCase())) return GEMINI_LIVE_DEFAULT_VOICE;
  return /^[A-Za-z][A-Za-z0-9_-]{1,63}$/.test(requested) ? requested : GEMINI_LIVE_DEFAULT_VOICE;
}

function cleanSchema(schema) {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) return undefined;
  const out = {};
  for (const [key, val] of Object.entries(schema)) {
    if (!SCHEMA_KEYS.has(key)) continue;
    if (key === "properties" && val && typeof val === "object" && !Array.isArray(val)) {
      const props = {};
      for (const [propName, propSchema] of Object.entries(val)) {
        const cleaned = cleanSchema(propSchema);
        if (cleaned) props[propName] = cleaned;
      }
      out.properties = props;
    } else if (key === "items") {
      const cleaned = cleanSchema(val);
      if (cleaned) out.items = cleaned;
    } else if (key === "required" && Array.isArray(val)) {
      const req = val.filter(item => typeof item === "string" && item.length > 0);
      if (req.length) out.required = req;
    } else if (key === "enum" && Array.isArray(val)) {
      out.enum = val.map(item => String(item));
    } else if ((key === "type" || key === "description") && typeof val === "string") {
      out[key] = val;
    }
  }
  return out;
}

export function openAIToolsToGeminiDeclarations(tools) {
  if (!Array.isArray(tools)) return [];
  const declarations = [];
  for (const item of tools) {
    if (!item || item.type !== "function" || typeof item.name !== "string" || !item.name.trim()) continue;
    const decl = {
      name: item.name.trim(),
      description: typeof item.description === "string" ? item.description : ""
    };
    const params = cleanSchema(item.parameters);
    if (params && Object.keys(params).length) {
      decl.parameters = params;
    }
    declarations.push(decl);
  }
  return declarations;
}

export function geminiLiveSetup({
  instructions = "",
  tools = [],
  model = GEMINI_LIVE_MODEL,
  voice = GEMINI_LIVE_DEFAULT_VOICE,
  languageCode = "tr-TR",
  userId = "",
  resumptionHandle = ""
} = {}) {
  const selectedModel = geminiLiveModel(model);
  const selectedVoice = geminiLiveVoice(voice);
  const declarations = openAIToolsToGeminiDeclarations(tools);
  const safetyId = userId
    ? "gm_" + createHash("sha256").update("gitmapp-voice:" + userId).digest("hex").slice(0, 48)
    : "";
  const handle = typeof resumptionHandle === "string" ? resumptionHandle.trim().slice(0, 512) : "";
  return {
    model: "models/" + selectedModel,
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName: selectedVoice } },
        ...(languageCode ? { languageCode } : {})
      }
    },
    ...(instructions ? { systemInstruction: { parts: [{ text: String(instructions) }] } } : {}),
    ...(declarations.length ? { tools: [{ functionDeclarations: declarations }] } : {}),
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    contextWindowCompression: { slidingWindow: {} },
    sessionResumption: handle ? { handle } : {},
    ...(safetyId ? { labels: { safety_identifier: safetyId } } : {})
  };
}

const failure = (message, status, code, retryable = false, retryAfter = 0, retry = "") =>
  Object.assign(new Error(message), { status, code, scope: "provider", retryable, retryAfter, retry });

function upstreamFailure(response, raw) {
  let error;
  try { error = JSON.parse(raw)?.error; } catch { }
  const status = response.status;
  const errStatus = String(error?.status || "").toUpperCase();
  const errMsg = String(error?.message || "");
  if ([401, 403].includes(status)) {
    return failure("Gemini ses anahtarını veya Live API yetkisini reddetti. Hesap bağlantısını kontrol et.", 502, "voice_provider_auth");
  }
  if (status === 429) {
    const quota = errStatus === "RESOURCE_EXHAUSTED" || /quota|billing|exceeded/i.test(errMsg);
    if (quota) {
      return failure("Gemini API kotası doldu. Hesabının fatura ve kullanım sınırlarını kontrol et.", 429, "voice_provider_quota", true, 30);
    }
    const seconds = Number(response.headers?.get?.("retry-after"));
    return failure("Gemini ses isteği sınırına ulaşıldı. Biraz sonra tekrar dene.", 429, "voice_provider_rate_limited", true,
      Number.isFinite(seconds) && seconds > 0 ? Math.min(3600, Math.ceil(seconds)) : 30);
  }
  if ([400, 404].includes(status) && /model/i.test(errMsg)) {
    return failure("Gemini projesinde Live ses modeline erişim yok. Hesabının model erişimini kontrol et.", 502, "voice_provider_model", false, 0, "model");
  }
  if ([400, 422].includes(status)) {
    return failure("Gemini ses bağlantısı ayarlarını kabul etmedi. Yazarak devam edebilir veya yeniden deneyebilirsin.", 502, "voice_provider_request");
  }
  return failure("Gemini ses hizmeti şu an yanıt veremiyor. Biraz sonra tekrar dene.", 502, "voice_provider_unavailable", true, 30);
}

// Server-side ephemeral token provisioning for Gemini 4 Live. The browser never receives an API key.
// The caller chooses the billing account; a failed key never switches accounts.
export async function createGeminiLiveToken({
  apiKeys = [],
  model,
  instructions = "",
  tools = [],
  voice,
  languageCode = "tr-TR",
  userId = "",
  resumptionHandle = "",
  fetchImpl = fetch,
  signal,
  apiOrigin = GEMINI_LIVE_API_ORIGIN,
  wsUrl = GEMINI_LIVE_WS_URL,
  now = Date.now
} = {}) {
  const key = geminiKey(apiKeys[0]);
  if (!key) throw failure("Ses için Gemini API anahtarı yapılandırılmamış.", 503, "voice_provider_unavailable");
  const requestSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(18000)]) : AbortSignal.timeout(18000);
  const selectedModel = geminiLiveModel(model);
  const selectedVoice = geminiLiveVoice(voice);
  const setup = geminiLiveSetup({
    instructions,
    tools,
    model: selectedModel,
    voice: selectedVoice,
    languageCode,
    userId,
    resumptionHandle
  });
  const baseMs = now();
  const expireTime = new Date(baseMs + 30 * 60 * 1000).toISOString();
  const newSessionExpireTime = new Date(baseMs + 90 * 1000).toISOString();
  const url = apiOrigin.replace(/\/+$/, "") + "/v1beta/auth_tokens";

  let response, raw;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      redirect: "error",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        uses: 1,
        expireTime,
        newSessionExpireTime,
        bidiGenerateContentSetup: setup
      }),
      signal: requestSignal
    });
    raw = await response.text();
  } catch {
    if (requestSignal.aborted) throw failure("Ses bağlantısı iptal edildi veya zaman aşımına uğradı.", 504, "voice_provider_timeout", true, 30);
    throw failure("Gemini ses hizmetine ulaşılamadı. Biraz sonra tekrar dene.", 502, "voice_provider_unavailable", true, 30);
  }

  if (!response.ok) throw upstreamFailure(response, raw);

  let data;
  try { data = JSON.parse(raw); } catch {
    throw failure("Gemini geçerli bir ses jetonu döndürmedi.", 502, "voice_provider_invalid_response", true, 30);
  }
  const token = data?.name;
  if (typeof token !== "string" || token.length > 2048 || !/^auth_tokens\/[A-Za-z0-9._~:/-]+$/.test(token)) {
    throw failure("Gemini geçerli bir ses jetonu döndürmedi.", 502, "voice_provider_invalid_response", true, 30);
  }
  return {
    provider: "gemini-live",
    model: selectedModel,
    token,
    wsUrl,
    expireTime: typeof data.expireTime === "string" && data.expireTime ? data.expireTime : expireTime,
    voice: selectedVoice
  };
}
