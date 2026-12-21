import test from "node:test";
import assert from "node:assert/strict";
import { GEMINI_TTS_MODEL, geminiTtsModel, geminiTtsVoice, readGeminiSpeech } from "./gemini-speech.mjs";

const KEY = "AIza" + "S".repeat(35);
const pcm = Buffer.alloc(4800, 7);
const ok = (parts = [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: pcm.toString("base64") } }]) =>
  async () => new Response(JSON.stringify({ candidates: [{ content: { parts } }] }), { status: 200 });

test("eski ses adları kadın/erkek ayrımı korunarak Gemini seslerine eşlenir", () => {
  assert.equal(geminiTtsVoice("marin"), "Kore");
  assert.equal(geminiTtsVoice("sage"), "Zephyr");
  assert.equal(geminiTtsVoice("cedar"), "Charon");
  assert.equal(geminiTtsVoice("onyx"), "Charon");
  assert.equal(geminiTtsVoice("Puck"), "Puck");
  assert.equal(geminiTtsVoice("kotu-ses"), "Kore");
  assert.equal(geminiTtsVoice("", "nova"), "Kore");
  assert.equal(geminiTtsVoice(""), "Kore");
});

test("model yalnız bir Gemini TTS modeli olabilir", () => {
  assert.equal(geminiTtsModel(""), GEMINI_TTS_MODEL);
  assert.equal(geminiTtsModel("tts-1"), GEMINI_TTS_MODEL);
  assert.equal(geminiTtsModel("gpt-realtime-2.1-mini"), GEMINI_TTS_MODEL);
  assert.equal(geminiTtsModel("models/gemini-3.1-pro-tts-preview"), "gemini-3.1-pro-tts-preview");
});

test("tek istek: Türkçe okuma talimatı, ses ayarı ve anahtar başlıkta; PCM birleştirilir", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push({ url, init }); return ok([
    { inlineData: { data: pcm.subarray(0, 2400).toString("base64") } },
    { inlineData: { data: pcm.subarray(2400).toString("base64") } },
  ])(); };
  const out = await readGeminiSpeech({ key: KEY, text: "  Merhaba\n dünya ", voice: "cedar", fetchImpl });
  assert.deepEqual(out, pcm);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_TTS_MODEL + ":generateContent");
  assert.equal(calls[0].init.headers["x-goog-api-key"], KEY);
  assert.equal(calls[0].init.redirect, "error");
  const body = JSON.parse(calls[0].init.body);
  assert.deepEqual(body.generationConfig.responseModalities, ["AUDIO"]);
  assert.equal(body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, "Charon");
  assert.equal(body.generationConfig.speechConfig.languageCode, "tr-TR");
  assert.match(body.contents[0].parts[0].text, /Türkçe/);
  assert.match(body.contents[0].parts[0].text, /Merhaba dünya$/);
  assert.ok(!JSON.stringify(body).includes(KEY), "anahtar gövdeye yazılmaz");
});

test("anahtarsız, boş metin ve sağlayıcı hataları ağ ayrıntısı sızdırmadan durur", async () => {
  let called = 0;
  const never = async () => { called++; return new Response("{}"); };
  await assert.rejects(readGeminiSpeech({ key: "sk-openai-key", text: "x", fetchImpl: never }), e => e.status === 503);
  await assert.rejects(readGeminiSpeech({ key: KEY, text: "   ", fetchImpl: never }), e => e.status === 400);
  assert.equal(called, 0);
  const fail = status => async () => new Response(JSON.stringify({ error: { message: "private-provider-text" } }), { status });
  await assert.rejects(readGeminiSpeech({ key: KEY, text: "x", fetchImpl: fail(429) }), e => e.status === 429 && !e.message.includes("private"));
  await assert.rejects(readGeminiSpeech({ key: KEY, text: "x", fetchImpl: fail(403) }), e => e.status === 503 && !e.message.includes("private"));
  await assert.rejects(readGeminiSpeech({ key: KEY, text: "x", fetchImpl: fail(500) }), e => e.status === 502);
  await assert.rejects(readGeminiSpeech({ key: KEY, text: "x", fetchImpl: ok([{ text: "ses yok" }]) }), e => e.status === 502);
  await assert.rejects(readGeminiSpeech({ key: KEY, text: "x", fetchImpl: async () => { throw new Error("ağ"); } }), e => e.status === 502);
});
