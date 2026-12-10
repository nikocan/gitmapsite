import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../../index.html", import.meta.url), "utf8");

test("openTab uses preview() shims instead of bare resolve()", () => {
  const m = html.match(/function openTab\(\)\{[^\n]+\}/);
  assert.ok(m, "openTab tanımı bulunamadı");
  assert.match(m[0], /frameDoc\(preview\(st\.html\),CLIPBOARD_FEEDBACK_SCRIPT\)/);
});

test("lookupDesign supports hyphenated themes and dynamic theme length", () => {
  const fnMatch = html.match(/function lookupDesign\(id\)\{[\s\S]*?\n\}/);
  assert.ok(fnMatch, "lookupDesign bulunamadı");
  assert.match(fnMatch[0], /\(\[a-z\]\[a-z0-9-\]\*\)/);
  assert.doesNotMatch(fnMatch[0], /\+12\)%12/);

  const re = /^([a-z]+)-([0-4])-([0-4])-([a-z][a-z0-9-]*)$/;
  for (const id of [
    "emlak-0-0-atelier-ada",
    "emlak-0-0-istanbul-noir",
    "spor-1-0-kinetik-kobalt",
    "oyun-0-0-spatial-zumrut",
    "is-0-0-isvicre-brut",
    "spor-1-0-neon",
  ]) {
    assert.ok(re.test(id), `${id} eşleşmeli`);
  }
});

test("designPayload strips board prefix and resolves hyphenated base themes", () => {
  const fnMatch = html.match(/function designPayload\(t,kind,sector\)\{[\s\S]*?\n\}/);
  assert.ok(fnMatch, "designPayload bulunamadı");
  assert.match(fnMatch[0], /replace\(\/\^\[a-z\]\+-\[0-4\]-\[0-4\]-\/,""\)/);
  assert.match(fnMatch[0], /replace\(\/\^\[\^·\]\+·\\s\*\/,""\)/);
});

test("htmlGuard catches body-leaked JS patterns and ignores pre/code elements", () => {
  const fnMatch = html.match(/function htmlGuard\([\s\S]*?\n\}/);
  assert.ok(fnMatch, "htmlGuard bulunamadı");
  assert.match(fnMatch[0], /querySelectorAll\("script,style,pre,code,noscript,template,svg"\)/);
  assert.match(fnMatch[0], /getElementById/);
  assert.match(fnMatch[0], /localStorage/);
});
