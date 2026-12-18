// Antigravity / Google Gemini ve OpenRouter sağlayıcı kuralları ve model süzgeci.
// ChatGPT / OpenAI ürünleri ve modelleri hiçbir koşulda kabul edilmez.
export const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/openai";
export const GEMINI_ORIGIN = "https://generativelanguage.googleapis.com";
export const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

const FOREIGN_GEMINI_KEY = /^(?:sk-|lms[-_]|gsk_)/i;
const BLOCKED_OPENAI_MODEL = /(?:^|\/)(?:openai\/|openai$|chatgpt|gpt[-_ .0-9]|gpt$|o[134](?:[-.]|$)|dall-?e|whisper|sora|codex)/i;
const UNUSABLE_TEXT_MODEL = /embed|whisper|tts|dall|image|imagen|veo|audio|moderation|transcribe|realtime|rerank|vision-preview|decision|aqa|bison|gecko|robotics|lyria|computer-use|nano-banana|banana|deep-research|learnlm|shieldgemma|medgemma|native-audio|(?:^|[-/])live(?:[-/]|$)/i;

export function geminiKey(value) {
  const key = String(value || "").trim();
  if (!key || /[\s"'`]/.test(key) || FOREIGN_GEMINI_KEY.test(key)) return "";
  return /^AIza[A-Za-z0-9_-]{12,}$/.test(key) ? key : "";
}

export function openRouterKey(value) {
  const key = String(value || "").trim();
  if (!key || /[\s"'`]/.test(key)) return "";
  return /^sk-or-[A-Za-z0-9_-]{12,}$/.test(key) ? key : "";
}

const testEnvironment = env => env.NODE_ENV !== "production" && (env.NODE_ENV === "test" || !!env.NODE_TEST_CONTEXT);

function localTestBase(value, allowV1Path = true) {
  const base = String(value || "").replace(/\/+$/, "");
  const pattern = allowV1Path
    ? /^http:\/\/(?:127\.0\.0\.1|localhost):\d+(?:\/v1(?:beta)?)?$/
    : /^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/;
  return pattern.test(base) ? base : "";
}

export function geminiBase(env = process.env) {
  return (testEnvironment(env) && (localTestBase(env.TEST_GEMINI_BASE) || localTestBase(env.TEST_PROVIDER_BASE))) || GEMINI_BASE;
}

export function geminiOrigin(env = process.env) {
  if (testEnvironment(env)) {
    const explicit = localTestBase(env.TEST_GEMINI_ORIGIN, false);
    if (explicit) return explicit;
    const base = localTestBase(env.TEST_GEMINI_BASE) || localTestBase(env.TEST_PROVIDER_BASE);
    if (base) return base.replace(/\/v1(?:beta)?$/i, "");
  }
  return GEMINI_ORIGIN;
}

export function openRouterBase(env = process.env) {
  return (testEnvironment(env) && (localTestBase(env.TEST_OPENROUTER_BASE) || localTestBase(env.TEST_PROVIDER_BASE))) || OPENROUTER_BASE;
}

export function isBlockedOpenAIModel(id) {
  const clean = String(id || "").trim().replace(/^models\//i, "");
  if (!clean) return false;
  return BLOCKED_OPENAI_MODEL.test(clean) || /\b(?:chatgpt|openai)\b/i.test(clean);
}

export function isUsableTextModel(id, upstream = "gemini") {
  const clean = String(id || "").trim().replace(/^models\//i, "");
  if (!clean || UNUSABLE_TEXT_MODEL.test(clean) || isBlockedOpenAIModel(clean)) return false;
  if (upstream === "gemini") return /^gemini-/i.test(clean);
  if (upstream === "openrouter") return !/:batch\b/i.test(clean);
  return false;
}
