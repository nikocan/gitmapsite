// 5 katmanlı AI üretim koşum takımı: 4 alanlık Spec şablonları, AGENTS.md üretici,
// güvenlik/izolasyon kapıları, Doom-Loop kırıcı ve 6 kapılı doğrulama.
// Yalnız node: ve göreli import kullanır (npm bağımlılığı yok).
import { auditArtifactWithSupervisors } from "./antigravity-agent.mjs";
import { auditOriginality } from "./design-originality.mjs";

export const HARNESS_GATE_IDS = Object.freeze([
  "build_syntax",
  "domain_functional",
  "security_isolation",
  "originality_ux",
  "doom_loop_guard",
  "human_runtime_gate",
]);

const deepFreeze = (value) => {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const key of Object.keys(value)) deepFreeze(value[key]);
  return value;
};

export const DOMAIN_SPECS = deepFreeze({
  site: {
    id: "site",
    title: "Web Sitesi",
    summary: "Somut değer önerisi, duyarlı bölümleme, SEO ve erişilebilirlik odaklı yayınlanabilir web sitesi.",
    requiredSections: [
      "Ana değer önerisi (hero) ve tek net eylem çağrısı",
      "Hizmet/özellik bölümleri ve gerçekçi Türkçe içerik",
      "Görsel dil, renk rolleri ve tipografi ölçeği",
      "Mobil (390 px) gezinme ve erişilebilirlik hedefleri",
      "SEO başlık, meta açıklama ve performans sınırları",
    ],
    acceptanceChecks: [
      "<title>, <meta name=\"description\"> ve tek ana <h1> başlığı mevcut.",
      "390 px, 834 px ve 1440 px genişliklerde yatay taşma yok.",
      "Kırık göreli görsel yolu (./images/...) veya yer tutucu metin yok.",
      "Tüm bağlantı ve düğmeler gerçek bir hedefe veya çalışan eyleme bağlı.",
      "Metin kontrastı en az 4.5:1 ve simge düğmelerinde aria-label var.",
    ],
    antiPatterns: [
      "Tasarım yönü veya referans vermeden doğrudan 'modern site yap' istemek.",
      "Mobil uyumluluk, SEO ve erişilebilirliği son ana bırakmak.",
      "Lorem ipsum, sahte marka veya hazır mor-pembe gradyan kalıbıyla yayına çıkmak.",
      "Her yüzeyde aşırı cam/blur efekti kullanıp okunabilirliği düşürmek.",
    ],
    specMarkdown: `# Web Sitesi Şartnamesi (SPEC)

## 1. Amaç ve Hedef Kitle
- Site ne satıyor veya anlatıyor?
- Ziyaretçi ilk 5 saniyede ne yapmalı?

## 2. Site Haritası ve Bölümler
- Hero (somut başlık + ana eylem)
- Özellikler / Hizmetler
- Sosyal kanıt veya referanslar
- SSS / Alt bilgi

## 3. Tasarım Dili ve Kısıtlar
- Renk rolleri (4–6 CSS değişkeni), tipografi, ışık/koyu tema
- Referans görsel veya ton

## 4. Teknik ve SEO Hedefleri
- Başlık ve meta description
- 390 px mobil gezinme, 4.5:1 kontrast, sıfır kırık görsel

## 5. Kabul Kontrolleri
- [ ] Ana akış ve düğmeler çalışıyor
- [ ] Mobilde yatay taşma yok
- [ ] Gerçekçi Türkçe içerik ve SEO etiketleri tamam
`,
  },
  app: {
    id: "app",
    title: "Uygulama (Full-Stack / SaaS)",
    summary: "Kalıcı veri katmanı, CRUD akışları, güvenli kimlik doğrulama ve satır izolasyonlu web uygulaması.",
    requiredSections: [
      "Kullanıcı rolleri ve temel ekran/sekme haritası",
      "Veri modeli, koleksiyonlar ve kalıcılık stratejisi (GitmappDB / localStorage)",
      "Çok kullanıcılıysa kimlik doğrulama (GitmappAuth) ve satır izolasyonu (privateCollection)",
      "Hata, yükleniyor ve boş durum davranışları",
      "Girdi doğrulama, dışa/içe aktarma ve güvenlik sınırları",
    ],
    acceptanceChecks: [
      "Ekleme, düzenleme, silme, arama/filtreleme kalıcı veri katmanından çalışıyor.",
      "Sayfa yenilendiğinde kayıtlar korunuyor ve gerçek kayıt durumu görünüyor.",
      "Auth varsa tüm kişisel koleksiyonlar privateCollection/ownerOnly ile izole.",
      "Kodda açık API anahtarı, service_role veya ham kart/CVV alanı yok.",
      "İki farklı hesapla veri izolasyon testi yayın öncesinde planlandı.",
    ],
    antiPatterns: [
      "Auth, rol yetkisi ve satır izolasyonunu (RLS) MVP sonrasına ertelemek.",
      "İş kurallarını yalnız tarayıcıda (frontend) doğrulamak.",
      "Test ve canlı (production) veritabanını ayırmadan ajan çalıştırmak.",
      "Tek bir prompt'ta beş ayrı modülü aynı anda isteyip ölüm döngüsüne girmek.",
    ],
    specMarkdown: `# Uygulama Şartnamesi (PRD)

## 1. Çözülen Problem ve Kullanıcılar
- Ana kullanıcı rolü ve çözdüğü iş nedir?
- İlk sürümde (MVP) kesinlikle OLMAYACAK şeyler nelerdir?

## 2. Ekranlar ve Ana Akışlar
- Ekran/sekme listesi
- Ana CRUD akışı (ekle → listele → düzenle → sil → ara/filtrele)

## 3. Veri Modeli ve Yetkilendirme
- Koleksiyonlar ve alanlar
- Çok kullanıcılı mı? (Evet ise: GitmappAuth + privateCollection/ownerOnly zorunlu)
- Ödeme/harici servis varsa yalnız sunucu veya onaylı bağlantı kullanılacak

## 4. Hata, Boş Durum ve Güvenlik
- Yükleniyor, boş liste ve doğrulama hata mesajları
- Sırlar istemciye yazılmaz; kart/CVV toplanmaz

## 5. Kabul Kontrolleri
- [ ] CRUD işlemleri sayfa yenileme sonrası kalıcı
- [ ] İki farklı hesap birbirinin verisini göremiyor
- [ ] Kodda açık anahtar, TODO veya ölü düğme yok
`,
  },
  game: {
    id: "game",
    title: "Oyun (Web / Motor)",
    summary: "Çekirdek oynanış döngüsü, duyarlı kontroller, playtest ve temiz oyun kapsamıyla geliştirilen oyun.",
    requiredSections: [
      "1 sayfalık GDD: çekirdek döngü, amaç ve kazanma/kaybetme koşulu",
      "Kontroller (klavye + dokunmatik) ve ekran uyumu",
      "Durum makinesi: başlat, oynanıyor, duraklat, oyun bitti, yeniden başla",
      "Skor/en yüksek skor, zorluk artışı ve ses kapatma",
      "Görsel/varlık stratejisi (önce gri-kutu oynanabilir döngü, sonra cila)",
    ],
    acceptanceChecks: [
      "Akıcı oyun döngüsü (requestAnimationFrame / delta zamanlı veya tur mantığı) var.",
      "Klavye ve dokunmatik kontroller eksiksiz bağlanmış.",
      "Başlat, duraklat ve yeniden başla durumları tutarlı çalışıyor.",
      "Oyunda iletişim formu, WhatsApp veya kurumsal site öğesi yok.",
      "3B istendiyse WebGL/Three.js veya 2.5B perspektif yedeği mevcut.",
    ],
    antiPatterns: [
      "İlk denemede devasa açık dünya veya RPG kapsamı istemek.",
      "Oynanabilir çekirdek döngü (greybox) doğrulanmadan görsel/efekt yığmak.",
      "Motor tabanlı oyunda MCP/sahne köprüsü olmadan kör kopyala-yapıştır yapmak.",
      "Oyun içine gereksiz web sitesi menüleri, form veya WhatsApp düğmesi koymak.",
    ],
    specMarkdown: `# Oyun Tasarım Belgesi (1 Sayfalık GDD)

## 1. Çekirdek Oynanış Döngüsü
- Oyuncu her 10 saniyede ne yapar?
- Hedef, ödül ve zorluk artışı nasıl çalışır?

## 2. Kurallar ve Durumlar
- Başlat → Oynanıyor → Duraklat → Kazan/Kaybet → Yeniden Başla
- Skor ve en yüksek skor (localStorage)

## 3. Kontroller ve Platform
- Klavye tuşları
- Dokunmatik / mobil kontroller (390 px ve tablet)
- Motor / teknoloji (Canvas 2D, Three.js + yedek, Phaser veya Godot/Unity MCP)

## 4. Görsel ve Ses Stratejisi
- Faz 1: Oynanabilir gri-kutu (greybox) ve net geri bildirim
- Faz 2: Parçacık, ses kapatma düğmesi ve görsel cila

## 5. Playtest Kabul Kontrolleri
- [ ] Oyun donmadan, tek tıkla başlıyor ve yeniden başlıyor
- [ ] Sekme arka plana alınınca oyun güvenle duraklıyor
- [ ] Kurumsal site öğeleri (form/WhatsApp) yok
`,
  },
  assistant: {
    id: "assistant",
    title: "Yapay Zekâ Asistanı / Ajan",
    summary: "Gerçek uygulama verisine bağlı, halüsinasyona karşı korumalı, insan onaylı ve eval ölçülebilir AI asistan.",
    requiredSections: [
      "Asistanın rolü, sınırı ve asla yapmaması gerekenler",
      "Bağlanacağı güvenilir veri/RAG kaynağı ve uygulama geçmişi",
      "İzinli araç/aksiyon şemaları ve yüksek riskli işlerde insan onayı",
      "Hata, zaman aşımı, kredi/limit ve güvenli geri dönüş (fallback) kuralları",
      "Altın soru-cevap eval seti (10–20 senaryo) ve gözlemlenebilirlik",
    ],
    acceptanceChecks: [
      "Asistan yanıtları gerçek bağlam/veri kaynağına (GitmappAI + system/rol) dayalı.",
      "İstemcide doğrudan OpenAI/Anthropic API anahtarı veya ham sağlayıcı çağrısı yok.",
      "Her çağrıda yükleniyor göstergesi ve try/catch hata/limit yedeği mevcut.",
      "Yüksek riskli (silme, ödeme, gönderme, yayın) aksiyonlarda açık kullanıcı onayı isteniyor.",
      "Örnek sorular (eval çipleri) ve güvenilmez girdi uyarısı tanımlandı.",
    ],
    antiPatterns: [
      "Halüsinasyonu veri bağlantısı ve doğrulama yerine yalnız 'daha iyi prompt' ile çözmek.",
      "İnsan onayı ve geri alma (kill-switch) olmadan dış aksiyon yetkisi vermek.",
      "Altın eval seti ve izleme olmadan modeli veya prompt'u canlıda değiştirmek.",
      "API anahtarlarını tarayıcı koduna gömüp doğrudan sağlayıcıya istek atmak.",
    ],
    specMarkdown: `# AI Asistan / Ajan Sözleşmesi (Agent Spec)

## 1. Rol ve Kapsam Sınırı
- Asistanın tek ana görevi nedir?
- Hangi konularda "bilmiyorum / yetkim yok" demeli?

## 2. Veri Kaynağı ve Bağlam
- Hangi uygulama tabloları veya belgeler okunacak?
- Kullanıcı geçmişi nasıl aktarılacak?

## 3. İzinli Araçlar ve Onay Kapıları
- Otomatik (salt-okuma) işlemler
- Kullanıcı onayı gerektiren (yazma/gönderme/silme/ödeme) işlemler
- Kesinlikle yasak işlemler

## 4. Hata Yönetimi ve Geri Dönüş
- Yükleniyor durumu, timeout, limit/kredi hatası ve yedek yanıt
- İstemcide API anahtarı tutulmaz (window.GitmappAI kullanılır)

## 5. Eval Seti (En az 10 Örnek)
- [ ] Doğru kaynaklı yanıt testleri (happy path)
- [ ] Bilinmeyen/veri dışı soru reddi (halüsinasyon testi)
- [ ] Prompt injection / yetkisiz aksiyon reddi
`,
  },
});

const ASSISTANT_PROMPT_RE = /(?:yapay\s+zek[aâ]\s+asistan|ai\s+asistan|ai\s+agent|sohbet\s+botu|chatbot|bilgi\s+bankas[ıi]\s+asistan|rag\s+asistan|müşteri\s+destek\s+botu|ak[ıi]ll[ıi]\s+asistan|dijital\s+asistan|gitmappai)/i;

export function normalizeDomain(kind, prompt = "") {
  const raw = String(kind || "").trim().toLowerCase();
  if (raw === "assistant" || raw === "agent" || raw === "asistan") return "assistant";
  if (raw === "site" || raw === "web") return "site";
  if (raw === "game" || raw === "oyun") return "game";
  if (ASSISTANT_PROMPT_RE.test(String(prompt || ""))) return "assistant";
  return "app";
}

export function buildProjectAgentsMd({ name = "Proje", kind = "app", stack = "", constraints = [] } = {}) {
  const domain = normalizeDomain(kind, name);
  const spec = DOMAIN_SPECS[domain];
  const cleanName = String(name || "Proje").replace(/[\r\n#]+/g, " ").trim().slice(0, 80) || "Proje";
  const cleanStack = String(stack || "").replace(/[\r\n]+/g, " ").trim().slice(0, 200);
  const extraRules = (Array.isArray(constraints) ? constraints : [])
    .map((item) => String(item || "").replace(/[\r\n]+/g, " ").trim().slice(0, 220))
    .filter(Boolean)
    .slice(0, 10);

  const lines = [
    `# AGENTS.md — ${cleanName}`,
    "",
    `**Alan:** ${spec.title} (\`${domain}\`)`,
    ...(cleanStack ? [`**Sabit teknoloji yığını:** ${cleanStack}`] : ["**Teknoloji yığını:** Değişiklik öncesi SPEC.md içindeki sürüm ve kütüphaneleri doğrula; onaysız yığın değiştirme."]),
    "",
    "## 1. Çalışma Sırası (Spec-First)",
    "1. Kod yazmadan önce `SPEC.md` içindeki kapsam, kabul kriterleri ve kısıtları oku.",
    "2. Her istekte yalnız **1 küçük dikey dilim** uygula; birden fazla bağımsız özelliği tek adımda karıştırma.",
    "3. Büyük bir faz tamamlandığında kısa durum özeti çıkar ve yeni işe taze oturumda devam et (context rot önlemi).",
    "",
    "## 2. Güvenli İterasyon ve Doom-Loop Kırıcı",
    "- Her çalışan dilimden sonra sürüm kaydı / Git checkpoint al.",
    "- Aynı hata **3 ardışık denemede** veya **2 aynı hata imzasında** çözülmezse yama yapmayı bırak.",
    "- Son çalışan sürüme geri dön (`revert`), sorunu tek cümle ve tam hata çıktısıyla tanımlayıp Plan moduna geç.",
    "- Özellik geliştirme ile hata ayıklamayı aynı adımda karıştırma.",
    "",
    "## 3. Alana Özel Zorunlu Kurallar",
    ...spec.acceptanceChecks.map((item) => `- ${item}`),
    "",
    "## 4. Kaçınılacak Hatalar",
    ...spec.antiPatterns.map((item) => `- ${item}`),
  ];

  if (extraRules.length) {
    lines.push("", "## 5. Projeye Özel Kısıtlar", ...extraRules.map((item) => `- ${item}`));
  }

  lines.push(
    "",
    `## ${extraRules.length ? "6" : "5"}. Yayın Öncesi 6 Kapılı Kontrol`,
    "- [ ] **1. build_syntax:** HTML/etiket bütünlüğü, gövdeye sızmayan ham kod ve JS sözdizimi temiz.",
    "- [ ] **2. domain_functional:** Alana özel çekirdek işlev ve kalıcılık/kontrol akışı eksiksiz.",
    "- [ ] **3. security_isolation:** Açık anahtar/sır yok, çok kullanıcılıysa satır izolasyonu (ownerOnly/privateCollection) var, kart/CVV ve zararlı sink yok.",
    "- [ ] **4. originality_ux:** Özgün tasarım, responsive viewport ve erişilebilir etiketler tamam.",
    "- [ ] **5. doom_loop_guard:** Tekrar eden hata veya regresyon döngüsü yok.",
    "- [ ] **6. human_runtime_gate:** Canlı tarayıcı testi, 2-hesap izolasyon kontrolü (varsa), playtest/eval ve insan onayı tamamlandı.",
    "",
  );
  return lines.join("\n");
}

const CLIENT_SECRET_PATTERNS = [
  { id: "anthropic", re: /sk-ant-[A-Za-z0-9_-]{16,}/ },
  { id: "openai", re: /sk-(?:proj-)?[A-Za-z0-9]{24,}/ },
  { id: "github_token", re: /(?:ghp_[A-Za-z0-9]{24,}|github_pat_[A-Za-z0-9_]{30,})/ },
  { id: "aws_key", re: /AKIA[0-9A-Z]{16}/ },
  { id: "google_key", re: /AIza[A-Za-z0-9_-]{20,}/ },
  { id: "groq_key", re: /gsk_[A-Za-z0-9]{20,}/ },
  { id: "stripe_secret", re: /(?:sk_live_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]{20,})/ },
  { id: "private_key", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { id: "service_role", re: /SUPABASE_SERVICE_ROLE(?:_KEY)?|\bservice_role\b/i },
  { id: "bearer_literal", re: /Authorization["']?\s*:\s*["']Bearer\s+[A-Za-z0-9._-]{20,}["']/i },
];

const UNSAFE_PAYMENT_RE = /(?:name|id)\s*=\s*["'][^"']*(?:cvv|cvc|card[-_]?number|kart[-_]?no)[^"']*["']|placeholder\s*=\s*["'][^"']*(?:cvv|cvc|kart\s+numaras)/i;
const UNSAFE_EVAL_RE = /\beval\s*\(|\bnew\s+Function\s*\(|\bdocument\.write\s*\(/;
const DIRECT_LLM_API_RE = /https:\/\/api\.(?:openai|anthropic)\.com\//i;
const HIGH_RISK_ACTION_RE = /(?:sil|delete|ödeme|odeme|transfer|yayınla|yayinla|gönder|gonder|e-?posta\s+gönder)/i;
const CONFIRM_GUARD_RE = /(?:confirm\s*\(|onay|onayla|emin\s+misin|data-confirm|approve)/i;
const RELATIVE_BROKEN_IMG_RE = /<img\b[^>]*\bsrc\s*=\s*["'](?:\.\/)?(?:images?|img|assets)\/[^"']+["']/i;

export function auditSecurityAndDomainGates(rawHtml, { kind = "app", prompt = "" } = {}) {
  const domain = normalizeDomain(kind, prompt);
  const html = String(rawHtml || "");
  const cleanHtml = html.replace(/<!--[\s\S]*?-->/g, "");

  const matchedSecrets = CLIENT_SECRET_PATTERNS.filter((p) => p.re.test(cleanHtml)).map((p) => p.id);
  const hasAuth = /GitmappAuth|\/_auth\/|supabase\.auth/i.test(cleanHtml);
  const usesCollection = /GitmappDB\.collection\s*\(/i.test(cleanHtml);
  const hasRowIsolation = /(?:privateCollection|orgCollection)\s*\(|(?:ownerOnly|orgId)\s*:|collection\s*\(\s*["'](?:my_|private_|org_|team_)/i.test(cleanHtml);
  const hasCardInput = UNSAFE_PAYMENT_RE.test(cleanHtml);
  const hasUnsafeEval = UNSAFE_EVAL_RE.test(cleanHtml);

  const securityChecks = [
    {
      id: "secrets",
      label: "Sır ve anahtar sızıntısı",
      status: matchedSecrets.length ? "failed" : "passed",
      detail: matchedSecrets.length
        ? `İstemci kodunda gizli anahtar/yetki kalıbı bulundu: ${matchedSecrets.join(", ")}.`
        : "İstemci kodunda açık API anahtarı, service_role veya sabit Bearer jetonu bulunmadı.",
    },
    {
      id: "row_isolation",
      label: "Çok kullanıcılı satır izolasyonu (RLS)",
      status: hasAuth && usesCollection && !hasRowIsolation ? "failed" : "passed",
      detail: !hasAuth
        ? "Uygulama tek kullanıcılı görünüyor; auth + satır izolasyonu riski tetiklenmedi."
        : usesCollection && !hasRowIsolation
          ? "GitmappAuth kullanılıyor ancak GitmappDB.collection çağrıları privateCollection/ownerOnly (veya my_/private_ öneki) ile izole edilmemiş."
          : "Çok kullanıcılı kimlik doğrulama ve satır izolasyonu kuralları uyumlu.",
    },
    {
      id: "unsafe_sinks",
      label: "Ödeme ve tehlikeli JS sink kontrolü",
      status: hasCardInput ? "failed" : hasUnsafeEval ? "warn" : "passed",
      detail: hasCardInput
        ? "İstemci tarafında ham kredi kartı / CVV toplama alanı saptandı; güvenli ödeme bağlantısı kullanılmalı."
        : hasUnsafeEval
          ? "Kodda eval, new Function veya document.write kullanımı saptandı."
          : "Ham kart/CVV alanı ve tehlikeli JS çalıştırma çağrısı bulunmadı.",
    },
  ];

  const domainChecks = [];
  if (domain === "site") {
    const hasMetaDesc = /<meta\b[^>]*name\s*=\s*["']description["'][^>]*content\s*=\s*["'][^"']{5,}/i.test(cleanHtml);
    const hasH1 = /<h1\b/i.test(cleanHtml);
    const hasBrokenRelImg = RELATIVE_BROKEN_IMG_RE.test(cleanHtml);
    domainChecks.push(
      {
        id: "site_seo",
        label: "SEO başlık ve meta açıklaması",
        status: hasH1 && hasMetaDesc ? "passed" : "warn",
        detail: hasH1 && hasMetaDesc ? "Ana başlık (<h1>) ve meta description tanımlı." : "Eksik SEO etiketi: <h1> ve <meta name=\"description\"> birlikte bulunmalı.",
      },
      {
        id: "site_media",
        label: "Görsel yolu bütünlüğü",
        status: hasBrokenRelImg ? "warn" : "passed",
        detail: hasBrokenRelImg ? "Göreli görsel yolu (images/...) tespit edildi; kırık görsel riski var." : "Kırık göreli görsel yolu saptanmadı.",
      },
    );
  } else if (domain === "game") {
    const hasLoop = /<canvas\b|requestAnimationFrame|setInterval|setTimeout/i.test(cleanHtml) || (/(?:skor|score|puan|tur\b|hamle|kazan|kaybet)/i.test(cleanHtml) && /addEventListener|onclick/i.test(cleanHtml));
    const hasKeyboard = /keydown|keyup/i.test(cleanHtml);
    const hasTouch = /pointerdown|touchstart|click/i.test(cleanHtml);
    const hasStates = /(?:duraklat|pause|yeniden\s+başla|yeniden\s+oyna|restart|play\s*again)/i.test(cleanHtml);
    const hasCorpJunk = /wa\.me\/|bize\s+ulaşın|bülten\s+aboneliği/i.test(cleanHtml);
    domainChecks.push(
      {
        id: "game_loop",
        label: "Oyun döngüsü ve durum geçişleri",
        status: hasLoop && hasStates ? "passed" : "warn",
        detail: hasLoop && hasStates ? "Oyun döngüsü ve duraklat/yeniden başla akışı mevcut." : "Oyun döngüsü veya duraklat/yeniden başla durumu eksik görünüyor.",
      },
      {
        id: "game_controls",
        label: "Klavye ve dokunmatik kontroller",
        status: hasKeyboard && hasTouch ? "passed" : "warn",
        detail: hasKeyboard && hasTouch ? "Hem klavye hem dokunmatik/tıklama kontrolü var." : "Oyun hem klavye hem dokunmatik kontrolleri desteklemeli.",
      },
      {
        id: "game_scope",
        label: "Saf oyun kapsamı",
        status: hasCorpJunk ? "failed" : "passed",
        detail: hasCorpJunk ? "Oyunda istenmeyen kurumsal iletişim / WhatsApp öğesi saptandı." : "Kurumsal site kirliliği yok.",
      },
    );
  } else if (domain === "assistant") {
    const hasAiBridge = /GitmappAI|window\.GitmappAI/i.test(cleanHtml);
    const hasContextPrompt = /\bsystem\s*:|\brol\b|asistan/i.test(cleanHtml);
    const hasErrorHandling = /try\s*\{[\s\S]*?\}\s*catch/i.test(cleanHtml);
    const directLlm = DIRECT_LLM_API_RE.test(cleanHtml);
    const highRiskPrompt = HIGH_RISK_ACTION_RE.test(String(prompt || ""));
    const hasConfirm = !highRiskPrompt || CONFIRM_GUARD_RE.test(cleanHtml);
    domainChecks.push(
      {
        id: "assistant_grounding",
        label: "Asistan köprüsü ve rol bağlamı",
        status: hasAiBridge && hasContextPrompt ? "passed" : "warn",
        detail: hasAiBridge && hasContextPrompt ? "window.GitmappAI ve sistem/rol bağlamı mevcut." : "Asistanın güvenilir yanıt vermesi için GitmappAI ve system/rol bağlamı tanımlanmalı.",
      },
      {
        id: "assistant_resilience",
        label: "Hata yönetimi ve güvenli çağrı",
        status: directLlm ? "failed" : hasErrorHandling ? "passed" : "warn",
        detail: directLlm
          ? "Tarayıcıdan doğrudan OpenAI/Anthropic API çağrısı saptandı; GitmappAI köprüsü kullanılmalı."
          : hasErrorHandling
            ? "Asistan çağrıları try/catch ile korunuyor."
            : "Asistan çağrılarında try/catch hata/limit yedeği eklenmeli.",
      },
      {
        id: "assistant_approval",
        label: "Yüksek riskli aksiyon onayı",
        status: hasConfirm ? "passed" : "warn",
        detail: hasConfirm
          ? "Kritik aksiyon onayı uygun görünüyor."
          : "İstekte silme/gönderme/ödeme/yayınlama geçiyor ancak kullanıcı onay adımı saptanmadı.",
      },
    );
  } else {
    const hasPersistence = /GitmappDB|GitmappBackend|localStorage|indexedDB|supabase/i.test(cleanHtml);
    const hasCrud = /(?:collection\s*\(|create\s*\(|update\s*\(|remove\s*\(|delete|kaydet|ekle|sil|düzenle|\.push\s*\(|\.filter\s*\()/i.test(cleanHtml);
    domainChecks.push(
      {
        id: "app_persistence",
        label: "Kalıcı veri katmanı",
        status: hasPersistence ? "passed" : "warn",
        detail: hasPersistence ? "Kalıcı veri/backend katmanı tespit edildi." : "Kalıcı veri katmanı (GitmappDB veya localStorage) bulunamadı.",
      },
      {
        id: "app_crud",
        label: "Çalışan CRUD ve etkileşim",
        status: hasCrud ? "passed" : "warn",
        detail: hasCrud ? "Kayıt ekleme/düzenleme/silme/filtreleme işaretleri mevcut." : "Uygulama statik görünüyor; CRUD mantığı eksik olabilir.",
      },
    );
  }

  const all = [...securityChecks, ...domainChecks];
  const failedCount = all.filter((c) => c.status === "failed").length;
  const warnCount = all.filter((c) => c.status === "warn").length;
  return { domain, securityChecks, domainChecks, passed: failedCount === 0, failedCount, warnCount };
}

export function assessDoomLoop(attempts = []) {
  const list = Array.isArray(attempts) ? attempts.filter((a) => a && typeof a === "object") : [];
  let consecutiveFailures = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].ok === false) consecutiveFailures++;
    else break;
  }

  const recentErrors = new Map();
  for (const item of list.slice(-5)) {
    if (item.ok !== false || !item.errorKey) continue;
    const key = String(item.errorKey).toLowerCase().replace(/\s+/g, " ").trim().slice(0, 120);
    if (!key) continue;
    recentErrors.set(key, (recentErrors.get(key) || 0) + 1);
  }
  const repeatedErrorCount = recentErrors.size ? Math.max(...recentErrors.values()) : 0;

  let scoreRegressions = 0;
  const recentScores = list.slice(-3).map((x) => Number(x.score)).filter((n) => Number.isFinite(n));
  for (let i = 1; i < recentScores.length; i++) {
    if (recentScores[i] < recentScores[i - 1]) scoreRegressions++;
  }

  const tripped = consecutiveFailures >= 3 || repeatedErrorCount >= 2 || scoreRegressions >= 2;
  const reasons = [];
  if (consecutiveFailures >= 3) reasons.push(`${consecutiveFailures} ardışık başarısız deneme`);
  if (repeatedErrorCount >= 2) reasons.push(`aynı hata ${repeatedErrorCount} kez tekrarlandı`);
  if (scoreRegressions >= 2) reasons.push("son denemelerde kalite puanı üst üste düştü");

  return {
    consecutiveFailures,
    repeatedErrorCount,
    scoreRegressions,
    tripped,
    action: tripped ? "revert_and_plan" : "continue",
    reasons,
    guidance: tripped
      ? "Yamayı durdur: son çalışan sürüme geri dön (revert), Plan moduna geç ve sorunu tek cümle + tam hata çıktısıyla yeni taze oturumda çöz."
      : "Normal iterasyona devam edebilirsin; her çalışan adımdan sonra sürüm kaydı al.",
  };
}

function gateStatusFromChecks(checks) {
  if (checks.some((c) => c.status === "failed")) return "failed";
  if (checks.some((c) => c.status === "warn")) return "warn";
  return "passed";
}

export function evaluateProductionHarness(rawHtml, { kind = "app", prompt = "", supervisor = null, originality = null, attempts = [] } = {}) {
  const domain = normalizeDomain(kind, prompt);
  const sup = supervisor || auditArtifactWithSupervisors(rawHtml, { kind: domain === "assistant" ? "app" : domain, prompt });
  const orig = originality || auditOriginality(rawHtml, { prompt });
  const security = auditSecurityAndDomainGates(rawHtml, { kind: domain, prompt });
  const doomLoop = assessDoomLoop(attempts);

  const supChecks = (sup.supervisors || []).flatMap((s) => s.checks || []);
  const syntaxChecks = supChecks.filter((c) => ["structure", "syntax", "leaked-code"].includes(c.id));
  const uxChecks = supChecks.filter((c) => ["viewport", "a11y"].includes(c.id));
  const origFailed = (orig.findings || []).length > 0;

  const gates = [
    {
      id: "build_syntax",
      label: "Belge, etiket ve JS sözdizimi",
      status: syntaxChecks.length ? gateStatusFromChecks(syntaxChecks) : "not_run",
      detail: syntaxChecks.length
        ? syntaxChecks.filter((c) => c.status !== "passed").map((c) => c.detail).join(" · ") || "HTML bütünlüğü ve satır içi JS derlemesi temiz."
        : "Sözdizimi denetimi çalıştırılmadı.",
    },
    {
      id: "domain_functional",
      label: `${DOMAIN_SPECS[domain].title} işlev kapısı`,
      status: gateStatusFromChecks(security.domainChecks),
      detail: security.domainChecks.filter((c) => c.status !== "passed").map((c) => c.detail).join(" · ") || `${DOMAIN_SPECS[domain].title} temel gereksinimleri karşılandı.`,
    },
    {
      id: "security_isolation",
      label: "Güvenlik ve satır izolasyonu",
      status: gateStatusFromChecks(security.securityChecks),
      detail: security.securityChecks.filter((c) => c.status !== "passed").map((c) => c.detail).join(" · ") || "Sır, satır izolasyonu ve güvenli sink taraması temiz.",
    },
    {
      id: "originality_ux",
      label: "Özgünlük, mobil ve erişilebilirlik",
      status: uxChecks.some((c) => c.status === "failed") ? "failed" : (origFailed || uxChecks.some((c) => c.status === "warn")) ? "warn" : "passed",
      detail: origFailed
        ? `${orig.findings.length} özgünlük notu: ${orig.findings.map((f) => f.label).slice(0, 3).join(", ")}.`
        : uxChecks.filter((c) => c.status !== "passed").map((c) => c.detail).join(" · ") || "Özgünlük, viewport ve erişilebilirlik kontrolleri temiz.",
    },
    {
      id: "doom_loop_guard",
      label: "Ölüm döngüsü kırıcı",
      status: doomLoop.tripped ? "failed" : "passed",
      detail: doomLoop.guidance,
    },
    {
      id: "human_runtime_gate",
      label: "Canlı tarayıcı, 2-hesap testi ve insan onayı",
      status: "not_run",
      detail: "Otomatik statik kontrol canlı tarayıcı etkileşimini, 2-hesap veri izolasyon testini, oyun playtestini veya asistan eval setini çalıştırmaz.",
    },
  ];

  const failedGates = gates.filter((g) => g.status === "failed").length;
  const warnGates = gates.filter((g) => g.status === "warn").length;
  const score = Math.max(0, Math.min(100, 100 - failedGates * 25 - warnGates * 7));
  const passed = failedGates === 0;
  const summary = passed
    ? warnGates
      ? `6 kapılı koşum takımı geçti (${score}/100 · ${warnGates} uyarı · canlı test bekliyor).`
      : `6 kapılı koşum takımı temiz (${score}/100 · canlı test ve insan onayı bekliyor).`
    : `6 kapılı koşum takımında ${failedGates} engelleyici bulgu var (${score}/100).`;

  return { domain, passed, score, gates, doomLoop, security, summary };
}

export function registerProductionHarness({ route, need, str }) {
  route("GET", "/api/studio/harness/templates", () => ({
    domains: DOMAIN_SPECS,
    gateIds: HARNESS_GATE_IDS,
  }));

  route("POST", "/api/studio/harness/evaluate", ({ body, user }) => {
    need(user, 401, "Doğrulama koşum takımını çalıştırmak için giriş yap.");
    const html = typeof body?.html === "string" ? body.html : "";
    need(html.length > 0 && html.length <= 1500000, 400, "Denetlenecek geçerli bir HTML belgesi gönder (en çok 1.5 MB).");
    const kind = str ? str(body?.kind || "app", 40, "Alan") : String(body?.kind || "app").slice(0, 40);
    const prompt = str ? str(body?.prompt || "", 4000, "İstek") : String(body?.prompt || "").slice(0, 4000);
    const attempts = Array.isArray(body?.attempts) ? body.attempts.slice(-20) : [];
    return evaluateProductionHarness(html, { kind, prompt, attempts });
  });

  route("POST", "/api/studio/harness/agents-md", ({ body, user }) => {
    need(user, 401, "Proje kılavuzu oluşturmak için giriş yap.");
    const name = str ? str(body?.name || "Proje", 80, "Proje adı") : String(body?.name || "Proje").slice(0, 80);
    const kind = str ? str(body?.kind || "app", 40, "Alan") : String(body?.kind || "app").slice(0, 40);
    const stack = str ? str(body?.stack || "", 200, "Teknoloji yığını") : String(body?.stack || "").slice(0, 200);
    const constraints = Array.isArray(body?.constraints) ? body.constraints.slice(0, 10) : [];
    const domain = normalizeDomain(kind, name);
    return {
      domain,
      agentsMd: buildProjectAgentsMd({ name, kind: domain, stack, constraints }),
      specMd: DOMAIN_SPECS[domain].specMarkdown,
    };
  });
}
