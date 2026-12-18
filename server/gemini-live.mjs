// Antigravity / Google Gemini Live (BidiGenerateContentConstrained) & Gemini TTS + FFmpeg MP3 kodlayıcı
import { spawn, spawnSync } from "node:child_process";

export const GEMINI_LIVE_MODELS = [
  "gemini-4-live",
  "gemini-3.8-live",
  "gemini-2.5-flash-native-audio-preview-12-2025",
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
  onyx: "Fenrir",
  fable: "Leda",
  ballad: "Orus",
  cedar: "Fenrir"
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

const FFMPEG_PCM_ARGS = [
  "-nostdin", "-hide_banner", "-loglevel", "error", "-f", "s16le", "-ar", "24000", "-ac", "1",
  "-i", "pipe:0", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "64k", "-f", "mp3", "pipe:1"
];
const FFMPEG_WAV_ARGS = [
  "-nostdin", "-hide_banner", "-loglevel", "error", "-f", "wav",
  "-i", "pipe:0", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "64k", "-f", "mp3", "pipe:1"
];

let mp3Ready;
export function speechReady() {
  if (mp3Ready === undefined) {
    const probe = spawnSync("ffmpeg", FFMPEG_PCM_ARGS, { input: Buffer.alloc(4800), timeout: 3000, env: { PATH: process.env.PATH } });
    mp3Ready = probe.status === 0 && probe.stdout?.length > 0;
  }
  return mp3Ready;
}

export function encodeSpeech(audioBuffer, signal, inputFormat = "wav") {
  if (signal?.aborted) throw liveError(504, "Seslendirme durduruldu veya zaman aşımına uğradı.");
  if (!Buffer.isBuffer(audioBuffer) || !audioBuffer.length || audioBuffer.length > 16_000_000) {
    throw liveError(502, "Ses üretilemedi. Metni okuyabilir veya yeniden deneyebilirsin.");
  }
  const args = inputFormat === "s16le" ? FFMPEG_PCM_ARGS : FFMPEG_WAV_ARGS;
  return new Promise((resolve, reject) => {
    const child = spawn("ffmpeg", args, {
      stdio: ["pipe", "pipe", "ignore"],
      ...(signal ? { signal } : {}),
      timeout: 10000,
      killSignal: "SIGKILL",
      env: { PATH: process.env.PATH }
    });
    const output = [];
    let bytes = 0;
    const fail = () => {
      try { child.kill("SIGKILL"); } catch {}
      reject(signal?.aborted
        ? liveError(504, "Seslendirme durduruldu veya zaman aşımına uğradı.")
        : liveError(503, "Sunucuda MP3 seslendirme hazır değil. Yöneticiye bildir."));
    };
    child.once("error", fail);
    child.stdin.once("error", fail);
    child.stdout.once("error", fail);
    child.stdout.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > 5_000_000) return fail();
      output.push(chunk);
    });
    child.once("close", (code) => {
      if (code !== 0 || !bytes || signal?.aborted) return fail();
      resolve(Buffer.concat(output));
    });
    child.stdin.end(audioBuffer);
  });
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

export function toGeminiFunctionDeclarations(toolSpecs) {
  if (!Array.isArray(toolSpecs) || !toolSpecs.length) return [];
  const decls = [];
  for (const item of toolSpecs) {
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

function liveError(status, message, extra = {}) {
  const opts = typeof extra === "string" || typeof extra === "number" ? { code: extra } : (extra || {});
  return Object.assign(new Error(message), {
    status,
    scope: opts.scope || "provider",
    code: opts.code || (status === 429 ? "voice_provider_rate_limit" : "voice_provider_unavailable"),
    retryable: opts.retryable ?? (status >= 500 || status === 429),
    retryAfter: opts.retryAfter ?? 30,
    ...opts
  });
}

export async function mintGeminiLiveToken({
  apiKeys,
  baseUrl = "https://generativelanguage.googleapis.com",
  model = "",
  systemInstruction = "",
  voiceName = "Aoede",
  tools = [],
  resumptionHandle = "",
  fetchImpl = fetch,
  signal = null,
  now = Date.now
}) {
  const keys = (Array.isArray(apiKeys) ? apiKeys : [apiKeys])
    .map((k) => String(k || "").trim())
    .filter(Boolean);
  if (!keys.length) {
    throw liveError(503, "Gemini Live ses oturumu için bağlı bir Gemini API anahtarı gerekiyor.", {
      code: "voice_provider_unavailable",
      retryable: true,
      retryAfter: 30
    });
  }
  const cleanBase = String(baseUrl || "https://generativelanguage.googleapis.com").replace(/\/+$/, "");
  const wsOrigin = cleanBase.replace(/^https:/i, "wss:").replace(/^http:/i, "ws:");
  const candidates = [...new Set([model, ...GEMINI_LIVE_MODELS].map((m) => String(m || "").trim().replace(/^models\//, "")).filter(Boolean))];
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
      const setupVariants = [
        {
          ...baseSetup,
          contextWindowCompression: { slidingWindow: {} },
          sessionResumption: cleanHandle ? { handle: cleanHandle } : {}
        },
        baseSetup
      ];
      for (let variantIdx = 0; variantIdx < setupVariants.length; variantIdx++) {
        const setup = setupVariants[variantIdx];
        const requestSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(12000)]) : AbortSignal.timeout(12000);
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
            signal: requestSignal
          });
          raw = await response.text();
        } catch (err) {
          if (err?.name === "TimeoutError" || signal?.aborted) {
            throw liveError(504, "Ses bağlantısı iptal edildi veya zaman aşımına uğradı.", {
              code: "voice_provider_timeout",
              retryable: true,
              retryAfter: 15
            });
          }
          throw liveError(502, "Gemini Live ses hizmetine ulaşılamadı. Biraz sonra tekrar dene.", {
            code: "voice_provider_unavailable",
            retryable: true,
            retryAfter: 30
          });
        }

        if (response.ok) {
          let parsed = null;
          try { parsed = JSON.parse(raw); } catch { parsed = null; }
          const token = String(parsed?.name || parsed?.token || "").trim();
          if (!token) {
            throw liveError(502, "Gemini Live geçerli bir oturum anahtarı döndürmedi.", {
              code: "voice_provider_invalid_response",
              retryable: true,
              retryAfter: 30
            });
          }
          return {
            provider: "gemini-live",
            token,
            wsUrl: wsOrigin + "/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=" + encodeURIComponent(token),
            model: selectedModel,
            voice: resolvedVoice,
            expiresAt: parsed?.expireTime || expireAt
          };
        }

        let errJson = null;
        try { errJson = JSON.parse(raw); } catch { errJson = null; }
        const errCode = String(errJson?.error?.code || errJson?.error?.status || "").toLowerCase();
        const errParam = String(errJson?.error?.param || "").toLowerCase();
        const errMessage = String(errJson?.error?.message || raw || "");
        const errText = `${errCode} ${errParam} ${errMessage}`;

        if (response.status === 429) {
          const isQuota = /insufficient_quota|resource_exhausted|quota|billing/i.test(errText);
          throw liveError(429,
            isQuota
              ? "Gemini API kotası yetersiz. Yönetim panelinden veya hesap ayarlarından kotayı kontrol et."
              : "Gemini Live istek sınırına ulaşıldı. Biraz sonra tekrar dene.",
            {
              code: isQuota ? "voice_provider_quota" : "voice_provider_rate_limit",
              retryable: !isQuota,
              retryAfter: isQuota ? 300 : 30
            }
          );
        }
        if ([401, 403].includes(response.status)) {
          throw liveError(502, "Kayıtlı Gemini anahtarı Live oturumu için yetkilendirilemedi.", {
            code: "voice_provider_auth",
            retryable: false,
            retryAfter: 300
          });
        }
        if (response.status === 400) {
          if (variantIdx === 0 && !errParam && !/invalid.*(?:audio|voice|sdp|param)/i.test(errText)) {
            lastFailure = liveError(502, "Gemini Live ses bağlantısı ayarlarını kabul etmedi.", {
              code: "voice_provider_config",
              retryable: false,
              retryAfter: 300
            });
            continue;
          }
          throw liveError(502, "Gemini Live ses bağlantısı ayarlarını kabul etmedi.", {
            code: "voice_provider_config",
            retryable: false,
            retryAfter: 300
          });
        }
        if (response.status === 404 || /model_not_found/i.test(errText)) {
          lastFailure = liveError(502, "Uygun Gemini Live ses modeli bulunamadı.", {
            code: "voice_provider_model",
            retryable: false,
            retryAfter: 300
          });
          break;
        }
        throw liveError(502, "Gemini Live ses hizmeti şu an yanıt veremiyor.", {
          code: "voice_provider_unavailable",
          retryable: true,
          retryAfter: 30
        });
      }
    }
    if (lastFailure) throw lastFailure;
  }
  throw lastFailure || liveError(502, "Gemini Live oturumu başlatılamadı.", {
    code: "voice_provider_unavailable",
    retryable: true,
    retryAfter: 30
  });
}

export async function synthesizeGeminiSpeech({
  apiKeys,
  baseUrl = "https://generativelanguage.googleapis.com",
  text,
  voice = "Aoede",
  model = "",
  format = "wav",
  signal = null,
  fetchImpl = fetch
}) {
  const keys = (Array.isArray(apiKeys) ? apiKeys : [apiKeys])
    .map((k) => String(k || "").trim())
    .filter(Boolean);
  const cleanText = String(text || "").replace(/\s+/g, " ").trim().slice(0, 1200);
  if (!keys.length) throw liveError(503, "Doğal ses için Gemini API anahtarı gerekiyor.");
  if (!cleanText) throw liveError(400, "Okunacak metin yok.");
  if (format === "mp3" && !speechReady()) {
    throw liveError(503, "Sunucuda MP3 seslendirme hazır değil. Yöneticiye bildir.");
  }

  const cleanBase = String(baseUrl || "https://generativelanguage.googleapis.com").replace(/\/+$/, "");
  const resolvedVoice = resolveGeminiVoice(voice);
  const candidates = [...new Set([model, ...GEMINI_TTS_MODELS].map((m) => String(m || "").trim().replace(/^models\//, "")).filter(Boolean))];

  let lastFailure = null;
  for (const key of keys) {
    for (const selectedModel of candidates) {
      let response, data;
      try {
        const requestSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(12000)]) : AbortSignal.timeout(12000);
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
          signal: requestSignal
        });
        data = response.ok ? await response.json().catch(() => null) : null;
      } catch {
        if (signal?.aborted) throw liveError(504, "Seslendirme durduruldu veya zaman aşımına uğradı.");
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
          const wavBuf = isPcm ? pcm16ToWav(rawBuf, rate) : rawBuf;
          if (format === "mp3") {
            const mp3Buf = await encodeSpeech(wavBuf, signal, "wav");
            return {
              buffer: mp3Buf,
              contentType: "audio/mpeg",
              model: selectedModel,
              voice: resolvedVoice
            };
          }
          return {
            buffer: wavBuf,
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
