import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { auditOriginality } from "./design-originality.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const require = createRequire(import.meta.url);
const ve = require(path.join(root, "spectrum/visual-edits.js"));

// Hafif saf-JS HTML DOM adaptörü (bağımlılıksız Node testleri için).
const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

function parseAttrs(raw) {
  const attrs = new Map();
  const re = /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(raw))) {
    attrs.set(m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? "");
  }
  return attrs;
}

class MiniNode {
  constructor(tagName, attrs = new Map(), text = "") {
    this.nodeType = tagName === "#text" ? 3 : 1;
    this.tagName = tagName === "#text" ? "#text" : tagName.toUpperCase();
    this.localName = tagName.toLowerCase();
    this.attrs = new Map(attrs);
    this.text = text;
    this.childNodes = [];
    this.parentNode = null;
  }
  get children() { return this.childNodes.filter(n => n.nodeType === 1); }
  get firstElementChild() { return this.children[0] || null; }
  get parentElement() { return this.parentNode; }
  get previousElementSibling() {
    if (!this.parentNode) return null;
    const sibs = this.parentNode.children;
    const i = sibs.indexOf(this);
    return i > 0 ? sibs[i - 1] : null;
  }
  get nextElementSibling() {
    if (!this.parentNode) return null;
    const sibs = this.parentNode.children;
    const i = sibs.indexOf(this);
    return i >= 0 && i < sibs.length - 1 ? sibs[i + 1] : null;
  }
  get nextSibling() {
    if (!this.parentNode) return null;
    const i = this.parentNode.childNodes.indexOf(this);
    return i >= 0 && i < this.parentNode.childNodes.length - 1 ? this.parentNode.childNodes[i + 1] : null;
  }
  get id() { return this.attrs.get("id") || ""; }
  getAttribute(name) { const v = this.attrs.get(String(name).toLowerCase()); return v === undefined ? null : v; }
  setAttribute(name, val) { this.attrs.set(String(name).toLowerCase(), String(val)); }
  removeAttribute(name) { this.attrs.delete(String(name).toLowerCase()); }
  appendChild(child) {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.childNodes.push(child);
    return child;
  }
  removeChild(child) {
    const i = this.childNodes.indexOf(child);
    if (i >= 0) { this.childNodes.splice(i, 1); child.parentNode = null; }
    return child;
  }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  insertBefore(newNode, refNode) {
    if (newNode.parentNode) newNode.parentNode.removeChild(newNode);
    newNode.parentNode = this;
    if (!refNode) { this.childNodes.push(newNode); return newNode; }
    const i = this.childNodes.indexOf(refNode);
    if (i < 0) this.childNodes.push(newNode);
    else this.childNodes.splice(i, 0, newNode);
    return newNode;
  }
  cloneNode(deep = false) {
    const copy = new MiniNode(this.nodeType === 3 ? "#text" : this.localName, this.attrs, this.text);
    if (deep) for (const c of this.childNodes) copy.appendChild(c.cloneNode(true));
    return copy;
  }
  querySelectorAll(sel) {
    const out = [];
    const walk = n => {
      for (const c of n.children) {
        if (sel === "[id]" && c.attrs.has("id")) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
  get outerHTML() {
    if (this.nodeType === 3) return this.text;
    const tag = this.localName;
    let attrStr = "";
    for (const [k, v] of this.attrs) attrStr += v === "" && (k === "required" || k === "open") ? ` ${k}` : ` ${k}="${v}"`;
    if (VOID_TAGS.has(tag)) return `<${tag}${attrStr}>`;
    return `<${tag}${attrStr}>${this.childNodes.map(c => c.outerHTML).join("")}</${tag}>`;
  }
}

function miniParseHtml(html) {
  const src = String(html || "").replace(/<!doctype[^>]*>/i, "").replace(/<!--[\s\S]*?-->/g, "");
  const rootNode = new MiniNode("root");
  const stack = [rootNode];
  const re = /<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^>"']*(?:="[^"]*"|='[^']*'|[^\s/>]+)?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(src))) {
    if (m[5] !== undefined) {
      if (m[5]) stack.at(-1).appendChild(new MiniNode("#text", new Map(), m[5]));
    } else if (m[1]) {
      const closeTag = m[1].toLowerCase();
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].localName === closeTag) { stack.length = i; break; }
      }
    } else if (m[2]) {
      const tag = m[2].toLowerCase();
      const el = new MiniNode(tag, parseAttrs(m[3] || ""));
      stack.at(-1).appendChild(el);
      if (!m[4] && !VOID_TAGS.has(tag)) stack.push(el);
    }
  }
  const htmlEl = rootNode.children.find(c => c.localName === "html") || new MiniNode("html");
  let head = htmlEl.children.find(c => c.localName === "head");
  let body = htmlEl.children.find(c => c.localName === "body");
  if (!head) { head = new MiniNode("head"); htmlEl.insertBefore(head, htmlEl.firstElementChild); }
  if (!body) { body = new MiniNode("body"); htmlEl.appendChild(body); }
  const findById = (n, id) => {
    for (const c of n.children) {
      if (c.id === id) return c;
      const deep = findById(c, id);
      if (deep) return deep;
    }
    return null;
  };
  return {
    documentElement: htmlEl,
    head,
    body,
    getElementById: id => findById(htmlEl, id),
    importNode: (node, deep) => node.cloneNode(deep)
  };
}

test("8 hazır blok tanımlıdır ve özgünlük (anti-slop) denetiminden 0 bulgu ile geçer", () => {
  const list = ve.listBlocks();
  assert.equal(list.length, 8);
  const expected = ["hero", "features", "stats", "pricing", "testimonials", "faq", "cta", "contact"];
  assert.deepEqual(list.map(b => b.id), expected);

  for (const block of ve.VISUAL_BLOCKS) {
    assert.ok(block.html.startsWith("<section "));
    assert.ok(!/javascript:/i.test(block.html), `${block.id} içinde javascript: olmamalı`);
    const doc = `<!doctype html><html lang="tr"><head><style>${ve.BLOCKS_CSS}</style></head><body>${block.html}</body></html>`;
    const audit = auditOriginality(doc);
    assert.deepEqual(audit.findings, [], `${block.id} bloğu özgünlük bulgusu verdi: ${JSON.stringify(audit.findings)}`);
  }
});

test("sanitizeHref ve sanitizeImageSrc tehlikeli protokolleri engeller", () => {
  assert.equal(ve.sanitizeHref("https://gitmapp.com/fiyat").ok, true);
  assert.equal(ve.sanitizeHref("mailto:destek@gitmapp.com").ok, true);
  assert.equal(ve.sanitizeHref("#iletisim").ok, true);
  assert.equal(ve.sanitizeHref("/hakkimizda").ok, true);
  assert.equal(ve.sanitizeHref("tel:+902121234567").ok, true);
  assert.equal(ve.sanitizeHref("javascript:alert(1)").ok, false);
  assert.equal(ve.sanitizeHref("  JaVaScRiPt:void(0)").ok, false);
  assert.equal(ve.sanitizeHref("vbscript:msgbox(1)").ok, false);
  assert.equal(ve.sanitizeHref("data:text/html,<script>alert(1)</script>").ok, false);
  assert.equal(ve.sanitizeHref("").ok, false);

  assert.equal(ve.sanitizeImageSrc("https://example.com/a.webp").ok, true);
  assert.equal(ve.sanitizeImageSrc("/templates/art/a.png").ok, true);
  assert.equal(ve.sanitizeImageSrc("{{IMG_1}}").ok, true);
  assert.equal(ve.sanitizeImageSrc("data:image/png;base64,iVBORw0KGgo=").ok, true);
  assert.equal(ve.sanitizeImageSrc("javascript:alert(1)").ok, false);
  assert.equal(ve.sanitizeImageSrc("data:text/html;base64,PHNjcmlwdD4=").ok, false);
});

test("injectBlockStyle stili yalnız bir kez ekler ve tasarım bloğu korunur", () => {
  const sample = '<!doctype html><html><head><title>Test</title></head><body><section id="s1"><h1>Merhaba</h1></section>\n<!-- gitmapp-design:v1 --><script type="application/json" data-gms-rules>[]</script><!-- /gitmapp-design --></body></html>';
  const { base, designBlock } = ve.splitDesignBlock(sample);
  assert.ok(designBlock.includes("gitmapp-design:v1"));
  assert.ok(!base.includes("gitmapp-design:v1"));

  const once = ve.injectBlockStyle(base);
  const twice = ve.injectBlockStyle(once);
  assert.equal((twice.match(/data-gm-ve-blocks/g) || []).length, 1);

  const rejoined = ve.joinDesignBlock(twice, designBlock);
  assert.ok(rejoined.includes("<!-- gitmapp-design:v1 -->"));
  assert.ok(rejoined.indexOf("<!-- gitmapp-design:v1 -->") < rejoined.indexOf("</body>"));
});

test("insertBlockAtPath seçili başlığın üst bölümünün altına/üstüne ekler, doctype ve tasarım bloğunu korur", () => {
  const baseHtml = '<!doctype html><html><head><title>Demo</title></head><body><section id="hero"><h2>Başlık</h2></section><section id="alt"><p>Alt</p></section>\n<!-- gitmapp-design:v1 --><script type="application/json" data-gms-rules>[]</script><!-- /gitmapp-design --></body></html>';
  const h2Path = [{ tag: "body", index: 1 }, { tag: "section", id: "hero", index: 1 }, { tag: "h2", index: 1 }];

  const after = ve.insertBlockAtPath(baseHtml, h2Path, "after", "cta", { parseHtml: miniParseHtml });
  assert.equal(after.ok, true);
  assert.equal(after.anchorTag, "section");
  assert.ok(after.html.startsWith("<!doctype html>"));
  assert.ok(after.html.includes("data-gm-ve-blocks"));
  assert.ok(after.html.includes("<!-- gitmapp-design:v1 -->"));
  assert.ok(after.html.indexOf('id="hero"') < after.html.indexOf('data-gm-ve-block="cta"'));
  assert.ok(after.html.indexOf('data-gm-ve-block="cta"') < after.html.indexOf('id="alt"'));

  const before = ve.insertBlockAtPath(after.html, [{ tag: "section", id: "hero", index: 1 }], "before", "stats", { parseHtml: miniParseHtml });
  assert.equal(before.ok, true);
  assert.ok(before.html.indexOf('data-gm-ve-block="stats"') < before.html.indexOf('id="hero"'));
  assert.equal((before.html.match(/data-gm-ve-blocks/g) || []).length, 1);

  assert.equal(ve.insertBlockAtPath(baseHtml, h2Path, "after", "yok", { parseHtml: miniParseHtml }).ok, false);
});

test("mutateElementAtPath çoğaltma, taşıma, silme koruması ve güvenli özellik düzenlemelerini doğrular", () => {
  const sample = '<!doctype html><html><head></head><body><section id="s1"><a id="lnk" href="/eski">Git</a><img id="pic" src="/eski.png" alt="eski" srcset="/a 1x"></section><section id="s2"><p>İkinci</p></section></body></html>';
  const s1Path = [{ tag: "section", id: "s1", index: 1 }];
  const s2Path = [{ tag: "section", id: "s2", index: 2 }];

  // duplicate + duplicate id temizleme
  const dup = ve.mutateElementAtPath(sample, s1Path, "duplicate", {}, { parseHtml: miniParseHtml });
  assert.equal(dup.ok, true);
  assert.equal((dup.html.match(/<section\b/g) || []).length, 3);
  assert.equal((dup.html.match(/id="s1"/g) || []).length, 1);
  assert.equal((dup.html.match(/id="lnk"/g) || []).length, 1);

  // move-up sınır ve başarılı taşıma
  assert.equal(ve.mutateElementAtPath(sample, s1Path, "move-up", {}, { parseHtml: miniParseHtml }).ok, false);
  const up = ve.mutateElementAtPath(sample, s2Path, "move-up", {}, { parseHtml: miniParseHtml });
  assert.equal(up.ok, true);
  assert.ok(up.html.indexOf('id="s2"') < up.html.indexOf('id="s1"'));

  // move-down sınır ve başarılı taşıma
  assert.equal(ve.mutateElementAtPath(sample, s2Path, "move-down", {}, { parseHtml: miniParseHtml }).ok, false);
  const down = ve.mutateElementAtPath(sample, s1Path, "move-down", {}, { parseHtml: miniParseHtml });
  assert.equal(down.ok, true);
  assert.ok(down.html.indexOf('id="s2"') < down.html.indexOf('id="s1"'));

  // delete & son bölüm + body koruması
  const del1 = ve.mutateElementAtPath(sample, s1Path, "delete", {}, { parseHtml: miniParseHtml });
  assert.equal(del1.ok, true);
  assert.ok(!del1.html.includes('id="s1"'));
  const delLast = ve.mutateElementAtPath(del1.html, [{ tag: "section", id: "s2", index: 1 }], "delete", {}, { parseHtml: miniParseHtml });
  assert.equal(delLast.ok, false);
  assert.match(delLast.error, /son bölüm/i);
  assert.equal(ve.mutateElementAtPath(sample, [{ tag: "body", index: 1 }], "delete", {}, { parseHtml: miniParseHtml }).ok, false);

  // set-attr href/alt/src + javascript reddi
  const lnkPath = [{ tag: "a", id: "lnk", index: 1 }];
  assert.equal(ve.mutateElementAtPath(sample, lnkPath, "set-attr", { attr: "href", value: "javascript:alert(1)" }, { parseHtml: miniParseHtml }).ok, false);
  const hrefOk = ve.mutateElementAtPath(sample, lnkPath, "set-attr", { attr: "href", value: "https://gitmapp.com" }, { parseHtml: miniParseHtml });
  assert.equal(hrefOk.ok, true);
  assert.ok(hrefOk.html.includes('href="https://gitmapp.com"'));

  const picPath = [{ tag: "img", id: "pic", index: 1 }];
  const altOk = ve.mutateElementAtPath(sample, picPath, "set-attr", { attr: "alt", value: "Yeni açıklama" }, { parseHtml: miniParseHtml });
  assert.equal(altOk.ok, true);
  assert.ok(altOk.html.includes('alt="Yeni açıklama"'));

  const srcOk = ve.mutateElementAtPath(sample, picPath, "set-attr", { attr: "src", value: "https://example.com/yeni.png" }, { parseHtml: miniParseHtml });
  assert.equal(srcOk.ok, true);
  assert.ok(srcOk.html.includes('src="https://example.com/yeni.png"'));
  assert.ok(!srcOk.html.includes("srcset="));
});

test("index.html, element-tools.js ve seven-studio.js görsel düzenleme kablolaması tamdır", () => {
  const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const etJs = fs.readFileSync(path.join(root, "spectrum/element-tools.js"), "utf8");
  const studioJs = fs.readFileSync(path.join(root, "spectrum/seven-studio.js"), "utf8");
  const toolsJs = fs.readFileSync(path.join(root, "spectrum/seven-tools.js"), "utf8");

  assert.ok(indexHtml.includes('src="spectrum/visual-edits.js?v=9.52.4"'));
  assert.ok(indexHtml.indexOf("spectrum/visual-edits.js") < indexHtml.indexOf("spectrum/element-tools.js"));
  assert.ok(etJs.includes('["blocks", "Blok", "layers"]'));
  assert.ok(etJs.includes("onStructure"));
  assert.ok(etJs.includes("Konumlu blok ekle"));
  assert.ok(studioJs.includes("onStructure="));
  assert.ok(studioJs.includes("window.GitmappVisualEdits"));
  assert.ok(toolsJs.includes("srcUrl:"));
  assert.ok(toolsJs.includes("href:"));
});
