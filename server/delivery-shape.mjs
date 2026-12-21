// Teslim biçimi: Stüdyo çıktısının tek sayfalık vitrin yerine çok sayfalı, backend'e bağlı gerçek ürün olmasını sağlar.
// - İş yazılımı (ERP/CRM/panel/B2B/SaaS) isteklerini tanır ve "site" yerine "app" olarak üretir.
// - Plan, yapılacaklar ve üretim istemlerine ortak kuralları verir (çok sayfa, GitmappDB backend, meta metin yasağı, kalıp tekrarı yasağı).
// - Üretilen HTML'in biçimini denetler (sayfa sayısı, backend kullanımı, sızan teknik metin) ve onarım isteği üretir.
// Saf fonksiyonlar; delivery-shape.test.mjs ile test edilir.

const norm = (s) => String(s || "")
  .toLocaleLowerCase("tr-TR")
  .replace(/[ıİ]/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c");

const BUSINESS_RE = /\b(erp|crm|b2b|saas|pos|adisyon|on muhasebe|muhasebe|fatura|stok|depo yonetimi|envanter|siparis yonetimi|siparis takip|tedarik|satin alma|bordro|insan kaynaklari|ik modulu|personel takip|musteri yonetimi|musteri takip|bayi|portal|yonetim paneli|admin paneli|kontrol paneli|dashboard|operasyon paneli|randevu takip|stok takip|lojistik|filo takip|eczane|ecza deposu|toptan|cari hesap|teklif yonetimi|proje yonetimi|gorev yonetimi|ticket|destek masasi)\b/;
const LANDING_ONLY_RE = /\b(sadece|yalnizca|yalniz|tek)\s+(tanitim|acilis|landing|vitrin)\b|\b(landing page|tanitim sayfasi|acilis sayfasi|vitrin sayfasi|tanitim sitesi)\s+(yap|olustur|hazirla|istiyorum)\b/;

export function isBusinessSoftware(...texts) {
  return BUSINESS_RE.test(norm(texts.filter(Boolean).join(" ")));
}

export function wantsLandingOnly(text) {
  return LANDING_ONLY_RE.test(norm(text));
}

// İş yazılımı isteği "site" olarak sınıflandıysa ve kullanıcı açıkça yalnız tanıtım sayfası istemediyse "app" üretilir.
export function resolveDeliveryKind(kind, { prompt = "", goal = "", title = "" } = {}) {
  if (kind !== "site") return kind;
  if (wantsLandingOnly(prompt)) return "site";
  return isBusinessSoftware(prompt, goal, title) ? "app" : "site";
}

export const DELIVERY_VOCAB_RULE = "Arayüzde görünen hiçbir metinde Gitmapp'in teknik ayrıntılarını yazma: \"tek dosya\", \"tek dosyalık\", \"HTML\", \"prototip\", \"demo verisi\", \"örnek veri\", \"localStorage\", \"önizleme\" gibi ifadeler kullanıcının ürününde görünmez; ürünün kendi diliyle yaz.";

export const ANTI_TEMPLATE_RULE = "Her işte aynı kalıbı tekrarlama: \"solda büyük başlık + sağda 2x2 rakam kartı + altında üç metrik kutusu + dörtlü özellik kartı ızgarası\" yerleşimini kullanıcı istemedikçe kullanma. Yerleşimi sektöre, hedef kullanıcının ana işine ve varsa referans sitenin yapısına göre kur (ör. iş yazılımında açılış ekranı çalışan bir pano veya iş listesi olur; e-ticarette katalog; içerik sitesinde editoryal düzen). Uydurma yüzdeler ve 'operasyon görünürlüğü %92' gibi anlamsız rakamlar yazma; rakamlar backend verisinden hesaplansın.";

export function multiPageRule(kind) {
  if (kind === "game") return "";
  const min = kind === "site" ? 3 : 4;
  return `ÇOK SAYFALI YAPI (zorunlu): Ürünü tek uzun sayfa olarak değil, en az ${min} ayrı sayfadan oluşan gerçek bir ${kind === "site" ? "web sitesi" : "uygulama"} olarak kur. Sayfalar tek belge içinde hash yönlendirmesiyle çalışsın (ör. #/, #/${kind === "site" ? "hizmetler, #/hakkimizda, #/iletisim" : "musteriler, #/siparisler, #/stok, #/ayarlar"}): window.addEventListener("hashchange") ile tek bir router, her rota için ayrı render fonksiyonu, menüde aktif sayfa vurgusu, tarayıcı geri tuşu ve doğrudan bağlantı (derin link) çalışsın, bilinmeyen rota için "Sayfa bulunamadı" ekranı olsun. Menü bağlantıları aynı sayfadaki bölüme kaydıran çapa (#bolum) değil, gerçek sayfa rotası olsun.${kind === "site" ? "" : " Liste sayfasından kayıt detay sayfasına (#/musteriler/:id gibi) geçiş olsun."} Yönetim/admin istenirse bu çekmece veya açılır pencere değil, giriş korumalı ayrı bir sayfa (#/yonetim) olsun.`;
}

export function backendRule(kind) {
  if (kind === "game") return "";
  return "GERÇEK BACKEND (zorunlu): Kalıcı veri window.GitmappDB koleksiyonlarında tutulur (Gitmapp önizlemesinde ve yayında gerçek SQLite sunucusu). Her varlık için ayrı koleksiyon ve tek bir DataService (list/get/create/update/remove) yaz; ilk açılışta koleksiyon boşsa başlangıç kayıtlarını backend'e yaz, sonra hep backend'den oku. localStorage yalnız bağlantı koptuğunda otomatik yedektir; tek başına kayıt çözümü olarak planlama veya 'yerel kayıt sistemi' adımı yazma. Yönetim panelinde yapılan değişiklikler backend'e kaydedilsin ve diğer sayfalara yansısın. Giriş/rol gerekiyorsa window.GitmappAuth kullan; üçüncü parti anahtar gerektiren işlemler window.GitmappFn ile sunucuda çalışsın.";
}

export function deliveryRules(kind) {
  return [multiPageRule(kind), backendRule(kind), kind === "game" ? "" : ANTI_TEMPLATE_RULE, DELIVERY_VOCAB_RULE].filter(Boolean).join("\n- ");
}

// Plan ve yapılacaklar istemleri için ürün tanımı (eski "tek dosyalık bir HTML" ifadesinin yerine).
export function productPhrase(kind) {
  if (kind === "game") return "Gitmapp'te çalışan bir oyun";
  if (kind === "site") return "Gitmapp'te çalışan, çok sayfalı ve backend'e bağlı bir web sitesi";
  return "Gitmapp'te çalışan, çok sayfalı ve backend'e (GitmappDB) bağlı tam yığın bir uygulama";
}

export function todosRule(kind) {
  if (kind === "game") return "";
  return " Adımlar ürünün sayfalarını ve backend'ini kursun: ilk adımda router ile tüm ana sayfalar ve GitmappDB veri modeli birlikte kurulsun; sonraki adımlar sayfa sayfa gerçek işlev (CRUD, detay sayfası, arama/filtre, yönetim sayfası) eklesin. 'Tek dosya içinde', 'localStorage ile yerel kayıt sistemi' veya yalnız görsel cilalama adımı yazma; kalıcılık adımı GitmappDB üzerinden olsun.";
}

// ---------- Çıktı denetimi ----------
const visibleText = (html) => String(html || "")
  .replace(/<!--[\s\S]*?-->/g, " ")
  .replace(/<(script|style|template)\b[\s\S]*?<\/\1\s*>/gi, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ")
  .replace(/\s+/g, " ");

export function countRoutes(html) {
  const src = String(html || "");
  const routes = new Set();
  for (const m of src.matchAll(/["'`]#\/([a-z0-9_-]*)(?=[\/"'`?])/gi)) routes.add(m[1].toLowerCase());
  for (const m of src.matchAll(/\bdata-(?:route|page|view)\s*=\s*["']([^"']+)["']/gi)) routes.add(m[1].toLowerCase().replace(/^#?\/?/, ""));
  const hasRouter = /addEventListener\(\s*["']hashchange["']|onhashchange\s*=|location\.hash\b[\s\S]{0,200}(?:render|route|page|view)/i.test(src);
  return { count: routes.size, routes: [...routes].slice(0, 20), hasRouter };
}

export function auditDeliveryShape(html, { kind = "app", prompt = "" } = {}) {
  if (kind === "game" || kind === "assistant") return { passed: true, findings: [], routes: countRoutes(html) };
  const src = String(html || "");
  const findings = [];
  const routes = countRoutes(src);
  const minPages = kind === "site" ? 3 : 4;
  const landingOnly = kind === "site" && wantsLandingOnly(prompt);
  if (!landingOnly && (!routes.hasRouter || routes.count < minPages)) {
    findings.push({ id: "tek-sayfa", label: "Tek sayfa", detail: `Ürün tek sayfa olarak üretilmiş (${routes.count} rota${routes.hasRouter ? "" : ", yönlendirici yok"}); en az ${minPages} ayrı sayfa gerekli.` });
  }
  const usesDb = /GitmappDB\s*\.\s*(?:collection|privateCollection|orgCollection|get|set)\s*\(/.test(src);
  const usesLocalStorage = /localStorage\s*\.\s*(?:setItem|getItem)/.test(src);
  const needsBackend = kind === "app" || /<form\b/i.test(src) || isBusinessSoftware(prompt);
  if (needsBackend && !usesDb) {
    findings.push({ id: "backend-yok", label: "Backend yok", detail: usesLocalStorage ? "Veriler yalnız tarayıcıda (localStorage) tutuluyor; GitmappDB koleksiyonu kullanılmamış." : "Kalıcı veri katmanı (GitmappDB koleksiyonu) yok." });
  }
  const text = norm(visibleText(src));
  const leak = text.match(/\b(tek dosyalik|tek dosya|tek html|html dosyasi|demo verisi|localstorage)\b/);
  if (leak) findings.push({ id: "teknik-metin", label: "Teknik metin sızıntısı", detail: `Kullanıcının ürününde Gitmapp'e ait teknik ifade görünüyor: "${leak[1]}".` });
  return { passed: findings.length === 0, findings, routes };
}

export function buildShapeRepairPrompt(audit, { kind = "app" } = {}) {
  const lines = audit.findings.map((f) => "- " + f.label + ": " + f.detail);
  return "Bu ürün teslim kurallarını karşılamıyor:\n" + lines.join("\n") +
    "\n\nDosyayı şu kurallara göre DÜZELT ve tamamını döndür:\n- " + deliveryRules(kind) +
    "\nMevcut tasarım dilini, içerikleri ve çalışan işlevleri koru; eksik sayfaları gerçek içerik ve çalışan işlevle ekle, veriyi GitmappDB DataService'e taşı, teknik ifadeleri kaldır. ÖZET yorumunda yalnız gerçekten yaptığın değişiklikleri yaz.";
}

// Üretim hattına bağlanan denetim + onarım. Bağımlılıklar dışarıdan verilir (test edilebilir).
// Otomatik onarım (bir kez, ek kredi yok) yalnız iş yazılımı isteklerinde ve yeni üretimde çalışır;
// ikinci tam üretim süreyi uzattığı için diğer işlerde bulgu yalnız akışta raporlanır.
export function createDeliveryShapeEnforcer({ activity, makeRepairRuntime, chatWith, extractHtml, inspectScripts, systemFor }) {
  return async function enforceDeliveryShape(rt, out, { kind = "app", prompt = "", goal = "", title = "", allowRepair = true, system = "" } = {}) {
    rt.signal?.throwIfAborted?.();
    const audit = auditDeliveryShape(out.html, { kind, prompt });
    if (audit.passed) {
      if (kind !== "game") activity(rt, "delivery-shape", `Teslim biçimi uygun: ${audit.routes.count} sayfa, backend bağlı.`, "completed", "check", { phase: "verify", detail: audit.routes.routes.slice(0, 6).map((r) => "#/" + r).join(" · ") });
      return { ...out, deliveryShape: audit };
    }
    const label = audit.findings.map((f) => f.label).join(" · ");
    activity(rt, "delivery-shape", "Teslim biçiminde eksik var: " + label, "failed", "check", { phase: "verify", detail: audit.findings[0]?.detail || label });
    const repairable = allowRepair && isBusinessSoftware(prompt, goal, title) && !(out.scriptErrors && out.scriptErrors.length);
    if (!repairable) return { ...out, deliveryShape: audit };
    try {
      const { r2, fixTokens } = makeRepairRuntime(rt, Boolean(rt.orchestrator?.plannerModel));
      activity(rt, "delivery-repair", "Eksik sayfalar ve backend bağlantısı ekleniyor.", "running", "model", { phase: "verify", detail: label });
      const { text } = await chatWith(r2, [{ role: "system", content: system || systemFor(kind) }, { role: "user", content: "Mevcut dosya:\n" + out.html }, { role: "user", content: buildShapeRepairPrompt(audit, { kind }) }], fixTokens, rt.signal);
      rt.signal?.throwIfAborted?.();
      let fixed = null;
      try { fixed = extractHtml(text, {}); } catch {}
      if (fixed?.html && inspectScripts(fixed.html).errorCount === 0) {
        const after = auditDeliveryShape(fixed.html, { kind, prompt });
        if (after.findings.length < audit.findings.length) {
          activity(rt, "delivery-repair", after.passed ? `Onarıldı: ${after.routes.count} sayfa, backend bağlı.` : "Bazı eksikler giderildi; kalanlar rapora eklendi.", after.passed ? "completed" : "failed", "check", { phase: "verify", detail: after.findings.map((f) => f.label).join(" · ") || after.routes.routes.slice(0, 6).map((r) => "#/" + r).join(" · ") });
          return { ...out, html: fixed.html, summary: fixed.summary || out.summary, deliveryShape: after, deliveryRepair: { attempted: true, before: audit.findings.length, after: after.findings.length } };
        }
      }
    } catch (e) {
      rt.signal?.throwIfAborted?.();
      console.warn(new Date().toISOString(), "teslim biçimi onarımı başarısız:", e?.message || e);
    }
    activity(rt, "delivery-repair", "Otomatik onarım eksikleri gideremedi; bulgular rapora eklendi.", "failed", "check", { phase: "verify", detail: label });
    return { ...out, deliveryShape: audit, deliveryRepair: { attempted: true, before: audit.findings.length, after: audit.findings.length } };
  };
}
