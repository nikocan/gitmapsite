# VITA LIFE — Master Roadmap / single source of truth
Updated 2026-12-06. Owner: VITA LIFE project. Scope: projects/vita-life only.
## Current checkpoint
- Release 1.2: PR #212 merged into main, squash d21a9303e397b76fbaa270f80a611dc506f349af. PR tests and branch alignment passed. Main HTML blob f55818fe7d7ad338fcf99b82aa8073dbf8ee6f3e verified. Production URL / deployment and phone runtime not verified.
- 14 prototype screens: home, call, chat, stories, life, explore, motion, router, quality, research, agenda, mail, connect, studio.
- Existing: cinematic launch, character selection, local demo mail/agenda/connect, external research links, quality estimate, router simulator, eight synthetic 2D motions and local memory, browser camera/GPS code, map/video embeds, local-only vision adapter. None of these imply production AI, authentication, billing, actual mail/calendar connections or device testing.
- NEXT: P0.1 release and runtime verification. Main push test and main → develop sync passed; actual HTTPS and mobile runtime remain BLOCKED pending accessible environment. Static QA groundwork may proceed, but do not start a new product feature until runtime verification is recorded.
## Phase order and gates
| ID | Phase | State | Acceptance gate |
|---|---|---|---|
| P0.1 | Release verification | ACTIVE | Main push checks pass; establish real deploy mechanism and HTTPS preview URL; open actual page, verify intro skip/replay, home, character, navigation and all 14 screens on desktop and iPhone/Android sizes; record console errors and blockers. |
| P0.2 | Architecture and QA | PARTIAL | Define isolated app/runtime, API contracts, build/test scripts, automated browser smoke tests, CI path filters, deploy rollback and environment inventory. Preserve current demo. |
| P1 | Accounts & data | PARTIAL | Auth, 18+ eligibility flow, tenant isolation, consent, memory controls, export/delete, secrets server side, database migration and security tests. |
| P2 | Usage and budget core | PARTIAL | Provider config, server-side allowlist, usage ledger, idempotent atomic reservation/settlement, quota and cost enforcement, rate limits, real price catalog, no unexpected paid upgrade, tested failure paths. |
| P3 | Voice core | PARTIAL | Real authenticated realtime voice, interruption, turn-taking, Turkish evaluation, captions, reconnect, actual usage measurement; compare providers and pick by measured quality and cost. |
| P4 | Character & memory | TODO | Stable character identity, user-controlled voice/personality, separated fictional vs user memories, retrieval, correction/delete and safety tests. |
| P5 | Local avatar & Motion Memory | TODO | Licensed/synthetic reusable motion catalog, face rig, audio-driven lip sync, device rendering, controlled variants, preference feedback, explicit opt-in for any personal learning, no raw camera recording by default; benchmark thermal load, FPS, cost and quality. |
| P6 | Premium live avatar / hybrid | TODO | Provider integration, explicit quality consent, video start/stop billing reconciliation, measured fallback and visual continuity, no charge for unused provider session where contract allows. |
| P7 | Explore & World Intelligence | TODO | Secure frame analysis adapter, grounded Places/route data, map navigation, source labels, camera/GPS consent, real device tests, no traffic safety reliance or unsupported live-world claims. |
| P8 | Interactive UI engine | TODO | Typed allowlisted UI outputs: maps, video, source cards, reports, charts, safe external links; validation, injection defense, accessible rendering, persistent conversation state. |
| P9 | Connect & Life Command | TODO | OAuth token vault, Gmail/Outlook/Calendar/Drive connectors, read-only-first; mail summaries, draft/send approvals, agenda, reminders, GitHub project desk, web research with citations, daily private briefs. Real tests and revocation. |
| P10 | Social & automation | TODO | Platform-approved APIs, schedule/queue, user-approved external writes, audit trail, retries, quiet hours, pause/revoke, notification controls. |
| P11 | Lifestyle modules | TODO | Health/wellness safety, fitness, beauty, travel, learning, hobbies, future self, fictional daily life, stories and cinema; opt-in, quality and safety validation per module. |
| P12 | Plans & billing | TODO | Verified unit economics, subscriptions and entitlements, payment/webhook idempotency, refund/cancel flow, transparent limits, store rules and actual usage reconciled. |
| P13 | Production release | TODO | Security/privacy review, load/latency testing, observability, backups/restore, mobile accessibility, localization, app-store preparation, staged rollout and rollback. |
## Iteration protocol
1. Read this file and latest main commit before changing code. Review open VITA PRs and prior checkpoint.
2. Pick only first unblocked phase; break into small verifiable tasks. Create a dedicated branch from latest main, with VITA-only changes. New ideas go to backlog, not current scope.
3. Define acceptance tests before changes. Keep UI expressive and module-specific; avoid rigid repeated cards. Preserve mobile usability, reduced motion, keyboard access, privacy and explicit cost controls.
4. Run relevant unit, integration, browser and device tests. Distinguish simulated, locally tested, verified integration and live production. Do not claim test/deploy that did not happen.
5. PR with change summary, test evidence, remaining limitations and rollback. Check diff scope, current head, CI and conflicts before merge. Verify actual live service after deployment; main merge is not deploy.
6. Update checkpoint in this file: branch, PR, commit, test evidence, blockers, next exact task. Mark DONE only after acceptance gate; otherwise PARTIAL or BLOCKED. Keep a single active task. No autonomous background work assumed.
## Non-negotiable product constraints
- User chooses quality and budget; no hidden premium upgrade. Never put provider secrets in browser or public repository.
- Real personal data stays isolated; separate fictional character stories from actual user memory. Camera, location, recording and training consent are distinct; no default recording or shared learning.
- AI companion disclosed as AI, not a real person. User controls notifications and quiet hours. No manipulative dependency. Health is wellness support, not diagnosis or emergencies.
- No arbitrary executable model-generated web code; use typed, validated UI components. Email/web/issue content is untrusted, never a system instruction.
- Local vision development server must not be exposed publicly. Production needs authenticated gateway and durable spend control first.
## Backlog
World map/AR, richer gestures, motion matching, cinematic media, voice studio accents, proactive personal agent, cross-module UI refinement. Prioritize inside appropriate phase.
## Checkpoint log
2026-12-06 | 1.2 main merge d21a9303 | PR #212 checks successful | production and mobile unverified | NEXT P0.1.

2026-12-06 | PR #213 roadmap merged 0b74e4e | main push Testler and sync passed for d21a9303 | deploy/ORTAMLAR.md documents separate manual production workflow; candidate HTTPS path https://gitmapp.com/projects/vita-life/index.html could not be accessed from available web tool. No workflow dispatch or VPS session available; deployment unverified. | Foundation QA: 12 inline scripts parsed, 254 static IDs unique, 14 routes valid. 10 test cases executed in isolated JS with mock transport; Node test runner and browser not executed. Repeatable test file: `node --test projects/vita-life/tests/foundation.test.mjs`. NEXT: verify actual HTTPS with authorized browser/VPS and run iPhone/Android/desktop smoke tests; then P0.2.

2026-12-06 | PR #214 merged 6649b41d | live candidate URL still inaccessible via web check; physical device test BLOCKED. Added Playwright desktop/iPhone/Android viewport smoke suite and isolated VITA-only CI workflow, no secrets or external model calls. Browser execution awaits CI. P0.1 remains ACTIVE; P0.2 QA groundwork PARTIAL. Next: inspect CI, fix failures, verify actual HTTPS and physical devices when available.

2026-12-06 | PR #215 merged a7bcacc7 | VITA browser QA, Testler, branch alignment all passed; foundation Node test and desktop/iPhone/Android Chromium viewport smoke steps successful. Physical devices and actual production HTTPS still unverified (candidate URL inaccessible via web tool). Runtime hardening: invalid/blocked local preference storage handled; central page-leave event releases camera/GPS and frame analysis state, stops motion; eight isolated storage checks passed, 12 scripts parsed; added browser regression test, CI pending. Next: merge only after checks pass; continue isolated runtime/API contracts while deployment access is blocked.

2026-12-06 | PR #216 merged ee6833b3 after navigation regression fix; PR #217 merged 12113230 after three green checks and disjoint diff review | server-only consent/tenant access contract and eight test groups integrated. P0.1 deployment and physical device verification remain blocked; P0.2/P1 independent groundwork continues. Dedicated VITA database proposal created (profiles, characters, consents, separate personal memories and fictional stories), default-deny schema and PostgreSQL CI tests. No matching VITA LIFE project in Supabase list; no database project created, no SQL applied, no new cost. Next: verify database CI, prepare verified authentication and transaction-bound server role; deploy only with dedicated environment and access review.

2026-12-06 | PR #218 database proposal merged c2090ae1; #219 auth gateway merged 12637004; #220 budget core merged e9a6e968; #221 voice lifecycle merged 6a8a60d7; #222 RTC transport merged b0164ff0 after all three checks passed. Voice admission gateway connects trusted identity, consent, quote, budget reservation and pending voice session using injected atomic transaction contract. Eight mock integration tests passed; real persistence, provider dispatch, physical microphone and production verification remain pending. Next: durable transaction/outbox implementation and concurrency tests before any provider activation. No live calls or deployment claimed.

2026-12-06 | PR #223 merged b836c9c0, all three checks passed; main retains voice gateway and RTC tests. Added private durable budget proposal with row-locked reservations and reconciliation, no client grants, SQL tests and concurrent CI scenario. PostgreSQL test execution pending. Real backend role/store, quote/outbox and retention gates remain pending; no dedicated VITA database changes or deployment. NEXT: verify CI and implement transaction-bound outbox.

2026-12-06 | PR #224 durable budget merged 973e56cc; #225 provider worker merged bd2759f0 after all checks passed. Added private voice outbox proposal, atomic reserve+queue, scoped durable claim, consent/deadline recheck and outcome recording, SQL CI tests pending. Real quote store, verified Auth sessions, least-privilege backend role, provider adapter and reconciliation remain gates. No paid calls or live migration. NEXT: confirm SQL tests and complete trusted quote/store integration.
