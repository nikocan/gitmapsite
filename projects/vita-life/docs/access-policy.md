# VITA LIFE access contract (P0.2/P1 groundwork)
Server-only policy module: server/access-policy.mjs. The caller must derive session from a verified authentication token or server-side session lookup, then load the matching profile, resource and grants from a trusted database. Never construct these objects from client-supplied claims. The policy is not a token verifier, database, production endpoint, age verification service, or payment authorization.

Each request supplies an allowlisted action and server time. The policy fails closed for invalid/expired/revoked sessions, inactive or mismatched profiles, missing adult eligibility, cross-tenant/owner resources and invalid consent. Export/delete/revoke remain possible for an active authenticated profile regardless of adult eligibility. Account deletion/export handlers still require identity re-verification, safeguards and correct resource scope. Deleted/disabled accounts need a separate verified recovery/privacy request channel.

Separate consent scopes: memory.personal, microphone.live, camera.share, location.share, motion.training, connector.read, connector.write. A grant for one scope cannot authorize another. Only one current trusted grant per scope, user and tenant; old, revoked, expired or ambiguous grants deny. A camera permission is not training permission. Camera sharing and external writes also need per-action confirmation when appropriate. Consent does not replace provider authorization or budget reservation.

## Before production
- Implement actual authentication and server-side session validation, protected database migrations and tenant isolation.
- Enforce consent and resource ownership within the same trusted transaction or equivalent atomic mechanism; handle revocation during active calls.
- Add request size/rate controls, audit without private payloads, durable atomic budget reservation, identity re-verification for deletion/export, user-controlled data export/delete and privacy review.
- Keep all providers disabled until configured, authorized and independently tested. Do not expose the local World Vision dev server.
- Test against real database/auth and concurrent operations. The eight grouped pure-policy tests were executed in an isolated JavaScript evaluator; Node CI and actual integrations remain pending.
