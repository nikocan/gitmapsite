import crypto from "node:crypto";
import { detectLeakedCode, inspectDocumentTags, inspectScripts } from "./quality.mjs";

const META_KEYS = ["branch", "base", "pr", "sha", "repo", "workflow", "command", "url", "filesCount"];
function sanitizeMeta(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out = {};
  for (const key of META_KEYS) {
    const val = raw[key];
    if (val == null || val === "") continue;
    if (typeof val === "number" && Number.isFinite(val)) out[key] = val;
    else if (typeof val === "string") out[key] = val.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, key === "url" ? 250 : 180);
  }
  return Object.keys(out).length ? out : null;
}

// A stable key updates the same operation. Sequence numbers make replay safe.
export function createActivityFeed({ runId = crypto.randomUUID(), now = Date.now, limit = 80 } = {}) {
  const items = new Map(); let seq = 0, sink = null;
  const bound = Math.max(1, Math.min(200, Number(limit) || 80));
  const emit = (key, value) => {
    const id = runId + ":" + String(key).slice(0, 160);
    const prev = items.get(id);
    const at = now();
    const status = ["running", "completed", "failed", "cancelled", "waiting"].includes(value.status) ? value.status : "running";
    const startedAt = Number.isFinite(value.startedAt) ? value.startedAt : (prev?.startedAt ?? at);
    const terminal = status === "completed" || status === "failed" || status === "cancelled";
    const durationMs = Number.isFinite(value.durationMs)
      ? Math.max(0, Math.round(value.durationMs))
      : (terminal && Number.isFinite(startedAt) ? Math.max(0, Math.round(at - startedAt)) : undefined);
    const phase = typeof (value.phase ?? prev?.phase) === "string" && (value.phase ?? prev?.phase).trim()
      ? String(value.phase ?? prev?.phase).trim().slice(0, 40) : undefined;
    const detail = typeof (value.detail ?? prev?.detail) === "string" && (value.detail ?? prev?.detail).trim()
      ? String(value.detail ?? prev?.detail).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 280) : undefined;
    const meta = sanitizeMeta(value.meta) || prev?.meta || undefined;
    const event = { id, runId, seq: ++seq, kind: value.kind === "tool" ? "tool" : "commentary",
      status, text: String(value.text || "").slice(0, 1200),
      ...(value.tool || prev?.tool ? { tool: String(value.tool || prev?.tool).slice(0, 100) } : {}),
      ...(value.href || prev?.href ? { href: String(value.href || prev?.href).slice(0, 250) } : {}),
      ...(phase ? { phase } : {}),
      ...(detail ? { detail } : {}),
      ...(meta ? { meta } : {}),
      startedAt,
      ...(durationMs != null ? { durationMs } : {}),
      at };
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
          text: status === "cancelled" ? "Durduruldu: " + item.text : status === "failed" ? "Tamamlanamadı: " + item.text : item.text });
      }
      if (text) emit("outcome", { kind: "commentary", status, text });
    },
  };
}

// Compilation is a static check, never proof that the UI works in a browser.
export function artifactVerification(out) {
  const audit = inspectScripts(out.html);
  const tags = inspectDocumentTags(out.html);
  const leak = detectLeakedCode(out.html);
  const complete = !out.truncated && tags.hasCloseHtml && tags.balanced;
  const rt = out.runtimeReport;
  const rtCheck = rt?.ran
    ? {
        id: "runtime",
        label: "Tarayıcı ve etkileşim testi",
        status: rt.passed ? "passed" : "failed",
        detail: rt.passed
          ? `Headless Chromium'da ${rt.durationMs || 0} ms içinde hatasız açıldı${rt.clickedCount ? `, ${rt.clickedCount} güvenli etkileşim denendi` : ""}${out.runtimeRepair?.fixed ? " (otomatik onarıldı)" : ""}.`
          : `Tarayıcıda ${(rt.issues || []).length} sorun bulundu: ${(rt.issues || []).slice(0, 3).join(" · ")}`,
      }
    : { id: "runtime", label: "Tarayıcı ve etkileşim testi", status: "not_run", detail: "Önizleme açılışı, düğmeler ve kullanıcı akışları otomatik olarak çalıştırılmadı." };
  const checks = [
    { id: "document", label: "Dosya bütünlüğü", status: complete ? "passed" : "failed", detail: complete ? "HTML, betik ve stil kapanışları mevcut." : "HTML, betik veya stil kapanışı eksik; model yanıtı da yarıda kesilmiş olabilir." },
    ...(leak.leaked ? [{ id: "leaked-code", label: "Kod sızıntısı denetimi", status: "failed", detail: "Sayfa gövdesinde <script> etiketi dışında ham JavaScript kodu tespit edildi." }] : []),
    { id: "script-syntax", label: "JavaScript sözdizimi", status: audit.errorCount ? "failed" : audit.checked ? "passed" : "not_run",
      detail: audit.errorCount ? `${audit.errorCount} sözdizimi hatası: ` + audit.errors.map(e => e.message).join(" · ") : audit.checked ? `${audit.checked} satır içi betik çalıştırılmadan derlendi.` : "Kontrol edilebilen satır içi JavaScript yok." },
    ...(audit.skipped ? [{ id: "external-scripts", label: "Harici ve modül betikleri", status: "not_run", detail: `${audit.skipped} betik bu sözdizimi kontrolünün kapsamı dışında.` }] : []),
    ...(out.unappliedPatches ? [{ id: "patches", label: "Değişikliklerin uygulanması", status: "failed", detail: `${out.unappliedPatches} değişiklik mevcut dosyayla eşleşmedi.` }] : []),
    rtCheck,
  ];
  const failed = checks.some(c => c.status === "failed");
  const verStatus = failed ? "failed" : (rt?.ran && rt.passed ? "passed" : "not_run");
  const note = failed
    ? (rt?.ran && !rt.passed ? "Tarayıcı çalışma testinde çözülmesi gereken sorunlar var." : "Taslakta çözülmesi gereken kontrol hataları var. Tarayıcıda çalışma testi yapılmadı.")
    : (rt?.ran && rt.passed
        ? (out.runtimeRepair?.fixed ? "Dosya kontrolleri ve headless Chromium testi geçti (çalışma zamanı hatası otomatik onarıldı)." : "Dosya kontrolleri ve headless Chromium çalışma testi hatasız geçti.")
        : "Dosya kontrolleri tamamlandı. Tarayıcıda çalışma ve etkileşim testi henüz yapılmadı.");
  return { outcome: failed ? "needs_attention" : "ready_for_review", verification: { status: verStatus, checks, note } };
}

export function verifiedArtifact(out) {
  const evidence = artifactVerification(out);
  const summary = String(out.summary || "Kod taslağı hazır.").replace(/^\s*(?:[-*]\s*)?(?:\*\*)?Kontrol(?:\*\*)?\s*:(?:\*\*)?[^\n]*(?:\n|$)/gim, "").trim();
  return { ...out, ...evidence, summary: summary + "\n\nKontrol: " + evidence.verification.note };
}
