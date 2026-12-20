import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as mobileApp from "./personal-agent-mobile-app.mjs";
import * as mobileHtml from "./personal-agent-mobile-html.mjs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("personal-agent-mobile-html.mjs: split preserves exports, escaping, and shrinks main module under 2200 lines", () => {
  const appLines = read("server/personal-agent-mobile-app.mjs").split("\n").length;
  assert.ok(appLines < 2200, `personal-agent-mobile-app.mjs should be < 2200 lines, got ${appLines}`);

  for (const name of [
    "formatGmailRow",
    "injectAssistantBridgeScript",
    "renderPersonalAgentLoginHtml",
    "renderPersonalAgentMobileAppHtml",
    "renderPersonalAgentSwJs",
  ]) {
    assert.equal(typeof mobileApp[name], "function", `re-export missing: ${name}`);
    assert.equal(mobileApp[name], mobileHtml[name], `re-export mismatch: ${name}`);
  }

  assert.equal(mobileHtml.escHtml(`<script>"&'</script>`), "&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;");
  const login = mobileApp.renderPersonalAgentLoginHtml({ agentId: "a1", apiBase: "https://api.gitmapp.com", statusMsg: "Test Asistan" });
  assert.match(login, /Test Asistan/);
  assert.match(login, /agents\/a1\/app/);
  const sw = mobileApp.renderPersonalAgentSwJs("agent_1");
  assert.match(sw, /agent_1/);
});
