// OpenAI payload compatibility; model discovery and account authorization stay in the router.
export const SOL_EFFORTS = Object.freeze(["low", "medium", "high", "xhigh", "max"]);
export const STANDARD_EFFORTS = Object.freeze(["low", "medium", "high"]);
export const isSpectrumSol = model => /^(?:openai\/)?gpt-6\.2-sol$/i.test(String(model || ""));
export const isAntigravityCarbon = model => /^(?:(?:google|antigravity)\/)?(?:gemini-4-(?:carbon|neon)|neon-orchestrator)(?:[-.]|$)/i.test(String(model || ""));
const isOpenAiReasoning = model => /^(?:openai\/)?(?:gpt-[5-9]|o[1-9])(?![a-z])/i.test(String(model || ""));
export const supportsReasoningEffort = model => isSpectrumSol(model) || isOpenAiReasoning(model);

export function reasoningSetting(value) {
  if (value == null || value === "" || value === "default") return undefined;
  if (!SOL_EFFORTS.includes(value)) throw new TypeError("Akıl yürütme düzeyi geçersiz. Model ayarından yeniden seç.");
  return value;
}
function normalizedEffort(model, effort) {
  const selected = reasoningSetting(effort);
  if (!selected) return undefined;
  if (isSpectrumSol(model) || model === "gpt-6.3-astra") return selected;
  return STANDARD_EFFORTS.includes(selected) ? selected : "high";
}
export function modelPayload(provider, base, input, effort) {
  const body = { ...input };
  let host = ""; try { host = new URL(base).hostname; } catch {}
  const direct = provider === "openai" || provider === "gitmapp" && host === "api.openai.com";
  if (direct) {
    body.model = String(body.model).replace(/^openai\//i, "");
    if (/^(gpt-[5-9]|o[1-9])(?![a-z])/i.test(body.model)) {
      if (body.max_tokens != null) { body.max_completion_tokens = body.max_tokens; delete body.max_tokens; }
      delete body.temperature;
    }
  }
  if (direct && supportsReasoningEffort(body.model)) {
    if (isSpectrumSol(body.model)) delete body.temperature;
    const selected = normalizedEffort(body.model, effort);
    if (selected) body.reasoning_effort = selected;
  }
  if (direct && body.model === "gpt-6-luna" && (body.tools?.length || body.functions?.length)) body.reasoning_effort = "none";
  return body;
}
