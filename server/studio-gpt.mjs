// Only aliases supported by this Chat Completions client. Intersect with the actual account.
export const GPT_MODELS = Object.freeze(["gpt-5.4-mini","gpt-5.4","gpt-5.5","gpt-4.1-mini","gpt-4.1","gpt-5.2","gpt-5-mini","gpt-6-luna","gpt-6.2-sol","gpt-6.3-astra"]);
export const OPENAI_BASE = "https://api.openai.com/v1";
const FOREIGN_KEY = /^(?:sk-(?:hstgr|ant|or|lms)-|lms[-_]|AIza|gsk_)/i;
export function openAIKey(value) {
  const key = String(value || "").trim();
  return key && !FOREIGN_KEY.test(key) && !/[\s"'`]/.test(key) ? key : "";
}
const testEnvironment = env => env.NODE_ENV !== "production" && (env.NODE_ENV === "test" || !!env.NODE_TEST_CONTEXT);
function localTestBase(value) {
  const base = String(value || "").replace(/\/+$/, "");
  return /^http:\/\/(?:127\.0\.0\.1|localhost):\d+(?:\/v1)?$/.test(base) ? base : "";
}
export function openAIBase(env = process.env) {
  return testEnvironment(env) && (localTestBase(env.TEST_OPENAI_BASE) || localTestBase(env.TEST_PROVIDER_BASE)) || OPENAI_BASE;
}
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
// Select only from the authenticated account catalog. No paid probes or fallback calls.
export function gopilotChoice(ids, operation, body, vision=false) {
  const pool=gptCatalog(ids);
  const input=String(body.messages?.at(-1)?.content || body.prompt || body.task || "");
  const complex=operation==="build" && body.kind!=="site" || input.length>1800 ||
    /mimari|hata ayıkla|refaktör|refactor|kapsamlı|uçtan uca|derinlemesine|debug|analiz et/i.test(input);
  const fast=!complex && !vision && input.length<360 && ["copilot","plan","design"].includes(operation);
  const order=complex ? ["gpt-6.3-astra","gpt-6.2-sol","gpt-5.5","gpt-5.4","gpt-6-luna"]
    : fast ? ["gpt-6-luna","gpt-5.4-mini","gpt-5-mini","gpt-4.1-mini","gpt-6.2-sol"]
    : ["gpt-6.2-sol","gpt-5.4","gpt-5.5","gpt-6-luna","gpt-6.3-astra"];
  const model=order.find(id=>pool.includes(id)) || chooseGpt(pool,operation,body.kind);
  return {model,effort:fast ? "low" : "medium"};
}
export function platformConnection(env) {
  const base = (env.AI_BASE || "").replace(/\/+$/, "");
  const explicit = String(env.OPENAI_API_KEY || "").trim();
  const testBase = testEnvironment(env) && localTestBase(env.TEST_OPENAI_BASE);
  // Existing isolated fixtures may use AI_BASE + AI_KEY; production ignores that address.
  if (testEnvironment(env) && localTestBase(base) && env.AI_KEY && !explicit)
    return {base: testBase || base, key: openAIKey(env.AI_KEY)};
  // A rejected explicit key never falls through to another credential or billing account.
  return {base: testBase || OPENAI_BASE, key: openAIKey(explicit || (base === OPENAI_BASE && env.AI_KEY) || "")};
}
