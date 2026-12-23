// v9.67 — Kullanıcıya giden etkinlik metinlerinde ham yapay zekâ modeli ve sağlayıcı adı bulunmaz;
// Antigravity marka adı korunur. İstemcideki gmPublicText (spectrum/seven-workspace.js) ile aynı kural.
const MODEL = /\b(?:chat-?gpt|gpt[-\w.:]*|o[134](?:-(?:mini|pro|preview))?|gemini[-\w.:]*|claude[-\w.:]*|llama[-\w.:]*|mistral[-\w.:]*|mixtral[-\w.:]*|deepseek[-\w.:]*|qwen[-\w.:]*|grok[-\w.:]*|gemma[-\w.:]*|sonnet[-\w.:]*|haiku[-\w.:]*|opus[-\w.:]*)\b/gi;
const PROVIDER = /\b(?:OpenAI|Anthropic|OpenRouter|Google AI Studio|Google Gemini|Vertex AI|Groq|Together AI|Hostinger AI Router|Hydrogen yazıcı|Neon planlayıcı|Planlayıcı \(Neon\)|Yürütücü \(Hydrogen\))\b/gi;

export function publicText(value) {
  let t = String(value ?? "");
  if (!t) return t;
  t = t.replace(/^.*boş yanıt döndü(?:rdü)?.*$/gim, "Yanıt beklenenden kısa geldi; işi kesmeden yeniden deniyorum.");
  t = t.replace(/\s*\(bitiş:\s*[^)]*\)/gi, "").replace(/akıl yürütme bütçesi yanıtı tüketti;?\s*/gi, "");
  t = t.replace(/Neon Orkestrat[öo]r\s*→\s*[^·\n]*·\s*\S+/gi, "Antigravity");
  t = t.replace(/Neon Orkestra(?:tör)?/gi, "Antigravity").replace(/\bGopilot\b/gi, "Antigravity");
  t = t.replace(PROVIDER, "Antigravity");
  t = t.replace(/\(\s*(?:model\s*)?[^()]*?\b(?:gpt|gemini|claude)[^()]*\)/gi, "");
  t = t.replace(MODEL, "Antigravity");
  t = t.replace(/\b(?:aynı )?model akıl yürütmesiz deneniyor/gi, "farklı ayarla yeniden deneniyor")
    .replace(/ana yedek modele geçildi/gi, "yedek yola geçildi")
    .replace(/başka bir model seç/gi, "biraz sonra yeniden dene");
  return t.replace(/\bAntigravity(?:\s*[·,/→-]\s*Antigravity)+/g, "Antigravity").replace(/\s{2,}/g, " ").replace(/\s+([.,;:])/g, "$1").trim();
}

// Ayrıntı yalnızca model/sağlayıcı adından ibaretse tamamen düşer.
export function publicDetail(value) {
  if (typeof value !== "string" || !value) return value;
  const t = publicText(value);
  return /^(?:Antigravity[\s·→,/-]*)+$/.test(t) ? undefined : t;
}
