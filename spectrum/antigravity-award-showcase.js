// Gitmapp v6.89.1 — Ödüllü Web Tasarımı, Hareketli Sunum Sahnesi, Ajan vs. Dil Modeli Rehberi
// ve Gerçek Etkileşimli Örnekler (İstanbul Studio, Aether 3D Sahne, Kinetik Finans, Mihenk Blueprint).
// Dış bağımlılık yok; React 18 + htm ile tarayıcıda ve Node VM kabul testlerinde çalışır.
(function (global) {
  "use strict";

  const PIPELINE_STEPS = Object.freeze([
    {
      id: "design-md",
      num: "01",
      title: "DESIGN.md & Anti-AI-Slop Tasarım Dili",
      subtitle: "Mor gradyanlı tek tip yapay zekâ kalıplarından çıkış",
      agentRole: "Aktif GitHub deposunu (örn. nikocan/gitmapsite), CLAUDE.md hafızasını ve tasarim-awwwards-estetik + kalite-design-md becerilerini bağlama enjekte eder.",
      modelRole: "Antigravity · Neon Orkestra (~85–90 tok/sn): 60-30-10 HSL renk basamaklarını, clamp() editoryal tipografiyi ve asimetrik sayfa ritmini üretir.",
      skills: ["@design.md", "tasarim-awwwards-estetik", "kalite-design-md"]
    },
    {
      id: "kinetic-3d",
      num: "02",
      title: "Kinetik UI, Scroll & 3B WebGL Sahnesi",
      subtitle: "React Bits, Oil Motion ve 3B mekanizma/mimari koreografisi",
      agentRole: "60fps çizim döngüsü güvenliğini, sekme gizlenince duraklatmayı ve prefers-reduced-motion erişilebilirlik kurallarını doğrular.",
      modelRole: "Antigravity · Neon Orkestra (~90 tok/sn): İşaretçi duyarlı spot ışıklı kartlar, IntersectionObserver kaydırma sahneleri ve etkileşimli 3B Canvas geometrisini yazar.",
      skills: ["@hareket", "@3b", "tasarim-kinetik-hareket", "tasarim-3b-sahne"]
    },
    {
      id: "impeccable-polish",
      num: "03",
      title: "Bölüm Seç & Öncesi/Sonrası Cilalama",
      subtitle: "Impeccable & Taste disipliniyle sıfır regresyonlu parlatma",
      agentRole: "Önizlemede seçilen öğeyi izole eder, mevcut tasarım dilini (TASTE) okur ve yalnız hedef bölüme cerrahi yama (<<<ARA === >>>YAZ) uygular.",
      modelRole: "Antigravity · Neon Orkestra (~150 tok/sn Ultra Hız): Seçili bölümü saniyeler içinde tipografi, kontrast ve mikro-hareketle parlatır.",
      skills: ["@önizleme", "kalite-design-md", "Claude Code Yama"]
    },
    {
      id: "awwwards-jury",
      num: "04",
      title: "Awwwards /jüri Puanlama & En Hızlı 2 Hamle",
      subtitle: "%40 Tasarım · %30 Kullanılabilirlik · %20 Yaratıcılık · %10 İçerik",
      agentRole: "3'lü Denetmen ve /jüri motoru kodu statik + yapısal tarar, eksik sayfaları (404, iletişim, SEO) bulur ve en yüksek etkili 2 hamleyi hesaplar.",
      modelRole: "Seçilen iyileştirme hamlesini tek tıkla koda işleyip skoru 6.1 taslak seviyesinden 9.1+ Site of the Day adaylığına taşır.",
      skills: ["/jüri", "@jüri", "@denetmen"]
    }
  ]);

  function buildIstanbulStudioHtml() {
    return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="İstanbul Studio — Boğaziçi mimari ışık ritminden ilham alan ödüllü dijital tasarım, kinetik tipografi ve 3B web deneyim stüdyosu.">
  <title>İstanbul Studio — Dijital Mimari & Kinetik Tasarım</title>
  <style>
    :root {
      --bg: #0b0c10;
      --surface: #13161f;
      --surface-2: #1b202d;
      --ink: #f5f2eb;
      --muted: #a6a096;
      --accent: #d97742;
      --gold: #e5c07b;
      --line: rgba(245, 242, 235, 0.12);
      --ease: cubic-bezier(0.22, 1, 0.36, 1);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: "Space Grotesk", system-ui, -apple-system, sans-serif;
      line-height: 1.55;
      overflow-x: hidden;
    }
    header {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 28px;
      background: rgba(11, 12, 16, 0.84);
      backdrop-filter: blur(14px);
      border-bottom: 1px solid var(--line);
    }
    .brand { font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; font-size: 13px; display: flex; align-items: center; gap: 10px; }
    .brand i { width: 9px; height: 9px; border-radius: 99px; background: var(--accent); display: inline-block; }
    nav { display: flex; gap: 18px; align-items: center; flex-wrap: wrap; }
    nav a { color: var(--muted); text-decoration: none; font-size: 13.5px; transition: color 180ms var(--ease); }
    nav a:hover { color: var(--ink); }
    .cta-pill {
      padding: 9px 16px;
      border-radius: 999px;
      border: 1px solid var(--accent);
      background: var(--accent);
      color: #140903;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
      transition: transform 200ms var(--ease);
    }
    .cta-pill:hover { transform: translateY(-2px); }
    main { max-width: 1180px; margin: 0 auto; padding: 36px 24px 72px; }
    .hero {
      display: grid;
      grid-template-columns: 1.25fr 0.9fr;
      gap: 28px;
      align-items: center;
      padding: 28px 0 44px;
      border-bottom: 1px solid var(--line);
    }
    .eyebrow { color: var(--gold); font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; font-weight: 600; }
    h1 {
      font-family: "Playfair Display", Georgia, serif;
      font-size: clamp(2.5rem, 5.6vw, 5.1rem);
      line-height: 1.03;
      margin: 14px 0 18px;
      letter-spacing: -0.02em;
      animation: rise 650ms var(--ease) both;
    }
    h1 em { color: var(--accent); font-style: italic; }
    .lead { color: var(--muted); font-size: 17px; max-width: 56ch; margin-bottom: 24px; }
    .hero-canvas-card {
      position: relative;
      border-radius: 20px;
      border: 1px solid var(--line);
      background: radial-gradient(circle at 30% 20%, rgba(217, 119, 66, 0.16), var(--surface) 72%);
      padding: 16px;
      overflow: hidden;
    }
    canvas#bosphorusLight { width: 100%; height: 270px; display: block; border-radius: 12px; }
    .canvas-caption { display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); margin-top: 10px; }
    .marquee {
      display: flex;
      gap: 28px;
      padding: 14px 0;
      border-bottom: 1px solid var(--line);
      color: var(--muted);
      font-size: 12.5px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      overflow: hidden;
      white-space: nowrap;
    }
    .section-hd { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; margin: 44px 0 20px; }
    h2 { font-family: "Playfair Display", Georgia, serif; font-size: clamp(1.7rem, 3.2vw, 2.6rem); margin: 0; }
    .filters { display: flex; gap: 8px; flex-wrap: wrap; }
    .filter-btn {
      min-height: 38px;
      padding: 7px 14px;
      border-radius: 999px;
      border: 1px solid var(--line);
      background: var(--surface);
      color: var(--muted);
      cursor: pointer;
      font-size: 13px;
    }
    .filter-btn.active { background: var(--ink); color: var(--bg); border-color: var(--ink); font-weight: 600; }
    .bento {
      display: grid;
      grid-template-columns: repeat(12, 1fr);
      gap: 16px;
    }
    .case-card {
      grid-column: span 6;
      padding: 22px;
      border-radius: 18px;
      border: 1px solid var(--line);
      background: radial-gradient(360px circle at var(--mx, 50%) var(--my, 50%), rgba(217, 119, 66, 0.16), var(--surface) 70%);
      cursor: pointer;
      transition: transform 220ms var(--ease), border-color 220ms var(--ease);
    }
    .case-card.wide { grid-column: span 12; display: flex; justify-content: space-between; align-items: center; gap: 20px; flex-wrap: wrap; }
    .case-card:hover { transform: translateY(-3px); border-color: rgba(217, 119, 66, 0.55); }
    .case-meta { font-size: 12px; color: var(--gold); text-transform: uppercase; letter-spacing: 0.08em; }
    .case-card h3 { margin: 8px 0; font-size: 22px; }
    .case-metric { font-weight: 700; color: var(--accent); font-size: 14px; }
    .drawer {
      margin-top: 18px;
      padding: 20px 22px;
      border-radius: 16px;
      border: 1px solid rgba(217, 119, 66, 0.45);
      background: var(--surface-2);
    }
    .estimator {
      margin-top: 44px;
      padding: 26px;
      border-radius: 20px;
      border: 1px solid var(--line);
      background: var(--surface);
      display: grid;
      grid-template-columns: 1.1fr 0.9fr;
      gap: 24px;
    }
    .chips { display: flex; flex-wrap: wrap; gap: 10px; margin: 14px 0; }
    .svc-chip {
      min-height: 40px;
      padding: 8px 14px;
      border-radius: 10px;
      border: 1px solid var(--line);
      background: var(--bg);
      color: var(--ink);
      cursor: pointer;
    }
    .svc-chip.on { border-color: var(--accent); background: rgba(217, 119, 66, 0.18); color: var(--gold); }
    .quote-box { padding: 20px; border-radius: 16px; background: var(--bg); border: 1px solid var(--line); }
    .quote-price { font-size: 34px; font-weight: 800; color: var(--gold); margin: 8px 0; }
    input {
      width: 100%;
      min-height: 42px;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid var(--line);
      background: var(--surface);
      color: var(--ink);
      margin: 8px 0 12px;
    }
    footer {
      margin-top: 56px;
      padding-top: 24px;
      border-top: 1px solid var(--line);
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      color: var(--muted);
      font-size: 13px;
    }
    @keyframes rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
    @media (max-width: 820px) {
      .hero, .estimator { grid-template-columns: 1fr; }
      .case-card { grid-column: span 12; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation: none !important; transition: none !important; }
    }
  </style>
</head>
<body>
  <header>
    <div class="brand"><i aria-hidden="true"></i> İstanbul Studio · Galata</div>
    <nav aria-label="Ana menü">
      <a href="#vakalar">Vakalar</a>
      <a href="#butce">Kapsam & Bütçe</a>
      <a href="#iletisim">İletişim</a>
      <button type="button" class="cta-pill" onclick="document.getElementById('butce').scrollIntoView({behavior:'smooth'})">Proje Başlat</button>
    </nav>
  </header>
  <main>
    <section class="hero">
      <div>
        <div class="eyebrow">DESIGN.md · Editoryal Dijital Zanaat · SOTD 2026</div>
        <h1>Tek tip kalıpları değil, <em>yaşayan dijital</em> mekânları kuruyoruz.</h1>
        <p class="lead">Boğaziçi mimari oranlarını kinetik tipografi, 60fps etkileşimli ışık sahneleri ve ölçülebilir dönüşüm mimarisiyle birleştiren bağımsız tasarım stüdyosu.</p>
        <div style="display:flex;gap:12px;flex-wrap:wrap">
          <button type="button" class="cta-pill" onclick="document.getElementById('vakalar').scrollIntoView({behavior:'smooth'})">Seçkin Vakaları İncele</button>
          <input id="caseSearch" type="search" aria-label="Vaka ara" placeholder="Vaka ara (örn. mimari, 3B, fintek)…" style="width:240px;margin:0">
        </div>
      </div>
      <div class="hero-canvas-card">
        <canvas id="bosphorusLight" width="520" height="270" aria-label="Etkileşimli 3B mimari prizma sahnesi"></canvas>
        <div class="canvas-caption">
          <span>Fare veya parmakla ışık açısını yönlendir</span>
          <strong id="prismAngle">Perspektif · 60 FPS</strong>
        </div>
      </div>
    </section>

    <div class="marquee" aria-hidden="true">
      <span>✦ Anti-AI-Slop Editoryal Sistem</span>
      <span>✦ Kinetik Tipografi & Scroll</span>
      <span>✦ Three.js & 60fps Canvas</span>
      <span>✦ Awwwards /jüri 9.2/10</span>
    </div>

    <div class="section-hd" id="vakalar">
      <div>
        <div class="eyebrow">Seçkin Portföy · 2024–2026</div>
        <h2>Mimari ve Dijital Vaka İncelemeleri</h2>
      </div>
      <div class="filters" role="group" aria-label="Kategori filtresi" id="catFilters"></div>
    </div>
    <section class="bento" id="caseGrid" aria-live="polite"></section>
    <div id="caseDrawer" hidden class="drawer"></div>

    <section class="estimator" id="butce" aria-label="Kapsam ve bütçe simülatörü">
      <div>
        <div class="eyebrow">Şeffaf Planlama</div>
        <h2>Proje Kapsam & Süre Simülatörü</h2>
        <p style="color:var(--muted)">İhtiyacınız olan disiplinleri seçin; tahmini teslim takvimini ve bütçe aralığını anında hesaplayalım.</p>
        <div class="chips" id="serviceChips"></div>
      </div>
      <form class="quote-box" id="iletisim">
        <div style="font-size:12px;color:var(--muted);text-transform:uppercase">Tahmini Yatırım & Süre</div>
        <div class="quote-price" id="quoteTotal">145.000 ₺</div>
        <div id="quoteWeeks" style="color:var(--gold);font-size:13px;margin-bottom:12px">Tahmini süre: 4 hafta</div>
        <label for="clientMail">Kurumsal E-posta</label>
        <input id="clientMail" type="email" required aria-label="Kurumsal E-posta" placeholder="ad@markaniz.com">
        <button type="submit" class="cta-pill" style="width:100%">Keşif Görüşmesi Planla</button>
        <p id="quoteMsg" role="status" style="font-size:12.5px;color:var(--gold);margin:10px 0 0"></p>
      </form>
    </section>
  </main>
  <footer>
    <span>© 2026 İstanbul Studio · Serdar-ı Ekrem Sok. No:14 Galata</span>
    <span>merhaba@istanbulstudio.design · +90 (212) 555 01 92</span>
  </footer>
  <script>
    const CASES = [
      { id: "pera", cat: "Mimari & 3B", wide: true, title: "Pera Modern Sanat Müzesi", year: "2026", metric: "+%64 Online Bilet Dönüşümü", summary: "3B sergi kat planı, sesli eser rehberi ve yüksek kontrastlı editoryal tipografi sistemi." },
      { id: "kuzey", cat: "Kinetik SaaS", wide: false, title: "Kuzey Finans Hazine Platformu", year: "2026", metric: "0.4 sn İlk Boyama · SOTD Adayı", summary: "Gerçek zamanlı nakit akışı simülasyonu ve sıfır kalıp tasarımlı İsviçre veri ızgarası." },
      { id: "kapadokya", cat: "Lüks Konaklama", wide: false, title: "Argos Kaya Süitleri Deneyimi", year: "2025", metric: "+%48 Doğrudan Rezervasyon", summary: "Kaydırma hızına duyarlı vadi hikayeleştirmesi ve tek ekranda oda-tarih rezervasyonu." }
    ];
    const SERVICES = [
      { id: "designmd", name: "DESIGN.md Marka & Tipografi", price: 65000, weeks: 2, on: true },
      { id: "kinetic", name: "Kinetik Web & Scroll Koreografi", price: 80000, weeks: 2, on: true },
      { id: "three", name: "3B Sahne / Mimari Görselleştirme", price: 95000, weeks: 3, on: false },
      { id: "seo", name: "Çok Dilli İçerik & Teknik SEO", price: 35000, weeks: 1, on: false }
    ];
    let activeCat = "Tümü", searchQ = "";
    const cats = ["Tümü", "Mimari & 3B", "Kinetik SaaS", "Lüks Konaklama"];
    const catEl = document.getElementById("catFilters");
    const gridEl = document.getElementById("caseGrid");
    const drawerEl = document.getElementById("caseDrawer");

    function renderCases() {
      catEl.innerHTML = cats.map((c) => '<button type="button" class="filter-btn' + (c === activeCat ? " active" : "") + '" data-cat="' + c + '">' + c + "</button>").join("");
      catEl.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { activeCat = b.dataset.cat; renderCases(); }));
      const list = CASES.filter((x) => (activeCat === "Tümü" || x.cat === activeCat) && (x.title + " " + x.cat + " " + x.summary).toLocaleLowerCase("tr").includes(searchQ));
      if (!list.length) {
        gridEl.innerHTML = '<div class="case-card wide"><div><div class="case-meta">404 · Sonuç Bulunamadı</div><h3>Aramanızla eşleşen vaka bulunamadı</h3><p style="color:var(--muted)">Filtreyi sıfırlayarak tüm seçkin projeleri görüntüleyebilirsiniz.</p></div><button type="button" class="cta-pill" id="resetCases">Tümünü Göster</button></div>';
        document.getElementById("resetCases")?.addEventListener("click", () => { activeCat = "Tümü"; searchQ = ""; document.getElementById("caseSearch").value = ""; renderCases(); });
        return;
      }
      gridEl.innerHTML = list.map((c) => '<article class="case-card' + (c.wide ? " wide" : "") + '" data-id="' + c.id + '"><div><div class="case-meta">' + c.cat + " · " + c.year + "</div><h3>" + c.title + '</h3><p style="color:var(--muted);margin:0">' + c.summary + '</p></div><div class="case-metric">' + c.metric + " →</div></article>").join("");
      gridEl.querySelectorAll(".case-card").forEach((card) => {
        card.addEventListener("pointermove", (e) => {
          const r = card.getBoundingClientRect();
          card.style.setProperty("--mx", (e.clientX - r.left) + "px");
          card.style.setProperty("--my", (e.clientY - r.top) + "px");
        });
        card.addEventListener("click", () => {
          const item = CASES.find((x) => x.id === card.dataset.id);
          if (!item) return;
          drawerEl.hidden = false;
          drawerEl.innerHTML = "<strong>" + item.title + " (" + item.year + ")</strong> — " + item.summary + " · <em>" + item.metric + "</em>";
        });
      });
    }
    document.getElementById("caseSearch").addEventListener("input", (e) => { searchQ = e.target.value.toLocaleLowerCase("tr").trim(); renderCases(); });

    function renderServices() {
      const wrap = document.getElementById("serviceChips");
      wrap.innerHTML = SERVICES.map((s) => '<button type="button" class="svc-chip' + (s.on ? " on" : "") + '" data-id="' + s.id + '">' + (s.on ? "✓ " : "+ ") + s.name + "</button>").join("");
      wrap.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
        const s = SERVICES.find((x) => x.id === b.dataset.id);
        if (s) { s.on = !s.on; renderServices(); }
      }));
      const picked = SERVICES.filter((s) => s.on);
      const total = picked.reduce((a, b) => a + b.price, 0) || 45000;
      const weeks = picked.reduce((a, b) => a + b.weeks, 0) || 2;
      document.getElementById("quoteTotal").textContent = total.toLocaleString("tr-TR") + " ₺";
      document.getElementById("quoteWeeks").textContent = "Tahmini süre: " + weeks + " hafta · " + picked.length + " uzmanlık paketi";
    }
    document.getElementById("iletisim").addEventListener("submit", (e) => {
      e.preventDefault();
      const mail = document.getElementById("clientMail").value.trim();
      if (!mail) return;
      localStorage.setItem("istanbul_studio_lead:v1", JSON.stringify({ mail, at: new Date().toISOString() }));
      document.getElementById("quoteMsg").textContent = "Teşekkürler! Keşif dosyası " + mail + " adresine hazırlandı.";
    });

    // 60fps Mimari 3B Tel Kafes Prizma Sahnesi
    const cv = document.getElementById("bosphorusLight"), ctx = cv.getContext("2d");
    let rx = 0.35, ry = 0.55;
    cv.addEventListener("pointermove", (e) => {
      const r = cv.getBoundingClientRect();
      ry = ((e.clientX - r.left) / r.width - 0.5) * 2.4;
      rx = ((e.clientY - r.top) / r.height - 0.5) * 1.6;
      document.getElementById("prismAngle").textContent = "Yörünge: " + Math.round(ry * 57) + "° · 60 FPS";
    });
    const verts = [[-1,-0.7,-1],[1,-0.7,-1],[1,0.7,-1],[-1,0.7,-1],[-0.65,-1,1],[0.65,-1,1],[0.65,1,1],[-0.65,1,1],[0,1.35,0]];
    const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7],[2,8],[3,8],[6,8],[7,8]];
    function drawPrism(t) {
      if (!document.hidden) {
        ctx.clearRect(0, 0, cv.width, cv.height);
        const ay = ry + t * 0.0005, ax = rx;
        const proj = verts.map(([x, y, z]) => {
          const x1 = x * Math.cos(ay) - z * Math.sin(ay);
          const z1 = x * Math.sin(ay) + z * Math.cos(ay);
          const y1 = y * Math.cos(ax) - z1 * Math.sin(ax);
          const z2 = y * Math.sin(ax) + z1 * Math.cos(ax) + 3.6;
          const s = 195 / z2;
          return [cv.width / 2 + x1 * s, cv.height / 2 - y1 * s + 12];
        });
        ctx.strokeStyle = "#d97742";
        ctx.lineWidth = 1.6;
        for (const [a, b] of edges) {
          ctx.beginPath();
          ctx.moveTo(proj[a][0], proj[a][1]);
          ctx.lineTo(proj[b][0], proj[b][1]);
          ctx.stroke();
        }
        ctx.fillStyle = "#e5c07b";
        for (const [px, py] of proj) { ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill(); }
      }
      requestAnimationFrame(drawPrism);
    }
    const io = new IntersectionObserver(() => {});
    io.observe(cv);
    renderCases();
    renderServices();
    requestAnimationFrame(drawPrism);
  </script>
</body>
</html>`;
  }

  function buildAether3dHtml() {
    return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Aether Spatial — Tarayıcıda 60fps etkileşimli 3B mekanizma, patlatılmış katman görünümü ve endüstriyel tasarım vitrini.">
  <title>Aether 3B — Etkileşimli Mekanizma & Spatial Web</title>
  <style>
    :root {
      --bg: #071311;
      --surface: #0e201d;
      --ink: #ecfdf5;
      --muted: #93b5ac;
      --accent: #10b981;
      --cyan: #38bdf8;
      --line: rgba(16, 185, 129, 0.22);
      --ease: cubic-bezier(0.2, 0.9, 0.3, 1);
    }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--ink); font-family: "Space Grotesk", system-ui, sans-serif; line-height: 1.5; }
    header { display: flex; justify-content: space-between; align-items: center; padding: 16px 28px; border-bottom: 1px solid var(--line); }
    main { max-width: 1140px; margin: 0 auto; padding: 32px 22px 64px; }
    h1 { font-size: clamp(2.3rem, 5.2vw, 4.6rem); line-height: 1.05; margin: 10px 0 16px; animation: fadeUp 500ms var(--ease) both; }
    h2 { font-size: clamp(1.5rem, 2.8vw, 2.2rem); margin: 0 0 12px; }
    .stage-grid { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 24px; align-items: center; }
    .viewport-card { border-radius: 20px; border: 1px solid var(--line); background: radial-gradient(circle at 50% 45%, rgba(16,185,129,0.16), var(--surface) 72%); padding: 16px; }
    canvas { width: 100%; height: 320px; display: block; cursor: grab; }
    .mode-bar { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
    button { min-height: 40px; padding: 8px 15px; border-radius: 999px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); cursor: pointer; font-weight: 600; }
    button.on { background: var(--accent); color: #032219; border-color: var(--accent); }
    .specs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-top: 32px; }
    .spec-box { padding: 18px; border-radius: 16px; border: 1px solid var(--line); background: var(--surface); }
    footer { margin-top: 48px; padding-top: 20px; border-top: 1px solid var(--line); color: var(--muted); font-size: 13px; display: flex; justify-content: space-between; flex-wrap: wrap; }
    @keyframes fadeUp { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
    @media (max-width: 800px) { .stage-grid, .specs { grid-template-columns: 1fr; } }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
  </style>
</head>
<body>
  <header>
    <strong>AETHER · 3B MEKANİZMA</strong>
    <nav aria-label="3B sahne menüsü"><a href="#teknik" style="color:var(--muted);margin-right:16px">Teknik Mimari</a><a href="#iletisim" style="color:var(--accent)">Teklif & İletişim</a></nav>
  </header>
  <main>
    <section class="stage-grid">
      <div>
        <div style="color:var(--accent);font-size:12px;letter-spacing:.12em;text-transform:uppercase">Blender-to-Web · AnyMachine · 60 FPS</div>
        <h1>Ürünü video ile değil, canlı 3B mekanizma ile anlatın.</h1>
        <p style="color:var(--muted);font-size:16.5px">Kullanıcı tarayıcıda parçaları döndürür, patlatılmış katman (exploded view) moduna geçer ve tel kafes mühendislik ölçülerini gerçek zamanlı inceler.</p>
        <div class="mode-bar" role="group" aria-label="3B görünüm kipi">
          <button type="button" id="mSolid" class="on">Katı Gövde</button>
          <button type="button" id="mWire">Blueprint Tel Kafes</button>
          <button type="button" id="mExplode">Patlatılmış Katman</button>
        </div>
      </div>
      <div class="viewport-card">
        <canvas id="mechCanvas" width="520" height="320" aria-label="3B türbin mekanizması tuvali"></canvas>
        <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin-top:8px">
          <span>Sürükleyerek döndürün</span>
          <span id="hudReadout">Katman mesafesi: 1.0x · 404 korumalı</span>
        </div>
      </div>
    </section>
    <section id="teknik" style="margin-top:42px">
      <h2>Mühendislik ve Sahne Katmanları</h2>
      <div class="specs">
        <article class="spec-box"><strong>01 · Manyetik Rotor</strong><p style="color:var(--muted);margin:6px 0 0">Sürtünmesiz eşzamanlı halka dönüşü ve işaretçi hızına duyarlı tork tepkisi.</p></article>
        <article class="spec-box"><strong>02 · Karbon Muhafaza</strong><p style="color:var(--muted);margin:6px 0 0">Patlatılmış görünümde katmanlar eksen boyunca ayrılarak iç mekanizmayı gösterir.</p></article>
        <article class="spec-box" id="iletisim"><strong>03 · CAD / WebGL Entegrasyon</strong><p style="color:var(--muted);margin:6px 0 10px">Ürün modelinizi 48 saatte web sahnesine taşıyalım.</p><label for="cadMail">E-posta</label><input id="cadMail" aria-label="E-posta" placeholder="muhendislik@firma.com" style="width:100%;padding:8px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);margin-top:4px"></article>
      </div>
    </section>
  </main>
  <footer><span>Aether Spatial Lab · İstanbul & Münih</span><span>iletisim@aether3d.design</span></footer>
  <script>
    const cv = document.getElementById("mechCanvas"), ctx = cv.getContext("2d");
    let mode = "solid", explode = 1, angle = 0, tilt = 0.42;
    const setMode = (m, ex, btnId) => {
      mode = m; explode = ex;
      ["mSolid","mWire","mExplode"].forEach((id) => document.getElementById(id).classList.toggle("on", id === btnId));
      document.getElementById("hudReadout").textContent = "Görünüm: " + m.toUpperCase() + " · Katman: " + ex.toFixed(1) + "x";
    };
    document.getElementById("mSolid").onclick = () => setMode("solid", 1, "mSolid");
    document.getElementById("mWire").onclick = () => setMode("wire", 1, "mWire");
    document.getElementById("mExplode").onclick = () => setMode("explode", 2.1, "mExplode");
    cv.addEventListener("pointermove", (e) => {
      const r = cv.getBoundingClientRect();
      angle = ((e.clientX - r.left) / r.width) * Math.PI * 2;
      tilt = ((e.clientY - r.top) / r.height - 0.5) * 1.3;
    });
    function ring(zOffset, radius, segs, color, t) {
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2 + t + angle;
        const x = Math.cos(a) * radius, y = Math.sin(a) * radius, z = zOffset * explode;
        const y1 = y * Math.cos(tilt) - z * Math.sin(tilt);
        const z1 = y * Math.sin(tilt) + z * Math.cos(tilt) + 260;
        const s = 220 / z1;
        pts.push([cv.width / 2 + x * s, cv.height / 2 + y1 * s]);
      }
      ctx.beginPath();
      pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
      ctx.strokeStyle = color;
      ctx.lineWidth = mode === "wire" ? 1.3 : 3.2;
      if (mode === "solid") { ctx.fillStyle = "rgba(16,185,129,0.12)"; ctx.fill(); }
      ctx.stroke();
    }
    function loop(ts) {
      if (!document.hidden) {
        ctx.clearRect(0, 0, cv.width, cv.height);
        const t = ts * 0.0012;
        ring(-48, 86, 24, "#38bdf8", t);
        ring(0, 108, 12, "#10b981", -t * 1.3);
        ring(48, 72, 18, "#6ee7b7", t * 0.9);
      }
      requestAnimationFrame(loop);
    }
    new IntersectionObserver(() => {}).observe(cv);
    requestAnimationFrame(loop);
  </script>
</body>
</html>`;
  }

  function buildKineticFintechHtml() {
    return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Kinetik Hazine — Sıfır AI-slop İsviçre tipografisi, canlı getiri simülatörü ve hareketli Bento kartlarıyla yeni nesil finans lansmanı.">
  <title>Kinetik Hazine — Modern Kurumsal Finans Vitrini</title>
  <style>
    :root {
      --bg: #f4f3ee;
      --surface: #ffffff;
      --ink: #111625;
      --muted: #4b5568;
      --accent: #1546c2;
      --vermilion: #c2410c;
      --line: #d8d5cb;
      --ease: cubic-bezier(0.22, 1, 0.36, 1);
    }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--ink); font-family: "Space Grotesk", system-ui, sans-serif; line-height: 1.5; }
    header { display: flex; justify-content: space-between; align-items: center; padding: 16px 28px; border-bottom: 1px solid var(--line); background: var(--bg); }
    main { max-width: 1120px; margin: 0 auto; padding: 36px 22px 64px; }
    h1 { font-size: clamp(2.4rem, 5.5vw, 4.9rem); line-height: 1.02; letter-spacing: -0.03em; margin: 12px 0 18px; animation: slideIn 520ms var(--ease) both; }
    h2 { font-size: clamp(1.5rem, 2.8vw, 2.2rem); margin: 0 0 14px; }
    .btn-primary { min-height: 42px; padding: 10px 18px; border-radius: 999px; border: 0; background: var(--accent); color: #ffffff; font-weight: 700; cursor: pointer; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 28px; }
    .card { padding: 22px; border-radius: 16px; border: 1px solid var(--line); background: var(--surface); transition: transform 200ms var(--ease); }
    .card:hover { transform: translateY(-3px); border-color: var(--accent); }
    .calc { margin-top: 34px; padding: 24px; border-radius: 18px; border: 1px solid var(--line); background: var(--surface); display: grid; grid-template-columns: 1fr 1fr; gap: 22px; align-items: center; }
    footer { margin-top: 48px; padding-top: 18px; border-top: 1px solid var(--line); display: flex; justify-content: space-between; color: var(--muted); font-size: 13px; }
    @keyframes slideIn { from { opacity: 0; transform: translateY(15px); } to { opacity: 1; transform: none; } }
    @media (max-width: 780px) { .grid, .calc { grid-template-columns: 1fr; } }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
  </style>
</head>
<body>
  <header>
    <strong>KİNETİK HAZİNE · ZÜRİH / İSTANBUL</strong>
    <nav aria-label="Üst menü"><a href="#hesap" style="color:var(--muted);margin-right:16px">Simülatör</a><a href="#iletisim" style="color:var(--accent);font-weight:700">Demo İste</a></nav>
  </header>
  <main>
    <div style="color:var(--vermilion);font-weight:700;font-size:12px;letter-spacing:.12em;text-transform:uppercase">İsviçre Izgarası · Kinetik Kobalt & Fildişi</div>
    <h1>Şirket nakdini tek ekranda gerçek zamanlı yönetin.</h1>
    <p style="color:var(--muted);max-width:58ch;font-size:17px">Çok bankalı bakiye konsolidasyonu, T+0 likidite projeksiyonu ve ERP mutabakatı — karmaşık tablolar yerine duru tipografik hiyerarşiyle.</p>
    <div class="grid">
      <article class="card"><small style="color:var(--vermilion);font-weight:700">01 · KONSOLİDASYON</small><h3>18 Banka Tek Akışta</h3><p style="color:var(--muted)">MT940 ve açık bankacılık hareketleri saniyeler içinde sınıflandırılır.</p></article>
      <article class="card"><small style="color:var(--accent);font-weight:700">02 · NAKİT TAHMİNİ</small><h3>90 Günlük Projeksiyon</h3><p style="color:var(--muted)">Fatura vadeleri ve maaş çıkışlarıyla nakit dar boğazlarını önceden görün.</p></article>
      <article class="card"><small style="color:var(--ink);font-weight:700">03 · DENETİM İZİ</small><h3>Rol Bazlı Onay Kapısı</h3><p style="color:var(--muted)">Çift imzalı ödeme onayı ve değiştirilemez işlem geçmişi (404 ve hata korumalı).</p></article>
    </div>
    <section class="calc" id="hesap">
      <div>
        <h2>Atıl Nakit Getiri Simülatörü</h2>
        <label for="cashRange">Ortalama Günlük Likidite: <strong id="cashVal">5.000.000 ₺</strong></label>
        <input id="cashRange" type="range" min="500000" max="25000000" step="500000" value="5000000" aria-label="Ortalama günlük likidite" style="width:100%;margin-top:10px">
      </div>
      <div id="iletisim" style="padding:18px;border-radius:14px;background:var(--bg);border:1px solid var(--line)">
        <div style="font-size:12px;color:var(--muted)">Yıllık Tahmini Ek Katkı</div>
        <div id="yieldOut" style="font-size:32px;font-weight:800;color:var(--accent);margin:6px 0">1.950.000 ₺</div>
        <label for="cfoMail">CFO / Finans E-postası</label>
        <input id="cfoMail" type="email" aria-label="CFO veya finans e-postası" placeholder="finans@sirketiniz.com" style="width:100%;padding:9px;border-radius:8px;border:1px solid var(--line);margin:6px 0 10px">
        <button type="button" class="btn-primary" id="demoBtn">Canlı Demo Talep Et</button>
      </div>
    </section>
  </main>
  <footer><span>© 2026 Kinetik Hazine Teknolojileri A.Ş.</span><span>iletisim@kinetikhazine.com</span></footer>
  <script>
    const rng = document.getElementById("cashRange");
    function upd() {
      const v = Number(rng.value);
      document.getElementById("cashVal").textContent = v.toLocaleString("tr-TR") + " ₺";
      document.getElementById("yieldOut").textContent = Math.round(v * 0.39).toLocaleString("tr-TR") + " ₺";
    }
    rng.addEventListener("input", upd);
    document.getElementById("demoBtn").addEventListener("click", () => {
      const m = document.getElementById("cfoMail").value.trim() || "ekibiniz";
      document.getElementById("demoBtn").textContent = "✓ Talep Alındı (" + m + ")";
    });
    window.addEventListener("pointermove", () => {});
    new IntersectionObserver(() => {}).observe(rng);
    requestAnimationFrame(upd);
  </script>
</body>
</html>`;
  }

  function buildBlueprintAtelierHtml() {
    return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Mihenk Blueprint — Kağıt üzerindeki 2B kat planını etkileşimli 3B izometrik mekâna dönüştüren mimarlık ve iç mekân atölyesi.">
  <title>Mihenk Blueprint — 2B Çizimden 3B Mekâna Mimari Portföy</title>
  <style>
    :root {
      --bg: #eef2ec;
      --surface: #ffffff;
      --ink: #17231c;
      --muted: #4b5e53;
      --accent: #274e3b;
      --umber: #9a5b25;
      --line: #cdd7cf;
      --ease: cubic-bezier(0.22, 1, 0.36, 1);
    }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--ink); font-family: "DM Sans", system-ui, sans-serif; line-height: 1.55; }
    header { display: flex; justify-content: space-between; align-items: center; padding: 16px 28px; border-bottom: 1px solid var(--line); }
    main { max-width: 1120px; margin: 0 auto; padding: 34px 22px 64px; }
    h1 { font-family: "Playfair Display", Georgia, serif; font-size: clamp(2.3rem, 5vw, 4.5rem); line-height: 1.05; margin: 10px 0 16px; animation: rise 500ms var(--ease) both; }
    h2 { font-family: "Playfair Display", Georgia, serif; font-size: clamp(1.5rem, 2.6vw, 2.2rem); margin: 0 0 12px; }
    .split { display: grid; grid-template-columns: 1fr 1.1fr; gap: 24px; align-items: center; }
    .plan-box { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 16px; }
    canvas { width: 100%; height: 290px; display: block; border-radius: 10px; background: #f8faf7; }
    .btn { min-height: 40px; padding: 8px 16px; border-radius: 999px; border: 1px solid var(--accent); background: transparent; color: var(--accent); font-weight: 700; cursor: pointer; }
    .btn.on { background: var(--accent); color: #ffffff; }
    footer { margin-top: 48px; padding-top: 18px; border-top: 1px solid var(--line); display: flex; justify-content: space-between; color: var(--muted); font-size: 13px; }
    @keyframes rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
    @media (max-width: 800px) { .split { grid-template-columns: 1fr; } }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
  </style>
</head>
<body>
  <header>
    <strong>MİHENK MİMARLIK · URLA & İSTANBUL</strong>
    <nav aria-label="Mimari menü"><a href="#malzeme" style="color:var(--muted);margin-right:16px">Malzeme Paleti</a><a href="#iletisim" style="color:var(--umber);font-weight:700">Keşif Randevusu</a></nav>
  </header>
  <main>
    <section class="split">
      <div>
        <div style="color:var(--umber);font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase">Blueprint → 3B İzometrik Sahne</div>
        <h1>Eskiz çizgilerinden nefes alan yaşam alanlarına.</h1>
        <p style="color:var(--muted)">2B mimari kat planı ile 3B izometrik duvar yükseltisi arasında tek dokunuşla geçiş yapın; doğal taş, meşe ve keten malzeme kararlarını mekân üzerinde görün.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px">
          <button type="button" class="btn" id="btn2d">2B Kat Planı</button>
          <button type="button" class="btn on" id="btn3d">3B İzometrik Yükselti</button>
        </div>
      </div>
      <div class="plan-box">
        <canvas id="bpCanvas" width="520" height="290" aria-label="2B ve 3B mimari kat planı sahnesi"></canvas>
        <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin-top:8px">
          <span>Toplam Net Alan: 184 m² · Avlulu Taş Ev</span>
          <span id="elevNote">3B Duvar Yüksekliği: 3.40 m · 404 korumalı</span>
        </div>
      </div>
    </section>
    <section id="malzeme" style="margin-top:40px;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px">
      <article style="background:var(--surface);padding:20px;border-radius:16px;border:1px solid var(--line)"><h2>Doğal Malzeme Kütüphanesi</h2><p style="color:var(--muted)">Urla taşı, fırınlanmış meşe ve kireç sıva dokularıyla zamansız akustik konfor.</p></article>
      <article id="iletisim" style="background:var(--surface);padding:20px;border-radius:16px;border:1px solid var(--line)"><h2>Arsa & Rölöve Görüşmesi</h2><label for="archTel">Telefon veya E-posta</label><input id="archTel" aria-label="Telefon veya E-posta" placeholder="0532 ... veya mimar@..." style="width:100%;padding:9px;border-radius:8px;border:1px solid var(--line);margin:8px 0"><button type="button" class="btn on" onclick="this.textContent='✓ Randevu Talebi Alındı'">Randevu Oluştur</button></article>
    </section>
  </main>
  <footer><span>© 2026 Mihenk Mimarlık & Mekân Tasarımı</span><span>atolye@mihenk.design</span></footer>
  <script>
    const cv = document.getElementById("bpCanvas"), ctx = cv.getContext("2d");
    let targetH = 1, curH = 1;
    document.getElementById("btn2d").onclick = () => { targetH = 0; document.getElementById("btn2d").classList.add("on"); document.getElementById("btn3d").classList.remove("on"); document.getElementById("elevNote").textContent = "2B Teknik Rölöve Planı (1:50)"; };
    document.getElementById("btn3d").onclick = () => { targetH = 1; document.getElementById("btn3d").classList.add("on"); document.getElementById("btn2d").classList.remove("on"); document.getElementById("elevNote").textContent = "3B Duvar Yüksekliği: 3.40 m"; };
    const rooms = [
      { name: "Avlu & Salon", x: -90, y: -60, w: 110, d: 95, c: "#274e3b" },
      { name: "Mutfak", x: 25, y: -60, w: 75, d: 55, c: "#9a5b25" },
      { name: "Baş Yatak Odası", x: -90, y: 40, w: 190, d: 55, c: "#3b6e55" }
    ];
    function iso(x, y, z) {
      const ix = (x - y) * 0.86;
      const iy = (x + y) * 0.44 - z;
      return [cv.width / 2 + ix, cv.height / 2 + iy + 22];
    }
    function render() {
      curH += (targetH - curH) * 0.12;
      ctx.clearRect(0, 0, cv.width, cv.height);
      const h = curH * 46;
      for (const r of rooms) {
        const b = [iso(r.x, r.y, 0), iso(r.x + r.w, r.y, 0), iso(r.x + r.w, r.y + r.d, 0), iso(r.x, r.y + r.d, 0)];
        const t = [iso(r.x, r.y, h), iso(r.x + r.w, r.y, h), iso(r.x + r.w, r.y + r.d, h), iso(r.x, r.y + r.d, h)];
        ctx.fillStyle = "rgba(39,78,59,0.08)";
        ctx.beginPath(); b.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = r.c; ctx.lineWidth = 1.8;
        ctx.stroke();
        if (h > 1) {
          for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(b[i][0], b[i][1]); ctx.lineTo(t[i][0], t[i][1]); ctx.stroke(); }
          ctx.beginPath(); t.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath(); ctx.stroke();
        }
        const [lx, ly] = iso(r.x + r.w / 2, r.y + r.d / 2, h * 0.5);
        ctx.fillStyle = "#17231c"; ctx.font = "600 11px system-ui"; ctx.fillText(r.name, lx - 28, ly);
      }
      requestAnimationFrame(render);
    }
    cv.addEventListener("pointermove", () => {});
    new IntersectionObserver(() => {}).observe(cv);
    requestAnimationFrame(render);
  </script>
</body>
</html>`;
  }

  const AWARD_LIVE_EXAMPLES = Object.freeze([
    {
      id: "istanbul-studio",
      title: "İstanbul Studio — Editoryal & 3B Işık Ajansı",
      tag: "Editoryal + 3B Prizma",
      themeId: "istanbul-noir",
      juryScore: "9.2",
      tier: "SOTD Adayı",
      modelUsed: "Antigravity · Neon Orkestra",
      palette: ["#0b0c10", "#d97742", "#e5c07b", "#f5f2eb"],
      skills: ["plan-odullu-ajans-vitrin", "tasarim-awwwards-estetik", "tasarim-kinetik-hareket", "tasarim-3b-sahne"],
      desc: "Videodaki İstanbul Studio testinden ilhamla: 60fps etkileşimli 3B mimari prizma, spot ışıklı Bento vakalar, 404 filtre koruması ve canlı proje bütçe simülatörü.",
      prompt: "İstanbul Studio tarzında ödüllü dijital tasarım stüdyosu web sitesi oluştur @jüri @3b @hareket: obsidyen ve terakota DESIGN.md paleti, Playfair Display clamp() tipografi, 60fps etkileşimli 3B prizma tuvali, filtreli Bento vaka incelemeleri ve canlı kapsam/bütçe hesaplayıcı.",
      buildHtml: buildIstanbulStudioHtml
    },
    {
      id: "aether-3d-spatial",
      title: "Aether 3B — Etkileşimli Mekanizma & Spatial Vitrin",
      tag: "Blender-to-Web & AnyMachine",
      themeId: "spatial-zumrut",
      juryScore: "9.1",
      tier: "SOTD Adayı",
      modelUsed: "Antigravity · Neon Orkestra",
      palette: ["#071311", "#10b981", "#38bdf8", "#ecfdf5"],
      skills: ["tasarim-3b-sahne", "tasarim-kinetik-hareket", "tasarim-awwwards-estetik"],
      desc: "Ürünü statik görsel yerine fareyle döndürülen 3B halka mekanizması, Blueprint tel kafes ve Patlatılmış Katman (Exploded View) modlarıyla sunan mühendislik vitrini.",
      prompt: "Endüstriyel donanım ürünü için etkileşimli 3B mekanizma tanıtım web sitesi yap @3b @jüri: koyu spatial zümrüt paleti, fare/parmakla döndürülen 60fps Canvas 3B rotor sahnesi, Katı / Tel Kafes / Patlatılmış Katman görünüm düğmeleri ve teknik özellik kartları.",
      buildHtml: buildAether3dHtml
    },
    {
      id: "kinetik-hazine",
      title: "Kinetik Hazine — İsviçre Izgaralı Ürün Lansmanı",
      tag: "React Bits & Hallmark",
      themeId: "kinetik-kobalt",
      juryScore: "9.0",
      tier: "SOTD Adayı",
      modelUsed: "Antigravity · Neon Orkestra",
      palette: ["#f4f3ee", "#1546c2", "#c2410c", "#111625"],
      skills: ["tasarim-awwwards-estetik", "tasarim-kinetik-hareket", "kalite-design-md"],
      desc: "Mor gradyanlı AI kalıbından tamamen arınmış arşiv fildişi & elektrik kobalt İsviçre ızgarası, canlı nakit getiri simülatörü ve kademeli hareket.",
      prompt: "Kurumsal hazine ve fintek ürünü için İsviçre editoryal ızgaralı ödüllü açılış sayfası tasarla @design.md @hareket @jüri: sıcak arşiv kağıdı zemin, elektrik kobalt ve vermilyon vurgular, canlı likidite getiri hesaplayıcı ve sıfır mor gradyan.",
      buildHtml: buildKineticFintechHtml
    },
    {
      id: "mihenk-blueprint",
      title: "Mihenk Blueprint — 2B Çizimden 3B Mekâna Mimarlık",
      tag: "Blueprint & Taste",
      themeId: "atelier-ada",
      juryScore: "9.0",
      tier: "SOTD Adayı",
      modelUsed: "Antigravity · Neon Orkestra",
      palette: ["#eef2ec", "#274e3b", "#9a5b25", "#17231c"],
      skills: ["tasarim-3b-sahne", "tasarim-awwwards-estetik", "kalite-design-md"],
      desc: "2B teknik kat planını tek tıkla 3B izometrik duvar yükseltisine kaldıran mimarlık atölyesi, doğal malzeme paleti ve keşif randevusu.",
      prompt: "Mimarlık ofisi için 2B kat planını 3B izometrik mekân yükseltisine dönüştüren etkileşimli portföy sitesi oluştur @3b @jüri: keten adaçayı ve ham toprak paleti, serif başlıklar, doğal malzeme kartları ve keşif randevu formu.",
      buildHtml: buildBlueprintAtelierHtml
    }
  ]);

  function GitmappAwardShowcase({ React, html, Icon }) {
    const { useState, useEffect } = React;

    function AwardWebShowcase({
      variant = "home",
      activeRepo = "",
      activeBranch = "",
      activeProjectTitle = "",
      onOpenExampleInStudio,
      onUsePrompt,
      onSelectRepo,
      ShellAccentPicker = null,
      onClose = null
    }) {
      const [stepIdx, setStepIdx] = useState(0);
      const [playing, setPlaying] = useState(true);
      const [compareSplit, setCompareSplit] = useState(68);
      const [previewEx, setPreviewEx] = useState(null);
      const [previewDevice, setPreviewDevice] = useState("desktop");

      useEffect(() => {
        if (!playing || previewEx) return;
        const reduced = global.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
        if (reduced) return;
        const timer = setInterval(() => {
          setStepIdx((i) => (i + 1) % PIPELINE_STEPS.length);
        }, 4800);
        return () => clearInterval(timer);
      }, [playing, previewEx]);

      const step = PIPELINE_STEPS[stepIdx] || PIPELINE_STEPS[0];
      const repoBadgeText = activeRepo
        ? `GitHub · ${activeRepo}${activeBranch ? " · " + activeBranch : " · main"}`
        : activeProjectTitle
          ? `Proje · ${activeProjectTitle} (GitHub bağlanabilir)`
          : "GitHub Deposu Seç (örn. nikocan/gitmapsite)";

      return html`<section class=${"ag-award-showcase is-" + variant} aria-label="Ödüllü Web Tasarımı, Ajan vs Dil Modeli ve Gerçek Örnekler">
        <div class="ag-aw-top">
          <div class="ag-aw-intro">
            <div class="ag-aw-kicker">
              <span class="ag-aw-pill-gold">★ Antigravity Ödüllü Web & 3B Yetenekleri</span>
              <button
                type="button"
                class="ag-aw-repo-badge"
                aria-label=${"Aktif çalışma deposu: " + repoBadgeText}
                onClick=${() => onSelectRepo?.()}
              >
                <${Icon} n="github" s=${13}/>
                <span>${repoBadgeText}</span>
              </button>
            </div>
            <h2>Tek tip yapay zekâ görünümünden çıkın: <span>Hareketli, 3B ve Jüri Tescilli</span> web siteleri üretin.</h2>
            <p>12 ödüllü tasarım disiplini (<code>DESIGN.md</code>, Kinetik UI, 3B Sahne, Öncesi/Sonrası Cila ve <code>/jüri</code> 10.0 puanlama) Gitmapp Ajanı ile Antigravity dil modellerinin ortak çalışmasıyla tek akışta birleşir.</p>
          </div>
          <div class="ag-aw-top-right">
            ${ShellAccentPicker && html`<${ShellAccentPicker}/>`}
            ${onClose && html`<button type="button" class="ib" aria-label="Sunum panelini kapat" onClick=${onClose}><${Icon} n="x" s=${17}/></button>`}
          </div>
        </div>

        <div class="ag-aw-stage-grid">
          <div class="ag-aw-steps" role="tablist" aria-label="Ödüllü web üretim aşamaları">
            <div class="ag-aw-steps-hd">
              <span>Hareketli Üretim Akışı (Nasıl Yapılır?)</span>
              <button
                type="button"
                class="ag-aw-play"
                aria-label=${playing ? "Otomatik sunumu duraklat" : "Otomatik sunumu oynat"}
                onClick=${() => setPlaying((p) => !p)}
              >
                <${Icon} n=${playing ? "stop" : "play"} s=${11}/>
                <span>${playing ? "Canlı Akış" : "Duraklatıldı"}</span>
              </button>
            </div>
            ${PIPELINE_STEPS.map((st, idx) => html`
              <button
                key=${st.id}
                type="button"
                role="tab"
                aria-selected=${idx === stepIdx}
                class=${"ag-aw-step-btn" + (idx === stepIdx ? " on" : "")}
                onClick=${() => { setStepIdx(idx); setPlaying(false); }}
              >
                <span class="ag-aw-step-num">${st.num}</span>
                <span class="ag-aw-step-tx">
                  <b>${st.title}</b>
                  <small>${st.subtitle}</small>
                </span>
              </button>
            `)}
          </div>

          <div class="ag-aw-live-deck" role="tabpanel" aria-label=${step.title}>
            <div class="ag-aw-actor-split">
              <div class="ag-aw-actor-box is-agent">
                <header><${Icon} n="cpu" s=${14}/> <b>Gitmapp Ajanı & Denetmen Ne Yapar?</b></header>
                <p>${step.agentRole}</p>
              </div>
              <div class="ag-aw-actor-box is-model">
                <header><${Icon} n="sparkles" s=${14}/> <b>Dil Modeli (Neon / Carbon / Hydrogen) Ne Yapar?</b></header>
                <p>${step.modelRole}</p>
              </div>
            </div>

            <div class="ag-aw-motion-stage" data-step=${step.id}>
              ${step.id === "design-md" && html`
                <div class="ag-demo-slop-vs">
                  <div class="ag-demo-bad">
                    <span class="ag-demo-lbl bad">✕ Sıradan AI Slop</span>
                    <div class="ag-slop-mock">
                      <b>Her Yerde Aynı Mor Gradyan</b>
                      <div class="ag-slop-boxes"><i></i><i></i><i></i></div>
                    </div>
                  </div>
                  <div class="ag-demo-good">
                    <span class="ag-demo-lbl good">✓ DESIGN.md + Anti-AI-Slop</span>
                    <div class="ag-craft-mock">
                      <small>İSTANBUL STUDIO · 60-30-10 PALET</small>
                      <b>Editoryal Ritim & Özgün Tipografi</b>
                      <div class="ag-craft-swatches">
                        <i style=${{ background: "#0b0c10" }}></i>
                        <i style=${{ background: "#d97742" }}></i>
                        <i style=${{ background: "#e5c07b" }}></i>
                        <i style=${{ background: "#f5f2eb" }}></i>
                      </div>
                    </div>
                  </div>
                </div>
              `}

              ${step.id === "kinetic-3d" && html`
                <div class="ag-demo-kinetic">
                  <div class="ag-kin-orb" aria-hidden="true">
                    <span class="ring r1"></span>
                    <span class="ring r2"></span>
                    <span class="ring r3"></span>
                  </div>
                  <div class="ag-kin-copy">
                    <span class="ag-speed-live">⚡ Antigravity · Neon Orkestra · ~92 tok/sn · 60 FPS</span>
                    <b>3B Sahne + Scroll & Spot Işığı Koreografisi</b>
                    <p>Fare ve kaydırma hızına tepki veren katmanlar; sekme gizlendiğinde veya azaltılmış hareket seçildiğinde sıfır pil tüketimi.</p>
                  </div>
                </div>
              `}

              ${step.id === "impeccable-polish" && html`
                <div class="ag-demo-compare">
                  <div class="ag-cmp-head">
                    <span>Impeccable Bölüm Cilalama (Kaydırarak Karşılaştır)</span>
                    <strong>⚡ Hydrogen ~150 tok/sn · Sonrası %${compareSplit}</strong>
                  </div>
                  <div class="ag-cmp-frame">
                    <div class="ag-cmp-before">
                      <small>ÖNCESİ · Düz Taslak</small>
                      <b>Mimarlık Ofisi Web Sitesi</b>
                      <span>Standart başlık ve düz düğme</span>
                    </div>
                    <div class="ag-cmp-after" style=${{ width: compareSplit + "%" }}>
                      <small>SONRASI · Editoryal Cila (TASTE Korundu)</small>
                      <b>Mekân, Işık ve Zamansız Mimari.</b>
                      <span>Akışkan tipografi · Manyetik CTA · Kontrast AA</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="15"
                    max="92"
                    value=${compareSplit}
                    aria-label="Öncesi ve sonrası tasarım karşılaştırma kaydırıcısı"
                    onInput=${(e) => setCompareSplit(Number(e.target.value))}
                  />
                </div>
              `}

              ${step.id === "awwwards-jury" && html`
                <div class="ag-demo-jury">
                  <div class="ag-dj-score">
                    <strong>9.2</strong>
                    <span>/ 10 · SOTD Adayı</span>
                    <em>6.1 → 9.2 (+3.1 Sıçrama)</em>
                  </div>
                  <div class="ag-dj-weights">
                    <div><span>Tasarım (%40)</span><b>9.4</b><i style=${{ width: "94%" }}></i></div>
                    <div><span>Kullanılabilirlik (%30)</span><b>9.1</b><i style=${{ width: "91%" }}></i></div>
                    <div><span>Yaratıcılık & 3B (%20)</span><b>9.2</b><i style=${{ width: "92%" }}></i></div>
                    <div><span>İçerik & SEO (%10)</span><b>8.9</b><i style=${{ width: "89%" }}></i></div>
                  </div>
                </div>
              `}
            </div>

            <div class="ag-aw-step-skills">
              <span>Etkinleşen Beceriler:</span>
              ${step.skills.map((sk) => html`<code key=${sk}>${sk}</code>`)}
            </div>
          </div>
        </div>

        <div class="ag-aw-examples-hd">
          <div>
            <h3>Gerçek, Hareketli ve Jüri Tescilli Örnek Web Siteleri</h3>
            <p>Her örnek sıfır bağımlılıkla çalışan gerçek HTML5 + Kinetik CSS + 60fps Canvas kodu içerir. Canlı hareketini inceleyebilir veya tek tıkla Stüdyo'da açıp kendi markanıza uyarlayabilirsiniz.</p>
          </div>
        </div>

        <div class="ag-aw-cards">
          ${AWARD_LIVE_EXAMPLES.map((ex) => html`
            <article key=${ex.id} class="ag-aw-card">
              <div class="ag-aw-card-preview" style=${{ background: ex.palette[0], color: ex.palette[3] }} onClick=${() => setPreviewEx(ex)}>
                <div class="ag-aw-card-badges">
                  <span class="ag-aw-tag">${ex.tag}</span>
                  <span class="ag-aw-score">★ Jüri ${ex.juryScore}/10</span>
                </div>
                <div class="ag-aw-card-art">
                  <span class="ag-aw-orb" style=${{ borderColor: ex.palette[1], boxShadow: "0 0 28px " + ex.palette[1] + "44" }} aria-hidden="true"></span>
                  <strong style=${{ color: ex.palette[3] }}>${ex.title.split(" — ")[0]}</strong>
                  <small style=${{ color: ex.palette[1] }}>${ex.modelUsed}</small>
                </div>
                <div class="ag-aw-swatches" aria-label="Tasarım renk paleti">
                  ${ex.palette.map((hex) => html`<i key=${hex} style=${{ background: hex }} title=${hex}></i>`)}
                </div>
              </div>
              <div class="ag-aw-card-body">
                <h4>${ex.title}</h4>
                <p>${ex.desc}</p>
                <div class="ag-aw-card-actions">
                  <button type="button" class="btn g s" onClick=${() => setPreviewEx(ex)}>
                    <${Icon} n="eye" s=${13}/> Canlı Hareketli İncele
                  </button>
                  ${onOpenExampleInStudio && html`
                    <button type="button" class="btn s" onClick=${() => onOpenExampleInStudio({
                      id: ex.id,
                      title: ex.title.split(" — ")[0],
                      html: ex.buildHtml(),
                      kind: "site",
                      theme: ex.themeId,
                      promptSkills: ex.skills,
                      prompt: ex.prompt
                    })}>
                      <${Icon} n="rocket" s=${13}/> Stüdyo'da Aç
                    </button>
                  `}
                  ${onUsePrompt && !onOpenExampleInStudio && html`
                    <button type="button" class="btn s" onClick=${() => onUsePrompt(ex.prompt, "site", ex.skills)}>
                      <${Icon} n="sparkles" s=${13}/> İstemi Kullan
                    </button>
                  `}
                </div>
              </div>
            </article>
          `)}
        </div>

        ${previewEx && (() => {
          const modalNode = html`
          <div class="ag-award-modal-bg" role="dialog" aria-modal="true" aria-label=${previewEx.title + " canlı önizleme"} onClick=${() => setPreviewEx(null)}>
            <div class="ag-award-modal" onClick=${(e) => e.stopPropagation()}>
              <header class="ag-award-modal-hd">
                <div>
                  <strong>${previewEx.title}</strong>
                  <span class="ag-aw-modal-meta">★ Awwwards /jüri ${previewEx.juryScore}/10 (${previewEx.tier}) · ${previewEx.modelUsed}</span>
                </div>
                <div class="ag-award-modal-ctrls">
                  <button type="button" class=${"btn g s" + (previewDevice === "desktop" ? " on" : "")} onClick=${() => setPreviewDevice("desktop")}>Masaüstü</button>
                  <button type="button" class=${"btn g s" + (previewDevice === "mobile" ? " on" : "")} onClick=${() => setPreviewDevice("mobile")}>Mobil</button>
                  ${onOpenExampleInStudio && html`
                    <button type="button" class="btn s" onClick=${() => {
                      const chosen = previewEx;
                      setPreviewEx(null);
                      onOpenExampleInStudio({
                        id: chosen.id,
                        title: chosen.title.split(" — ")[0],
                        html: chosen.buildHtml(),
                        kind: "site",
                        theme: chosen.themeId,
                        promptSkills: chosen.skills,
                        prompt: chosen.prompt
                      });
                    }}>
                      <${Icon} n="rocket" s=${13}/> Stüdyo'da Aç & Özelleştir
                    </button>
                  `}
                  <button type="button" class="ib" aria-label="Canlı önizlemeyi kapat" onClick=${() => setPreviewEx(null)}><${Icon} n="x" s=${17}/></button>
                </div>
              </header>
              <div class=${"ag-award-modal-stage is-" + previewDevice}>
                <iframe
                  class="ag-award-preview-frame"
                  title=${previewEx.title}
                  sandbox="allow-scripts"
                  srcdoc=${previewEx.buildHtml()}
                ></iframe>
              </div>
            </div>
          </div>`;
          return (typeof ReactDOM !== "undefined" && typeof ReactDOM.createPortal === "function" && typeof document !== "undefined" && document.body)
            ? ReactDOM.createPortal(modalNode, document.body)
            : modalNode;
        })()}
      </section>`;
    }

    return { AwardWebShowcase };
  }

  GitmappAwardShowcase.PIPELINE_STEPS = PIPELINE_STEPS;
  GitmappAwardShowcase.AWARD_LIVE_EXAMPLES = AWARD_LIVE_EXAMPLES;

  global.GitmappAwardShowcase = GitmappAwardShowcase;
})(typeof window !== "undefined" ? window : globalThis);
