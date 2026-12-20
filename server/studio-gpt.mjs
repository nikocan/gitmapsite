// Only aliases supported by this Chat Completions client. Intersect with the actual account.
export const GPT_MODELS = Object.freeze(["gpt-5.4-mini","gpt-5.4","gpt-5.5","gpt-4.1-mini","gpt-4.1","gpt-5.2","gpt-5-mini"]);
export const OPENAI_BASE = "https://api.openai.com/v1";
export const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/openai";
export const OPENROUTER_BASE = "https://openrouter.ai/api/v1";
const FOREIGN_KEY = /^(?:sk-(?:hstgr|ant|or|lms)-|lms[-_]|AIza|AQ\.|gsk_)/i;
export function openAIKey(value) {
  const key = String(value || "").trim();
  return key && !FOREIGN_KEY.test(key) && !/[\s"'`]/.test(key) ? key : "";
}
export function geminiKey(value) {
  const key = String(value || "").trim();
  if (!key || /[\s"'`]/.test(key) || /^(?:sk-|lms[-_]|gsk_)/i.test(key)) return "";
  return /^(?:AIza[A-Za-z0-9_-]{12,}|AQ\.[A-Za-z0-9._-]{12,})$/.test(key) ? key : "";
}
export function openRouterKey(value) {
  const key = String(value || "").trim();
  if (!key || /[\s"'`]/.test(key)) return "";
  return /^sk-or-[A-Za-z0-9_-]{12,}$/.test(key) ? key : "";
}
const testEnvironment = env => env.NODE_ENV !== "production" && (env.NODE_ENV === "test" || !!env.NODE_TEST_CONTEXT);
function localTestBase(value) {
  const base = String(value || "").replace(/\/+$/, "");
  return /^http:\/\/(?:127\.0\.0\.1|localhost):\d+(?:\/v1)?$/.test(base) ? base : "";
}
export function openAIBase(env = process.env) {
  return testEnvironment(env) && (localTestBase(env.TEST_OPENAI_BASE) || localTestBase(env.TEST_PROVIDER_BASE)) || OPENAI_BASE;
}
export function geminiBase(env = process.env) {
  return testEnvironment(env) && (localTestBase(env.TEST_GEMINI_BASE) || localTestBase(env.TEST_PROVIDER_BASE)) || GEMINI_BASE;
}
export function openRouterBase(env = process.env) {
  return testEnvironment(env) && (localTestBase(env.TEST_OPENROUTER_BASE) || localTestBase(env.TEST_PROVIDER_BASE)) || OPENROUTER_BASE;
}
const UNUSABLE_TEXT_MODEL = /embed|whisper|tts|dall|image|imagen|veo|audio|moderation|transcribe|realtime|rerank|vision-preview|decision|aqa|bison|gecko|robotics|lyria|computer-use|nano-banana|banana|deep-research|learnlm|shieldgemma|medgemma|native-audio|(?:^|[-/])live(?:[-/]|$)/i;
export function isUsableTextModel(id, upstream = "openai") {
  const clean = String(id || "").trim().replace(/^models\//i, "");
  if (!clean || UNUSABLE_TEXT_MODEL.test(clean)) return false;
  if (upstream === "openai" || upstream === "chatgpt") return GPT_MODELS.includes(clean);
  if (upstream === "gemini") return /^gemini-/i.test(clean);
  if (upstream === "openrouter") return !/:batch\b/i.test(clean);
  return false;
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
