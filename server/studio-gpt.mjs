// Only aliases supported by this Chat Completions client. Intersect with the actual account.
export const GPT_MODELS = Object.freeze(["gpt-5.4-mini","gpt-5.4","gpt-5.5","gpt-4.1-mini","gpt-4.1"]);
export function gptCatalog(ids) {
  return GPT_MODELS.filter(id => ids.includes(id));
}
export function chooseGpt(ids, operation, kind, requested) {
  const pool = gptCatalog(ids);
  if (requested) return pool.includes(requested) ? requested : null;
  const short = operation === "plan" || operation === "copilot" || (operation === "build" && kind === "site");
  const order = short ? ["gpt-5.4-mini","gpt-4.1-mini"] :
    kind === "game" ? ["gpt-5.5","gpt-5.4","gpt-4.1"] : ["gpt-5.4","gpt-5.5","gpt-4.1"];
  return order.find(id => pool.includes(id)) || pool[0] || null;
}
export function platformConnection(env) {
  const base = (env.AI_BASE || "").replace(/\/+$/, "");
  const openai = "https://api.openai.com/v1";
  // Keep local fixtures isolated from the platform's production API key.
  if (/^http:\/\/(127\.0\.0\.1|localhost):\d+(?:\/v1)?$/.test(base) && env.AI_KEY && !env.OPENAI_API_KEY)
    return {base, key: env.AI_KEY};
  return {base:openai, key:env.OPENAI_API_KEY || (base === openai && env.AI_KEY) || ""};
}
