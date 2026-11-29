import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { suggestCategory, cleanItems, FIGMA_CATS } from "./figma-lib.mjs";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
function png(w, h) { const b = Buffer.alloc(64); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b); b.writeUInt32BE(13, 8); b.write("IHDR", 12); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); crypto.randomBytes(30).copy(b, 30); return b; }
const kw = Object.fromEntries(Object.entries(FIGMA_CATS).map(([k, [, v]]) => [k, v]));
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-figma-"));
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), FIGMA_DIR: join(dir, "figma"), FIGMA_ALLOW_LOCAL: "1", ADMIN_EMAIL: "owner@example.test", SECRET: crypto.randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", API_URL: "http://api.test" };
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const base = "http://127.0.0.1:" + port;
  const raw = (method, p, body, token) => fetch(base + "/api/" + p, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: body == null ? undefined : JSON.stringify(body) });
  const req = async (...a) => { const r = await raw(...a); return { status: r.status, ...(await r.json().catch(() => ({}))) }; };
  const reg = async () => (await req("POST", "auth/register", { email: "u" + crypto.randomBytes(3).toString("hex") + "@example.test", password: "parola1234" })).token;
  const settle = async (token) => { let l; for (let i = 0; i < 200; i++) { l = await req("GET", "figma/items", null, token); if (!l.progress.waiting && !l.progress.running) return l; await wait(30); } return l; };
  return { base, req, raw, reg, settle, token: await reg() };
}

test("kategori önerisi ve gelen veri temizliği", () => {
  assert.equal(suggestCategory("Crypto Wallet App", kw), "finans");
  assert.equal(suggestCategory("Food Delivery Mobile App", kw), "yemek");
  assert.equal(suggestCategory("Mobile UI Kit — 120 components", kw), "uikit");
  assert.equal(suggestCategory("Login & Onboarding screens", kw), "onboarding");
  assert.equal(suggestCategory("Untitled", kw), "diger");
  assert.equal(suggestCategory("Fitness Tracker Template", kw), "saglik", "sektör genel 'template' sözcüğünden öncelikli");
  assert.equal(suggestCategory("Free Mobile App Template", kw), "sablon");
  const c = cleanItems([{ id: "1234567890", t: "  A   B ", i: "https://x.figma.com/a.png" }, { id: "1234567890", t: "tekrar", i: "https://x/a.png" }, { id: "abc", i: "https://x/a.png" }, { id: "99999", i: "javascript:alert(1)" }, { id: "88888", i: "http://x/a.png" }]);
  assert.equal(c.length, 1); assert.equal(c[0].title, "A B");
});

test("API: içe aktar → indir → kategorile → ZIP → sil; kullanıcılar ayrık", async (t) => {
  const img = http.createServer((q, r) => { if (q.url === "/yok.png") { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": "image/png" }); r.end(png(1600, 1200)); });
  img.listen(0, "127.0.0.1"); await once(img, "listening"); t.after(() => img.close());
  const ib = "http://127.0.0.1:" + img.address().port;
  const { req, raw, reg, settle, token } = await fixture(t);

  assert.equal((await req("POST", "figma/import", { items: [], consent: true })).status, 401, "giriş zorunlu");
  assert.equal((await req("POST", "figma/import", { items: [{ id: "123456", i: ib + "/a.png" }] }, token)).status, 400, "onay zorunlu");
  const items = [
    { id: "1000001", t: "Banking App UI", c: "Ayşe", i: ib + "/1.png" },
    { id: "1000002", t: "Food Delivery App", c: "Mehmet", i: ib + "/2.png" },
    { id: "1000003", t: "Wireframe Kit", i: ib + "/yok.png" },
  ];
  const r = await req("POST", "figma/import", { items, consent: true, src: "https://www.figma.com/community/mobile-apps" }, token);
  assert.equal(r.status, 200, r.error); assert.equal(r.added, 3);
  assert.equal((await req("POST", "figma/import", { items, consent: true }, token)).skipped, 3, "tekrar içe aktarma çoğaltmamalı");

  let list = await settle(token);
  const by = (l) => Object.fromEntries(l.items.map((x) => [x.title, x]));
  let m = by(list);
  assert.deepEqual([m["Banking App UI"].category, m["Food Delivery App"].category, m["Wireframe Kit"].category], ["finans", "yemek", "wireframe"]);
  assert.equal(m["Banking App UI"].status, "hazir"); assert.equal(m["Banking App UI"].w, 1600);
  assert.equal(m["Wireframe Kit"].status, "hata");
  assert.equal(list.progress.done, 2); assert.equal(list.progress.failed, 1);

  // Görsel herkese açık adresten sunulur
  const file = m["Banking App UI"].url.split("/").pop();
  const fr = await raw("GET", "figma/f/" + file);
  assert.equal(fr.status, 200); assert.equal(fr.headers.get("content-type"), "image/png");

  // Başka kullanıcı göremez ve değiştiremez
  const t2 = await reg();
  assert.equal((await req("GET", "figma/items", null, t2)).items.length, 0);
  assert.equal((await req("POST", "figma/assign", { ids: list.items.map((x) => x.id), category: "sablon" }, t2)).count, 0);
  assert.equal((await req("PATCH", "figma/items/" + m["Banking App UI"].id, { category: "sablon" }, t2)).status, 404);

  // Elle atama korunur; özel kategori + "tümünü yeniden" kategorileme
  assert.equal((await req("POST", "figma/assign", { ids: [m["Food Delivery App"].id], category: "sablon" }, token)).count, 1);
  assert.equal((await req("POST", "figma/assign", { ids: [m["Food Delivery App"].id], category: "yok" }, token)).status, 400);
  assert.equal((await req("POST", "figma/cats", { label: "Banka Uygulamaları", keywords: "banking, bank" }, token)).key, "k-banka-uygulamalari");
  await req("POST", "figma/auto", {}, token);
  m = by(await req("GET", "figma/items", null, token));
  assert.equal(m["Banking App UI"].category, "k-banka-uygulamalari"); assert.equal(m["Food Delivery App"].category, "sablon", "elle atanan korunmalı");
  await req("POST", "figma/auto", { all: true }, token);
  assert.equal(by(await req("GET", "figma/items", null, token))["Food Delivery App"].category, "yemek");

  // ZIP: kategori klasörleri + açıklama dosyası
  const z = await raw("GET", "figma/zip", null, token);
  assert.equal(z.status, 200); const buf = Buffer.from(await z.arrayBuffer());
  assert.ok(buf.includes(Buffer.from("Banka Uygulamaları/Banking App UI.png")));
  assert.ok(buf.includes(Buffer.from("Yemek & Teslimat/Food Delivery App.png")));
  assert.ok(buf.includes(Buffer.from("figma-kutuphanesi.json")));

  // Özel kategori silinince tasarımlar Diğer'e taşınır
  await req("DELETE", "figma/cats/k-banka-uygulamalari", null, token);
  assert.equal(by(await req("GET", "figma/items", null, token))["Banking App UI"].category, "diger");

  // Yeniden deneme ve silme; işlem geçmişi
  assert.equal((await req("POST", "figma/retry", {}, token)).count, 1);
  await settle(token);
  assert.equal((await req("POST", "figma/delete", { ids: [m["Banking App UI"].id] }, token)).count, 1);
  assert.equal((await raw("GET", "figma/f/" + file)).status, 404, "silinen görsel sunulmamalı");
  const lg = (await req("GET", "figma/log", null, token)).log.map((x) => x.action);
  for (const a of ["İçe aktarıldı", "Kategori atandı", "Otomatik kategorileme", "Kategori eklendi", "Kategori silindi", "ZIP indirildi", "Silindi"]) assert.ok(lg.includes(a), a + " kaydı olmalı");
});
