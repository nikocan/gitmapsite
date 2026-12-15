// Provider payload compatibility; model discovery and account authorization stay in the router.
export const SOL_EFFORTS = Object.freeze(["low", "medium", "high", "xhigh", "max"]);
export const STANDARD_EFFORTS = Object.freeze(["low", "medium", "high"]);
export const isSpectrumSol = model => /^(?:openai\/)?gpt-6\.2-sol$/i.test(String(model || ""));
export const isAntigravityCarbon = model => /^(?:(?:google|antigravity)\/)?(?:gemini-4-(?:carbon|neon)|neon-orchestrator)(?:[-.]|$)/i.test(String(model || ""));
const isOpenAiReasoning = model => /^(?:openai\/)?(?:gpt-[5-9]|o[1-9])(?![a-z])/i.test(String(model || ""));
const isGeminiReasoning = model => /^(?:(?:google|antigravity)\/)?gemini-(?:2\.5|[3-9])(?![0-9])/i.test(String(model || ""));
const isOpenReasoning = model => /(?:^|\/)(?:deepseek-r1|qwq)(?:[-.]|$)/i.test(String(model || ""));
export const supportsReasoningEffort = model => isSpectrumSol(model) || isAntigravityCarbon(model) || isOpenAiReasoning(model) || isGeminiReasoning(model) || isOpenReasoning(model);

export function reasoningSetting(value) {
  if (value == null || value === "" || value === "default") return undefined;
  if (!SOL_EFFORTS.includes(value)) throw new TypeError("Akıl yürütme düzeyi geçersiz. Model ayarından yeniden seç.");
  return value;
}
function normalizedEffort(model, effort) {
  const selected = reasoningSetting(effort);
  if (!selected) return undefined;
  if (isSpectrumSol(model) || isAntigravityCarbon(model)) return selected;
  return STANDARD_EFFORTS.includes(selected) ? selected : "high";
}
export function modelPayload(provider, base, input, effort) {
  const body = { ...input };
  let host = ""; try { host = new URL(base).hostname; } catch {}
  const direct = provider === "openai" || provider === "chatgpt" || provider === "gitmapp" && host === "api.openai.com";
  const router = provider === "openrouter" || provider === "gitmapp" && host === "openrouter.ai";
  const gemini = provider === "gemini" || host === "generativelanguage.googleapis.com";
  if (gemini && /^antigravity\//i.test(String(body.model || ""))) {
    body.model = String(body.model).replace(/^antigravity\//i, "");
  }
  if (direct) {
    body.model = String(body.model).replace(/^openai\//i, "");
    if (/^(gpt-[5-9]|o[1-9])(?![a-z])/i.test(body.model)) {
      if (body.max_tokens != null) { body.max_completion_tokens = body.max_tokens; delete body.max_tokens; }
      delete body.temperature;
    }
  }
  const canApply = (isSpectrumSol(body.model) && (direct || router))
    || (isAntigravityCarbon(body.model) && (gemini || router))
    || (isOpenAiReasoning(body.model) && (direct || router))
    || (isGeminiReasoning(body.model) && (gemini || router))
    || (isOpenReasoning(body.model) && router);
  if (canApply) {
    if (isSpectrumSol(body.model)) delete body.temperature;
    const selected = normalizedEffort(body.model, effort);
    if (selected) {
      if (router) body.reasoning = { ...body.reasoning, effort: selected };
      else body.reasoning_effort = selected;
    }
  }
  if (direct && body.model === "gpt-6-luna" && (body.tools?.length || body.functions?.length)) {
    body.reasoning_effort = "none";
  }
  return body;
}
