// Only aliases supported by this Chat Completions client. Intersect with the actual account.
export const GPT_MODELS = Object.freeze(["gpt-5.4-mini","gpt-5.4","gpt-5.5","gpt-4.1-mini","gpt-4.1","gpt-6-luna","gpt-5.2","gpt-5-mini","gpt-4o-mini"]);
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
  const openai = "https://api.openai.com/v1";
  // Keep local fixtures isolated from the platform's production API key.
  if (/^http:\/\/(127\.0\.0\.1|localhost):\d+(?:\/v1)?$/.test(base) && env.AI_KEY && !env.OPENAI_API_KEY)
    return {base, key: env.AI_KEY};
  return {base:openai, key:env.OPENAI_API_KEY?.trim() || (base === openai && env.AI_KEY?.trim()) || ""};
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
