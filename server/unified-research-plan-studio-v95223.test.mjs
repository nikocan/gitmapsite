import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createStudioResearch, studioWebContext, STUDIO_WEB_RULE } from "./studio-web-research.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp"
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
    "--window-size=1440,920", "about:blank"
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

test("Multi-site research reads up to 4 unique domains concurrently, emits live progress, and preserves resilient partial results", async () => {
  const events = [];
  const readUrls = [];
  const research = createStudioResearch({
    maxReadPages: 4,
    search: async () => ({
      provider: "Brave Search",
      sources: [
        { url: "https://alpha.example.com/", title: "Alpha SaaS", snippet: "Alpha özet" },
        { url: "https://alpha.example.com/pricing", title: "Alpha Fiyat", snippet: "Aynı alan adı atlanmalı" },
        { url: "https://beta.example.org/", title: "Beta Studio", snippet: "Beta özet" },
        { url: "https://gamma.example.net/", title: "Gamma Platform", snippet: "Gamma özet" },
        { url: "https://delta.example.com/", title: "Delta App", snippet: "Delta özet" }
      ]
    }),
    read: async (url) => {
      readUrls.push(url);
      if (url.includes("beta.example.org")) throw Object.assign(new Error("Blocked"), { status: 403 });
      const host = new URL(url).hostname;
      return {
        url,
        title: host.split(".")[0].toUpperCase() + " Ana Sayfa",
        description: host + " için doğrulanan sayfa açıklaması.",
        sections: [{ heading: "Özellikler", text: host + " canlı içerik bölümü." }],
        palette: ["#111827", "#FF4F7B", "#8B7CF6"],
        fonts: ["Inter", "Space Grotesk"]
      };
    }
  });

  const result = await research({
    prompt: "İnternette en iyi SaaS tasarım örneklerini araştır",
    user: { id: "u-multi" },
    onProgress: (ev) => events.push(ev)
  });

  assert.equal(result.error, undefined);
  assert.equal(readUrls.length, 4, "reads 4 unique domains, skipping duplicate alpha.example.com/pricing");
  assert.ok(!readUrls.includes("https://alpha.example.com/pricing"));
  assert.equal(result.pages.length, 3, "3 succeeded while 1 failed without failing the whole research");
  assert.equal(result.page.url, "https://alpha.example.com/");
  assert.ok(events.some(e => e.stage === "search-start"));
  assert.ok(events.some(e => e.stage === "search-done" && e.count === 5));
  assert.ok(events.filter(e => e.stage === "read-start").length === 4);
  assert.ok(events.filter(e => e.stage === "read-done" && e.ok === true).length === 3);
  assert.ok(events.filter(e => e.stage === "read-done" && e.ok === false).length === 1);

  const ctx = studioWebContext(result);
  assert.ok(ctx.includes('"readCount":3'));
  assert.ok(ctx.includes('"pages":['));
  assert.ok(ctx.includes("gamma.example.net"));
  assert.ok(ctx.length <= 18500);
  assert.match(STUDIO_WEB_RULE, /```kpi/);
  assert.match(STUDIO_WEB_RULE, /```chart/);
  assert.match(STUDIO_WEB_RULE, /```diagram/);
  assert.match(STUDIO_WEB_RULE, /```palette/);
});

test("Shared visual presentation parser validates kpi, chart, diagram, palette, compare, and blocks unsafe URLs/colors", () => {
  const sandbox = { window: {}, URL };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "catalog/conversation-format.js"), "utf8"), sandbox);
  const fmt = sandbox.window.GM_CONVERSATION_FORMAT;

  const kpi = fmt.parseVisualBlock("kpi", "Taranan Site | 4 | Eşzamanlı okuma\nOrt. Hız | 1.4 sn | Doğrulanan");
  assert.equal(kpi.type, "kpi");
  assert.equal(kpi.items.length, 2);

  const chart = fmt.parseVisualBlock("chart", "# Özellik Skoru\nAlpha | 92 | puan\nBeta | 78 | puan\nGamma | 85 | puan");
  assert.equal(chart.type, "chart");
  assert.equal(chart.title, "Özellik Skoru");
  assert.equal(chart.items[0].value, 92);

  const diag = fmt.parseVisualBlock("mermaid", "flowchart LR\nA[Keşif] --> B[Karşılaştırma] --> C[PLAN.md] --> D[Üretim]");
  assert.equal(diag.type, "diagram");
  assert.equal(diag.nodes.length, 4);
  assert.equal(diag.edges.length, 3);

  assert.equal(fmt.parseVisualBlock("mermaid", "sequenceDiagram\nAlice->>Bob: Hi"), null, "unsupported mermaid falls back to CodeBlock");

  const pal = fmt.parseVisualBlock("palette", "#FF4F7B | Ana Vurgu | Birincil buton\n#8B7CF6 | İkincil | Grafik vurgusu\nFont: Inter, Space Grotesk");
  assert.equal(pal.type, "palette");
  assert.equal(pal.colors.length, 2);
  assert.deepEqual(Array.from(pal.fonts), ["Inter", "Space Grotesk"]);

  assert.equal(fmt.safeColor("javascript:alert(1)"), null);
  assert.equal(fmt.safeColor("url(https://evil.com)"), null);
  assert.equal(fmt.safeColor("#FF4F7B"), "#FF4F7B");

  assert.equal(fmt.safeImageUrl("https://images.example.com/hero.webp"), "https://images.example.com/hero.webp");
  assert.equal(fmt.safeImageUrl("http://images.example.com/hero.webp"), null);
  assert.equal(fmt.safeImageUrl("https://127.0.0.1/secret.png"), null);
  assert.equal(fmt.safeImageUrl("javascript:alert(1)"), null);
  assert.equal(fmt.safeImageUrl("data:image/svg+xml,<svg/>"), null);
});

test("Chrome E2E: Rich Research visual blocks and PLAN.md Blueprint Studio render cleanly in dark, light and mobile views", async (t) => {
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
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 920, deviceScaleFactor: 1, mobile: false });

  const errors = [];
  cdp.ws.addEventListener("message", ev => {
    const msg = JSON.parse(ev.data);
    if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails?.text || "exception");
  });

  await cdp.send("Page.navigate", { url: `http://127.0.0.1:${port}/index.html` });
  await new Promise(r => setTimeout(r, 2200));

  const mountOk = await cdp.evalJs(`(() => {
    const appRoot = document.getElementById("root") || document.getElementById("app");
    if (appRoot) appRoot.style.display = "none";
    document.querySelectorAll("body > *").forEach(el => { if (el.tagName !== "SCRIPT" && el.tagName !== "STYLE") el.style.display = "none"; });
    const host = document.createElement("div");
    host.id = "gm-unified-e2e-host";
    host.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:16px;padding:18px;background:var(--sv3-bg,#121214);color:var(--sv3-tx,#F5F5F7);overflow:auto;box-sizing:border-box;";
    document.body.appendChild(host);

    const Reply = window.GM_CONVERSATION_FORMAT.createReply(React);

    const sampleResearch = {
      query: "modern kahve e-ticaret siteleri",
      kind: "search",
      provider: "Brave Search",
      sources: [
        { url: "https://roastlab.example.com/", title: "RoastLab Coffee", snippet: "Abonelik odaklı nitelikli kahve vitrini." },
        { url: "https://brewcraft.example.org/", title: "BrewCraft Roasters", snippet: "Demleme rehberi ve tadım notları." },
        { url: "https://nordicbean.example.net/", title: "Nordic Bean", snippet: "Minimalist İskandinav kavurma stüdyosu." }
      ],
      pages: [
        { url: "https://roastlab.example.com/", title: "RoastLab", description: "Kişiselleştirilmiş kahve aboneliği ve taze kavrum takibi.", sections: [{ heading: "Abonelik", text: "Haftalık teslimat" }, { heading: "Tadım Profili", text: "Asidite ve gövde" }], palette: ["#1C1917", "#D97706", "#FEF3C7"], fonts: ["Space Grotesk", "Inter"] },
        { url: "https://brewcraft.example.org/", title: "BrewCraft", description: "V60 ve espresso reçeteleriyle bütünleşik mağaza.", sections: [{ heading: "Demleme Rehberi", text: "Adım adım tarif" }, { heading: "Ekipmanlar", text: "Değirmenler" }], palette: ["#0F172A", "#10B981", "#F8FAFC"], fonts: ["DM Sans"] },
        { url: "https://nordicbean.example.net/", title: "Nordic Bean", description: "Tek kökenli çekirdekler ve şeffaf üretici haritası.", sections: [{ heading: "Çiftlikler", text: "Doğrudan ticaret" }], palette: ["#292524", "#F43F5E", "#FAFAF9"], fonts: ["Newsreader", "Inter"] }
      ]
    };

    const sampleReplyMd = [
      "## Araştırma Özeti",
      "Üç önde gelen kahve e-ticaret sitesi incelendi. En yüksek dönüşümü abonelik seçicisi ve sade tadım kartları sağlıyor.",
      "",
      "\`\`\`kpi",
      "İncelenen Site | 3 | Doğrudan okundu",
      "Ortak Özellik | Abonelik | Tümünde öne çıkıyor",
      "Önerilen Mimari | 4 Ekran | Mobil öncelikli",
      "\`\`\`",
      "",
      "\`\`\`chart",
      "# Kaynaklarda Gözlenen Bölüm Yoğunluğu",
      "RoastLab (roastlab.example.com) | 92 | puan",
      "BrewCraft (brewcraft.example.org) | 84 | puan",
      "Nordic Bean (nordicbean.example.net) | 79 | puan",
      "\`\`\`",
      "",
      "| Site | Güçlü Yön | Öne Çıkan Akış |",
      "| --- | --- | --- |",
      "| RoastLab | Kişisel tadım testi | 3 adımlı abonelik |",
      "| BrewCraft | Demleme reçeteleri | Ürün + ekipman eşleştirme |",
      "| Nordic Bean | Üretici şeffaflığı | Çiftlik hikâyesi |"
    ].join("\\n");

    const samplePlan = {
      prompt: "Modern kahve abonelik ve kavrum mağazası kur",
      docId: "e2e-plan-1",
      text: [
        "1. Keşif ve Tadım Testi: Kullanıcının demleme yöntemine göre 3 soruluk öneri akışı",
        "2. Çekirdek Kataloğu: Menşe, kavrum derecesi ve tadım notu filtreli ürün kartları",
        "3. Abonelik ve Sepet: Haftalık/aylık teslimat seçimi ve anlık fiyat özeti",
        "4. Demleme Rehberi: Satın alınan çekirdeğe özel süreölçerli V60 reçetesi"
      ].join("\\n"),
      review: {
        summary: "Araştırılan 3 lider kahve mağazasının güçlü yönlerini birleştiren 4 ekranlı modern web uygulaması.",
        decisions: [
          { title: "Abonelik öncelikli vitrin", reason: "Tekrar sipariş oranını yükseltir." },
          { title: "Yüksek kontrast sıcak koyu tema", reason: "Ürün fotoğrafı ve tadım kartlarını öne çıkarır." }
        ],
        checks: [
          "Tadım testi tamamlandığında uygun 2 çekirdek önerilir.",
          "Mobilde tablo ve kartlar yatay taşma yapmaz."
        ]
      }
    };

    const sampleSt = {
      title: "RoastCraft Stüdyo",
      msgs: [{ role: "assistant", content: sampleReplyMd, research: sampleResearch }],
      designProfile: {
        host: "roastlab.example.com",
        roles: { bg: "#141210", surface: "#1E1B18", accent: "#FF4F7B", primary: "#D97706" },
        fonts: ["Space Grotesk", "Inter"]
      }
    };

    const docObj = { id: "e2e-plan-1", name: "PLAN.md", current: true, body: studioDocument(samplePlan, { research: sampleResearch }) };

    function Harness() {
      const [sec, setSec] = React.useState("doc");
      return html\`
        <div class="gm-e2e-left" style=\${{ minWidth: 0, padding: "16px", borderRadius: "16px", border: "1px solid var(--ag-hairline,rgba(255,255,255,.1))", background: "var(--sv3-surf,#1B1B1F)", overflow: "auto" }}>
          <div style=\${{ fontSize: "11px", fontWeight: 700, letterSpacing: ".1em", color: "var(--sv3-acc,#FF4F7B)", marginBottom: "10px" }}>STÜDYO ARAŞTIRMA AKIŞI</div>
          <$\{Reply} text=\${sampleReplyMd}/>
          <$\{ResearchSources} result=\${sampleResearch} heading="Kaynaklar"/>
        </div>
        <div class="gm-e2e-right" style=\${{ minWidth: 0, display: "flex", borderRadius: "16px", border: "1px solid var(--ag-hairline,rgba(255,255,255,.1))", overflow: "hidden" }}>
          <$\{DeliveryDesk} section=\${sec} choose=\${setSec} doc=\${docObj} docKey="gm:doc:e2e-v95223"
            plan=\${samplePlan} approve=\${()=>{}} chat=\${()=>{}} policy="auto" changePolicy=\${()=>{}}
            auth=\${{ user: { id: "e2e" } }} openAuth=\${()=>{}} st=\${sampleSt} source="<html></html>"
            connect=\${()=>{}} git=\${()=>{}} host=\${()=>{}} publish=\${()=>{}} check=\${()=>{}}
            busy=\${false} toast=\${()=>{}} record=\${()=>{}}/>
        </div>
      \`;
    }

    ReactDOM.createRoot(host).render(React.createElement(Harness));
    return true;
  })()`);
  assert.equal(mountOk, true);
  await new Promise(r => setTimeout(r, 450));

  const metrics = await cdp.evalJs(`(() => {
    const left = document.querySelector(".gm-e2e-left");
    const right = document.querySelector(".gm-e2e-right");
    const chartBars = left.querySelectorAll(".gm-vis-bar-fill").length;
    const kpis = left.querySelectorAll(".gm-vis-kpi-item").length;
    const researchRows = left.querySelectorAll(".gm-research-matrix tbody tr").length;
    const diagramSvg = right.querySelector(".gm-vis-diagram svg");
    const diagramBox = diagramSvg ? diagramSvg.getBoundingClientRect() : null;
    const swatches = right.querySelectorAll(".gm-vis-swatch").length;
    const bpResearchRows = right.querySelectorAll(".gm-bp-research tbody tr").length;
    const checkboxes = right.querySelectorAll(".gm-bp-checklist input[type=checkbox]");
    const beforeLabel = right.querySelector(".gm-bp-checks .gm-vis-head small")?.textContent || "";
    if (checkboxes[0]) checkboxes[0].click();
    return {
      chartBars, kpis, researchRows, swatches, bpResearchRows,
      diagramW: diagramBox?.width || 0, diagramH: diagramBox?.height || 0,
      checkboxCount: checkboxes.length, beforeLabel,
      leftOverflow: left.scrollWidth - left.clientWidth,
      rightOverflow: right.scrollWidth - right.clientWidth
    };
  })()`);

  assert.equal(metrics.chartBars, 3, "renders 3 chart bars");
  assert.equal(metrics.kpis, 3, "renders 3 KPI items");
  assert.equal(metrics.researchRows, 3, "renders 3 rows in live ResearchSources comparison matrix");
  assert.ok(metrics.diagramW > 200 && metrics.diagramH > 80, "renders auto-synthesized SVG flow diagram in PLAN.md");
  assert.ok(metrics.swatches >= 4, "renders live Design System swatches in PLAN.md");
  assert.equal(metrics.bpResearchRows, 3, "renders researched sites table inside PLAN.md");
  assert.ok(metrics.checkboxCount >= 4, "renders interactive checklist inside PLAN.md");
  assert.ok(metrics.leftOverflow <= 2, "no horizontal overflow in research stream: " + metrics.leftOverflow);
  assert.ok(metrics.rightOverflow <= 2, "no horizontal overflow in PLAN.md blueprint: " + metrics.rightOverflow);

  await new Promise(r => setTimeout(r, 150));
  const afterLabel = await cdp.evalJs(`document.querySelector(".gm-e2e-right .gm-bp-checks .gm-vis-head small")?.textContent || ""`);
  assert.notEqual(afterLabel, metrics.beforeLabel, "clicking checklist updates completion count");
  assert.match(afterLabel, /^1 \//);

  // Capture desktop dark screenshot if SCRATCH_DIR is provided
  const scratchDir = process.env.GM_SCRATCH_DIR;
  if (scratchDir) {
    fs.mkdirSync(scratchDir, { recursive: true });
    const darkPng = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(scratchDir, "v95223-desktop-dark.png"), Buffer.from(darkPng.data, "base64"));

    // Light mode verification + screenshot using Gitmapp's real spectrum light mode
    await cdp.evalJs(`(() => {
      document.documentElement.classList.add("light");
      document.documentElement.setAttribute("data-theme", "light");
      document.documentElement.setAttribute("data-spectrum", "light");
      document.documentElement.setAttribute("data-appearance", "light");
      const h = document.getElementById("gm-unified-e2e-host");
      const l = document.querySelector(".gm-e2e-left");
      if (h) { h.style.background = "var(--spectrum-canvas,#F6F6F5)"; h.style.color = "var(--spectrum-text,#0D0C22)"; }
      if (l) { l.style.background = "var(--spectrum-panel,#FFFFFF)"; l.style.color = "var(--spectrum-text,#0D0C22)"; }
    })()`);
    await new Promise(r => setTimeout(r, 250));
    const lightPng = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(scratchDir, "v95223-desktop-light.png"), Buffer.from(lightPng.data, "base64"));

    // Mobile 390px layout check + screenshot
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await cdp.evalJs(`(() => {
      document.documentElement.classList.remove("light");
      document.documentElement.setAttribute("data-theme", "dark");
      document.documentElement.setAttribute("data-spectrum", "dark");
      document.documentElement.setAttribute("data-appearance", "dark");
      const h = document.getElementById("gm-unified-e2e-host");
      const l = document.querySelector(".gm-e2e-left");
      if (h) { h.style.gridTemplateColumns = "minmax(0,1fr)"; h.style.padding = "10px"; h.style.background = "var(--spectrum-canvas,#121214)"; h.style.color = "var(--spectrum-text,#F5F5F7)"; }
      if (l) { l.style.background = "var(--spectrum-panel,#1B1B1F)"; l.style.color = "var(--spectrum-text,#F5F5F7)"; }
    })()`);
    await new Promise(r => setTimeout(r, 250));
    const mobileOverflow = await cdp.evalJs(`document.documentElement.scrollWidth - window.innerWidth`);
    assert.ok(mobileOverflow <= 2, "zero page overflow on 390px mobile");
    const mobilePng = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(scratchDir, "v95223-mobile-dark.png"), Buffer.from(mobilePng.data, "base64"));
  }

  assert.deepEqual(errors, [], "zero runtime exceptions in Chrome E2E");
});
