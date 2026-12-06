// Local cold-context comparison. This does not measure a production CDN or mobile hardware.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const candidate = fileURLToPath(new URL("../../", import.meta.url));
const baseline = process.env.SPECTRUM_BASELINE;
const vendor = process.env.GIT8_CDN_DIR;
if (!baseline || !vendor) throw new Error("SPECTRUM_BASELINE and GIT8_CDN_DIR are required");
const output = path.join(candidate, "validation/spectrum"); fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.GIT8_CHROMIUM, args: ["--no-sandbox"] });
const samples = [];
try {
  for (let round = 0; round < 5; round++) for (const [name, root] of [["baseline", baseline], ["candidate", candidate]]) {
    const version = fs.readFileSync(path.join(root, "index.html"), "utf8").match(/const VERSION="([^"]+)"/)[1];
    const fixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8").replace('const version="6.28.0"', `const version="${version}"`);
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
    let rawLocalBytes = 0, localRequests = 0;
    await context.addInitScript(() => {
      window.longTasks = [];
      new PerformanceObserver(list => window.longTasks.push(...list.getEntries().map(entry => entry.duration))).observe({ type: "longtask", buffered: true });
    });
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.hostname === "unpkg.com") { const file = path.join(vendor, path.basename(url.pathname)); rawLocalBytes += fs.statSync(file).size; localRequests++; return route.fulfill({ path: file }); }
      if (url.origin !== "http://127.0.0.1:8791") return route.abort();
      if (url.pathname === "/config.js") { rawLocalBytes += Buffer.byteLength(fixture); localRequests++; return route.fulfill({ contentType: "application/javascript", body: fixture }); }
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
      if (!file.startsWith(root) || url.pathname === "/sw.js" || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return route.fulfill({ status: 404, body: "" });
      rawLocalBytes += fs.statSync(file).size; localRequests++; return route.fulfill({ path: file });
    });
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:8791/#sablonlar", { waitUntil: "domcontentloaded" });
    await page.getByRole("searchbox", { name: "Şablon ara" }).waitFor();
    await page.getByRole("searchbox", { name: "Şablon ara" }).fill("Mihenk");
    await page.getByRole("button", { name: /Mihenk Mimarlık.*Ayrıntılar/ }).waitFor();
    const metrics = await page.evaluate(() => ({ readyAndFilterMs: performance.now(), domContentLoadedMs: performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd, longTaskCount: window.longTasks.length, maxLongTaskMs: Math.max(0, ...window.longTasks) }));
    samples.push({ name, version, round, rawLocalBytes, localRequests, ...metrics });
    await context.close();
  }
} finally { await browser.close(); }
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const summary = Object.fromEntries(["baseline", "candidate"].map(name => [name, Object.fromEntries(["rawLocalBytes", "localRequests", "readyAndFilterMs", "domContentLoadedMs", "longTaskCount", "maxLongTaskMs"].map(key => [key, median(samples.filter(sample => sample.name === name).map(sample => sample[key]))]))]));
const result = { conditions: "1440x1000 Chromium, reduced motion, 5 interleaved fresh contexts per source, pinned libraries, intercepted local files, same API fixture and #sablonlar filter interaction. Raw bytes are uncompressed response file sizes, not production transfer sizes. Layout differs intentionally. Shared Cloud CPU; timings are observations, not an SLA or Lighthouse score.", summary, samples };
fs.writeFileSync(path.join(output, "performance.json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify(summary, null, 2));
