// En iyi modelden başlayarak sırayla denenir. Gemini 2.5 Live yerel ses modelleri
// 13 Aralık 2026'da emekliye ayrıldığı için yalnız son çare olarak listede kalır.
export const GEMINI_LIVE_MODELS = [
  "gemini-4-live",
  "gemini-3.8-live",
  "gemini-3.1-flash-live-preview",
  "gemini-2.5-flash-native-audio-latest"
];

export const GEMINI_TTS_MODELS = [
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
  "gemini-2.5-flash-preview-tts"
];

export const GEMINI_PREBUILT_VOICES = [
  "Aoede",
  "Kore",
  "Zephyr",
  "Puck",
  "Charon",
  "Fenrir",
  "Leda",
  "Orus"
];

const VOICE_MAP = {
  nova: "Aoede",
  marin: "Aoede",
  sage: "Kore",
  alloy: "Kore",
  shimmer: "Zephyr",
  verse: "Zephyr",
  coral: "Puck",
  echo: "Puck",
  ash: "Charon",
  cedar: "Charon",
  onyx: "Fenrir",
  fable: "Leda",
  ballad: "Orus"
};

export function resolveGeminiVoice(voice) {
  const raw = String(voice || "").trim();
  if (!raw) return "Aoede";
  const mapped = VOICE_MAP[raw.toLowerCase()];
  if (mapped) return mapped;
  const matched = GEMINI_PREBUILT_VOICES.find((v) => v.toLowerCase() === raw.toLowerCase());
  return matched || "Aoede";
}

export function pcm16ToWav(pcmInput, sampleRate = 24000, channels = 1) {
  const pcm = Buffer.isBuffer(pcmInput)
    ? pcmInput
    : Buffer.from(pcmInput?.buffer || pcmInput || new Uint8Array(0), pcmInput?.byteOffset || 0, pcmInput?.byteLength || 0);
  const rate = Math.max(8000, Math.min(96000, Number(sampleRate) || 24000));
  const ch = Math.max(1, Math.min(2, Number(channels) || 1));
  const bitsPerSample = 16;
  const byteRate = rate * ch * (bitsPerSample / 8);
  const blockAlign = ch * (bitsPerSample / 8);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(ch, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

const GEMINI_SCHEMA_TYPES = {
  object: "OBJECT",
  string: "STRING",
  boolean: "BOOLEAN",
  number: "NUMBER",
  integer: "INTEGER",
  array: "ARRAY"
};

function convertSchema(schema) {
  if (!schema || typeof schema !== "object") return undefined;
  const out = {};
  const rawType = typeof schema.type === "string"
    ? schema.type.toLowerCase()
    : Array.isArray(schema.type)
      ? String(schema.type.find((t) => t !== "null") || "string").toLowerCase()
      : "";
  if (rawType && GEMINI_SCHEMA_TYPES[rawType]) {
    out.type = GEMINI_SCHEMA_TYPES[rawType];
  } else if (schema.properties && typeof schema.properties === "object") {
    out.type = "OBJECT";
  }
  if (typeof schema.description === "string" && schema.description) {
    out.description = schema.description;
  }
  if (Array.isArray(schema.enum) && schema.enum.length) {
    out.enum = schema.enum.map((v) => String(v));
  }
  if (schema.properties && typeof schema.properties === "object") {
    const props = {};
    for (const [k, v] of Object.entries(schema.properties)) {
      const converted = convertSchema(v);
      if (converted) props[k] = converted;
    }
    if (Object.keys(props).length) out.properties = props;
  }
  if (Array.isArray(schema.required) && schema.required.length) {
    out.required = schema.required.filter((k) => typeof k === "string" && (!out.properties || Object.hasOwn(out.properties, k)));
  }
  if (schema.items && typeof schema.items === "object") {
    const convertedItems = convertSchema(schema.items);
    if (convertedItems) out.items = convertedItems;
  }
  return out;
}

export function toGeminiFunctionDeclarations(openaiTools) {
  if (!Array.isArray(openaiTools) || !openaiTools.length) return [];
  const decls = [];
  for (const item of openaiTools) {
    if (!item || typeof item !== "object" || !item.name) continue;
    const decl = {
      name: String(item.name),
      description: String(item.description || "")
    };
    const params = convertSchema(item.parameters);
    if (params && (params.properties || (params.type && params.type !== "OBJECT"))) {
      decl.parameters = params;
    }
    decls.push(decl);
  }
  return decls.length ? [{ functionDeclarations: decls }] : [];
}

function liveError(status, message, code = status) {
  return Object.assign(new Error(message), { status, code });
}

export async function mintGeminiLiveToken({
  apiKeys,
  baseUrl = "https://generativelanguage.googleapis.com",
  model = "",
  systemInstruction = "",
  voiceName = "Aoede",
  tools = [],
  resumptionHandle = "",
  compat = false,
  excludeModels = [],
  fetchImpl = fetch,
  now = Date.now
}) {
  const keys = (Array.isArray(apiKeys) ? apiKeys : [apiKeys])
    .map((k) => String(k || "").trim())
    .filter(Boolean);
  if (!keys.length) {
    throw liveError(503, "Gemini Live ses oturumu için bağlı bir Gemini API anahtarı gerekiyor.");
  }
  const cleanBase = String(baseUrl || "https://generativelanguage.googleapis.com").replace(/\/+$/, "");
  const wsOrigin = cleanBase.replace(/^https:/i, "wss:").replace(/^http:/i, "ws:");
  const excluded = new Set((Array.isArray(excludeModels) ? excludeModels : [])
    .map((m) => String(m || "").trim().replace(/^models\//, "")).filter(Boolean));
  const allCandidates = [...new Set([model, ...GEMINI_LIVE_MODELS].map((m) => String(m || "").trim().replace(/^models\//, "")).filter(Boolean))];
  // A model rejected by the live socket is skipped on the next attempt; never end with an empty list.
  const candidates = allCandidates.filter((m) => !excluded.has(m)).length ? allCandidates.filter((m) => !excluded.has(m)) : allCandidates;
  const resolvedVoice = resolveGeminiVoice(voiceName);
  const geminiTools = toGeminiFunctionDeclarations(tools);
  const cleanHandle = String(resumptionHandle || "").trim().slice(0, 512);
  const nowMs = typeof now === "function" ? Number(now()) : Number(now || Date.now());
  const expireAt = new Date(nowMs + 30 * 60 * 1000).toISOString();
  const newSessionExpireAt = new Date(nowMs + 2 * 60 * 1000).toISOString();

  let lastFailure = null;
  for (const key of keys) {
    for (const selectedModel of candidates) {
      const baseSetup = {
        model: selectedModel.startsWith("models/") ? selectedModel : "models/" + selectedModel,
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: resolvedVoice }
            }
          }
        },
        ...(systemInstruction ? { systemInstruction: { parts: [{ text: String(systemInstruction).slice(0, 24000) }] } } : {}),
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        ...(geminiTools.length ? { tools: geminiTools } : {})
      };
      // compat: the previous socket rejected the full setup, so start with the minimal one.
      const setupVariants = compat ? [baseSetup] : [
        {
          ...baseSetup,
          contextWindowCompression: { slidingWindow: {} },
          sessionResumption: cleanHandle ? { handle: cleanHandle } : {}
        },
        baseSetup
      ];
      let authFailed = false;
      for (let variantIdx = 0; variantIdx < setupVariants.length; variantIdx++) {
        const setup = setupVariants[variantIdx];
        let response, raw;
        try {
          response = await fetchImpl(cleanBase + "/v1beta/auth_tokens", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": key
            },
            body: JSON.stringify({
              uses: 1,
              expireTime: expireAt,
              newSessionExpireTime: newSessionExpireAt,
              bidiGenerateContentSetup: setup
            }),
            signal: AbortSignal.timeout(12000)
          });
          raw = await response.text();
        } catch {
          throw liveError(502, "Gemini Live ses hizmetine ulaşılamadı. Biraz sonra tekrar dene.");
        }

        if (response.ok) {
          let parsed = null;
          try { parsed = JSON.parse(raw); } catch { parsed = null; }
          const token = String(parsed?.name || parsed?.token || "").trim();
          if (!token) {
            lastFailure = liveError(502, "Gemini Live geçerli bir oturum anahtarı döndürmedi.");
            break;
          }
          return {
            provider: "gemini-live",
            token,
            wsUrl: wsOrigin + "/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=" + encodeURIComponent(token),
            model: selectedModel,
            voice: resolvedVoice,
            compat: setup === baseSetup,
            expiresAt: parsed?.expireTime || expireAt
          };
        }

        if (response.status === 429) {
          throw liveError(429, "Gemini Live kullanım sınırına ulaşıldı. Biraz sonra tekrar dene.");
        }
        if ([401, 403].includes(response.status)) {
          lastFailure = liveError(401, "Kayıtlı Gemini anahtarı Live oturumu için yetkilendirilemedi.", 502);
          authFailed = true;
          break;
        }
        if (response.status === 400 && variantIdx === 0 && setupVariants.length > 1) {
          lastFailure = liveError(502, "Uygun Gemini Live ses modeli bulunamadı.");
          continue;
        }
        if ([400, 404].includes(response.status)) {
          lastFailure = liveError(502, "Uygun Gemini Live ses modeli bulunamadı.");
          break;
        }
        lastFailure = liveError(502, "Gemini Live ses hizmeti şu an yanıt veremiyor.");
        break;
      }
      if (authFailed) break;
    }
  }
  throw lastFailure || liveError(502, "Gemini Live oturumu başlatılamadı.");
}

export async function synthesizeGeminiSpeech({
  apiKeys,
  baseUrl = "https://generativelanguage.googleapis.com",
  text,
  voice = "nova",
  model = "",
  fetchImpl = fetch
}) {
  const keys = (Array.isArray(apiKeys) ? apiKeys : [apiKeys])
    .map((k) => String(k || "").trim())
    .filter(Boolean);
  const cleanText = String(text || "").replace(/\s+/g, " ").trim().slice(0, 1200);
  if (!keys.length) throw liveError(503, "Doğal ses için Gemini API anahtarı gerekiyor.");
  if (!cleanText) throw liveError(400, "Okunacak metin yok.");

  const cleanBase = String(baseUrl || "https://generativelanguage.googleapis.com").replace(/\/+$/, "");
  const resolvedVoice = resolveGeminiVoice(voice);
  const candidates = [...new Set([model, ...GEMINI_TTS_MODELS].map((m) => String(m || "").trim().replace(/^models\//, "")).filter(Boolean))];

  let lastFailure = null;
  for (const key of keys) {
    for (const selectedModel of candidates) {
      let response, data;
      try {
        response = await fetchImpl(cleanBase + "/v1beta/models/" + encodeURIComponent(selectedModel) + ":generateContent", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: cleanText }] }],
            generationConfig: {
              responseModalities: ["AUDIO"],
              temperature: 1,
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: resolvedVoice }
                }
              }
            }
          }),
          signal: AbortSignal.timeout(12000)
        });
        data = response.ok ? await response.json().catch(() => null) : null;
      } catch {
        lastFailure = liveError(502, "Gemini ses hizmetine bağlanılamadı.");
        continue;
      }

      if (response.ok) {
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const audioPart = parts.find((p) => p?.inlineData?.data);
        if (audioPart?.inlineData?.data) {
          const rawBuf = Buffer.from(audioPart.inlineData.data, "base64");
          const mime = String(audioPart.inlineData.mimeType || "audio/L16;codec=pcm;rate=24000");
          const rateMatch = /rate=(\d+)/i.exec(mime);
          const rate = rateMatch ? Number(rateMatch[1]) : 24000;
          const hasRiffHeader = rawBuf.length >= 12
            && rawBuf.subarray(0, 4).toString("ascii") === "RIFF"
            && rawBuf.subarray(8, 12).toString("ascii") === "WAVE";
          const isPcm = !hasRiffHeader && (/pcm|audio\/l16/i.test(mime) || !/audio\/(?:wav|mpeg|mp3|ogg|flac|aac|mp4)/i.test(mime));
          return {
            buffer: isPcm ? pcm16ToWav(rawBuf, rate) : rawBuf,
            contentType: hasRiffHeader ? "audio/wav" : (isPcm ? "audio/wav" : mime.split(";")[0].trim()),
            model: selectedModel,
            voice: resolvedVoice
          };
        }
        lastFailure = liveError(502, "Gemini ses çıktısı boş döndü.");
        continue;
      }

      if (response.status === 429) {
        throw liveError(429, "Doğal ses sağlayıcısı kullanım sınırı döndürdü.");
      }
      if ([401, 403].includes(response.status)) {
        lastFailure = liveError(502, "Gemini ses anahtarı yetkilendirilemedi.");
        break;
      }
      lastFailure = liveError(502, "Gemini ses üretilemedi (" + response.status + ").");
    }
  }
  throw lastFailure || liveError(502, "Doğal ses üretilemedi.");
}
