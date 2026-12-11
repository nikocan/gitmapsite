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
  assert.deepEqual(Object.keys(guides), ["hostinger", "github", "google", "canva", "higgsfield"]);
  assert.equal(guides.hostinger.endpoint, "/api/connect/hostinger");
  assert.equal(guides.github.endpoint, "/api/connect/github-token");
  assert.equal(guides.higgsfield.field, "key");
  assert.equal(guides.google.oauth, true); assert.equal(guides.canva.endpoint, undefined);
  for (const g of Object.values(guides)) {
    assert.match(g.url, /^https:\/\//);
    assert.equal(g.steps.length, 3);
  }
});

test("yan pencere ekranın sağ kenarına yerleşir ve opener vermez", () => {
  const f = factory.sideWindowFeatures({ availWidth: 1920, availHeight: 1050, availLeft: 0, availTop: 25 });
  assert.match(f, /width=864/); assert.match(f, /left=1056/); assert.match(f, /noopener/);
  assert.equal(factory.sideWindowFeatures({ availWidth: 390, availHeight: 800 }), "noopener,noreferrer");
  assert.doesNotMatch(factory.sideWindowFeatures({ availWidth: 1920, availHeight: 1050 }, true), /noopener/);
});

test("panel, sunucuya yalnız kullanıcının yapıştırdığı anahtarı gönderir", () => {
  assert.doesNotMatch(source, /sessionStorage|console\.log/);
  // localStorage yalnız yan pencere işareti için kullanılır; anahtar asla yazılmaz.
  for (const m of source.matchAll(/localStorage\.(setItem|getItem|removeItem)\(([^,)]+)/g)) assert.equal(m[2].trim(), "MARKER");
  assert.match(source, /api\("PUT", guide\.endpoint/);
});

test("yönlendirme dönüşü yalnız işaretli ve taze yan pencerede panele bildirilir", () => {
  const now = 1_000_000;
  const mark = { p: "github", at: now - 1000 };
  assert.deepEqual({ ...factory.landingResult("#github-baglandi", mark, now) }, { provider: "github", ok: true, message: "" });
  assert.equal(factory.landingResult("#github-baglandi", null, now), null);
  assert.equal(factory.landingResult("#github-baglandi", { p: "github", at: now - 11 * 60 * 1000 }, now), null);
  assert.equal(factory.landingResult("#canva-baglandi", mark, now), null);
  assert.equal(factory.landingResult("#studio", mark, now), null);
  const fail = factory.landingResult("#oturum-sona-erdi", { p: "canva", at: now }, now);
  assert.equal(fail.provider, "canva"); assert.equal(fail.ok, false); assert.match(fail.message, /süresi doldu/);
});

test("yan pencere dönüşü haber verir, işareti siler ve kendini kapatır", () => {
  const store = new Map([["gm_side_oauth", JSON.stringify({ p: "google", at: Date.now() })]]);
  const sent = []; let closed = false;
  const win = {
    location: { hash: "#google-baglandi" },
    localStorage: { getItem: k => store.get(k) ?? null, removeItem: k => store.delete(k) },
    BroadcastChannel: class { constructor(n) { this.n = n; } postMessage(m) { sent.push([this.n, m]); } close() {} },
    close() { closed = true; }
  };
  assert.equal(factory.handleSideLanding(win), true);
  assert.equal(sent[0][0], "gm-connect"); assert.equal(sent[0][1].provider, "google"); assert.equal(sent[0][1].ok, true);
  assert.equal(store.has("gm_side_oauth"), false); assert.equal(closed, true);
});
