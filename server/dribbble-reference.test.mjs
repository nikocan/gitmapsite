import assert from "node:assert/strict";
import test from "node:test";
import { dribbbleContext, dribbbleQuery, DRIBBBLE_RULE, fetchDribbbleShot, fetchShotImage, isDribbbleShot, readDribbbleShot } from "./dribbble-reference.mjs";
import { createStudioResearch, inferStudioWebIntent } from "./studio-web-research.mjs";

const SHOT = "https://dribbble.com/shots/24123456-Fintech-Mobile-App";
const html = `<!doctype html><html><head><title>Fintech Mobile App by Ayşe Tasarım on Dribbble</title>
<meta property="og:title" content="Fintech Mobile App by Ayşe Tasarım for Studio X on Dribbble">
<meta property="og:description" content="Bankacılık uygulaması için kart ve harcama ekranları">
<meta property="og:image" content="https://cdn.dribbble.com/userupload/1/file/original-abc.png?resize=400x300&vertical=center">
</head><body><h1>Fintech Mobile App</h1>
<a class="color-chip" href="/colors/1E1B4B">.</a><a href="/shots?color=F97316">.</a><a href="/colors/1e1b4b">.</a>
<a href="/tags/fintech">fintech</a><a href="https://dribbble.com/tags/mobile_app">mobile app</a><a href="/tags/fintech">x</a>
</body></html>`;

test("Dribbble shot adresi tanınır, diğer adresler tanınmaz", () => {
  assert.equal(isDribbbleShot(SHOT), true);
  assert.equal(isDribbbleShot("https://www.dribbble.com/shots/1"), true);
  assert.equal(isDribbbleShot("https://dribbble.com/designers"), false);
  assert.equal(isDribbbleShot("https://dribbble.com.evil.example/shots/1"), false);
  assert.equal(isDribbbleShot("http://127.0.0.1/shots/1"), false);
});

test("shot sayfasından başlık, tasarımcı, görsel, renk ve etiket ayıklanır", () => {
  const shot = readDribbbleShot(html, SHOT);
  assert.equal(shot.title, "Fintech Mobile App");
  assert.equal(shot.designer, "Ayşe Tasarım");
  assert.match(shot.image, /^https:\/\/cdn\.dribbble\.com\//);
  assert.deepEqual(shot.colors, ["#1e1b4b", "#f97316"]);
  assert.deepEqual(shot.tags, ["fintech", "mobile app"]);
});

test("CDN dışındaki og:image kabul edilmez", () => {
  const shot = readDribbbleShot(html.replace("https://cdn.dribbble.com", "https://evil.example"), SHOT);
  assert.equal(shot.image, null);
});

test("görsel yalnız Dribbble CDN'inden ve izinli türde alınır", async () => {
  const calls = [];
  const get = async url => { calls.push(String(url)); return { status: 200, type: "image/png", buf: Buffer.from("png") }; };
  assert.equal(await fetchShotImage("https://evil.example/a.png", { get }), null);
  assert.equal(calls.length, 0);
  const data = await fetchShotImage("https://cdn.dribbble.com/u/a.png?resize=400x300&vertical=center", { get });
  assert.equal(data, "data:image/png;base64," + Buffer.from("png").toString("base64"));
  assert.match(calls[0], /resize=1200x900/);
  assert.doesNotMatch(calls[0], /vertical/);
  const svg = async () => ({ status: 200, type: "image/svg+xml", buf: Buffer.from("<svg/>") });
  assert.equal(await fetchShotImage("https://cdn.dribbble.com/u/a.svg", { get: svg }), null);
});

test("shot okuma paleti Dribbble renkleriyle doldurur; görsel hatası akışı durdurmaz", async () => {
  const page = await fetchDribbbleShot(SHOT, {
    getHtml: async () => ({ source: html, url: SHOT, truncated: false }),
    getImage: async () => { throw new Error("cdn"); }
  });
  assert.deepEqual(page.palette, ["#1e1b4b", "#f97316"]);
  assert.equal(page.shot.imageData, null);
  assert.equal(page.title, "Fintech Mobile App");
});

test("Stüdyo isteği Dribbble shot adresini ve Dribbble aramasını tanır", () => {
  assert.deepEqual(inferStudioWebIntent("Bunun gibi bir uygulama yap " + SHOT),
    { kind: "page", query: "Bunun gibi bir uygulama yap " + SHOT, url: SHOT, dribbble: true });
  const search = inferStudioWebIntent("Dribbble'dan fintech uygulaması tasarımı bul ve benzerini üret");
  assert.equal(search.kind, "search");
  assert.equal(search.dribbble, true);
  assert.match(search.query, /fintech uygulaması site:dribbble\.com\/shots$/);
  assert.equal(inferStudioWebIntent("Dribbble'a bakma, fintech uygulaması tasarla"), null);
  assert.equal(dribbbleQuery("dribbble"), "app ui site:dribbble.com/shots");
});

test("Dribbble araması ilk shot sonucunu shot okuyucusuyla açar", async () => {
  const research = createStudioResearch({
    search: async () => ({ provider: "Brave", sources: [{ url: "https://dribbble.com/tags/fintech", title: "Etiket" }, { url: SHOT, title: "Shot" }] }),
    readShot: async url => ({ url, title: "Fintech Mobile App", sections: [], shot: { url, title: "Fintech Mobile App", colors: [], tags: [] } }),
    read: async () => { throw new Error("genel okuyucu kullanılmamalı"); }
  });
  const result = await research({ prompt: "Dribbble'da fintech tasarımı bul", user: { id: "u1" } });
  assert.equal(result.provider, "Dribbble");
  assert.equal(result.page.url, SHOT);
  assert.equal(result.page.shot.title, "Fintech Mobile App");
});

test("model bağlamı görsel verisini taşımaz; kural özgün varlık ve kontrast ister", () => {
  const text = dribbbleContext({ url: SHOT, title: "T", designer: "D", colors: ["#000000"], tags: ["ui"], imageData: "data:image/png;base64,AAAA", image: "https://cdn.dribbble.com/a.png" });
  assert.doesNotMatch(text, /base64/);
  assert.match(text, /"image":"ekte"/);
  assert.match(DRIBBBLE_RULE, /logosunu/);
  assert.match(DRIBBBLE_RULE, /4\.5:1/);
});
