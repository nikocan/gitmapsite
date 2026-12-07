import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(p, "utf8");

function relativeLuminance(hex) {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(n.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a, b) {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test("v6.74.2 ChatGPT tarzı mavi kullanıcı istem balonları koyu ve açık temada yüksek kontrastlıdır", () => {
  const tokens = read("spectrum/tokens.css");
  const darkSection = tokens.slice(0, tokens.indexOf(':root[data-spectrum="light"]'));
  const lightSection = tokens.slice(tokens.indexOf(':root[data-spectrum="light"]'));

  const darkBg = darkSection.match(/--conversation-user:(#[0-9a-fA-F]{6})/)?.[1];
  const darkInk = darkSection.match(/--conversation-user-ink:(#[0-9a-fA-F]{6})/)?.[1];
  const lightBg = lightSection.match(/--conversation-user:(#[0-9a-fA-F]{6})/)?.[1];
  const lightInk = lightSection.match(/--conversation-user-ink:(#[0-9a-fA-F]{6})/)?.[1];

  assert.equal(darkBg, "#020661");
  assert.equal(darkInk, "#ffffff");
  assert.equal(lightBg, "#123499");
  assert.equal(lightInk, "#ffffff");

  assert.ok(contrastRatio(darkBg, darkInk) >= 9, "Koyu tema balon kontrastı WCAG AAA >= 9:1 olmalı");
  assert.ok(contrastRatio(lightBg, lightInk) >= 9, "Açık tema balon kontrastı WCAG AAA >= 9:1 olmalı");
});

test("v6.76.1 kullanıcı mesaj balonları sağa hizalı, çok satırlı, üst kaydırma geçişli ve aşağı inme düğmelidir", () => {
  const html = read("index.html");
  const dna = read("spectrum/antigravity-dna.css");
  const swCss = read("spectrum/server-workspace.css");

  // Sürüm ve varlıklar
  assert.match(html, /const VERSION="6\.(?:7[6-9]|[89]\d)\.\d+";/);
  assert.match(html, /href="spectrum\/tokens\.css\?v=6\.(?:7[6-9]|8\d)\.\d+"/);
  assert.match(html, /href="spectrum\/antigravity-dna\.css\?v=6\.(?:7[6-9]|8\d)\.\d+"/);

  // Sağa hizalı ChatGPT balon kuralları ve çok satır koruması
  assert.match(dna, /\.app\.work-shell :is\(\.ws-msgs,\.cp-msgs\):not\(\[hidden\]\)/);
  assert.match(dna, /\.app\.work-shell :is\(\.ws-msgs,\.cp-msgs\)\[data-scrolled="true"\]/);
  assert.match(dna, /\.app\.work-shell \.studio-user-message\s*\{[\s\S]*align-self:flex-end/);
  assert.match(dna, /border-radius:20px!important/);
  assert.match(dna, /padding:14px 18px!important/);
  assert.match(dna, /white-space:pre-wrap!important/);
  assert.match(dna, /\.app\.work-shell \.conversation-work-status\[data-work-state="running"\]/);
  assert.match(dna, /\.app\.work-shell \.gm-scroll-down/);

  // Sunucu AI asistanı da aynı balon token'ını kullanır
  assert.match(swCss, /\.gm-sw-ai-msg\.user\s*\{[\s\S]*var\(--conversation-user/);

  // Çok satırlı istem yazımı (wrap="soft" + otomatik yükseklik) ve erişilebilir aşağı inme düğmesi
  assert.match(html, /ICON_SVG\.arrowDown=/);
  assert.match(html, /function scrollChatBottom\(\)/);
  assert.match(html, /(?:class="gm-scroll-down" aria-label="En alta in"|<\$\{ScrollToBottomGuide\})/);
  assert.match(html, /(?:class="gm-scroll-down conversation-latest" aria-label="En alta in"|<\$\{ScrollToBottomGuide\}[\s\S]*className="conversation-latest")/);
  assert.match(html, /el\.style\.height=Math\.min\(el\.scrollHeight,150\)\+"px"/);
  assert.match(html, /className="gta prompt-one-line"[^>]*wrap="soft"/);
  assert.match(html, /aria-label="Asistana mesaj"[^>]*wrap="soft"/);
});
