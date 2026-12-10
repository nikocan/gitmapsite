import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDotSystemContext,
  buildDotSovereignPrompt,
  parseSovereignReply,
  sanitizeStudioState,
  DOT_GROUNDING_RULES
} from "./dot-brain.mjs";

test("Stüdyo canlı durumu yalnız izinli alanlarla ve kısaltılarak bağlama girer", () => {
  const state = sanitizeStudioState({
    busy: false,
    lastRun: { status: "error", kind: "agent", task: "x".repeat(400), error: "Yapılacaklar <script>listesi</script> çıkarılamadı", code: 502, retryable: false, canRetry: true, at: Date.now() - 5000, secret: "anahtar" },
    recent: [1, 2, 3, 4, 5, 6].map(n => ({ role: n % 2 ? "user" : "assistant", text: "mesaj " + n }))
  });
  assert.equal(state.busy, false);
  assert.equal(state.lastRun.status, "error");
  assert.equal(state.lastRun.code, 502);
  assert.equal(state.lastRun.task.length, 160);
  assert.doesNotMatch(state.lastRun.error, /[<>]/);
  assert.equal("secret" in state.lastRun, false);
  assert.ok(state.lastRun.secondsAgo >= 4);
  assert.deepEqual(state.recent.map(r => r.text), ["mesaj 3", "mesaj 4", "mesaj 5", "mesaj 6"]);
  assert.deepEqual(sanitizeStudioState({ lastRun: { status: "hacked" } }), {});
  assert.deepEqual(sanitizeStudioState("metin"), {});
  assert.equal(sanitizeStudioState({ lastRun: { status: "ok", error: "gizli" } }).lastRun.error, null);
});

test("Dot bağlamı Stüdyo'nun son hatasını ve bekleyen öneriyi taşır; istem uydurma yasağını içerir", () => {
  const context = buildDotSystemContext({
    db: null, user: { id: "u1" },
    studio: { title: "Açık çalışma", live: { busy: false, lastRun: { status: "error", error: "Plan okunamadı", code: 502 } } },
    pendingProposal: true
  });
  assert.equal(context.studio.lastRun.error, "Plan okunamadı");
  assert.equal(context.pendingProposal, true);
  for (const channel of ["text", "voice"]) {
    const prompt = buildDotSovereignPrompt({ channel, timing: "şimdi", context, studio: true });
    for (const rule of DOT_GROUNDING_RULES) assert.ok(prompt.includes(rule), channel + " kanalında kural eksik");
  }
  assert.match(buildDotSovereignPrompt({ channel: "text", timing: "şimdi", context, studio: true }), /studio_retry/);
});

test("Yeniden deneme ve sözlü onay eylemleri güvenli biçimde ayrıştırılır", () => {
  const reply = parseSovereignReply(JSON.stringify({
    reply: "Plan adımı bozuk döndü, yeniden deniyorum.",
    uiActions: [{ type: "studio_retry" }, { type: "approve_proposal", label: "<b>Onay</b>" }, { type: "rm_rf" }]
  }), { canWork: true });
  assert.deepEqual(reply.uiActions, [
    { type: "studio_retry", label: "Son iş yeniden deneniyor" },
    { type: "approve_proposal", label: "bOnay/b" }
  ]);
});
