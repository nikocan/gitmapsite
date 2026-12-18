import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  resolveGeminiVoice,
  pcm16ToWav,
  toGeminiFunctionDeclarations,
  mintGeminiLiveToken,
  synthesizeGeminiSpeech,
  speechReady
} from "./gemini-live.mjs";

test("gemini-live helpers: voice mapping, PCM16->WAV & tool declarations", () => {
  assert.equal(resolveGeminiVoice("nova"), "Aoede");
  assert.equal(resolveGeminiVoice("marin"), "Aoede");
  assert.equal(resolveGeminiVoice("sage"), "Kore");
  assert.equal(resolveGeminiVoice("Zephyr"), "Zephyr");
  assert.equal(resolveGeminiVoice("bilinmeyen"), "Aoede");

  const pcm = Buffer.from([0x10, 0x00, 0x20, 0xff, 0x30, 0x00, 0x40, 0xff]);
  const wav = pcm16ToWav(pcm, 24000, 1);
  assert.equal(wav.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(wav.subarray(8, 12).toString("ascii"), "WAVE");
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.readUInt32LE(40), pcm.length);
  assert.deepEqual(wav.subarray(44), pcm);

  const decls = toGeminiFunctionDeclarations([
    {
      name: "ekran_ac",
      description: "Ekranı açar",
      parameters: {
        type: "object",
        properties: {
          view: { type: "string", enum: ["ana", "beceriler"] },
          focus: { type: "boolean" }
        },
        required: ["view", "missing_field"]
      }
    }
  ]);
  assert.equal(decls.length, 1);
  const fn = decls[0].functionDeclarations[0];
  assert.equal(fn.name, "ekran_ac");
  assert.equal(fn.parameters.type, "OBJECT");
  assert.equal(fn.parameters.properties.view.type, "STRING");
  assert.deepEqual(fn.parameters.required, ["view"]);
});

test("mintGeminiLiveToken sends constrained setup to /v1beta/auth_tokens without leaking key", async () => {
  let captured = null;
  const secretKey = "AIzaTestSuperSecretKey999";
  const result = await mintGeminiLiveToken({
    apiKeys: [secretKey],
    baseUrl: "https://mock-gemini.example",
    systemInstruction: "Oti olarak yardımcı ol.",
    voiceName: "sage",
    resumptionHandle: "res-7",
    tools: [{ name: "ekran_ac", description: "Aç", parameters: { type: "object", properties: { view: { type: "string" } } } }],
    fetchImpl: async (url, init) => {
      captured = { url, headers: init.headers, body: JSON.parse(init.body) };
      return new Response(JSON.stringify({ name: "auth_tokens/ephem-tok-42", expireTime: "2026-12-18T20:00:00Z" }), { status: 200 });
    },
    now: () => 1797100000000
  });

  assert.equal(captured.url, "https://mock-gemini.example/v1beta/auth_tokens");
  assert.equal(captured.headers["x-goog-api-key"], secretKey);
  assert.equal(captured.body.uses, 1);
  assert.ok(captured.body.bidiGenerateContentSetup.model.includes("gemini-4-live"));
  assert.equal(result.provider, "gemini-live");
  assert.equal(result.token, "auth_tokens/ephem-tok-42");
  assert.equal(result.voice, "Kore");
  assert.ok(!JSON.stringify(result).includes(secretKey));
});

test("synthesizeGeminiSpeech supports both WAV and FFmpeg MP3 output", async () => {
  const samplePcm = Buffer.alloc(4800, 1);
  const mockFetch = async () => new Response(JSON.stringify({
    candidates: [{
      content: { parts: [{ inlineData: { mimeType: "audio/L16;codec=pcm;rate=24000", data: samplePcm.toString("base64") } }] }
    }]
  }), { status: 200 });

  const wavRes = await synthesizeGeminiSpeech({
    apiKeys: ["AIzaTestSpeechKey123456"],
    baseUrl: "https://mock-gemini.example",
    text: "Merhaba, hoş geldin.",
    voice: "sage",
    format: "wav",
    fetchImpl: mockFetch
  });
  assert.equal(wavRes.contentType, "audio/wav");
  assert.equal(wavRes.buffer.subarray(0, 4).toString("ascii"), "RIFF");
  assert.equal(wavRes.buffer.length, 44 + samplePcm.length);

  if (speechReady()) {
    const mp3Res = await synthesizeGeminiSpeech({
      apiKeys: ["AIzaTestSpeechKey123456"],
      baseUrl: "https://mock-gemini.example",
      text: "Merhaba, hoş geldin.",
      voice: "sage",
      format: "mp3",
      fetchImpl: mockFetch
    });
    assert.equal(mp3Res.contentType, "audio/mpeg");
    const decoded = execFileSync("ffmpeg", ["-v", "error", "-f", "mp3", "-i", "pipe:0", "-f", "s16le", "pipe:1"], { input: mp3Res.buffer });
    assert.ok(decoded.length >= 2400);
  }
});
