// Gitmapp beceri bulma motoru.
// 1) Türkçe normalleştirme (büyük/küçük harf, aksan, ı/i)  2) hafif Türkçe kök bulma (çoğul ve hâl eklerini atar)
// 3) eş anlamlı ve muhasebe/ERP terim genişletmesi  4) yazım hatası toleransı (Damerau-Levenshtein) ve önek eşleşmesi
// 5) alan ağırlıklı BM25 puanı + tam ifade ve kapsama ödülleri  6) her sonuç için "neden önerildi" açıklaması.
// Tarayıcıda global GitmappFinder, Node'da module.exports olarak çalışır; dış bağımlılığı yoktur.
const GitmappFinder = (() => {
  function normalize(text = "") {
    return String(text).toLocaleLowerCase("tr").replaceAll("ı", "i").normalize("NFD")
      .replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();
  }

  // Uzundan kısaya; bir kelimeden en fazla iki ek atılır, kök 4 harften kısa kalmaz.
  const SUFFIXES = ["lerinden","larindan","lerinde","larinda","lerini","larini","lerine","larina","lerin","larin","leri","lari",
    "sinden","sindan","sinde","sinda","sini","sina","sine","nden","ndan","nin","nun","nde","nda","ler","lar",
    "dan","den","tan","ten","yla","yle","daki","deki","si","su","in","un","da","de","ta","te","ya","ye","yi","yu","i","u","a","e"];
  const KEEP = new Set(["kasa","kira","fatura","sube","musteri","bayi","teklif","stok","cari","banka","senet","bordro","depo","proje","rota","ithalat","ihracat","izin","prim","kredi","fiyat","iade","servis","pano"].map(normalize));
  function stem(word) {
    let w = word;
    if (w.length < 5 || /^\d+$/.test(w) || KEEP.has(w)) return w;
    for (let pass = 0; pass < 2; pass++) {
      if (KEEP.has(w)) break;
      const suffix = SUFFIXES.find(s => w.length - s.length >= 4 && w.endsWith(s));
      if (!suffix) break;
      w = w.slice(0, -suffix.length);
    }
    return w;
  }

  const STOP = new Set(("bir bu su o icin ile ve veya ya da de ki mi bana beni bizim benim istiyorum isterim olsun olan yap yapan yapar yapmak " +
    "olustur kur kurmak lazim gerek gerekiyor uygulama uygulamasi sistem sistemi program programi yazilim yazilimi modul modulu " +
    "nasil nedir hangi gibi her tum cok daha en icin olarak ayrica sonra once firma firmamiz sirket sirketimiz isletme isletmem").split(" "));
  function tokens(text) {
    return [...new Set(normalize(text).split(" ").filter(w => w.length >= 2 && !STOP.has(w)).map(stem))];
  }

  // Eş anlamlı ve ilişkili terim kümeleri. Bir kümedeki her kelime diğerlerini 0.7 ağırlıkla çağırır.
  // Virgülle ayrılır; çok kelimeli ifadeler (ör. "iş emri") yalnız tek kelimelik üyeleri birbirine bağlar.
  const GROUPS = [
    "fatura, faturalama, efatura, earşiv", "bordro, maaş, ücret, puantaj", "personel, çalışan, eleman, ik", "izin, tatil, hakediş",
    "stok, envanter, depo, ambar, malzeme", "cari, müşteri, tedarikçi", "borç, alacak, bakiye", "kasa, nakit", "banka, havale, eft, virman, iban",
    "çek, senet, kambiyo, portföy", "teklif, proforma", "sipariş, order", "sevk, sevkiyat, irsaliye, kargo, teslimat",
    "satınalma, tedarik", "üretim, imalat, fabrika", "reçete, bom", "mrp, ihtiyaç", "kalite, muayene, numune",
    "maliyet, masraf, gider", "bütçe, hedef", "demirbaş, amortisman, zimmet", "muhasebe, mizan, bilanço, yevmiye, defter",
    "kdv, vergi, beyanname, tevkifat", "enflasyon, endeks", "döviz, kur, usd, euro, eur, dolar", "ithalat, gümrük, navlun", "ihracat, gtip, incoterms",
    "perakende, mağaza, market, pos", "crm, fırsat, aday", "servis, garanti, arıza, tamir", "plasiyer, saha", "b2b, bayi, distribütör, toptan, toptancı",
    "eticaret, pazaryeri, trendyol, hepsiburada", "rapor, analiz, pano, dashboard, grafik", "onay, workflow, süreç", "yetki, rol, kullanıcı",
    "lot, seri, parti, miat, skt", "barkod, terminal, okuyucu", "kampanya, promosyon, indirim, iskonto", "risk, limit", "kredi, taksit, faiz",
    "mutabakat, eşleştirme, uzlaştırma", "proje, hakediş, şantiye", "restoran, lokanta, kafe, adisyon", "muhtasar, sgk, bildirge",
    "konsinye, emanet", "fason, taşeron", "sabit kıymet, demirbaş", "duran varlık, demirbaş", "iş emri, üretim emri", "insan kaynakları, ik",
  ].map(group => [...new Set(group.split(", ").filter(w => !w.includes(" ")).flatMap(w => tokens(w)))]).filter(g => g.length > 1);
  const SYN = new Map();
  for (const group of GROUPS) for (const word of group) {
    const set = SYN.get(word) || new Set();
    group.forEach(other => other !== word && set.add(other));
    SYN.set(word, set);
  }

  function editDistance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    const prev2 = [], prev = Array.from({length: b.length + 1}, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let best = i;
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
        cur[j] = v; if (v < best) best = v;
      }
      if (best > max) return max + 1;
      prev2.splice(0, prev2.length, ...prev); prev.splice(0, prev.length, ...cur);
    }
    return prev[b.length];
  }
  const tolerance = w => w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0;

  // Sorgu kelimesini dizindeki kelimelere eşle: tam (1), önek (0.8), eş anlamlı (0.7), yazım hatası (0.6)
  function variants(term, vocab) {
    const out = new Map([[term, {w: 1, how: "tam"}]]);
    const add = (word, w, how) => { if (vocab.has(word) && (!out.has(word) || out.get(word).w < w)) out.set(word, {w, how}); };
    for (const s of SYN.get(term) || []) add(s, 0.55, "eş anlamlı");
    if (term.length >= 4) for (const word of vocab.keys()) if (word !== term && word.startsWith(term)) add(word, 0.8, "önek");
    if (!vocab.has(term)) {
      const max = tolerance(term);
      if (max) for (const word of vocab.keys()) if (!out.has(word) && Math.abs(word.length - term.length) <= max && editDistance(term, word, max) <= max) add(word, 0.6, "yazım");
    }
    return [...out].filter(([word]) => vocab.has(word));
  }

  // docs: [{id, ...}], fields: {alan: ağırlık}; get(doc, alan) metni döndürür.
  function createIndex(docs, fields, get = (doc, field) => doc[field]) {
    const names = Object.keys(fields);
    const entries = docs.map(doc => {
      const tf = {}, len = {};
      for (const f of names) {
        const value = get(doc, f); const list = tokens(Array.isArray(value) ? value.join(" ") : value || "");
        const counts = new Map(); for (const t of normalize(Array.isArray(value) ? value.join(" ") : value || "").split(" ").filter(w => w.length >= 2 && !STOP.has(w)).map(stem)) counts.set(t, (counts.get(t) || 0) + 1);
        tf[f] = counts; len[f] = list.length || 1;
      }
      return {doc, tf, len, phrase: normalize(names.map(f => { const v = get(doc, f); return Array.isArray(v) ? v.join(" ") : v || ""; }).join(" "))};
    });
    const df = new Map(), avg = {};
    for (const f of names) avg[f] = entries.reduce((a, e) => a + e.len[f], 0) / (entries.length || 1);
    for (const e of entries) { const seen = new Set(); for (const f of names) for (const t of e.tf[f].keys()) seen.add(t); for (const t of seen) df.set(t, (df.get(t) || 0) + 1); }
    const N = entries.length, k1 = 1.2, b = 0.75;
    const idf = t => Math.log(1 + (N - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5));

    function search(query, {limit = 50, filter, min = 0} = {}) {
      const terms = tokens(query);
      if (!terms.length) return [];
      const norm = normalize(query);
      const said = new Map();
      for (const raw of String(query).toLocaleLowerCase("tr").split(/[^\p{L}\p{N}]+/u)) for (const w of normalize(raw).split(" ")) if (w && !said.has(stem(w))) said.set(stem(w), raw);
      const expanded = terms.map(term => ({term, list: variants(term, df)}));
      const results = [];
      for (const e of entries) {
        if (filter && !filter(e.doc)) continue;
        let score = 0, covered = 0; const why = [];
        for (const {term, list} of expanded) {
          let best = 0, bestWhy = null;
          for (const [word, {w, how}] of list) {
            let s = 0, field = null, fs = 0;
            for (const f of names) {
              const n = e.tf[f].get(word); if (!n) continue;
              const part = fields[f] * idf(word) * (n * (k1 + 1)) / (n + k1 * (1 - b + b * e.len[f] / avg[f]));
              s += part; if (part > fs) { fs = part; field = f; }
            }
            s *= w;
            if (s > best) { best = s; bestWhy = {term, word, how, field}; }
          }
          if (best > 0) { score += best; covered++; why.push({...bestWhy, term: said.get(term) || term}); }
        }
        if (!covered) continue;
        const coverage = covered / terms.length;
        score *= 0.4 + 0.6 * coverage;                       // tüm kelimeleri karşılayan öne çıkar
        if (norm.length > 3 && e.phrase.includes(norm)) score *= 1.6; // tam ifade geçiyor
        if (score > min) results.push({doc: e.doc, score: Math.round(score * 100) / 100, coverage, why});
      }
      return results.sort((x, y) => y.score - x.score).slice(0, limit);
    }
    return {search, size: N, vocabulary: df};
  }

  // Sonucun nedenini kullanıcıya okunur cümleye çevir
  const FIELD_TR = {name: "adında", n: "adında", kw: "anahtar kelimelerde", cat: "kategoride", d: "açıklamada", desc: "açıklamada", body: "içeriğinde", p: "talimatta", who: "kullanıcılarında", group: "grubunda"};
  function explain(result) {
    return result.why.map(w => w.how === "tam" ? `“${w.term}” ${FIELD_TR[w.field] || ""}`.trim()
      : w.how === "eş anlamlı" ? `“${w.term}” → “${w.word}” (eş anlamlı)` : w.how === "önek" ? `“${w.term}…” ${FIELD_TR[w.field] || ""}`.trim()
      : `“${w.term}” ≈ “${w.word}” (yazım düzeltildi)`).join(" · ");
  }

  // Serbest metinden niyet: puanı en yüksek sonucun oranına göre güven düzeyi belirle
  function confidence(results) {
    if (!results.length) return [];
    const top = results[0].score, words = results[0].why.length / (results[0].coverage || 1);
    const need = words <= 3 ? 0.5 : 0.25; // uzun cümlelerde her kelimenin eşleşmesi beklenmez
    return results.map(r => ({...r, level: r.score >= top * 0.75 && r.coverage >= need ? "yüksek" : r.score >= top * 0.45 ? "orta" : "düşük"}));
  }

  return {normalize, stem, tokens, editDistance, createIndex, explain, confidence, synonyms: SYN};
})();
if (typeof module !== "undefined" && module.exports) module.exports = GitmappFinder;
