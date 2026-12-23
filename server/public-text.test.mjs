import test from "node:test";
import assert from "node:assert/strict";
import { publicText, publicDetail } from "./public-text.mjs";

test("model ve sağlayıcı adları kullanıcı metninden çıkar", () => {
  const raw = "gpt-5.4-mini boş yanıt döndü (bitiş: length); akıl yürütme bütçesi yanıtı tüketti; aynı model akıl yürütmesiz deneniyor.";
  const out = publicText(raw);
  assert.equal(out, "Yanıt beklenenden kısa geldi; işi kesmeden yeniden deniyorum.");
  for (const s of ["Üretim gemini-3-flash ile kesintisiz sürdü.", "claude-sonnet-4.6 de yanıt vermedi", "OpenAI bağlantısı", "ChatGPT ile", "Neon Orkestratör → Neon planlayıcı · gpt-5.4"]) {
    const cleaned = publicText(s);
    assert.doesNotMatch(cleaned, /gpt|gemini|claude|openai|chatgpt|neon/i, s);
    assert.match(cleaned, /Antigravity/, s);
  }
  assert.equal(publicText("Antigravity hazır."), "Antigravity hazır.");
});

test("sıradan Türkçe metin bozulmaz", () => {
  for (const s of ["Sayfa bölümlerini kodluyorum.", "Kimi kartlar tek sütuna indi.", "Görsel stilleri düzenliyorum; o kadar."]) {
    assert.equal(publicText(s), s);
  }
});

test("yalnız model adı olan ayrıntı düşer", () => {
  assert.equal(publicDetail("Neon Orkestratör → Hydrogen yazıcı · gemini-3-flash"), undefined);
  assert.equal(publicDetail("gpt-5.4-mini"), undefined);
  assert.equal(publicDetail("Antigravity"), undefined);
  assert.equal(publicDetail("3 dosya değişti"), "3 dosya değişti");
});
