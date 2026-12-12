import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const window = {};
vm.runInNewContext(readFileSync(new URL("../spectrum/dot-call.js", import.meta.url),"utf8"), {window,URL});
const {command,spoken,isEcho} = window.GitmappDotTurns;

test("Dot opens shared views and understands Turkish requests", () => {
  assert.equal(command("Web sayfası, yeni bir web sayfası açalım. www.google.com'a girelim. Bir orada araştırma yapalım.").url,"https://www.google.com/");
  assert.equal(command("Dot, önizlemeyi açıp birlikte bakalım.").tab,"preview");
  assert.equal(command("Kodu göster").tab,"code");
  assert.equal(command("Tasarımı aç").tab,"design");
  assert.equal(command("Projelerimi aç").page,"uygulamalarim");
  assert.equal(command("Google’da kafe tasarımı ara").query,"kafe tasarımı");
});

test("Dot leaves ambiguous, mutating and credential-bearing input out of local navigation", () => {
  for (const input of ["Kodu sil", "önizlemeyi açma", "Siteyi yayınla", "https://a:b@example.com aç", "https://example.com/?token=test aç", "javascript:alert(1) aç","Google'a gitmek nasıl olur?"]) {
    assert.equal(command(input),null,input);
  }
});

test("Dot filters immediate echoes without swallowing short new turns", () => {
  const last={text:"Aramada üç kaynak buldum. İlk sonuç Gitmapp.",at:100};
  assert.ok(isEcho(last,"Aramada üç kaynak buldum!",700));
  assert.ok(!isEcho(last,"İlk sonuç",700));
  assert.ok(!isEcho(last,last.text,3000));
  assert.equal(spoken("Önizlemeye geçiyorum."),"Önizlemeye geçiyorum.");
  assert.match(spoken("Birinci cümle. İkinci cümle. "+"Ayrıntı ".repeat(80)),/^Birinci cümle. İkinci cümle. Devamı ekranda\.$/);
});

test("v7.3.0: Eller serbest geniş sahne, yan yana düzen, Nano Banana 3, 3B kartlar ve güvenli bağlantı komutları", () => {
  const wide = command("Geniş sahneyi aç");
  assert.equal(wide.spatial, true);
  assert.equal(wide.layout, "wide");
  assert.equal(wide.focus, true);

  const split = command("Yan yana görünüm aç");
  assert.equal(split.spatial, true);
  assert.equal(split.layout, "split");

  const orbit = command("Yörünge görünümüne dön");
  assert.equal(orbit.spatial, true);
  assert.equal(orbit.layout, "orbit");

  const nb3 = command("Nano Banana 3 ile cam efektli 4K ürün kartı üret");
  assert.equal(nb3.spatial, true);
  assert.equal(nb3.window, "design");
  assert.equal(nb3.nb3.model, "nano-banana-3");
  assert.equal(nb3.nb3.resolution, "4K");

  const nbTransparent = command("Şeffaf zeminle minimal logo görseli çiz");
  assert.equal(nbTransparent.spatial, true);
  assert.equal(nbTransparent.window, "design");
  assert.equal(nbTransparent.nb3.background, "TRANSPARENT");

  const mailCard = command("Mail kartını aç");
  assert.equal(mailCard.spatial, true);
  assert.equal(mailCard.window, "mail");
  assert.equal(mailCard.focus, true);

  const ghConn = command("GitHub bağla");
  assert.equal(ghConn.spatial, true);
  assert.equal(ghConn.window, "mcp");
  assert.equal(ghConn.connector, "github");

  const canvaConn = command("Canva'yı bağla");
  assert.equal(canvaConn.spatial, true);
  assert.equal(canvaConn.window, "mcp");
  assert.equal(canvaConn.connector, "canva");

  const skillsCmd = command("Beceriler sayfasını açar mısın");
  assert.equal(skillsCmd.page, "beceriler");
  assert.match(skillsCmd.message, /Beceriler/);

  const tplCmd = command("Şablonları göster");
  assert.equal(tplCmd.page, "sablonlar");

  const settingsCmd = command("Ayarlar sayfasını açar mısın");
  assert.equal(settingsCmd.page, "ayarlar");

  for (const blocked of ["Nano Banana 3 ile siteyi yayınla", "Geniş sahneyi açma", "Mail kartını sil", "GitHub bağlantısını kaldır", "Beceriler sayfasını sil"]) {
    assert.equal(command(blocked), null, blocked);
  }
});
