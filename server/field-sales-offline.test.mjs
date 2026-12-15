import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { randomUUID } from "node:crypto";

const src = readFileSync(new URL("../spectrum/field-sales.js", import.meta.url), "utf8");
const sourceWithTestHooks = src.replace(/\}\)\(\);\s*$/, "globalThis.queueTest = { offlineQueueKey, storeOfflineAction, readOfflineQueue, dotRequest, replayOfflineActions, customerVoiceHistory };})();");

function fixture(storage = new Map()) {
  const localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  const ctx = { localStorage, crypto: { randomUUID }, window: {} };
  runInNewContext(sourceWithTestHooks, ctx);
  return { ...ctx.queueTest, localStorage };
}

test("saha çevrimdışı kuyruğu 26 notu doğru sırada ve hesap bazında korur", () => {
  const store = new Map();
  const a = fixture(store);
  const key = a.offlineQueueKey("merve");
  for (let i = 1; i <= 26; i++) assert.equal(a.storeOfflineAction(key, { text: String(i) }).length, i);
  const b = fixture(store);
  const items = JSON.parse(JSON.stringify(b.readOfflineQueue(key)));
  assert.deepEqual(items.map(({ text }) => text), Array.from({ length: 26 }, (_, i) => String(i + 1)));
  assert.equal(new Set(items.map(({ id }) => id)).size, 26);
  assert.equal(b.readOfflineQueue(b.offlineQueueKey("başka-hesap")).length, 0);
});

test("kuyruk dolduğunda veya depolama başarısız olduğunda kayıt kabul edilmez", () => {
  const a = fixture();
  const key = a.offlineQueueKey("merve");
  for (let i = 0; i < 250; i++) assert.equal(a.storeOfflineAction(key, { text: String(i) }).length, i + 1);
  assert.match(a.storeOfflineAction(key, { text: "fazla" }), /kuyruk dolu/);
  assert.equal(a.readOfflineQueue(key)[0].text, "0");
  a.localStorage.setItem = () => { throw Error("Storage unavailable"); };
  assert.match(a.storeOfflineAction(a.offlineQueueKey("ikinci"), { text: "kaydedilmedi" }), /kaydedilmedi/);
  assert.equal(a.readOfflineQueue(a.offlineQueueKey("ikinci")).length, 0);
});

test("0 ₺ isteğinin şablonu ve çalışma biçimi yeniden açıldıktan sonra korunur", () => {
  const store = new Map();
  const a = fixture(store);
  const key = a.offlineQueueKey("merve");
  const request = a.dotRequest("Sadeleştir", true, false, "kafe-qr-menu", { fallbackMode: "compact" });
  a.storeOfflineAction(key, { kind: "dot", dealId: "ada-kahve", request });
  const saved = fixture(store).readOfflineQueue(key)[0];
  assert.equal(saved.dealId, "ada-kahve");
  assert.deepEqual(JSON.parse(JSON.stringify(saved.request)), {
    message: "Sadeleştir", generateDemo: true, customerMode: false, templateId: "kafe-qr-menu",
    fallbackMode: "compact", source: "text",
  });
});

test("reddedilen görüşme diğer görüşmeyi durdurmaz; aynı görüşmede sıra korunur", async () => {
  const a = fixture();
  const key = a.offlineQueueKey("merve");
  for (const [dealId, text] of [["A", "A1"], ["A", "A2"], ["B", "B1"]]) {
    a.storeOfflineAction(key, { kind: "note", dealId, text });
  }
  const attempted = [];
  let allowed = false;
  const update = (fn) => a.localStorage.setItem(key, JSON.stringify(fn(a.readOfflineQueue(key))));
  const handlers = {
    submit: async (item) => {
      attempted.push(item.text);
      if (!allowed && item.dealId === "A") throw Object.assign(new Error("Görüşme bulunamadı"), { status: 404 });
    },
    accept: (item) => update((entries) => entries.filter((saved) => saved.id !== item.id)),
    markForReview: (item) => update((entries) => entries.map((saved) => saved.id === item.id ? { ...saved, needsReview: true } : saved)),
    cancelled: () => false,
  };
  await a.replayOfflineActions(a.readOfflineQueue(key), handlers);
  assert.deepEqual(attempted, ["A1", "B1"]);
  assert.equal(a.readOfflineQueue(key)[0].needsReview, true);
  assert.equal(a.readOfflineQueue(key)[1].text, "A2");
  await a.replayOfflineActions(a.readOfflineQueue(key), handlers);
  assert.deepEqual(attempted, ["A1", "B1"]);
  allowed = true;
  await a.replayOfflineActions(a.readOfflineQueue(key), { ...handlers, recheck: true });
  assert.deepEqual(attempted, ["A1", "B1", "A1", "A2"]);
  assert.equal(a.readOfflineQueue(key).length, 0);
});

test("geçici bağlantı veya oturum hatası kayıtları inceleme olarak işaretlemez", async () => {
  const a = fixture();
  for (const status of [undefined, 401, 429, 503]) {
    const error = Object.assign(new Error("geçici hata"), { status });
    let attempts = 0;
    await assert.rejects(a.replayOfflineActions([{ dealId: "A" }, { dealId: "B" }], {
      submit: async () => { attempts++; throw error; },
      accept: () => assert.fail("kabul edilmemeli"),
      markForReview: () => assert.fail("geçici hata kalıcı kayda dönüşmemeli"),
      cancelled: () => false,
    }), (received) => received === error);
    assert.equal(attempts, 1);
  }
});

test("Müşteri yanında canlı ses yalnız ortak görüşme mesajlarını alır; iç not ve maliyetler dışarıda kalır", () => {
  const f = fixture();
  const history = f.customerVoiceHistory([
    { visibility: "shared", senderRole: "customer", text: "Randevu sayfası istiyorum" },
    { visibility: "internal", senderRole: "manager", text: "Özel şirket marjı ve temsilci notu" },
    { visibility: "shared", senderRole: "dot", text: "Randevu taslağı hazır" },
    { senderRole: "manager", text: "Görünürlük belirtilmemiş özel not" },
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(history)), [
    { role: "user", text: "Randevu sayfası istiyorum" },
    { role: "assistant", text: "Randevu taslağı hazır" },
  ]);
  assert.equal(f.customerVoiceHistory(null).length, 0);
});
