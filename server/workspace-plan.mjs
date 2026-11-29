// Pure domain rules for the unified workspace. Transport, ownership and persistence
// must be enforced by the API adapter; this module does not start generation.
import { createHash } from "node:crypto";

const text = value => typeof value === "string" && value.trim().length > 0;
const id = value => text(value) && value.length <= 128;
const canonical = value => Array.isArray(value) ? value.map(canonical) :
  value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])])) : value;
const hash = value => createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");

export function featureCount(plan) {
  return (Array.isArray(plan?.features) ? plan.features : []).filter(f => f?.selected === true).length;
}

// A preview belongs to a particular feature/design revision, not a stale screen.
export function planFingerprint(plan) {
  return hash({ id: plan?.id, revision: plan?.revision, features: plan?.features,
    design: plan?.design, ideas: plan?.ideas, analysisStatus: plan?.analysisStatus,
    conflicts: plan?.conflicts });
}

export function validatePlan(plan) {
  const errors = [];
  if (!id(plan?.id) || !Number.isSafeInteger(plan?.revision) || plan.revision < 1) errors.push("invalid_revision");
  if (plan?.analysisStatus !== "ready") errors.push("analysis_pending");
  const features = Array.isArray(plan?.features) ? plan.features : [];
  const ids = new Set();
  for (const f of features) {
    if (!id(f?.id) || !text(f?.title) || typeof f?.selected !== "boolean" || ids.has(f.id)) errors.push("invalid_feature");
    ids.add(f?.id);
  }
  if (!featureCount(plan)) errors.push("no_features");
  if (!Array.isArray(plan?.ideas) || plan.ideas.some(i => !text(i?.originalText) || i?.status !== "resolved")) errors.push("ideas_pending");
  if (!Array.isArray(plan?.conflicts) || plan.conflicts.some(c => c?.blocking !== false && c?.resolved !== true)) errors.push("blocking_conflict");
  const d = plan?.design;
  if (!text(d?.layout) || !text(d?.style) || !text(d?.palette) || !["light","dark","both"].includes(d?.appearance)) errors.push("design_incomplete");
  if (typeof d?.customPrompt !== "string") errors.push("invalid_design_prompt");
  if (d?.analysis && (d.analysis.status !== "ready" || !Array.isArray(d.analysis.conflicts) || d.analysis.conflicts.some(c => c?.blocking !== false))) errors.push("design_analysis_pending");
  if (typeof d?.customPrompt === "string" && d.customPrompt.trim() && !d.analysis) errors.push("design_analysis_pending");
  if (plan?.preview?.status !== "ready" || !id(plan.preview.artifactId) || plan.preview.fingerprint !== planFingerprint(plan)) errors.push("preview_stale");
  return [...new Set(errors)];
}

export function approvePlan(plan) {
  const errors = validatePlan(plan);
  if (errors.length) return { ok: false, errors };
  return { ok: true, approval: { revision: plan.revision, fingerprint: planFingerprint(plan), artifactId: plan.preview.artifactId } };
}

export function canStart(plan, approval, policy = {}) {
  const errors = validatePlan(plan);
  if (approval?.revision !== plan?.revision || approval?.fingerprint !== planFingerprint(plan) || approval?.artifactId !== plan?.preview?.artifactId) errors.push("approval_required");
  if (policy.authorized !== true) errors.push("permission_required");
  if (policy.budgetAllowed !== true) errors.push("budget_required");
  if (policy.alreadyStarted !== false) errors.push("execution_state_not_ready");
  return { ok: errors.length === 0, errors: [...new Set(errors)] };
}
