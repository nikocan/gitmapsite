import test from "node:test";
import assert from "node:assert/strict";
import { connRules, connUse, extractJsonObject, scopeRule, profileRelevant, KIND_RULES, GEN_SYSTEM, parseStudioPlan, studioPlanTarget } from "./prompts.mjs";

test("Stüdyo yalnızca plan, kullanıcıya açık kararlar ve netleştirme sorusunu alır", () => {
  const output = parseStudioPlan(JSON.stringify({plan:"1. Gezinmeyi sadeleştir",summary:"Mobil gezinme",reasoning:"iç hesaplama",decisions:[{title:"Tek sütun",reason:"Dar ekranda takip kolay"}],
    assumptions:["Tarayıcıda çalışır"],checks:["390 pikselde yatay taşma"],question:{text:"Önce hangi akış?",options:[{label:"Arama",detail:"Kataloğa yönlendirir"},{label:" ",detail:"Yoksay"}]}}));
  assert.equal(output.plan,"1. Gezinmeyi sadeleştir");
  assert.deepEqual(output.review.question.options,[{label:"Arama",detail:"Kataloğa yönlendirir"}]);
  assert.equal(output.review.decisions[0].reason,"Dar ekranda takip kolay");
  assert.doesNotMatch(JSON.stringify(output),/iç hesaplama/);
  assert.equal(parseStudioPlan('{"plan":"eksik'),null);
  assert.equal(parseStudioPlan('<html><script>0</script></html>'),null);
  assert.deepEqual(parseStudioPlan("1. İlk adım\n2. Son adım"),{plan:"1. İlk adım\n2. Son adım"});
  assert.equal(parseStudioPlan(JSON.stringify({reply:"Kararı açıklıyorum."})).review.reply,"Kararı açıklıyorum.");
  assert.equal(studioPlanTarget({selector:"#hero",snippet:"x".repeat(2000)}).snippet.length,1600);

  // Düşünme (<think>) bloğu, ön açıklama metni ve dizi biçimli plan desteği
  const withThink = parseStudioPlan('<think>Yakalanan tasarım analiz ediliyor...</think>\nİşte emlak uygulaması planı:\n```json\n{"plan":["Üst menü ve özet kartları","Müşteri listesi ve görevler","Raporlar ve yönetici paneli"],"summary":"Emlak yönetimi"}\n```');
  assert.equal(withThink.plan, "1. Üst menü ve özet kartları\n2. Müşteri listesi ve görevler\n3. Raporlar ve yönetici paneli");
  assert.equal(withThink.review.summary, "Emlak yönetimi");
  assert.deepEqual(extractJsonObject('<think>stil</think>Öneri: {"borderRadius":16,"backgroundColor":"#2563eb"}'), { borderRadius: 16, backgroundColor: "#2563eb" });
});

const list = [
  { id: "whatsapp", cfg: { phone: "+90 555 111 22 33" } },
  { id: "form", cfg: { url: "https://formspree.io/f/abc" } },
  { id: "analytics", cfg: { id: "G-ABCD1234" } },
  { id: "gmdb", cfg: {} },
];

test("oyunlara istenmeden WhatsApp, form ya da ölçüm kodu eklenmez", () => {
  assert.equal(connRules(list, { kind: "game", prompt: "uzay gemisiyle meteorlardan kaçılan bir oyun" }), "");
});

test("ilgisiz uygulamaya WhatsApp ve form gitmez, veri servisleri koşullu gider", () => {
  const r = connRules(list, { kind: "app", prompt: "kalori ve su takip uygulaması" });
  assert.doesNotMatch(r, /WhatsApp|Form gönderimi/);
  assert.match(r, /YALNIZCA uygulamanın amacına doğal olarak uyuyorsa/);
  assert.match(r, /GitmappDB/);
});

test("konusu uygun uygulamada WhatsApp isteğe bağlı kural olarak gider", () => {
  assert.equal(connUse("whatsapp", { kind: "app", prompt: "restoran sipariş uygulaması" }), "fits");
  assert.match(connRules(list, { kind: "app", prompt: "restoran sipariş uygulaması" }), /uyuyorsa[\s\S]*wa\.me\/905551112233/);
});

test("kullanıcı açıkça isterse oyunda bile kullanılır", () => {
  const r = connRules(list, { kind: "game", prompt: "skoru WhatsApp ile paylaşma düğmesi olsun" });
  assert.match(r, /istediği bağlı servisler[\s\S]*wa\.me/);
});

test("küçük düzenlemelerde istenmeyen servis kuralı gönderilmez", () => {
  assert.equal(connRules(list, { kind: "app", prompt: "başlığı büyüt", edit: true }), "");
  assert.match(connRules(list, { kind: "app", prompt: "WhatsApp düğmesi ekle", edit: true }), /wa\.me/);
});

test("oyun kuralları ve kapsam: web sitesi öğeleri yasak, profil alanı oyuna taşınmaz", () => {
  assert.match(KIND_RULES.game, /WhatsApp, form/);
  assert.match(scopeRule("game"), /yalnızca oyunu yap/);
  assert.equal(profileRelevant("game"), false);
  assert.equal(profileRelevant("app"), true);
  assert.match(GEN_SYSTEM, /istenmeyen bölüm ve özellik EKLEME/);
  assert.doesNotMatch(KIND_RULES.site, /iletişim formu ve alt bilgi olsun/);
});

import { buildBudget, isThinkingModel, repairBudget } from "./prompts.mjs";
test("yanıt bütçesi kullanıcının kısa ayarıyla yeni oyunu kesmez", () => {
  assert.ok(buildBudget(6000, { strong: true, kind: "game" }) >= 24000);
  assert.ok(buildBudget(12000, { cur: "x".repeat(8000) }) >= 16000);
  assert.ok(buildBudget(12000, { model: "openai/gpt-5" }) >= 24000);
  assert.ok(buildBudget(99999, {}) <= 40000);
  assert.equal(isThinkingModel("gemini-4-helium"), true);
  assert.equal(isThinkingModel("gemini-3.8-flash"), true);
  assert.equal(isThinkingModel("gemini-2.5-pro"), true);
  assert.equal(isThinkingModel("gpt-4o"), false);
  const g4h = buildBudget(12000, { model: "gemini-4-helium", kind: "app" });
  assert.ok(g4h >= 28000 && g4h <= 32000, `gemini-4-helium budget: ${g4h}`);
  assert.equal(buildBudget(12000, { model: "gemini-4-helium", strong: true, kind: "app" }), 32000);
  const g4n = buildBudget(12000, { model: "gemini-4-neon", strong: true, kind: "app" });
  assert.ok(g4n >= 36000 && g4n <= 40000, `gemini-4-neon budget: ${g4n}`);
  assert.equal(repairBudget("gemini-4-helium"), 20000);
  assert.equal(repairBudget("gpt-4o"), 8000);
});
test("dönüşüm isteklerinde eski yerleşim zorunlu değil, özet dürüst olmalı", () => {
  assert.match(GEN_SYSTEM, /bambaşka bir şeye dönüştürüyorsa/);
  assert.match(GEN_SYSTEM, /yapmadığın özelliği yazma/);
});
test("görseller: göreli yol yasak, güvenilir kaynak ve yedek zorunlu; tema adı uygulama adı olmaz", () => {
  assert.match(GEN_SYSTEM, /göreli yol/);
  assert.match(GEN_SYSTEM, /picsum\.photos\/seed/);
  assert.match(GEN_SYSTEM, /onerror/);
  assert.match(GEN_SYSTEM, /tasarım temasının adını uygulama adı yapma/);
});
test("sonuç raporu: sonuç önce, maddeler, Kontrol ve Sıradaki; övgü yok", () => {
  assert.match(GEN_SYSTEM, /İlk cümle sonucu söyler/);
  assert.match(GEN_SYSTEM, /Kontrol:/);
  assert.match(GEN_SYSTEM, /Sıradaki:/);
  assert.match(GEN_SYSTEM, /övgüler ve ünlem kullanma/);
});
test("JS metin kuralı: tek tırnak yerine çift/ters tırnak", () => { assert.match(GEN_SYSTEM, /ters tırnak \(`\)/); });
import { levelRule } from "./prompts.mjs";
test("anlatım düzeyi: deneyimliye kısa/teknik, yeni başlayana sade; rapor için ayrı ton", () => {
  assert.match(levelRule({ secim: "otomatik", tahmin: "deneyimli", ipucu: ["api", "state"] }), /DENEYİMLİ[\s\S]*Kısa ve teknik/);
  assert.match(levelRule({ secim: "yeni", tahmin: "yeni" }), /YENİ BAŞLAYAN[\s\S]*Sade, günlük Türkçe/);
  assert.match(levelRule({ tahmin: "yeni" }, true), /teknik terim kullanmadan/);
  assert.equal(levelRule(null), "");
});
test("aşamalı yapım: büyük işte önce 1. aşama eksiksiz, kalanlar listelenir; küçük işte aşama yok", () => {
  assert.match(GEN_SYSTEM, /AŞAMALI YAPIM/);
  assert.match(GEN_SYSTEM, /Sonraki aşamalar:/);
  assert.match(GEN_SYSTEM, /Küçük ve orta işlerde aşama YAZMA/);
});
test("menünün başlangıç davranışı değiştirilebilir; dar ekranda taşma önlenir", () => { assert.match(GEN_SYSTEM, /white-space:nowrap/); assert.match(GEN_SYSTEM, /☰ menüsüne/); assert.match(GEN_SYSTEM, /kullanıcının farklı yerleşim isteği önceliklidir/); });

test("titreşim, hareket sensörü ve sağlık istekleri cihaz kuralı alır; ilgisiz istek almaz", async () => {
  const { deviceRule } = await import("./prompts.mjs");
  assert.equal(deviceRule("kuaför randevu uygulaması", "app"), "");
  const nefes = deviceRule("Titreşimli nefes koçu: 4 saniye al 4 saniye ver", "app");
  assert.match(nefes, /'vibrate' in navigator/);
  assert.match(nefes, /iPhone Safari titreşimi desteklemez/);
  assert.match(nefes, /tıbbi cihaz değildir/);
  const oyun = deviceRule("Telefonu sağa sola eğerek oynanan kaçış oyunu, engele yaklaşınca titresin", "game");
  assert.match(oyun, /requestPermission/);
  assert.match(oyun, /Titreşim/);
  assert.doesNotMatch(oyun, /Sağlık verisi/);
  const uyku = deviceRule("Uyku ve toparlanma puanı veren uygulama", "app");
  assert.match(uyku, /yalnız bu cihazda/);
  assert.doesNotMatch(uyku, /requestPermission/);
});
