import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png"
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = decodeURIComponent((req.url || "/").split("?")[0]);
      const rel = clean === "/" ? "/index.html" : clean;
      const full = path.join(ROOT, rel.replace(/^\/+/, ""));
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404); res.end("Not found"); return;
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(full)] || "application/octet-stream" });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

async function launchChrome() {
  const proc = spawn("/usr/bin/google-chrome", [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=0",
    "--window-size=1280,860", "about:blank"
  ], { stdio: ["ignore", "pipe", "pipe"] });
  const wsUrl = await new Promise((resolve, reject) => {
    let stderr = "";
    const timer = setTimeout(() => reject(new Error("Chrome startup timeout: " + stderr)), 15000);
    proc.stderr.on("data", chunk => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    proc.once("exit", code => { clearTimeout(timer); reject(new Error("Chrome exited " + code + ": " + stderr)); });
  });
  return { proc, wsUrl };
}

async function cdpSession(wsUrl) {
  const port = new URL(wsUrl).port;
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const pageTarget = targets.find(t => t.type === "page") || targets[0];
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let nextId = 1;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evalJs = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || "JS exception");
    return res.result?.value;
  };
  return { ws, send, evalJs };
}

test("Static contract: no duplicate todo live strip or stale running log left behind", () => {
  const studio = fs.readFileSync(path.join(ROOT, "spectrum/seven-studio.js"), "utf8");
  const tools = fs.readFileSync(path.join(ROOT, "spectrum/seven-tools.js"), "utf8");
  const pipeline = fs.readFileSync(path.join(ROOT, "spectrum/repo-pipeline.js"), "utf8");
  assert.ok(tools.includes("function StudioLiveDock"), "StudioLiveDock is defined");
  assert.ok(tools.includes("function useTypewriterLine"), "useTypewriterLine is defined");
  assert.ok(tools.includes("if(effectiveRunning)return null"), "active WorkLog hides duplicate card inside scrollable chat");
  assert.ok(studio.includes("<${StudioLiveDock}"), "StudioLiveDock is mounted above the prompt");
  assert.ok(studio.includes("isActiveRun="), "WorkLog receives explicit isActiveRun guard");
  assert.ok(!pipeline.includes("gm-todo-live-strip"), "duplicate pulsing strip removed from EnhancedTodoBoard");
});

test("Chrome E2E: Exactly ONE state-driven running icon pinned above prompt, zero zombie spinners, typewriter updates sequentially", async (t) => {
  const { server, port } = await startStaticServer();
  const { proc, wsUrl } = await launchChrome();
  const cdp = await cdpSession(wsUrl);
  t.after(async () => {
    try { cdp.ws.close(); } catch {}
    proc.kill();
    server.close();
  });

  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });

  const errors = [];
  cdp.ws.addEventListener("message", ev => {
    const msg = JSON.parse(ev.data);
    if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails?.text || "exception");
  });

  await cdp.send("Page.navigate", { url: `http://127.0.0.1:${port}/index.html` });
  await new Promise(r => setTimeout(r, 2200));

  await cdp.evalJs(`(() => {
    document.querySelectorAll("body > *").forEach(el => { if (el.tagName !== "SCRIPT" && el.tagName !== "STYLE") el.style.display = "none"; });
    const host = document.createElement("div");
    host.id = "gm-v95224-host";
    host.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;max-width:780px;margin:0 auto;padding:16px 20px;background:var(--spectrum-canvas,#121214);color:var(--spectrum-text,#F5F5F7);box-sizing:border-box;height:100vh;";
    document.body.appendChild(host);

    const staleOldLog = {
      kind: "agent",
      running: true, // Simulated stale/zombie flag from an earlier turn!
      start: Date.now() - 40000,
      secs: 6,
      events: ["agent"],
      activities: [{ id: "a1", text: "Yapılacaklar listesi oluşturuldu", status: "completed", tool: "plan", seq: 1 }],
      workspace: { title: "GlassFlow CRUD", branch: "oti/glass-crud" }
    };

    const stages = [
      {
        label: "research",
        log: {
          kind: "build", running: true, start: Date.now() - 4000, secs: 4, phase: "explore", events: [],
          activities: [
            { id: "b0", text: "Liquid Experience", status: "completed", tool: "design", seq: 1 },
            { id: "b1", text: "Göreve uygun beceriler üretime eklendi.", status: "completed", tool: "design", seq: 2 },
            { id: "b2", text: "Kontrol ve uygulama kılavuzları eklendi.", status: "completed", tool: "check", seq: 3 },
            { id: "r1", text: "roastlab.example.com okundu · RoastLab", status: "completed", tool: "search", detail: "https://roastlab.example.com/", seq: 4 },
            { id: "r2", text: "Web kaynaklarını araştırıyorum · brewcraft.example.org", status: "running", tool: "search", detail: "https://brewcraft.example.org/", seq: 5 }
          ],
          workspace: { title: "GlassFlow CRUD", branch: "oti/glass-crud" }
        }
      },
      {
        label: "design",
        log: {
          kind: "build", running: true, start: Date.now() - 9000, secs: 9, phase: "styles", events: ["receiving", "structure", "styles"],
          activities: [
            { id: "r1", text: "roastlab.example.com okundu · RoastLab", status: "completed", tool: "search", detail: "https://roastlab.example.com/", seq: 1 },
            { id: "d1", text: "Cam yüzeyi ve renk kontrastını düzenliyorum.", status: "running", tool: "design", seq: 2 }
          ],
          workspace: { title: "GlassFlow CRUD", branch: "oti/glass-crud" }
        }
      },
      {
        label: "code",
        log: {
          kind: "build", running: true, start: Date.now() - 14000, secs: 14, phase: "scripts", events: ["receiving", "structure", "styles", "scripts"],
          activities: [
            { id: "r1", text: "roastlab.example.com okundu · RoastLab", status: "completed", tool: "search", seq: 1 },
            { id: "d1", text: "Cam yüzeyi ve renk kontrastını düzenliyorum.", status: "completed", tool: "design", seq: 2 },
            { id: "c1", text: "CRUD veri akışını ve kalıcı kayıt kodlarını yazıyorum.", status: "running", tool: "generation", seq: 3 }
          ],
          workspace: { title: "GlassFlow CRUD", branch: "oti/glass-crud" }
        }
      },
      {
        label: "verify",
        log: {
          kind: "build", running: true, start: Date.now() - 19000, secs: 19, phase: "verify", events: ["receiving", "structure", "styles", "scripts"],
          activities: [
            { id: "d1", text: "Cam yüzeyi ve renk kontrastını düzenliyorum.", status: "completed", tool: "design", seq: 1 },
            { id: "c1", text: "CRUD veri akışını ve kalıcı kayıt kodlarını yazıyorum.", status: "completed", tool: "generation", seq: 2 },
            { id: "v1", text: "Mobil taşma ve etkileşim kontrollerini doğruluyorum.", status: "running", tool: "validation", seq: 3 }
          ],
          workspace: { title: "GlassFlow CRUD", branch: "oti/glass-crud" }
        }
      }
    ];

    const sampleTodo = {
      running: true,
      awaiting: false,
      purpose: "development",
      items: [
        { id: "t1", title: "CRUD temelini kur", detail: "Ekle, düzenle, sil ve arama akışı.", state: "run", track: "development" },
        { id: "t2", title: "Cam tasarımı uygula", detail: "Yüksek kontrastlı cam kartlar.", state: "wait", track: "design" },
        { id: "t3", title: "Kalıcı veriyi bağla", detail: "GitmappDB kalıcı veri senkronizasyonu.", state: "wait", track: "development" },
        { id: "t4", title: "Mobil ve erişilebilir doğrula", detail: "390px ve 1440px kontrol.", state: "wait", track: "qa" }
      ]
    };

    function DemoStudio() {
      const [stageIdx, setStageIdx] = React.useState(0);
      window.__setLiveStage = setStageIdx;
      const active = stages[stageIdx];
      return html\`
        <div class="ws-msgs" style=\${{ flex: 1, minHeight: 0, overflowY: "auto", padding: "8px 0 18px", display: "flex", flexDirection: "column", gap: "12px" }}>
          <div style=\${{ padding: "12px 14px", borderRadius: "14px", background: "var(--spectrum-panel,#1B1B1F)", border: "1px solid var(--ag-hairline,rgba(255,255,255,.08))", alignSelf: "flex-end", maxWidth: "82%", fontSize: "14px" }}>
            Modern, mobil uyumlu, çalışan CRUD ve kalıcı veri destekli bir uygulama geliştir.
          </div>
          <$\{WorkLog} log=\${staleOldLog} isActiveRun=\${false} projectTitle="GlassFlow CRUD" flowId="hist-1" hasReply=\${true} isOpen=\${false} onToggle=\${()=>{}}/>
          <p style=\${{ margin: "0 0 4px", fontSize: "14px", color: "var(--spectrum-muted,#A6A6AE)" }}>Yapılacaklar listesi hazır. 4 adımlı geliştirme sırasıyla uygulanıyor.</p>
          <$\{WorkLog} log=\${active.log} isActiveRun=\${true} projectTitle="GlassFlow CRUD" flowId="active-1" hasReply=\${false} isOpen=\${false} onToggle=\${()=>{}}/>
          <div style=\${{ padding: "12px 14px", borderRadius: "14px", background: "var(--spectrum-panel,#1B1B1F)", border: "1px solid var(--ag-hairline,rgba(255,255,255,.08))" }}>
            <div style=\${{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", fontSize: "13px", fontWeight: 600 }}>
              <span>Yapılacaklar · 0/4</span>
              <span style=\${{ color: "var(--spectrum-muted,#A6A6AE)", fontSize: "12px" }}>Adım 1/4 sürüyor</span>
            </div>
            <ol style=\${{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "6px" }}>
              \${sampleTodo.items.map((it, idx) => html\`<li key=\${it.id} style=\${{ padding: "9px 11px", borderRadius: "10px", border: idx === 0 ? "1px solid color-mix(in srgb, var(--sv3-acc,#FF4F7B) 45%, transparent)" : "1px solid var(--ag-hairline,rgba(255,255,255,.08))", fontSize: "13px" }}>
                <b>\${idx + 1}. \${it.title}</b>
                <div style=\${{ fontSize: "12px", color: "var(--spectrum-muted,#A6A6AE)", marginTop: "2px" }}>\${it.detail}</div>
              </li>\`)}
            </ol>
          </div>
          <div style=\${{ minHeight: "360px", opacity: 0.4, fontSize: "12px", paddingTop: "12px" }}>Sohbet uzasa bile alttaki canlı akış hep odakta kalır.</div>
        </div>
        <div class="ws-in" style=\${{ flex: "none", paddingTop: "8px" }}>
          <$\{StudioLiveDock} busy=\${true} latestWork=\${{ log: active.log }} todo=\${sampleTodo} projectTitle="GlassFlow CRUD" onStopAfterStep=\${()=>{}}/>
          <div class="prompt-editor" style=\${{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", borderRadius: "18px", border: "1px solid var(--ag-hairline,rgba(255,255,255,.12))", background: "var(--spectrum-panel,#1B1B1F)" }}>
            <input type="text" aria-label="Sıradaki isteğini yaz" placeholder="Sıradaki isteğini yaz…" style=\${{ flex: 1, background: "transparent", border: 0, color: "inherit", fontSize: "14px", outline: "none" }}/>
            <$\{PromptControls} busy=\${true} disabled=\${true} onStop=\${()=>{}} liveDot=\${true}/>
          </div>
        </div>
      \`;
    }

    ReactDOM.createRoot(host).render(React.createElement(DemoStudio));
  })()`);

  await new Promise(r => setTimeout(r, 650));

  const check0 = await cdp.evalJs(`(() => {
    const host = document.getElementById("gm-v95224-host");
    const runningRotors = host.querySelectorAll(".gm-work-rotor.is-running");
    const dock = host.querySelector(".gm-live-focus");
    const promptBox = host.querySelector(".prompt-editor");
    const dockRect = dock?.getBoundingClientRect();
    const promptRect = promptBox?.getBoundingClientRect();
    const trailTexts = [...host.querySelectorAll(".gm-live-trail-item")].map(el => el.textContent);
    return {
      runningCount: runningRotors.length,
      activeOp: runningRotors[0]?.getAttribute("data-op") || "",
      dockText: dock?.querySelector(".gm-live-focus-text")?.textContent || "",
      todoLiveStrips: host.querySelectorAll(".gm-todo-live-strip").length,
      promptLivePills: host.querySelectorAll(".gm-prompt-live-status").length,
      workPulses: host.querySelectorAll(".work-pulse").length,
      oldDockBars: host.querySelectorAll(".studio-flow.sf-dock").length,
      historySpinning: host.querySelectorAll(".sf-card.is-history .gm-work-rotor.is-running").length,
      dockAbovePrompt: !!(dockRect && promptRect && dockRect.bottom <= promptRect.top + 4 && dockRect.bottom > 0 && dockRect.bottom < window.innerHeight),
      trailTexts
    };
  })()`);

  assert.equal(check0.runningCount, 1, "EXACTLY ONE running icon on the entire Studio screen");
  assert.equal(check0.activeOp, "research", "icon reflects active research operation");
  assert.equal(check0.todoLiveStrips, 0, "zero duplicate todo live strips");
  assert.equal(check0.promptLivePills, 0, "zero duplicate prompt live pills");
  assert.equal(check0.workPulses, 0, "zero stray work-pulse dots");
  assert.equal(check0.oldDockBars, 0, "zero duplicate sf-dock bars");
  assert.equal(check0.historySpinning, 0, "stale historical message NEVER spins");
  assert.equal(check0.dockAbovePrompt, true, "StudioLiveDock is pinned directly above the prompt box");
  assert.ok(!check0.trailTexts.some(t => /Liquid Experience|Göreve uygun beceriler|Kontrol ve uygulama kılavuzları/i.test(t)), "boilerplate setup lines are filtered out of live trail");
  assert.ok(check0.trailTexts.some(t => t.includes("roastlab.example.com")), "real completed web research step appears in compact trail");

  // Cycle through design -> code -> verify and assert single icon morphs & typewriter updates cleanly
  for (const [idx, expectedOp, expectedSubstr] of [[1, "design", "Cam yüzeyi"], [2, "code", "CRUD veri akışını"], [3, "verify", "Mobil taşma"]]) {
    await cdp.evalJs(`window.__setLiveStage(${idx})`);
    await new Promise(r => setTimeout(r, 700));
    const stepCheck = await cdp.evalJs(`(() => {
      const host = document.getElementById("gm-v95224-host");
      const runningRotors = host.querySelectorAll(".gm-work-rotor.is-running");
      return {
        count: runningRotors.length,
        op: runningRotors[0]?.getAttribute("data-op") || "",
        text: host.querySelector(".gm-live-focus-text")?.textContent || ""
      };
    })()`);
    assert.equal(stepCheck.count, 1, `stage ${expectedOp} still has exactly 1 running icon`);
    assert.equal(stepCheck.op, expectedOp, `icon morphed to ${expectedOp}`);
    assert.ok(stepCheck.text.includes(expectedSubstr), `typewriter revealed "${expectedSubstr}", got "${stepCheck.text}"`);
  }

  // Capture screenshots if GM_SCRATCH_DIR is set (switch back to stage 2 "code" for crisp dark/light/mobile review)
  const scratchDir = process.env.GM_SCRATCH_DIR;
  if (scratchDir) {
    fs.mkdirSync(scratchDir, { recursive: true });
    await cdp.evalJs(`window.__setLiveStage(2)`);
    await new Promise(r => setTimeout(r, 650));
    const darkPng = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(scratchDir, "v95224-live-dock-dark.png"), Buffer.from(darkPng.data, "base64"));

    await cdp.evalJs(`(() => {
      document.documentElement.classList.add("light");
      document.documentElement.setAttribute("data-spectrum", "light");
      document.documentElement.setAttribute("data-appearance", "light");
    })()`);
    await new Promise(r => setTimeout(r, 250));
    const lightPng = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(scratchDir, "v95224-live-dock-light.png"), Buffer.from(lightPng.data, "base64"));

    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await cdp.evalJs(`(() => {
      document.documentElement.classList.remove("light");
      document.documentElement.setAttribute("data-spectrum", "dark");
      document.documentElement.setAttribute("data-appearance", "dark");
    })()`);
    await new Promise(r => setTimeout(r, 250));
    const mobileOverflow = await cdp.evalJs(`document.documentElement.scrollWidth - window.innerWidth`);
    assert.ok(mobileOverflow <= 2, "zero horizontal overflow on 390px mobile: " + mobileOverflow);
    const mobilePng = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(scratchDir, "v95224-live-dock-mobile.png"), Buffer.from(mobilePng.data, "base64"));
  }

  assert.deepEqual(errors, [], "zero console/runtime exceptions");
});
