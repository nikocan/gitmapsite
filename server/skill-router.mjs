// Conservative automatic routing for the legacy HTML generator. No external skill
// installation, model calls or tool execution. Explicit selection takes precedence.
const normalize = value => String(value ?? "").toLocaleLowerCase("tr-TR")
  .normalize("NFD").replace(/\p{M}/gu, "").replace(/ı/g,"i");
const rules = [
  ["plan-randevu", /\b(randevu|rezervasyon|appointment|booking)\b/],
  ["plan-crm", /\b(crm|satis hunisi|musteri yonetimi|musteri takip sistemi)\b/],
  ["plan-stok", /\b(stok yonetimi|stok takibi|depo yonetimi|inventory)\b/],
  ["plan-pos-adisyon", /\b(adisyon|restoran|restaurant|pos kasa)\b/],
  ["plan-e-ticaret", /\b(e[ -]?ticaret|online magaz[a-z]*|ecommerce|e-commerce)\b/],
  ["plan-on-muhasebe", /\b(on muhasebe|e[ -]?fatura|cari hesap)\b/],
  ["plan-ik", /\b(personel yonetimi|insan kaynaklari|puantaj)\b/],
  ["plan-filo", /\b(filo yonetimi|filo takibi|arac takibi)\b/],
  ["plan-proje", /\b(gorev yonetimi|proje yonetimi|task management)\b/],
  ["plan-erp-uretim", /\b(uretim yonetimi|is emri|mrp)\b/],
  ["plan-b2b-bayi", /\b(bayi portal[i]?|bayi yonetimi|b2b portal)\b/],
  ["plan-destek", /\b(helpdesk|destek talebi|destek sistemi)\b/],
  ["plan-saha-servis", /\b(saha servis|teknik servis)\b/]
];
const visualOnly = /\b(renk|renklerini|buton|butonu|menu|menuyu|font|tipografi|golge|bosluk|tasarim|padding|css)\b/;
const businessChange = /\b(ekle|olustur|kur|gelistir|yap|sistem|modul|yonetimi|takibi)\b/;
const negative = /\b(olmasin|istemiyorum|ekleme|kaldir|sil|cikar|gereksiz|without|remove|do not)\b/;
const question = /\b(nasil|nedir|ne demek|acikla|anlat|how|what is)\b/;
const quality = "kalite-temiz-mimari";

export function routeSkills({ prompt, kind="app", editing=false, explicit=[], enabled=true, published=[] }={}) {
  const allowed = new Set(published);
  const selected = [...new Set((Array.isArray(explicit) ? explicit : []).filter(x=>typeof x==="string"))].slice(0,6);
  if (selected.length) return { mode:"explicit", ids:selected };
  if (!enabled || kind!=="app") return {mode:"off",ids:[]};
  const p=normalize(prompt).slice(0,4000);
  // Avoid expanding scope from a question, deletion, or minor UI change.
  if (!p.trim() || negative.test(p) || question.test(p) ||
      (editing && visualOnly.test(p)) || (editing && !businessChange.test(p))) return {mode:"none",ids:[]};
  const ids=rules.filter(([id,re])=>allowed.has(id)&&re.test(p)).map(([id])=>id).slice(0,2);
  // No broad sector skill on ambiguous prompts; quality guidance is safe for new app builds.
  if (!editing && !ids.length && allowed.has(quality)) ids.push(quality);
  return {mode:ids.length?"auto":"none",ids};
}
