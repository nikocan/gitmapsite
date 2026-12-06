// v6.41.0 Proje güncellemeleri: çalışma kayıtlarından okunur günlük üretimi.
// Çalıştırma: node --test tools/acceptance/v6410-project-updates.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(new URL("../../catalog/project-updates.js", import.meta.url), "utf8"), context);
const { entries, details } = context.GM_PROJECT_UPDATES;
const build = (text, extra = {}) => ({ role: "assistant", content: "Hazır.", log: { kind: "build", start: 1000, req: { text }, ...extra } });

test("yalnız projede iz bırakan işler listelenir, en yeni üstte", () => {
  const list = entries([
    { role: "user", content: "Mağaza yap" }, build("Mağaza yap", { start: 1 }),
    { role: "assistant", content: "Marka rengi.", log: { kind: "chat", start: 2 } },
    build("Düğmeyi yeşil yap", { start: 3 })
  ]);
  assert.equal(JSON.stringify(list.map(item => item.title)), JSON.stringify(["Düğmeyi yeşil yap", "Mağaza yap"]));
});

test("satır ayrıntısı değişikliği, modeli, süreyi, krediyi ve commit'i söyler", () => {
  const [item] = entries([build("Düğmeyi yeşil yap", { secs: 75, model: "anthropic/claude-haiku-5.5", spent: 2, out: { add: 3, del: 1 }, commit: { sha: "a1b2c3d4e5f6" }, res: { summary: "Düğme koyu yeşil oldu." } })]);
  assert.equal(item.summary, "Düğme koyu yeşil oldu.");
  assert.equal(details(item), "+3 −1 satır · claude-haiku-5.5 · 1 dk · 2 kredi · commit a1b2c3d");
});

test("ilk sürüm, süren ve hatalı işler ayrı gösterilir", () => {
  const [failed, running, first] = entries([
    build("İlk", { out: { first: true, add: 120 } }),
    build("Sürüyor", { running: true }),
    build("Hata", { error: "Model yanıt vermedi" })
  ]);
  assert.equal(first.status, "done"); assert.match(details(first), /^İlk sürüm/);
  assert.equal(running.status, "running"); assert.match(details(running), /^Sürüyor/);
  assert.equal(failed.status, "failed"); assert.match(details(failed), /^Dikkat gerekiyor/);
});

test("bağlantısı kesilen iş kontrol bekler ve durum rozeti ayrıntıda tekrarlanmaz", () => {
  const [item] = entries([build("Kaydı kontrol et", { pending: true, error: "Geçici bağlantı sorunu", secs: 8 })]);
  assert.equal(item.status, "waiting");
  assert.equal(details(item), "Kontrol bekliyor · 8 sn");
  assert.equal(details(item, false), "8 sn");
});

test("istek metni yoksa iş türü başlık olur; sınır ve bozuk kayıtlar güvenli", () => {
  const list = entries([null, { log: null }, { log: "x" }, { log: { kind: "plan" } }, ...Array.from({ length: 10 }, (_, i) => build("İş " + i))], 3);
  assert.equal(list.length, 3);
  assert.equal(entries([{ log: { kind: "plan" } }])[0].title, "Plan");
  assert.equal(entries("bozuk").length, 0);
});
