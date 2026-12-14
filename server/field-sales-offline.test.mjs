import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { randomUUID } from "node:crypto";

const src = readFileSync(new URL("../spectrum/field-sales.js", import.meta.url), "utf8");
const sourceWithTestHooks = src.replace(/\}\)\(\);\s*$/, "globalThis.queueTest = { offlineQueueKey, storeOfflineAction, readOfflineQueue, dotRequest };})();");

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
