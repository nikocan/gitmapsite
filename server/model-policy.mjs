// Antigravity ve Google Gemini akıl yürütme düzeyi uyumu; model keşfi ve yetki yönlendiricide kalır.
export const ANTIGRAVITY_EFFORTS = Object.freeze(["low", "medium", "high", "xhigh", "max"]);
export const STANDARD_EFFORTS = Object.freeze(["low", "medium", "high"]);
export const isAntigravityCarbon = (model) =>
  /^(?:(?:google|antigravity)\/)?(?:gemini-4-(?:carbon|neon)|neon-orchestrator)(?:[-.]|$)/i.test(String(model || ""));
const isGeminiReasoning = (model) =>
  /^(?:(?:google|antigravity)\/)?gemini-(?:2\.5|3|4)(?:[-.]|$)/i.test(String(model || ""));
export const supportsReasoningEffort = (model) => isAntigravityCarbon(model) || isGeminiReasoning(model);

export function reasoningSetting(value) {
  if (value == null || value === "" || value === "default") return undefined;
  const clean = String(value).trim().toLowerCase();
  if (!ANTIGRAVITY_EFFORTS.includes(clean)) throw new Error("Akıl yürütme düzeyi geçersiz.");
  return clean;
}

export function effortForModel(model, effort) {
  const selected = reasoningSetting(effort);
  if (!selected || !supportsReasoningEffort(model)) return undefined;
  if (isAntigravityCarbon(model)) return selected;
  return selected === "xhigh" || selected === "max" ? "high" : selected;
}

export function modelPayload(provider, base, input, effort) {
  const body = { ...input };
  let host = "";
  try { host = new URL(base).hostname; } catch {}
  const isGemini = provider === "gemini" || host === "generativelanguage.googleapis.com";
  const isOpenRouter = provider === "openrouter" || provider === "gitmapp" || host === "openrouter.ai";
  if (!isGemini && !isOpenRouter) return body;
  const selected = reasoningSetting(effort);
  if (selected && supportsReasoningEffort(body.model)) {
    body.reasoning_effort = selected === "xhigh" || selected === "max" ? "high" : selected;
  }
  return body;
}
