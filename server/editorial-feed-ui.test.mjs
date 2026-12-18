// CI acceptance: the real shell and source cards, an isolated identity, and deterministic test media.
// No provider requests or billable generations. Run with GIT8_CHROMIUM; GIT8_CDN_DIR is optional.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { openSync, readSync, closeSync } from "node:fs";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { basename, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const repo = fileURLToPath(new URL("../", import.meta.url));
// Some development images retain a /usr/bin/chromium wrapper after removing its binary.
function executable(path) {
  let fd;
  try { fd = openSync(path, "r"); const magic = Buffer.alloc(4); readSync(fd, magic, 0, 4, 0); return magic.equals(Buffer.from([127, 69, 76, 70])); }
  catch { return false; } finally { if (fd !== undefined) closeSync(fd); }
}
const chrome = process.env.GIT8_CHROMIUM || ["/opt/google/chrome/chrome", "/usr/lib/chromium/chromium", "/usr/lib/chromium-browser/chromium-browser", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(executable);
const read = path => readFile(resolve(repo, path), "utf8");
// Published source/OG URLs are retained verbatim. CDP substitutes test-only PNG bytes, never live media.
const story = {
  id: "editorial-one", title: "OpenPilot 1.0", url: "https://blog.comma.ai/openpilot1.0/", siteName: "comma.ai blog", category: "web",
  imageUrl: "https://blog.comma.ai/img/3e0ba8938c14de00/launch/cover.jpg", faviconUrl: "https://blog.comma.ai/favicon.ico",
  description: "Arayüz kabul testi: kaynak görseli, başlık ve kullanım önerileri birlikte gösterilir.",
  publishedAt: "2026-12-15T19:02:00.000Z", discussionUrl: "https://news.ycombinator.com/item?id=1",
};
const items = [story, {
  id: "editorial-two", title: "Introducing ChatGPT", url: "https://openai.com/index/introducing-chatgpt/", siteName: "OpenAI", category: "ai",
  description: "Arayüz kabul testi: kapak bulunmadığında kaynak adı ve bağlantısı korunur.",
}, {
  id: "editorial-three", title: "Fibmalloc", url: "https://github.com/rfgplk/fibmalloc", siteName: "GitHub", category: "oss",
  imageUrl: "https://opengraph.githubassets.com/d717b61af3ef6e58aeb37e9deb5a2c88e44ed059af57ee3c3e37464b01db38f4/rfgplk/fibmalloc",
  faviconUrl: "https://github.githubassets.com/favicons/favicon.png",
}];
const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGOYs+MOAAQkAjFznzquAAAAAElFTkSuQmCC";

function installFixture(items, version) {
  const params = new URLSearchParams(location.search), theme = params.get("theme") || "dark";
  for (const key of Object.keys(localStorage)) if (/^gms_(?:cp:|cpDraft:|updTried$|vbarOff$)/.test(key)) localStorage.removeItem(key);
  for (const [key, value] of Object.entries({ sidebarClosed: true, cpOpen: false, nrSeen: false, nrExplain: true, tourDone: false, workspaceAppearance: theme, spectrumTheme: theme })) localStorage.setItem("gms_" + key, JSON.stringify(value));
  localStorage.setItem("gms_workspaceAppearanceVersion", "3");
  localStorage.setItem("gms_workspaceAppearanceExplicit", "true");
  window.GitmappAppearance?.setPreference(theme);
  const qa = window.EDITORIAL_QA = { requests: [], build: "999.0.0", version, load: Number(sessionStorage.getItem("editorial-load") || 0) + 1 };
  sessionStorage.setItem("editorial-load", String(qa.load));
  const old = window.fetch, json = value => Promise.resolve(new Response(JSON.stringify(value), { status: 200, headers: { "Content-Type": "application/json" } }));
  const user = { id: "qa-workspace", name: "Arayüz kabul testi", email: "fixture@example.test", admin: false, verified: false, credits: 100, github: "fixture" };
  const selected = params.get("case") === "empty" ? [] : items.map(item => ({ ...item,
    imageUrl: params.get("case") === "broken" && item.imageUrl ? "https://media.example.test/broken.png" : item.imageUrl,
    faviconUrl: params.get("case") === "broken" ? "https://media.example.test/broken-icon.png" : item.faviconUrl,
  }));
  const briefing = { executiveSummary: "Arayüz kabul testi. Bu içerik canlı bir gündem veya kullanıcı kaydı değildir.", techTrends: selected, digestItems: selected,
    todayChecklist: ["Kaynakları incele"], productIdeas: [{ title: "Seçtiğin kaynağı değerlendir", whyNow: "Kabul testi için kullanım önerisi.", studioPrompt: "Kaynağı incele." }],
    github: { linked: true, dataAvailable: true, stats: { repoCount: 1, pushed24h: 0 }, repos: [], apps: [{ id: "fixture-project", title: "Kabul testi projesi", status: "draft" }] } };
  const response = { day: "2026-12-15", briefing, prefs: { focusTopics: ["web", "ai", "design", "product"], includeGithub: true }, historyDays: [{ day: "2026-12-15" }, { day: "2026-12-14" }] };
  window.fetch = async (input, options = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url, location.href), path = url.pathname;
    const method = options.method || input.method || "GET";
    if (path.startsWith("/api/")) qa.requests.push({ path, method });
    if (["/api/auth/me", "/api/me"].includes(path)) return json({ ...user, user });
    if (path === "/api/health") return json({ ok: true, ai: true, engine: true, github: true, build: qa.build });
    if (path.startsWith("/api/me/daily-briefing")) return json(response);
    if (path === "/api/daily-briefing/public") return json({ day: response.day, items: selected });
    if (path === "/api/research/web") return json({ query: items[0].url, sources: [{ ...items[0], snippet: items[0].description }], images: [] });
    if (["/api/dot/state", "/api/admin/dot/state"].includes(path)) return json({ messages: [], work: null, voice: false, tts: false, voiceProviders: {}, reminders: [], myApps: [], recommendedSkills: [] });
    return old(input, options);
  };
}

// Measure only application controls and CSS colors; publisher image pixels are deliberately excluded.
function measure() {
  const visible = element => element.getClientRects().length && getComputedStyle(element).visibility !== "hidden";
  const controls = [...document.querySelectorAll(".brief-page :is(.brief-icon-button,.brief-categories>button,.gm-source-actions>button,.brief-checklist summary,.brief-project-list button,.brief-project-list a,.brief-text-button,.brief-header-tools select),.gm-tool-web .gm-source-actions>button")].filter(visible).map(element => {
    const rect = element.getBoundingClientRect(); return { label: element.getAttribute("aria-label") || element.textContent.trim(), width: rect.width, height: rect.height };
  });
  const tokens = ["--spectrum-bg", "--spectrum-text", "--spectrum-accent", "--spectrum-button-primary", "--prompt-send-fill", "--spectrum-focus", "--spectrum-state-waiting"];
  const probe = document.createElement("span"); document.body.append(probe);
  const colors = Object.fromEntries(tokens.map(token => { probe.style.color = "var(" + token + ")"; return [token, getComputedStyle(probe).color]; })); probe.remove();
  function bright(color) {
    const rgb = color.match(/^rgba?\(([^)]+)/)?.[1].split(/[, /]+/).map(Number); if (!rgb || rgb.length < 3 || rgb[3] === 0) return false;
    const [r, g, b] = rgb.slice(0, 3).map(value => value / 255), high = Math.max(r, g, b), low = Math.min(r, g, b), delta = high - low, light = (high + low) / 2;
    if (!delta) return false;
    const saturation = delta / (1 - Math.abs(2 * light - 1));
    const hue = ((high === r ? (g - b) / delta : high === g ? (b - r) / delta + 2 : (r - g) / delta + 4) * 60 + 360) % 360;
    return hue >= 40 && hue <= 85 && saturation > .45 && light > .4 || saturation > .85 && light > .57;
  }
  const brightColors = Object.entries(colors).filter(([, color]) => bright(color));
  for (const element of document.querySelectorAll(".brief-page :is(h1,h2,h3,button,select,summary),.cp-send")) {
    if (!visible(element)) continue;
    const style = getComputedStyle(element);
    for (const property of ["color", "backgroundColor", "borderBottomColor"]) if (bright(style[property])) brightColors.push([element.className + ":" + property, style[property]]);
  }
  const box = selector => { const r = document.querySelector(selector)?.getBoundingClientRect(); return r ? { top: r.top, bottom: r.bottom, width: r.width, height: r.height } : null; };
  const feed = document.querySelector('.brief-page'), feedBox = feed?.getBoundingClientRect();
  const overflowElements = feedBox ? [...feed.querySelectorAll('*')].filter(element => {
    if (element.closest('.brief-categories') || !visible(element)) return false;
    const rect = element.getBoundingClientRect(); return rect.right > feedBox.right + 1 || rect.left < feedBox.left - 1;
  }).slice(0, 10).map(element => ({ tag: element.tagName, class: element.className, right: element.getBoundingClientRect().right, width: element.getBoundingClientRect().width })) : [];
  return { width: innerWidth, theme: document.documentElement.dataset.appearance, overflowElements,
    overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth,
    feedOverflow: (document.querySelector(".brief-page")?.scrollWidth || 0) - (document.querySelector(".brief-page")?.clientWidth || 0),
    firstNews: box(".brief-news .gm-source-card"), projects: box(".brief-projects"), controls, colors, brightColors,
    banners: [...document.querySelectorAll(".vbar,.upd-bar,.nr-hint,.nr-bub,.sqg-bg")].filter(visible).map(element => element.className),
  };
}

test("editorial feed and chat preserve responsive source cards, calm themes and unsent drafts", { skip: !chrome && !process.env.GITHUB_ACTIONS, timeout: 240000 }, async t => {
  assert.ok(chrome, "Install Chromium or set GIT8_CHROMIUM; this acceptance test is required in CI");
  const page = await read("index.html"), version = page.match(/const VERSION="([^"]+)"/)[1];
  const fixture = (await read("tools/acceptance/v6280-fixture.js")).replace("6.28.0", version) + "\n(" + installFixture + ")(" + JSON.stringify(items) + "," + JSON.stringify(version) + ");";
  const html = (process.env.GIT8_CDN_DIR ? page.replace(/https:\/\/unpkg.com\/[^"\s]+\//g, "/vendor/") : page)
    .replace(/<link[^>]+fonts\.(googleapis|gstatic)[^>]+>/g, "").replace("</head>", "<style>#qa-controls{display:none!important}</style></head>");
  const mime = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".json": "application/json" };
  const web = createServer(async (req, res) => {
    try {
      const path = new URL(req.url, "http://localhost").pathname, file = resolve(repo, "." + path);
      if (path !== "/" && !file.startsWith(repo) || path === "/sw.js") throw Error("Unavailable fixture path");
      const body = path === "/" ? html : path === "/config.js" ? fixture : path.startsWith("/vendor/") && process.env.GIT8_CDN_DIR ? await readFile(resolve(process.env.GIT8_CDN_DIR, basename(path))) : await readFile(file);
      res.writeHead(200, { "Content-Type": path === "/" ? mime[".html"] : mime[extname(file)] || "application/octet-stream" }); res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  web.listen(0, "127.0.0.1"); await once(web, "listening");
  const origin = "http://127.0.0.1:" + web.address().port, profile = await mkdtemp(resolve(tmpdir(), "editorial-feed-"));
  const proc = spawn(chrome, ["--headless=new", "--disable-dev-shm-usage", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--user-data-dir=" + profile, "--remote-debugging-port=0", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  let startup = "", ws;
  proc.stderr.on("data", data => { if (startup.length < 1800) startup += data.toString().slice(0, 500); });
  proc.on("error", error => { startup += error.message; });
  t.after(async () => { ws?.close(); proc.kill(); web.closeAllConnections(); web.close(); if (proc.exitCode === null) await Promise.race([once(proc, "exit"), wait(1000)]); await rm(profile, { recursive: true, force: true, maxRetries: 4 }); });
  let port;
  for (let i = 0; i < 200 && !port && proc.exitCode === null; i++) { await wait(100); try { port = Number((await readFile(resolve(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]); } catch {} }
  assert.ok(port, "Chromium failed to start: " + startup);
  const tabs = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
  ws = new WebSocket(tabs.find(tab => tab.type === "page").webSocketDebuggerUrl); await once(ws, "open");
  let id = 0; const pending = new Map(), errors = [], reports = [];
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const requestId = ++id, timer = setTimeout(() => { pending.delete(requestId); reject(Error("CDP timeout: " + method)); }, 15000);
    pending.set(requestId, message => { clearTimeout(timer); message.error ? reject(Error(message.error.message)) : resolve(message.result); });
    ws.send(JSON.stringify({ id: requestId, method, params }));
  });
  const media = new Set(items.flatMap(item => [item.imageUrl, item.faviconUrl, new URL("/favicon.ico", item.url).href]).filter(Boolean));
  media.add("https://github.com/favicon.ico");
  ws.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    if (message.method === "Fetch.requestPaused") {
      const { requestId, request } = message.params;
      const operation = request.url.startsWith(origin + "/") ? call("Fetch.continueRequest", { requestId })
        : call("Fetch.fulfillRequest", { requestId, responseCode: media.has(request.url) ? 200 : 404, responseHeaders: [{ name: "Content-Type", value: "image/png" }], body: media.has(request.url) ? png : "" });
      operation.catch(error => errors.push(error.message));
    }
    if (pending.has(message.id)) { const resolve = pending.get(message.id); pending.delete(message.id); resolve(message); }
  };
  async function js(expression) {
    const result = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  async function until(expression) {
    for (let i = 0; i < 120; i++) { if (await js("Boolean(" + expression + ")")) return; await wait(100); }
    throw Error("Missing: " + expression + "; " + errors.join("\n") + "; " + await js("document.body?.innerText.slice(0,300)"));
  }
  const output = resolve(repo, "validation/screens/v8180");
  if (process.env.GITHUB_ACTIONS) await mkdir(output, { recursive: true });
  async function record(name) {
    const metrics = await js("(" + measure + ")()"); reports.push({ name, ...metrics });
    t.diagnostic(JSON.stringify({ name, width: metrics.width, theme: metrics.theme, overflow: metrics.overflow, feedOverflow: metrics.feedOverflow,
      newsY: metrics.firstNews?.top, projectsY: metrics.projects?.top,
      minimumControl: metrics.controls.length ? [Math.min(...metrics.controls.map(c => c.width)), Math.min(...metrics.controls.map(c => c.height))].map(Math.round) : [],
      colors: metrics.colors, brightColors: metrics.brightColors, banners: metrics.banners }));
    if (process.env.GITHUB_ACTIONS) {
      const shot = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
      await writeFile(resolve(output, name + ".png"), Buffer.from(shot.data, "base64"));
      await writeFile(resolve(output, "metrics.json"), JSON.stringify(reports, null, 2) + "\n");
    }
    return metrics;
  }
  function check(metrics, name) {
    assert.ok(metrics.overflow <= 1 && metrics.feedOverflow <= 1, name + ": horizontal overflow " + JSON.stringify(metrics));
    assert.deepEqual(metrics.brightColors, [], name + ": glaring yellow/neon shell color");
    assert.deepEqual(metrics.banners, [], name + ": stale startup notice");
    for (const control of metrics.controls) assert.ok(control.width >= 43.9 && control.height >= 43.9, name + ": touch target below 44px " + JSON.stringify(control));
  }
  await call("Runtime.enable"); await call("Page.enable");
  await call("Fetch.enable", { patterns: [{ urlPattern: "*", resourceType: "Image", requestStage: "Request" }] });
  await call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  async function open(width, theme, scenario = "default") {
    await call("Emulation.setDeviceMetricsOverride", { width, height: width < 800 ? 900 : 1024, deviceScaleFactor: 1, mobile: width < 800 });
    await call("Emulation.setTouchEmulationEnabled", { enabled: width < 1000 });
    await call("Page.navigate", { url: origin + "/?theme=" + theme + "&case=" + scenario + "#gunluk" });
    await until("document.querySelector('.brief-layout') && document.querySelector('.brief-projects') && document.documentElement.dataset.appearance === " + JSON.stringify(theme));
    await js("document.fonts.ready");
  }
  for (const width of [320, 390, 834, 1440]) for (const theme of ["dark", "light"]) {
    await open(width, theme);
    await until("document.querySelector('.brief-news .gm-source-cover img')?.naturalWidth > 0");
    const name = "feed-" + width + "-" + theme, metrics = await record(name); check(metrics, name);
    if (width < 800) assert.ok(metrics.firstNews.bottom <= metrics.projects.top, name + ": news must precede projects on mobile");
    assert.equal(await js("document.querySelector('.brief-news .gm-source-card h3 a').href"), story.url);
    assert.equal(await js("document.querySelector('.brief-news .gm-source-cover img').currentSrc"), story.imageUrl);
    assert.equal(await js("document.querySelector('.brief-news .gm-publisher-icon').src"), story.faviconUrl);
    assert.equal(await js("document.querySelectorAll('.brief-news .gm-source-card.no-image').length"), 1, "missing metadata must not invent an image");
  }
  // Category selection is an accessible toggle, including an empty category and recovery.
  await open(390, "dark");
  assert.equal(await js("document.querySelector('.brief-categories').getAttribute('aria-label')"), "Haber kategorileri");
  await js("[...document.querySelectorAll('.brief-categories button')].find(b=>b.textContent==='Yapay zekâ').click()");
  await until("document.querySelectorAll('.brief-news .gm-source-card').length === 1 && document.querySelector('.brief-news h3').textContent === 'Introducing ChatGPT'");
  assert.equal(await js("document.querySelectorAll('.brief-categories [aria-pressed=true]').length"), 1);
  assert.equal(await js("document.querySelector('.brief-categories [aria-pressed=true]').textContent"), "Yapay zekâ");
  await js("[...document.querySelectorAll('.brief-categories button')].find(b=>b.textContent==='Tasarım').click()");
  await until("document.querySelector('.brief-empty') && !document.querySelector('.brief-news .gm-source-card')");
  check(await record("empty-category-390-dark"), "empty category");
  await js("document.querySelector('.brief-empty button').click()");
  await until("document.querySelectorAll('.brief-news .gm-source-card').length === 3");
  // The source handoff populates an editable draft, without submitting or reloading it.
  await js("document.querySelector('.brief-news .gm-source-actions button').click()");
  const composer = "textarea[aria-label='Asistana mesaj']";
  await until("document.querySelector(" + JSON.stringify(composer) + ")?.value.includes(" + JSON.stringify(story.url) + ")");
  const draft = await js("document.querySelector(" + JSON.stringify(composer) + ").value"), load = await js("EDITORIAL_QA.load");
  const aiPosts = "EDITORIAL_QA.requests.filter(r=>r.method==='POST' && r.path.startsWith('/api/ai/')).length";
  assert.equal(await js(aiPosts), 0, "asking about a source must not auto-submit");
  assert.ok(draft.includes(story.title) && draft.includes(story.url));
  await wait(22000); // The removed startup updater used to reload after 20 seconds.
  assert.equal(await js("EDITORIAL_QA.load"), load, "a newer available build must not reload an unsent draft");
  assert.equal(await js("document.querySelector(" + JSON.stringify(composer) + ").value"), draft);
  assert.equal(await js(aiPosts), 0);
  check(await record("oti-draft-390-dark"), "Oti draft");
  // An explicitly submitted bare URL uses the production conversation WebCard and real source metadata.
  await js("(()=>{const el=document.querySelector(" + JSON.stringify(composer) + ");Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el," + JSON.stringify(story.url) + ");el.dispatchEvent(new Event('input',{bubbles:true}));})()");
  await until("document.querySelector('.cp-send:not(:disabled)')");
  await js("document.querySelector('.cp-send').click()");
  await until("document.querySelector('.gm-tool-web .gm-source-card h3 a')?.href === " + JSON.stringify(story.url) + " && document.querySelector('.gm-tool-web .gm-source-cover img')?.naturalWidth > 0");
  assert.equal(await js("document.querySelector('.gm-tool-web .gm-source-cover img').currentSrc"), story.imageUrl);
  assert.equal(await js("document.querySelector('.gm-tool-web .gm-publisher').textContent.trim()"), story.siteName);
  assert.equal(await js(aiPosts), 0, "opening a URL is a local card plus metadata lookup, not AI generation");
  assert.equal(await js("EDITORIAL_QA.requests.filter(r=>r.path==='/api/research/web').length"), 1);
  check(await record("chat-source-390-dark"), "chat source");
  await open(320, "light", "broken");
  await until("!document.querySelector('.brief-news .gm-source-cover') && !document.querySelector('.brief-news .gm-publisher-icon')");
  assert.equal(await js("document.querySelectorAll('.brief-news .gm-source-card.no-image').length"), 3);
  assert.equal(await js("document.querySelector('.brief-news .gm-source-card h3 a').href"), story.url);
  assert.equal(await js("document.querySelector('.brief-news .gm-publisher').textContent.trim()"), story.siteName);
  check(await record("broken-media-320-light"), "broken media");
  await open(390, "dark", "empty"); await until("document.querySelector('.brief-empty')");
  assert.equal(await js("document.querySelectorAll('.brief-news .gm-source-card').length"), 0);
  check(await record("empty-feed-390-dark"), "empty feed");
  // Standalone component checks in the same Chromium session. No external accounts.
  for (const width of [390, 1440]) {
    await call("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:width<800});
    const output = await js(`(async()=>{
      const host=document.createElement("div");
      host.style.width="100%";
      document.querySelector("#root").appendChild(host);
      const root=ReactDOM.createRoot(host), h=React.createElement;
      const q=s=>host.querySelector(s);
      const show=(component,props)=>ReactDOM.flushSync(()=>root.render(h("div",{className:"app work-shell",style:{display:"block"}},component===Git8Editor?h("div",{className:"git8-workspace editing"},h(component,props)):h(component,props))));
      const result={};
      try{
        show(Git8Editor,{editor:{draft:{...emptyGit8Rule,message:"Kontrol"}},connected:true});
        q('[data-target="flow-message"]').click();
        result.focus=document.activeElement===q("#flow-message");
        result.icons=q(".git8-map").querySelectorAll("svg").length;
        result.mapFits=q(".git8-map").scrollWidth<=q(".git8-map").clientWidth+1;
        show(GM_CONNECTOR_CENTER({React,Icon}),{});
        result.cards=host.querySelectorAll(".gcc-card").length;
        result.panel=getComputedStyle(q(".pr-connect .pr-side")).display!=="none";
        show(GitmappAssistantCreator({React,html,Icon}).AssistantCreatorModal,{open:true,onClose(){}});
        result.steps=host.querySelectorAll(".pr-steps button").length;
        result.preview=!!q(".pr-preview");
        result.noMotion=getComputedStyle(q(".pr-orb")).animationName==="none";
        return result;
      }finally{root.unmount();host.remove()}
    })()`);
    t.diagnostic(JSON.stringify({width,...output}));
    assert.equal(output.focus,true);
    assert.equal(output.icons,3);
    assert.equal(output.mapFits,true);
    assert.ok(output.cards>=4);
    assert.equal(output.panel,width>=1000);
    assert.equal(output.steps,2);
    assert.equal(output.preview,true);
    assert.equal(output.noMotion,true);
  }
  assert.deepEqual(errors, [], "frontend runtime exceptions");
});
