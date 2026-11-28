import assert from "node:assert/strict";
import { test } from "node:test";
import { releaseDiff, hashOf } from "./releases.mjs";

test("yayın farkı ziyaretçinin göreceği metni söyler", () => {
  const a = "<h1>Salon</h1>\n<p>Randevu</p>\n<style>x{}</style>";
  const b = "<h1>Salon</h1>\n<p>Kampanya: %20</p>\n<style>x{}</style>";
  const d = releaseDiff(a, b);
  assert.deepEqual(d.texts, [{ t: "+", s: "Kampanya: %20" }, { t: "-", s: "Randevu" }]);
  assert.equal(releaseDiff(a, a).added, 0);
  const c = releaseDiff(a, a.replace("x{}", "x{color:red}"));
  assert.equal(c.texts.length, 0); assert.equal(c.code, true);
  assert.equal(hashOf("x"), hashOf("x")); assert.notEqual(hashOf("x"), hashOf("y"));
});
