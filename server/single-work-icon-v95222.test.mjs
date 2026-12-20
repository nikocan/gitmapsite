import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const rootDir = join(__dirname, "..");
const read = (rel) => readFileSync(join(rootDir, rel), "utf8");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg"
};
const qaChrome = process.env.GIT8_CHROMIUM || ["/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);

test("v9.52.22 static contracts: single work icon, no top running bar, 10 operation micro-icons, app-harmonized prompt buttons", () => {
  const indexHtml = read("index.html");
  const sevenWorkspace = read("spectrum/seven-workspace.js");
  const sevenTools = read("spectrum/seven-tools.js");
  const sevenStudio = read("spectrum/seven-studio.js");
  const sevenBase = read("spectrum/seven-base.css");
  const otiCss = read("spectrum/oti.css");
  const sereneCss = read("spectrum/serene-studio.css");
  const mobileCss = read("spectrum/mobile-chatgpt-shell.css");

  assert.match(indexHtml, /const VERSION="9\.(?:52\.(?:2[2-9]|[3-9]\d)|5[3-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(indexHtml, /\{v:"9\.52\.22",date:"2026-12-20",items:\[/);

  for (const asset of [
    "spectrum/seven-base.css",
    "spectrum/antigravity-flow.css",
    "spectrum/oti.css",
    "spectrum/serene-studio.css",
    "spectrum/oti-workspace.css",
    "spectrum/mobile-chatgpt-shell.css",
    "spectrum/antigravity-flow.js",
    "spectrum/seven-workspace.js",
    "spectrum/seven-tools.js",
    "spectrum/seven-studio.js"
  ]) {
    const escaped = asset.replace(/\./g, "\\.");
    assert.match(
      indexHtml,
      new RegExp(escaped + "\\?v=9\\.(?:52\\.(?:2[2-9]|[3-9]\\d)|5[3-9]\\.\\d+|[6-9]\\d\\.\\d+)"),
      `Expected ?v>=9.52.22 on ${asset}`
    );
  }

  // Top clickable running bar (flowHead / .fh) completely removed
  assert.doesNotMatch(sevenStudio, /\bflowHead\b/, "flowHead must be removed from seven-studio.js");
  assert.doesNotMatch(sevenStudio, /\bfh-main\b|\bfh-pop\b|\bsf-top-bar\b/, "fh top bar markup must be removed");
  assert.doesNotMatch(sevenBase, /\.fh-main\b|\.fh-pop\b|\.fh-list\b/, "obsolete .fh CSS must be removed from seven-base.css");

  // gm-studio-live-dock never renders while running; workspaceFlow never duplicates active run
  assert.match(sevenStudio, /!busy&&!todo\?\.running&&\(plan\|\|autoHealedNote\)/, "gm-studio-live-dock must not render while running");
  assert.match(sevenStudio, /function workspaceFlow\(\)\{\s*return null;|if\(\(busy\|\|todo\?\.running\)&&latestWork\?\.log\?\.running&&!editing\)return null;/, "workspaceFlow must not duplicate active run");

  // PromptControls no longer renders duplicate running spinners
  assert.doesNotMatch(sevenTools, /gm-prompt-live-status/, "PromptControls must not render duplicate live status spinner chip");
  assert.doesNotMatch(sevenTools, /prompt-send-ring/, "PromptControls must not render competing send ring spinner");

  // Signature circular machine-part work icon + all 10 operation types
  assert.match(sevenWorkspace, /function GitmappWorkIcon\(/);
  assert.match(sevenWorkspace, /function classifyWorkOp\(/);
  for (const op of ["think", "plan", "research", "read", "design", "code", "edit", "layout", "verify", "save"]) {
    assert.match(sevenWorkspace, new RegExp(`\\b${op}:'`), `GM_WORK_OPS should define '${op}'`);
    assert.match(otiCss, new RegExp(`data-op="${op}"`), `oti.css should animate '${op}' micro-icon`);
  }

  // Prompt send buttons harmonized with Gitmapp --sv3-grad palette (no blue/indigo remnants)
  assert.doesNotMatch(sereneCss, /rgba\(59,\s*130,\s*246,\s*0\.90\)/, "Blue gradient must be removed from serene-studio send button");
  assert.match(sereneCss, /var\(--sv3-grad,\s*linear-gradient\(135deg,\s*#C8103E,\s*#B81F72\)\)/);
  assert.match(mobileCss, /var\(--sv3-grad,\s*linear-gradient\(135deg,\s*#C8103E,\s*#B81F72\)\)/);
});

test("v9.52.22 Headless Chrome E2E: single work rotor, 10 operation micro-icons, reduced-motion, and app-harmonized prompt buttons", { skip: !qaChrome, timeout: 120000 }, async () => {
  const srv = createServer((req, res) => {
    const urlPath = (req.url || "/").split("?")[0];
    if (urlPath.startsWith("/api/")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, items: [], apps: [], builds: [], voice: false }));
      return;
    }
    let filePath = join(rootDir, urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, ""));
    if (!existsSync(filePath)) filePath = join(rootDir, "index.html");
    const ext = extname(filePath);
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    res.end(readFileSync(filePath));
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;
  const profileDir = mkdtempSync(join(tmpdir(), "gm-v95222-"));
  const chrome = spawn(qaChrome, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--window-size=1440,900", "--remote-debugging-port=0", `--user-data-dir=${profileDir}`,
    "about:blank"
  ], { stdio: ["ignore", "pipe", "pipe"] });

  const wsUrl = await new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("Chrome startup timeout")), 15000);
    chrome.stderr.on("data", (d) => {
      buf += d.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    chrome.on("exit", (code) => { clearTimeout(timer); reject(new Error("Chrome exited " + code)); });
  });

  const targetRes = await fetch(wsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "/json/new?about:blank"), { method: "PUT" });
  const target = await targetRes.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r));
  let seq = 0;
  const pending = new Map();
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evalJs = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || "JS eval error");
    return res.result?.value;
  };
  const waitFor = async (expr, label, tries = 40) => {
    for (let i = 0; i < tries; i++) {
      if (await evalJs(expr)) return;
      await wait(250);
    }
    throw new Error("Timed out waiting for " + label);
  };

  try {
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: baseUrl + "/#ana" });
    await waitFor('document.readyState === "complete" && typeof window.GitmappWorkIcon === "function" && !!document.querySelector(".home-reference-composer") && !!document.querySelector(".gm-prompt-live-dot")', "app ready");
    await wait(300);

    // 1. Verify classifyWorkOp covers all 10 operation kinds accurately
    const opMap = await evalJs(`(() => {
      const c = window.classifyWorkOp;
      return {
        think: c({ kind: "chat" }, "İsteğini inceliyorum"),
        plan: c({ kind: "plan" }, "Uygulama planını ve mimarisini hazırlıyorum."),
        research: c({ tool: "search" }, "Web kaynaklarını araştırıyorum."),
        read: c({ tool: "read" }, "Dosyaları okuyorum"),
        design: c({ tool: "design" }, "Görsel stilleri düzenliyorum."),
        code: c({ tool: "generation" }, "Etkileşim kodlarını yazıyorum."),
        edit: c({ tool: "edit" }, "Değişiklikleri düzenliyorum."),
        layout: c({ events: ["structure"] }, "Sayfa bölümlerini yerleştiriyorum."),
        verify: c({ tool: "validation" }, "Kontrolleri doğruluyorum."),
        save: c({ tool: "git" }, "Değişiklikleri proje dalına kaydediyorum.")
      };
    })()`);
    assert.deepEqual(opMap, {
      think: "think",
      plan: "plan",
      research: "research",
      read: "read",
      design: "design",
      code: "code",
      edit: "edit",
      layout: "layout",
      verify: "verify",
      save: "save"
    });

    // 2. Verify all 10 operation micro-icons render distinct core paths & animate cleanly, and pause under .rm
    const rotorCheck = await evalJs(`(() => {
      const ops = ["think","plan","research","read","design","code","edit","layout","verify","save"];
      const host = document.createElement("div");
      host.id = "gm-test-rotor-stage";
      document.querySelector(".app.work-shell").appendChild(host);
      const root = ReactDOM.createRoot(host);
      ReactDOM.flushSync(() => {
        root.render(React.createElement("div", null, ops.map((op) =>
          React.createElement(window.GitmappWorkIcon, { key: op, op, state: "running", running: true, size: 26 })
        )));
      });
      const els = [...host.querySelectorAll(".gm-work-rotor")];
      const cores = new Set(els.map((el) => el.querySelector(".gm-rotor-core")?.innerHTML || ""));
      const ringAnims = els.map((el) => getComputedStyle(el.querySelector(".gm-rotor-ring")).animationName);
      const coreAnims = els.map((el) => getComputedStyle(el.querySelector(".gm-rotor-core")).animationName);
      document.documentElement.classList.add("rm");
      const rmRingAnim = getComputedStyle(els[0].querySelector(".gm-rotor-ring")).animationName;
      const rmCoreAnim = getComputedStyle(els[0].querySelector(".gm-rotor-core")).animationName;
      document.documentElement.classList.remove("rm");
      root.unmount();
      host.remove();
      return { count: els.length, uniqueCores: cores.size, ringAnims, coreAnims, uniqueCoreAnims: new Set(coreAnims).size, rmRingAnim, rmCoreAnim };
    })()`);
    assert.equal(rotorCheck.count, 10);
    assert.equal(rotorCheck.uniqueCores, 10, "Each of the 10 operations should have a unique micro-icon SVG");
    assert.ok(rotorCheck.ringAnims.every((a) => a === "gmRotorTurn"), "Outer machine rotor should spin smoothly");
    assert.equal(rotorCheck.uniqueCoreAnims, 10, "Each operation should have its own tailored micro-animation");
    assert.equal(rotorCheck.rmRingAnim, "none", "Reduced motion (.rm) must halt rotor spin");
    assert.equal(rotorCheck.rmCoreAnim, "none", "Reduced motion (.rm) must halt core micro-motion");

    // 3. Verify prompt circular buttons (voice + send) match Gitmapp crimson-rose palette in dark & light modes (desktop + mobile)
    for (const vp of [
      { label: "desktop", width: 1440, height: 900, mobile: false },
      { label: "mobile", width: 390, height: 844, mobile: true }
    ]) {
      await send("Emulation.setDeviceMetricsOverride", { width: vp.width, height: vp.height, deviceScaleFactor: 2, mobile: vp.mobile });
      await wait(150);
      for (const mode of ["dark", "light"]) {
        const btns = await evalJs(`(() => {
          document.documentElement.dataset.appearance = "${mode}";
          document.documentElement.dataset.theme = "${mode}";
          document.documentElement.dataset.spectrum = "${mode}";
          const ta = document.querySelector(".home-reference-composer textarea");
          const setVal = (v) => {
            const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
            setter.call(ta, v);
            ta.dispatchEvent(new Event("input", { bubbles: true }));
          };
          const waitRaf = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          return (async () => {
            setVal("");
            await waitRaf();
            const dot = document.querySelector(".gm-prompt-live-dot");
            const dotCs = dot ? getComputedStyle(dot) : null;
            const dotSvgCs = dot?.querySelector("svg") ? getComputedStyle(dot.querySelector("svg")) : null;
            const dotBg = dotCs?.backgroundImage || dotCs?.backgroundColor || "";
            const dotSvgColor = dotSvgCs?.color || "";
            setVal("Merhaba Gitmapp");
            await waitRaf();
            const sendBtn = document.querySelector(".home-reference-composer .prompt-submit");
            const sendCs = sendBtn ? getComputedStyle(sendBtn) : null;
            const sendSvgCs = sendBtn?.querySelector("svg") ? getComputedStyle(sendBtn.querySelector("svg")) : null;
            const sendRect = sendBtn ? sendBtn.getBoundingClientRect() : null;
            const sendBg = sendCs?.backgroundImage || sendCs?.backgroundColor || "";
            const sendSvgColor = sendSvgCs?.color || "";
            const sendRadius = sendCs?.borderRadius || "";
            const sendW = sendRect ? Math.round(sendRect.width) : 0;
            const sendH = sendRect ? Math.round(sendRect.height) : 0;
            const fhCount = document.querySelectorAll(".fh, .fh-main, .fh-pop").length;
            const dupChips = document.querySelectorAll(".gm-prompt-live-status, .prompt-send-ring").length;
            setVal("");
            await waitRaf();
            return { dotBg, dotSvgColor, sendBg, sendSvgColor, sendRadius, sendW, sendH, fhCount, dupChips };
          })();
        })()`);
        assert.equal(btns.fhCount, 0, `${vp.label}/${mode}: top .fh section must never exist`);
        assert.equal(btns.dupChips, 0, `${vp.label}/${mode}: duplicate prompt spinner chip/ring must not exist`);
        assert.match(btns.dotBg, /rgb\(200,\s*16,\s*62\)/, `${vp.label}/${mode}: voice circular button must use Gitmapp app gradient, got ${btns.dotBg}`);
        assert.equal(btns.dotSvgColor, "rgb(255, 255, 255)", `${vp.label}/${mode}: voice icon must be crisp white`);
        assert.match(btns.sendBg, /rgb\(200,\s*16,\s*62\)/, `${vp.label}/${mode}: send circular button must use Gitmapp app gradient, got ${btns.sendBg}`);
        assert.equal(btns.sendSvgColor, "rgb(255, 255, 255)", `${vp.label}/${mode}: send icon must be crisp white`);
        assert.equal(btns.sendW, btns.sendH, `${vp.label}/${mode}: send button must be circular (${btns.sendW}x${btns.sendH})`);
      }
    }
  } finally {
    try { ws.close(); } catch {}
    try { chrome.kill("SIGTERM"); } catch {}
    try { srv.close(); } catch {}
    try { rmSync(profileDir, { recursive: true, force: true }); } catch {}
  }
});
