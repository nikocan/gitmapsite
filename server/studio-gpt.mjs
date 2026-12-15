// Only aliases supported by this Chat Completions client. Intersect with the actual account.
export const GPT_MODELS = Object.freeze(["gpt-5.4-mini","gpt-5.4","gpt-5.5","gpt-4.1-mini","gpt-4.1","gpt-6-luna","gpt-5.2","gpt-5-mini","gpt-4o-mini","gpt-6.3-astra"]);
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
  const order = short ? ["gpt-5.4-mini","gpt-4.1-mini","gpt-6-luna","gpt-5-mini","gpt-4o-mini"] :
    kind === "game" ? ["gpt-5.5","gpt-5.4","gpt-4.1","gpt-5.2"] : ["gpt-5.4","gpt-5.5","gpt-4.1","gpt-5.2"];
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

// Keep upstream bodies and key fragments out of API responses.
export function catalogIssue(status, code) {
  if (status === 401) return "OpenAI anahtarı doğrulanamadı. Anahtarı ve bağlı projeyi kontrol et.";
  if (status === 403) return "OpenAI erişimi reddetti. Proje ve model listesi okuma izinlerini kontrol et.";
  if (status === 402 || (status === 429 && /^(?:insufficient_quota|credit_balance_exhausted|(?:project|organization|api_key)_(?:spend|usage)_limit_exceeded)$/.test(code)))
    return "OpenAI kullanım limiti veya bakiyesi yetersiz. Gitmapp kredisi yüklemek bu sorunu çözmez.";
  if (status === 429) return "OpenAI istek sınırına ulaşıldı. Biraz sonra tekrar dene.";
  if (status === 200) return "OpenAI yanıtında bu hesap için desteklenen GPT modeli bulunamadı.";
  if (status === 0) return "OpenAI sunucusuna ulaşılamadı. Bağlantıyı kontrol edip tekrar dene.";
  return "OpenAI model listesi alınamadı. Biraz sonra tekrar dene.";
}
