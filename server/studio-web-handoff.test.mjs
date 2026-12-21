import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const helperSource = readFileSync(new URL("../spectrum/studio-web-intent.js", import.meta.url), "utf8");
const studioSource = readFileSync(new URL("../spectrum/seven-studio.js", import.meta.url), "utf8");
const workspaceSource = readFileSync(new URL("../spectrum/seven-workspace.js", import.meta.url), "utf8");
const window = {};
vm.runInNewContext(helperSource, { window, URL });
const web = window.GitmappStudioWeb;
vm.runInNewContext(readFileSync(new URL("../spectrum/source-cards.js", import.meta.url), "utf8"), { window, URL });
vm.runInNewContext(readFileSync(new URL("../spectrum/work-journal.js", import.meta.url), "utf8"), { window, URL });

test("website questions, bare addresses and Turkish domain suffixes trigger page research", () => {
  for (const text of ["www.terapika.com.tr nasıl bir site", "terapika.com.tr", "https://terapika.com.tr'yi incele", "(https://terapika.com.tr). Bu site nasıl?"]) {
    const intent = web.detectIntent(text);
    assert.equal(intent.kind, "page", text);
    assert.match(intent.url, /^https:\/\/(?:www\.)?terapika\.com\.tr\/$/, text);
    assert.equal(intent.inspectOnly, true, text);
  }
});

test("image and natural web searches are distinct from generation and project edits", () => {
  assert.equal(web.detectIntent("kozmetik ambalaj görselleri ara").kind, "images");
  assert.equal(web.detectIntent("bana kahve resmi bul").kind, "images");
  assert.equal(web.detectIntent("kozmetik ambalaj resimlerini bul").kind, "images");
  for (const text of ["kahve fotoğrafları ara", "kahve fotoğraflarını bul", "kahve fotoğraflar göster"]) {
    assert.equal(web.detectIntent(text)?.kind, "images", text);
  }
  for (const text of ["kahve görselleri", "kahve resimleri", "kahve fotoğraflar", "kahve fotoğrafları", "kahve fotoğraflarını", "coffee photos"]) {
    assert.equal(web.isImageSearchQuery(text), true, text);
    assert.equal(web.detectIntent(text), null, "a media noun alone must not start conversational research: " + text);
  }
  assert.equal(web.isImageSearchQuery("kahve yetiştiriciliği"), false);
  assert.equal(web.detectIntent("webde yeni tasarım örnekleri ara").kind, "search");
  assert.equal(web.detectIntent("örnek web sitelerini bul").kind, "search");
  assert.equal(web.detectIntent("Terapika nasıl bir site").kind, "search");
  assert.equal(web.detectIntent("https://example.com referansıyla yeni site oluştur").inspectOnly, false);
  for (const text of ["Merhaba", "hataları bul", "yeni kahve görseli oluştur", "server.mjs dosyasını incele", "Destek adresi bilgi@example.com", "`https://example.com` kodu düzelt", "webde arama yapma"]) {
    assert.equal(web.detectIntent(text), null, text);
  }
});

test("an explicit instruction not to visit or search suppresses automatic browsing", () => {
  for (const text of [
    "https://example.com adresini açma, yalnızca alan adını değerlendir",
    "example.com’u ziyaret etme",
    "Web’e girme, example.com alan adını değerlendir",
    "Bu web sitesini açma: example.com",
    "example.com için internet araması yapma",
    "example.com için web araştırması yapma",
    "Do not visit https://example.com; evaluate the domain name only",
    "Do not open https://example.com",
    "Don't visit https://example.com",
    "Don’t search for example.com",
    "Evaluate example.com without opening it",
    "İnternete bağlanmadan example.com alan adını değerlendir",
    "Web kullanmadan example.com alan adını değerlendir",
    "example.com adresini tarama",
    "https://images.example.com/photo.png adresini açma",
  ]) assert.equal(web.detectIntent(text), null, text);
});

test("affirmative Turkish scanning and research requests keep their inspection intent", () => {
  for (const text of ["Web üzerinde tarama yap", "Web üzerinde tarama başlat", "İnternette tarama gerçekleştir", "İnternette araştırma yap"]) {
    const intent = web.detectIntent(text);
    assert.equal(intent?.kind, "search", text);
    assert.equal(intent.inspectOnly, true, text);
  }
});

test("direct raster image addresses route to verified image research with the URL as query", () => {
  for (const ext of ["png", "jpg", "jpeg", "webp", "gif", "avif"]) {
    const url = `https://images.example.com/asset.${ext}?size=large`;
    const result = web.detectIntent(url + " görselini incele");
    assert.equal(result.kind, "images", ext);
    assert.equal(result.query, url, ext);
    assert.equal(result.url, url, ext);
  }
  assert.equal(web.detectIntent("images.example.com/photo.PNG").kind, "images");
  assert.equal(web.detectIntent("https://example.com/page?file=photo.png").kind, "page");
});

test("research handoff preserves provider status, fallback warnings and image attribution", () => {
  const normalized = web.normalizeResearch({
    query: "kahve", kind: "images", status: 401, warning: "Birincil sağlayıcı yanıt vermedi.",
    images: [{ url: "https://images.example.com/photo.jpg", sourceUrl: "https://example.com/credits/photo", thumbnail: "https://thumbs.example.com/photo.jpg", title: "Kahve", license: "CC BY-SA 4.0", credit: "Fotoğrafçı" }],
  });
  assert.equal(normalized.status, 401);
  assert.equal(normalized.warning, "Birincil sağlayıcı yanıt vermedi.");
  assert.equal(normalized.images[0].sourceUrl, "https://example.com/credits/photo");
  assert.equal(normalized.images[0].thumbnail, "https://thumbs.example.com/photo.jpg");
  assert.equal(normalized.images[0].license, "CC BY-SA 4.0");
  assert.equal(normalized.images[0].credit, "Fotoğrafçı");
  assert.equal(web.normalizeResearch({ query: "kahve", status: "search-results" }).status, "search-results");
});

test("only public HTTP web addresses survive the handoff", () => {
  for (const address of ["https://name:password@example.com/", "https://127.0.0.1/", "http://[::1]/", "https://host.internal/", "https://example.com:8443/", "javascript:alert(1)", "data:text/html,test", "http://localhost/"]) {
    assert.equal(web.publicAddress(address), "", address);
  }
  const result = web.normalizeResearch({ query: "örnek", kind: "images", sources: [
    { url: "https://example.com", title: "Örnek" }, { url: "https://example.com/", title: "Tekrar" },
    { url: "https://localhost/", title: "İç ağ" }, { url: "javascript:alert(1)", title: "Betik" },
  ], images: [
    { url: "https://images.example.com/1.jpg", sourceUrl: "https://example.com", title: "Fotoğraf" },
    { url: "http://127.0.0.1/private.png" }, { url: "data:image/png;base64,AAAA" },
  ] });
  assert.equal(result.sources.length, 1);
  assert.equal(result.images.length, 1);
  assert.equal(result.images[0].sourceUrl, "https://example.com/");
});

test("research normalization retains source media through Studio handoff without borrowing or unsafe URLs", () => {
  const source = {
    url: "https://publisher.example.com/article", title: "Kaynağın başlığı", snippet: "Kaynağın özeti",
    imageUrl: "https://cdn.example.com/article.webp", faviconUrl: "https://publisher.example.com/mark.svg",
    siteName: "Kaynak Yayıncı", imageAlt: "Makalenin görseli", publishedAt: "2026-12-12T12:00:00+03:00",
    discussionUrl: "https://news.ycombinator.com/item?id=42",
  };
  const result = web.normalizeResearch({ query: "kaynaklar", sources: [source,
    { url: "https://other.example.com/article", title: "Başka haber" },
    { url: "https://third.example.com/article", title: "Üçüncü haber", imageUrl: "javascript:alert(1)",
      faviconUrl: "https://name:password@example.com/icon.svg", discussionUrl: "https://127.0.0.1/",
      imageAlt: "Kullanılmayan görsel", publishedAt: "gerçek tarih değil" },
  ], images: [{ url: source.imageUrl, sourceUrl: source.url, title: source.imageAlt }] });
  const first = result.sources[0];
  for (const key of ["url", "title", "imageUrl", "faviconUrl", "siteName", "imageAlt", "discussionUrl"]) {
    assert.equal(first[key], source[key], key);
  }
  assert.equal(first.publishedAt, "2026-12-12T09:00:00.000Z");
  assert.equal(result.sources[1].imageUrl, undefined, "another source's image must not be borrowed");
  for (const key of ["imageUrl", "faviconUrl", "discussionUrl", "imageAlt", "publishedAt"]) {
    assert.equal(result.sources[2][key], undefined, key);
  }
  const saved = window.GitmappWorkJournal.cleanSources(result.sources)[0];
  assert.equal(saved.imageUrl, source.imageUrl);
  assert.equal(saved.faviconUrl, source.faviconUrl);
  assert.equal(saved.siteName, source.siteName);
  assert.equal(saved.publishedAt, first.publishedAt);
  const again = web.normalizeResearch(result);
  assert.equal(JSON.stringify(again.sources), JSON.stringify(result.sources), "repeat handoff keeps attribution intact");
});

function extract(start, end) {
  const begin = studioSource.indexOf(start), finish = studioSource.indexOf(end, begin + start.length);
  assert.ok(begin >= 0 && finish > begin, start);
  return studioSource.slice(begin, finish);
}

const result = {
  requestId: "request-42", kind: "page", query: "www.terapika.com.tr nasıl bir site", url: "https://www.terapika.com.tr/",
  sources: [{ url: "https://www.terapika.com.tr/", title: "Terapika", snippet: "Kaynak içeriği" }],
};

function handoff() {
  const project = { html: "<main>Çalışan proje</main>", title: "Açık proje", gitContext: { repo: "owner/project", name: "develop" }, draft: "Önceki taslak", media: [] };
  const calls = [], states = {}, events = [];
  const context = {
    window, URL, account: "user", sceneKey: "scene-1", renderEpoch: 3,
    epoch: { current: 3 }, detachRef: { current: false }, abortRef: { current: null },
    stRef: { current: project }, studioSceneKey: () => "scene-1", webResearchSeen: { current: null }, pendingWebOpen: { current: null },
    webExplorer: { current: (...args) => calls.push(args) }, setWebPending: value => { states.pending = value; },
    revealOutput: value => { states.output = value; }, track: (...args) => events.push(args),
    React: { useLayoutEffect: fn => { states.flush = fn; } }, toast: value => events.push(["toast", value]),
  };
  const code = extract(" function beginWebResearch(intent)", " function acceptWebMedia(image)");
  vm.createContext(context);
  const functions = vm.runInContext(code + "\n({beginWebResearch,acceptWebResearch,openStudioWeb,flushWebOpen})", context);
  return { ...functions, context, project, calls, states, events };
}

test("streamed research opens the Studio workspace without overwriting the project or draft", () => {
  const { beginWebResearch, acceptWebResearch, project, calls, states } = handoff();
  const previous = JSON.stringify(project);
  assert.equal(beginWebResearch(web.detectIntent(result.query)), true);
  assert.equal(states.output, "web");
  assert.equal(calls.length, 0, "opening the pending workspace must not duplicate search requests");
  assert.equal(acceptWebResearch(result), true);
  assert.equal(states.pending, null);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], result.url);
  assert.equal(calls[0][1].autoPreview, true);
  assert.equal(calls[0][1].research.sources[0].title, "Terapika");
  assert.equal(JSON.stringify(project), previous);
});

test("the same streamed and final research opens once; a new request may reload", () => {
  const { acceptWebResearch, calls } = handoff();
  assert.equal(acceptWebResearch(result), true);
  assert.equal(acceptWebResearch({ ...result }), true);
  assert.equal(calls.length, 1);
  assert.equal(acceptWebResearch({ ...result, requestId: "request-43" }), true);
  assert.equal(calls.length, 2);
});

test("a cold Studio queues the URL until the explorer mounts without losing metadata", () => {
  const { acceptWebResearch, openStudioWeb, flushWebOpen, context, calls } = handoff();
  const navigate = context.webExplorer.current;
  context.webExplorer.current = null;
  assert.equal(openStudioWeb("https://example.com"), true);
  assert.equal(acceptWebResearch(result), true);
  assert.equal(calls.length, 0);
  context.webExplorer.current = navigate;
  assert.equal(flushWebOpen(), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], result.url);
  assert.equal(calls[0][1].research.requestId, result.requestId);
  assert.equal(flushWebOpen(), false);
});

test("cancelling a queued preview remains effective after the conversation controller clears", () => {
  const { acceptWebResearch, flushWebOpen, context, calls } = handoff();
  const navigate = context.webExplorer.current;
  context.webExplorer.current = null;
  const signal = { aborted: false };
  context.abortRef.current = { signal };
  assert.equal(acceptWebResearch(result), true);
  signal.aborted = true;
  context.abortRef.current = null;
  context.webExplorer.current = navigate;
  assert.equal(flushWebOpen(), false);
  assert.equal(calls.length, 0);
});

test("late, detached or cancelled responses cannot switch the active workspace", () => {
  for (const stale of [
    context => { context.epoch.current++; },
    context => { context.detachRef.current = true; },
    context => { context.abortRef.current = { signal: { aborted: true } }; },
    context => { context.studioSceneKey = () => "another-scene"; },
  ]) {
    const { acceptWebResearch, context, calls, states } = handoff();
    stale(context);
    assert.equal(acceptWebResearch(result), false);
    assert.equal(calls.length, 0);
    assert.equal(states.output, undefined);
  }
});

test("image results and honest failure data use the same safe preview handoff", () => {
  const { acceptWebResearch, calls } = handoff();
  assert.equal(acceptWebResearch({ kind: "images", query: "kahve resimleri", images: [{ url: "https://images.example.com/coffee.jpg", sourceUrl: "https://example.com/coffee", title: "Kahve" }] }), true);
  assert.equal(calls[0][1].research.images.length, 1);
  assert.equal(acceptWebResearch({ kind: "search", query: "örnek", error: "Arama sağlayıcısına ulaşılamadı." }), true);
  assert.equal(calls[1][1].research.error, "Arama sağlayıcısına ulaşılamadı.");
  assert.equal(calls[1][1].research.sources.length, 0);
});

function submit(input, overrides = {}) {
  const calls = [];
  const context = {
    window, input, atts: [], flowRefs: [], chatMode: false, requestMode: "build", focused: false, editing: false,
    busy: false, todo: null, sceneWorking: false, plan: null, API_ON: true,
    handleConversationTool: () => false, researchQuery: () => null, ensureModel: () => true, takeImages: () => ({}),
    setInput: value => calls.push(["draft", value]), askStudio: value => calls.push(["ask", value]),
    gen: () => calls.push(["build"]), isQuestion: () => false, PLAN_REQUEST: /planla/,
    toast: value => calls.push(["toast", value]), ...overrides,
  };
  vm.runInNewContext(extract(" const submitInput=()=>{", " const send=e=>") + "\nsubmitInput();", context);
  return calls;
}

test("web inspection and image searches route through research in build mode", () => {
  for (const query of ["www.terapika.com.tr nasıl bir site", "https://example.com", "kahve görselleri ara"]) {
    const calls = submit(query);
    assert.equal(calls.filter(([kind]) => kind === "ask").length, 1, query);
    assert.equal(calls.some(([kind]) => kind === "build"), false, query);
  }
  assert.equal(submit("https://example.com tasarımını temel alıp site oluştur").at(-1)[0], "build");
  // v9.61 — Süren iş varken soru reddedilmez; sohbet sonunda "Bekliyor" olarak sıraya girer.
  const queued = [];
  const busyCalls = submit("https://example.com", { busy: true, followChat: { current: false }, enqueueItem: (list, item) => [...list, item], setQueue: fn => queued.push(...fn([])) });
  assert.equal(busyCalls.some(([kind]) => kind === "ask"), false);
  assert.equal(JSON.stringify(queued), JSON.stringify([{ text: "https://example.com", mode: "chat" }]));
  assert.equal(submit("https://example.com", { busy: true, atts: [{ id: 1 }] }).at(-1)[0], "toast");
});

test("explicit research commands and the shared Copilot query path recognize image nouns without an action verb", async () => {
  const calls = [], signal = new AbortController().signal;
  const begin = workspaceSource.indexOf("async function queryWeb(query,signal){");
  const end = workspaceSource.indexOf("async function shareFlowFile", begin);
  assert.ok(begin >= 0 && end > begin);
  const context = {
    window, API_ON: true, abortRef: { current: null }, todo: null, sceneWorking: false,
    stRef: { current: { msgs: [] } }, crypto: { randomUUID: () => "manual-research" },
    track() {}, setInput() {}, beginWebResearch() {},
    toast: message => assert.fail(message),
    cleanSources: window.GitmappWorkJournal.cleanSources,
    runActivity: (_kind, _prompt, action) => action(signal),
    api: async (method, path, body, requestSignal) => {
      calls.push({ method, path, body, signal: requestSignal });
      return { provider: "Fixture Images", sources: [], images: [{ url: "https://images.example.com/coffee.jpg", title: "Kahve" }] };
    },
  };
  vm.runInNewContext(workspaceSource.slice(begin, end) + extract(" function researchStudio(query,retrying=false){", " function askStudio("), context);
  for (const query of ["kahve görselleri", "kahve fotoğrafları"]) {
    for (const run of [() => context.queryWeb(query, signal), () => context.researchStudio(window.GitmappWorkJournal.researchQuery("/araştır " + query))]) {
      const before = calls.length;
      const result = await run();
      assert.equal(calls.length, before + 1, "each explicit search must issue one provider request");
      assert.equal(calls.at(-1).path, "/api/research/web");
      assert.equal(calls.at(-1).body.type, "images", query);
      assert.equal(calls.at(-1).body.query, query, "the user's original query stays intact");
      assert.equal(calls.at(-1).signal, signal);
      assert.equal(result.kind, "images", query);
      assert.equal(result.images.length, 1);
    }
  }
});

test("Copilot manual research summaries count images and report real provider failures", () => {
  const pages = readFileSync(new URL("../spectrum/seven-pages.js", import.meta.url), "utf8");
  const begin = pages.indexOf("    const summary=window.GitmappWorkJournal.researchSummary(research);");
  assert.ok(begin >= 0);
  const expression = pages.slice(begin, pages.indexOf("\n", begin)) + "\nsummary";
  const image = { url: "https://images.example.com/coffee.jpg", sourceUrl: "https://example.com/coffee", title: "Kahve" };
  const summary = research => vm.runInNewContext(expression, { window, research });
  assert.match(summary({ images: [image], sources: [] }), /1 görsel buldum/);
  assert.doesNotMatch(summary({ images: [image], sources: [] }), /sonuç bulamadım/);
  const partial = summary({ images: [image], sources: [], warning: "Birincil sağlayıcı yanıt vermedi." });
  assert.match(partial, /1 görsel buldum/);
  assert.match(partial, /Birincil sağlayıcı yanıt vermedi/);
  assert.equal(summary({ sources: [], error: "Giriş yapman gerekiyor." }), "Giriş yapman gerekiyor.");
  assert.equal(summary({ sources: [] }), "Aramada sonuç bulamadım.");
});

test("source cards retain errors, exact-source media and image attribution through open and save", () => {
  const html = (strings, ...values) => ({ strings: Array.from(strings), values });
  const React = { useState: initial => [typeof initial === "function" ? initial() : initial, () => {}] };
  const { ResearchSources } = window.GitmappWorkJournal.makeComponents({ React, html, Icon: () => null });
  const renderText = node => typeof node === "string" || typeof node === "number" ? String(node)
    : Array.isArray(node) ? node.map(renderText).join("")
    : node?.strings ? node.strings.map((part, index) => part + renderText(node.values[index])).join("") : "";
  const functions = node => Array.isArray(node) ? node.flatMap(functions)
    : typeof node === "function" ? [node] : node?.values ? node.values.flatMap(functions) : [];
  const templates = node => Array.isArray(node) ? node.flatMap(templates)
    : node?.strings ? [node, ...node.values.flatMap(templates)] : [];
  const prop = (node, name) => node.values[node.strings.findIndex(part => part.endsWith(" " + name + "="))];
  const failed = renderText(ResearchSources({ result: { sources: [], error: "Arama sağlayıcısına ulaşılamadı." } }));
  assert.match(failed, /role="alert"/);
  assert.match(failed, /Arama sağlayıcısına ulaşılamadı/);
  assert.doesNotMatch(failed, /Bu sorguda kaynak bulunamadı/);

  const opened = [], saved = [];
  const card = ResearchSources({ result: { sources: [{ url: "https://example.com/unrelated", title: "Başka kaynak" }], warning: "Yedek sağlayıcı kullanıldı.", images: [
    { url: "https://images.example.com/photo.jpg", sourceUrl: "https://example.com/attribution", title: "Fotoğraf", license: "CC BY-SA 4.0", credit: "Fotoğrafçı" },
  ] }, onOpen: source => opened.push(source), onSave: source => saved.push(source) });
  const rendered = renderText(card);
  assert.match(rendered, /1 görsel bulundu/);
  assert.match(rendered, /Yedek sağlayıcı kullanıldı/);
  assert.match(rendered, /CC BY-SA 4.0/);
  assert.match(rendered, /Fotoğrafçı/);
  assert.doesNotMatch(rendered, /Bu sorguda kaynak bulunamadı|gm-flow-images/);
  const previews = templates(card).filter(node => node.values.some(value => typeof value === "function" && value.name === "SourceCard"));
  assert.equal(previews.length, 2);
  const attributed = previews.find(node => prop(node, "item").url === "https://example.com/attribution");
  const unrelated = previews.find(node => prop(node, "item").url === "https://example.com/unrelated");
  assert.equal(prop(attributed, "item").imageUrl, "https://images.example.com/photo.jpg");
  assert.equal(prop(unrelated, "item").imageUrl, "", "an image must not be borrowed from another source");
  assert.equal(prop(attributed, "compact"), true);
  const SourceCard = attributed.values.find(value => typeof value === "function" && value.name === "SourceCard");
  const sourceCard = SourceCard({ item: prop(attributed, "item"), compact: prop(attributed, "compact"), onOpen: prop(attributed, "onOpen") });
  const open = functions(sourceCard).find(fn => fn.toString().includes("event.preventDefault"));
  assert.equal(typeof open, "function");
  let prevented = false;
  open({ preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(opened[0].url, "https://example.com/attribution");
  open({ ctrlKey: true, preventDefault: () => assert.fail("Modified links keep browser behavior") });
  assert.equal(opened.length, 1);
  const save = templates(attributed).find(node => prop(node, "aria-label") === "Fotoğraf kaydet");
  assert.ok(save);
  prop(save, "onClick")();
  assert.equal(saved[0].url, "https://example.com/attribution");
  assert.equal(saved[0].imageUrl, "https://images.example.com/photo.jpg");
  assert.equal(window.GitmappWorkJournal.cleanSources(saved)[0].imageUrl, saved[0].imageUrl);
});

test("Studio completion persists natural web research with the assistant message", () => {
  let state = { html: "<main>Mevcut proje</main>", msgs: [{ id: 7, role: "assistant", log: { running: true } }] };
  const research = { query: "kahve", kind: "images", sources: [], images: [{ url: "https://example.com/coffee.jpg", license: "CC BY 4.0", credit: "Fotoğrafçı" }], warning: "Yedek sağlayıcı kullanıldı." };
  const finish = extract("  const finish=(patch,content,err)=>", "  const record=(key)=>");
  const callStart = studioSource.indexOf("   finish({research:result.webResearch,");
  assert.ok(callStart >= 0);
  const call = studioSource.slice(callStart, studioSource.indexOf("\n", callStart));
  vm.runInNewContext(finish + "\n" + call, {
    id: 7, start: Date.now(), log: { speed: {}, workspace: {} }, lastRetry: { current: null },
    setSt: update => { state = update(state); }, reportRun: () => {},
    result: { reply: "Kaynakları inceledim.", webResearch: research }, commit: undefined, message: "Kaynakları inceledim.",
    curModel: "fixture", activityVerification: value => value, liveRef: { current: "" },
  });
  const restored = JSON.parse(JSON.stringify(state));
  assert.equal(restored.html, "<main>Mevcut proje</main>");
  assert.equal(restored.msgs[0].content, "Kaynakları inceledim.");
  assert.equal(restored.msgs[0].log.running, false);
  assert.equal(restored.msgs[0].research.kind, "images");
  assert.equal(restored.msgs[0].research.images[0].license, "CC BY 4.0");
  assert.equal(restored.msgs[0].research.warning, "Yedek sağlayıcı kullanıldı.");
});
