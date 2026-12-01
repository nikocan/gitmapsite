// Focused visual-behavior checks for the shared host UI. Full route coverage is
// provided by tools/ui-audit.mjs; this fixture exercises long data and alerts.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const head = readFileSync(join(root, "index.html"), "utf8").split("</head>")[0];
const css = [...head.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>|<link\b[^>]*>/gi)].map(([tag, inline]) => {
  if (inline !== undefined) return inline;
  if (!/rel=["']stylesheet["']/i.test(tag)) return "";
  const href = tag.match(/href=["']([^"']+)/i)?.[1];
  if (!href || /^(https?:)?\/\//.test(href)) return "";
  const path = join(root, href.split("?")[0]);
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}).join("\n");

const longValue = "proje-kaynaklari/".repeat(14) + "ayrintilar";
const fixture = `
<div class="app work-shell management-shell nav-compact">
 <main class="main"><div class="view-in"><section>
  <header class="collection-hero workspace-page-header"><div><h1>Bağdaştırıcılar</h1><p>Hesapların ve proje araçların tek çalışma alanında.</p></div></header>
  <div class="adm-stats"><button class="box"><strong>12</strong><span>Çalışan görevler</span></button><button class="box"><strong>4</strong><span>Karar bekliyor</span></button></div>
  <div class="cs-tabs" role="tablist"><button role="tab" aria-selected="true">Bağlı hesaplar</button><button role="tab" aria-selected="false">Uygulama eklentileri</button><button role="tab" aria-selected="false">Özel bağlantılar</button></div>
  <div class="grid"><section class="box"><h2>Bağlantı ayarları</h2><label class="fl2"><span>Proje adı</span><input class="in" value="Gitmapp çalışma alanı"/></label><div class="seg"><button class="on">Tümü</button><button>Etkin</button></div></section><section class="box"><h2>Görevler</h2><p class="sub">Tamamlanan işler ve raporlar burada görünür.</p><div class="empty">Henüz bir rapor yok.</div></section></div>
  <div class="box" role="alert">Bağlantı kontrol edilemedi. <button class="btn g">Tekrar dene</button></div>
  <p class="cs-err" role="alert">Erişim sona erdi. Hesabını yeniden bağla.</p>
  <button class="adapter-row"><img alt="" width="56" height="36"/><b>Özel araç sunucusu</b><small>${longValue}</small></button>
  <div class="adm-table"><table><thead><tr><th>Görev</th><th>Kaynak</th><th>Sonuç</th><th>Tarih</th></tr></thead><tbody><tr><td>Yayın kontrolü</td><td><code>${longValue}</code></td><td>Hazır</td><td>01.12.2026 12:00</td></tr></tbody></table></div>
 </section></div></main>
</div>`;

let browser;
before(async () => { browser = await chromium.launch({ headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined
}); });
after(async () => { await browser?.close(); });

for (const appearance of ["light", "dark"]) {
  test(`${appearance}: shared headings, fields, tabs and alerts stay readable on a phone`, async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await page.setContent(`<html data-appearance="${appearance}"><head><style>${css}</style><style>:root{--app-h:844px;--safe-b:0px}</style></head><body>${fixture}</body></html>`);
      const result = await page.evaluate(() => {
        const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
        const luminance = s => rgb(s).slice(0, 3).reduce((sum, value, i) => {
          const v = value / 255;
          return sum + (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4) * [.2126, .7152, .0722][i];
        }, 0);
        const background = el => {
          for (let e = el; e; e = e.parentElement) {
            const color = getComputedStyle(e).backgroundColor, parts = rgb(color);
            if (parts.length === 3 || parts[3] >= .99) return color;
          }
          return getComputedStyle(document.documentElement).backgroundColor;
        };
        const checks = ["h1", ".collection-hero p", ".sub", ".empty", ".seg button.on", ".cs-tabs [aria-selected=true]", ".in", ".cs-err"];
        const contrast = checks.map(selector => {
          const el = document.querySelector(selector), fg = luminance(getComputedStyle(el).color), bg = luminance(background(el));
          return { selector, ratio: (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05) };
        });
        const view = document.querySelector(".view-in");
        return { contrast, pageOverflow: document.documentElement.scrollWidth - innerWidth, viewOverflow: view.scrollWidth - view.clientWidth,
          smallControls: [...document.querySelectorAll(".view-in button,.view-in input")].filter(el => el.getBoundingClientRect().height < 36).map(el => el.textContent) };
      });
      for (const item of result.contrast) assert.ok(item.ratio >= 4.5, `${item.selector}: ${item.ratio.toFixed(2)}:1`);
      assert.ok(result.pageOverflow <= 1, `Document overflow: ${result.pageOverflow}px`);
      assert.ok(result.viewOverflow <= 1, `Page content overflow: ${result.viewOverflow}px`);
      assert.deepEqual(result.smallControls, []);
      await page.locator(".adapter-row").focus();
      assert.equal(await page.locator(".adapter-row").evaluate(el => getComputedStyle(el).outlineStyle), "solid");
    } finally { await page.close(); }
  });
}
