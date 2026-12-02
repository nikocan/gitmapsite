import crypto from "node:crypto";
import { inspectScripts } from "./quality.mjs";

// Terminal labels describe what happened; a running sentence must not survive failure.
export function terminalActivityText(event, status) {
  const cancelled = status === "cancelled";
  if (event.id?.endsWith(":model-connection")) return cancelled ? "Model bağlantısı durduruldu." : "Model bağlantısı kurulamadı.";
  if (event.id?.endsWith(":generation")) return cancelled ? "Yanıt üretimi durduruldu." : "Yanıt üretimi tamamlanamadı.";
  if (event.id?.endsWith(":saving")) return cancelled ? "Kaydetme işlemi durduruldu." : "Kaydetme işlemi tamamlanamadı.";
  return cancelled ? "İşlem durduruldu." : "İşlem tamamlanamadı.";
}

// A stable key updates the same operation. Sequence numbers make replay safe.
export function createActivityFeed({ runId = crypto.randomUUID(), now = Date.now, limit = 80 } = {}) {
  const items = new Map(); let seq = 0, sink = null;
  const bound = Math.max(1, Math.min(200, Number(limit) || 80));
  const emit = (key, value) => {
    const id = runId + ":" + String(key).slice(0, 160);
    const event = { id, runId, seq: ++seq, kind: value.kind === "tool" ? "tool" : "commentary",
      status: ["running", "completed", "failed", "cancelled", "waiting"].includes(value.status) ? value.status : "running",
      text: String(value.text || "").slice(0, 1200), ...(value.tool ? { tool: String(value.tool).slice(0, 100) } : {}), at: now() };
    items.set(id, event);
    while (items.size > bound) items.delete(items.keys().next().value);
    sink?.({ t: "activity", event });
    return event;
  };
  return {
    runId, emit,
    snapshot: () => [...items.values()].sort((a, b) => a.seq - b.seq),
    connect(fn) { sink = fn; },
    finish(status, text) {
      for (const item of [...items.values()]) if (item.status === "running") {
        emit(item.id.slice(runId.length + 1), { ...item, status,
          text: status === "cancelled" || status === "failed" ? terminalActivityText(item, status) : item.text });
      }
      if (text) emit("outcome", { kind: "commentary", status, text });
    },
  };
}

// Compilation is a static check, never proof that the UI works in a browser.
export function artifactVerification(out) {
  const audit = inspectScripts(out.html);
  const html = String(out.html || "").replace(/<!--[\s\S]*?-->/g, "");
  const balanced = ["script", "style"].every(tag => (html.match(new RegExp("<" + tag + "\\b", "gi")) || []).length === (html.match(new RegExp("</" + tag + "\\s*>", "gi")) || []).length);
  const complete = !out.truncated && /<\/html\s*>/i.test(html) && balanced;
  const checks = [
    { id: "document", label: "Dosya bütünlüğü", status: complete ? "passed" : "failed", detail: complete ? "HTML, betik ve stil kapanışları mevcut." : "HTML, betik veya stil kapanışı eksik; model yanıtı da yarıda kesilmiş olabilir." },
    { id: "script-syntax", label: "JavaScript sözdizimi", status: audit.errorCount ? "failed" : audit.checked ? "passed" : "not_run",
      detail: audit.errorCount ? `${audit.errorCount} sözdizimi hatası: ` + audit.errors.map(e => e.message).join(" · ") : audit.checked ? `${audit.checked} satır içi betik çalıştırılmadan derlendi.` : "Kontrol edilebilen satır içi JavaScript yok." },
    ...(audit.skipped ? [{ id: "external-scripts", label: "Harici ve modül betikleri", status: "not_run", detail: `${audit.skipped} betik bu sözdizimi kontrolünün kapsamı dışında.` }] : []),
    ...(out.unappliedPatches ? [{ id: "patches", label: "Değişikliklerin uygulanması", status: "failed", detail: `${out.unappliedPatches} değişiklik mevcut dosyayla eşleşmedi.` }] : []),
    { id: "runtime", label: "Tarayıcı ve etkileşim testi", status: "not_run", detail: "Önizleme açılışı, düğmeler ve kullanıcı akışları otomatik olarak çalıştırılmadı." },
  ];
  const failed = checks.some(c => c.status === "failed");
  return { outcome: failed ? "needs_attention" : "ready_for_review", verification: { status: failed ? "failed" : "not_run", checks,
    note: failed ? "Taslakta çözülmesi gereken kontrol hataları var. Tarayıcıda çalışma testi yapılmadı." : "Dosya kontrolleri tamamlandı. Tarayıcıda çalışma ve etkileşim testi henüz yapılmadı." } };
}

export function verifiedArtifact(out) {
  const evidence = artifactVerification(out);
  const summary = String(out.summary || "Kod taslağı hazır.").replace(/^\s*(?:[-*]\s*)?(?:\*\*)?Kontrol(?:\*\*)?\s*:(?:\*\*)?[^\n]*(?:\n|$)/gim, "").trim();
  return { ...out, ...evidence, summary: summary + "\n\nKontrol: " + evidence.verification.note };
}
