// v6.105.0 Yan Bağlantı Paneli: rehberler ve yan pencere yerleşimi.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../../spectrum/connect-pane.js", import.meta.url), "utf8");
const ctx = {}; vm.createContext(ctx); vm.runInContext(source, ctx);
const factory = ctx.GitmappConnectPane;

test("her rehber sunucudaki anahtar bağlantı ucunu kullanır", () => {
  const guides = factory.CONNECT_GUIDES;
  assert.deepEqual(Object.keys(guides), ["hostinger", "github", "higgsfield"]);
  assert.equal(guides.hostinger.endpoint, "/api/connect/hostinger");
  assert.equal(guides.github.endpoint, "/api/connect/github-token");
  assert.equal(guides.higgsfield.field, "key");
  for (const g of Object.values(guides)) {
    assert.match(g.url, /^https:\/\//);
    assert.equal(g.steps.length, 3);
  }
});

test("yan pencere ekranın sağ kenarına yerleşir ve opener vermez", () => {
  const f = factory.sideWindowFeatures({ availWidth: 1920, availHeight: 1050, availLeft: 0, availTop: 25 });
  assert.match(f, /width=864/); assert.match(f, /left=1056/); assert.match(f, /noopener/);
  assert.equal(factory.sideWindowFeatures({ availWidth: 390, availHeight: 800 }), "noopener,noreferrer");
});

test("panel, sunucuya yalnız kullanıcının yapıştırdığı anahtarı gönderir", () => {
  assert.doesNotMatch(source, /localStorage|sessionStorage|console\.log/);
  assert.match(source, /api\("PUT", guide\.endpoint/);
});
