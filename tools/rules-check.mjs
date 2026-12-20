#!/usr/bin/env node
// Gitmapp kural kapısı (v6.6): CLAUDE.md'deki anayasanın makineyle denetlenebilen kurallarını bir değişikliğe uygular.
// Kullanım: node tools/rules-check.mjs [taban=origin/main] [hedef=HEAD]
//   PR_BODY ortam değişkeni verilirse "Kural değerlendirmesi" bölümü de denetlenir.
//   GITHUB_STEP_SUMMARY varsa rapor oraya da yazılır. Hata varsa çıkış kodu 1.
// Bir kural yanlışsa sessizce atlanmaz: kural bu dosyada ve CLAUDE.md'de aynı PR içinde gerekçesiyle değiştirilir.
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Ortak kabuk değerleri için bakım önerisi; renk/biçim seçimini engellemez.
export const RAW_COLORS = { "#e4ff3d": "var(--acc)", "#a3e635": "var(--acc2)", "#f4f4ef": "var(--txt)", "#767671": "var(--label3)", "#858580": "var(--label3)" };
const SECRET = /(sk-ant-[A-Za-z0-9_-]{16,}|sk-(?:proj-)?[A-Za-z0-9]{32,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|sk_live_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]{20,})/;
const VERSIONED = (p) => p === "index.html" || /^server\/(?!.*\.test\.mjs$).*\.mjs$/.test(p) || /^(catalog|skills|brand\/design-system)\/.*\.(js|css|json)$/.test(p);
// K2c "Durum çizgisi yok" (docs/TASARIM-KARARLARI.md, 2026-12-19): alt/üst çizgi, iç çizgi gölgesi, odak çerçevesi, sert gölge çizgisi.
export const STATE_LINE = /border-(?:bottom|top|block-end|block-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px|inset\s+0\s+(?:-[1-9]\d*px|[2-9]\d*px)\s+0\s|inset\s+-?[2-9]px\s+0\s+0|outline\s*:\s*[1-9]\d*(?:\.\d+)?px\s+solid\s+(?!Highlight|CanvasText)|box-shadow\s*:\s*(?:[^;]*?,\s*)?(?!inset)(?:-?[1-9]\d*px\s+-?\d+(?:px)?|-?\d+(?:px)?\s+-?[1-9]\d*px)\s+0\s+(?:#|var\(|rgb|hsl|color-mix)/;
export const SIDE_ACCENT = /border-(?:left|inline-start)(?:-width)?\s*:\s*[2-9](?:\.\d+)?px|border(?:Left|InlineStart)(?:Width)?\s*:\s*["']?[2-9]px/;
const STYLE_FILE = (p) => /\.css$/.test(p) && !/^validation\//.test(p);
// K10 "Arayüz sözlüğü ve ifade disiplini" (docs/ARAYUZ-SOZLUGU.md, 2026-12-20): eş anlamlı yığma, robotik ifade, kişisel depo adı ve iç motor sızıntısı.
export const UI_COPY_ERRORS = [
  [/Canlıya\s+Al\s*\/\s*Yayınla|Dağıtım\s+ve\s+Yayın|Dallar\s*&\s*PR|Depo\s*&\s*PR|Yayın\s*\/\s*Teslim|Yayın\s*\/\s*Masaüstü|Güncelle\s*\/\s*Yenile|Sunucu\s*\/\s*Hosting|Web\s+Adresi\s+ve\s+Yayınla/i, "Eş anlamlı yığma / bozuk etiket yerine docs/ARAYUZ-SOZLUGU.md içindeki tek Türkçe terimi kullan."],
  [/yakalanan\s+kaynağı/i, "Robotik çeviri ifadesi yerine 'kaynağı ekle' kullan."],
  [/ör\.\s*nikocan\/|placeholder\s*=\s*["']nikocan\//i, "Canlı arayüzde kişisel depo adı yerine 'ör. kullanici/proje' kullan."],
];
export const UI_COPY_WARNINGS = [
  [/["`>][^"`<>\n]*\bCanlıya\s+Al\b[^"`<>\n]*["`<]/, "'Canlıya Al' yerine standart 'Yayınla' terimini kullan."],
  [/["`>][^"`<>\n]*\bNeon\s+Orkestra\b[^"`<>\n]*["`<]/, "Müşteri arayüzünde dahili motor adı ('Neon Orkestra') yerine sade Türkçe etiket kullan."],
];
const UI_COPY_FILE = (p) => (p === "index.html" || /^(spectrum|catalog|skills)\/.*\.js$/.test(p)) && !/\.test\.|\.min\.js$|^catalog\/(tr-skills|sector-studio|premium-mobile|design-library)\//.test(p);

export const version = (html) => (String(html || "").match(/const VERSION="(\d+\.\d+\.\d+)"/) || [])[1] || null;
export const topEntry = (html) => { const m = String(html || "").match(/const CHANGELOG=\[\s*\{v:"([^"]+)",date:"([^"]+)",items:\[\s*"([^"]*)"/); return m ? { v: m[1], date: m[2], first: m[3] } : null; };
const cmp = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
const styleOf = (html) => [...String(html || "").matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
const count = (s, needle) => String(s || "").toLowerCase().split(needle).length - 1;

/**
 * Saf denetim. files: [{ path, status: "A"|"M"|"D", before, after, added: [satır] }]
 * Dönüş: [{ id, level: "hata"|"uyarı"|"bilgi", text }]
 */
export function check({ files, prBody = null }) {
  const out = []; const add = (id, level, text) => out.push({ id, level, text });
  const paths = files.map((f) => f.path); const byPath = Object.fromEntries(files.map((f) => [f.path, f]));

  // K1 Sürüm ve sürüm notu
  if (paths.some(VERSIONED)) {
    const idx = byPath["index.html"]; const vb = version(idx?.before), va = version(idx?.after);
    if (!idx || !va || !vb || cmp(va, vb) <= 0) add("surum", "hata", `Kullanıcıya ya da sunucuya dokunan değişiklik var ama index.html VERSION artmamış (${vb || "?"} → ${va || vb || "?"}). Sürümü artır ve CHANGELOG'a not ekle.`);
    else {
      const top = topEntry(idx.after);
      if (!top || top.v !== va) add("surum-notu", "hata", `CHANGELOG'un en üstündeki not ${top ? "v" + top.v : "yok"}; VERSION ${va} ile aynı olmalı.`);
      else if (!/^\d{4}-\d{2}-\d{2}$/.test(top.date) || top.first.trim().length < 20) add("surum-notu", "hata", `v${va} notunun tarihi YYYY-AA-GG olmalı ve en az bir açıklayıcı Türkçe madde içermeli.`);
    }
  }
  // K2 Token önerisi (yalnız yeni eklenenler). Görsel tercihler kapı değildir:
  // kullanıcının yeni renk/düğme/çerçeve isteğini eski stil kuralları engelleyemez.
  for (const f of files) {
    if (f.status === "D") continue;
    const isIndex = f.path === "index.html"; if (!isIndex && !STYLE_FILE(f.path)) continue;
    if (f.path.startsWith("brand/design-system/")) continue; // tokens.css değerleri tanımlar
    const b = isIndex ? styleOf(f.before) : f.before || "", a = isIndex ? styleOf(f.after) : f.after || "";
    for (const [hex, v] of Object.entries(RAW_COLORS)) { const n = count(a, hex) - count(b, hex); if (n > 0) add("tasarim-token", "bilgi", `${f.path}: ${n} yeni ${hex} kullanımı var. Bu değer Gitmapp kabuğunda paylaşılacaksa ${v} veya yeni bir token değerlendir. Üretilen proje kendi renklerini kullanabilir; bu öneri tasarımı kısıtlamaz.`); }
  }
  // K2b Etkin kalıcı tasarım tercihi "Yan vurgu çizgisi yok" (docs/TASARIM-KARARLARI.md, 2026-12-11, kullanıcı isteği).
  // Kabukta kart/alıntı/not/durum için kalın sol (inline-start) çizgi eklenmez; yerine ince çizgi + hafif ton (--ag-surface, --ag-hairline).
  // Üretilen projelerin (templates/, projects/) kendi tasarım kapsamı ayrıdır; denetlenmez. Tercih kaldırılırsa bu kural da aynı PR'da kaldırılır.
  for (const f of files) {
    if (f.status === "D" || /^(templates|projects|hazir_sablonlar|validation)\//.test(f.path) || /\.test\./.test(f.path)) continue;
    if (!(f.path === "index.html" || /\.(css|js|mjs)$/.test(f.path))) continue;
    if (/^server\/(magic-cut|web-explorer)\.mjs$/.test(f.path)) continue; // CSS özellik adları listesi, stil değil
    for (const l of f.added || []) if (SIDE_ACCENT.test(l)) { add("yan-cizgi", "hata", `${f.path}: kalın sol vurgu çizgisi eklenmiş (${(l.match(SIDE_ACCENT) || [""])[0].trim()}). Etkin tasarım tercihi "Yan vurgu çizgisi yok": ince çizgi + hafif ton kullan (var(--ag-hairline), var(--ag-surface)).`); break; }
  }
  // K2c Etkin kalıcı tasarım tercihi "Durum çizgisi yok" (docs/TASARIM-KARARLARI.md, 2026-12-19, kullanıcı isteği).
  // Kabukta seçili/odak/uyarı durumu çizgiyle, çerçeveyle veya sert gölge çizgisiyle gösterilmez; yerine renk dolgusu ve yumuşak ışıma.
  // Zorunlu renkler kipindeki Highlight/CanvasText çerçevesi erişilebilirlik içindir ve sayılmaz. Tercih kaldırılırsa bu kural da aynı PR'da kaldırılır.
  for (const f of files) {
    if (f.status === "D" || /^(templates|projects|hazir_sablonlar|validation)\//.test(f.path) || /\.test\./.test(f.path)) continue;
    if (!(f.path === "index.html" || /\.css$/.test(f.path))) continue;
    for (const l of f.added || []) if (STATE_LINE.test(l)) { add("durum-cizgisi", "hata", `${f.path}: durum çizgisi, odak çerçevesi veya sert gölge çizgisi eklenmiş (${(l.match(STATE_LINE) || [""])[0].trim().slice(0, 60)}). Etkin tasarım tercihi "Durum çizgisi yok": seçili/odak durumunu renk dolgusu ve yumuşak ışımayla göster.`); break; }
  }
  // K3 Sır
  // Testlerdeki sahte anahtar örnekleri sayılmaz (*.test.*); gerçek anahtar test dosyasına da yazılmaz.
  for (const f of files) if (!/\.test\./.test(f.path)) for (const line of f.added || []) if (SECRET.test(line)) { add("sir", "hata", `${f.path}: eklenen satırda gizli anahtara benzeyen değer var. Sırlar koda yazılmaz; ortam değişkeni ya da şifreli ayar kullan.`); break; }
  // K4 Test ve belgeler
  const newMods = files.filter((f) => f.status === "A" && /^server\/[^/]+\.mjs$/.test(f.path) && !/\.test\.mjs$/.test(f.path));
  for (const m of newMods) { const t = m.path.replace(/\.mjs$/, ".test.mjs"); if (!byPath[t] && !files.some((f) => f.path === t)) add("test", "hata", `Yeni sunucu modülü ${m.path} için ${t} yok.`); }
  if (newMods.length && !byPath["README.md"]) add("readme", "uyarı", `Yeni modül (${newMods.map((m) => m.path).join(", ")}) README'de "Nerede / Ne yapar / Testler" ile anlatılmalı.`);
  const changedServer = files.some((f) => f.status !== "D" && /^server\/(?!.*\.test\.mjs$).*\.mjs$/.test(f.path));
  const changedTests = files.some((f) => /^server\/.*\.test\.mjs$/.test(f.path) || /^tools\/acceptance\//.test(f.path));
  if (changedServer && !changedTests) add("test", "uyarı", "Sunucu kodu değişti ama hiçbir test dosyası değişmedi. Davranış değiştiyse test ekle.");
  if (byPath["index.html"] && version(byPath["index.html"].after) !== version(byPath["index.html"].before) && !changedTests && !changedServer && files.length > 1) add("kabul", "bilgi", "Arayüz sürümü değişti; görünür bir değişiklikse tools/acceptance/vXYZ.mjs ile tarayıcı testi ekle.");
  // K5 Bağımlılık ve yapı
  for (const f of files) {
    if (/(^|\/)package(-lock)?\.json$|(^|\/)(yarn\.lock|pnpm-lock\.yaml)$/.test(f.path) && f.status === "A") add("bagimlilik", "hata", `${f.path}: npm bağımlılığı/derleme adımı eklenmiş. Kural: bağımlılık yok; gerekiyorsa önce CLAUDE.md 6. bölüm güncellenir.`);
    if (/^server\/.*\.mjs$/.test(f.path)) for (const l of f.added || []) { const m = l.match(/^\s*import\s[^"']*["']([^"']+)["']/); if (m && !/^(node:|\.{1,2}\/)/.test(m[1])) add("bagimlilik", "hata", `${f.path}: dış paket içe aktarılmış (${m[1]}). Sunucu yalnız node: modülleri kullanır.`); }
    if (f.path === "index.html") for (const l of f.added || []) { const m = l.match(/<script[^>]+src="(https?:[^"]+)"/); if (m && !/@\d+\.\d+\.\d+/.test(m[1]) && !/\/\d+\.\d+\.\d+\//.test(m[1])) add("cdn", "hata", `index.html: sürümü sabitlenmemiş betik: ${m[1]}`); }
  }
  // K6 Veri güvenliği
  for (const f of files) if (/^server\/.*\.(mjs|js)$/.test(f.path) && !/\.test\.mjs$/.test(f.path)) for (const l of f.added || []) if (/\bDROP\s+TABLE\b/i.test(l)) { add("veri", "hata", `${f.path}: DROP TABLE eklenmiş. Şema değişikliği yalnız ekleme olabilir.`); break; }
  // K7 Erişilebilirlik (eklenen satırlar)
  for (const f of files) {
    if (!/\.(html|js|mjs)$/.test(f.path) || /^(server|tools|validation)\//.test(f.path) || /\.test\./.test(f.path)) continue;
    for (const l of f.added || []) {
      // htm'de etiket içinde "=>" geçer; etiket sonu yalnız "=" ile başlamayan ">" sayılır. <label> içindeki alan adlıdır.
      for (const m of l.matchAll(/<(input|textarea|select)\b((?:=>|[^>])*)>/g)) if (!/type="hidden"/.test(m[2]) && !/aria-label|aria-labelledby|\bid=/.test(m[0]) && !/<label\b(?:(?!<\/label>).)*$/.test(l.slice(0, m.index))) add("erisilebilirlik", "uyarı", `${f.path}: adı olmayan ${m[1]} alanı eklenmiş (aria-label ya da görünür <label> ver): ${m[0].slice(0, 90)}…`);
      for (const m of l.matchAll(/<button\b((?:=>|[^>])*)>\s*<\$\{Icon\}(?:=>|[^>])*\/>\s*<\/button>/g)) if (!/aria-label|title=/.test(m[1])) add("erisilebilirlik", "hata", `${f.path}: yalnız simgeli düğmenin adı yok (aria-label ekle).`);
    }
  }
  // K8 İnsan onayı gerektiren alanlar
  if (paths.some((p) => p.startsWith(".github/workflows/"))) add("is-akisi", "uyarı", "GitHub iş akışı değişti: yalnız yöneticinin açık onayıyla birleştirilir.");
  if (paths.some((p) => /(^|\/)CLAUDE\.md$|^AGENTS\.md$/.test(p))) add("anayasa", "bilgi", "Anayasa (CLAUDE.md) değişti: değişikliğin gerekçesi PR açıklamasında ve sürüm notunda yazılı olmalı.");
  // K9 Değerlendirme kaydı
  if (prBody !== null && !/kural değerlendirmesi/i.test(prBody)) add("degerlendirme", "uyarı", "PR açıklamasında \"## Kural değerlendirmesi\" bölümü yok (amaç, ilgili kurallar, uyum ya da uyarlama).");
  // K10 Arayüz sözlüğü ve ifade disiplini (docs/ARAYUZ-SOZLUGU.md, 2026-12-20)
  for (const f of files) {
    if (f.status === "D" || !UI_COPY_FILE(f.path)) continue;
    const changelogBlock = f.path === "index.html" ? ((String(f.after || "").match(/const CHANGELOG=\[[\s\S]*?\}\s*,?\s*\];/) || [""])[0]) : "";
    let hitErr = false, hitWarn = false;
    for (const l of f.added || []) {
      if (/^\s*(\/\/|\*|\/\*)/.test(l)) continue;
      if (changelogBlock && changelogBlock.includes(l)) continue;
      if (!hitErr) {
        for (const [re, msg] of UI_COPY_ERRORS) {
          if (re.test(l)) { add("arayuz-dili", "hata", `${f.path}: ${(l.match(re) || [""])[0].trim()} — ${msg}`); hitErr = true; break; }
        }
      }
      if (!hitWarn) {
        for (const [re, msg] of UI_COPY_WARNINGS) {
          if (re.test(l)) { add("arayuz-dili", "uyarı", `${f.path}: ${msg}`); hitWarn = true; break; }
        }
      }
      if (hitErr && hitWarn) break;
    }
  }
  return out;
}

export function report(results) {
  const err = results.filter((r) => r.level === "hata"), warn = results.filter((r) => r.level === "uyarı"), info = results.filter((r) => r.level === "bilgi");
  const lines = [`## Gitmapp kural kapısı: ${err.length ? "❌ " + err.length + " hata" : "✅ geçti"}${warn.length ? " · " + warn.length + " uyarı" : ""}`, "", "Kurallar: `CLAUDE.md` (anayasa). Bir kural yanlışsa aynı PR'da gerekçesiyle güncelle; sessizce atlama.", ""];
  for (const [t, arr] of [["Hatalar (birleştirmeyi durdurur)", err], ["Uyarılar", warn], ["Bilgi", info]]) if (arr.length) { lines.push(`### ${t}`); for (const r of arr) lines.push(`- **${r.id}**: ${r.text}`); lines.push(""); }
  if (!results.length) lines.push("Tüm kurallar sağlandı.");
  return lines.join("\n");
}

// Git üzerinden dosya listesi ve içerikler
function gitFiles(base, head) {
  const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  const show = (ref, p) => { try { return git("show", `${ref}:${p}`); } catch { return null; } };
  const mb = git("merge-base", base, head).trim();
  const list = git("diff", "--name-status", "--no-renames", mb, head).trim().split("\n").filter(Boolean).map((l) => { const [s, p] = l.split("\t"); return { status: s[0], path: p }; });
  return list.map((f) => {
    const binary = /\.(png|jpe?g|webp|gif|mp4|woff2?|ico)$/i.test(f.path);
    const added = binary ? [] : git("diff", "-U0", mb, head, "--", f.path).split("\n").filter((l) => l.startsWith("+") && !l.startsWith("+++")).map((l) => l.slice(1));
    return { ...f, before: binary || f.status === "A" ? null : show(mb, f.path), after: binary || f.status === "D" ? null : show(head, f.path), added };
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const base = process.argv[2] || process.env.RULES_BASE || "origin/main", head = process.argv[3] || "HEAD";
  let files;
  try { files = gitFiles(base, head); } catch (e) { console.log(`Gitmapp kural kapısı: taban (${base}) bulunamadı, denetim atlandı.`); process.exit(0); }
  // PR açıklaması yalnız PR olaylarında denetlenir
  const prBody = process.env.GITHUB_EVENT_NAME && process.env.GITHUB_EVENT_NAME !== "pull_request" ? null : process.env.PR_BODY ?? null;
  const results = check({ files, prBody });
  const md = report(results); console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
  if (results.some((r) => r.level === "hata")) process.exitCode = 1;
}
