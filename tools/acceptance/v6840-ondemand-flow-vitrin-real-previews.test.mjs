import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (p) => fs.readFileSync(p, "utf8");

test("v6.84.0 İsteğe bağlı Akış Vitrini ve gerçek şablon/uygulama görselleri entegrasyonu", () => {
  const html = read("index.html");
  const sfsJs = read("spectrum/studio-flow-stage.js");
  const sfsCss = read("spectrum/studio-flow-stage.css");
  const envatoJs = read("spectrum/envato-showcase.js");

  // Sürüm, değişiklik günlüğü ve önbellek sorguları
  assert.match(html, /const VERSION="6\.8[4-9]\.\d+";/);
  assert.match(html, /\{v:"6\.84\.0",date:"2026-12-07"/);
  assert.match(html, /href="spectrum\/studio-flow-stage\.css\?v=6\.8[4-9]\.\d+"/);
  assert.match(html, /src="spectrum\/studio-flow-stage\.js\?v=6\.8[4-9]\.\d+"/);
  assert.match(html, /src="catalog\/premium-mobile-50\.js\?v=6\.8[4-9]\.\d+"/);

  // Aktif Stüdyo akışında vitrin varsayılan olarak gizli, yalnızca flowVitrinOpen=true iken render edilmeli
  assert.match(html, /const \[flowVitrinOpen,setFlowVitrinOpen\]=useState\(false\);/);
  assert.match(html, /!chatMode&&!focused&&flowVitrinOpen&&html`<\$\{StudioFlowStage\}\s+variant="inline"\s+defaultExpanded=\$\{true\}\s+onClose=\$\{\(\)=>setFlowVitrinOpen\(false\)\}/);

  // Sıfır ekstra yükseklikli istem kutusu çağrı düğmesi, + menüsü ve /vitrin komutu
  assert.match(html, /gm-sfs-composer-trig/);
  assert.match(html, /aria-pressed=\$\{flowVitrinOpen\}/);
  assert.match(html, /Şablon ve görsel vitrinini aç/);
  assert.match(html, /"\/vitrin"/);
  assert.match(html, /if\(c==="\/vitrin"\)/);

  // Seçim bitince ve gönderimde otomatik kapanmalı
  assert.match(html, /function addFlowRef[\s\S]*?setFlowVitrinOpen\(false\);/);
  assert.match(html, /function openFlowTemplate[\s\S]*?setFlowVitrinOpen\(false\);/);
  assert.match(html, /function launchFlowCard[\s\S]*?setFlowVitrinOpen\(false\);/);

  // Gönderilen kullanıcı mesajında seçilen şablonların gerçek önizleme kartları görünmeli
  assert.match(html, /mu-flow-refs/);
  assert.match(html, /mu-flow-thumb/);

  // Gerçek görsel önizleme CSS ve JS sınıfları
  assert.match(sfsJs, /resolveCardPreviewImage/);
  assert.match(sfsJs, /gm-sfs-real-img/);
  assert.match(sfsJs, /gm-sfs-ref-thumb/);
  assert.match(sfsJs, /gm-sfs-ghost-thumb/);
  assert.match(sfsJs, /gm-sfs-ad-thumb/);
  assert.match(sfsJs, /gm-sfs-close-btn/);
  assert.match(sfsCss, /\.gm-sfs-real-img\s*\{[\s\S]*object-fit:\s*cover;/);
  assert.match(sfsCss, /\.gm-sfs-ref-thumb-wrap\s*\{/);
  assert.match(sfsCss, /\.gm-sfs-composer-trig/);
  assert.match(sfsCss, /\.mu-flow-refs\s*\{/);
  assert.match(envatoJs, /gm-ev-shot-img/);
});

test("v6.84.0 Katalogdaki tüm şablon, web, 50 mobil uygulama, oyun ve görsel kartların gerçek previewImage dosyaları diskte doğrulanır", () => {
  const html = read("index.html");
  const noop = () => {};
  const sb = {
    window: { addEventListener: noop, removeEventListener: noop, dispatchEvent: noop },
    document: { documentElement: { classList: { add: noop, remove: noop } }, querySelectorAll: () => [] },
    CustomEvent: function (t, o) { this.type = t; this.detail = o?.detail; },
    console
  };
  vm.runInNewContext(read("catalog/premium-mobile-50.js"), sb);
  vm.runInNewContext(read("catalog/curated.js"), sb);
  vm.runInNewContext(read("spectrum/studio-flow-stage.js"), sb);

  // index.html içindeki gerçek TEMPLATE_LIB dizisini çek
  const tplMatch = html.match(/const TEMPLATE_LIB=(\[[\s\S]*?\n\]);/);
  assert.ok(tplMatch, "TEMPLATE_LIB index.html içinde bulunmalı");
  const templateLib = vm.runInNewContext("(" + tplMatch[1] + ")");
  assert.ok(templateLib.length >= 40, "TEMPLATE_LIB en az 40 şablon içermeli");

  const SFS = sb.window.GitmappStudioFlowStage;
  const catalog = SFS.buildFlowCatalog({
    mobileTemplates: sb.window.GM_PREMIUM_MOBILE_50.TEMPLATES,
    templateLib,
    curatedThemes: sb.curatedThemes
  });

  assert.ok(catalog.length >= 100, "Katalogda en az 100 akış kartı olmalı");

  const missing = [];
  for (const card of catalog) {
    assert.ok(card.previewImage && typeof card.previewImage === "string", `${card.id} için previewImage tanımlı olmalı`);
    if (!fs.existsSync(card.previewImage)) {
      missing.push(`${card.id} -> ${card.previewImage}`);
    }
    const payload = SFS.buildFlowCardPayload(card);
    assert.equal(payload.previewImage, card.previewImage, `${card.id} sürükleme payload'ı gerçek previewImage taşımalı`);
  }
  assert.deepEqual(missing, [], "Tüm previewImage dosyaları depoda mevcut olmalı");

  // VM render: CardPreviewStage 5 kategorinin tamamında gerçek <img> render etmeli
  const ReactStub = {
    useState: (init) => [typeof init === "function" ? init() : init, noop],
    useEffect: noop,
    useRef: (v) => ({ current: v }),
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn
  };
  const htmlTag = (strings, ...vals) => ({ strings, vals });
  const flatten = (node) => {
    if (node === null || node === undefined) return "";
    if (typeof node === "string" || typeof node === "number" || typeof node === "boolean") return String(node);
    if (Array.isArray(node)) return node.map(flatten).join(" ");
    if (node.strings) {
      let out = "";
      for (let i = 0; i < node.strings.length; i++) {
        out += node.strings[i];
        if (i < node.vals.length) out += flatten(node.vals[i]);
      }
      return out;
    }
    return "";
  };

  const mod = SFS({ React: ReactStub, html: htmlTag, Icon: ({ n }) => ({ icon: n }), toast: noop, track: noop });

  for (const cat of ["app", "site", "game", "template", "visual"]) {
    const sample = catalog.find((c) => c.category === cat);
    const out = flatten(mod.CardPreviewStage({ card: sample, visualDesc: "" }));
    assert.match(out, /gm-sfs-real-img/, `${cat} kartı gerçek <img> önizlemesi render etmeli`);
    assert.ok(out.includes(sample.previewImage), `${cat} kartı kendi previewImage yolunu (${sample.previewImage}) içermeli`);
  }

  // FlowRefTray: seçilen/sürüklenen şablonun gerçek küçük resmini göstermeli
  const mesaiCard = catalog.find((c) => c.templateId === "mesai");
  assert.ok(mesaiCard, "Ajans Mesaisi şablonu katalogda olmalı");
  const mesaiPayload = SFS.buildFlowCardPayload(mesaiCard);
  const trayOut = flatten(mod.FlowRefTray({ refs: [mesaiPayload], onRemove: noop, onClear: noop }));
  assert.match(trayOut, /gm-sfs-ref-thumb/);
  assert.ok(trayOut.includes("templates/previews/mesai.webp"), "FlowRefTray seçilen şablonun gerçek ekran görüntüsünü (mesai.webp) göstermeli");

  // Inline StudioFlowStage onClose ile açıldığında Kapat düğmesi sunmalı
  const inlineOpen = flatten(mod.StudioFlowStage({
    variant: "inline",
    defaultExpanded: true,
    onClose: noop,
    hasProject: true,
    projectTitle: "Ajans Mesaisi",
    templateLib
  }));
  assert.match(inlineOpen, /gm-sfs-close-btn/);
  assert.match(inlineOpen, /Kapat/);
});
