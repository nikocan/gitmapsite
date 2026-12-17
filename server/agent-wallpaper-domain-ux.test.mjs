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
  MOBILE_COLOR_PALETTES,
  MOBILE_WALLPAPERS,
  resolveMobileWallpaper,
  normalizeMobileUi,
  evolveMobileUiFromCommand,
} from "./a2ui-catalog.mjs";
import { inferModuleSpec } from "./dot-factory.mjs";
import {
  TOOL_CATEGORIES,
  READY_TOOLS_CATALOG,
  inferToolVisual,
} from "./agent-tools-catalog.mjs";
import { renderPersonalAgentMobileAppHtml } from "./personal-agent-mobile-app.mjs";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
const serverPath = fileURLToPath(new URL("server.mjs", import.meta.url));
const read = (rel) => readFileSync(join(rootDir, rel), "utf8");

test("MOBILE_WALLPAPERS preserves Midnight Blue & Warm Orange flagship and 6 color palettes contract", () => {
  assert.equal(MOBILE_WALLPAPERS.length, 7);
  assert.equal(MOBILE_WALLPAPERS[0].id, "gece-turuncu");
  assert.equal(MOBILE_COLOR_PALETTES.length, 6);

  for (const wp of MOBILE_WALLPAPERS) {
    assert.ok(wp.id && wp.name && wp.subtitle && wp.darkBg && wp.lightBg && wp.previewBg, `wallpaper missing fields: ${wp.id}`);
    assert.ok(Array.isArray(wp.swatches) && wp.swatches.length >= 3, `wallpaper ${wp.id} must have >= 3 swatches`);
  }

  assert.equal(resolveMobileWallpaper({}).id, "gece-turuncu");
  assert.equal(resolveMobileWallpaper({ category: "saglik" }).id, "saglik-yasam");
  assert.equal(resolveMobileWallpaper({ wallpaper: "apple-gece" }).id, "apple-gece");

  const uiDefault = normalizeMobileUi({});
  assert.equal(uiDefault.wallpaper, "gece-turuncu");
  assert.equal(uiDefault.platformStyle, "apple");

  const uiHealth = normalizeMobileUi({}, { category: "saglik", goal: "Günlük su ve ilaç hatırlatıcısı" });
  assert.equal(uiHealth.wallpaper, "saglik-yasam");

  const ev1 = evolveMobileUiFromCommand(uiDefault, "gece mavisi ve sıcak turuncu yap");
  assert.equal(ev1.mobileUi.wallpaper, "gece-turuncu");

  const ev2 = evolveMobileUiFromCommand(uiDefault, "android material 3 ve sağlık duvar kağıdı yap");
  assert.equal(ev2.mobileUi.platformStyle, "android");
  assert.equal(ev2.mobileUi.wallpaper, "saglik-yasam");

  const ev3 = evolveMobileUiFromCommand(ev2.mobileUi, "apple ios tarzı olsun");
  assert.equal(ev3.mobileUi.platformStyle, "apple");
});

test("inferToolVisual and inferModuleSpec assign domain-matched icons across Health, Sport, Finance, and CRM", () => {
  assert.equal(TOOL_CATEGORIES.length, 10);
  assert.equal(READY_TOOLS_CATALOG.length, 148);

  const healthIcons = new Set(["droplet", "pill", "moon", "pulse", "nutrition", "stethoscope", "mind", "heart", "runner"]);
  const sportIcons = new Set(["runner", "dumbbell", "flame", "nutrition", "gamepad"]);

  const healthTools = READY_TOOLS_CATALOG.filter((t) => t.category === "saglik");
  const sportTools = READY_TOOLS_CATALOG.filter((t) => t.category === "spor");
  assert.ok(healthTools.length >= 10);
  assert.ok(sportTools.length >= 10);

  for (const t of healthTools) {
    assert.ok(healthIcons.has(t.icon), `expected health semantic icon for ${t.title}, got ${t.icon}`);
  }
  for (const t of sportTools) {
    assert.ok(sportIcons.has(t.icon), `expected sport semantic icon for ${t.title}, got ${t.icon}`);
  }

  assert.equal(inferToolVisual("su-tuketimi", "Günlük Su Tüketimi", "saglik").icon, "droplet");
  assert.equal(inferModuleSpec("Günlük Su Takibi").icon, "droplet");
  assert.equal(inferModuleSpec("İlaç Hatırlatıcı").icon, "pill");
  assert.equal(inferModuleSpec("Uyku Düzeni Takibi").icon, "moon");
  assert.equal(inferModuleSpec("Tansiyon ve Nabız Günlüğü").icon, "pulse");
  assert.equal(inferModuleSpec("Haftalık Antrenman Planı").icon, "dumbbell");
  assert.equal(inferModuleSpec("Müşteri CRM Takibi").icon, "users");
});

test("HTTP layout/mobile-ui APIs and standalone HTML shell persist wallpaper and platformStyle", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-wp-"));
  const env = {
    ...process.env, PORT: "0", DB_PATH: join(dir, "db"),
    ADMIN_EMAIL: "admin@example.test", SECRET: randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", CORE_FIRST_SCAN_MS: "3600000", FLEET_FIRST_MS: "3600000",
  };
  execFileSync(process.execPath, [serverPath, "create-admin"], { env, encoding: "utf8" });
  const child = spawn(process.execPath, [serverPath], { env, stdio: ["ignore", "pipe", "inherit"] });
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
  assert.equal(cat.mobileWallpapers.length, 7);
  assert.equal(cat.mobileWallpapers[0].id, "gece-turuncu");

  const tok = (await req("POST", "auth/register", { email: "wpuser@example.test", password: randomBytes(12).toString("hex") })).token;
  const created = await req("POST", "dot-factory/agents", {
    name: "Vital Sağlık Asistanı",
    goal: "Günlük su takibi ve ilaç hatırlatması",
    category: "saglik",
    mobileUi: { wallpaper: "gece-turuncu", platformStyle: "apple" },
  }, tok);
  assert.equal(created.status, 200);
  const agId = created.agent.id;

  const uiPatch = await req("PATCH", `dot-factory/agents/${agId}/mobile-ui`, {
    wallpaper: "apple-gece",
    platformStyle: "android",
  }, tok);
  assert.equal(uiPatch.status, 200);
  assert.equal(uiPatch.mobileUi.wallpaper, "apple-gece");
  assert.equal(uiPatch.mobileUi.platformStyle, "android");

  const layPatch = await req("PATCH", `dot-factory/mobile/${agId}/layout`, {
    wallpaper: "saglik-yasam",
    platformStyle: "apple",
    surfaceTheme: "light",
  }, tok);
  assert.equal(layPatch.status, 200);
  assert.equal(layPatch.home.agent.wallpaper, "saglik-yasam");
  assert.equal(layPatch.home.agent.platformStyle, "apple");
  assert.equal(layPatch.home.agent.surfaceTheme, "light");

  const html = renderPersonalAgentMobileAppHtml({
    agent: { id: agId, name: "Vital Sağlık Asistanı", category: "saglik" },
    mobileUi: layPatch.home.agent,
    initialData: layPatch.home,
  });
  assert.match(html, /data-wallpaper="saglik-yasam"/);
  assert.match(html, /data-platform-style="apple"/);
  assert.match(html, /openWallpaperModal/);
  assert.match(html, /progress\.os-ring/);
  assert.match(html, /scrollsnapchanging/);
  assert.match(html, /buildDomainHero/);
});

test("v9.15.0 CSS rules keep zero >=2px start/left borders and expose all new UI assets", () => {
  const sbCss = read("spectrum/agent-os/springboard.css");
  const apsCss = read("spectrum/agent-phone-studio.css");
  const dfCss = read("spectrum/dot-factory.css");
  const indexHtml = read("index.html");

  assert.match(indexHtml, /const VERSION="9\.(?:1[5-9]|[2-9]\d)\.\d+";/);
  assert.match(indexHtml, /\{v:"9\.15\.0",date:"2026-12-17",/);

  for (const [name, css] of [["springboard.css", sbCss], ["agent-phone-studio.css", apsCss], ["dot-factory.css", dfCss]]) {
    assert.doesNotMatch(css, /border-(?:left|inline-start)\s*:\s*(?:[2-9]|\d{2,})px/i, `${name} must avoid >=2px left/start border`);
  }
  assert.match(sbCss, /html\[data-wallpaper="gece-turuncu"\]/);
  assert.match(sbCss, /--sb-pan/);
  assert.match(apsCss, /\.aps-wp-carousel/);
  assert.match(apsCss, /progress\.gm-health-ring/);
});
