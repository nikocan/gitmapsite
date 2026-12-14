// Sesli asistan ayarları (Yönetim › Yapay zekâ › Sesli asistan).
// Hangi bulut ses sağlayıcısının (Gemini Live / ChatGPT Realtime) kullanılacağını,
// otomatik geçişi, kadın/erkek sesi ve üyelerin günlük ses hakkını yönetir.
// Anahtar saklamaz; anahtarlar mevcut Yapay zekâ sağlayıcıları ekranından gelir.
import { mintGeminiLiveToken } from "./gemini-live.mjs";

export const VOICE_PROVIDERS = ["gemini", "openai"];
export const VOICE_GENDERS = ["female", "male"];
// Sağlayıcıların kendi hazır sesleri; kadın/erkek seçimi bunlara çevrilir.
export const GEMINI_VOICES = { female: "Aoede", male: "Charon" };
export const OPENAI_VOICES = { female: "marin", male: "cedar" };
// Metin okuma (TTS) ucu OpenAI adlarıyla çalışır; Gemini tarafında Aoede/Fenrir'e çevrilir.
export const TTS_VOICES = { female: "nova", male: "onyx" };
export const DEFAULT_OPENAI_REALTIME_MODEL = "gpt-realtime-2";
export const OPENAI_REALTIME_MODELS = ["gpt-realtime-2", "gpt-realtime", "gpt-realtime-mini"];

export const VOICE_DEFAULTS = Object.freeze({
  primary: "gemini",
  autoFallback: true,
  gender: "female",
  geminiModel: "",
  openaiModel: "",
  userDailyLimit: 40
});

const MODEL = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,79}$/;

export function normalizeVoiceSettings(raw = {}) {
  const v = raw && typeof raw === "object" ? raw : {};
  const model = value => {
    const clean = String(value ?? "").trim().replace(/^models\//, "");
    return clean && MODEL.test(clean) ? clean : "";
  };
  const limit = Number(v.userDailyLimit);
  return {
    primary: VOICE_PROVIDERS.includes(v.primary) ? v.primary : VOICE_DEFAULTS.primary,
    autoFallback: typeof v.autoFallback === "boolean" ? v.autoFallback : VOICE_DEFAULTS.autoFallback,
    gender: VOICE_GENDERS.includes(v.gender) ? v.gender : VOICE_DEFAULTS.gender,
    geminiModel: model(v.geminiModel),
    openaiModel: model(v.openaiModel),
    userDailyLimit: Number.isInteger(limit) && limit >= 0 && limit <= 1000 ? limit : VOICE_DEFAULTS.userDailyLimit
  };
}

// Panelin gördüğü kısım: sağlayıcı sırası ve ses; model adı ve limit yönetimde kalır.
export function publicVoiceSettings(settings) {
  const s = normalizeVoiceSettings(settings);
  return { primary: s.primary, autoFallback: s.autoFallback, gender: s.gender };
}

export function createVoiceSettingsStore({ db, onChange = null }) {
  db.exec("CREATE TABLE IF NOT EXISTS server_settings(k TEXT PRIMARY KEY, v TEXT NOT NULL)");
  const read = () => {
    const row = db.prepare("SELECT v FROM server_settings WHERE k='voice_settings'").get();
    if (!row) return normalizeVoiceSettings();
    try { return normalizeVoiceSettings(JSON.parse(row.v)); } catch { return normalizeVoiceSettings(); }
  };
  const write = patch => {
    const next = normalizeVoiceSettings({ ...read(), ...(patch && typeof patch === "object" ? patch : {}) });
    db.prepare("INSERT INTO server_settings(k,v) VALUES('voice_settings',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v")
      .run(JSON.stringify(next));
    try { onChange?.(next); } catch { }
    return next;
  };
  return { get: read, set: write };
}

export function registerVoiceSettings({
  db, route, need,
  geminiKeys = () => [], openaiKeys = () => [],
  geminiBaseUrl = () => undefined, envGeminiModel = () => "", envOpenaiModel = () => "",
  fetchImpl = fetch, log = null
}) {
  const store = createVoiceSettingsStore({ db });
  const view = user => {
    const s = store.get();
    return {
      ...s,
      defaults: { geminiModel: envGeminiModel() || "gemini-4-live", openaiModel: envOpenaiModel() || DEFAULT_OPENAI_REALTIME_MODEL },
      providers: { gemini: geminiKeys(user).length > 0, openai: openaiKeys(user).length > 0 },
      voices: { gemini: GEMINI_VOICES, openai: OPENAI_VOICES }
    };
  };

  route("GET", "/api/admin/voice-settings", ({ user }) => view(user));

  route("PUT", "/api/admin/voice-settings", ({ user, body }) => {
    const patch = {};
    const input = body && typeof body === "object" ? body : {};
    if ("primary" in input) { need(VOICE_PROVIDERS.includes(input.primary), 400, "Ses sağlayıcısı Gemini veya ChatGPT olmalı"); patch.primary = input.primary; }
    if ("autoFallback" in input) { need(typeof input.autoFallback === "boolean", 400, "Otomatik geçiş açık ya da kapalı olmalı"); patch.autoFallback = input.autoFallback; }
    if ("gender" in input) { need(VOICE_GENDERS.includes(input.gender), 400, "Ses kadın veya erkek olmalı"); patch.gender = input.gender; }
    for (const key of ["geminiModel", "openaiModel"]) if (key in input) {
      const clean = String(input[key] ?? "").trim().replace(/^models\//, "");
      need(!clean || MODEL.test(clean), 400, "Model adı geçersiz");
      patch[key] = clean;
    }
    if ("userDailyLimit" in input) {
      const n = Number(input.userDailyLimit);
      need(Number.isInteger(n) && n >= 0 && n <= 1000, 400, "Günlük ses hakkı 0–1000 arasında olmalı");
      patch.userDailyLimit = n;
    }
    need(Object.keys(patch).length > 0, 400, "Değiştirilecek bir ayar gönder");
    store.set(patch);
    try { log?.("voice_settings", { user: user?.id, keys: Object.keys(patch) }); } catch { }
    return view(user);
  });

  // Yalnız anahtar + model erişimini doğrular; ses oturumu açmaz, kota harcamaz.
  route("POST", "/api/admin/voice-settings/test", async ({ user, body }) => {
    const provider = body?.provider;
    need(VOICE_PROVIDERS.includes(provider), 400, "Test edilecek sağlayıcı Gemini veya ChatGPT olmalı");
    const s = store.get();
    const started = Date.now();
    if (provider === "gemini") {
      const keys = geminiKeys(user);
      if (!keys.length) return { ok: false, provider, message: "Gemini API anahtarı yok. Yapay zekâ sağlayıcıları › Gemini bölümüne anahtar ekle." };
      try {
        const out = await mintGeminiLiveToken({
          apiKeys: keys, baseUrl: geminiBaseUrl(), model: s.geminiModel || envGeminiModel(),
          voiceName: GEMINI_VOICES[s.gender], systemInstruction: "Bağlantı testi.", fetchImpl
        });
        return { ok: true, provider, model: out.model, voice: out.voice, ms: Date.now() - started };
      } catch (error) {
        return { ok: false, provider, message: String(error?.message || "Gemini Live test edilemedi.") };
      }
    }
    const keys = openaiKeys(user);
    if (!keys.length) return { ok: false, provider, message: "OpenAI API anahtarı yok. Yapay zekâ sağlayıcıları › OpenAI bölümüne anahtar ekle." };
    const models = [...new Set([s.openaiModel, envOpenaiModel(), ...OPENAI_REALTIME_MODELS].filter(Boolean))];
    let lastMessage = "ChatGPT Realtime test edilemedi.";
    for (const key of keys) {
      for (const model of models) {
        let response;
        try {
          response = await fetchImpl("https://api.openai.com/v1/models/" + encodeURIComponent(model), {
            headers: { Authorization: "Bearer " + key }, signal: AbortSignal.timeout(10000)
          });
        } catch {
          return { ok: false, provider, message: "OpenAI hizmetine ulaşılamadı. Biraz sonra tekrar dene." };
        }
        if (response.ok) return { ok: true, provider, model, voice: OPENAI_VOICES[s.gender], ms: Date.now() - started };
        if (response.status === 401) { lastMessage = "OpenAI anahtarı reddedildi. Anahtarı kontrol et."; break; }
        if (response.status === 404 || response.status === 403) { lastMessage = model + " modeline bu anahtarla erişilemiyor."; continue; }
        lastMessage = "OpenAI " + response.status + " döndürdü.";
      }
    }
    return { ok: false, provider, message: lastMessage };
  });

  return store;
}
