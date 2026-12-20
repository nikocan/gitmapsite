import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("v9.52.11 static invariants: module sizes, graceful shutdown, VERSION, and unref'd setIntervals", () => {
  const indexHtml = read("index.html");
  assert.match(indexHtml, /const VERSION="9\.(?:52\.(?:1[3-9]|[2-9]\d)|5[3-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(indexHtml, /\{v:"9\.52\.13",date:"2026-12-20",items:\[/);

  const serverSrc = read("server/server.mjs");
  const serverLines = serverSrc.split("\n").length;
  assert.ok(serverLines < 4200, `server.mjs should be < 4200 lines, got ${serverLines}`);
  assert.match(serverSrc, /process\.once\("SIGTERM", gracefulShutdown\)/);
  assert.match(serverSrc, /process\.once\("SIGINT", gracefulShutdown\)/);
  assert.match(serverSrc, /bgTasks\.closeAll\(\)/);

  const mobileLines = read("server/personal-agent-mobile-app.mjs").split("\n").length;
  assert.ok(mobileLines < 2200, `personal-agent-mobile-app.mjs should be < 2200 lines, got ${mobileLines}`);

  const mjsFiles = readdirSync(new URL(".", import.meta.url)).filter((f) => f.endsWith(".mjs") && !f.endsWith(".test.mjs"));
  for (const f of mjsFiles) {
    const src = read("server/" + f);
    const lines = src.split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (!lines[i].includes("setInterval(")) continue;
      const windowTxt = lines.slice(i, i + 7).join("\n");
      assert.match(windowTxt, /\.unref/, `server/${f}:${i + 1} setInterval must call .unref()`);
    }
  }
});
