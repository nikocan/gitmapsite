import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  AGENT_ATMOSPHERES,
  MOBILE_COLOR_PALETTES,
  MOBILE_UI_TEMPLATES,
  AGENT_FRONTIER_SHOWCASE,
  AGENT_PROGRESSION_TRACKS,
  findFrontierAgent,
  buildFrontierAgentPayload
} from "./a2ui-catalog.mjs";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
const server = fileURLToPath(new URL("server.mjs", import.meta.url));
const read = (rel) => readFileSync(join(rootDir, rel), "utf8");

test("AGENT_FRONTIER_SHOWCASE and AGENT_PROGRESSION_TRACKS export valid mobile showcase contracts", () => {
  const validAtmos = new Set(AGENT_ATMOSPHERES.map((a) => a.id));
  const validPalettes = new Set(MOBILE_COLOR_PALETTES.map((p) => p.id));
  const validTemplates = new Set(MOBILE_UI_TEMPLATES.map((t) => t.id));

  assert.equal(AGENT_FRONTIER_SHOWCASE.length, 6);
  const seenIds = new Set();
  for (const item of AGENT_FRONTIER_SHOWCASE) {
    assert.ok(item.id && !seenIds.has(item.id), `duplicate or empty frontier id: ${item.id}`);
    seenIds.add(item.id);
    assert.ok(item.name && item.roleTitle && item.tagline && item.boundaryNote);
    assert.ok(validAtmos.has(item.atmosphere), `${item.id} invalid atmosphere: ${item.atmosphere}`);
    assert.ok(validPalettes.has(item.colorPalette), `${item.id} invalid colorPalette: ${item.colorPalette}`);
    assert.ok(validTemplates.has(item.templateId), `${item.id} invalid templateId: ${item.templateId}`);
    assert.ok(Array.isArray(item.springboardApps) && item.springboardApps.length >= 4, `${item.id} needs >=4 springboardApps`);
    assert.ok(Array.isArray(item.starterModules) && item.starterModules.length >= 1, `${item.id} needs >=1 starterModule`);
    assert.equal(item.chainDemo?.length, 3, `${item.id} needs 3 chainDemo steps`);
    assert.ok(Array.isArray(item.progressionPrompts) && item.progressionPrompts.length >= 3, `${item.id} needs >=3 progressionPrompts`);
    assert.ok(Array.isArray(item.demoCards) && item.demoCards.length >= 1, `${item.id} needs >=1 demoCard`);
  }

  assert.equal(AGENT_PROGRESSION_TRACKS.length, 4);
  assert.deepEqual(AGENT_PROGRESSION_TRACKS.map((t) => t.step), ["1", "2", "3", "4"]);
  for (const tr of AGENT_PROGRESSION_TRACKS) {
    assert.ok(tr.id && tr.title && tr.summary && tr.examplePrompt);
  }

  assert.equal(findFrontierAgent("nonexistent"), null);
  const payload = buildFrontierAgentPayload("frontier-crm-saha");
  assert.ok(payload);
  assert.equal(payload.frontierId, "frontier-crm-saha");
  assert.equal(payload.mobileUi.templateId, "saha-hizli");
  assert.equal(payload.mobileUi.colorPalette, "okyanus");
  assert.equal(payload.mobileUi.surfaceTheme, "dark");
  assert.ok(payload.starterModules.length >= 2);
});

test("dot-factory HTTP API exposes frontier showcase & creates frontier agents with modules", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-frontier-"));
  const env = {
    ...process.env, PORT: "0", DB_PATH: join(dir, "db"),
    ADMIN_EMAIL: "admin@example.test", SECRET: randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", CORE_FIRST_SCAN_MS: "3600000", FLEET_FIRST_MS: "3600000",
  };
  execFileSync(process.execPath, [server, "create-admin"], { env, encoding: "utf8" });
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => {
    if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; }
    rmSync(dir, { recursive: true, force: true });
  });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const req = async (m, p, body, tok) => {
    const r = await fetch(`http://127.0.0.1:${port}/api/${p}`, {
      method: m,
      headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: r.status, ...(await r.json()) };
  };

  const cat = await req("GET", "dot-factory/catalog");
  assert.equal(cat.status, 200);
  assert.equal(cat.frontierShowcase.length, 6);
  assert.equal(cat.progressionTracks.length, 4);

  const u1 = (await req("POST", "auth/register", { email: "frontier1@example.test", password: randomBytes(12).toString("hex") })).token;
  const created = await req("POST", "dot-factory/agents", { frontierId: "frontier-kreator-medya" }, u1);
  assert.equal(created.status, 200);
  assert.equal(created.agent.name, "Kreatör Web & Medya Yönetmeni");
  assert.equal(created.agent.mobileUi.templateId, "orb-ses");
  assert.ok(created.agent.modules.some((m) => m.title === "İçerik Takvimi"));

  const st = await req("GET", "dot-factory/state", null, u1);
  assert.equal(st.status, 200);
  assert.equal(st.frontierShowcase.length, 6);
  assert.equal(st.progressionTracks.length, 4);
  assert.equal(st.agents.length, 1);
});

test("mobile ergonomics, Liquid Glass transitions, and rule compliance hold across studio & SpringBoard assets", () => {
  const mobileHtmlMjs = read("server/personal-agent-mobile-app.mjs") + "\n" + read("server/personal-agent-mobile-html.mjs");
  const sbCss = read("spectrum/agent-os/springboard.css");
  const sbJs = read("spectrum/agent-os/springboard.js");
  const apsJs = read("spectrum/agent-phone-studio.js");
  const apsCss = read("spectrum/agent-phone-studio.css");
  const dfJs = read("spectrum/dot-factory.js");
  const dfCss = read("spectrum/dot-factory.css");
  const am3Css = read("spectrum/agent-mobile-3d.css");
  const acmCss = read("spectrum/agent-cloud-mobile.css");
  const indexHtml = read("index.html");

  assert.match(indexHtml, /const VERSION="9\.(?:1[4-9]|[2-9]\d)\.\d+";/);
  assert.match(indexHtml, /\{v:"9\.14\.0",date:"2026-12-17",/);

  assert.match(mobileHtmlMjs, /\.pill-composer :is\(input,textarea\)\{[^}]*min-height:44px/);
  assert.doesNotMatch(mobileHtmlMjs, /id="liveMuteBtn"[^>]*min-height:36px/);
  assert.doesNotMatch(mobileHtmlMjs, /id="liveStopBtn"[^>]*min-height:36px/);

  assert.match(sbCss, /@keyframes osAuraDrift/);
  assert.match(sbCss, /@starting-style/);
  assert.match(sbCss, /allow-discrete/);
  assert.match(sbCss, /linear\(/);
  assert.match(sbCss, /\.os-recipe-card/);
  assert.match(sbCss, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(sbJs, /os-recipe-card/);
  assert.match(sbJs, /pagesEl\.addEventListener\("scroll"/);

  assert.match(apsCss, /\.gm-mob-composer :is\(input, textarea\)/);
  assert.match(apsCss, /\.gm-sb-squircle/);
  assert.match(apsCss, /\.aps-subnav/);
  assert.match(apsJs, /demoScenario/);
  assert.match(apsJs, /gm-sb-wrap/);

  assert.match(dfCss, /\.df-nav-pills/);
  assert.match(dfCss, /\.df-frontier-grid/);
  assert.match(dfCss, /dialog\.df-try-dialog/);
  assert.match(dfJs, /spawnFromFrontier/);
  assert.match(dfJs, /Sınırları Zorla/);

  for (const [name, css] of [
    ["springboard.css", sbCss],
    ["agent-phone-studio.css", apsCss],
    ["dot-factory.css", dfCss],
    ["agent-mobile-3d.css", am3Css],
    ["agent-cloud-mobile.css", acmCss]
  ]) {
    assert.doesNotMatch(css, /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/, `${name} violates <2px border rule`);
  }
});
