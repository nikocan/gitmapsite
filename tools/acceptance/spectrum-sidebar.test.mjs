import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
const window = {};
vm.runInNewContext(readFileSync(new URL("../../spectrum/sidebar.js", import.meta.url), "utf8"), { window });
const { search, normalize } = window.GitmappSmartSidebar;
test("Turkish dotted/dotless casing and accent searches match real labels", () => {
  assert.equal(normalize("İŞ AKIŞI"), "is akisi");
  const result = search({ query: "is akisi", pages: [["flows", "İş akışı"]], projects: [{ id: "p", title: "Yeni iş akışı" }] });
  assert.equal(result[0].id, "flows"); assert.equal(result[1].id, "p");
});
test("results deduplicate by type and identity, cap size and exclude blank queries", () => {
  assert.equal(search({ query: "  " }).length, 0);
  const result = search({ query: "Proje", pages: [["p", "Proje"], ["p", "Proje"]], projects: Array.from({ length: 50 }, (_, i) => ({ id: i + "", title: "Proje " + i })) });
  assert.equal(result.length, 20); assert.equal(result.filter(item => item.kind === "page").length, 1);
});
test("only passed account/role data is searchable; bodies and HTML are never searched", () => {
  const result = search({ query: "secret", pages: [["public", "Public"]], sessions: [{ key: "local", name: "Current account", content: "secret" }], projects: [{ id: "local", title: "Current", html: "secret" }] });
  assert.equal(result.length, 0);
  const pinned = search({ query: "Current", projects: [{ id: "local", title: "Current" }], pins: ["local"] });
  assert.equal(pinned[0].hint, "Sabitlenmiş proje");
});
