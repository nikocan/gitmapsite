import test from "node:test";
import assert from "node:assert/strict";
import "../spectrum/studio-controls.js";
const {register,parse}=globalThis.GitmappStudioControls;

test("Studio recognizes exact navigation requests in the visible menu",()=>{
 register([["ana","Ana sayfa"],["baglantilar","Bağlantılar"],["magaza","Keşfet"]]);
 assert.deepEqual(parse("Dot, Bağlantılar sayfasına geç."),{kind:"page",view:"baglantilar",close:false});
 assert.equal(parse("Ana sayfaya geç").view,"ana");
 assert.equal(parse("Keşfet’i aç").view,"magaza");
 assert.equal(parse("Ön izlemeyi kapat").close,true);
 assert.equal(parse("Web sekmesini aç").tab,"web");
 assert.equal(parse("Yönetim merkezini aç"),null);
 assert.equal(parse("Bir web uygulaması yap ve önizlemeyi aç"),null);
 assert.equal(parse("Önceki sekmeye geç").dir,-1);
 assert.equal(parse("Ne yaptın?").kind,"recap");
 assert.equal(parse("Önizlemede Görev alanına Süt al yaz").value,"Süt al");
 assert.equal(parse("Formu gönder"),null);
 register([]);
 assert.equal(parse("Bağlantıları aç"),null);
});
