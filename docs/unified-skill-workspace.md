# Unified Skill Workspace — implementation contract

## Product decisions
- One planning workspace, followed by a development workspace with live preview. No mandatory Plan/Design/Build/Preview tabs.
- Users select business capabilities, not database, frontend or other technical skills. Initial analyzed capabilities selected, optional recommendations unselected.
- Add/remove/edit/undo; preserve original user ideas, analyze incrementally, merge duplicates, surface blocking dependencies in plain language. Suggestions can be customized with free text.
- Design is independent of feature count: template/layout, style, palette (including custom colors), appearance, optional original design prompt and references. Existing catalog assets preferred. Show inexpensive design preview before execution; do not require per-component design questionnaires.
- One combined approval of the current plan and preview. Changed feature/design/idea invalidates approval. Server checks ownership, budget, permissions and atomic duplicate execution prevention; never trust client-supplied policy or approval.
- After approval show feature-level progress and actual live preview together; advanced logs optional. Only verified tasks marked ready. New ideas use change plans, not a silent mutation of running snapshot.
- Visual edit: select an element, map to source, default scope selected element, optional similar/page/global scope. Preview diff, preserve working version, test and undo. No automatic production deployment.
- Preserve current Gitmapp dark/lime identity; desktop flexible panels, tablet collapsible nav, mobile stacked controls and accessible persistent action area. No mandatory technical terminology.
 
## Integration sequence
1. Pure plan validation and revision-bound approval (initial module and unit tests).
2. Inspect Studio prompt dispatch and all generation paths; implement authenticated SQLite persistence and transactional start adapter. Resolve actual preview artifacts server-side, validate catalog IDs and enforce plan ownership. Existing direct edits require explicit compatible policy; do not silently break legacy projects.
3. Unified workspace UI with real analysis, suggestions, editable ideas and draft recovery.
4. Integrate existing template/style catalog and real low-cost preview; validate contrast and responsive layouts.
5. Resolve approved capabilities to existing skill IDs/versions and use existing generation jobs. Inspect server/skills.mjs, skills/catalog.js, skills/panel.js, server/server.mjs and existing businessSkillIds. Do not duplicate skill registry. Use existing GitHub session branches.
6. Feature progress, preview, targeted visual edits and revision history.
7. Unit, API, browser and regression tests; feature flag rollout; no merge/deploy until verification.

## Acceptance
- Six selected features remain six after any design choice.
- Initial prompt does not start full generation. Pending analysis, unsaved ideas, conflicts, missing design, stale preview or approval block start.
- Server rejects unauthorized, insufficient budget, stale revision and duplicate concurrent start; server computes policy and persists approval.
- No fake progress, test results or working preview; distinguish HTML demo from real persistent multi-file app.
- Reload/device changes preserve draft; one combined approval; no forced tab navigation.
- Feature removal never silently re-adds a removed business capability.
- Visual edits preserve unrelated components and support rollback.
- Existing creation/edit/publish flows and acceptance tests remain covered.

## Current scope
The initial pure validation module is not an integrated API, persistence layer, or runtime. Its test file must be executed before claiming tests passed. UI and deployment are not part of this initial commit.
