import test from "node:test";
import assert from "node:assert/strict";
import { createActivityFeed, artifactVerification, verifiedArtifact } from "./task-lifecycle.mjs";
import { inspectScripts } from "./quality.mjs";

const PAGE = "<!doctype html><html><head><title>Taslak</title></head><body><h1>Merhaba</h1><script>const x = 1;</script></body></html>";

test("işlemin kimliği sabit, sırası artan; yeniden bağlanan istemci son durumu bir kez alır", () => {
  const emitted = [], feed = createActivityFeed({ runId: "run-1", now: () => 123 });
  feed.connect(event => emitted.push(event));
  const start = feed.emit("model", { kind: "tool", status: "running", text: "Bağlanıyor", tool: "model" });
  feed.emit("context", { status: "completed", text: "Bağlam hazır" });
  const done = feed.emit("model", { kind: "tool", status: "completed", text: "Bağlandı", tool: "model" });
  assert.equal(start.id, done.id);
  assert.deepEqual(emitted.map(e => [e.t, e.event.seq]), [["activity", 1], ["activity", 2], ["activity", 3]]);
  assert.deepEqual(feed.snapshot().map(e => [e.id, e.status, e.seq]), [["run-1:model", "completed", 3], ["run-1:context", "completed", 2]]);
  assert.equal(done.at, 123);
});

test("kalıcı etkinlik listesi ve istemciye giden metinler sınırlı kalır", () => {
  const feed = createActivityFeed({ runId: "bounded", limit: 2 });
  for (let i = 0; i < 4; i++) feed.emit(String(i), { text: "x".repeat(2000), tool: "m".repeat(150) });
  assert.deepEqual(feed.snapshot().map(e => e.seq), [3, 4]);
  assert.ok(feed.snapshot().every(e => e.text.length === 1200 && e.tool.length === 100));
});

test("iptal yalnız sürmekte olan işlemleri kapatır; tamamlanan araç başarılı kalır", () => {
  const feed = createActivityFeed({ runId: "cancel" });
  feed.emit("tool", { status: "completed", text: "Araç sonucu alındı" });
  feed.emit("model", { status: "running", text: "Yanıt hazırlanıyor" });
  feed.finish("cancelled", "İş durduruldu");
  const events = feed.snapshot();
  assert.equal(events.find(e => e.id.endsWith(":tool")).status, "completed");
  assert.equal(events.find(e => e.id.endsWith(":model")).status, "cancelled");
  assert.equal(events.at(-1).status, "cancelled");
  assert.ok(!events.some(e => e.status === "running"));
});

test("statik sözdizimi başarısı tarayıcı veya etkileşim testine dönüşmez", () => {
  const result = artifactVerification({ html: PAGE });
  assert.equal(result.outcome, "ready_for_review");
  assert.equal(result.verification.status, "not_run");
  assert.equal(result.verification.checks.find(c => c.id === "script-syntax").status, "passed");
  assert.equal(result.verification.checks.find(c => c.id === "runtime").status, "not_run");
  const external = artifactVerification({ html: PAGE.replace("<script>const x = 1;</script>", '<script type="module">import a from "b";</script><script src="app.js"></script>') });
  assert.equal(external.verification.checks.find(c => c.id === "script-syntax").status, "not_run");
  assert.equal(external.verification.checks.find(c => c.id === "external-scripts").status, "not_run");
});

test("tüm sözdizimi hataları sayılır, tanı metni sınırlıdır ve sonuç inceleme gerektirir", () => {
  const html = "<html><body>" + "<script>const broken = ;</script>".repeat(5) + "</body></html>";
  const audit = inspectScripts(html);
  assert.equal(audit.errorCount, 5);
  assert.equal(audit.checked, 5);
  assert.equal(audit.errors.length, 3);
  const result = artifactVerification({ html });
  assert.equal(result.outcome, "needs_attention");
  assert.equal(result.verification.status, "failed");
  assert.match(result.verification.checks.find(c => c.id === "script-syntax").detail, /^5 sözdizimi hatası/);
});

test("kesilen belge, kapanmayan betik, gövdeye sızan ham JS ve uygulanmayan yama hazır sayılamaz", () => {
  const leaked = '<!doctype html><html><head><title>Emlak</title></head><body><h1>İlanlar</h1>const root = document.documentElement; const btn = document.getElementById("t"); btn.addEventListener("click", function(){ localStorage.setItem("k","v"); }); })();</body></html>';
  for (const out of [
    { html: PAGE.replace("</html>", "") },
    { html: PAGE, truncated: true },
    { html: PAGE.replace("</script>", "") },
    { html: PAGE.replace("<script>const x = 1;</script>", "<style>body{") },
    { html: leaked },
    { html: PAGE, unappliedPatches: 1 },
  ]) {
    const result = artifactVerification(out);
    assert.equal(result.outcome, "needs_attention");
    assert.ok(result.verification.checks.some(c => c.status === "failed"));
  }
  const leakCheck = artifactVerification({ html: leaked }).verification.checks.find(c => c.id === "leaked-code");
  assert.equal(leakCheck?.status, "failed");
});

test("modelin kontrol iddiası gerçek sunucu doğrulamasıyla değiştirilir", () => {
  for (const line of ["Kontrol: Tüm düğmeler test edildi.", "**Kontrol:** Tüm düğmeler test edildi.", "- **Kontrol**: Tüm düğmeler test edildi."]) {
    const result = verifiedArtifact({ html: PAGE, summary: "Sonuç: Başlık güncellendi.\n" + line + "\nSonraki: Önizlemeyi aç." });
    assert.doesNotMatch(result.summary, /Tüm düğmeler test edildi/);
    assert.match(result.summary, /Başlık güncellendi/);
    assert.match(result.summary, /Tarayıcıda çalışma ve etkileşim testi henüz yapılmadı/);
    assert.equal(result.summary.match(/Kontrol:/g).length, 1);
  }
});

test("etkinlik akışı süre, faz, ayrıntı ve güvenli meta verilerini korur; bilinmeyen alanları eler", () => {
  let clock = 1000;
  const feed = createActivityFeed({ runId: "run-meta", now: () => clock });
  const started = feed.emit("ci", { kind: "tool", tool: "checks", phase: "ci", detail: "verify", meta: { pr: 271, branch: "fix/x", base: "main", secret: "nope" }, status: "running", text: "Kontroller bekleniyor" });
  assert.equal(started.startedAt, 1000);
  assert.equal(started.durationMs, undefined);
  assert.equal(started.meta.pr, 271);
  assert.equal(started.meta.secret, undefined);
  clock = 40000;
  const done = feed.emit("ci", { kind: "tool", tool: "checks", status: "completed", text: "Kontroller geçti", meta: { pr: 271, sha: "a24ae1d" } });
  assert.equal(done.startedAt, 1000);
  assert.equal(done.durationMs, 39000);
  assert.equal(done.phase, "ci");
  assert.equal(done.detail, "verify");
  assert.equal(done.meta.sha, "a24ae1d");
});
