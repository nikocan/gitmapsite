import { EventEmitter } from "node:events";
import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import { makeFetcher } from "./depo.mjs";
import { readReference, registerWebReference } from "./web-reference.mjs";

const source = `<!doctype html><html lang="tr"><head><title>Örnek &amp; İşler</title>
<meta name="description" content="Ürün kataloğu"><style>h1{color:#134779;font-family:Georgia}</style></head>
<body><nav><a href="/destek"><b>Destek</b></a><a href="/destek#form">Yardım</a><a href="javascript:alert(1)">Geçersiz</a><a href="http://localhost/">Gizli</a></nav>
<h1>Ürünler</h1><p>Modelleri karşılaştır.</p><img alt="Ürün görseli" src="/gorsel">
<button onclick="steal()">Karşılaştır</button><script>steal()</script><iframe src="/embedded">Eklenti</iframe>
<h2>Teklif</h2><form action="/secret"><label>E-posta</label><input value="özel-değer" type="email">
<input type="hidden" value="gizli-belirteç"><textarea>gizli gönderi</textarea></form>
<p>Sayı &#999999999999; ve karakter &#xD800;</p></body></html>`;

test("web referansı başlıkları, güvenli bağlantıları ve kontrol adlarını düz veri olarak çıkarır", () => {
  const page = readReference(source, "https://example.org/catalog");
  assert.equal(page.title, "Örnek & İşler");
  assert.equal(page.description, "Ürün kataloğu");
  assert.deepEqual(page.links, [{url:"https://example.org/destek",label:"Destek"}]);
  assert.deepEqual(page.sections.map(section => section.heading), ["Sayfa başlangıcı","Ürünler","Teklif"]);
  assert.deepEqual(page.sections[1].actions,[{kind:"Görsel",label:"Ürün görseli"},{kind:"Düğme",label:"Karşılaştır"}]);
  assert.deepEqual(page.palette, ["#134779"]);
  assert.deepEqual(page.fonts, ["Georgia"]);
  assert.doesNotMatch(JSON.stringify(page), /<script|steal\(|özel-değer|gizli-belirteç|gizli gönderi|embedded|localhost/);
  assert.match(page.sections[2].text, /Sayı � ve karakter �/);
});

function fixture(fetch) {
  const handlers = new Map();
  let time = 100;
  registerWebReference({
    route: (method,path,action) => {
      assert.equal(method,"POST");
      handlers.set(path, action);
    },
    need: (condition,status,message) => { if (!condition) throw Object.assign(new Error(message),{status}); },
    get: fetch,
    now: () => time,
    searchKey: "",
    searchFetch: async () => new Response('<div class="no-results">No results found</div>')
  });
  return {
    read: (url, user = {id:"reader"}) => handlers.get("/api/studio/web-reference")({user,body:{url}}),
    search: () => handlers.get("/api/research/web")({body:{query:"İstanbul"},res:new EventEmitter()}),
    advance: () => { time += 60_001; }
  };
}

test("kimlik ve yalnız normal porttaki genel adresler dış isteği sınırlar", async () => {
  let calls = 0;
  const feature = fixture(async (url,options) => {
    calls++;
    assert.equal(url.href,"https://example.org/katalog");
    assert.ok(options.signal instanceof AbortSignal);
    assert.equal(options.max,900000);
    return {url:url.href,type:"text/html",status:200,buf:Buffer.from(source)};
  });
  await assert.rejects(feature.read("example.org",null), {status:401});
  for (const url of ["localhost", "http://127.0.0.1", "http://[::ffff:7f00:1]", "http://[2002:7f00:1::]", "http://169.254.169.254", "https://example.org:444/", "https://user:secret@example.org", "file:///tmp/a"]) {
    await assert.rejects(feature.read(url), {status:400});
  }
  assert.equal(calls,0);
  for (let i = 0; i < 8; i++) assert.equal((await feature.read("example.org/katalog#bolum")).page.title, "Örnek & İşler");
  await assert.rejects(feature.read("example.org/katalog"), {status:429});
  feature.advance();
  assert.ok((await feature.read("example.org/katalog")).page.sections.length);
});

test("yönlendirme sonunda genel HTML olmayan yanıt reddedilir", async () => {
  const pdf = fixture(async () => ({url:"https://example.org/file",status:200,type:"application/pdf"}));
  await assert.rejects(pdf.read("example.org"),{status:422});
  const internal = fixture(async () => ({url:"http://127.0.0.1/",status:200,type:"text/html",buf:Buffer.from(source)}));
  await assert.rejects(internal.read("example.org"),{status:422});
  const blocked = fixture(async () => { throw Object.assign(new Error("İç ağ"),{code:"EPRIVATE"}); });
  await assert.rejects(blocked.read("example.org"),{status:400});
  const tooBig = fixture(async () => { throw Object.assign(new Error("Dosya çok büyük"),{code:"EBIG"}); });
  await assert.rejects(tooBig.read("example.org"),{status:422,message:/okuma sınırını aştı/i});
});

test("büyük harfli alan adı (Www.) normalleşir ve büyük HTML sayfaları kesilerek okunur", async () => {
  let received = null;
  const feature = fixture(async (url, options) => {
    received = { href: url.href, truncate: options.truncate, max: options.max };
    return { url: url.href, type: "text/html", status: 200, buf: Buffer.from(source), truncated: true };
  });
  const res = await feature.read("Www.Example.org");
  assert.equal(received.href, "https://www.example.org/");
  assert.equal(received.max, 900000);
  assert.equal(received.truncate, true);
  assert.equal(res.page.title, "Örnek & İşler");
});

test("makeFetcher truncate:true büyük HTML yanıtını EBIG yerine max baytta güvenle keser", async () => {
  const big = "<html><head><title>Büyük Sayfa</title></head><body><h1>Başlık</h1>" + "a".repeat(120_000) + "</body></html>";
  const srv = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(big);
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  try {
    const url = `http://127.0.0.1:${srv.address().port}/`;
    const get = makeFetcher({ allowLocal: true });
    await assert.rejects(get(url, { max: 4096 }), { code: "EBIG" });
    const trunc = await get(url, { max: 4096, truncate: true });
    assert.equal(trunc.status, 200);
    assert.equal(trunc.truncated, true);
    assert.equal(trunc.buf.length, 4096);
    const page = readReference(trunc.buf.toString("utf8"), url);
    assert.equal(page.title, "Büyük Sayfa");
  } finally {
    await new Promise((r) => srv.close(r));
  }
});




test("web search is registered with a bounded guest budget and recovers next minute", async () => {
  const feature = fixture(() => { throw new Error("Reference fetch should not run"); });
  for (let i = 0; i < 12; i++) assert.equal((await feature.search()).provider, "DuckDuckGo");
  await assert.rejects(feature.search(), {status:429});
  feature.advance();
  assert.equal((await feature.search()).provider, "DuckDuckGo");
});
