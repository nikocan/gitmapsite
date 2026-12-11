import assert from "node:assert/strict";
import test from "node:test";
import "../../spectrum/dot-guardian.js";

const G = globalThis.GitmappDotGuardian;
const auto = { auto: true, provider: "gitmapp", autoModel: false };
const empty = { status: "error", task: "Kocari sitesi", error: "Model (claude-haiku-5-5) boş yanıt döndü (bitiş: length).", code: 502 };

test("model hatası: önce aynı işi yeniden dener, ikincide Neon Orkestratör'e geçer, sonra yorulunca sorar", () => {
  let d = G.decide(empty, {}, auto);
  assert.equal(d.type, "retry");
  d = G.decide(empty, d.state, auto);
  assert.equal(d.type, "switch_retry");
  d = G.decide(empty, d.state, { ...auto, autoModel: true });
  assert.equal(d.type, "retry");
  d = G.decide(empty, d.state, { ...auto, autoModel: true });
  assert.equal(d.type, "exhausted");
});

test("başarı sonrası kurtarma bildirilir ve sayaç sıfırlanır", () => {
  const d1 = G.decide(empty, {}, auto);
  const ok = G.decide({ status: "ok", task: "Kocari sitesi" }, d1.state, auto);
  assert.equal(ok.type, "recovered");
  assert.equal(ok.state.attempts, 0);
  assert.equal(G.decide({ status: "ok" }, {}, auto).type, "none");
});

test("kredi, anahtar ve yetki hatasında kendi başına denemez, onay ister", () => {
  assert.equal(G.decide({ status: "error", code: 402, error: "Kredin yetersiz" }, {}, auto).type, "ask");
  assert.equal(G.decide({ status: "error", code: 500, error: "API anahtarı geçersiz" }, {}, auto).type, "ask");
});

test("Onaylı kipte ve kullanıcı durdurduğunda otomatik iş yok", () => {
  assert.equal(G.decide(empty, {}, { ...auto, auto: false }).type, "ask");
  assert.equal(G.decide({ status: "stopped" }, {}, auto).type, "none");
});

test("kendi anahtarında model değiştirilmez; yeni görevde sayaç sıfırlanır", () => {
  let d = G.decide(empty, {}, { ...auto, provider: "gemini" });
  d = G.decide(empty, d.state, { ...auto, provider: "gemini" });
  assert.equal(d.type, "retry");
  d = G.decide({ ...empty, task: "Başka iş" }, d.state, auto);
  assert.equal(d.type, "retry");
  assert.equal(d.state.attempts, 1);
});

test("açma/kapama cihazda saklanır, varsayılan açık", () => {
  const mem = new Map(); const storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.equal(G.enabled(storage), true);
  G.setEnabled(false, storage);
  assert.equal(G.enabled(storage), false);
});
