// Offline compatibility for historical request/usage records. The application no
// longer imports this module; no network adapter can activate a retired provider.

function part(p) {
  if (typeof p === "string") return { type: "text", text: p };
  if (p?.type === "text") return { type: "text", text: String(p.text ?? ""), ...(p.cache_control ? { cache_control: p.cache_control } : {}) };
  if (p?.type === "image_url") {
    const url = String(p.image_url?.url || p.image_url || "");
    const m = url.match(/^data:(image\/[\w.+-]+);base64,(.+)$/s);
    return m ? { type: "image", source: { type: "base64", media_type: m[1], data: m[2] } } : { type: "image", source: { type: "url", url } };
  }
  return { type: "text", text: String(p?.text ?? "") };
}
const blocks = (c) => (Array.isArray(c) ? c : [c]).map(part).filter((b) => b.type !== "text" || b.text.trim());

// Uyumlu sohbet istek gövdesi → Anthropic Messages gövdesi
export function toAnthropic(body) {
  const system = [], messages = [];
  for (const m of body.messages || []) {
    if (m.role === "system" || m.role === "developer") { system.push(...blocks(m.content)); continue; }
    const role = m.role === "assistant" ? "assistant" : "user"; const b = blocks(m.content); if (!b.length) continue;
    const last = messages[messages.length - 1];
    if (last && last.role === role) last.content.push(...b); else messages.push({ role, content: b }); // ardışık aynı rol birleştirilir
  }
  if (!messages.length || messages[0].role !== "user") messages.unshift({ role: "user", content: [{ type: "text", text: "Devam et." }] });
  const last = messages[messages.length - 1];
  if (last.role === "assistant") { const t = last.content[last.content.length - 1]; if (t?.type === "text") t.text = t.text.replace(/\s+$/, ""); } // ön doldurma sonda boşluk kabul etmez
  const out = { model: body.model, max_tokens: Math.max(1, Math.min(+body.max_tokens || 4096, 128000)), messages };
  if (system.length) out.system = system;
  if (body.response_format?.type === "json_schema") {
    out.output_config = {format:{type:"json_schema",schema:body.response_format.json_schema.schema}};
  }
  if (body.temperature != null) out.temperature = Math.max(0, Math.min(1, +body.temperature));
  if (body.stream) out.stream = true;
  return out;
}
const finishOf = (r) => r === "max_tokens" ? "length" : r === "tool_use" ? "tool_calls" : "stop";
// Anthropic kullanım bilgisi → Standart kullanım biçimi (+ önbellek ayrıntısı). prompt_tokens önbellekten okunan ve yazılanı da içerir.
export function usageOf(u = {}) {
  const input = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), output = u.output_tokens || 0;
  return { prompt_tokens: input, completion_tokens: output, total_tokens: input + output, prompt_tokens_details: { cached_tokens: u.cache_read_input_tokens || 0, cache_write_tokens: u.cache_creation_input_tokens || 0 } };
}
export function fromAnthropic(j) {
  const text = (j.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
  return { id: j.id, object: "chat.completion", model: j.model, choices: [{ index: 0, message: { role: "assistant", content: text }, finish_reason: finishOf(j.stop_reason) }], usage: usageOf(j.usage) };
}
// Fail closed for stale integrations without reading or forwarding their keys.
export async function anthropicFetch() {
  return new Response(JSON.stringify({error:{message:"Bu sağlayıcı kaldırıldı. Antigravity · Neon Orkestra kullanılır."}}), {
    status:410,headers:{"Content-Type":"application/json"},
  });
}
// En yeni sürümü seç: claude-sonnet-5-5 > claude-sonnet-4-5-20250929
export function latest(ids, re) {
  const ver = (id) => (String(id).replace(/\d{8}$/, "").match(/\d+/g) || []).map(Number);
  return ids.filter((i) => re.test(i)).sort((a, b) => { const x = ver(a), y = ver(b); for (let k = 0; k < Math.max(x.length, y.length); k++) { const d = (y[k] || 0) - (x[k] || 0); if (d) return d; } return a.length - b.length; })[0] || null;
}
