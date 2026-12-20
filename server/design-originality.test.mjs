import test from "node:test";
import assert from "node:assert/strict";
import { auditOriginality, ORIGINALITY_RULE, SLOP_PATTERNS } from "./design-originality.mjs";
import { DESIGN_POLICY } from "./design-policy.mjs";

const page = body => `<!DOCTYPE html><html><head><title>T</title></head><body>${body}</body></html>`;
const ids = report => report.findings.map(item => item.id);

test("özgünlük kuralı ortak tasarım politikasına eklidir ve kullanıcı isteğini öne alır", () => {
  assert.ok(DESIGN_POLICY.includes(ORIGINALITY_RULE));
  assert.match(ORIGINALITY_RULE, /kullanıcı açıkça isterse uygula/);
  assert.equal(new Set(SLOP_PATTERNS.map(p => p.id)).size, SLOP_PATTERNS.length);
});

test("temiz ve özgün sayfa bulgu üretmez", () => {
  const html = page(`<style>:root{--zemin:#f6f2ea;--metin:#1d1b18;--vurgu:#2f5d50}h1{font-size:clamp(2rem,5vw,4rem)}</style>
    <main><h1>Kadıköy'de hafta sonu kahvaltı rezervasyonu</h1><button>Masa ayır</button></main>`);
  assert.deepEqual(auditOriginality(html, { prompt: "kafe sitesi" }).findings, []);
});

test("tipik yapay zekâ izlerini bulur", () => {
  const html = page(`<script src="https://cdn.tailwindcss.com"></script>
    <style>.hero{background:linear-gradient(135deg,#8b5cf6,#ec4899)}.a{backdrop-filter: blur(12px)}.b{backdrop-filter: blur(12px)}.c{backdrop-filter: blur(8px)}.d{backdrop-filter: blur(4px)}</style>
    <h1>🚀 Unlock the power of your data</h1><p>Lorem ipsum dolor sit amet</p>`);
  const found = ids(auditOriginality(html, { prompt: "veri paneli" }));
  for (const id of ["mor-gradyan", "emoji-ikon", "cam-her-yerde", "varsayilan-tailwind", "yer-tutucu", "kalip-baslik"]) assert.ok(found.includes(id), id);
  for (const item of auditOriginality(html).findings) assert.ok(item.instead.length > 10);
});

test("kullanıcının açıkça istediği kalıp denetlenmez", () => {
  const html = page(`<style>.x{background:linear-gradient(90deg,#7c3aed,#c084fc)}.a{backdrop-filter:blur(8px)}.b{backdrop-filter:blur(8px)}.c{backdrop-filter:blur(8px)}.d{backdrop-filter:blur(8px)}</style><h1>🚀 Roket</h1>`);
  const report = auditOriginality(html, { prompt: "Mor gradyan, liquid glass ve emoji kullanan bir oyun ekranı" });
  assert.deepEqual(report.findings, []);
  assert.deepEqual(report.skipped.sort(), ["cam-her-yerde", "emoji-ikon", "mor-gradyan"]);
});

test("betik ve stil içindeki metin yer tutucu sayılmaz", () => {
  const html = page(`<script>const demo = "Lorem ipsum";</script><main><h1>Stok takibi</h1></main>`);
  assert.ok(!ids(auditOriginality(html)).includes("yer-tutucu"));
});
