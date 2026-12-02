import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";
const copied = [];
const context = vm.createContext({ URL, navigator: { clipboard: { writeText: async value => copied.push(value) } } });
vm.runInContext(fs.readFileSync(new URL("../../catalog/conversation-format.js", import.meta.url), "utf8"), context);
const React = { createElement: (type, props, ...children) => ({ type, props: props || {}, children }), useState: value => [value, () => {}], useRef: value => ({ current: value }), useEffect() {} };
const Reply = context.GM_CONVERSATION_FORMAT.createReply(React);
function* nodes(tree) { if (Array.isArray(tree)) { for (const child of tree) yield* nodes(child); } else if (tree && typeof tree === "object") { yield tree; yield* nodes(tree.children); } }
const plain = tree => Array.isArray(tree) ? tree.map(plain).join("") : tree && typeof tree === "object" ? plain(tree.children) : tree == null || tree === false ? "" : String(tree);
const find = (tree, fn) => [...nodes(tree)].find(fn);

test("Headings, lists, quotes and tables become semantic readable output", () => {
  const tree = Reply({ text: "## Sonuç\n\n**Hazır.**\n\n- Birinci\n- İkinci\n\n3. Üçüncü\n4. Dördüncü\n\n> Kontrol edildi.\n\n| İş | Durum |\n| --- | :---: |\n| Test | Geçti |" });
  for (const type of ["h2", "strong", "ul", "ol", "blockquote", "table", "th", "td"]) assert.ok(find(tree, node => node.type === type), type);
  assert.equal(find(tree, node => node.type === "ol").props.start, 3);
  assert.equal(find(tree, node => node.type === "th").props.scope, "col");
});
test("HTML, image markup and script-like text are never executed or embedded", () => {
  const malicious = '<script>alert(1)</script><img src=x onerror=alert(1)>\n\n![remote](https://example.test/private.png)';
  const tree = Reply({ text: malicious });
  assert.match(plain(tree), /<script>alert\(1\)<\/script>/);
  for (const node of nodes(tree)) {
    assert.ok(!["script", "img", "iframe", "style"].includes(node.type));
    assert.equal(node.props.dangerouslySetInnerHTML, undefined);
    assert.equal(node.props.onError, undefined);
  }
});
test("Only valid HTTP(S) destinations become links, with safe new-tab attributes", () => {
  const tree = Reply({ text: "[docs](https://example.test/guide_(one)) [unsafe](javascript:alert(1)) [data](data:text/html,boom) [relative](/secret) <https://example.test/open>" });
  const links = [...nodes(tree)].filter(node => node.type === "a");
  assert.equal(links.length, 2);
  assert.equal(links[0].props.href, "https://example.test/guide_(one)");
  assert.equal(links[0].props.rel, "noopener noreferrer");
  assert.equal(links[0].props.target, "_blank");
  assert.match(plain(tree), /javascript:alert/);
  for (const value of ["javascript:alert(1)", "data:text/html,a", "/relative", "https:\n//evil.test", "http://", "file:///tmp/a"]) assert.equal(context.GM_CONVERSATION_FORMAT.safeUrl(value), null);
});
test("A streaming unclosed code fence stays copyable text without losing its content", async () => {
  copied.length = 0;
  const text = "İlk adım\n\n```js\nconst x = '<script>';\nconsole.log(x);";
  const tree = Reply({ text });
  const block = find(tree, node => typeof node.type === "function");
  assert.equal(block.props.language, "js");
  assert.equal(block.props.code, "const x = '<script>';\nconsole.log(x);");
  const rendered = block.type(block.props);
  await find(rendered, node => node.props["aria-label"] === "Kodu kopyala").props.onClick();
  assert.deepEqual(copied, [block.props.code]);
  assert.equal(find(rendered, node => node.type === "code").children[0], block.props.code);
});
test("A fence closes only with its own marker of sufficient length", () => {
  const tree = Reply({ text: "````html\n<script>hello</script>\n```\n````\n\nSonuç hazır" });
  const block = find(tree, node => typeof node.type === "function");
  assert.equal(block.props.code, "<script>hello</script>\n```");
  assert.match(plain(tree), /Sonuç hazır/);
});
test("Code and escaped pipes do not split table cells", () => {
  const tree = Reply({ text: "| İfade | Sonuç |\n| --- | --- |\n| `a|b` | x\\|y |" });
  const cells = [...nodes(tree)].filter(node => node.type === "td");
  assert.equal(cells.length, 2);
  assert.equal(plain(cells[0]), "a|b");
  assert.equal(plain(cells[1]), "x|y");
});
test("Incomplete inline syntax and invalid input remain safe visible text", () => {
  assert.match(plain(Reply({ text: "**yarım [bağlantı](javascript:bad) `yarım" })), /yarım/);
  assert.equal(plain(Reply({ text: { html: "<script>bad</script>" } })), "");
  const long = "x".repeat(40000);
  assert.equal(plain(Reply({ text: long })), long);
});
