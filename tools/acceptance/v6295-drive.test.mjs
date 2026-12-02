import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const source = readFileSync(new URL("../../catalog/drive-import.js", import.meta.url), "utf8");
function importer(fetch) {
  const window = {};
  vm.runInNewContext(source, {window, fetch, TextDecoder});
  return window.GM_DRIVE_IMPORT;
}
test("Drive exports Docs and Sheets, reads text files and never trusts a file URL", async () => {
  for (const [mime, end] of [["application/vnd.google-apps.document","/export?mimeType=text%2Fplain"],["application/vnd.google-apps.spreadsheet","/export?mimeType=text%2Fcsv"],["text/plain","?alt=media"]]) {
    const drive = importer((url, options) => {
      assert.equal(url, "https://www.googleapis.com/drive/v3/files/a%2Fb" + end);
      assert.equal(options.headers.Authorization, "Bearer test");
      return new Response("Dosya içeriği");
    });
    const file = await drive.read({id:"a/b", name:"Metin", mimeType:mime}, "test");
    assert.equal(file.content, "Dosya içeriği");
  }
});
test("Unsupported, oversized and inaccessible files do not enter the draft", async () => {
  const doc = {id:"a", mimeType:"text/plain"};
  await assert.rejects(importer(()=>assert.fail()).read({...doc,mimeType:"image/png"}), /dosyası seç/);
  await assert.rejects(importer(()=>new Response("a".repeat(200001))).read(doc), /200 KB/);
  await assert.rejects(importer(()=>new Response(null,{status:403})).read(doc), /Dosya okunamadı/);
});
