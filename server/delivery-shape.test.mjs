import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  isBusinessSoftware, wantsLandingOnly, resolveDeliveryKind, deliveryRules, productPhrase, todosRule,
  countRoutes, auditDeliveryShape, buildShapeRepairPrompt, multiPageRule
} from "./delivery-shape.mjs";

test("iş yazılımı istekleri tanınır", () => {
  assert.ok(isBusinessSoftware("Eczabirlik ERP | Entegre CRM ve operasyon"));
  assert.ok(isBusinessSoftware("Ecza deposu için sipariş yönetimi ve stok takibi"));
  assert.ok(isBusinessSoftware("bayi portalı"));
  assert.ok(!isBusinessSoftware("kişisel fotoğraf portfolyom"));
  assert.ok(!isBusinessSoftware("yılan oyunu"));
});

test("site olarak gelen ERP isteği uygulamaya çevrilir, açık tanıtım sayfası isteği korunur", () => {
  assert.equal(resolveDeliveryKind("site", { prompt: "Referans web sayfası: https://ornek.com", title: "Eczabirlik ERP | Entegre CRM" }), "app");
  assert.equal(resolveDeliveryKind("site", { prompt: "ERP ürünümüz için sadece tanıtım sayfası yap" }), "site");
  assert.ok(wantsLandingOnly("ERP için landing page yap"));
  assert.equal(resolveDeliveryKind("site", { prompt: "kafe web sitesi" }), "site");
  assert.equal(resolveDeliveryKind("game", { prompt: "erp oyunu" }), "game");
  assert.equal(resolveDeliveryKind("app", { prompt: "not defteri" }), "app");
});

test("kurallar çok sayfa, backend ve teknik metin yasağını içerir; oyunda boş", () => {
  const app = deliveryRules("app");
  assert.match(app, /en az 4 ayrı sayfa/);
  assert.match(app, /hashchange/);
  assert.match(app, /GitmappDB/);
  assert.match(app, /tek dosya/);
  assert.match(app, /aynı kalıbı tekrarlama/);
  assert.match(multiPageRule("site"), /en az 3 ayrı sayfa/);
  assert.equal(deliveryRules("game").includes("ÇOK SAYFALI"), false);
  assert.doesNotMatch(productPhrase("app"), /tek dosya/);
  assert.match(todosRule("app"), /localStorage ile yerel kayıt sistemi/);
  assert.equal(todosRule("game"), "");
});

const SINGLE = `<!DOCTYPE html><html><head><title>ERP</title></head><body>
<span class="badge">Tek dosyalık, kurumsal ERP açılış sayfası</span>
<nav><a href="#faydalar">Faydalar</a><a href="#moduller">Modüller</a></nav>
<section id="faydalar"><h1>Eczabirlik</h1></section>
<script>const s=JSON.parse(localStorage.getItem("site")||"{}");localStorage.setItem("site",JSON.stringify(s));</script></body></html>`;

const MULTI = `<!DOCTYPE html><html><head><title>ERP</title></head><body>
<nav><a href="#/">Pano</a><a href="#/musteriler">Müşteriler</a><a href="#/siparisler">Siparişler</a><a href="#/stok">Stok</a><a href="#/yonetim">Yönetim</a></nav>
<main id="app"></main>
<script>
const col = GitmappDB.collection("musteriler");
const routes = { "": pano, "musteriler": musteriler, "siparisler": siparisler, "stok": stok, "yonetim": yonetim };
function render(){ const k = location.hash.replace(/^#\\/?/, "").split("/")[0]; (routes[k]||bulunamadi)(); }
window.addEventListener("hashchange", render);
function pano(){} function musteriler(){} function siparisler(){} function stok(){} function yonetim(){} function bulunamadi(){}
</script></body></html>`;

test("tek sayfa, backend'siz ve teknik metin sızdıran çıktı yakalanır", () => {
  const a = auditDeliveryShape(SINGLE, { kind: "app", prompt: "ERP" });
  assert.equal(a.passed, false);
  assert.deepEqual(a.findings.map((f) => f.id).sort(), ["backend-yok", "tek-sayfa", "teknik-metin"]);
  assert.match(a.findings.find((f) => f.id === "backend-yok").detail, /localStorage/);
});

test("çok sayfalı ve GitmappDB'ye bağlı çıktı geçer", () => {
  const r = countRoutes(MULTI);
  assert.ok(r.hasRouter);
  assert.ok(r.count >= 5, "rota sayısı " + r.count);
  const a = auditDeliveryShape(MULTI, { kind: "app", prompt: "ERP" });
  assert.deepEqual(a.findings, []);
  assert.equal(a.passed, true);
});

test("açık tanıtım sayfası isteğinde tek sayfa kabul edilir, oyun denetlenmez", () => {
  const landing = `<!DOCTYPE html><html><body><h1>Ürün</h1></body></html>`;
  assert.equal(auditDeliveryShape(landing, { kind: "site", prompt: "sadece tanıtım sayfası yap" }).passed, true);
  assert.equal(auditDeliveryShape(landing, { kind: "game", prompt: "oyun" }).passed, true);
  assert.equal(auditDeliveryShape(landing, { kind: "site", prompt: "kafe sitesi" }).findings[0].id, "tek-sayfa");
});

test("onarım isteği bulguları ve kuralları içerir", () => {
  const a = auditDeliveryShape(SINGLE, { kind: "app", prompt: "ERP" });
  const p = buildShapeRepairPrompt(a, { kind: "app" });
  assert.match(p, /Tek sayfa/);
  assert.match(p, /Backend yok/);
  assert.match(p, /GitmappDB/);
  assert.match(p, /tamamını döndür/);
});

test("plan, yapılacaklar ve üretim istemlerinde 'tek dosyalık' yönlendirmesi kalmadı", () => {
  const server = fs.readFileSync(new URL("./server.mjs", import.meta.url), "utf8");
  const prompts = fs.readFileSync(new URL("./prompts.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(server, /tek dosyalık bir HTML/);
  assert.doesNotMatch(prompts, /TEK DOSYALIK/);
  assert.match(server, /enforceDeliveryShape\(rt, runtimeOut/);
  assert.match(server, /createDeliveryShapeEnforcer\(/);
  assert.match(server, /resolveDeliveryKind\(/);
});

import { createDeliveryShapeEnforcer } from "./delivery-shape.mjs";

function enforcer(replyHtml) {
  const calls = [];
  const acts = [];
  const enforce = createDeliveryShapeEnforcer({
    activity: (rt, id, text, status) => acts.push({ id, text, status }),
    makeRepairRuntime: () => ({ r2: {}, fixTokens: 1000 }),
    chatWith: async (r2, messages) => { calls.push(messages); return { text: replyHtml }; },
    extractHtml: (text) => ({ html: text, summary: "onarıldı" }),
    inspectScripts: () => ({ errorCount: 0 }),
    systemFor: (kind) => "SYS " + kind
  });
  return { enforce, calls, acts };
}

test("iş yazılımında tek sayfa çıktı bir kez onarılır ve sonuç doğrulanır", async () => {
  const e = enforcer(MULTI);
  const out = await e.enforce({}, { html: SINGLE }, { kind: "app", prompt: "Eczabirlik ERP sipariş ve stok" });
  assert.equal(e.calls.length, 1);
  assert.equal(e.calls[0][0].content, "SYS app", "sistem istemi verilmezse varsayılan kullanılır");
  assert.match(e.calls[0][2].content, /Tek sayfa/);
  const withSys = enforcer(MULTI);
  await withSys.enforce({}, { html: SINGLE }, { kind: "app", prompt: "ERP", system: "ÖZGÜN SİSTEM + YÜKLÜ BECERİLER" });
  assert.equal(withSys.calls[0][0].content, "ÖZGÜN SİSTEM + YÜKLÜ BECERİLER", "onarım, üretimle aynı sistem istemini kullanır");
  assert.equal(out.html, MULTI);
  assert.equal(out.deliveryShape.passed, true);
  assert.deepEqual(out.deliveryRepair, { attempted: true, before: 3, after: 0 });
  assert.ok(e.acts.some((a) => a.id === "delivery-repair" && a.status === "completed"));
});

test("iş yazılımı olmayan istekte ek model çağrısı yapılmaz, bulgu raporlanır", async () => {
  const e = enforcer(MULTI);
  const out = await e.enforce({}, { html: SINGLE }, { kind: "app", prompt: "Randevu ekranını hazırla" });
  assert.equal(e.calls.length, 0);
  assert.equal(out.html, SINGLE);
  assert.equal(out.deliveryShape.passed, false);
  assert.ok(e.acts.some((a) => a.id === "delivery-shape" && a.status === "failed"));
});

test("küçük düzenlemede ve uygun çıktıda onarım yapılmaz; onarım kötüleşirse eski hâl korunur", async () => {
  const patchRun = enforcer(MULTI);
  await patchRun.enforce({}, { html: SINGLE }, { kind: "app", prompt: "ERP", allowRepair: false });
  assert.equal(patchRun.calls.length, 0);
  const good = enforcer(SINGLE);
  const ok = await good.enforce({}, { html: MULTI }, { kind: "app", prompt: "ERP" });
  assert.equal(good.calls.length, 0);
  assert.equal(ok.deliveryShape.passed, true);
  const worse = enforcer(SINGLE);
  const kept = await worse.enforce({}, { html: SINGLE }, { kind: "app", prompt: "ERP paneli" });
  assert.equal(worse.calls.length, 1);
  assert.equal(kept.html, SINGLE);
  assert.equal(kept.deliveryRepair.after, kept.deliveryRepair.before);
});
