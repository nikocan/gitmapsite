// v6.6 Gitmapp kural kapısı: CLAUDE.md anayasasının makineyle denetlenen kuralları.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { check, report, version, topEntry } from "../tools/rules-check.mjs";

const page = (v, note = "🎨 Açıklayıcı bir Türkçe sürüm notu maddesi", style = "", body = "") =>
  `<html><style>${style}</style><script>const VERSION="${v}";\nconst CHANGELOG=[\n {v:"${v}",date:"2026-11-30",items:[\n  "${note}"]},\n];${body}</script></html>`;
const ids = (r, level) => r.filter((x) => !level || x.level === level).map((x) => x.id);
const idx = (before, after, added = []) => ({ path: "index.html", status: "M", before, after, added });

test("sürüm artmadan arayüz değişikliği geçmez; doğru sürüm ve not geçer", () => {
  assert.ok(ids(check({ files: [idx(page("6.5.0"), page("6.5.0", undefined, "a{}"))] }), "hata").includes("surum"));
  assert.ok(ids(check({ files: [idx(page("6.5.0"), page("6.6.0").replace('{v:"6.6.0"', '{v:"6.5.0"'))] }), "hata").includes("surum-notu"));
  assert.ok(ids(check({ files: [idx(page("6.5.0"), page("6.6.0", "kısa"))] }), "hata").includes("surum-notu"));
  assert.deepEqual(ids(check({ files: [idx(page("6.5.0"), page("6.6.0"))] }), "hata"), []);
  // yalnız belge değişikliği sürüm istemez
  assert.deepEqual(ids(check({ files: [{ path: "README.md", status: "M", before: "a", after: "b", added: ["b"] }] }), "hata"), []);
});

test("görsel tercihler kapıyı engellemez; ortak renk tokenı yalnız bakım önerisidir", () => {
  const b = page("6.5.0", undefined, ".x{color:#e4ff3d}"), a = page("6.6.0", undefined, ".x{color:#e4ff3d}.y{color:#E4FF3D}.btn{background:var(--acc)}");
  const r = check({ files: [idx(b, a)] });
  assert.ok(r.some((x) => x.id === "tasarim-token" && x.level === "bilgi" && /1 yeni #e4ff3d/.test(x.text) && /var\(--acc\)/.test(x.text)));
  assert.deepEqual(ids(r, "hata"), []);
  assert.ok(!ids(r).includes("limon-dugme"));
  assert.deepEqual(ids(check({ files: [idx(b, page("6.6.0", undefined, ".x{color:var(--acc)}"))] }), "hata"), []);
  const projectStyle = "button{background:#a3e635;border:0;border-radius:0;box-shadow:none}.icon{background:transparent}.preview{border:none;box-shadow:none}";
  const projectResult = check({ files: [{ path: "catalog/x.css", status: "M", before: "", after: projectStyle, added: [projectStyle] }, idx(page("6.5.0"), page("6.6.0"))] });
  assert.deepEqual(ids(projectResult, "hata"), []);
  assert.deepEqual(ids(projectResult, "uyarı"), []);
  assert.ok(ids(projectResult, "bilgi").includes("tasarim-token"));
});

test("sır, dış paket, sabitlenmemiş CDN ve DROP TABLE hata verir", () => {
  const files = [
    { path: "server/x.mjs", status: "M", before: "", after: "", added: ['const k="sk-ant-api03-abcdefghijklmnopqrstuv";', 'import express from "express";', 'db.exec("DROP TABLE users")'] },
    { path: "server/x.test.mjs", status: "M", before: "", after: "", added: [] },
    idx(page("6.5.0"), page("6.6.0"), ['<script src="https://unpkg.com/react/umd/react.js"></script>']),
  ];
  const e = ids(check({ files }), "hata");
  for (const id of ["sir", "bagimlilik", "cdn", "veri"]) assert.ok(e.includes(id), id);
  assert.ok(!ids(check({ files: [idx(page("6.5.0"), page("6.6.0"), ['<script src="https://unpkg.com/react@18.3.1/umd/react.js"></script>'])] })).includes("cdn"));
  // testteki sahte anahtar ve belgede geçen "DROP TABLE" sözcüğü hata değildir
  const docs = check({ files: [{ path: "server/a.test.mjs", status: "M", added: ['const k="sk-ant-api03-abcdefghijklmnopqrstuv";'] }, { path: "server/CLAUDE.md", status: "M", added: ["DROP TABLE yazılmaz"] }] });
  assert.ok(!ids(docs).includes("sir") && !ids(docs).includes("veri"));
});

test("yeni sunucu modülü testsiz ve belgesiz gelemez", () => {
  const files = [{ path: "server/yeni.mjs", status: "A", before: null, after: "x", added: ["x"] }, idx(page("6.5.0"), page("6.6.0"))];
  const r = check({ files });
  assert.ok(ids(r, "hata").includes("test")); assert.ok(ids(r, "uyarı").includes("readme"));
  const ok = check({ files: [...files, { path: "server/yeni.test.mjs", status: "A", added: [] }, { path: "README.md", status: "M", added: [] }] });
  assert.ok(!ids(ok, "hata").includes("test") && !ids(ok).includes("readme"));
});

test("erişilebilirlik: adsız alan uyarı, simgeli adsız düğme hata; label içindeki ve aria-label'lı alan geçer (htm => dahil)", () => {
  const add = (l) => check({ files: [{ path: "index.html", status: "M", before: page("6.5.0"), after: page("6.6.0"), added: [l] }] });
  assert.ok(ids(add('<input class="in" placeholder="Ara" onInput=${e=>setQ(e.target.value)}/>'), "uyarı").includes("erisilebilirlik"));
  assert.ok(!ids(add('<input class="in" onInput=${e=>setQ(e.target.value)} aria-label="Ara"/>')).includes("erisilebilirlik"));
  assert.ok(!ids(add('<label>Ad<input class="in" value=${v} onInput=${e=>set(e)}/></label>')).includes("erisilebilirlik"));
  assert.ok(ids(add('<button class="ib" onClick=${()=>x()}><${Icon} n="x" s=${15}/></button>'), "hata").includes("erisilebilirlik"));
  assert.ok(!ids(add('<button class="ib" aria-label="Kapat" onClick=${()=>x()}><${Icon} n="x" s=${15}/></button>')).includes("erisilebilirlik"));
});

test("iş akışı ve anayasa değişikliği işaretlenir; PR açıklamasında değerlendirme aranır", () => {
  const r = check({ files: [{ path: ".github/workflows/ci.yml", status: "M", added: [] }, { path: "CLAUDE.md", status: "M", added: [] }], prBody: "Açıklama" });
  assert.ok(ids(r, "uyarı").includes("is-akisi") && ids(r, "bilgi").includes("anayasa") && ids(r, "uyarı").includes("degerlendirme"));
  assert.ok(!ids(check({ files: [], prBody: "## Kural değerlendirmesi\nAmaç…" })).includes("degerlendirme"));
  assert.match(report([]), /geçti/); assert.match(report(r), /uyarı/);
});

test("depodaki anayasa ve mevcut sürüm kapıyla uyumlu", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.equal(topEntry(html).v, version(html), "CHANGELOG en üstü = VERSION");
  for (const f of ["../CLAUDE.md", "../server/CLAUDE.md", "../brand/design-system/CLAUDE.md"]) {
    const t = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.ok(t.length <= 5000, `${f} Kod Ajanı'nın okuma sınırı (5000) içinde`);
  }
  const c = readFileSync(new URL("../CLAUDE.md", import.meta.url), "utf8");
  for (const h of ["## 1. Amaç", "## 2. Temel işlemler", "## 3. Değerlendirme kapısı", "## 4. Ürün", "## 5. Tasarım", "## 6. Mühendislik"]) assert.ok(c.includes(h), h);
});

test("etkin tercih 'Yan vurgu çizgisi yok': kabukta kalın sol çizgi hata, ince çizgi ve proje şablonu serbest", () => {
  const base = [idx(page("6.5.0"), page("6.6.0"))];
  const bad = check({ files: [...base, { path: "spectrum/x.css", status: "M", before: "", after: "", added: [".now{border-inline-start:3px solid var(--acc)}"] }] });
  assert.ok(ids(bad, "hata").includes("yan-cizgi"));
  assert.ok(ids(check({ files: [...base, { path: "catalog/y.css", status: "M", before: "", after: "", added: [".q{border-left: 2px solid #fff}"] }] }), "hata").includes("yan-cizgi"));
  assert.ok(ids(check({ files: [...base, { path: "spectrum/z.js", status: "M", before: "", after: "", added: ['style=${{borderLeft:"4px solid red"}}'] }] }), "hata").includes("yan-cizgi"));
  const ok = check({ files: [...base,
    { path: "spectrum/x.css", status: "M", before: "", after: "", added: [".now{border:1px solid var(--ag-hairline);background:var(--ag-surface)}", ".t{border-inline-start:1px solid var(--line)}"] },
    { path: "templates/sectors/a/poster.html", status: "M", before: "", after: "", added: [".hero{border-left:6px solid var(--ac)}"] }] });
  assert.ok(!ids(ok).includes("yan-cizgi"));
});

test("v9.38.0 etkin tercih 'Durum çizgisi yok': alt çizgi, odak çerçevesi ve sert gölge çizgisi hata; renk dolgusu ve ışıma serbest", () => {
  const base = [idx(page("9.37.0"), page("9.38.0"))];
  const bad = (line, path = "spectrum/x.css") => ids(check({ files: [...base, { path, status: "M", before: "", after: "", added: [line] }] }), "hata").includes("durum-cizgisi");
  assert.ok(bad(".tab[aria-selected=true]{border-bottom:2px solid var(--acc)}"));
  assert.ok(bad(".tab.on{box-shadow:inset 0 -2px 0 var(--acc)}"));
  assert.ok(bad(".row.new{box-shadow:inset 3px 0 0 var(--acc)}", "catalog/y.css"));
  assert.ok(bad(".b:focus-visible{outline:2px solid var(--spectrum-focus)}"));
  assert.ok(bad(".b{box-shadow:3px 4px 0 var(--line)}"));
  assert.equal(bad(".tab.on{background:color-mix(in srgb,var(--acc) 16%,transparent)}"), false);
  assert.equal(bad(".b:focus-visible{outline:0;box-shadow:0 6px 22px -6px var(--f),0 0 16px 2px var(--f)}"), false);
  assert.equal(bad("@media(forced-colors:active){.b:focus-visible{outline:2px solid Highlight}}"), false);
  assert.equal(bad(".bar{border-bottom:1px solid var(--line)}"), false);
  assert.equal(bad(".hero{border-bottom:6px solid var(--ac)}", "templates/sectors/a/poster.html"), false);
});

test("K10 arayuz-dili: eş anlamlı yığma, kişisel depo yer tutucusu ve robotik ifadeler hata; temiz sözlük etiketleri ve CHANGELOG serbest", () => {
  const base = [idx(page("9.52.9"), page("9.52.10"))];
  const err = (line, path = "spectrum/x.js") => ids(check({ files: [...base, { path, status: "M", before: "", after: "", added: [line] }] }), "hata").includes("arayuz-dili");
  const warn = (line, path = "spectrum/x.js") => ids(check({ files: [...base, { path, status: "M", before: "", after: "", added: [line] }] }), "uyarı").includes("arayuz-dili");
  assert.ok(err('<button>Canlıya Al / Yayınla</button>'));
  assert.ok(err('<h3>Dağıtım ve Yayın</h3>'));
  assert.ok(err('["github", "Dallar & PR"]'));
  assert.ok(err('flows: ["Depo & PR"]'));
  assert.ok(err('button "İzinleri Güncelle / Yenile"'));
  assert.ok(err('<h3>Sunucu / Hosting Profili</h3>'));
  assert.ok(err('<h3>Web Adresi ve Yayınla</h3>'));
  assert.ok(err('<span>1 yakalanan kaynağı ekle</span>'));
  assert.ok(err('<input placeholder="sahip/depo ekle (ör. nikocan/eczab2b)"/>'));
  assert.ok(warn('<button>Canlıya Al</button>'));
  assert.ok(warn('<span>Gemini · Neon Orkestra</span>'));
  assert.equal(err('<button>Yayınla</button>'), false);
  assert.equal(err('["github", "Dallar"]'), false);
  assert.equal(err('<input placeholder="sahip/depo ekle (ör. kullanici/proje)"/>'), false);
  assert.equal(err('<button>Canlıya Al / Yayınla</button>', "templates/sectors/a/app.js"), false);
  assert.equal(err('// Dallar & PR yorumu'), false);
  const changelogNote = '  "Eski Canlıya Al / Yayınla ve Dallar & PR etiketleri temizlendi."';
  const htmlWithNote = page("9.52.10", 'Eski Canlıya Al / Yayınla ve Dallar & PR etiketleri temizlendi.');
  assert.equal(ids(check({ files: [{ path: "index.html", status: "M", before: page("9.52.9"), after: htmlWithNote, added: [changelogNote] }] }), "hata").includes("arayuz-dili"), false);
});

