import test from "node:test";
import assert from "node:assert/strict";
import { encodeQrMatrix, renderQrSvg, rsRemainder } from "./qr-svg.mjs";

test("Reed-Solomon üreteci standart bilinen vektörü doğrular", () => {
  // ISO/IEC 18004 örnek: 16 veri baytı → 10 ECC baytı (Sürüm 1-M)
  const data = new Uint8Array([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]);
  const ec = rsRemainder(data, 10);
  assert.equal(ec.length, 10);
  assert.deepEqual([...ec], [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
});

test("QR matris bulucu desenleri, sürüm boyutu ve SVG çıktısı geçerli", () => {
  const short = encodeQrMatrix("https://gitmapp.com/p/123");
  assert.equal(short.version, 2);
  assert.equal(short.size, 25);
  // Sol üst 7x7 bulucu deseninin kenarları koyu (1), iç çerçeve açık (-1), merkez 3x3 koyu (1)
  assert.equal(short.matrix[0][0], 1);
  assert.equal(short.matrix[1][1], -1);
  assert.equal(short.matrix[3][3], 1);
  // Dark module (4*v + 9, 8)
  assert.equal(short.matrix[4 * short.version + 9][8], 1);

  const longUrl = "https://api.gitmapp.com/api/field/pay/0123456789abcdef0123456789abcdef?stage=balance&inv=GMF-2026-0042";
  const svg = renderQrSvg(longUrl, { size: 260, label: "Bakiye Ödeme QR" });
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(svg, /aria-label="Bakiye Ödeme QR"/);
  assert.match(svg, /<path d="M/);
  assert.ok(svg.length > 500);
});

test("QR kod boş veya aşırı uzun içerikte anlamlı hata döner", () => {
  assert.throws(() => encodeQrMatrix(""), /boş/);
  assert.throws(() => encodeQrMatrix("x".repeat(400)), /çok uzun/);
});
