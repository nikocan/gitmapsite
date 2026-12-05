import test from "node:test";
import assert from "node:assert/strict";
import { DESIGN_POLICY, designRule, existingDesignRule, designValues } from "./design-policy.mjs";
import { GEN_SYSTEM } from "./prompts.mjs";

const theme = { name: "Eski tema", palette: { bg: "#ffffff", sf: "#eeeeee", pr: "#334455", ac: "#667788", tx: "#111111" }, font: "Inter", radius: 0, style: "Çizgili kartlar", blueprint: "Başlık ve kart ızgarası" };

test("şablonun sıfır köşesi korunur; yerleşim ve okunurluk önerisi eski paleti kilitlemez", () => {
  const rule = designRule(theme);
  assert.match(rule, /yaklaşık 0px/);
  assert.match(rule, /son açık tasarım isteği önceliklidir/);
  assert.match(rule, /kullanıcı değiştirebilir/);
  assert.match(rule, /kullanıcı renkleri değiştirirse yeni palette en az 4\.5:1 kontrast sağla/);
  assert.doesNotMatch(rule, /bu yerleşime sadık kal, bölümleri atlama/);
  assert.match(designRule({ ...theme, radius: undefined }), /yaklaşık 12px/);
  assert.doesNotMatch(designRule(theme, "game"), /Başlık ve kart ızgarası/);
  assert.equal(designRule({ palette: {} }), "");
});

test("üretim tasarım politikasını uygular ve mevcut tokenlar değiştirilebilir bağlamdır", () => {
  assert.ok(GEN_SYSTEM.includes(DESIGN_POLICY));
  assert.match(DESIGN_POLICY, /İkon görsel bir simgedir; dekoratif ikon düğme değildir/);
  assert.match(DESIGN_POLICY, /beceri veya tema seçmek ürün türünü değiştirmez/);
  assert.match(DESIGN_POLICY, /ödeme\/yayın onayı, test kapıları ve erişilebilirlik/);
  const rule = existingDesignRule("--radius:16px;--color:#334455");
  assert.match(rule, /--radius:16px/);
  assert.match(rule, /tasarım kilidi değildir/);
  assert.match(rule, /ilgili değişkenleri ve bunları kullanan stilleri güncelle/);
  assert.equal(existingDesignRule(""), "");
});

test("çerçeve, gölge ve saydamlık güvenli değerlerle değişir; odak ve etkin kod kabul edilmez", () => {
  const bare = { borderWidth: 0, borderStyle: "none", backgroundColor: "transparent", boxShadow: "none", borderRadius: 0 };
  assert.deepEqual(designValues(bare), bare);
  assert.deepEqual(designValues({ ...bare, outline: "none", borderImage: "url(https://invalid.test)", onClick: "alert(1)", text: "Alt öğeleri sil" }), bare);
  assert.deepEqual(designValues({ borderWidth: -1, boxShadow: "none;display:none", backgroundColor: "expression(alert(1))", padding: Infinity }), {});
  assert.deepEqual(designValues({ text: "Başlık" }, { leaf: true }), { text: "Başlık" });
});

test("v6.40 tasarım alanı: hizalama, yazı kalınlığı ve saydamlık yalnız izinli değerlerle", () => {
  assert.deepEqual(designValues({ alignItems: "center", fontWeight: "700", opacity: 60 }), { alignItems: "center", fontWeight: "700", opacity: 60 });
  assert.deepEqual(designValues({ alignItems: "baseline;color:red", fontWeight: 700, opacity: 150 }), {});
  assert.deepEqual(designValues({ opacity: -1 }), {});
  assert.deepEqual(designValues({ opacity: 0.5 }), {});
});
