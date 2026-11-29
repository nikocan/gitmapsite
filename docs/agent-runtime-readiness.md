# Agent runtime readiness — pilot

## Current local review — 30 November 2026

The strict skill policy has been extended across import, activation, legacy generation,
agent discovery/loading, revocation and saving. The detailed scope, test evidence and
remaining release gates are in [skill-policy-review.md](skill-policy-review.md).
These changes are prepared locally against PR #87 (`e08af0d`); they are not evidence
of a GitHub update, production deployment or a connected production evaluator.
The milestone counts below describe earlier increments and their stated environments.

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

## Provider pilot implementation
- Server route: POST /api/admin/agent/pilot (verified administrator only, requires AGENT_PROVIDER_PILOT=1 and configured AI_KEY).
- Uses the existing default model and chatWith adapter, with cost telemetry (kind agent-pilot), no cross-provider/model failover, no user-provided prompts or tools. Compatibility retries inside the existing transport may generate additional HTTP attempts.
- Fixed synthetic booking-policy fixture only: no filesystem, shell, real appointments, customer data, production writes, or external skill access.
- Daily quota: 3 pilot reservations per UTC day, persisted in SQLite; one running pilot per server process; at most 6 model decision calls and 1024 output tokens per decision request, 90-second agent loop timeout. These are request/count limits, not an enforceable monetary ceiling. Existing provider transport may retry; a cancelled HTTP request may already incur upstream cost.
- 41 local tests passed under Node 22, including five provider-fixture/quota tests. The transport in these tests is simulated. No real provider call, provider SDK integration, or HTTP authentication end-to-end test has been performed.
- Operator validation: enable the flag in a staging instance, call the administrator route with an existing authenticated session, inspect status/evidence/model/usage and the cost_events table. Never expose credentials or return raw provider errors. Disable the flag after pilot. A verified fixture is evidence of tool orchestration only, not a production-ready software agent.
- Next gate: per-project isolated worker and real multi-file build/test tools; server-side budget reservations and approved plan/ownership checks before any general-purpose user-facing execution.

## Project workspace pilot
- In-memory per-job text snapshots, scoped list/read/search/create/replace tools, exact revision hash checks, bounded files and context, case/path collision checks, change manifest, rollback. No filesystem or shell access is granted by this module.
- Initial snapshots must be selected by a trusted server after ownership checks and secret screening; path exclusions alone do not detect secrets embedded in ordinary source files. No automatic publish/export to production.
- 49 local tests passed under Node 22, including eight workspace tests; the two workspace file blob hashes match the repository. CI expanded to include the tests.
- Next: isolated worker with process-tree cleanup, controlled build/test execution, durable artifact persistence, and authenticated project binding. Do not treat the in-memory workspace as OS isolation.

## Restricted execution pilot
- Internal Docker supervisor: immutable local image ID, fixed Node test entrypoint, no shell or arbitrary model-supplied commands, no network, non-root UID, dropped capabilities, read-only root and source mount, bounded temporary space, CPU/memory/PID limits, bounded output and timeout.
- A dedicated worker host is mandatory; Docker socket access is privileged. Do not mount it into generated workloads or expose the supervisor to users. Use only trusted, reviewed images and screened project snapshots.
- Seven executor unit tests passed locally (56 total). Docker is unavailable locally; three real Docker acceptance tests are now included in CI. These must pass before claiming actual isolation.
- Cancellation/timeout removes the container by name; uncertain creation or failed cleanup returns cleanup_required and recovery identity. Durable recovery registration, worker crash reconciliation, private host staging and independent trusted tests remain required. A successful user-authored test is not release approval.
- No authenticated user API, general terminal, dependency installation, build pipeline, production worker or deployment has been enabled.

## Quality gate pilot
- Quality checks bind to baseline, candidate and versioned check suite digests. Trusted server config supplies scope and independent checks. Empty changes, out-of-scope changes, stale evidence, missing evidence and failed cleanup prevent verified export.
- Agent can repair after failed independent check; unverified edits roll back to the initial workspace snapshot. This is a pilot orchestrator, not deployment permission.
- 64 local tests passed (eight new quality tests). Prior CI run 46290997223 also passed the three actual Docker tests. New quality tests use fixture check adapters, not live model/browser/production tests.
- Remaining: connect trusted acceptance runner to the quality gate, durable verification receipts, Git revision compare-and-swap and protected publishing. Never infer real functionality from an arbitrary user-authored test.

## Version control pilot
- Internal SQLite version intents bind the authenticated project mapping, exact source ref, baseline/candidate digests and check-suite digest to a create-only review branch. GitHub adapter uses Git Data API trees and commits; existing refs are never updated. Only changed scoped files are submitted; source blob hashes, path collisions and existing executable modes are checked.
- A source ref change blocks new saves. If the ref moves after a review branch is saved, the status indicates rebase is required. Ambiguous ref creation is reconciled by reading its exact commit SHA. Revert preparation preserves unrelated changes and requires a fresh quality evaluation.
- 73 local tests passed (nine version tests). Local version source and test blob hashes matched GitHub. Prior quality CI 46291188066 passed. New tests use SQLite and simulated GitHub responses, not live remote write tests.
- Remaining: trusted persisted quality receipts and approved project binding at the API boundary; durable candidate artifacts; real isolated worker orchestration; live integration with the existing GitHub credentials and test repository; branch policy and deployment authorization. Partial snapshot verification is not evidence of whole-repository quality. No general-purpose agent API or automatic merge/deployment enabled.

## Chat workspace pilot
- Authenticated owner-only project chat routes, opt-in AGENT_CHAT_PILOT=1. Persist user messages with idempotent request IDs, cursor pagination, project deletion cascade, session status and sanitized lifecycle events. No raw tool payloads or client-supplied owner IDs.
- Mountable Studio component at studio/agent-chat.mjs; uses existing authenticated request adapter, safe text rendering, retry ID and polling. Not mounted in the main Studio because full index.html content was unavailable via the connector. Existing Studio remains unchanged.
- Message persistence only: executionEnabled=false; no assistant reply generation, automatic job scheduling, steering, or cancellation from chat yet. Do not claim this is a working coding chat. The client displays this restriction explicitly.
- 82 local tests passed (seven chat store/route and two client tests); tests use actual SQLite and simulated route/transport adapters. Browser rendering, production HTTP integration, assistant responses and worker wiring remain required.

## Design engine pilot
- Resolves template/layout, style, palette, custom colors, appearance, optional original prompt from trusted catalog metadata. Automatic defaults are supplied by the caller. Computes accessible foreground pairs for primary/secondary colors (not a full accessibility audit).
- Design analysis is revision-bound; blocking conflicts and pending analysis prevent approval. Applying design to a unified plan preserves business feature scope and invalidates prior preview and approval. Plan fingerprint includes design analysis rules.
- Preview output is a schematic data model only, not a rendered artifact. Existing template catalog mapping, actual model-based prompt analysis, persisted plan API, Studio selector UI, trusted rendered preview and visual inspector remain required. No user-facing design execution enabled.
- 91 local tests passed, including nine new design tests and updated plan approval regression. Four changed source/test blob hashes matched GitHub. Prior chat CI 46291698256 passed; latest CI must still be verified.

## Visual Studio pilot
- Trusted renderer must supply exclusive, exact source ranges for the preview artifact and snapshot. Selected-only edits support literal HTML text, hex colors, integer pixel radius and spacing. No arbitrary code or selector from the client is executed. Changes are candidates, not saves or publishing.
- Stale preview/map/snapshot, unknown target, overlapping ranges, unsupported broad scope, and malformed values fail closed. Original natural language prompt is retained but is not interpreted by a model yet. Public manifest omits file paths and source ranges.
- Mountable picker is intended only for trusted static preview DOM; it is not a bridge into an executable untrusted iframe. Real renderer/source mapping, before/after browser validation, accessible selection, Studio integration, authenticated API and durable artifacts are outstanding. Range exclusivity and safe HTML text context must be established by the trusted renderer, not asserted by a user or model.
- 99 local tests passed, including eight new visual tests. All three new source/test Git blob hashes matched the local tested files. Prior design CI 46291933391 succeeded. New CI includes the visual tests; no live browser or deployment claim.

## Skill Lab pilot
- Reuses the existing skills/skill_versions catalog. Trusted evaluator receipts bind candidate and baseline hashes, baseline/release versions, suite hash and the complete guidance manifest (name, description, category, linked design, test/check metadata, source, license and source evidence). Comparison requires at least three held-out paired cases against both the baseline and no-skill, no required/security regression, mean improvement >=3 points and candidate cost <=115% of baseline. These provisional thresholds are not statistical performance guarantees.
- AGENT_SKILL_LAB=1 gates community import, administrative activation, manual/automatic promotion, legacy routing/injection and diagnostic execution. Imported guidance starts as an inactive candidate. First activation and enrollment of an existing catalog entry compare against no skill. Body-only historical receipts are invalidated; existing catalog entries require enrollment.
- Repository sources are pinned to a full commit SHA; the source text, metadata, owner and license receive a server-signed scan ticket. Uploaded or pasted text can receive a ticket only if it matches the server-read pinned source. Source evidence is preserved through editing; a rolled-back external release does not contaminate the restored internal lineage. License guessing and the unsafe-guidance pattern filter are preliminary checks; independent license/security review remains mandatory.
- Both public catalogs and runtime selection use the same current review. Client-composed catalog text is omitted in strict mode; explicit user instructions stay in user context. Parallel design/business/capability catalogs without versioned reviews are withheld from strict generation. Legacy periodic improvement is paused until a trusted evaluator is connected.
- Agent metadata discovery and loading retain exact manifest evidence. Revocation, content changes and metadata re-review invalidate running work, verification and persisted artifact export. Legacy JSON/SSE/background generation rechecks evidence across asynchronous provider/repair boundaries. Saved job evidence is also checked during retry and restart recovery. An already-delivered stream chunk or already-issued remote write cannot be recalled; subsequent operations and stale completion are blocked.
- Rollback is transactional: restore a still-reviewed previous version, otherwise disable the skill. A corrected replacement needs a fresh evaluation. Current local verification and skipped execution gates are recorded in the linked review; earlier CI results do not cover these unpublished changes.
- Remaining: connect the trusted production license/security reviewer and held-out evaluator, complete staged catalog enrollment, verify Node 22 CI and Docker acceptance, and run authorized staging/provider checks. `record()` is an internal trusted boundary, never an HTTP/client/model assertion. No live skill promotion, merge or deployment was performed by this review.

## Integrated workflow pilot
- Internal createAgentWorkflow combines existing durable chat inbox, approved immutable job specification, leased session, scoped text workspace, reviewed skill tools, independent quality gate and create-only GitHub review branch adapter.
- Job creation and specification binding share a SQLite transaction. A verified candidate and its report are persisted in the same transaction as the fenced verified session status. Artifacts are inaccessible until the supervisor confirms cleanup; cancellation, failed checks, expired lease and changed scope cannot authorize an export.
- Seven integration-fixture tests added to CI. Previous Skill Lab CI 46303737397 succeeded. The new tests use actual SQLite, simulated model decisions, check adapters and GitHub responses. New CI outcome must be confirmed; no local execution claim for this integration.
- Internal trusted inputs (authorization, approval, budget reservation, repo binding, screened source snapshots, check suite, model, cleanup supervisor) still need real server adapters. The pilot does not reserve funds itself, schedule a worker, perform OS cleanup itself, expose a public route, or mount Studio. A dedicated worker host, trusted Docker acceptance suite, real provider calls, real GitHub test repo, secret screening, authenticated route and project deletion/recovery policies remain release gates. No deployment performed.

## Persistent model queue pilot
- AGENT_QUEUE_PILOT=1 plus configured AI_KEY and AI_MODEL enables administrator-only POST /api/admin/agent/queue, GET /api/admin/agent/queue/:id, and POST /api/admin/agent/queue/:id/cancel. A separate SQLite database at DB_PATH.agent-pilot.sqlite contains a fixed synthetic booking JSON project, never customer source files. No shell, Docker daemon, GitHub writes or publish permission is exposed.
- The server polls queued work every second, claims through the existing fenced workflow, uses the existing model gateway and records verified artifact metadata. HTTP disconnect does not cancel queued work. Queued cancellation makes no model calls; expired running leases are fenced and intentionally block replay until operator recovery.
- Three daily reservations, six decision calls per job, 1024 requested output tokens per decision, 90-second loop timeout. Reservations count failed/cancelled jobs; not a monetary spend guarantee. Intended for a single server instance; no distributed scheduling guarantee or automatic operator recovery yet.
- Six new queue tests added to CI with simulated model transport. Previous integrated-workflow CI 46303970223 succeeded. Latest CI and actual authenticated HTTP/model smoke test are pending. This fixed fixture has no OS worker, so its cleanup callback does not attest Docker cleanup. General project execution remains disabled.

## Stored project draft pilot
- Prior queue HTTP CI 46308443800 passed, including actual GitMap server and simulated upstream model transport. No paid provider call was verified.
- AGENT_PROJECT_DRAFTS=1 enables admin-and-owner-only title inspection and draft routes under /api/apps/:id/agent-drafts. Reads the current persisted apps.html, accepts an explicit title and source hash, verifies a narrow literal head-title replacement, records durable metadata and rejects stale source or conflicting request IDs. The source is unchanged; drafts become stale after an external edit and cascade on project deletion. Unsupported HTML fails closed. Maximum 50 drafts per project.
- No model call, arbitrary prompt interpretation, executable preview, general editing, apply, GitHub publish or production writes. The returned HTML is untrusted source and must not be inserted into the Studio DOM directly. Verification checks only the scoped source change, not browser behavior or whole-project functionality.
- Six new fixture tests and actual HTTP server regression coverage added to CI. Latest run remains to be verified. Next: actual model-mediated scoped changes using screened snapshots, trusted independent browser tests, artifact preview and explicit apply policy. No live deployment.
