// Gitmapp v9.5.0 kabul testi — Antigravity Stüdyo akışı, parıltılı ilerleme, kapanış teknik raporu + PR kartı + son Yayına Al, hayalet istem ve satır içi düzenleme.
// Çalıştırma: node tools/acceptance/v950.mjs
// İsteğe bağlı: GIT8_CDN_DIR=/path/to/vendor GIT8_CHROMIUM=/path/to/chromium
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const vendorDir = process.env.GIT8_CDN_DIR || "";
const chromeBin =
  process.env.GIT8_CHROMIUM ||
  process.env.CHROME_EXECUTABLE ||
  ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));

if (!chromeBin) {
  throw new Error("Chromium ikilisi bulunamadı; GIT8_CHROMIUM veya CHROME_EXECUTABLE ayarlayın.");
}

const artifactDir = fs.existsSync("/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/d22cd149-bc68-4760-a306-703e64c4e6d6")
  ? "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/d22cd149-bc68-4760-a306-703e64c4e6d6"
  : "";

const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
const versionMatch = indexHtml.match(/const VERSION="([^"]+)"/);
assert.ok(versionMatch, "index.html VERSION bulunamadı");
const version = versionMatch[1];

const baseFixture = fs.readFileSync(path.join(root, "tools/acceptance/v6280-fixture.js"), "utf8")
  .replace('const version="6.28.0"', `const version="${version}"`);

// v9.5.0 test fikstürü: GitHub dal/commit/PR durumu, tamamlanan + canlı çalışan aşamalar ve alternatif API'si
const v950Overlay = `
(function(){
  const baseFetch = window.fetch.bind(window);
  const jsonRes = (data, status = 200) => Promise.resolve(new Response(JSON.stringify(data), {
    status, headers: { "Content-Type": "application/json" }
  }));

  // Projeyi GitHub dalı, commit, PR ve doğrulama bilgileriyle zenginleştir
  const applyV950Project = (p) => {
    p.gitContext = { source: "github", repo: "nikocan/ornek-magaza", name: "oti/forma-ux-v95", base: "main", head: "cc72528f0912a" };
    p.githubRepo = "nikocan/ornek-magaza";
    p.msgs = [
      { role: "user", content: "Forma mağazasını Antigravity akışıyla yenile ve mobilde kartları düzenle." },
      {
        id: "m-done-v950",
        role: "assistant",
        content: [
          "## Pull Request ve Teknik Değişiklik Özeti",
          "- Ürün kartlarına hızlı sepet düğmesi ve 390px tek sütun ızgara eklendi (spectrum/forma.css).",
          "- oti/forma-ux-v95 dalında cc72528 commit'i ile PR #269 güncellendi.",
          "Kontrol: HTML bütünlüğü ve JavaScript sözdizimi doğrulandı",
          "Sıradaki: Ürün kartlarına beden seçici ekleyelim mi?"
        ].join("\\n"),
        log: {
          kind: "update",
          running: false,
          secs: 27,
          events: ["receiving", "structure", "styles", "scripts", "preview", "saving"],
          out: { add: 58, del: 14, kb: "21.6", first: false },
          verification: {
            status: "passed",
            note: "Belge bütünlüğü ve sözdizimi geçti",
            checks: [
              { id: "document", label: "HTML bütünlüğü", status: "passed" },
              { id: "script-syntax", label: "JavaScript sözdizimi", status: "passed" }
            ]
          },
          commit: {
            branch: "oti/forma-ux-v95",
            source: "github",
            sha: "cc72528f0912a",
            msg: "feat: forma vitrini ve mobil duzen"
          },
          workspace: { repo: "nikocan/ornek-magaza", branch: "oti/forma-ux-v95", isCloud: true, title: "Forma mağaza" },
          req: { plan: "1. Kart düzenini güncelle\\n2. Mobil taşmayı kapat", text: "Forma mağazasını yenile" },
          res: { patched: 4, summary: "Kartlar ve mobil akış güncellendi." },
          activities: [
            { id: "a1", tool: "design", status: "completed", text: "Yerleşim kararları çıkarıldı" },
            { id: "a2", tool: "generation", status: "completed", text: "Kart ve sepet kodu yazıldı", detail: "+58 / -14 satır" },
            { id: "a3", tool: "validation", status: "completed", text: "390px ve 1440px doğrulaması geçti" },
            { id: "a4", tool: "git", status: "completed", text: "cc72528 dal üzerine işlendi", detail: "oti/forma-ux-v95" }
          ]
        }
      }
    ];
    return p;
  };

  if (window.GM_WORKSPACE_QA?.project) {
    applyV950Project(window.GM_WORKSPACE_QA.project);
  }
  const seedKey = "gms_studio:qa-workspace";
  try {
    const raw = localStorage.getItem(seedKey);
    if (raw) {
      localStorage.setItem(seedKey, JSON.stringify(applyV950Project(JSON.parse(raw))));
    }
  } catch {}

  window.fetch = async (input, options = {}) => {
    const reqUrl = new URL(typeof input === "string" ? input : input.url, location.href);
    const p = reqUrl.pathname;
    if (p === "/api/apps/saved-app/git/compare") {
      return jsonRes({
        ahead: 2,
        behind: 0,
        intoHead: "99a01b2",
        head: "cc72528f0912a",
        pr: {
          number: 269,
          state: "open",
          title: "Forma mağazası mobil & kart güncellemesi",
          url: "https://github.com/nikocan/ornek-magaza/pull/269"
        }
      });
    }
    if (p === "/api/apps/saved-app/git/relations") {
      return jsonRes({ works: [], relations: [], conflicts: [] });
    }
    if (p === "/api/apps/saved-app/git") {
      return jsonRes({ setup: null, defaultBranch: "main", branches: ["main", "oti/forma-ux-v95"], repo: "nikocan/ornek-magaza" });
    }
    if (p === "/api/ai/copilot" && (options.method || "GET") === "POST") {
      return jsonRes({
        reply: JSON.stringify([
          { title: "Kompakt yatay kaydırma şeridi", rationale: "Mobilde ilk ekranda daha fazla ürün gösterir.", prompt: "Kartları yatay kaydırmalı hızlı vitrine çevir." },
          { title: "Beden & renk çipli kart", rationale: "Sepete eklemeden önce tek dokunuşta seçim sunar.", prompt: "Kartların altına beden/renk seçici çipler ekle." },
          { title: "Karşılaştırmalı vitrin tablosu", rationale: "Fiyat ve kumaş özelliklerini yan yana kıyaslar.", prompt: "Ürünleri karşılaştırma özellikli düzenli ızgarada göster." }
        ]),
        model: "gpt-5.4",
        spent: 0
      });
    }
    return baseFetch(input, options);
  };
})();
`;

const pageHtml = (vendorDir
  ? indexHtml.replace(/https:\/\/unpkg\.com\/[^"]+\//g, "/vendor/")
  : indexHtml
)
  .replace(/<link[^>]+fonts\.(googleapis|gstatic)[^>]+>/g, "")
  .replace("</head>", "<style>#qa-controls{display:none!important}</style></head>");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json"
};

const web = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    if (pathname === "/sw.js") {
      res.writeHead(404);
      res.end();
      return;
    }
    if (pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(pageHtml);
      return;
    }
    if (pathname === "/config.js") {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end(baseFixture + "\n" + v950Overlay);
      return;
    }
    if (pathname.startsWith("/vendor/") && vendorDir) {
      const f = path.resolve(vendorDir, path.basename(pathname));
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end(await readFile(f));
      return;
    }
    const target = path.resolve(root, "." + pathname);
    if (!target.startsWith(root)) {
      res.writeHead(403);
      res.end();
      return;
    }
    const data = await readFile(target);
    res.writeHead(200, { "Content-Type": mimeTypes[path.extname(target).toLowerCase()] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});

web.listen(0, "127.0.0.1");
await once(web, "listening");
const baseUrl = `http://127.0.0.1:${web.address().port}`;
const profileDir = await mkdtemp(path.join(tmpdir(), "gm-v950-"));

const chrome = spawn(
  chromeBin,
  [
    "--headless=new",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    `--user-data-dir=${profileDir}`,
    "--remote-debugging-port=0",
    "about:blank"
  ],
  { stdio: ["ignore", "ignore", "pipe"] }
);

let chromeStderr = "";
chrome.stderr.on("data", (d) => {
  if (chromeStderr.length < 2000) chromeStderr += d.toString();
});

async function cleanup() {
  try {
    chrome.kill();
  } catch {}
  try {
    web.closeAllConnections?.();
    web.close();
  } catch {}
  await Promise.race([once(chrome, "exit"), wait(1200)]).catch(() => {});
  await rm(profileDir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
}

let ws;
try {
  let port = 0;
  for (let i = 0; i < 200 && !port && chrome.exitCode === null; i++) {
    await wait(80);
    try {
      const raw = await readFile(path.join(profileDir, "DevToolsActivePort"), "utf8");
      port = Number(raw.split("\n")[0]);
    } catch {}
  }
  assert.ok(port, "Chrome DevToolsActivePort açılamadı: " + chromeStderr);

  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = pages.find((t) => t.type === "page");
  assert.ok(target?.webSocketDebuggerUrl, "CDP hedefi bulunamadı");

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await once(ws, "open");

  const pending = new Map();
  const runtimeErrors = [];
  let seq = 0;

  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.method === "Runtime.exceptionThrown") {
      const ex = msg.params?.exceptionDetails;
      runtimeErrors.push(ex?.exception?.description || ex?.text || "Runtime error");
    }
    if (msg.id && pending.has(msg.id)) {
      const fn = pending.get(msg.id);
      pending.delete(msg.id);
      fn(msg);
    }
  };

  const cdp = (method, params = {}) =>
    new Promise((resolveCb, rejectCb) => {
      const id = ++seq;
      pending.set(id, (m) => (m.error ? rejectCb(new Error(m.error.message)) : resolveCb(m.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });

  const js = async (expression) => {
    const r = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    }
    return r.result?.value;
  };

  const until = async (expr, label = expr) => {
    for (let i = 0; i < 120; i++) {
      if (await js(`Boolean(${expr})`)) return;
      await wait(100);
    }
    const diag = await js(`JSON.stringify({screen:document.querySelector(".app")?.dataset.screen||null,hash:location.hash,body:(document.body?.innerText||"").slice(0,220)})`).catch(() => "");
    throw new Error(`Beklenen koşul oluşmadı: ${label} | diag=${diag} | errors=${JSON.stringify(runtimeErrors)}`);
  };

  await cdp("Runtime.enable");
  await cdp("Page.enable");
  await cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "no-preference" }]
  });

  // 1) Masaüstü (1440x900) — Koyu ve Açık temada tüm v9.5.0 akışları
  for (const themeMode of ["dark", "light"]) {
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, mobile: false, deviceScaleFactor: 1 });
    await cdp("Page.navigate", { url: `${baseUrl}/?show=forma&t=${themeMode}#studio` });
    await until("document.querySelector('.ag-closing-report [data-section=\"publish-gate\"]')", "Kapanış raporu + Yayına Al");

    await js(`(() => {
      const root = document.documentElement;
      if (${JSON.stringify(themeMode)} === "light") {
        root.classList.remove("dark");
        root.setAttribute("data-theme", "light");
        root.setAttribute("data-spectrum", "light");
      } else {
        root.classList.add("dark");
        root.setAttribute("data-theme", "dark");
        root.setAttribute("data-spectrum", "dark");
      }
      return true;
    })()`);
    await wait(180);

    // Kapanış raporu bölümlerinin sırasını doğrula (Yayına Al kesinlikle en sonda)
    const reportState = await js(`(() => {
      const rep = document.querySelector(".ag-closing-report");
      const sections = [...rep.querySelectorAll("[data-section]")].map((el) => ({
        name: el.dataset.section,
        top: Math.round(el.getBoundingClientRect().top)
      }));
      const prText = rep.querySelector('[data-section="git-pr-card"]')?.innerText || "";
      const pubText = rep.querySelector('[data-section="publish-gate"]')?.innerText || "";
      const dupNextCount = document.querySelectorAll(".ag-annotatable-stream .rp-next").length;
      const firstToolWidth = Math.round(rep.querySelector(".ag-cr-tool")?.getBoundingClientRect().width || 0);
      const overflow = document.documentElement.scrollWidth - window.innerWidth;
      const thickLeftBorders = [...rep.querySelectorAll("*")].filter((el) => parseFloat(getComputedStyle(el).borderLeftWidth) >= 2).length;
      return { sections, prText, pubText, dupNextCount, firstToolWidth, overflow, thickLeftBorders };
    })()`);

    assert.equal(reportState.overflow, 0, `${themeMode} masaüstünde yatay taşma olmamalı`);
    assert.equal(reportState.thickLeftBorders, 0, "K2b ihlali: kalın sol vurgu çizgisi bulunmamalı");
    assert.equal(reportState.dupNextCount, 0, "Kapanış raporunda tekrar eden Sıradaki satırı olmamalı");
    assert.ok(reportState.firstToolWidth > 0 && reportState.firstToolWidth < 260, `İlk araç düğmesi satır boyu uzamalı (genişlik=${reportState.firstToolWidth})`);
    assert.deepEqual(
      reportState.sections.map((s) => s.name),
      ["technical-summary", "git-pr-card", "recommendations", "publish-gate"]
    );
    assert.ok(reportState.sections[0].top < reportState.sections[1].top);
    assert.ok(reportState.sections[2].top <= reportState.sections[3].top);
    assert.match(reportState.prText, /PR #269/);
    assert.match(reportState.prText, /cc72528/);
    assert.match(reportState.pubText, /YAYINA AL/i);

    // Kapatılmış aşama özetini açıp bir aşamaya tıklayarak detaylarının açıldığını doğrula
    await js(`document.querySelector(".ag-stage-stream .studio-details").click(); true`);
    await until("document.querySelector('.ag-stage-stream .ag-stage-item')");
    await js(`document.querySelector('.ag-stage-stream .ag-stage-item[data-stage="gelistirme"] .ag-stage-btn').click(); true`);
    await until("document.querySelector('.ag-stage-stream .ag-stage-item[data-stage=\"gelistirme\"] .ag-stage-details')");

    const stageDetailsText = await js(`document.querySelector('.ag-stage-stream .ag-stage-item[data-stage="gelistirme"] .ag-stage-details').innerText`);
    assert.match(stageDetailsText, /\+58\s*\/\s*−14/);

    // Çalışan turn simülasyonu (live active stage en altta + shimmer sınıfı)
    if (themeMode === "dark") {
      // Boş istem alanında hayalet öneri, Tab/tık aktivasyonu ve temizle (x) düğmesini test et
      await until("document.querySelector('.ghw .gh-empty-ghost .gh-empty-pill')");
      const initialPh = await js(`document.querySelector("textarea.gta").placeholder`);
      assert.match(initialPh, /beden seçici|390px|kart/i);

      await js(`document.querySelector(".ghw .gh-empty-pill").click(); true`);
      await wait(120);
      const acceptedVal = await js(`document.querySelector("textarea.gta").value`);
      assert.ok(acceptedVal.length > 15, "Öneri tıklanınca istem alanına yazılmalı");

      await js(`document.querySelector(".ghw .gh-clear-btn").click(); true`);
      await wait(100);
      const clearedVal = await js(`document.querySelector("textarea.gta").value`);
      assert.equal(clearedVal, "", "Minik temizle ikonu istem alanını boşaltmalı");

      // Akışta bir satıra tıklayıp not ekle & işaretle + alternatif öneriyi test et
      await js(`document.querySelectorAll(".ag-annotatable-stream .ag-seg-trigger")[1].click(); true`);
      await until("document.querySelector('.ag-seg-popover .ag-seg-note-in')");
      await js(`(() => {
        const inp = document.querySelector(".ag-seg-popover .ag-seg-note-in");
        const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
        proto.call(inp, "Butonları biraz daha ferah yapalım");
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        return true;
      })()`);
      await js(`document.querySelector(".ag-seg-popover .ag-seg-act").click(); true`);
      await until("document.querySelector('.ag-stream-notes-bar .ag-snb-chip')");
      const noteBarText = await js(`document.querySelector(".ag-stream-notes-bar").innerText`);
      assert.match(noteBarText, /1 işaretli not/);

      // İkinci satırı açıp Alternatif Öner'i tetikle
      await js(`document.querySelectorAll(".ag-annotatable-stream .ag-seg-trigger")[0].click(); true`);
      await until("document.querySelector('.ag-seg-popover')");
      await js(`[...document.querySelectorAll(".ag-seg-popover .ag-seg-act")].find(b => /Alternatif öner/.test(b.innerText)).click(); true`);
      await until("document.querySelectorAll('.ag-seg-alts .ag-seg-alt-card').length === 3");
      const altTitle = await js(`document.querySelector(".ag-seg-alts .ag-seg-alt-card b").innerText`);
      assert.ok(altTitle.length > 5);
    }

    if (artifactDir) {
      const shot = await cdp("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(
        path.join(artifactDir, `v950_studio_${themeMode}_desktop.png`),
        Buffer.from(shot.data, "base64")
      );
    }
  }

  // 2) Mobil (390x844) görünüm ve sıfır yatay taşma kontrolü
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, mobile: true, deviceScaleFactor: 2 });
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await cdp("Page.navigate", { url: `${baseUrl}/?show=forma&t=mobile#studio` });
  await until("document.querySelector('.ag-closing-report [data-section=\"publish-gate\"]')", "Mobil kapanış raporu");
  await wait(200);

  const mobileState = await js(`(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    hasPub: !!document.querySelector('[data-section="publish-gate"]'),
    hasClearBtn: !!document.querySelector('.gh-clear-btn')
  }))()`);
  assert.equal(mobileState.overflow, 0, "390px mobilde yatay taşma olmamalı");
  assert.equal(mobileState.hasPub, true);
  assert.equal(mobileState.hasClearBtn, true);

  if (artifactDir) {
    const shot = await cdp("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(artifactDir, "v950_studio_mobile.png"), Buffer.from(shot.data, "base64"));
  }

  // 3) Çalışan durumdaki aktif aşamanın en altta ve shimmer sınıflı olduğunu pure component smoke testiyle doğrula
  const shimmerCheck = await js(`(() => {
    const api = window.GitmappStudioStream;
    const runningStack = api.buildStudioStageStack({
      kind: "update",
      running: true,
      secs: 6,
      phase: "scripts",
      events: ["receiving", "structure", "styles", "scripts"]
    }, { progressText: "Etkileşimler koda işleniyor" });
    return {
      count: runningStack.stages.length,
      lastId: runningStack.stages.at(-1)?.id,
      lastActive: runningStack.stages.at(-1)?.active,
      firstDone: runningStack.stages[0]?.status
    };
  })()`);
  assert.equal(shimmerCheck.count, 3);
  assert.equal(shimmerCheck.firstDone, "done");
  assert.equal(shimmerCheck.lastId, "gelistirme");
  assert.equal(shimmerCheck.lastActive, true);

  assert.deepEqual(runtimeErrors, [], `Tarayıcı hatası oluştu: ${runtimeErrors.join(" | ")}`);
  console.log("✅ v950 kabul testi geçti (1440px koyu/açık + 390px mobil, 0 hata, 0px taşma).");
} finally {
  try {
    ws?.close();
  } catch {}
  await cleanup();
}
