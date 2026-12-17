import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

function loadChrome() {
  const ctx = { window: {} };
  vm.runInNewContext(read("spectrum/antigravity-chrome.js"), ctx, {
    filename: "spectrum/antigravity-chrome.js"
  });
  return ctx.window.GitmappAntigravityChrome;
}

test("relativeTimeShort formats Turkish short relative labels cleanly", () => {
  const { relativeTimeShort } = loadChrome();
  const now = 1_765_900_000_000;
  assert.equal(relativeTimeShort(now - 20_000, now), "şimdi");
  assert.equal(relativeTimeShort(now - 5 * 60_000, now), "5 dk");
  assert.equal(relativeTimeShort(now - 3 * 3600_000, now), "3 sa");
  assert.equal(relativeTimeShort(now - 2 * 86_400_000, now), "2 g");
  assert.equal(relativeTimeShort(now - 14 * 86_400_000, now), "2 hf");
  assert.equal(relativeTimeShort(null, now), "");
  assert.equal(relativeTimeShort(0, now), "");
});

test("normalizeErrorCopy collapses double period typos while keeping ellipses", () => {
  const { normalizeErrorCopy } = loadChrome();
  assert.equal(normalizeErrorCopy("Bu işlem için 3 kredi gerekiyor.."), "Bu işlem için 3 kredi gerekiyor.");
  assert.equal(normalizeErrorCopy("Kredi yetersiz.. Hesabım'a git."), "Kredi yetersiz. Hesabım'a git.");
  assert.equal(normalizeErrorCopy("Bekleniyor..."), "Bekleniyor...");
  assert.equal(normalizeErrorCopy("Sürüyor…"), "Sürüyor…");
});

test("organizeThreads preserves flat default, separates pins, filters archived/unread/running, and groups projects", () => {
  const { organizeThreads } = loadChrome();
  const now = 1_765_900_000_000;
  const rows = [
    { key: "s1", title: "Zebra Site", repo: "nikocan/site-a", at: now - 10_000, u: now - 5_000, unread: true },
    { key: "s2", title: "Alfa Api", status: "running", at: now - 30_000, u: now - 2_000, isChat: true },
    { key: "s3", title: "Beta E-Ticaret", repo: "nikocan/site-a", at: now - 60_000 },
    { key: "s4", title: "Arşivlenmiş", at: now - 90_000 }
  ];

  const keys = (xs) => Array.from(xs, (x) => x.key);

  // Default flat preservation
  const def = organizeThreads(rows, {});
  assert.equal(def.pinned.length, 0);
  assert.equal(def.groups.length, 1);
  assert.equal(def.groups[0].items.length, 4);
  assert.deepEqual(keys(def.groups[0].items), ["s1", "s2", "s3", "s4"]);

  // Pins + archived exclusion
  const org = organizeThreads(rows, { pinnedKeys: ["s1"], archivedKeys: ["s4"], groupBy: "project" });
  assert.deepEqual(keys(org.pinned), ["s1"]);
  assert.equal(org.counts.archived, 1);
  assert.equal(org.counts.unread, 1);
  assert.equal(org.counts.running, 1);
  assert.equal(org.groups.length, 2);
  assert.ok(!org.groups.flatMap((g) => Array.from(g.items)).some((x) => x.key === "s1" || x.key === "s4"));

  // Filter unread / running / archived
  assert.deepEqual(keys(organizeThreads(rows, { archivedKeys: ["s4"], show: "unread" }).groups[0].items), ["s1"]);
  assert.deepEqual(keys(organizeThreads(rows, { archivedKeys: ["s4"], show: "running" }).groups[0].items), ["s2"]);
  assert.deepEqual(keys(organizeThreads(rows, { archivedKeys: ["s4"], show: "archived" }).groups[0].items), ["s4"]);

  // Sort by name Turkish collation
  const byName = organizeThreads(rows, { sortBy: "name", archivedKeys: ["s4"] });
  assert.deepEqual(keys(byName.groups[0].items), ["s2", "s3", "s1"]);
});

test("buildFeedbackPayload validates and structures feedback events", () => {
  const { buildFeedbackPayload } = loadChrome();
  assert.equal(buildFeedbackPayload({ category: "bug", message: "   " }), null);
  const p = buildFeedbackPayload({
    category: "trust",
    message: "Onay düğmesi   çok net.",
    view: "studio",
    appTitle: "Mağaza",
    sessionId: "sid-1",
    width: 1440
  });
  assert.equal(p.type, "feedback");
  assert.equal(p.category, "studio");
  assert.equal(p.query, "[Güven ve gizlilik] Onay düğmesi çok net.");
  assert.equal(p.meta.fbType, "trust");
  assert.equal(p.meta.appTitle, "Mağaza");
});

test("chrome craft satisfies design constitution, native dialog, and gesture HUD contracts", () => {
  const html = read("index.html");
  const craftCss = read("spectrum/antigravity-craft.css");
  const chromeJs = read("spectrum/antigravity-chrome.js");
  const dotJs = read("spectrum/dot.js");
  const gestureCss = read("spectrum/touch-gestures.css");

  const verMatch = html.match(/const VERSION="(\d+)\.(\d+)\.(\d+)";/);
  assert.ok(verMatch, "index.html must define semver VERSION");
  const [, maj, min] = verMatch.map(Number);
  assert.ok(maj > 9 || (maj === 9 && min >= 14), `index.html VERSION must be >= 9.14.0 (found: ${verMatch[1]}.${verMatch[2]}.${verMatch[3]})`);
  assert.match(html, /\{v:"9\.14\.0",date:"2026-12-17",/, "CHANGELOG must include 9.14.0");
  assert.match(html, /\{v:"9\.10\.0",date:"2026-12-17",/, "CHANGELOG must include 9.10.0");
  assert.doesNotMatch(craftCss, /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/, "zero >=2px left border rule in antigravity-craft.css");
  assert.doesNotMatch(read("spectrum/dot-aurora.css"), /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/, "zero >=2px left border rule in dot-aurora.css");
  assert.doesNotMatch(read("spectrum/admin-command-studio.css"), /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px/, "zero >=2px left border rule in admin-command-studio.css");
  assert.match(chromeJs, /<dialog\b/, "FeedbackDialog must use native <dialog>");
  assert.match(chromeJs, /showModal\b/, "FeedbackDialog must invoke showModal()");
  assert.match(chromeJs, /closedby=/, "FeedbackDialog must set closedby attribute");
  assert.match(html, /<(\$\{)?OtiNightVeil\b/, "index.html shell must mount OtiNightVeil");
  assert.match(dotJs, /OtiNightVeil/, "dot.js panel must mount OtiNightVeil");
  assert.match(gestureCss, /\.gm-gesture-hud[\s\S]*bottom:/, "gesture HUD must anchor at bottom");
  assert.doesNotMatch(gestureCss, /\.gm-gesture-hud[\s\S]*top:calc\(54px/, "gesture HUD must not overlap 54px top header");
});

test("OtiNightVeil and LiveVoiceDock accept customizable palette and hex accent", () => {
  const ctx = { window: {} };
  vm.runInNewContext(read("spectrum/dot-aurora.js"), ctx, { filename: "spectrum/dot-aurora.js" });
  vm.runInNewContext(read("spectrum/antigravity-chrome.js"), ctx, { filename: "spectrum/antigravity-chrome.js" });
  const h = (strings, ...vals) => ({ strings, vals });
  const fakeReact = { useState: (i) => [i, () => {}], useEffect: () => {}, useRef: () => ({ current: null }) };
  const ui = ctx.window.GitmappAntigravityChrome.create({ React: fakeReact, html: h, Icon: () => null, api: async () => ({}) });

  const veil = ui.OtiNightVeil({ active: true, mood: "speaking", scope: "panel", palette: "turkuaz" });
  const veilStyle = veil.vals.find((v) => v && typeof v === "object" && "--oti-azure" in v);
  assert.equal(veilStyle["--oti-azure"], "#00a39c");

  const dock = ui.LiveVoiceDock({ active: true, state: "speaking", accent: "#ea7c38" });
  const dockStyle = dock.vals.find((v) => v && typeof v === "object" && "--voice-accent" in v);
  assert.equal(dockStyle["--voice-accent"], "#ea7c38");
});
