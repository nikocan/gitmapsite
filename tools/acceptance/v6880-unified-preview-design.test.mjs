import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { capturePage } from "../../server/web-explorer.mjs";
import { extractSectionOutline, prepareHtmlForModel } from "../../server/html-context.mjs";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.88.0 gereksiz Tasarım Sahnesi/çift paneller kaldırıldı; tek Önizleme, Canlı Web, Sihirli Yakala ve Tasarım Alanı birleştirildi", () => {
  const html = read("index.html");
  const rwpJs = read("spectrum/right-web-panel.js");
  const rwpCss = read("spectrum/right-web-panel.css");

  // 1. Sürüm ve CHANGELOG kontrolü
  assert.match(html, /const VERSION="6\.(8[8-9]|9\d)\.\d+"/);
  assert.match(html, /\{v:"6\.88\.0"/);

  // 2. Kafa karıştıran bağımsız Tasarım Sahnesi (DesignCanvas) ve eski WebReference kaldırıldı
  assert.doesNotMatch(html, /spectrum\/design-canvas\.js/);
  assert.doesNotMatch(html, /spectrum\/design-canvas\.css/);
  assert.doesNotMatch(html, /GitmappDesignCanvas/);
  assert.doesNotMatch(html, /<\$\{DesignCanvas\}/);
  assert.doesNotMatch(html, /<\$\{WebReference\}/);
  assert.doesNotMatch(html, /onOpenBoard|designBoard|>Fikir Tahtası</);
  assert.doesNotMatch(html, /vscode:mcp\/install/);
  assert.match(html, /if\(v==="tasarim-sahnesi"\)return "studio"/);

  // 3. Sağ panel ve Stüdyo tek Önizleme sahnesinde birleşti (çift panel savaşı yok)
  assert.match(html, /const \{RightWebPanel,LiveWebExplorer\}=window\.GitmappRightWebPanel/);
  assert.match(html, /class="ag-right-trigger"[^>]*>[\s\S]*?<span>Önizleme<\/span>/);
  assert.match(html, /if\(viewRef\.current==="studio"&&!cp\)\{\s*if\(rightWebOpen\)\{setRightWebOpen\(false\);return\}\s*if\(window\.__gmStudio\?\.paneOpen\)\{window\.__gmStudio\.closePane\?\.\(\);return\}\s*window\.__gmStudio\?\.openWorkspace\?\.\(\);/);
  assert.match(html, /getPreviewHtml:\(\)=>stRef\.current\?\.html\?preview\(stRef\.current\.html\):""/);
  assert.match(html, /getMedia:\(\)=>previewImagesRef\.current\|\|\[\]/);

  // 4. Stüdyo Önizleme sekmesi hiçbir zaman kilitli değil; sayfa, canlı üretim ve görselleri aynı alanda gösterir
  const previewTab = html.match(/<button[^>]*id="studio-tab-preview"[^>]*>/);
  assert.ok(previewTab, "studio-tab-preview bulunmalı");
  assert.doesNotMatch(previewTab[0], /disabled=/);
  assert.match(html, /class="ag-media-preview-stage"/);
  assert.match(html, /gm:preview-artifact/);
  assert.match(html, /<\$\{LiveWebExplorer\}\s+key=\$\{sceneKey\}\s+embedded=\$\{true\}/);

  // 5. RightWebPanel yalnızca 4 işlevsel sekme içerir ve LiveWebExplorer dışa aktarır
  const sandbox = {
    window: { addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, innerWidth: 1280 },
    localStorage: { getItem: () => null, setItem() {} },
    CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    Event: class { constructor(t) { this.type = t; } },
    ResizeObserver: class { observe() {} disconnect() {} },
    AbortController: class { constructor() { this.signal = {}; } abort() {} },
    URL,
    encodeURIComponent,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Promise,
    setTimeout,
    clearTimeout,
  };
  vm.runInNewContext(rwpJs, sandbox);
  assert.equal(typeof sandbox.window.GitmappRightWebPanel, "function");
  const mod = sandbox.window.GitmappRightWebPanel({
    React: { useState: (v) => [typeof v === "function" ? v() : v, () => {}], useEffect() {}, useRef: (v) => ({ current: v }), useCallback: (fn) => fn, useMemo: (fn) => fn() },
    html: () => null,
    Icon: () => null,
    api: async () => ({}),
    copyText: () => {},
    toast: () => {},
  });
  assert.equal(typeof mod.RightWebPanel, "function");
  assert.equal(typeof mod.LiveWebExplorer, "function");
  assert.doesNotMatch(rwpJs, /"templates",\s*"50 Şablon"/);
  assert.doesNotMatch(rwpJs, /"quick",\s*"Hızlı Eylemler"/);
  assert.match(rwpJs, /Tasarım Alanı’na Al · Aynı Tasarımda Düzenle/);
  assert.match(rwpJs, /Uygulamaya Çevir \(Stüdyo Ajanı\)/);
  assert.match(rwpJs, /Web Sayfasına Çevir \/ Uyarla \(Stüdyo Ajanı\)/);

  // 6. App -> Studio aktarımında openDesign ve autoRunPrompt korunur
  assert.match(html, /openDesign:!!payload\.openDesign,autoRunPrompt:!!payload\.autoRunPrompt/);
  assert.match(rwpCss, /\.ds-dom-actions/);
  assert.match(rwpCss, /\.ds-agent-card/);
});

test("v6.86.0 Sihirli Yakala ve LLM bağlamı sayfanın en altındaki altbilgiye (footer) kadar tüm bölümleri taşır", async () => {
  const sections = Array.from({ length: 24 }, (_, i) =>
    `<section id="bolum-${i + 1}" data-aos="fade-up" style="opacity:0"><h2>Bölüm ${i + 1}</h2><div class="card" data-bg="/img/bg-${i + 1}.jpg"><p>${"İçerik metni ".repeat(20)}</p></div></section>`
  ).join("\n");
  const rawPage = `<!doctype html><html lang="tr"><head><title>Tam Sayfa Test</title><style>${".kutu{padding:16px;color:#111827}".repeat(900)}</style></head><body>
    <header id="ust-menu"><nav><a href="#bolum-1">Menü</a></nav><h1><span class="grad">Yeni Nesil</span> Çözüm</h1></header>
    <main>${sections}</main>
    <footer id="sayfa-sonu-footer"><h3>En Alt Altbilgi</h3><p>Tüm hakları saklıdır 2026</p></footer>
  </body></html>`;

  const captured = await capturePage("https://ornek.site/urun", {
    get: async (u) => {
      const href = typeof u === "string" ? u : u.href;
      if (href === "https://ornek.site/urun") {
        return { url: href, status: 200, type: "text/html", buf: Buffer.from(rawPage) };
      }
      return { url: href, status: 404, type: "text/plain", buf: Buffer.from("Not found") };
    },
  });

  // Sayfanın sonundaki footer, data-gm-fullpage görünürlük stili ve çözülmüş data-bg korunmalı
  assert.match(captured.html, /data-gm-fullpage="1"/);
  assert.match(captured.html, /id="sayfa-sonu-footer"/);
  assert.match(captured.html, /https:\/\/ornek\.site\/img\/bg-24\.jpg/);
  assert.ok(captured.sections.some((s) => s.tag === "footer"), "Yakalama çıktısı footer bölümünü içermeli");

  // Bölüm haritası ve model bağlam hazırlığı sayfanın sonuna kadar tüm yapıyı özetlemeli
  const outline = extractSectionOutline(captured.html);
  assert.ok(outline.length >= 20);
  assert.match(outline.at(-1), /<footer#sayfa-sonu-footer>/);

  const prepared = prepareHtmlForModel(captured.html, {
    model: "deepseek-chat",
    mode: "generate",
    maxChars: 18000,
    prompt: "Bu tasarımı sayfanın sonuna kadar eksiksiz çalışan bir uygulamaya çevir",
  });
  assert.equal(prepared.compacted, true);
  assert.match(prepared.note, /SAYFA BAŞTAN SONA BÖLÜM HARİTASI/);
  assert.match(prepared.note, /sayfa-sonu-footer|En Alt Altbilgi/);
});

test("v6.86.0 Tasarım Alanı karmaşık satır içi başlıkları düzenler ve yapısal bölüm işlemlerini destekler", () => {
  const html = read("index.html");
  // Karmaşık satır içi metinleri (örn. <h1><span>...</span></h1> veya <button><svg/><span>...</span></button>) destekleyen labelNode
  assert.match(html, /function readLabel\(n\)/);
  assert.match(html, /beforeHtml:node\.innerHTML/);
  // 80 bölüme kadar katman keşfi ve yapısal DOM işlemleri (Yukarı, Aşağı, Çoğalt, Sil) + Ajan dönüşümü
  assert.match(html, /\.slice\(0,80\)/);
  assert.match(html, /function mutateDom\(op\)/);
  assert.match(html, /function transformWithAgent\(mode\)/);
  assert.match(html, /handleDesignAgentTransform/);
});
