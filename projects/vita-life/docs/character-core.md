# VITA Character Core — P4 groundwork
The server module maps a trusted owned character to a fixed fictional AI persona (Elif or Arda), Turkish language and three communication profiles: Samimi, Enerjik, Sakin. Fixed safety boundaries do not vary by style. Arbitrary user text is not accepted as system instructions. This is not a provider prompt, an emotional inference engine or an actual voice/avatar integration.

The existing browser prototype shows a labeled sample sentence and speaking-style description when the user switches style in Character Studio. Existing local preference persistence remains in place. The browser copy mirrors the server catalog; before live integration, use a single versioned catalog, verify the selected voice and language, preserve clear AI disclosure and ensure safety boundaries are enforced by the actual model and action gateways.

Seven grouped pure tests passed in isolated JavaScript; all 12 inline scripts parsed. Added browser assertions for Enerjik and Sakin styles to the existing desktop/iPhone/Android viewport suite. CI pending, physical phone and actual provider output not tested. No personal data, live AI, paid calls or production deployment.
