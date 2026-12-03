import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const {partial,isolate}=createRequire(import.meta.url)("../catalog/studio-live.js");
const source='<!doctype html><html><head><style>body{color:black}'+ 'main{padding:2px}'.repeat(20)+'</style></head><body><main>Kalite kontrolü</main><script>alert(1)</script></body></html>';
test("Canlı taslak yalnız biçimlendirilmiş HTML kabul eder",()=>{assert.equal(partial("Sadece metin"),null);assert.equal(partial("<main>Yarım"),null);assert.match(partial(source),/Kalite kontrolü/);assert.doesNotMatch(partial(source),/<script/)});
test("Yerel önizleme ağ erişimini engelleyen politika içerir",()=>{const safe=isolate(source,false);assert.match(safe,/connect-src 'none'/);assert.match(safe,/script-src 'unsafe-inline'/);assert.ok(safe.indexOf("Content-Security-Policy")<safe.indexOf("<script"));assert.doesNotMatch(isolate(source,true),/<script/);assert.doesNotMatch(isolate('<meta http-equiv="refresh" content="0;url=https://example.com">'),/http-equiv="refresh"/)});
