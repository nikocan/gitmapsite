// Büyük HTML bağlam uyarlama (model bazlı kayıpsız yer tutucu sıkıştırma ve geri yükleme) testleri.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { extractCapturedReferenceContext, isWebReferenceConversion, modelHtmlBudget, prepareHtmlForModel, restoreHtmlPlaceholders } from "./html-context.mjs";

const serverPath = fileURLToPath(new URL("server.mjs", import.meta.url));
const MODEL = "gemini-2.5-pro";

test("modelHtmlBudget model ailesine ve moda göre uygun bağlam bütçesi döndürür", () => {
  assert.ok(modelHtmlBudget("google/gemini-2.5-pro", "build") > modelHtmlBudget("anthropic/claude-sonnet-4.5", "build"));
  assert.ok(modelHtmlBudget("anthropic/claude-sonnet-4.5", "build") > modelHtmlBudget("deepseek/deepseek-chat", "build"));
  assert.ok(modelHtmlBudget(MODEL, "build") > modelHtmlBudget(MODEL, "plan"));
  assert.ok(modelHtmlBudget("qwen2.5-coder:7b", "chat") <= 60_000);
});

test("prepareHtmlForModel bütçenin altındaki dosyaya dokunmaz", () => {
  const small = "<!doctype html><html><head><title>Küçük</title></head><body><h1>Merhaba</h1></body></html>";
  const res = prepareHtmlForModel(small, { model: MODEL, mode: "build" });
  assert.equal(res.compacted, false);
  assert.equal(res.html, small);
  assert.equal(res.placeholders.size, 0);
  assert.equal(res.note, "");
});

test("prepareHtmlForModel ve restoreHtmlPlaceholders büyük web yakalamayı kayıpsız sıkıştırır ve geri yükler", () => {
  const bigBlob = "data:image/png;base64," + "A".repeat(4000);
  const bigCss = ":root{--accent:#0071e3}\n" + ".apple-rule-$1{margin:0;padding:12px;content:'$&'}\n".repeat(450);
  const bigSvg = "<path d='M0 0 " + "L10 10 ".repeat(400) + "'/>";
  const bigJs = "const price='$100 $&';\n" + "console.log('ok');\n".repeat(300);
  const bigJson = JSON.stringify({ items: Array.from({ length: 120 }, (_, i) => ({ id: i, title: "iPhone " + i })) });
  const bodySections = Array.from({ length: 80 }, (_, i) => `<section id="sec-${i}"><h2>Bölüm ${i}</h2><p>${"İçerik metni ".repeat(30)}</p></section>`).join("\n");
  const original = `<!doctype html><html><head><title>iPhone - Apple</title><style data-gm-src="https://apple.com/a.css">${bigCss}</style><script type="application/ld+json">${bigJson}</script></head><body><header><h1>iPhone 17 Pro</h1><img src="${bigBlob}"><svg viewBox="0 0 24 24">${bigSvg}</svg></header>${bodySections}<script>${bigJs}</script></body></html>`;

  const prepared = prepareHtmlForModel(original, { model: "deepseek/deepseek-chat", mode: "build", prompt: "sec-42 bölümündeki başlığı güncelle", maxChars: 18_000 });
  assert.equal(prepared.compacted, true);
  assert.ok(prepared.sentLength < original.length, "gönderilen HTML orijinalden küçük olmalı");
  assert.ok(prepared.sentLength <= 20_000, "gönderilen HTML bütçeye yaklaşmalı");
  assert.match(prepared.html, /\{\{GM_BLOB_\d+\}\}/);
  assert.match(prepared.html, /\/\*\{\{GM_STYLE_\d+\}\}\*\//);
  assert.match(prepared.html, /<!--\{\{GM_SVG_\d+\}\}-->/);
  assert.match(prepared.html, /\/\*\{\{GM_SCRIPT_\d+\}\}\*\//);
  assert.match(prepared.html, /sec-42/, "istemle eşleşen odak bölümü görünür kalmalı");
  assert.match(prepared.note, /BÜYÜK DOSYA ÖZETİ/);
  assert.match(prepared.note, /SAYFA BAŞTAN SONA BÖLÜM HARİTASI/);
  assert.ok(Array.isArray(prepared.outline) && prepared.outline.length >= 10, "baştan sona bölüm haritası çıkarılmalı");

  // Hiç düzenleme yapmadan geri yükleme birebir orijinale dönmeli ($1 / $& kaçışları bozulmadan)
  const restored = restoreHtmlPlaceholders(prepared.html, prepared.placeholders);
  assert.equal(restored, original);
});

test("gerçek sunucu: 520 KB web tasarımı artık 'HTML çok uzun' hatası vermez; generate, plan, review ve sohbet 200 döner", async (t) => {
  const seen = [];
  const ai = http.createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : null;
    res.writeHead(200, { "Content-Type": "application/json" });
    if (req.url.endsWith("/models")) return res.end(JSON.stringify({ data: [{ id: MODEL }] }));
    seen.push(body);
    const allText = JSON.stringify(body.messages);
    let content = "OK";
    if (allText.includes("Seçilen arayüz öğesinin tasarımını")) {
      content = "<think>Öğe stili incelendi</think>\nİşte öneri:\n```json\n{\"borderRadius\":20,\"backgroundColor\":\"#635bff\",\"recipe\":\"Yuvarlak mor vurgu\"}\n```";
    } else if (allText.includes("YAPIM PLANI")) {
      content = "<think>Plan oluşturuluyor</think>\n```json\n" + JSON.stringify({ plan: ["1. İki sütunlu banner ve arama", "2. Emlak ilan vitrini ve filtreler"], summary: "Referans şablonla planlandı" }) + "\n```";
    } else if (allText.includes("KOD İNCELEMECİSİSİN")) {
      content = "<!-- ÖZET: 1 sorun düzeltildi. -->\n<<<ARA\n<h1 class=\"hero-title\">iPhone</h1>\n===\n<h1 class=\"hero-title\" style=\"margin-top:12px\">iPhone</h1>\n>>>YAZ";
    } else if (allText.includes("YAKALANAN REFERANS SİTENİN ŞABLON İSKELETİ")) {
      content = "<!-- ÖZET: Referans sitenin şablonu, gradyanları ve font ağırlıklarıyla emlak sitesi kuruldu. -->\n<!DOCTYPE html><html lang=\"tr\"><head><meta charset=\"utf-8\"><title>Nova Emlak</title></head><body><header><h1>Nova Emlak Portföyü</h1></header><main><section><h2>Öne Çıkan İlanlar</h2></section></main></body></html>";
    } else if (allText.includes("İstenen değişiklik:")) {
      content = "<!-- ÖZET: Başlığın üst boşluğu azaltıldı. -->\n<<<ARA\n<h1 class=\"hero-title\">iPhone</h1>\n===\n<h1 class=\"hero-title\" style=\"margin-top:8px\">iPhone</h1>\n>>>YAZ";
    } else {
      content = "Sayfa büyük gömülü stillere sahip; başlık boşluğunu düzenleyebiliriz.";
    }
    res.end(JSON.stringify({ choices: [{ message: { content }, finish_reason: "stop" }], usage: { total_tokens: 120 } }));
  });
  ai.listen(0, "127.0.0.1");
  await once(ai, "listening");
  t.after(() => ai.close());
  const aiBase = "http://127.0.0.1:" + ai.address().port + "/v1";

  const dir = mkdtempSync(join(tmpdir(), "gitmapp-large-html-"));
  const env = {
    ...process.env,
    PORT: "0",
    DB_PATH: join(dir, "db"),
    SECRET: randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "",
    GOOGLE_CLIENT_ID: "",
    TEST_GEMINI_BASE: aiBase,
    GEMINI_API_KEY: "AIzaSyTestFixture123456789",
    AI_BASE: "",
    AI_KEY: "",
    AI_MODEL: MODEL,
    AI_MODELS: MODEL,
    AI_FALLBACKS: "",
    OPENROUTER_API_KEY: "",
    ANTHROPIC_API_KEY: "",
    HELPER_MODEL: "off",
    AI_PROFILE_AUTO: "0",
    SIGNUP_CREDITS: "200",
  };
  const child = spawn(process.execPath, [serverPath], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => {
    if (child.exitCode === null) {
      const end = once(child, "exit");
      child.kill();
      await end;
    }
    rmSync(dir, { recursive: true, force: true });
  });
  const base = "http://127.0.0.1:" + (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const reg = await (await fetch(base + "/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "big" + randomBytes(3).toString("hex") + "@example.test", password: "uzun-bir-sifre-1" }),
  })).json();
  const headers = { "Content-Type": "application/json", Authorization: "Bearer " + reg.token };

  // 520 KB'lık gerçekçi web yakalama HTML'i (eski 400 KB sınırını rahatça aşar)
  const hugeCss = ":root{--bg:#000;--fg:#f5f5f7}\n" + ".apple-grid-item{display:grid;gap:16px;padding:24px}\n".repeat(9500);
  const bigHtml = `<!doctype html><html><head><title>iPhone - Apple</title><style data-gm-src="https://www.apple.com/iphone.css">${hugeCss}</style></head><body><main><h1 class="hero-title">iPhone</h1><p>Pro kamera sistemi</p></main></body></html>`;
  assert.ok(bigHtml.length > 500_000, "test HTML'i 500 KB üstünde olmalı");

  // 1) /api/ai/generate (yama + tam geri yükleme)
  const genRes = await fetch(base + "/api/ai/generate", {
    method: "POST",
    headers,
    body: JSON.stringify({ prompt: "Başlığın üst boşluğunu azalt", html: bigHtml, model: MODEL }),
  });
  assert.equal(genRes.status, 200);
  const genJson = await genRes.json();
  assert.match(genJson.html, /margin-top:8px/);
  assert.ok(genJson.html.includes(".apple-grid-item{display:grid;gap:16px;padding:24px}"), "gömülü CSS kayıpsız geri yüklenmeli");
  assert.ok(genJson.html.length >= bigHtml.length, "orijinal CSS kaybolmamalı");
  assert.ok(JSON.stringify(seen[0].messages).length < 220_000, "modele giden bağlam sıkıştırılmış olmalı");

  // 2) /api/ai/plan
  const planRes = await fetch(base + "/api/ai/plan", {
    method: "POST",
    headers,
    body: JSON.stringify({ prompt: "Başlık boşluğunu planla", collaborative: true, html: bigHtml, model: MODEL }),
  });
  assert.equal(planRes.status, 200);

  // 3) /api/ai/review
  const revRes = await fetch(base + "/api/ai/review", {
    method: "POST",
    headers,
    body: JSON.stringify({ html: bigHtml, model: MODEL }),
  });
  assert.equal(revRes.status, 200);
  const revJson = await revRes.json();
  assert.match(revJson.html, /margin-top:12px/);
  assert.ok(revJson.html.length >= bigHtml.length);

  // 4) /api/ai/copilot (sohbet modu)
  const chatRes = await fetch(base + "/api/ai/copilot", {
    method: "POST",
    headers,
    body: JSON.stringify({ mode: "sohbet", messages: [{ role: "user", content: "Bu sayfada ne var?" }], html: bigHtml, model: MODEL }),
  });
  assert.equal(chatRes.status, 200);

  // 5) Yakalanan 520 KB referans siteden yeni sektöre (emlak sitesi / turizm acentesi / yönetim paneli) tam üretim:
  //    yama kipine (<<<ARA) takılmaz, şablon iskeletini ve Tasarım DNA kurallarını aktarır
  const capturedStripeHtml = bigHtml.replace("</head>", '<style data-gm-dna-tokens="1">:root{--renk-ana:#635bff}</style></head>');
  const designProfile = {
    host: "stripe.com",
    roles: { primary: "#635bff", accent: "#ff7a59", background: "#ffffff", surface: "#f6f9fc", text: "#0a2540" },
    gradients: ["linear-gradient(125deg, #635bff 0%, #ff7a59 100%)"],
    fonts: ["Inter"],
    typography: { weights: [400, 600, 700], h1Size: "56px", h1Weight: "700" },
    layout: { headerSticky: true, headerGlass: true, heroLayout: "split", twoToneHeading: true, hasLogoStrip: true },
    graphics: { iconStyle: "stroke", strokeWidth: "1.75", patterns: ["Diyagonal / Ağ Gradyan Sahnesi"] },
    interactions: ["Kaydırdıkça Beliren Bölümler (Scroll Reveal)"],
  };
  const convRes = await fetch(base + "/api/ai/generate", {
    method: "POST",
    headers,
    body: JSON.stringify({
      prompt: "Bu stilleri kullanarak emlak sitesi yap",
      kind: "site",
      html: capturedStripeHtml,
      designProfile,
      model: MODEL,
    }),
  });
  assert.equal(convRes.status, 200);
  const convJson = await convRes.json();
  assert.match(convJson.html, /Nova Emlak Portföyü/);
  const lastGenReq = JSON.stringify(seen.at(-1).messages);
  assert.doesNotMatch(lastGenReq, /<<<ARA/, "yeni sektör üretiminde büyük yakalama HTML'i yama kipine zorlanmamalı");
  assert.match(lastGenReq, /YAKALANAN SAYFA TASARIM DNA'SI VE ŞABLON MİMARİSİ/);
  assert.match(lastGenReq, /Font ağırlıkları: 400, 600, 700/);
  assert.ok(lastGenReq.length < 40_000, "650 KB ham yakalama yerine özlü şablon ve DNA özeti gönderilmeli");

  // 6) /api/ai/design <think> ve açıklama metni içindeki JSON önerisini hatasız ayrıştırır
  const desRes = await fetch(base + "/api/ai/design", {
    method: "POST",
    headers,
    body: JSON.stringify({ prompt: "Düğmeyi mor ve yuvarlak yap", tag: "button", label: "Başla", current: {}, designProfile, model: MODEL }),
  });
  assert.equal(desRes.status, 200);
  const desJson = await desRes.json();
  assert.equal(desJson.values.borderRadius, 20);
  assert.equal(desJson.values.backgroundColor, "#635bff");
});

test("isWebReferenceConversion ve extractCapturedReferenceContext yakalanan siteden yeni ürün isteğini yerel düzenlemeden doğru ayırır", () => {
  const capHtml = `<!doctype html><html><head><style data-gm-dna-tokens="1">:root{--renk-ana:#635bff}.hero{background:linear-gradient(135deg,#635bff,#ec4899)}</style></head><body><header><nav><a href="#a">Ürünler</a></nav></header><section class="hero"><h1>Finansal <span>Altyapı</span></h1></section><footer>© 2026</footer></body></html>`;
  const body = { designProfile: { host: "stripe.com", roles: { primary: "#635bff" } } };

  assert.equal(isWebReferenceConversion("Bu stilleri kullanarak emlak sitesi yap", capHtml, body), true);
  assert.equal(isWebReferenceConversion("Bir turizm acentesi yap", capHtml, body), true);
  assert.equal(isWebReferenceConversion("Uygulamayı emlak şirketi için müşteri listesi, görevler, raporlar ve yönetici paneli olsun", capHtml, body), true);
  assert.equal(isWebReferenceConversion("Bu tasarımı bir emlak şirketinin işleri için Web yazılım projesinde kullancağız şimdi yazılımı uygula", capHtml, body), true);

  // Yerel küçük düzenlemeler ve seçili öğe yamaları yama kipinde kalmalı
  assert.equal(isWebReferenceConversion("Başlığın üst boşluğunu azalt", capHtml, body), false);
  assert.equal(isWebReferenceConversion("CSS seçici: .hero\nSADECE bu öğeyi değiştir: emlak sitesi yap", capHtml, body), false);
  assert.equal(isWebReferenceConversion("emlak sitesi yap", capHtml, { ...body, planTarget: { selector: ".hero" } }), false);

  const excerpt = extractCapturedReferenceContext(capHtml);
  assert.match(excerpt, /YAKALANAN REFERANS SİTENİN ŞABLON İSKELETİ/);
  assert.match(excerpt, /linear-gradient\(135deg,#635bff,#ec4899\)/);
  assert.match(excerpt, /Banner \/ Hero HTML yerleşim iskeleti/);
});

