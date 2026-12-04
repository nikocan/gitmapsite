// v5.94 — Okunurluk (WCAG AA): tasarım paletinden düğme yazısı, renkli metin ve soluk metin için 4.5:1'i geçen
// renkleri hesaplar ve modele zorunlu kural olarak verir. Açık temada "kontrast yok" sorunlarının kaynağı, ana/vurgu
// renginin metin olarak ya da beyaz yazının açık renkli düğmede kullanılmasıydı.
const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
export const lum = (h) => { const c = rgb(h).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
export const AA = 4.5;
/** Zemin üzerinde en okunur yazı rengi: beyaz ya da neredeyse siyah */
export const inkOn = (bg) => (ratio("#ffffff", bg) >= ratio("#111111", bg) ? "#ffffff" : "#111111");
/** fg rengini, tonunu koruyarak bg üzerinde min oranı geçene kadar koyulaştırır ya da açar */
export function readable(fg, bg, min = AA) {
  if (!HEX.test(fg) || !HEX.test(bg)) return fg;
  if (ratio(fg, bg) >= min) return fg.toLowerCase();
  const to = lum(bg) > 0.4 ? [0, 0, 0] : [255, 255, 255]; const c = rgb(fg);
  for (let t = 0.05; t <= 1.0001; t += 0.05) { const m = hex(c.map((v, i) => v + (to[i] - v) * t)); if (ratio(m, bg) >= min) return m; }
  return hex(to);
}
/** Gövde metninden yüzeye doğru karıştırılmış, hâlâ min oranı geçen en soluk ikincil metin rengi */
export function muted(tx, sf, min = AA) {
  if (!HEX.test(tx) || !HEX.test(sf)) return tx;
  const a = rgb(tx), b = rgb(sf); let best = tx.toLowerCase();
  for (let t = 0.05; t < 0.95; t += 0.05) { const m = hex(a.map((v, i) => v + (b[i] - v) * t)); if (ratio(m, sf) >= min) best = m; else break; }
  return best;
}
export function accessPairs(p) {
  if (!p || ![p.pr, p.sf, p.tx].every((v) => HEX.test(v || ""))) return null;
  const bg = HEX.test(p.bg || "") ? p.bg : p.sf, ac = HEX.test(p.ac || "") ? p.ac : p.pr;
  // Ne beyaz ne koyu yazı 4.5:1'i geçmiyorsa (ör. #7c5cff) düğme zemini tonu korunarak koyulaştırılır
  const btn = (c) => { const ink = inkOn(c); if (ratio(ink, c) >= AA) return { bg: c.toLowerCase(), ink }; const d = readable(c, "#ffffff"); return { bg: d, ink: "#ffffff" }; };
  const P = btn(p.pr), A = btn(ac);
  return { primaryButton: P.bg, onPrimary: P.ink, accentButton: A.bg, onAccent: A.ink, primaryText: readable(p.pr, p.sf), accentText: readable(ac, p.sf), primaryTextOnBg: readable(p.pr, bg), body: readable(p.tx, p.sf), mutedText: muted(readable(p.tx, p.sf), p.sf) };
}
export function accessRule(p, { conditional = false } = {}) {
  const a = accessPairs(p); if (!a) return "";
  const scope = conditional ? "SEÇİLİ PALET İÇİN OKUNURLUK ÖRNEĞİ (bu palet korunuyorsa; kullanıcı renkleri değiştirirse yeni palette en az 4.5:1 kontrast sağla, eski renkleri dayatma)" : "OKUNURLUK (WCAG AA, zorunlu; renk tonunu bozmadan)";
  return `\n- ${scope}: ana renkli düğme, rozet ve şeritlerde zemin ${a.primaryButton}, yazı ${a.onPrimary}; vurgu renkli zeminlerde zemin ${a.accentButton}, yazı ${a.onAccent}. Kart/yüzey üzerinde ana rengi metin, bağlantı ya da ikon olarak kullanırken ${a.primaryText}, arka plan üzerinde ${a.primaryTextOnBg}; vurgu rengini metin olarak kullanırken ${a.accentText}. Gövde metni ${a.body}, ikincil/soluk metin en açık ${a.mutedText}. Yarı saydam beyaz ya da gri metin, rengin kendi açık tonu üzerine yazı ve 4.5:1'in altında kalan hiçbir metin kullanma; açık ve koyu görünümün ikisinde de geçerli.`;
}
