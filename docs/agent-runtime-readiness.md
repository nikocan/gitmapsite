# Agent runtime readiness — pilot

## Verified locally (Node 22, SQLite, fixture model/tool adapters)
- Bounded execution, cancellation, repeated failures, denied/unknown tool, argument validation and independent verification.
- Approval binds to the plan revision and exact preview artifact.
- Persistent sessions and ordered events, idempotent request IDs, one active job per owner/project, token fencing, lease expiry, cross-owner isolation, cancel-vs-finish race and reopening SQLite.
- Worker adapter joins session lifecycle to execution. Failure to confirm cleanup leaves project locked; supervisor must actually kill/isolate the worker, not return a synthetic success.
- Dynamic skill metadata search and load using a server-reviewed ID/version/SHA-256 allowlist; discovery is metadata-only, load is bounded; changed/revoked/unreviewed skill is rejected. Current search is lexical, not semantic. No external scripts are executed.
- 36 unit/integration-fixture tests passed. No real model-provider or production browser test is claimed.

## Release blockers / next steps
1. Connect real provider adapter (Claude/Codex or existing provider API) with metered budget reservations, streaming, retries and bounded context; run live provider pilot.
2. Provide per-project OS-level isolated workers, path-safe file and patch tools, restricted network/secrets, kill process trees and prove cleanup. A JS AbortSignal does not kill an uncooperative tool. Add supervisor recovery/reconciliation for persisted worker tokens.
3. Authenticated API adapter with server-side project ownership, plan approval/preview provenance, budget and authorization; persistent messages, lease recovery and real cancel/retry semantics. Current modules are internal and not attached to user-facing routes.
4. Real multi-file build, browser test fixtures, functional and security checks, artifact evidence and safe commit/rollback. Syntax tests are not proof of working business features.
5. Chat composer and progress/event reconnect, optional plan/design UI, preview and scoped visual editing; mobile/accessibility tests.
6. Skill Hunter/Lab: source licensing, security review, version digest approval, comparative functional evals, staged release and rollback; no automatic execution of external packages.
7. Run full existing regression suite and CI, verify deploy mechanism and Hostinger environment; do not merge/publish until release gates are satisfied.

## Compatibility
Existing HTML generation remains separate. AUTO_SKILLS=1 enables only the earlier lexical routing pilot, not the autonomous runtime. Do not enable new execution routes until the release blockers above are resolved.
