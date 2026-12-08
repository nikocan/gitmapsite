import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("index.html", "utf8");
const server = fs.readFileSync("server/server.mjs", "utf8");

test("v6.87.0 proje hafızası, # kısayolu ve kendi komutların", () => {
  assert.match(html, /const VERSION="6\.(8[7-9]|9\d)\.\d+"/);
  assert.match(html, /\{v:"6\.87\.0"/);
  // Slash komutları
  assert.match(html, /\["\/hafiza","book","Proje hafızası/);
  assert.match(html, /\["\/komut","edit","Kendi komutunu/);
  // Hafıza her üretime gider ve projeyle kaydedilir
  assert.match(html, /instructions:\[memoryRule\(st\.memory\),runRef\.current\.instructions/);
  assert.match(html, /promptSkills:st\.promptSkills,memory:st\.memory\|\|""/);
  assert.match(html, /memory:a\.meta\?\.memory/);
  assert.match(server, /typeof m\.memory === "string"/);
  // "# kural" kısayolu üretim başlatmaz
  assert.match(html, /if\(\/\^#\\s\+\\S\/\.test\(text\)&&!atts\.length\)/);
  // Kullanıcı komutları: cihazda, ayrılmış adlar korunur, menüde görünür
  assert.match(html, /LS\.set\("gm:userCmds"/);
  assert.match(html, /Gitmapp’in kendi komutu/);
  assert.match(html, /\.\.\.myCmds\.map\(x=>\["\/"\+x\.name,"sparkles"/);
  // Erişilebilirlik: sekmeler ve simge düğmeleri adlı
  assert.match(html, /role="tablist" aria-label="Kural türü"/);
  assert.match(html, /aria-label=\$\{"\/"\+c\.name\+" komutunu sil"\}/);
  // İzlenebilirlik
  for (const e of ["project_memory_save", "project_memory_quick", "user_command_save", "user_command_run"]) assert.ok(html.includes(e), e);
});

test("v6.87.0 yardımcılar: komut adı ve hafıza kuralı", () => {
  const src = html.slice(html.indexOf("const MEMORY_MAX="), html.indexOf("const userCmds="));
  const fn = new Function(src + "; return {cmdName, memoryRule, memoryLines, cleanMemory};");
  const { cmdName, memoryRule, memoryLines, cleanMemory } = fn();
  assert.equal(cmdName("/Şık Başlık!"), "sik-baslik");
  assert.equal(memoryLines("- Hedef kitle: \n- Renk: lacivert"), 1);
  assert.equal(memoryRule("- Hedef kitle: \n- Dil: "), "");
  assert.match(memoryRule("- TL kullan"), /Proje hafızası/);
  assert.doesNotMatch(cleanMemory("<b>`x`</b>"), /[<>`]/);
});
