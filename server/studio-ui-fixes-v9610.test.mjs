// v9.62.0 arayüz düzeltmeleri: sol alt ortam etiketi (app: kimliği yok), tutarlı adım sayacı, Teknik Alan hizası.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const index = read("index.html");

test("sol alt ortam etiketi ham app: kimliği göstermez", () => {
  const m = index.match(/const envPillLabel=\(repo,apps\)=>\{[\s\S]*?\n/);
  assert.ok(m, "envPillLabel bulunamadı");
  const ctx = {};
  vm.runInNewContext(m[0] + "this.f=envPillLabel;", ctx);
  const apps = [{ id: "BWIQbgDanSJM", title: "Eczabirlik ERP" }];
  assert.equal(ctx.f("app:BWIQbgDanSJM", apps), "Gitmapp Bulut · Eczabirlik ERP");
  assert.equal(ctx.f("app:bilinmeyen1", apps), "Gitmapp Bulut · Proje");
  assert.equal(ctx.f("nikocan/gitmapsite", apps), "gitmapsite");
  assert.equal(ctx.f("", apps), "Gitmapp Bulut · Hazır");
  assert.equal(ctx.f("app:BWIQbgDanSJM", { items: apps }), "Gitmapp Bulut · Eczabirlik ERP");
  assert.doesNotMatch(index, /startEnv\.repo\.split\("\/"\)\.pop\(\):"Gitmapp Bulut · Hazır"/);
});

test("üst çubuk ve yapılacaklar kartı aynı adım numarasını gösterir", () => {
  const tools = read("spectrum/seven-tools.js");
  const pipe = read("spectrum/repo-pipeline.js");
  assert.match(tools, /Adım \$\{Math\.min\(log\.todoProgress\.done\+1,log\.todoProgress\.total\)\}\/\$\{log\.todoProgress\.total\}/);
  assert.match(pipe, /Adım \$\{Math\.min\(todoProgress\.done \+ 1, todoProgress\.total\)\}\/\$\{todoProgress\.total\}/);
  assert.match(pipe, /activeItems\.indexOf\(runningItem\)/);
  assert.match(pipe, /Adım \$\{runningItemIndex \+ 1\}\/\$\{activeItems\.length\}/);
  // 2 adım bitmiş, 3. çalışıyor: iki yer de "Adım 3/5"
  const done = 2, total = 5;
  assert.equal(`Adım ${Math.min(done + 1, total)}/${total}`, "Adım 3/5");
});

test("Teknik Alan satırı sola hizalı ve önbellek sürümleri güncel", () => {
  const css = read("spectrum/antigravity-craft.css");
  assert.match(css, /\.thread-active-group \.thread-link\{display:flex;[^}]*text-align:left/);
  assert.match(index, /antigravity-craft\.css\?v=9\.63\.0/);
  assert.match(index, /repo-pipeline\.js\?v=9\.62\.0/);
  assert.match(index, /seven-tools\.js\?v=9\.62\.1/);
});
