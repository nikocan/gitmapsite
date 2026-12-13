// Saha Satış Hazır Şablon Kütüphanesi (10 İş Akışı), Çevrimdışı Görsel Kütüphanesi ve Dev Aday Havuzu
// Sıfır dış bağımlılık: her demo iPad Safari/Chromium'da çevrimdışı açılabilen tek dosyalık etkileşimli HTML üretir.

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const safeColor = (c, fallback = "#0f4c81") => (/^#[0-9a-f]{3,6}$/i.test(String(c || "").trim()) ? String(c).trim() : fallback);

export const DEMO_VISUAL_LIBRARY = Object.freeze([
  {
    id: "vis-kafe-fincan",
    label: "Kafe & Menü İkonu",
    category: "kafe-restoran",
    svg: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true"><rect width="48" height="48" rx="12" fill="currentColor" opacity=".12"/><path d="M12 20h18v10a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7V20Zm18 2h3a4 4 0 0 1 0 8h-3M16 14c0-2 2-2 2-4m6 4c0-2 2-2 2-4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  {
    id: "vis-masa-plan",
    label: "Masa & Rezervasyon",
    category: "kafe-restoran",
    svg: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true"><rect width="48" height="48" rx="12" fill="currentColor" opacity=".12"/><rect x="14" y="16" width="20" height="14" rx="3" stroke="currentColor" stroke-width="2.4"/><path d="M18 30v6m12-6v6M11 20v6m26-6v6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  },
  {
    id: "vis-gel-al",
    label: "Gel-Al Paket",
    category: "kafe-restoran",
    svg: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true"><rect width="48" height="48" rx="12" fill="currentColor" opacity=".12"/><path d="M15 19h18l2 18H13l2-18Zm4 0v-3a5 5 0 0 1 10 0v3" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  {
    id: "vis-etkinlik",
    label: "Etkinlik & Grup",
    category: "kafe-restoran",
    svg: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true"><rect width="48" height="48" rx="12" fill="currentColor" opacity=".12"/><rect x="12" y="15" width="24" height="21" rx="3" stroke="currentColor" stroke-width="2.4"/><path d="M12 22h24M18 11v6m12-6v6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  },
  {
    id: "vis-firin-parti",
    label: "Günlük Parti & Fırın",
    category: "kafe-restoran",
    svg: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true"><rect width="48" height="48" rx="12" fill="currentColor" opacity=".12"/><circle cx="24" cy="25" r="10" stroke="currentColor" stroke-width="2.4"/><path d="M24 19v6l4 3" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  },
  {
    id: "vis-barkod",
    label: "Barkod & Depo",
    category: "sanayi",
    svg: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true"><rect width="48" height="48" rx="12" fill="currentColor" opacity=".12"/><path d="M13 15v18m4-18v18m5-18v18m4-18v18m5-18v18m4-18v18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  },
  {
    id: "vis-parca-oem",
    label: "OEM & Parça Uyum",
    category: "sanayi",
    svg: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true"><rect width="48" height="48" rx="12" fill="currentColor" opacity=".12"/><circle cx="24" cy="24" r="6" stroke="currentColor" stroke-width="2.4"/><path d="M24 12v4m0 16v4M12 24h4m16 0h4m-3.5-8.5-2.8 2.8m-11.4 11.4-2.8 2.8m0-17 2.8 2.8m11.4 11.4 2.8 2.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  },
  {
    id: "vis-servis-emri",
    label: "Fotoğraflı İş Emri",
    category: "sanayi",
    svg: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true"><rect width="48" height="48" rx="12" fill="currentColor" opacity=".12"/><rect x="13" y="13" width="22" height="24" rx="3" stroke="currentColor" stroke-width="2.4"/><path d="M18 20h12m-12 5h12m-12 5h7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  },
  {
    id: "vis-garanti",
    label: "Garanti & Onay",
    category: "sanayi",
    svg: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true"><rect width="48" height="48" rx="12" fill="currentColor" opacity=".12"/><path d="M24 12 35 16v8c0 7-4.5 11.5-11 14-6.5-2.5-11-7-11-14v-8l11-4Z" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="m19 24 3.5 3.5L29 21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  {
    id: "vis-bayi-portal",
    label: "Bayi Teklif Portalı",
    category: "sanayi",
    svg: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true"><rect width="48" height="48" rx="12" fill="currentColor" opacity=".12"/><path d="M13 31 24 36l11-5V18l-11-5-11 5v13Zm0-13 11 5 11-5M24 23v13" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
  },
]);

const visualSvg = (id) => DEMO_VISUAL_LIBRARY.find((v) => v.id === id)?.svg || DEMO_VISUAL_LIBRARY[0].svg;

function shellHtml({ title, brand, badge, accent, visualId, subtitle, bodyHtml, scriptJs, compact = false, version = 1 }) {
  const c = safeColor(accent);
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
  :root{--accent:${c};--bg:#f8fafc;--surface:#ffffff;--ink:#0f172a;--muted:#475569;--line:#e2e8f0;--ok:#047857;--warn:#b45309;--danger:#b91c1c}
  *{box-sizing:border-box}
  body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",sans-serif;background:var(--bg);color:var(--ink);line-height:1.5}
  header{position:sticky;top:0;z-index:10;background:rgba(255,255,255,.96);backdrop-filter:blur(8px);border-bottom:1px solid var(--line);padding:12px 18px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
  .brand{display:flex;align-items:center;gap:10px;color:var(--accent)}
  .brand strong{color:var(--ink);font-size:17px;display:block;letter-spacing:-.02em}
  .brand small{color:var(--muted);font-size:12px;display:block}
  .pill{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:#f1f5f9;border:1px solid var(--line);color:var(--ink);font:600 12px inherit}
  main{max-width:1020px;margin:0 auto;padding:${compact ? "14px" : "20px"} 16px 32px;display:flex;flex-direction:column;gap:16px}
  .hero{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:${compact ? "16px" : "22px"};display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}
  .hero h1{margin:6px 0 6px;font-size:clamp(22px,3.2vw,30px);line-height:1.15;letter-spacing:-.03em}
  .hero p{margin:0;color:var(--muted);font-size:14.5px;max-width:640px}
  .grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px}
  .grid3{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
  .card{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:10px}
  .card h2,.card h3{margin:0;font-size:16px;letter-spacing:-.01em}
  .row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
  .tabs{display:flex;gap:8px;flex-wrap:wrap}
  .tab,.btn{min-height:40px;padding:8px 14px;border-radius:10px;border:1px solid var(--line);background:#fff;color:var(--ink);font:600 13.5px inherit;cursor:pointer}
  .tab.on,.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
  .btn.ok{background:var(--ok);border-color:var(--ok);color:#fff}
  .btn.danger{background:var(--danger);border-color:var(--danger);color:#fff}
  .btn.sm{min-height:34px;padding:5px 10px;font-size:12.5px}
  .input,.select{width:100%;min-height:40px;padding:8px 11px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;color:var(--ink);font:14px inherit}
  .tag{display:inline-flex;align-items:center;padding:3px 9px;border-radius:999px;font:700 11.5px inherit;background:#f1f5f9;color:var(--ink)}
  .tag.ok{background:#ecfdf5;color:var(--ok)}
  .tag.warn{background:#fffbeb;color:var(--warn)}
  .tag.danger{background:#fef2f2;color:var(--danger)}
  .list{display:flex;flex-direction:column;gap:8px}
  .item{padding:11px 12px;border:1px solid var(--line);border-radius:10px;background:#f8fafc;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
  .note{padding:10px 12px;border-radius:10px;background:#f1f5f9;font-size:13px;color:var(--muted)}
  .okbox{padding:11px 13px;border-radius:10px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font:600 13.5px inherit}
  table{width:100%;border-collapse:collapse;font-size:13.5px}
  th,td{padding:9px 8px;border-bottom:1px solid var(--line);text-align:left}
  th{color:var(--muted);font-size:12px;background:#f8fafc}
  footer{text-align:center;padding:18px;font-size:12px;color:var(--muted);border-top:1px solid var(--line);background:#fff}
</style>
</head>
<body>
<header>
  <div class="brand">${visualSvg(visualId)}<div><strong>${esc(brand)}</strong><small>${esc(badge)}</small></div></div>
  <span class="pill">Canlı Demo · Sürüm v${Number(version) || 1}</span>
</header>
<main>
  <section class="hero">
    <div>
      <span class="pill">${esc(badge)}</span>
      <h1>${esc(title)}</h1>
      <p>${esc(subtitle)}</p>
    </div>
  </section>
  ${bodyHtml}
</main>
<footer>${esc(brand)} · Gitmapp Saha Satış İnteraktif Demosu · Çevrimdışı uyumlu tek dosya</footer>
<script>${scriptJs || ""}</script>
</body>
</html>`;
}

function parseMenuAdditions(additions = [], brief = "") {
  const joined = [brief, ...additions].filter(Boolean).join("\n");
  const lower = joined.toLocaleLowerCase("tr-TR");
  const extraItems = [];
  if (/soğuk\s*kahve|cold\s*brew|iced|buzlu/i.test(lower)) {
    extraItems.push(
      { cat: "Soğuk Kahveler", name: "Cold Brew (18 Saat Demleme)", price: 145, note: "Buzlu · Şekersiz" },
      { cat: "Soğuk Kahveler", name: "Iced Latte (Yulaf / Süt)", price: 140, note: "Soğuk servis" },
      { cat: "Soğuk Kahveler", name: "Iced Americano", price: 120, note: "Çift shot" },
    );
  }
  if (/matcha|çay|bitki/i.test(lower)) {
    extraItems.push({ cat: "Özel İçecekler", name: "Iced Matcha Latte", price: 160, note: "Seremoni grade" });
  }
  if (/sandviç|kruvasan|kahvaltı/i.test(lower)) {
    extraItems.push({ cat: "Atıştırmalıklar", name: "Tereyağlı Kruvasan & Peynir", price: 155, note: "Günlük fırın" });
  }
  for (const raw of additions) {
    const clean = String(raw || "").trim();
    if (clean.length >= 3 && !/soğuk\s*kahve|cold\s*brew|iced|buzlu/i.test(clean.toLocaleLowerCase("tr-TR"))) {
      extraItems.push({ cat: "Özel Eklemeler", name: clean.slice(0, 72), price: 135, note: "Görüşmede eklendi" });
    }
  }
  return extraItems;
}

export const FIELD_DEMO_TEMPLATES = Object.freeze([
  // ==================== KAFE / RESTORAN (5 İŞ AKIŞI) ====================
  {
    id: "kafe-qr-menu",
    title: "QR Menü ve Masa Sipariş Listesi",
    category: "kafe-restoran",
    categoryLabel: "Kafe & Restoran",
    sector: "restoran",
    targetKind: "randevu",
    visualId: "vis-kafe-fincan",
    offlineReady: true,
    estimatedMinutes: 12,
    suggestedPackId: "kurumsal-web",
    summary: "Kategori filtreli QR menü, alerjen etiketi, soğuk/sıcak ürün ekleme ve masa sepet özeti.",
    workflowSteps: ["Kategori ve alerjen filtreleme", "Ürün özelleştirme ve sepete ekleme", "Anlık masa sipariş özeti oluşturma"],
    defaultScope: "Mobil uyumlu QR menü, kategori yönetimi, fiyat/alerjen etiketleri, soğuk ve sıcak ürün bölümleri, WhatsApp/masa bilgi akışı.",
    defaultExclusions: "Aynı görüşmede yazarkasa/POS donanım entegrasyonu, çok şubeli ERP muhasebe ve mobil mağaza yayını dahil değildir.",
    keywords: ["kahve", "kafe", "menü", "qr", "soğuk kahve", "restoran", "tatlı"],
    render(deal, opts = {}) {
      const brand = deal.customer_name || "Ada Kahve";
      const additions = Array.isArray(opts.additions) ? opts.additions : [];
      const baseItems = [
        { cat: "Sıcak Kahveler", name: "Filtre Kahve (V60)", price: 110, note: "Günlük kavrum" },
        { cat: "Sıcak Kahveler", name: "Flat White", price: 130, note: "Çift espresso" },
        { cat: "Sıcak Kahveler", name: "Cappuccino", price: 125, note: "İpek süt köpüğü" },
        { cat: "Tatlılar", name: "San Sebastian Cheesecake", price: 175, note: "Süt ürünü içerir" },
        { cat: "Tatlılar", name: "Bademli Tiramisu", price: 165, note: "Ev yapımı" },
      ];
      const extras = parseMenuAdditions(additions, deal.brief || "");
      const allItems = [...baseItems, ...extras];
      const cats = ["Tümü", ...Array.from(new Set(allItems.map((i) => i.cat)))];
      const dataJson = JSON.stringify(allItems).replace(/</g, "\\u003c");
      const hasCold = allItems.some((i) => i.cat === "Soğuk Kahveler");
      return shellHtml({
        title: `${brand} · QR Dijital Menü`,
        brand,
        badge: "Kafe & Restoran · QR Menü",
        accent: opts.brandColor || deal.brand_colors || "#69412b",
        visualId: "vis-kafe-fincan",
        subtitle: (deal.brief || "Masadan saniyeler içinde okutulan etkileşimli QR menü ve sipariş listesi.") + (hasCold ? " · soğuk kahve bölümü aktif" : ""),
        compact: opts.compact,
        version: opts.version || deal.demo_version || 1,
        bodyHtml: `
          <section class="card">
            <div class="row"><h2>Menü Kategorileri</h2><span class="tag ok" id="item-count">${allItems.length} ürün</span></div>
            <div class="tabs" id="cat-tabs">${cats.map((c, idx) => `<button type="button" class="tab ${idx === 0 ? "on" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}</div>
            <div class="grid2" id="menu-grid"></div>
          </section>
          <section class="card">
            <div class="row"><h3>Masa Sipariş Özeti</h3><strong id="tray-total">0 ₺</strong></div>
            <div class="list" id="tray-list"><div class="note">Menüden ürün ekleyerek müşteri sipariş akışını test edin.</div></div>
            <div class="row">
              <button type="button" class="btn primary" id="send-tray">Garsona Göster / Özeti Onayla</button>
              <button type="button" class="btn" id="clear-tray">Temizle</button>
            </div>
            <div class="okbox" id="tray-ok" style="display:none"></div>
          </section>
        `,
        scriptJs: `
          const ITEMS = ${dataJson};
          let activeCat = "Tümü";
          const tray = [];
          const grid = document.getElementById("menu-grid");
          const trayList = document.getElementById("tray-list");
          const trayTotal = document.getElementById("tray-total");
          const trayOk = document.getElementById("tray-ok");
          function renderMenu(){
            const list = activeCat === "Tümü" ? ITEMS : ITEMS.filter(x => x.cat === activeCat);
            document.getElementById("item-count").textContent = list.length + " ürün";
            grid.innerHTML = list.map((it, idx) => '<div class="item"><div><strong>'+it.name+'</strong><div style="font-size:12px;color:#475569">'+it.cat+' · '+it.note+'</div></div><div class="row"><b>'+it.price+' ₺</b><button type="button" class="btn sm primary" data-add="'+ITEMS.indexOf(it)+'">+ Ekle</button></div></div>').join("");
          }
          function renderTray(){
            if(!tray.length){ trayList.innerHTML='<div class="note">Menüden ürün ekleyerek müşteri sipariş akışını test edin.</div>'; trayTotal.textContent='0 ₺'; return; }
            const sum = tray.reduce((s,x)=>s+x.price,0);
            trayTotal.textContent = sum + " ₺";
            trayList.innerHTML = tray.map((x,i)=>'<div class="item"><span>'+x.name+'</span><div class="row"><b>'+x.price+' ₺</b><button type="button" class="btn sm" data-rm="'+i+'">Çıkar</button></div></div>').join("");
          }
          document.getElementById("cat-tabs").addEventListener("click", (e)=>{
            const b = e.target.closest("[data-cat]"); if(!b) return;
            activeCat = b.dataset.cat;
            document.querySelectorAll("#cat-tabs .tab").forEach(t=>t.classList.toggle("on", t===b));
            renderMenu();
          });
          grid.addEventListener("click", (e)=>{
            const b = e.target.closest("[data-add]"); if(!b) return;
            tray.push(ITEMS[Number(b.dataset.add)]); trayOk.style.display="none"; renderTray();
          });
          trayList.addEventListener("click", (e)=>{
            const b = e.target.closest("[data-rm]"); if(!b) return;
            tray.splice(Number(b.dataset.rm), 1); renderTray();
          });
          document.getElementById("clear-tray").onclick = ()=>{ tray.length=0; trayOk.style.display="none"; renderTray(); };
          document.getElementById("send-tray").onclick = ()=>{
            if(!tray.length) return;
            trayOk.style.display="block";
            trayOk.textContent = "✓ Masa özeti hazır: " + tray.length + " ürün · Toplam " + tray.reduce((s,x)=>s+x.price,0) + " ₺";
          };
          renderMenu();
        `,
      });
    },
  },
  {
    id: "restoran-rezervasyon",
    title: "Masa Rezervasyonu ve Kat Planı",
    category: "kafe-restoran",
    categoryLabel: "Kafe & Restoran",
    sector: "restoran",
    targetKind: "randevu",
    visualId: "vis-masa-plan",
    offlineReady: true,
    estimatedMinutes: 15,
    suggestedPackId: "web-pwa",
    summary: "Bölge (teras/iç salon), saat dilimi, kişi sayısı ve canlı masa seçimi ile rezervasyon.",
    workflowSteps: ["Tarih, saat ve kişi sayısı seçimi", "Uygun masayı kat planından işaretleme", "Anında rezervasyon kodu üretme"],
    defaultScope: "Masa kapasitesi ve saat dilimi yönetimi, teras/salon yerleşimi, anında rezervasyon talebi ve onay kodu.",
    defaultExclusions: "Aynı görüşmede masa sensörü donanımı, çağrı merkezi santral entegrasyonu ve POS adisyon bağlantısı dahil değildir.",
    keywords: ["rezervasyon", "masa", "restoran", "lokanta", "teras", "salon"],
    render(deal, opts = {}) {
      const brand = deal.customer_name || "Boğaz Lokantası";
      const additions = (opts.additions || []).map((a) => esc(a)).join(" · ");
      return shellHtml({
        title: `${brand} · Online Masa Rezervasyonu`,
        brand,
        badge: "Restoran · Masa Rezervasyonu",
        accent: opts.brandColor || deal.brand_colors || "#0f4c81",
        visualId: "vis-masa-plan",
        subtitle: (deal.brief || "Telefon trafiğini azaltan anlık masa ve saat dilimi rezervasyon ekranı.") + (additions ? ` · Ek: ${additions}` : ""),
        compact: opts.compact,
        version: opts.version || deal.demo_version || 1,
        bodyHtml: `
          <div class="grid2">
            <section class="card">
              <h2>1. Tarih & Saat Seçimi</h2>
              <label>Bölge <select class="select" id="rez-zone"><option value="Teras">Teras</option><option value="İç Salon">İç Salon</option><option value="VIP Oda">VIP Oda</option></select></label>
              <label>Saat Dilimi <select class="select" id="rez-slot"><option>18:30</option><option selected>20:00</option><option>21:30</option></select></label>
              <label>Kişi Sayısı <select class="select" id="rez-guests"><option>2 Kişi</option><option selected>4 Kişi</option><option>6 Kişi</option><option>8+ Grup</option></select></label>
              <label>Misafir Adı <input class="input" id="rez-name" placeholder="Örn. Deniz Aydın" value="Deniz Aydın"></label>
            </section>
            <section class="card">
              <h2>2. Masa Seçimi</h2>
              <div class="grid3" id="table-grid"></div>
              <button type="button" class="btn primary" id="rez-confirm">Rezervasyonu Onayla</button>
              <div class="okbox" id="rez-ok" style="display:none"></div>
            </section>
          </div>
        `,
        scriptJs: `
          const TABLES = [
            {id:"T1", zone:"Teras", cap:2, free:true}, {id:"T2", zone:"Teras", cap:4, free:true}, {id:"T3", zone:"Teras", cap:6, free:false},
            {id:"S1", zone:"İç Salon", cap:4, free:true}, {id:"S2", zone:"İç Salon", cap:4, free:true}, {id:"V1", zone:"VIP Oda", cap:8, free:true}
          ];
          let chosen = "T2";
          const grid = document.getElementById("table-grid");
          const zoneEl = document.getElementById("rez-zone");
          function draw(){
            const list = TABLES.filter(t => t.zone === zoneEl.value);
            if(!list.some(t => t.id === chosen && t.free)) chosen = (list.find(t=>t.free)||{}).id || "";
            grid.innerHTML = list.map(t => '<button type="button" class="tab '+(chosen===t.id?'on':'')+'" '+(t.free?'':'disabled')+' data-t="'+t.id+'">'+t.id+' · '+t.cap+' kişi '+(t.free?'(Uygun)':'(Dolu)')+'</button>').join("");
          }
          zoneEl.onchange = draw;
          grid.onclick = (e)=>{ const b=e.target.closest("[data-t]"); if(!b||b.disabled) return; chosen=b.dataset.t; draw(); };
          document.getElementById("rez-confirm").onclick = ()=>{
            const ok = document.getElementById("rez-ok");
            ok.style.display = "block";
            ok.textContent = "✓ Rezervasyon #RZ-4821: " + (document.getElementById("rez-name").value||"Misafir") + " · Masa " + chosen + " · " + document.getElementById("rez-slot").value + " (" + document.getElementById("rez-guests").value + ")";
          };
          draw();
        `,
      });
    },
  },
  {
    id: "kafe-gel-al",
    title: "Gel-Al Sipariş ve Hazırlanma Takibi",
    category: "kafe-restoran",
    categoryLabel: "Kafe & Restoran",
    sector: "restoran",
    targetKind: "app",
    visualId: "vis-gel-al",
    offlineReady: true,
    estimatedMinutes: 14,
    suggestedPackId: "web-pwa",
    summary: "Sıra beklemeden gel-al sipariş, teslim dakikası seçimi, sıra numarası ve hazırlık durumu.",
    workflowSteps: ["Gel-al teslim süresi seçimi", "Süt/boyut özelleştirme", "Anlık sıra numarası ve hazırlık çubuğu"],
    defaultScope: "Hızlı gel-al kataloğu, hazırlık dakikası tahmini, sıra numarası ekranı ve müşteri sipariş özeti.",
    defaultExclusions: "Aynı görüşmede kurye GPS filosu veya ulusal yemek platformu komisyon entegrasyonu dahil değildir.",
    keywords: ["gel-al", "paket", "kahve", "hızlı sipariş", "sıra", "takeaway"],
    render(deal, opts = {}) {
      const brand = deal.customer_name || "Moda Roastery";
      return shellHtml({
        title: `${brand} · Gel-Al Hızlı Sipariş`,
        brand,
        badge: "Kafe · Gel-Al Sipariş",
        accent: opts.brandColor || deal.brand_colors || "#0d9488",
        visualId: "vis-gel-al",
        subtitle: deal.brief || "Sabah yoğunluğunda kasada sıra beklemeden sipariş ver, hazır olunca gel-al.",
        compact: opts.compact,
        version: opts.version || deal.demo_version || 1,
        bodyHtml: `
          <div class="grid2">
            <section class="card">
              <h2>Siparişini Seç</h2>
              <div class="list" id="ga-menu"></div>
              <label>Teslim Zamanı <select class="select" id="ga-time"><option>10 dakika sonra</option><option>15 dakika sonra</option><option>25 dakika sonra</option></select></label>
              <label>Süt / Not <input class="input" id="ga-note" placeholder="Yulaf sütü, az buz…" value="Yulaf sütü"></label>
            </section>
            <section class="card">
              <h2>Gel-Al Sıra Takibi</h2>
              <div class="list" id="ga-cart"><div class="note">Soldan ürün ekleyin.</div></div>
              <button type="button" class="btn ok" id="ga-submit">Gel-Al Siparişi Oluştur</button>
              <div class="okbox" id="ga-status" style="display:none"></div>
            </section>
          </div>
        `,
        scriptJs: `
          const P = [{n:"Americano (Büyük)",p:125},{n:"Iced Caramel Latte",p:150},{n:"Taze Kruvasan",p:115},{n:"Süzme Yoğurt & Granola",p:140}];
          const cart = [P[0]];
          document.getElementById("ga-menu").innerHTML = P.map((x,i)=>'<div class="item"><span><b>'+x.n+'</b> · '+x.p+' ₺</span><button type="button" class="btn sm primary" data-i="'+i+'">Ekle</button></div>').join("");
          function draw(){
            const c = document.getElementById("ga-cart");
            c.innerHTML = cart.map((x,i)=>'<div class="item"><span>'+x.n+'</span><b>'+x.p+' ₺</b></div>').join("") + '<div class="row"><span>Toplam</span><strong>'+cart.reduce((s,x)=>s+x.p,0)+' ₺</strong></div>';
          }
          document.getElementById("ga-menu").onclick = (e)=>{ const b=e.target.closest("[data-i]"); if(!b) return; cart.push(P[+b.dataset.i]); draw(); };
          document.getElementById("ga-submit").onclick = ()=>{
            const s = document.getElementById("ga-status");
            s.style.display="block";
            s.textContent = "✓ Sıra No #G-108 · Hazırlanıyor · Teslim: " + document.getElementById("ga-time").value + " (" + document.getElementById("ga-note").value + ")";
          };
          draw();
        `,
      });
    },
  },
  {
    id: "mekan-etkinlik",
    title: "Etkinlik ve Grup Organizasyon Talebi",
    category: "kafe-restoran",
    categoryLabel: "Kafe & Restoran",
    sector: "restoran",
    targetKind: "site",
    visualId: "vis-etkinlik",
    offlineReady: true,
    estimatedMinutes: 14,
    suggestedPackId: "kurumsal-web",
    summary: "Kişi sayısı, menü paketi ve ses/ekipman seçimi ile anında ön bütçe hesaplayan etkinlik formu.",
    workflowSteps: ["Etkinlik türü ve kişi sayısı seçimi", "Menü paketiyle anında tahmini bütçe", "Tarih müsaitlik talebi kaydı"],
    defaultScope: "Etkinlik paket kataloğu, kişi bazlı tahmini bütçe hesaplayıcı ve tarih/talep toplama ekranı.",
    defaultExclusions: "Aynı görüşmede otomatik banka teminat blokesi veya muhasebe e-sözleşme entegrasyonu dahil değildir.",
    keywords: ["etkinlik", "organizasyon", "doğum günü", "grup", "toplantı", "lansman"],
    render(deal, opts = {}) {
      const brand = deal.customer_name || "Bahçe Sahne & Bistro";
      return shellHtml({
        title: `${brand} · Etkinlik ve Grup Talebi`,
        brand,
        badge: "Mekan · Etkinlik Talebi",
        accent: opts.brandColor || deal.brand_colors || "#7c3aed",
        visualId: "vis-etkinlik",
        subtitle: deal.brief || "Doğum günü, kurumsal kahvaltı ve lansman taleplerini net bütçe aralığıyla toplayın.",
        compact: opts.compact,
        version: opts.version || deal.demo_version || 1,
        bodyHtml: `
          <div class="grid2">
            <section class="card">
              <h2>Etkinlik Yapılandırıcı</h2>
              <label>Etkinlik Türü <select class="select" id="ev-type"><option>Kurumsal Kahvaltı</option><option>Doğum Günü / Kutlama</option><option>Marka Lansmanı</option></select></label>
              <label>Kişi Sayısı: <b id="ev-cnt-lbl">40</b> <input type="range" id="ev-cnt" min="15" max="120" step="5" value="40" style="width:100%"></label>
              <label>Menü Paketi <select class="select" id="ev-tier"><option value="650">Kokteyl & İkram (650 ₺ / kişi)</option><option value="950" selected>Şef Menüsü (950 ₺ / kişi)</option><option value="1350">Tam Gece & İçecek (1.350 ₺ / kişi)</option></select></label>
              <label>Tarih Tercihi <input class="input" type="date" id="ev-date" value="2026-12-26"></label>
            </section>
            <section class="card">
              <h2>Anlık Ön Hesap</h2>
              <div class="item"><span>Tahmini Etkinlik Bütçesi</span><strong id="ev-est">38.000 ₺</strong></div>
              <div class="note">Bu hesap ön bilgilendirmedir; kesin teklif mekan müsaitliği kontrolü sonrası iletilir.</div>
              <button type="button" class="btn primary" id="ev-send">Tarih Müsaitliği & Teklif İste</button>
              <div class="okbox" id="ev-ok" style="display:none"></div>
            </section>
          </div>
        `,
        scriptJs: `
          const cnt = document.getElementById("ev-cnt"), tier = document.getElementById("ev-tier"), est = document.getElementById("ev-est");
          function calc(){
            document.getElementById("ev-cnt-lbl").textContent = cnt.value;
            est.textContent = (Number(cnt.value) * Number(tier.value)).toLocaleString("tr-TR") + " ₺";
          }
          cnt.oninput = calc; tier.onchange = calc; calc();
          document.getElementById("ev-send").onclick = ()=>{
            const ok = document.getElementById("ev-ok"); ok.style.display="block";
            ok.textContent = "✓ Talep kaydedildi: " + document.getElementById("ev-type").value + " · " + cnt.value + " kişi · " + document.getElementById("ev-date").value + " (" + est.textContent + ")";
          };
        `,
      });
    },
  },
  {
    id: "firin-on-siparis",
    title: "Günlük Ürün Ön Siparişi ve Parti Kotası",
    category: "kafe-restoran",
    categoryLabel: "Kafe & Restoran",
    sector: "restoran",
    targetKind: "eticaret",
    visualId: "vis-firin-parti",
    offlineReady: true,
    estimatedMinutes: 14,
    suggestedPackId: "eticaret-pro",
    summary: "Sabah/öğle fırın partilerine göre sınırlı stok kotası ve tükenmeden ön sipariş ayırtma.",
    workflowSteps: ["Fırın çıkış partisi (08:30 / 13:00) seçimi", "Kalan adet kotasını canlı görme", "Tükenmeden ön sipariş ayırtma"],
    defaultScope: "Günlük parti kotası ekranı, teslim saati seçimi, kalan adet takibi ve müşteri ön sipariş özeti.",
    defaultExclusions: "Aynı görüşmede fabrika reçete/hammadde ERP veya soğuk zincir kurye entegrasyonu dahil değildir.",
    keywords: ["fırın", "ekmek", "pasta", "ön sipariş", "günlük", "parti", "ekşi maya"],
    render(deal, opts = {}) {
      const brand = deal.customer_name || "Maya Artisan Fırın";
      return shellHtml({
        title: `${brand} · Günlük Fırın Ön Siparişi`,
        brand,
        badge: "Fırın & Pastane · Parti Kotası",
        accent: opts.brandColor || deal.brand_colors || "#b45309",
        visualId: "vis-firin-parti",
        subtitle: deal.brief || "Günlük sınırlı çıkan ekşi maya ekmek ve pastalarda tükenmeden parti ayırtın.",
        compact: opts.compact,
        version: opts.version || deal.demo_version || 1,
        bodyHtml: `
          <section class="card">
            <div class="row"><h2>Bugünkü Fırın Partileri</h2><span class="tag warn">Sınırlı Günlük Üretim</span></div>
            <div class="list" id="batch-list"></div>
            <div class="okbox" id="batch-ok" style="display:none"></div>
          </section>
        `,
        scriptJs: `
          const B = [
            {id:1, name:"Ekşi Maya Köy Ekmeği", slot:"08:30 Fırını", price:120, left:6, cap:20},
            {id:2, name:"Fıstıklı Kruvasan (4'lü Kutu)", slot:"10:00 Fırını", price:380, left:4, cap:15},
            {id:3, name:"Taze Çilekli Tart (6 Kişilik)", slot:"13:30 Partisi", price:690, left:2, cap:8}
          ];
          const el = document.getElementById("batch-list"), ok = document.getElementById("batch-ok");
          function draw(){
            el.innerHTML = B.map((b,i)=>'<div class="item"><div><strong>'+b.name+'</strong><div style="font-size:12px;color:#475569">'+b.slot+' · '+b.price+' ₺</div></div><div class="row"><span class="tag '+(b.left<=2?'danger':'ok')+'">Kalan: '+b.left+'/'+b.cap+'</span><button type="button" class="btn sm primary" '+(b.left?'':'disabled')+' data-b="'+i+'">1 Adet Ayırt</button></div></div>').join("");
          }
          el.onclick = (e)=>{
            const btn = e.target.closest("[data-b]"); if(!btn) return;
            const b = B[+btn.dataset.b]; if(!b.left) return;
            b.left--; draw();
            ok.style.display="block"; ok.textContent = "✓ Ön sipariş ayrıldı: " + b.name + " (" + b.slot + ") · Kalan kota: " + b.left;
          };
          draw();
        `,
      });
    },
  },

  // ==================== SANAYİ / B2B (5 İŞ AKIŞI) ====================
  {
    id: "sanayi-barkod-stok",
    title: "Barkodlu Stok ve Depo Hareket Takibi",
    category: "sanayi",
    categoryLabel: "Sanayi & B2B",
    sector: "oto",
    targetKind: "app",
    visualId: "vis-barkod",
    offlineReady: true,
    estimatedMinutes: 16,
    suggestedPackId: "web-pwa",
    summary: "Barkod okut/yaz ile anlık stok kartı, depo giriş-çıkış kaydı ve kritik stok eşiği uyarısı.",
    workflowSteps: ["Barkod veya raf kodu okutma", "Anlık +Giriş / -Çıkış stok hareketi", "Kritik seviye uyarısı ve hareket günlüğü"],
    defaultScope: "Barkod arama, raf/depo giriş-çıkış formu, kritik stok uyarısı ve günlük hareket listesi.",
    defaultExclusions: "Aynı görüşmede tam ERP muhasebe entegrasyonu, SAP/Logo çift yönlü senkron veya el terminali donanımı dahil değildir.",
    keywords: ["barkod", "stok", "depo", "raf", "envanter", "sanayi", "imalat"],
    render(deal, opts = {}) {
      const brand = deal.customer_name || "Kuzey Rulman & Depo";
      return shellHtml({
        title: `${brand} · Barkodlu Stok Takibi`,
        brand,
        badge: "Sanayi · Barkodlu Stok",
        accent: opts.brandColor || deal.brand_colors || "#0f4c81",
        visualId: "vis-barkod",
        subtitle: deal.brief || "Tabletten barkod okutup saniyeler içinde stok giriş-çıkışı ve kritik seviye kontrolü yapın.",
        compact: opts.compact,
        version: opts.version || deal.demo_version || 1,
        bodyHtml: `
          <div class="grid2">
            <section class="card">
              <h2>Barkod Okut / Ara</h2>
              <div class="row">
                <input class="input" id="bc-in" placeholder="Barkod veya SKU girin (örn. 869001)" style="flex:1">
                <button type="button" class="btn sm" data-scan="869001">Rulman Okut</button>
                <button type="button" class="btn sm" data-scan="869002">Keçe Okut</button>
              </div>
              <div class="list" id="bc-list"></div>
            </section>
            <section class="card">
              <h2>Son Depo Hareketleri</h2>
              <div class="list" id="bc-log"><div class="note">Giriş veya çıkış yapıldığında hareket burada kaydedilir.</div></div>
            </section>
          </div>
        `,
        scriptJs: `
          const SKU = [
            {code:"869001", name:"6205-2RS Bilyalı Rulman", shelf:"A-04", qty:14, min:10},
            {code:"869002", name:"NBR 40x62x10 Yağ Keçesi", shelf:"B-12", qty:5, min:8},
            {code:"869003", name:"M12x40 Paslanmaz Cıvata (Kutu)", shelf:"C-02", qty:22, min:10}
          ];
          const logs = [];
          const qEl = document.getElementById("bc-in"), listEl = document.getElementById("bc-list"), logEl = document.getElementById("bc-log");
          function draw(){
            const term = qEl.value.trim().toLowerCase();
            const rows = SKU.filter(s => !term || s.code.includes(term) || s.name.toLowerCase().includes(term));
            listEl.innerHTML = rows.map(s => '<div class="item"><div><strong>'+s.name+'</strong><div style="font-size:12px;color:#475569">Barkod: '+s.code+' · Raf: '+s.shelf+' · Min: '+s.min+'</div></div><div class="row"><span class="tag '+(s.qty<s.min?'danger':'ok')+'">'+s.qty+' adet'+(s.qty<s.min?' · KRİTİK':'')+'</span><button type="button" class="btn sm ok" data-mv="'+s.code+':1">+1</button><button type="button" class="btn sm danger" data-mv="'+s.code+':-1">-1</button></div></div>').join("");
            logEl.innerHTML = logs.length ? logs.slice(0,8).map(l=>'<div class="item"><span>'+l+'</span></div>').join("") : '<div class="note">Giriş veya çıkış yapıldığında hareket burada kaydedilir.</div>';
          }
          document.querySelectorAll("[data-scan]").forEach(b=>b.onclick=()=>{ qEl.value=b.dataset.scan; draw(); });
          qEl.oninput = draw;
          listEl.onclick = (e)=>{
            const b = e.target.closest("[data-mv]"); if(!b) return;
            const [code, d] = b.dataset.mv.split(":");
            const s = SKU.find(x=>x.code===code); if(!s) return;
            s.qty = Math.max(0, s.qty + Number(d));
            logs.unshift((Number(d)>0?"+1 Giriş":"-1 Çıkış") + " · " + s.name + " (Yeni stok: " + s.qty + ")");
            draw();
          };
          draw();
        `,
      });
    },
  },
  {
    id: "sanayi-parca-uyum",
    title: "Parça Uyumluluk ve OEM Sorgu Ekranı",
    category: "sanayi",
    categoryLabel: "Sanayi & B2B",
    sector: "oto",
    targetKind: "app",
    visualId: "vis-parca-oem",
    offlineReady: true,
    estimatedMinutes: 16,
    suggestedPackId: "eticaret-pro",
    summary: "Makine/araç marka-model ve OEM numarasına göre uyumlu yedek parça çapraz referans bulucu.",
    workflowSteps: ["Marka, seri ve OEM kodu filtreleme", "Birebir uyumlu ve muadil parça karşılaştırma", "Hızlı teklif satırına ekleme"],
    defaultScope: "Marka/model/OEM uyumluluk kataloğu, çapraz referans arama, stok durumu ve teklif talep listesi.",
    defaultExclusions: "Aynı görüşmede üretici TecDoc lisanslı veri tabanı veya ERP otomatik fiyat çekme dahil değildir.",
    keywords: ["parça", "uyumluluk", "oem", "yedek parça", "makine", "oto", "filtre"],
    render(deal, opts = {}) {
      const brand = deal.customer_name || "Marmara Hidrolik & Yedek Parça";
      return shellHtml({
        title: `${brand} · Parça Uyumluluk Sorgulama`,
        brand,
        badge: "Sanayi · Parça Uyumluluğu",
        accent: opts.brandColor || deal.brand_colors || "#1d4ed8",
        visualId: "vis-parca-oem",
        subtitle: deal.brief || "Marka, makine serisi veya OEM koduyla saniyeler içinde uyumlu parçayı doğrulayın.",
        compact: opts.compact,
        version: opts.version || deal.demo_version || 1,
        bodyHtml: `
          <section class="card">
            <div class="grid3">
              <label>Makine / Araç Markası <select class="select" id="pm-brand"><option value="">Tüm Markalar</option><option>Caterpillar</option><option>Komatsu</option><option>Volvo CE</option></select></label>
              <label>Parça Grubu <select class="select" id="pm-grp"><option value="">Tümü</option><option>Hidrolik Filtre</option><option>Pompa Kiti</option><option>Sızdırmazlık</option></select></label>
              <label>OEM Kodu <input class="input" id="pm-oem" placeholder="Örn. 1R-0741 veya VOE"></label>
            </div>
            <div class="list" id="pm-res"></div>
            <div class="okbox" id="pm-ok" style="display:none"></div>
          </section>
        `,
        scriptJs: `
          const PARTS = [
            {oem:"1R-0741", brand:"Caterpillar", grp:"Hidrolik Filtre", model:"320D / 323D", fit:"Birebir OEM", stock:18, price:1450},
            {oem:"207-60-71182", brand:"Komatsu", grp:"Hidrolik Filtre", model:"PC200-8 / PC290", fit:"Muadil (ISO)", stock:9, price:1180},
            {oem:"VOE-14524170", brand:"Volvo CE", grp:"Pompa Kiti", model:"EC210B / EC240", fit:"Birebir OEM", stock:4, price:6850},
            {oem:"CAT-247-8868", brand:"Caterpillar", grp:"Sızdırmazlık", model:"320D Silindir", fit:"Tamir Takımı", stock:12, price:920}
          ];
          const bEl = document.getElementById("pm-brand"), gEl = document.getElementById("pm-grp"), oEl = document.getElementById("pm-oem"), rEl = document.getElementById("pm-res");
          function draw(){
            const q = oEl.value.trim().toLowerCase();
            const list = PARTS.filter(p => (!bEl.value || p.brand===bEl.value) && (!gEl.value || p.grp===gEl.value) && (!q || p.oem.toLowerCase().includes(q) || p.model.toLowerCase().includes(q)));
            rEl.innerHTML = list.map((p,i)=>'<div class="item"><div><strong>'+p.oem+' · '+p.grp+'</strong><div style="font-size:12px;color:#475569">'+p.brand+' ('+p.model+') · '+p.fit+' · Stok: '+p.stock+'</div></div><div class="row"><b>'+p.price.toLocaleString("tr-TR")+' ₺</b><button type="button" class="btn sm primary" data-pick="'+p.oem+'">Teklife Ekle</button></div></div>').join("") || '<div class="note">Eşleşen parça bulunamadı.</div>';
          }
          bEl.onchange = gEl.onchange = oEl.oninput = draw;
          rEl.onclick = (e)=>{ const b=e.target.closest("[data-pick]"); if(!b) return; const ok=document.getElementById("pm-ok"); ok.style.display="block"; ok.textContent="✓ " + b.dataset.pick + " uyumluluk kontrolünden geçti ve teklif listesine eklendi."; };
          draw();
        `,
      });
    },
  },
  {
    id: "sanayi-servis-emri",
    title: "Fotoğraflı Servis İş Emri ve Kontrol Listesi",
    category: "sanayi",
    categoryLabel: "Sanayi & B2B",
    sector: "oto",
    targetKind: "app",
    visualId: "vis-servis-emri",
    offlineReady: true,
    estimatedMinutes: 16,
    suggestedPackId: "web-pwa",
    summary: "Cihaz/plaka kaydı, hasar/arıza fotoğraf etiketleri, teknisyen kontrol listesi ve iş emri adımları.",
    workflowSteps: ["Ekipman veya plaka kabul kaydı", "Fotoğraf kanıtı ve arıza kontrol listesi", "İş emri aşama ilerletme"],
    defaultScope: "Mobil servis iş emri formu, fotoğraf kanıt yükleme, teknisyen kontrol listesi ve durum takibi.",
    defaultExclusions: "Aynı görüşmede filo telemetri donanımı veya muhasebe e-irsaliye otomasyonu dahil değildir.",
    keywords: ["servis", "iş emri", "bakım", "fotoğraf", "teknik servis", "arıza", "tamir"],
    render(deal, opts = {}) {
      const brand = deal.customer_name || "Anadolu Kompresör Servis";
      return shellHtml({
        title: `${brand} · Fotoğraflı Servis İş Emri`,
        brand,
        badge: "Sanayi · Servis İş Emri",
        accent: opts.brandColor || deal.brand_colors || "#0f4c81",
        visualId: "vis-servis-emri",
        subtitle: deal.brief || "Saha teknisyeni arızayı fotoğraflayıp kontrol listesiyle anında iş emri açsın.",
        compact: opts.compact,
        version: opts.version || deal.demo_version || 1,
        bodyHtml: `
          <div class="grid2">
            <section class="card">
              <h2>İş Emri #SE-2026-109</h2>
              <label>Makine / Plaka <input class="input" id="se-eq" value="Vidalı Kompresör 37kW · SN-8821"></label>
              <label>Arıza Özeti <input class="input" id="se-desc" value="Basınç düşüşü ve yağ separatör uyarısı"></label>
              <div class="row">
                <button type="button" class="btn sm" data-photo="Ön Panel Etiketi">📷 Ön Etiket Ekle</button>
                <button type="button" class="btn sm" data-photo="Separatör Bölgesi">📷 Arıza Fotoğrafı Ekle</button>
              </div>
              <div class="tabs" id="se-photos"><span class="tag ok">📷 Kabul Fotoğrafı (1)</span></div>
            </section>
            <section class="card">
              <h2>Teknisyen Kontrol Listesi</h2>
              <label class="item"><span>Hava & yağ filtresi kontrolü</span><input type="checkbox" checked></label>
              <label class="item"><span>Basınç sensörü testi</span><input type="checkbox" checked></label>
              <label class="item"><span>Test çalıştırması & müşteri teslimi</span><input type="checkbox"></label>
              <button type="button" class="btn ok" id="se-save">İş Emrini Güncelle & Merkeze İlet</button>
              <div class="okbox" id="se-ok" style="display:none"></div>
            </section>
          </div>
        `,
        scriptJs: `
          const photos = ["Kabul Fotoğrafı"];
          document.querySelectorAll("[data-photo]").forEach(b=>b.onclick=()=>{
            if(!photos.includes(b.dataset.photo)) photos.push(b.dataset.photo);
            document.getElementById("se-photos").innerHTML = photos.map(p=>'<span class="tag ok">📷 '+p+'</span>').join("");
          });
          document.getElementById("se-save").onclick = ()=>{
            const ok = document.getElementById("se-ok"); ok.style.display="block";
            ok.textContent = "✓ İş emri kaydedildi: " + document.getElementById("se-eq").value + " · " + photos.length + " fotoğraf kanıtı eklendi.";
          };
        `,
      });
    },
  },
  {
    id: "sanayi-garanti-onay",
    title: "Müşteri Onayı ve Garanti Takibi",
    category: "sanayi",
    categoryLabel: "Sanayi & B2B",
    sector: "oto",
    targetKind: "app",
    visualId: "vis-garanti",
    offlineReady: true,
    estimatedMinutes: 15,
    suggestedPackId: "web-pwa",
    summary: "Seri numarasıyla garanti sorgulama, onarım kalemleri için tek tık müşteri onayı ve kayıt izi.",
    workflowSteps: ["Seri numarası ile garanti durumu sorgulama", "Ücretli / garanti kapsamı kalem ayrımı", "Müşteri dijital onayı ve zaman damgası"],
    defaultScope: "Seri no garanti sorgusu, servis geçmişi çizelgesi ve müşteri onarım onay ekranı.",
    defaultExclusions: "Aynı görüşmede sigorta şirketi eksper API bağlantısı veya e-imza sertifika entegrasyonu dahil değildir.",
    keywords: ["garanti", "seri no", "onay", "onarım", "servis", "takip"],
    render(deal, opts = {}) {
      const brand = deal.customer_name || "Delta CNC Makina";
      return shellHtml({
        title: `${brand} · Garanti ve Müşteri Onay Portalı`,
        brand,
        badge: "Sanayi · Garanti & Onay",
        accent: opts.brandColor || deal.brand_colors || "#047857",
        visualId: "vis-garanti",
        subtitle: deal.brief || "Müşteri seri numarasıyla garanti durumunu görsün, ek onarım bedelini kayıtlı onaylasın.",
        compact: opts.compact,
        version: opts.version || deal.demo_version || 1,
        bodyHtml: `
          <div class="grid2">
            <section class="card">
              <h2>Seri No Garanti Sorgu</h2>
              <div class="row">
                <input class="input" id="gr-sn" value="SN-2026-4410" style="flex:1">
                <button type="button" class="btn primary" id="gr-find">Sorgula</button>
              </div>
              <div class="item"><span>Cihaz</span><b>Delta X5 Servo Sürücü</b></div>
              <div class="item"><span>Garanti Durumu</span><span class="tag ok" id="gr-st">Aktif · Bitiş: 18.10.2027</span></div>
              <div class="item"><span>Son Bakım</span><span>04.09.2026 · Periyodik kalibrasyon</span></div>
            </section>
            <section class="card">
              <h2>Onarım Müşteri Onayı</h2>
              <div class="item"><span>Garanti içi: Fan modülü değişimi</span><span class="tag ok">0 ₺ (Garanti)</span></div>
              <div class="item"><span>Garanti dışı: Kablo demeti yenileme</span><b>4.200 ₺ + KDV</b></div>
              <div class="row">
                <button type="button" class="btn ok" id="gr-yes">Onarımı Onayla</button>
                <button type="button" class="btn danger" id="gr-no">Yalnız Garanti İşini Yap</button>
              </div>
              <div class="okbox" id="gr-ok" style="display:none"></div>
            </section>
          </div>
        `,
        scriptJs: `
          const ok = document.getElementById("gr-ok");
          document.getElementById("gr-find").onclick = ()=>{
            document.getElementById("gr-st").textContent = "Doğrulandı · " + document.getElementById("gr-sn").value + " (Aktif)";
          };
          document.getElementById("gr-yes").onclick = ()=>{ ok.style.display="block"; ok.textContent="✓ Müşteri onayı zaman damgasıyla kaydedildi (4.200 ₺ + KDV ek iş onaylandı)."; };
          document.getElementById("gr-no").onclick = ()=>{ ok.style.display="block"; ok.textContent="✓ Karar kaydedildi: yalnız garanti kapsamındaki fan değişimi uygulanacak."; };
        `,
      });
    },
  },
  {
    id: "sanayi-bayi-portal",
    title: "Bayi Teklif ve Toplu Sipariş Portalı",
    category: "sanayi",
    categoryLabel: "Sanayi & B2B",
    sector: "hizmet",
    targetKind: "eticaret",
    visualId: "vis-bayi-portal",
    offlineReady: true,
    estimatedMinutes: 18,
    suggestedPackId: "eticaret-pro",
    summary: "Bayi grubuna göre iskonto ve vade seçimi, koli/adet toplu sepet ve anlık proforma özeti.",
    workflowSteps: ["Bayi iskonto kademesi ve vade seçimi", "Toplu SKU adet girişi", "Anlık proforma teklif ve sipariş kaydı"],
    defaultScope: "Bayi girişi, iskonto/vade matrisi, toplu sipariş tablosu ve PDF/yazdırılabilir proforma özeti.",
    defaultExclusions: "Aynı görüşmede çok şirketli ERP cari mutabakat, e-fatura GİB bağlantısı ve sanal POS tahsilatı dahil değildir.",
    keywords: ["bayi", "b2b", "toptan", "teklif", "iskonto", "vade", "portal", "sipariş"],
    render(deal, opts = {}) {
      const brand = deal.customer_name || "Tuzla Bağlantı Elemanları A.Ş.";
      return shellHtml({
        title: `${brand} · Bayi Teklif & Sipariş Portalı`,
        brand,
        badge: "Sanayi B2B · Bayi Portalı",
        accent: opts.brandColor || deal.brand_colors || "#0f4c81",
        visualId: "vis-bayi-portal",
        subtitle: deal.brief || "Bayileriniz iskonto ve vade koşulunu anında görüp hatasız toplu sipariş geçsin.",
        compact: opts.compact,
        version: opts.version || deal.demo_version || 1,
        bodyHtml: `
          <section class="card">
            <div class="grid2">
              <label>Bayi İskonto Kademesi <select class="select" id="bp-tier"><option value="5">Bronz Bayi (%5)</option><option value="12" selected>Gümüş Bayi (%12)</option><option value="18">Altın Bayi (%18)</option></select></label>
              <label>Ödeme Vadesi <select class="select" id="bp-term"><option>Peşin</option><option selected>30 Gün Vade</option><option>60 Gün Vade</option></select></label>
            </div>
            <table>
              <thead><tr><th>SKU</th><th>Ürün</th><th>Birim</th><th>Adet</th><th>Tutar</th></tr></thead>
              <tbody id="bp-rows"></tbody>
            </table>
            <div class="row">
              <div>İskonto sonrası ara toplam: <strong id="bp-net">0 ₺</strong> · KDV (%20) dahil: <strong id="bp-tot">0 ₺</strong></div>
              <button type="button" class="btn primary" id="bp-send">Proforma & Bayi Siparişi Oluştur</button>
            </div>
            <div class="okbox" id="bp-ok" style="display:none"></div>
          </section>
        `,
        scriptJs: `
          const ITEMS = [
            {sku:"BL-101", name:"Çelik Ankraj Dübel M12 (100'lü)", unit:1850, qty:5},
            {sku:"BL-204", name:"Yüksek Mukavemet Somun 8.8 (250'li)", unit:940, qty:10},
            {sku:"BL-309", name:"Paslanmaz Saplama 1m (20'li)", unit:2600, qty:3}
          ];
          const rows = document.getElementById("bp-rows"), tier = document.getElementById("bp-tier");
          function draw(){
            const disc = Number(tier.value);
            rows.innerHTML = ITEMS.map((it,i)=>{
              const line = Math.round(it.unit * it.qty * (100 - disc) / 100);
              return '<tr><td><code>'+it.sku+'</code></td><td>'+it.name+'</td><td>'+it.unit.toLocaleString("tr-TR")+' ₺</td><td><input type="number" min="0" max="999" value="'+it.qty+'" data-q="'+i+'" class="input" style="max-width:90px"></td><td><b>'+line.toLocaleString("tr-TR")+' ₺</b></td></tr>';
            }).join("");
            const net = ITEMS.reduce((s,it)=>s+Math.round(it.unit*it.qty*(100-disc)/100),0);
            const tot = Math.round(net * 1.2);
            document.getElementById("bp-net").textContent = net.toLocaleString("tr-TR") + " ₺";
            document.getElementById("bp-tot").textContent = tot.toLocaleString("tr-TR") + " ₺";
          }
          tier.onchange = draw;
          rows.oninput = (e)=>{ const inp = e.target.closest("[data-q]"); if(!inp) return; ITEMS[+inp.dataset.q].qty = Math.max(0, Number(inp.value)||0); draw(); };
          document.getElementById("bp-send").onclick = ()=>{
            const ok = document.getElementById("bp-ok"); ok.style.display="block";
            ok.textContent = "✓ Bayi proforma #BP-2026-88 oluşturuldu · Vade: " + document.getElementById("bp-term").value + " · Toplam: " + document.getElementById("bp-tot").textContent;
          };
          draw();
        `,
      });
    },
  },
]);

export function findDemoTemplate(idOrHint = "", sector = "") {
  const exact = FIELD_DEMO_TEMPLATES.find((t) => t.id === idOrHint);
  if (exact) return exact;
  const hay = String(idOrHint || "").toLocaleLowerCase("tr-TR");
  if (hay) {
    let best = null, bestScore = 0;
    for (const t of FIELD_DEMO_TEMPLATES) {
      const score = t.keywords.reduce((s, kw) => s + (hay.includes(kw) ? 1 : 0), 0);
      if (score > bestScore) { bestScore = score; best = t; }
    }
    if (best) return best;
  }
  if (sector === "oto" || sector === "sanayi") return FIELD_DEMO_TEMPLATES.find((t) => t.id === "sanayi-barkod-stok");
  return FIELD_DEMO_TEMPLATES[0];
}

export function renderFieldTemplateDemo(deal, templateId, opts = {}) {
  const tpl = findDemoTemplate(templateId || deal.template_id || `${deal.brief || ""} ${opts.prompt || ""}`, deal.sector);
  const html = tpl.render(deal, opts);
  return { template: tpl, html };
}

// Dev Sihirli Müşteri Bulucu örnek adayları:
// Doğrulanabilir gözlemler ve tahmini ihtiyaçlar KESİN olarak ayrı alanlarda tutulur; otomatik arama/mesaj yoktur.
export const DEV_FIELD_PROSPECTS = Object.freeze([
  {
    id: "prs-ada-kahve",
    businessName: "Ada Kahve",
    district: "Kadıköy · Moda",
    region: "istanbul-anadolu",
    lat: 40.9852,
    lng: 29.0279,
    category: "kafe-restoran",
    sector: "restoran",
    targetKind: "randevu",
    brandColor: "#69412b",
    verifiableObservations: [
      "Kamuya açık harita profilinde menü bağlantısı yer almıyor.",
      "Mevcut web sayfası mobil ekranda PDF menü indiriyor.",
    ],
    estimatedNeeds: [
      "Tahmini ihtiyaç: Yaz dönemi soğuk kahve ve sezon ürünlerini hızlı güncelleyebilme — görüşmede doğrula.",
      "Tahmini ihtiyaç: Masadan hızlı QR sipariş özeti — görüşmede doğrula.",
    ],
    whyRecommended: "Kadıköy/Moda rotasında yüksek yaya trafiği; doğrulanmış mobil menü eksikliği ile 15 dk içinde çalışan QR menü demosu açılabilir.",
    recommendedTemplates: ["kafe-qr-menu", "kafe-gel-al", "mekan-etkinlik"],
  },
  {
    id: "prs-bogaz-lokanta",
    businessName: "Kalamış Marina Bistro",
    district: "Kadıköy · Kalamış",
    region: "istanbul-anadolu",
    lat: 40.9765,
    lng: 29.0402,
    category: "kafe-restoran",
    sector: "restoran",
    targetKind: "randevu",
    brandColor: "#0f4c81",
    verifiableObservations: [
      "Harita profilinde çevrimiçi rezervasyon bağlantısı görünmüyor; yalnız telefon numarası listelenmiş.",
    ],
    estimatedNeeds: [
      "Tahmini ihtiyaç: Hafta sonu akşam saatlerinde teras/salon rezervasyon yoğunluğu — görüşmede doğrula.",
    ],
    whyRecommended: "Ada Kahve'ye 1,8 km mesafede aynı gün rotasında; masa rezervasyonu ve etkinlik talebi demolarıyla yüksek uyum.",
    recommendedTemplates: ["restoran-rezervasyon", "mekan-etkinlik", "kafe-qr-menu"],
  },
  {
    id: "prs-moda-roastery",
    businessName: "Fenerbahçe Espresso Bar",
    district: "Kadıköy · Fenerbahçe",
    region: "istanbul-anadolu",
    lat: 40.9718,
    lng: 29.0448,
    category: "kafe-restoran",
    sector: "restoran",
    targetKind: "app",
    brandColor: "#0d9488",
    verifiableObservations: [
      "Ofis ve sahil yürüyüş hattında; çevrimiçi gel-al sipariş sayfası bulunmuyor.",
    ],
    estimatedNeeds: [
      "Tahmini ihtiyaç: Sabah 08:00–10:30 arası kasa kuyruğunu azaltacak gel-al sipariş — görüşmede doğrula.",
    ],
    whyRecommended: "Aynı Anadolu yakası rotasında; gel-al ve QR menü demoları iPad'de çevrimdışı gösterilebilir.",
    recommendedTemplates: ["kafe-gel-al", "kafe-qr-menu"],
  },
  {
    id: "prs-bahce-sahne",
    businessName: "Kuzguncuk Bahçe Bistro",
    district: "Üsküdar · Kuzguncuk",
    region: "istanbul-anadolu",
    lat: 41.0349,
    lng: 29.0294,
    category: "kafe-restoran",
    sector: "restoran",
    targetKind: "site",
    brandColor: "#7c3aed",
    verifiableObservations: [
      "Grup kahvaltı ve kutlama duyuruları sosyal medya gönderilerinde dağınık; sabit talep formu yok.",
    ],
    estimatedNeeds: [
      "Tahmini ihtiyaç: Kişi sayısına göre ön bütçe hesaplayan etkinlik talep ekranı — görüşmede doğrula.",
    ],
    whyRecommended: "Organizasyon talepleri yüksek sezon öncesi hızlı karar alınabilen vitrin ihtiyacı.",
    recommendedTemplates: ["mekan-etkinlik", "restoran-rezervasyon"],
  },
  {
    id: "prs-maya-firin",
    businessName: "Maya Artisan Fırın",
    district: "Beşiktaş · Akaretler",
    region: "istanbul-avrupa",
    lat: 41.0431,
    lng: 29.0005,
    category: "kafe-restoran",
    sector: "restoran",
    targetKind: "eticaret",
    brandColor: "#b45309",
    verifiableObservations: [
      "Günlük fırın çıkış saatleri vitrin duyurusunda; çevrimiçi ön sipariş ve stok kotası sayfası yok.",
    ],
    estimatedNeeds: [
      "Tahmini ihtiyaç: Öğleden önce tükenen ekşi maya ekmekler için ön sipariş ayırtma — görüşmede doğrula.",
    ],
    whyRecommended: "Beşiktaş rotasında günlük parti kotası iş akışıyla doğrudan fark yaratan demo.",
    recommendedTemplates: ["firin-on-siparis", "kafe-gel-al", "kafe-qr-menu"],
  },
  {
    id: "prs-kuzey-rulman",
    businessName: "Kuzey Rulman & Depo",
    district: "Ümraniye · İMES Sanayi",
    region: "istanbul-anadolu",
    lat: 40.9985,
    lng: 29.1562,
    category: "sanayi",
    sector: "oto",
    targetKind: "app",
    brandColor: "#0f4c81",
    verifiableObservations: [
      "Sanayi sitesi mağaza girişinde katalog broşürü kullanılıyor; çevrimiçi stok/barkod portalı görünmüyor.",
    ],
    estimatedNeeds: [
      "Tahmini ihtiyaç: Depoda hızlı barkodlu giriş-çıkış ve kritik stok uyarısı — görüşmede doğrula.",
    ],
    whyRecommended: "İMES Sanayi kümesinde yüksek SKU çeşitliliği; barkodlu stok ve bayi portalı demoları aynı görüşmede gösterilebilir.",
    recommendedTemplates: ["sanayi-barkod-stok", "sanayi-bayi-portal", "sanayi-parca-uyum"],
  },
  {
    id: "prs-marmara-hidrolik",
    businessName: "Marmara Hidrolik & Yedek Parça",
    district: "Tuzla · Birlik OSB",
    region: "istanbul-anadolu",
    lat: 40.8891,
    lng: 29.3672,
    category: "sanayi",
    sector: "oto",
    targetKind: "app",
    brandColor: "#1d4ed8",
    verifiableObservations: [
      "Web sitesinde statik PDF katalog bulunuyor; OEM numarası ile arama yapılamıyor.",
    ],
    estimatedNeeds: [
      "Tahmini ihtiyaç: Müşterilerin makine modeline göre uyumlu parçayı hızlı doğrulaması — görüşmede doğrula.",
    ],
    whyRecommended: "Tuzla OSB rotasında; OEM çapraz referans arama demosu telefon trafiğini azaltma faydasını anında gösterir.",
    recommendedTemplates: ["sanayi-parca-uyum", "sanayi-bayi-portal", "sanayi-barkod-stok"],
  },
  {
    id: "prs-anadolu-kompresor",
    businessName: "Anadolu Kompresör Servis",
    district: "Ümraniye · DES Sanayi",
    region: "istanbul-anadolu",
    lat: 41.0021,
    lng: 29.1631,
    category: "sanayi",
    sector: "oto",
    targetKind: "app",
    brandColor: "#0f4c81",
    verifiableObservations: [
      "Web sitesinde saha servis çağrı telefonu var; çevrimiçi iş emri/servis takip ekranı bulunmuyor.",
    ],
    estimatedNeeds: [
      "Tahmini ihtiyaç: Saha teknisyenlerinin fotoğraflı iş emri ve kontrol listesi doldurması — görüşmede doğrula.",
    ],
    whyRecommended: "İMES/DES sanayi rotasında kuzey rulmana 900 m mesafe; fotoğraflı iş emri + garanti onayı paketi uyumlu.",
    recommendedTemplates: ["sanayi-servis-emri", "sanayi-garanti-onay"],
  },
  {
    id: "prs-delta-cnc",
    businessName: "Delta CNC Makina",
    district: "İkitelli OSB",
    region: "istanbul-avrupa",
    lat: 41.0745,
    lng: 28.8021,
    category: "sanayi",
    sector: "oto",
    targetKind: "app",
    brandColor: "#047857",
    verifiableObservations: [
      "Kurumsal tanıtım sitesi mevcut; seri numarası ile garanti sorgusu veya onarım onay portalı yok.",
    ],
    estimatedNeeds: [
      "Tahmini ihtiyaç: Garanti dışı ek onarım bedelleri için kayıtlı müşteri onayı — görüşmede doğrula.",
    ],
    whyRecommended: "İkitelli OSB'de yüksek servis hacmi; müşteri onayı & garanti takibi demosu net değer sunar.",
    recommendedTemplates: ["sanayi-garanti-onay", "sanayi-servis-emri", "sanayi-parca-uyum"],
  },
  {
    id: "prs-tuzla-baglanti",
    businessName: "Tuzla Bağlantı Elemanları A.Ş.",
    district: "Tuzla · Deri & İTOSB",
    region: "istanbul-anadolu",
    lat: 40.8814,
    lng: 29.3812,
    category: "sanayi",
    sector: "hizmet",
    targetKind: "eticaret",
    brandColor: "#0f4c81",
    verifiableObservations: [
      "B2B ürün listesi sabit tablo olarak paylaşılıyor; bayi iskonto/vade hesaplayıcı portal görünmüyor.",
    ],
    estimatedNeeds: [
      "Tahmini ihtiyaç: Bayilerin koli bazlı iskonto ve vade seçerek proforma oluşturması — görüşmede doğrula.",
    ],
    whyRecommended: "Tuzla OSB'de aynı gün rotasında; bayi teklif portalı demosu doğrudan toplu sipariş akışını gösterir.",
    recommendedTemplates: ["sanayi-bayi-portal", "sanayi-barkod-stok"],
  },
]);

export const PILOT_SEED_BLUEPRINT = Object.freeze({
  reps: [
    { key: "merve", code: "SAHA-01", name: "Merve Demir", email: "merve.pilot@gitmapp.test", territory: "Kadıköy · Anadolu", teamId: "istanbul-anadolu", role: "rep" },
    { key: "emre", code: "SAHA-02", name: "Emre Karahan", email: "emre.pilot@gitmapp.test", territory: "Ümraniye · Tuzla OSB", teamId: "istanbul-anadolu", role: "rep" },
    { key: "zeynep", code: "SAHA-03", name: "Zeynep Arslan", email: "zeynep.pilot@gitmapp.test", territory: "Beşiktaş · İkitelli OSB", teamId: "istanbul-avrupa", role: "rep" },
  ],
  deals: [
    { repKey: "merve", prospectId: "prs-ada-kahve", templateId: "kafe-qr-menu", contactName: "Ece Demir", brief: "Dijital QR menü, sıcak kahveler ve sezonluk içecek vitrini", stage: "demo" },
    { repKey: "merve", prospectId: "prs-bogaz-lokanta", templateId: "restoran-rezervasyon", contactName: "Kerem Soylu", brief: "Teras ve iç salon masa rezervasyonu, saat dilimi kontrolü", stage: "demo" },
    { repKey: "merve", prospectId: "prs-moda-roastery", templateId: "kafe-gel-al", contactName: "Buse Kara", brief: "Sabah yoğunluğu için gel-al kahve siparişi ve sıra numarası", stage: "teklif" },
    { repKey: "zeynep", prospectId: "prs-bahce-sahne", templateId: "mekan-etkinlik", contactName: "Tarık Yavuz", brief: "Grup kahvaltı ve doğum günü etkinlik bütçe talep formu", stage: "demo" },
    { repKey: "zeynep", prospectId: "prs-maya-firin", templateId: "firin-on-siparis", contactName: "Selin Aksoy", brief: "Günlük fırın parti kotası ve tükenmeden ekmek ön siparişi", stage: "kesif" },
    { repKey: "emre", prospectId: "prs-kuzey-rulman", templateId: "sanayi-barkod-stok", contactName: "Murat Çelik", brief: "Barkodlu depo giriş-çıkışı ve kritik stok seviye uyarısı", stage: "demo" },
    { repKey: "emre", prospectId: "prs-marmara-hidrolik", templateId: "sanayi-parca-uyum", contactName: "Hakan Şahin", brief: "Marka, makine serisi ve OEM koduna göre parça uyumluluk sorgusu", stage: "teklif" },
    { repKey: "emre", prospectId: "prs-anadolu-kompresor", templateId: "sanayi-servis-emri", contactName: "Okan Aydın", brief: "Saha teknisyenleri için fotoğraflı servis iş emri ve kontrol listesi", stage: "demo" },
    { repKey: "zeynep", prospectId: "prs-delta-cnc", templateId: "sanayi-garanti-onay", contactName: "Burak Koç", brief: "Seri no ile garanti sorgusu ve ek onarım müşteri dijital onayı", stage: "demo" },
    { repKey: "emre", prospectId: "prs-tuzla-baglanti", templateId: "sanayi-bayi-portal", contactName: "Serkan Öztürk", brief: "Bayi iskonto kademesi, vade matrisi ve toplu proforma portalı", stage: "kesif" },
  ],
});

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}
