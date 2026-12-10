import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("spectrum/repo-pipeline.js exports EnhancedTodoBoard, LiveFlowNarrator, RepoPipelineWorkbench and valid PKZIP createZipBlob", async () => {
  const code = fs.readFileSync(path.join(ROOT, "spectrum/repo-pipeline.js"), "utf8");
  const ctx = {
    TextEncoder,
    Blob,
    Uint8Array,
    Uint32Array,
    DataView,
    URL,
    globalThis: {}
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(code, ctx);

  assert.equal(typeof ctx.GitmappRepoPipeline, "function");
  assert.equal(typeof ctx.GitmappRepoPipeline.createZipBlob, "function");

  const api = ctx.GitmappRepoPipeline({
    React: { useState: () => [null, () => {}], useEffect: () => {}, useMemo: (f) => f(), useRef: () => ({ current: null }) },
    html: () => null,
    Icon: () => null,
    api: async () => ({}),
    apiStream: async () => ({}),
    toast: () => {},
    withStoreShim: (h) => h
  });

  assert.equal(typeof api.EnhancedTodoBoard, "function");
  assert.equal(typeof api.LiveFlowNarrator, "function");
  assert.equal(typeof api.RepoPipelineWorkbench, "function");
  assert.equal(api.PURPOSE_LIST.length, 3);
  assert.deepEqual(Array.from(api.PURPOSE_LIST, (p) => p.id), ["design", "development", "full_delivery"]);

  const zipBlob = api.createZipBlob([
    { path: "package.json", content: '{"name":"demo"}' },
    { path: "index.html", content: "<h1>Gitmapp</h1>" }
  ]);
  const bytes = new Uint8Array(await zipBlob.arrayBuffer());
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // Local file header signature 0x04034b50
  assert.equal(dv.getUint32(0, true), 0x04034b50);
  // End of central directory signature 0x06054b50 at tail
  assert.equal(dv.getUint32(bytes.length - 22, true), 0x06054b50);
  assert.equal(dv.getUint16(bytes.length - 12, true), 2);
});

test("index.html and antigravity-workbench.js wire v6.100.0 repo pipeline, cross-view handoff, server persistence, and zero raw GitHub prompts", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const wb = fs.readFileSync(path.join(ROOT, "spectrum/antigravity-workbench.js"), "utf8");

  assert.match(html, /const VERSION="6\.\d+\.\d+"/);
  assert.match(html, /spectrum\/repo-pipeline\.css\?v=6\.\d+\.\d+/);
  assert.match(html, /spectrum\/repo-pipeline\.js\?v=6\.\d+\.\d+/);
  assert.match(html, /< \?\$\{LiveFlowNarrator\}|\$\{LiveFlowNarrator\}/);
  assert.match(html, /< \?\$\{EnhancedTodoBoard\}|\$\{EnhancedTodoBoard\}/);
  assert.match(html, /< \?\$\{RepoPipelineWorkbench\}|\$\{RepoPipelineWorkbench\}/);
  assert.match(html, /\/api\/repo-pipeline\/saved/);
  assert.match(html, /\/api\/repo-pipeline\/connector-inject/);
  assert.match(html, /\/api\/repo-pipeline\/desktop-package/);
  assert.match(html, /window\.__gmPendingPipeline/);
  assert.match(html, /"\/hat"/);
  assert.match(html, /"\/baglantilar"/);
  assert.match(html, /"\/masaustu"/);
  // No raw browser window.prompt for GitHub import anymore
  assert.equal(html.includes('prompt("GitHub deposu ya da dosya yolu'), false);

  assert.match(wb, /onOpenRepoPipeline/);
  assert.match(wb, /onOpenDeliveryHub/);
  assert.match(wb, /Depo & Plan/);
  assert.match(wb, /Bağlantılar & Masaüstü/);
});
