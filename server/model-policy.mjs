// Provider payload compatibility; model discovery and account authorization stay in the router.
export const SOL_EFFORTS = Object.freeze(["low", "medium", "high", "xhigh", "max"]);
export const isSpectrumSol = model => /^(?:openai\/)?gpt-6\.2-sol$/i.test(String(model || ""));
export function reasoningSetting(value) {
  if (value == null || value === "" || value === "default") return undefined;
  if (!SOL_EFFORTS.includes(value)) throw new TypeError("Akıl yürütme düzeyi geçersiz. Model ayarından yeniden seç.");
  return value;
}
export function modelPayload(provider, base, input, effort) {
  const body = { ...input };
  let host = ""; try { host = new URL(base).hostname; } catch {}
  const direct = provider === "openai" || provider === "chatgpt" || provider === "gitmapp" && host === "api.openai.com";
  const router = provider === "openrouter" || provider === "gitmapp" && host === "openrouter.ai";
  if (direct) {
    body.model = String(body.model).replace(/^openai\//i, "");
    if (/^(gpt-[5-9]|o[1-9])(?![a-z])/i.test(body.model)) {
      if (body.max_tokens != null) { body.max_completion_tokens = body.max_tokens; delete body.max_tokens; }
      delete body.temperature;
    }
  }
  if (isSpectrumSol(body.model) && (direct || router)) {
    delete body.temperature;
    const selected = reasoningSetting(effort);
    if (selected) {
      if (router) body.reasoning = { ...body.reasoning, effort: selected };
      else body.reasoning_effort = selected;
    }
  }
  return body;
}
