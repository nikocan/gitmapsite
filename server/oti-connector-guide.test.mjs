import test from "node:test";
import assert from "node:assert/strict";
import { buildOtiConnectorGuide } from "./fleet-bridge.mjs";

test("Oti rehberi V2 imzasını, kimlik başlığını ve zaman birimini gösterir", () => {
  const g = buildOtiConnectorGuide({ siteUrl: "https://oti.invalid/", hubOrigin: "https://hub.invalid/" });
  assert.equal(g.directEndpoint, "https://oti.invalid/api/public/gitmapp-bridge");
  for (const header of ["X-Gitmapp-Agent-Id", "X-Gitmapp-Timestamp", "X-Gitmapp-Signature-V2"]) {
    assert.ok(g.webhookSpec.includes(header) && g.snippet.includes(header));
  }
  for (const term of ["±300", "Unix saniyesi", "ham UTF-8 JSON", "gitmapp-bridge-v1",
    "GITMAPP_BRIDGE_SECRET", "X-Gitmapp-Signature tek başına geçersizdir"]) {
    assert.ok(g.snippet.includes(term), term);
  }
});

test("Oti rehberi mevcut işi ve ayrı teslim / işlem durumlarını tarif eder", () => {
  const g = buildOtiConnectorGuide({ hubOrigin: "https://hub.invalid/" });
  assert.equal(g.pollEndpoint, "https://hub.invalid/api/fleet/bridge/poll");
  assert.equal(g.replyEndpoint, "https://hub.invalid/api/fleet/bridge/reply");
  for (const term of ["GITMAPP_AGENT_URL=https://hub.invalid", "GITMAPP_FLEET_TOKEN",
    "merkez.komut=on", "izle.sinyal=on", "jobs/gitmapp-signal", "messageId", "orderId",
    "'hata'", "ok=true", "salt okunur"]) assert.ok(g.snippet.includes(term), term);
  assert.doesNotMatch(g.snippet, /executeOtiApprovedOrder|setInterval|GITMAPP_HUB=|GITMAPP_FLEET_TOKEN=/);
});
