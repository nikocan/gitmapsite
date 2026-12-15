import { createHash } from "node:crypto";
import { openAIKey } from "./studio-gpt.mjs";

export const OPENAI_TRANSCRIPTION_MODEL = "gpt-transcribe";
export const OPENAI_REALTIME_MODEL = "gpt-realtime-2.1";
export const OPENAI_REALTIME_MINI_MODEL = "gpt-realtime-2.1-mini";
const VOICES = new Set(["alloy", "ash", "ballad", "coral", "echo", "sage", "shimmer", "verse", "marin", "cedar"]);
export const openAIRealtimeVoice = value => VOICES.has(value) ? value : "marin";
export function openAIRealtimeModels(value) {
  const requested = String(value || "").trim().replace(/^openai\//i, "");
  const valid = /^gpt-realtime(?:-\d+(?:\.\d+)?)?(?:-mini)?(?:-\d{4}-\d{2}-\d{2})?$/.test(requested);
  return [...new Set([valid ? requested : OPENAI_REALTIME_MODEL, OPENAI_REALTIME_MODEL, OPENAI_REALTIME_MINI_MODEL])];
}
export function openAIRealtimeSession({ instructions = "", tools = [], model = OPENAI_REALTIME_MODEL, voice, maxOutputTokens = 900 } = {}) {
  return { type: "realtime", model, output_modalities: ["audio"], instructions,
    max_output_tokens: maxOutputTokens, tools, tool_choice: "auto",
    audio: {
      input: { transcription: { model: OPENAI_TRANSCRIPTION_MODEL, language: "tr" },
        noise_reduction: { type: "near_field" },
        turn_detection: { type: "semantic_vad", eagerness: "auto", create_response: true, interrupt_response: true } },
      output: { voice: openAIRealtimeVoice(voice) }
    } };
}
const failure = (message, status, code, retryable = false, retryAfter = 0, retry = "") =>
  Object.assign(new Error(message), { status, code, scope: "provider", retryable, retryAfter, retry });
function upstreamFailure(response, raw) {
  let error; try { error = JSON.parse(raw)?.error; } catch { }
  const status = response.status;
  if ([400, 403, 404].includes(status) && (["model_not_found", "model_not_available", "unsupported_model"].includes(error?.code) || ["model", "session.model"].includes(error?.param))) {
    return failure("OpenAI projesinde Realtime ses modeline erişim yok. Hesabının model erişimini kontrol et.", 502, "voice_provider_model", false, 0, "model");
  }
  if ([401, 403].includes(status)) return failure("OpenAI ses anahtarını veya Realtime yetkisini reddetti. Seçtiğin OpenAI hesabının bağlantısını kontrol et.", 502, "voice_provider_auth");
  if (status === 429 && [error?.code, error?.type].includes("insufficient_quota")) return failure("OpenAI projesinin API kotası doldu. Hesabının fatura ve kullanım sınırlarını kontrol et.", 429, "voice_provider_quota");
  if (status === 429) {
    const seconds = Number(response.headers?.get?.("retry-after"));
    return failure("OpenAI ses isteği sınırına ulaşıldı. Biraz sonra tekrar dene.", 429, "voice_provider_rate_limited", true, Number.isFinite(seconds) && seconds > 0 ? Math.min(3600, Math.ceil(seconds)) : 30);
  }
  if ([400, 422].includes(status)) return failure("OpenAI ses bağlantısı ayarlarını kabul etmedi. Yazarak devam edebilir veya yeniden deneyebilirsin.", 502, "voice_provider_request");
  return failure("OpenAI ses hizmeti şu an yanıt veremiyor. Biraz sonra tekrar dene.", 502, "voice_provider_unavailable", true, 30);
}

// Server-side multipart SDP exchange. The browser never receives an API key.
// The caller chooses the billing account; a failed key never switches accounts.
export async function createOpenAIRealtimeCall({ apiKeys = [], sdp, model, session = null, instructions, tools, voice,
  userId = "", fetchImpl = fetch, signal, onCall } = {}) {
  if (typeof sdp !== "string" || sdp.length >= 64000 || !/^v=0\r?\n/.test(sdp) || !/\nm=audio /.test(sdp)) throw failure("Ses bağlantısı geçersiz.", 400, "voice_invalid_sdp");
  const key = openAIKey(apiKeys[0]);
  if (!key) throw failure("Ses için Realtime erişimi olan bir OpenAI hesabı bağla.", 503, "voice_provider_unavailable");
  const requestSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(18000)]) : AbortSignal.timeout(18000);
  const safetyId = createHash("sha256").update("gitmapp-voice:" + userId).digest("hex");
  let error;
  for (const selectedModel of openAIRealtimeModels(model)) {
    if (requestSignal.aborted) throw failure("Ses bağlantısı iptal edildi veya zaman aşımına uğradı.", 504, "voice_provider_timeout", true, 30);
    const config = session ? { ...session, type: "realtime", model: selectedModel } : openAIRealtimeSession({ instructions, tools, voice, model: selectedModel });
    const body = new FormData(); body.set("sdp", sdp); body.set("session", JSON.stringify(config));
    let response, answer;
    try {
      response = await fetchImpl("https://api.openai.com/v1/realtime/calls", { method: "POST", redirect: "error",
        headers: { Authorization: "Bearer " + key, "OpenAI-Safety-Identifier": safetyId }, body, signal: requestSignal });
      answer = await response.text();
    } catch {
      if (requestSignal.aborted) throw failure("Ses bağlantısı iptal edildi veya zaman aşımına uğradı.", 504, "voice_provider_timeout", true, 30);
      throw failure("OpenAI ses hizmetine ulaşılamadı. Biraz sonra tekrar dene.", 502, "voice_provider_unavailable", true, 30);
    }
    if (response.ok) {
      if (answer.length >= 64000 || !/^v=0\r?\n/.test(answer) || !/\nm=audio /.test(answer)) throw failure("OpenAI geçerli bir ses bağlantısı döndürmedi.", 502, "voice_provider_invalid_response", true, 30);
      const billing = onCall?.(selectedModel,response.headers?.get?.("location"));
      return { sdp: answer, provider: "openai-realtime", model: selectedModel, ...(billing ? {billing} : {}) };
    }
    error = upstreamFailure(response, answer);
    if (error.retry !== "model") throw error;
  }
  throw error;
}
