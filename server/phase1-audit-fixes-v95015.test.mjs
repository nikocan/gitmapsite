import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("v9.50.15 AppDetail passes startTemplate, legal links point to yasal/, and TITLES includes qr-asistan & tasarim-kutuphanesi", () => {
  const indexHtml = read("index.html");
  const catalogJs = read("spectrum/seven-catalog.js");
  const pagesJs = read("spectrum/seven-pages.js");

  assert.match(indexHtml, /const VERSION="9\.(?:52\.[2-9]|52\.\d{2,}|5[3-9]\.\d+|[6-9]\d\.\d+)";/);
  assert.match(indexHtml, /<\$?\{AppDetail\}[^>]*startTemplate=\$\{startTemplate\}/);
  assert.match(indexHtml, /<\$?\{HomePage\}[^\n]*onOpenExample=\$\{openCatalogExample\}/);
  assert.match(indexHtml, /"qr-asistan":"QR Asistan"/);
  assert.match(indexHtml, /"tasarim-kutuphanesi":"Tasarım Kütüphanesi"/);

  assert.match(catalogJs, /function AppDetail\(\{[^}]*\bstartTemplate\b[^}]*\}\)/);
  assert.doesNotMatch(catalogJs, /href="#guncel"><\$\{Icon\} n="lock"/);
  assert.match(catalogJs, /href="yasal\/#gizlilik"[^>]*><\$\{Icon\} n="lock"/);

  assert.doesNotMatch(pagesJs, /class="authx-legal"[\s\S]*href="#guncel"/);
  assert.match(pagesJs, /class="authx-legal"[\s\S]*href="yasal\/#kullanim-kosullari"/);
  assert.match(pagesJs, /class="authx-legal"[\s\S]*href="yasal\/#gizlilik"/);
  assert.match(pagesJs, /if\(cardKind==="assistant"\)\{openAssistantSeed\(\{name:card\.name\|\|card\.label,goal:card\.prompt\}\);return\}/);
});

test("v9.50.15 SettingsPanel clears account-scoped Studio draft and AdapterLibrary forwards provider ID", () => {
  const wsJs = read("spectrum/seven-workspace.js");
  const galleryJs = read("catalog/gallery.js");

  assert.match(wsJs, /LS\.set\("studio",null\);LS\.set\("studio:"\+\(u\?\.id\|\|"guest"\),null\);/);
  assert.match(galleryJs, /go\("baglantilar",\{provider:id\}\)/);
});

test("v9.50.15 gmauth is live (not soon), Volt/Nefes inspiration cards match images, and studio-arcade uses phone", () => {
  const catalogJs = read("spectrum/seven-catalog.js");
  const arcadeJs = read("spectrum/studio-arcade.js");

  const gmauthLine = catalogJs.split("\n").find((l) => l.includes('id:"gmauth"'));
  assert.ok(gmauthLine, "gmauth entry should exist");
  assert.doesNotMatch(gmauthLine, /\bsoon\s*:/);
  assert.match(gmauthLine, /GitmappAuth/);

  const voltLine = catalogJs.split("\n").find((l) => l.includes('id:"ins-app-volt"'));
  const korLine = catalogJs.split("\n").find((l) => l.includes('id:"ins-app-kor"'));
  assert.match(voltLine, /Sneaker/);
  assert.match(voltLine, /volt-preview\.webp/);
  assert.match(korLine, /nefes-preview\.webp/);
  assert.doesNotMatch(korLine, /kor-preview\.webp/);

  assert.match(arcadeJs, /previewDevice:"phone"/);
  assert.doesNotMatch(arcadeJs, /previewDevice:"mobile"/);
});

test("v9.50.15 SevenGallery filters exclude generic d.brief from Asistan/Yapay zekâ and kare-studio is clean", () => {
  const studioSeven = read("spectrum/studio-seven.js");
  const kareHtml = read("spectrum/kare-studio.html");

  assert.doesNotMatch(studioSeven, /type==="Asistan"\?\(d\.brief\|\|/);
  assert.doesNotMatch(studioSeven, /type==="Yapay zekâ"&&\(d\.brief\|\|/);
  assert.doesNotMatch(studioSeven, /Eczabirlik/);
  assert.match(studioSeven, /d\.stylePack\?root\.GitmappStylePacks\.build\(d\.id,\{forStudio:true\}\)/);

  for (const forbidden of [
    /eczabirlik/i,
    /arifoğlu/i,
    /misbahçe/i,
    /trendyol/i,
    /pazarama/i,
    /automedia/i,
    /vibefilming/i,
    /volcengine/i,
    /xiaohongshu/i,
    /pull\/374/i,
    /pull\/376/i,
  ]) {
    assert.doesNotMatch(kareHtml, forbidden, `kare-studio.html should not contain ${forbidden}`);
  }
  assert.match(kareHtml, /connect-src 'none'/);
  assert.doesNotMatch(kareHtml, /postMessage\(|fetch\(|<script src/);
  new Function(kareHtml.split("<script>")[1].split("</script>")[0]);
});

test("v9.50.15 style-packs strips connect-src 'none' only for Studio handoff and resets sort order on Tümü", () => {
  const sandbox = { window: {} };
  vm.runInNewContext(read("spectrum/style-packs.js"), sandbox);
  const { entries, build } = sandbox.window.GitmappStylePacks;
  const id = entries[0].id;

  const previewHtml = build(id);
  const studioHtml = build(id, { forStudio: true });
  assert.match(previewHtml, /connect-src 'none'/);
  assert.match(previewHtml, /class="demo-note"/);
  assert.doesNotMatch(studioHtml, /connect-src 'none'/);
  assert.doesNotMatch(studioHtml, /class="demo-note"/);
  assert.match(studioHtml, /dataset\.idx/);
  new Function(studioHtml.match(/<script>([\s\S]+)<\/script>/)[1]);
});

test("v9.50.15 store-pro gates unit economics to admins, fixes pc-name input, and sends termsAccepted", () => {
  const storePro = read("spectrum/store-pro.js");
  assert.match(storePro, /auth\?\.user\?\.admin && econ && html/);
  assert.match(storePro, /id="pc-name" value=\$\{profile\.fullName \|\| profile\.companyName \|\| ""\} onInput=\$\{\(e\) => setProfile\(\{ \.\.\.profile, fullName: e\.target\.value, companyName: "" \}\)\}/);
  assert.match(storePro, /termsAccepted:\s*true/);
  assert.match(storePro, /const \[termsAccepted, setTermsAccepted\] = useState\(false\);/);
  assert.match(storePro, /disabled=\$\{busy \|\| !termsAccepted \|\|/);
});

test("v9.50.15 backend fixes: MCP multi-provider message, mailInFlight guard, qr-assistant tickBusy, SSE heartbeat unref", () => {
  const mcp = read("server/mcp-connections.mjs");
  const server = read("server/server.mjs");
  const qr = read("server/qr-assistant.mjs");

  assert.doesNotMatch(mcp, /Gitmapp yalnızca OpenAI modellerini kullanır/);
  assert.match(mcp, /Yapay Zekâ Sağlayıcıları bölümünden yönetilir/);

  assert.match(server, /const mailInFlight = new Set\(\);[\s\S]*if \(mailInFlight\.has\(id\)\) return;[\s\S]*mailInFlight\.delete\(id\);/);
  for (const m of server.matchAll(/const hb = setInterval\([^;]+;\s*([^\n]+)/g)) {
    assert.match(m[1], /hb\.unref\?\.\(\)/, `SSE heartbeat should call unref: ${m[0]}`);
  }

  assert.match(qr, /let tickBusy = false;[\s\S]*if \(tickBusy\) return;[\s\S]*tickBusy = false;/);
});
