// Gitmapp v9.53.0 — Google Gemini 4 Live (`gemini-4-live`) sesli oturum ve araç köprüsü.
// Sunucu tarafında tek kullanımlık kısa ömürlü token (`v1beta/auth_tokens`) üretir; asıl anahtar tarayıcıya gitmez.
// K5 uyumu: sıfır dış bağımlılık (yalnız Node 22 yerleşik fetch / AbortSignal).

export const DEFAULT_GEMINI_LIVE_MODEL = "gemini-4-live";
export const DEFAULT_GEMINI_LIVE_VOICE = "Kore";
export const GEMINI_LIVE_VOICES = Object.freeze([
  "Kore", "Aoede", "Charon", "Fenrir", "Puck", "Zephyr", "Leda", "Orus",
]);
export const GEMINI_LIVE_WS_ENDPOINT =
  "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";
const GEMINI_AUTH_TOKENS_URL = "https://generativelanguage.googleapis.com/v1beta/auth_tokens";

export function resolveGeminiLiveModel(raw) {
  const clean = String(raw || "").trim().replace(/^models\//i, "");
  if (!clean || /^gpt-/i.test(clean)) return DEFAULT_GEMINI_LIVE_MODEL;
  if (clean === "gemini-4-live" || clean === "gemini-live-4") return DEFAULT_GEMINI_LIVE_MODEL;
  if (clean === "gemini-3.8-live" || clean === "gemini-4-live-mini") return "gemini-3.8-live";
  return DEFAULT_GEMINI_LIVE_MODEL;
}

export function resolveGeminiLiveVoice(raw) {
  const clean = String(raw || "").trim().toLowerCase();
  if (!clean) return DEFAULT_GEMINI_LIVE_VOICE;
  const hit = GEMINI_LIVE_VOICES.find((v) => v.toLowerCase() === clean);
  return hit || DEFAULT_GEMINI_LIVE_VOICE;
}

export function resolveGeminiThinkingLevel(raw) {
  const clean = String(raw || "").trim().toUpperCase();
  if (clean === "LOW" || clean === "MEDIUM" || clean === "HIGH") return clean;
  if (clean === "XHIGH" || clean === "MAX") return "HIGH";
  return "MINIMAL";
}

function geminiFallbackModels(primary) {
  const clean = resolveGeminiLiveModel(primary);
  if (clean === "gemini-3.8-live") return ["gemini-3.8-live", DEFAULT_GEMINI_LIVE_MODEL];
  return [clean, "gemini-3.8-live"];
}

function convertSchemaType(typeVal) {
  const raw = Array.isArray(typeVal)
    ? typeVal.find((t) => typeof t === "string" && t.toLowerCase() !== "null") || "string"
    : String(typeVal || "string");
  const upper = raw.trim().toUpperCase();
  if (["OBJECT", "STRING", "NUMBER", "INTEGER", "BOOLEAN", "ARRAY"].includes(upper)) return upper;
  return "STRING";
}

function convertSchemaNode(raw, depth = 0) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || depth > 10) return { type: "STRING" };
  const out = { type: convertSchemaType(raw.type) };
  if (typeof raw.description === "string" && raw.description.trim()) {
    out.description = raw.description.trim().slice(0, 600);
  }
  if (Array.isArray(raw.enum) && raw.enum.length) {
    out.enum = raw.enum.filter((v) => typeof v === "string" || typeof v === "number" || typeof v === "boolean");
  }
  if (out.type === "ARRAY" && raw.items && typeof raw.items === "object") {
    out.items = convertSchemaNode(raw.items, depth + 1);
  }
  if (raw.properties && typeof raw.properties === "object" && !Array.isArray(raw.properties)) {
    const props = {};
    for (const [k, v] of Object.entries(raw.properties)) {
      if (!k || k === "$schema" || k === "additionalProperties") continue;
      props[k] = convertSchemaNode(v, depth + 1);
    }
    if (Object.keys(props).length > 0) {
      out.type = "OBJECT";
      out.properties = props;
      if (Array.isArray(raw.required) && raw.required.length) {
        const req = raw.required.filter((r) => typeof r === "string" && Object.hasOwn(props, r));
        if (req.length) out.required = req;
      }
    }
  }
  return out;
}

/**
 * OpenAI Realtime tool tanımlarını Gemini `functionDeclarations` biçimine dönüştürür.
 * Sıfır parametreli araçlarda `parameters` alanı tamamen atlanır (Gemini 400 önlenir).
 * `nonBlocking: true` iken her araca `behavior: "NON_BLOCKING"` eklenir (`LOW`/`MEDIUM`/`HIGH` için zorunlu).
 */
export function toGeminiFunctionDeclarations(openAiTools, { nonBlocking = false } = {}) {
  if (!Array.isArray(openAiTools)) return [];
  const out = [];
  for (const t of openAiTools) {
    if (!t || typeof t !== "object" || typeof t.name !== "string" || !t.name.trim()) continue;
    const rawParams = t.parameters && typeof t.parameters === "object" ? t.parameters : null;
    const converted = rawParams ? convertSchemaNode(rawParams) : null;
    const hasProps = !!(converted?.properties && Object.keys(converted.properties).length > 0);
    const decl = {
      name: t.name.trim(),
      description: String(t.description || t.name).trim().slice(0, 1000) || t.name.trim(),
      ...(hasProps ? { parameters: converted } : {}),
      ...(nonBlocking ? { behavior: "NON_BLOCKING" } : {}),
    };
    out.push(decl);
  }
  return out;
}

export function buildGeminiLiveSetup({
  model = DEFAULT_GEMINI_LIVE_MODEL,
  voice = DEFAULT_GEMINI_LIVE_VOICE,
  instructions = "",
  tools = [],
  resumptionHandle = "",
  thinkingLevel = "MINIMAL",
} = {}) {
  const cleanModel = resolveGeminiLiveModel(model);
  const cleanVoice = resolveGeminiLiveVoice(voice);
  const level = resolveGeminiThinkingLevel(thinkingLevel);
  const handle = String(resumptionHandle || "").trim();
  return {
    model: `models/${cleanModel}`,
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: cleanVoice },
        },
      },
      thinkingConfig: { thinkingLevel: level },
    },
    systemInstruction: {
      parts: [{ text: String(instructions || "") }],
    },
    ...(Array.isArray(tools) && tools.length ? { tools: [{ functionDeclarations: tools }] } : {}),
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    contextWindowCompression: {
      slidingWindow: {},
    },
    sessionResumption: handle ? { handle } : {},
    realtimeInputConfig: {
      automaticActivityDetection: { disabled: false },
      activityHandling: "START_OF_ACTIVITY_INTERRUPTS",
    },
  };
}

function geminiErrorCode(rawBody) {
  try {
    const j = JSON.parse(rawBody || "{}");
    const err = j?.error;
    if (typeof err?.status === "string" && err.status.trim()) return err.status.trim().toLowerCase();
    if (typeof err?.code === "string" && err.code.trim()) return err.code.trim().toLowerCase();
  } catch {}
  return "";
}

function isModelAccessFailure(status, code, rawBody) {
  return (
    [400, 404].includes(status) &&
    !/API_KEY_INVALID|api key not valid/i.test(rawBody) &&
    (code === "not_found" ||
      code === "model_not_found" ||
      /model.{0,120}(not found|not supported|unavailable)/i.test(rawBody))
  );
}

function compatibleVoiceSetup(setup) {
  const gen = setup?.generationConfig && typeof setup.generationConfig === "object"
    ? setup.generationConfig
    : {};
  return {
    model: setup.model,
    generationConfig: {
      responseModalities: ["AUDIO"],
      ...(gen.speechConfig ? { speechConfig: gen.speechConfig } : {}),
    },
    systemInstruction: setup.systemInstruction,
    ...(setup.tools ? { tools: setup.tools } : {}),
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    sessionResumption: setup.sessionResumption || {},
  };
}

function makeGeminiError(message, { status = 502, code = "voice_provider_unavailable", retryable = false, retryAfter } = {}) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  err.scope = "provider";
  err.retryable = retryable;
  if (retryAfter !== undefined) err.retryAfter = retryAfter;
  return err;
}

export async function createGeminiLiveSession({
  apiKey,
  setup,
  fetchImpl = fetch,
  signal,
} = {}) {
  const key = String(apiKey || "").trim();
  if (!key) {
    throw makeGeminiError("Gemini Live ses bağlantısı yapılandırılmamış.", {
      status: 503,
      code: "voice_provider_unavailable",
      retryable: false,
    });
  }
  const rawModel = typeof setup?.model === "string" ? setup.model : DEFAULT_GEMINI_LIVE_MODEL;
  const candidates = geminiFallbackModels(rawModel);
  const now = Date.now();
  const newSessionExpireTime = new Date(now + 60_000).toISOString();
  const expireTime = new Date(now + 30 * 60_000).toISOString();

  let compatible = false;
  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    const baseSetup = {
      ...setup,
      model: candidate.startsWith("models/") ? candidate : `models/${candidate}`,
    };
    const liveSetup = compatible ? compatibleVoiceSetup(baseSetup) : baseSetup;
    const reqSignal = signal
      ? (typeof AbortSignal.any === "function" ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : signal)
      : AbortSignal.timeout(15_000);

    const res = await fetchImpl(GEMINI_AUTH_TOKENS_URL, {
      method: "POST",
      headers: {
        "x-goog-api-key": key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        uses: 1,
        expireTime,
        newSessionExpireTime,
        bidiGenerateContentSetup: liveSetup,
      }),
      signal: reqSignal,
    });
    const rawText = await res.text().catch(() => "");
    let json = {};
    try { json = JSON.parse(rawText); } catch { json = {}; }

    if (res.ok && typeof json?.name === "string" && json.name.trim()) {
      return {
        token: json.name.trim(),
        expiresAt: typeof json.expireTime === "string" ? json.expireTime : expireTime,
        model: candidate,
        provider: "gemini-live",
        wsEndpoint: GEMINI_LIVE_WS_ENDPOINT,
      };
    }

    const code = geminiErrorCode(rawText);
    const isAuthError = res.status === 401 || res.status === 403 || code === "unauthenticated" || code === "permission_denied" || /API_KEY_INVALID|api key not valid/i.test(rawText);
    const isQuotaError = res.status === 429 || code === "resource_exhausted" || code === "quota_exceeded";

    if (isAuthError) {
      throw makeGeminiError("Gemini anahtarı reddedildi veya ses erişim izni yok.", {
        status: 502,
        code: "voice_provider_auth",
        retryable: false,
      });
    }
    if (isQuotaError) {
      throw makeGeminiError("Gemini sesli görüşme kotası doldu. Biraz sonra tekrar dene veya yazarak devam et.", {
        status: 429,
        code: "voice_provider_quota",
        retryable: false,
      });
    }
    if ([502, 503, 504].includes(res.status) && i < candidates.length - 1) {
      continue;
    }
    if (!compatible && res.status === 400 && code === "invalid_argument" && !isModelAccessFailure(res.status, code, rawText)) {
      compatible = true;
      i--;
      continue;
    }
    if (i < candidates.length - 1 && isModelAccessFailure(res.status, code, rawText)) {
      continue;
    }
    throw makeGeminiError(
      res.status === 400
        ? "Gemini Live oturum ayarlarını kabul etmedi (400)."
        : "Gemini Live ses bağlantısı şu anda başlatılamadı.",
      {
        status: res.status || 502,
        code: "voice_provider_unavailable",
        retryable: [500, 502, 503, 504].includes(res.status),
      },
    );
  }

  throw makeGeminiError("Gemini Live ses bağlantısı şu anda başlatılamadı.", {
    status: 502,
    code: "voice_provider_unavailable",
    retryable: true,
  });
}
