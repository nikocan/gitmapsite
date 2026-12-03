// Gitmapp için LM Studio Cloud model, görsel ve araç çağrısı denemeleri.
import { readFile, stat } from "node:fs/promises";
import { extname } from "node:path";
import { performance } from "node:perf_hooks";

const api = "https://api.lmstudio.ai/v1";
const [scenario, model, imagePath] = process.argv.slice(2);
const cases = {
  sohbet: "Bir klinik randevusu için Türkçe, 30 kelimeyi aşmayan bir hatırlatma yaz. Yarın 14.30 saatini ve iptal için yanıt yazma seçeneğini belirt.",
  kod: "JavaScript ile availableSlots(slots, booked) fonksiyonunu yaz. Saatler HH:MM dizileridir. Dolu saatleri çıkar, tekrarları temizle, artan sırada döndür. Girdi dizileri değişmesin. Çağrı örnekleri olarak üç test ver.",
  arac: "18 Aralık 2026 saat 14.30'da İstanbul saatine göre boş randevu var mı? Bunu kontrol etmek için randevu_durumu aracını çağır.",
  gorsel: "Bu test ekranında kullanıcının gördüğü ana eylemi ve yazılı durum bilgisini Türkçe açıkla. Görselde okunmayan ayrıntıları tahmin etme.",
};

async function request(endpoint, key, payload) {
  const response = await fetch(api + endpoint, {
    method: payload ? "POST" : "GET",
    headers: { Authorization: `Bearer ${key}`, ...(payload && { "Content-Type": "application/json" }) },
    body: payload && JSON.stringify(payload),
    redirect: "error",
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) {
    const hints = { 401: "Bulut anahtarını kontrol et.", 402: "LM Studio kredilerini kontrol et.", 403: "Anahtarın model erişimini kontrol et.", 429: "İstek sınırı doldu." };
    throw new Error(`LM Studio ${endpoint} HTTP ${response.status}. ${hints[response.status] || "Modeli ve istek biçimini kontrol et."}`);
  }
  return response.json();
}

async function run() {
  if (!scenario || scenario === "--help") {
    console.log("node tools/lmstudio-pilot.mjs models\nnode tools/lmstudio-pilot.mjs sohbet|kod|arac '<model-id>'\nnode tools/lmstudio-pilot.mjs gorsel '<model-id>' '<test.png|jpg>'\nAnahtar: LMSTUDIO_API_KEY ortam değişkeni.");
    return;
  }
  const key = (process.env.LMSTUDIO_API_KEY || "").trim();
  if (!/^lms-sk-[\x21-\x7e]+$/.test(key)) throw new Error("LMSTUDIO_API_KEY olarak geçerli biçimde bir bulut anahtarı gir.");
  if (scenario !== "models" && (!Object.hasOwn(cases, scenario) || !model)) throw new Error("Geçerli bir deneme ve model kimliği seç. Seçenekler için --help kullan.");
  const list = await request("/models", key);
  if (!Array.isArray(list.data)) throw new Error("Bulut modeli listesi beklenen biçimde gelmedi.");
  const ids = list.data.map(item => item.id).filter(id => typeof id === "string" && id);
  if (scenario === "models") {
    console.log(ids.length ? ids.join("\n") : "Bu anahtarla kullanılabilir model görünmüyor.");
    return;
  }
  if (!ids.includes(model)) throw new Error("Bu model anahtarının kataloğunda bulunamadı. Önce models komutunu çalıştır.");

  let content = cases[scenario];
  if (scenario === "gorsel") {
    const mime = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" }[extname(imagePath || "").toLowerCase()];
    const file = mime ? await stat(imagePath) : null;
    if (!file?.isFile() || file.size > 512 * 1024) throw new Error("En fazla 512 KB boyutunda bir PNG veya JPEG test görseli seç.");
    const image = (await readFile(imagePath)).toString("base64");
    content = [{ type: "text", text: content }, { type: "image_url", image_url: { url: `data:${mime};base64,${image}` } }];
  }
  const payload = { model, messages: [{ role: "user", content }], max_tokens: 1024 };
  if (scenario === "arac") payload.tools = [{ type: "function", function: {
    name: "randevu_durumu", description: "Bir gün ve saat için randevu uygunluğunu sorgular.",
    parameters: { type: "object", properties: { gun: { type: "string", description: "YYYY-AA-GG" }, saat: { type: "string", description: "SS:DD" } }, required: ["gun", "saat"] },
  } }];
  const started = performance.now();
  const result = await request("/chat/completions", key, payload);
  const choice = result.choices?.[0];
  const calls = choice?.message?.tool_calls || [];
  let toolCheck;
  if (scenario === "arac") toolCheck = calls.some(call => {
    if (call.function?.name !== "randevu_durumu") return false;
    try { const args = JSON.parse(call.function.arguments); return args.gun === "2026-12-18" && args.saat === "14:30"; }
    catch { return false; }
  });
  console.log(JSON.stringify({
    senaryo: scenario, istenenModel: model, bildirilenModel: result.model ?? null, sureMs: Math.round(performance.now() - started),
    bitis: choice?.finish_reason ?? null, kullanim: result.usage ?? null, yanit: choice?.message?.content ?? null,
    ...(scenario === "arac" && { aracCagrilari: calls, beklenenAracCagrisi: toolCheck }),
  }, null, 2));
  if (scenario === "arac" ? !toolCheck : !choice?.message?.content) process.exitCode = 1;
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
