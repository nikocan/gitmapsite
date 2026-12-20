import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { auditOriginality } from "./design-originality.mjs";
import {
  slugKey,
  parseLocaleNumber,
  parseCsvText,
  parseXlsxBuffer,
  extractGoogleSheetRef,
  fetchPublicGoogleSheetCsv,
  inferSheetSchema,
  buildSheetAppHtml,
  registerSheetToApp
} from "./sheet-to-app.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

// Test için gerçek, minimal bir .xlsx ZIP arşivi üretir (deflateRawSync).
function buildMinimalZip(files) {
  const localParts = [];
  const cdParts = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const nameBuf = Buffer.from(name, "utf8");
    const rawBuf = Buffer.from(content, "utf8");
    const compBuf = zlib.deflateRawSync(rawBuf);

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(8, 8);
    lh.writeUInt32LE(compBuf.length, 18);
    lh.writeUInt32LE(rawBuf.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    localParts.push(lh, nameBuf, compBuf);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(8, 10);
    ch.writeUInt32LE(compBuf.length, 20);
    ch.writeUInt32LE(rawBuf.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt32LE(offset, 42);
    cdParts.push(ch, nameBuf);

    offset += lh.length + nameBuf.length + compBuf.length;
  }
  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(files).length, 8);
  eocd.writeUInt16LE(Object.keys(files).length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, cdBuf, eocd]);
}

test("parseCsvText virgül, Türkçe noktalı virgül, sekme, UTF-8 BOM ve tırnak içi satır sonunu çözer", () => {
  const trCsv = "\uFEFFMüşteri;Tutar (TL);Not\r\nKuzey Mimarlık;18.500,50;\"İlk satır\nikinci satır\"\r\nBoğaziçi Teknik;\"42.000,00\";\"\"\"Özel\"\" teklif\"";
  const r1 = parseCsvText(trCsv);
  assert.equal(r1.delimiter, ";");
  assert.deepEqual(r1.headers, ["Müşteri", "Tutar (TL)", "Not"]);
  assert.equal(r1.totalRows, 2);
  assert.equal(r1.rows[0][2], "İlk satır\nikinci satır");
  assert.equal(r1.rows[1][2], '"Özel" teklif');

  const tsv = "Ad\tDurum\nAli\tAçık\nAyşe\tKapalı";
  const r2 = parseCsvText(tsv);
  assert.equal(r2.delimiter, "\t");
  assert.equal(r2.rows.length, 2);

  const enCsv = 'Name,Amount\n"Atlas, Ltd",1250.75';
  const r3 = parseCsvText(enCsv);
  assert.equal(r3.delimiter, ",");
  assert.equal(r3.rows[0][0], "Atlas, Ltd");
});

test("parseXlsxBuffer gerçek .xlsx ZIP dosyasını, sharedStrings ve seyrek hücreleri okur", () => {
  const xlsx = buildMinimalZip({
    "xl/sharedStrings.xml": `<?xml version="1.0" encoding="UTF-8"?><sst><si><t>Müşteri</t></si><si><t>Tutar</t></si><si><t>Durum</t></si><si><t>Şahin &amp; Co</t></si><si><t>Onaylandı</t></si></sst>`,
    "xl/worksheets/sheet1.xml": `<?xml version="1.0" encoding="UTF-8"?><worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row><row r="2"><c r="A2" t="s"><v>3</v></c><c r="C2" t="s"><v>4</v></c></row><row r="3"><c r="A3" t="inlineStr"><is><t>Güneş Ltd</t></is></c><c r="B3"><v>1490.5</v></c><c r="C3" t="b"><v>1</v></c></row></sheetData></worksheet>`
  });
  const parsed = parseXlsxBuffer(xlsx);
  assert.deepEqual(parsed.headers, ["Müşteri", "Tutar", "Durum"]);
  assert.equal(parsed.totalRows, 2);
  assert.deepEqual(parsed.rows[0], ["Şahin & Co", "", "Onaylandı"]);
  assert.deepEqual(parsed.rows[1], ["Güneş Ltd", "1490.5", "Evet"]);

  assert.throws(() => parseXlsxBuffer(Buffer.from("not a zip file at all 123456")), /xlsx/i);
});

test("Google E-Tablo referans doğrulama SSRF engeller ve özel tablo hatası verir", async () => {
  const ok = extractGoogleSheetRef("https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=12345");
  assert.equal(ok.ok, true);
  assert.equal(ok.id, "1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms");
  assert.equal(ok.gid, "12345");

  assert.equal(extractGoogleSheetRef("http://127.0.0.1:8080/spreadsheets/d/1234567890123456").ok, false);
  assert.equal(extractGoogleSheetRef("https://evil.example.com/spreadsheets/d/1234567890123456").ok, false);
  assert.equal(extractGoogleSheetRef("kisa").ok, false);

  const good = await fetchPublicGoogleSheetCsv(ok.id, {
    fetcher: async url => {
      assert.ok(url.startsWith("https://docs.google.com/spreadsheets/d/"));
      return { ok: true, status: 200, text: async () => "Ad;Tutar\nTest;100" };
    }
  });
  assert.ok(good.csvText.includes("Test;100"));

  await assert.rejects(
    () => fetchPublicGoogleSheetCsv(ok.id, { fetcher: async () => ({ ok: false, status: 403, text: async () => "" }) }),
    /herkese açık değil/i
  );
  await assert.rejects(
    () => fetchPublicGoogleSheetCsv(ok.id, { fetcher: async () => ({ ok: true, status: 200, text: async () => "<!doctype html><html><body>Login</body></html>" }) }),
    /herkese açık değil/i
  );
});

test("inferSheetSchema Türkçe sütun tiplerini, sayısal biçimleri ve my_ izolasyonunu çıkarır", () => {
  assert.equal(slugKey("Müşteri Adı"), "musteri_adi");
  assert.equal(parseLocaleNumber("18.500,75 ₺"), 18500.75);
  assert.equal(parseLocaleNumber("$1,250.50"), 1250.5);

  const headers = ["Müşteri", "E-posta", "Telefon", "Tutar (TL)", "Durum", "Tarih"];
  const rows = [
    ["Kuzey Mimarlık", "selin@kuzey.com.tr", "0532 100 20 30", "18.500,00", "Teklif", "10.12.2026"],
    ["Boğaziçi Teknik", "murat@bogazici.com.tr", "0533 210 30 40", "42.000,50", "Kazanıldı", "2026-12-12"],
    ["Atlas Danışmanlık", "derya@atlas.com.tr", "0535 320 40 50", "12.500,00", "Teklif", "14.12.2026"],
    ["Marmara Medikal", "emre@marmara.com.tr", "0542 430 50 60", "29.000,00", "Kazanıldı", "16.12.2026"]
  ];
  const schema = inferSheetSchema(headers, rows, { title: "Satış Takip", requireAuth: true });
  assert.equal(schema.collectionName, "my_satis_takip");
  const types = Object.fromEntries(schema.columns.map(c => [c.key, c.type]));
  assert.equal(types.e_posta, "email");
  assert.equal(types.telefon, "phone");
  assert.equal(types.tutar_tl, "currency");
  assert.equal(types.durum, "status");
  assert.equal(types.tarih, "date");
  assert.equal(schema.records[0].tarih, "2026-12-10");
  assert.equal(schema.kpis.metric.sum, 102000.5);
  assert.deepEqual(schema.columns.find(c => c.key === "durum").options, ["Teklif", "Kazanıldı"]);
});

test("buildSheetAppHtml geçerli JS, 0 özgünlük bulgusu, GitmappAuth/privateCollection ve XSS koruması sağlar", () => {
  const xssPayload = '</script><img src=x onerror=alert(1)>';
  const schema = inferSheetSchema(
    ["Müşteri", "Tutar", "Durum", "E-posta"],
    [[xssPayload, "1.200,00", "Açık", "test@ornek.com"]],
    { title: "Satış & CRM", requireAuth: true }
  );
  const html = buildSheetAppHtml(schema, schema.records);
  assert.ok(html.startsWith("<!doctype html>"));
  assert.ok(html.includes("window.GitmappAuth"));
  assert.ok(html.includes("window.GitmappDB.privateCollection"));
  assert.ok(html.includes("INITIAL_ROWS"));
  assert.ok(!html.includes(xssPayload), "Ham </script> enjeksiyonu HTML içinde bulunmamalı");
  assert.ok(html.includes("\\u003c/script\\u003e"));

  const audit = auditOriginality(html);
  assert.deepEqual(audit.findings, [], `Özgünlük bulguları: ${JSON.stringify(audit.findings)}`);

  const scriptMatch = /<script>([\s\S]*?)<\/script>/.exec(html);
  assert.ok(scriptMatch, "Uygulama script bloğu bulunamadı");
  assert.doesNotThrow(() => new Function(scriptMatch[1]));
});

test("HTTP API uç noktaları giriş koruması uygular ve üst düzey credits anahtarı döndürmez", async () => {
  const routes = new Map();
  registerSheetToApp({
    route: (m, p, fn) => routes.set(`${m} ${p}`, fn),
    need: (cond, code, msg) => { if (!cond) { const e = new Error(msg); e.status = code; throw e; } },
    str: (v, max = 120) => String(v ?? "").trim().slice(0, max)
  });

  const analyze = routes.get("POST /api/studio/sheet-app/analyze");
  const generate = routes.get("POST /api/studio/sheet-app/generate");
  assert.ok(analyze && generate);

  await assert.rejects(() => analyze({ user: null, body: {} }), err => err.status === 401);

  const csvText = "Ad;Tutar;Durum\nKuzey;1500;Açık\nGüney;2500;Kapalı";
  const aRes = await analyze({ user: { id: "u1" }, body: { title: "Demo", csvText } });
  assert.equal(aRes.rowCount, 2);
  assert.equal(aRes.collectionName, "my_demo");
  assert.equal("credits" in aRes, false);

  const gRes = await generate({ user: { id: "u1" }, body: { title: "Demo", csvText, requireAuth: true } });
  assert.ok(gRes.html.includes("privateCollection"));
  assert.deepEqual(gRes.originality.findings, []);
  assert.equal("credits" in gRes, false);
});

test("server.mjs, index.html, seven-tools.js ve seven-studio.js bağlantıları tamdır", () => {
  const serverMjs = fs.readFileSync(path.join(root, "server/server.mjs"), "utf8");
  const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const toolsJs = fs.readFileSync(path.join(root, "spectrum/seven-tools.js"), "utf8");
  const studioJs = fs.readFileSync(path.join(root, "spectrum/seven-studio.js"), "utf8");

  assert.ok(serverMjs.includes("registerSheetToApp"));
  assert.ok(indexHtml.includes('spectrum/sheet-to-app.js?v=9.52.5'));
  assert.ok(indexHtml.includes('spectrum/sheet-to-app.css?v=9.52.5'));
  assert.ok(indexHtml.includes("GitmappSheetToApp"));
  assert.ok(toolsJs.includes('"/tablo"'));
  assert.ok(studioJs.includes("SheetToAppModal"));
  assert.ok(studioJs.includes("Excel / CSV’den uygulama"));
});
