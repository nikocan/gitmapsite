# OpenAI Realtime WebRTC adapter — inactive
Based on the official WebRTC unified interface and Create call reference:
https://developers.openai.com/api/docs/guides/voice-webrtc
https://developers.openai.com/api/reference/resources/realtime/subresources/calls/methods/create/
https://developers.openai.com/api/docs/guides/voice-server-controls

The server-only exchange adapter sends an audio SDP offer and server-owned session configuration to the fixed Realtime calls endpoint using multipart form data. It validates the approved model, deadline and call identifier, bounds answer size, disables redirects and never automatically retries an ambiguous provider request. No key or model is configured by default. The adapter is not exposed by an HTTP route, connected to the worker, or activated.

The claim object is a trusted internal contract, not proof of authorization by itself. Before enabling: bind a durable claim to a verified session, user, quote, model, consent and exact SDP; implement single dispatch, authenticated same-origin signaling, sideband monitoring, server-enforced session deadline and usage limits, revocation, provider teardown, durable result persistence before returning the answer, and verified reconciliation of uncertain calls. The provider call ID must remain available for reconciliation even when SDP exchange fails. The client must never receive the API key or be trusted to enforce cost or safety policy. SDP can contain private network metadata; do not log it. The sample instructions are not a substitute for safety enforcement. No live API call, secret retrieval, production deployment or actual media test performed.

Syntax and disabled-mode/no-dispatch checks passed in isolated JavaScript. Seven mocked Node regression tests added; their CI execution is pending.
