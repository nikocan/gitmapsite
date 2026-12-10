import assert from "node:assert/strict";
import test from "node:test";
import "../../spectrum/work-journal.js";

const { journalRows, researchQuery, cleanSources, imageLink } = globalThis.GitmappWorkJournal;

test("work journal shows only the latest six actual events, including the active step", () => {
  const events = Array.from({ length: 8 }, (_, i) => ({
    id: String(i), status: i < 7 ? "completed" : "running", tool: "search", text: "İşlem " + i,
  }));
  const rows = journalRows(events, { running: true, label: "Kaynaklar aranıyor" });
  assert.equal(rows.length, 6);
  assert.deepEqual(rows.map(row => row.id), ["2", "3", "4", "5", "6", "current"]);
  assert.equal(rows.at(-1).state, "searching");
  const stopped = journalRows(events, { running: false, stopped: true, label: "Arama durduruldu" });
  assert.equal(stopped.at(-1).state, "stopped");
  assert.equal(stopped.some(row => row.id === "7"), false);
});

test("only explicit web-research requests route away from normal generation", () => {
  assert.equal(researchQuery("/araştır Safari Web Share API"), "Safari Web Share API");
  assert.equal(researchQuery("/arastir"), "");
  assert.equal(researchQuery("iOS Web Share API desteğini web’de araştır."), "iOS Web Share API desteğini");
  assert.equal(researchQuery("Web araştır: WCAG canlı durumlar"), "WCAG canlı durumlar");
  assert.equal(researchQuery("Mobil uygulama yap ve bir arama sayfası ekle"), null);
});

test("result normalization discards unsafe links, credentials and duplicates", () => {
  assert.deepEqual(cleanSources([
    { url: "javascript:alert(1)", title: "wrong scheme" },
    { url: "https://secret@example.org/", title: "credentials" },
    { url: "https://example.org", title: "Source" },
    { url: "https://example.org/", title: "duplicate" },
  ]), [{ url: "https://example.org/", title: "Source", snippet: "" }]);
  assert.equal(imageLink("data:image/svg+xml,<svg></svg>"), "");
  assert.equal(imageLink("data:image/png;base64,AAAA"), "data:image/png;base64,AAAA");
});
