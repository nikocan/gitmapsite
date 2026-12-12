// v5.94 — Gitmapp'in 12 hazır tasarım dilinin her biri için hesaplanan renk çiftleri WCAG AA'yı (4.5:1) geçer.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ratio, readable, inkOn, muted, accessPairs, accessRule, AA } from "./contrast.mjs";

const html = readFileSync(fileURLToPath(new URL("../spectrum/seven-tools.js", import.meta.url)), "utf8");
const a = html.indexOf("const THEMES=["), b = html.indexOf("];", a);
const THEMES = Function("return " + html.slice(a + 13, b + 1))();

test("temel oranlar", () => {
  assert.equal(Math.round(ratio("#ffffff", "#000000")), 21);
  assert.equal(inkOn("#0ea5e9"), "#111111", "gök mavisi düğmede beyaz yazı 2.8:1 kalır; koyu yazı seçilmeli");
  assert.equal(inkOn("#111827"), "#ffffff");
  const r = readable("#0ea5e9", "#ffffff"); assert.ok(ratio(r, "#ffffff") >= AA && r !== "#0ea5e9", "açık mavi metin beyaz kartta koyulaştırılmalı: " + r);
  assert.ok(ratio(muted("#111827", "#ffffff"), "#ffffff") >= AA);
});

test("12 hazır tasarım dilinin tamamı AA'yı geçen renk çiftleri üretir", () => {
  assert.ok(THEMES.length >= 12);
  for (const t of THEMES) {
    const p = accessPairs(t.p); assert.ok(p, t.id);
    const checks = [["onPrimary", p.onPrimary, p.primaryButton], ["onAccent", p.onAccent, p.accentButton], ["primaryText", p.primaryText, t.p.sf], ["accentText", p.accentText, t.p.sf], ["primaryTextOnBg", p.primaryTextOnBg, t.p.bg], ["body", p.body, t.p.sf], ["mutedText", p.mutedText, t.p.sf]];
    for (const [k, fg, bg] of checks) assert.ok(ratio(fg, bg) >= AA, `${t.id}.${k}: ${fg} / ${bg} = ${ratio(fg, bg).toFixed(2)}`);
    assert.ok(ratio(p.primaryButton, t.p.pr) < 1.6, t.id + ": düğme rengi tonunu korumalı");
    assert.match(accessRule(t.p), /OKUNURLUK \(WCAG AA/);
  }
});

test("eksik palet kural üretmez", () => { assert.equal(accessRule({ pr: "#123" }), ""); assert.equal(accessPairs(null), null); });
