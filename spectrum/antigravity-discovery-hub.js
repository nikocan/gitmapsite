// Gitmapp v6.89.2 — UI/UX Gelişmiş Uygulama Keşfet Vitrini & 10 Açık Kaynak Repo Beceri Laboratuvarı
// (SignuDoc, Perspective, pstack Poteto-Mode, AgentScope, Appwrite, OLake, PentAGI, OpenSandbox, MyGo, Arnis)
// Dış bağımlılık yok; React 18 + htm ile tarayıcıda ve Node VM kabul testlerinde çalışır.
(function (global) {
  "use strict";

  const DISCOVERY_CATEGORIES = Object.freeze([
    { id: "all", label: "Tümü (11)" },
    { id: "saas", label: "İş & E-İmza SaaS" },
    { id: "data", label: "Canlı Veri & Pivot BI" },
    { id: "agents", label: "AI Ajan & pstack" },
    { id: "cloud", label: "BaaS, Güvenlik & Sandbox" },
    { id: "spatial", label: "3B Harita & Yerel UI" }
  ]);

  const POTETO_CLIENT_MODES = Object.freeze([
    {
      id: "statechart-architect",
      label: "Statechart Mimari",
      tag: "/poteto mimari",
      principle: "principle-model-the-domain · principle-experience-first",
      steps: "Durum makinesini (Statechart) kur → Ana UI/UX akışı ve filtreleri bağla → Değişmezleri (invariant) doğrula"
    },
    {
      id: "how-why-root-cause",
      label: "How + Why Kök Neden",
      tag: "/poteto hata",
      principle: "principle-fix-root-causes · principle-prove-it-works",
      steps: "Bozuk geçişi izole et → Etki yarıçapını (Blast Radius) koru → Self-test ile kanıtla"
    },
    {
      id: "deslop-ux-sharpen",
      label: "Deslop Yalın UI/UX",
      tag: "/poteto yalinlastir",
      principle: "principle-subtract-before-you-add · principle-minimize-reader-load",
      steps: "Görsel gürültüyü çıkar → Birincil eylemi ve tipografiyi parlat → WCAG AA kontrastı doğrula"
    },
    {
      id: "formal-invariant-verify",
      label: "Değişmez & Güvenlik",
      tag: "/poteto dogrula",
      principle: "principle-boundary-discipline · create-formal-verification-skill",
      steps: "Kritik iş kuralını kilitle → Çift tıklama/yarış durumunu önle → Denetmen onayıyla mühürle"
    }
  ]);

  // ---------- 10 Gerçek Etkileşimli HTML5 Uygulama Üreticisi ----------

  function buildSignuDocHtml() {
    return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>SignuDoc — E-İmza & PAdES Denetim Stüdyosu</title>
  <style>
    :root { --bg:#0b101b; --sf:#131b2e; --sf2:#1a2540; --ink:#f1f5f9; --mut:#94a3b8; --acc:#10b981; --line:rgba(148,163,184,.18); }
    * { box-sizing:border-box; }
    body { margin:0; font-family:Inter,system-ui,sans-serif; background:var(--bg); color:var(--ink); }
    header { display:flex; justify-content:space-between; align-items:center; padding:14px 22px; border-bottom:1px solid var(--line); background:var(--sf); flex-wrap:wrap; gap:10px; }
    .pill { padding:4px 10px; border-radius:999px; font-size:12px; font-weight:700; background:rgba(16,185,129,.16); color:#34d399; }
    main { max-width:1120px; margin:0 auto; padding:20px; display:grid; grid-template-columns:1.35fr .85fr; gap:18px; }
    .doc { background:#f8fafc; color:#0f172a; border-radius:14px; padding:26px; min-height:420px; position:relative; cursor:crosshair; border:2px solid #cbd5e1; user-select:none; }
    .doc.sealed { cursor:default; border-color:#10b981; }
    .doc h2 { margin:0 0 8px; font-size:19px; }
    .doc p { font-size:13.5px; line-height:1.6; color:#334155; }
    .field-tag { position:absolute; transform:translate(-50%,-50%); padding:6px 11px; border-radius:8px; font-size:11.5px; font-weight:700; background:#ecfdf5; color:#065f46; border:1.5px dashed #10b981; box-shadow:0 4px 12px rgba(0,0,0,.1); }
    .panel { background:var(--sf); border:1px solid var(--line); border-radius:16px; padding:16px; display:flex; flex-direction:column; gap:12px; }
    button, input, select { min-height:38px; border-radius:10px; border:1px solid var(--line); background:var(--sf2); color:var(--ink); padding:0 12px; font-size:13px; }
    button { cursor:pointer; font-weight:600; }
    button.pri { background:var(--acc); color:#042f2e; border-color:transparent; font-weight:700; }
    canvas { width:100%; height:110px; background:#090d16; border-radius:10px; border:1px solid var(--line); touch-action:none; cursor:pen; }
    .audit { font-family:ui-monospace,monospace; font-size:11.5px; background:#090d16; padding:10px; border-radius:10px; border:1px solid var(--line); max-height:150px; overflow:auto; color:#a7f3d0; }
    @media(max-width:800px){ main{grid-template-columns:1fr;} }
  </style>
</head>
<body>
  <header>
    <div><strong>SignuDoc · PAdES E-İmza Stüdyosu</strong> <span class="pill" id="docState">Taslak · Alan Yerleştir</span></div>
    <div style="display:flex;gap:8px">
      <select id="fieldKind" aria-label="Yerleştirilecek alan türü">
        <option value="İmza Alanı">✍ İmza Alanı</option>
        <option value="Tarih Damgası">📅 Tarih Damgası</option>
        <option value="Kurum Kaşesi">🏛 Kurum Kaşesi</option>
      </select>
      <button type="button" id="sealBtn" class="pri">Belgeyi Mühürle (SHA-256)</button>
    </div>
  </header>
  <main>
    <section class="doc" id="docCanvas" aria-label="Sözleşme belgesi tuvali — alan yerleştirmek için tıklayın">
      <h2>YAZILIM GELİŞTİRME VE GİZLİLİK SÖZLEŞMESİ (#2026-049)</h2>
      <p><strong>Taraflar:</strong> Gitmapp Teknoloji A.Ş. ile Müşteri Kurum arasında kurumsal uygulama teslimi, kaynak kod devri ve KVKK veri güvenliği hükümlerini düzenler.</p>
      <p><strong>Madde 1 — Kapsam:</strong> Teslim edilen tüm modüller denetim izi (audit trail) ve rol tabanlı erişim kontrolüyle çalışır.</p>
      <p><strong>Madde 2 — Değişmezlik:</strong> Mühürlenen kopya PAdES hash zinciriyle kilitlenir ve doğrulama koduyla herkesçe teyit edilebilir.</p>
      <p style="margin-top:34px;color:#64748b;font-size:12px">💡 Belge üzerinde istediğiniz noktaya tıklayarak İmza, Tarih veya Kaşe alanı yerleştirin.</p>
      <div id="fieldsLayer"></div>
    </section>
    <aside class="panel">
      <div>
        <label for="signerName" style="font-size:12px;color:var(--mut)">İmzalayan Ad Soyad</label>
        <input id="signerName" aria-label="İmzalayan Ad Soyad" value="Ayşe Yılmaz · Hukuk Direktörü" style="width:100%;margin-top:4px">
      </div>
      <div>
        <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--mut);margin-bottom:4px"><span>Canlı İmza Pedi (Çizin)</span><button type="button" id="clearSig" style="min-height:26px;font-size:11px">Temizle</button></div>
        <canvas id="sigPad" width="340" height="110"></canvas>
      </div>
      <div>
        <div style="font-size:12px;color:var(--mut);margin-bottom:4px">Hash Zincirli Denetim Kaydı (Audit Log)</div>
        <div class="audit" id="auditLog"></div>
      </div>
      <div style="display:flex;gap:8px">
        <input id="verifyInput" aria-label="Mühür doğrulama kodu" placeholder="Mühür kodunu doğrula…" style="flex:1">
        <button type="button" id="verifyBtn">Doğrula</button>
      </div>
      <div id="verifyOut" style="font-size:12px;color:#38bdf8" role="status"></div>
    </aside>
  </main>
  <script>
    const state = { sealed: false, sealCode: "", fields: [{ kind: "İmza Alanı", x: 28, y: 78 }, { kind: "Tarih Damgası", x: 74, y: 78 }], logs: [] };
    function simpleHash(str) {
      let h = 2166136261;
      for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
      return "SHA256-" + (h >>> 0).toString(16).toUpperCase().padStart(8, "0");
    }
    function addLog(ev) {
      const prev = state.logs.length ? state.logs[state.logs.length - 1].hash : "GENESIS-00000000";
      const hash = simpleHash(prev + "|" + ev + "|" + state.logs.length);
      state.logs.push({ ev, hash, at: new Date().toLocaleTimeString("tr-TR") });
      document.getElementById("auditLog").innerHTML = state.logs.map((l, i) => (i + 1) + ". [" + l.at + "] " + l.ev + "<br>↳ " + l.hash).join("<hr style='border:0;border-top:1px solid rgba(255,255,255,.08)'>");
    }
    function renderFields() {
      const signer = document.getElementById("signerName").value || "İmzacı";
      document.getElementById("fieldsLayer").innerHTML = state.fields.map((f) =>
        '<div class="field-tag" style="left:' + f.x + '%;top:' + f.y + '%">' + (state.sealed ? "✓ " : "") + f.kind + " · " + signer.split("·")[0].trim() + "</div>"
      ).join("");
    }
    document.getElementById("docCanvas").addEventListener("click", (e) => {
      if (state.sealed) return;
      const r = e.currentTarget.getBoundingClientRect();
      const x = Math.round(((e.clientX - r.left) / r.width) * 100);
      const y = Math.round(((e.clientY - r.top) / r.height) * 100);
      const kind = document.getElementById("fieldKind").value;
      state.fields.push({ kind, x, y });
      addLog(kind + " yerleştirildi (" + x + "%," + y + "%)");
      renderFields();
    });
    const cv = document.getElementById("sigPad"), ctx = cv.getContext("2d");
    let drawing = false, inked = true;
    ctx.strokeStyle = "#34d399"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(35, 72); ctx.bezierCurveTo(95, 22, 165, 92, 265, 44); ctx.stroke();
    cv.addEventListener("pointerdown", (e) => { if (state.sealed) return; drawing = true; inked = true; const r = cv.getBoundingClientRect(); ctx.beginPath(); ctx.moveTo(e.clientX - r.left, e.clientY - r.top); });
    cv.addEventListener("pointermove", (e) => { if (!drawing || state.sealed) return; const r = cv.getBoundingClientRect(); ctx.lineTo(e.clientX - r.left, e.clientY - r.top); ctx.stroke(); });
    window.addEventListener("pointerup", () => { drawing = false; });
    document.getElementById("clearSig").addEventListener("click", () => { if (state.sealed) return; ctx.clearRect(0, 0, cv.width, cv.height); inked = false; addLog("İmza pedi temizlendi"); });
    document.getElementById("sealBtn").addEventListener("click", () => {
      if (state.sealed) return;
      if (!state.fields.length || !inked) { document.getElementById("verifyOut").textContent = "Önce en az 1 alan ve imza çizimi ekleyin."; return; }
      state.sealed = true;
      document.getElementById("docCanvas").classList.add("sealed");
      addLog("PAdES Mühürlendi · İmzacı: " + document.getElementById("signerName").value);
      state.sealCode = state.logs[state.logs.length - 1].hash;
      document.getElementById("docState").textContent = "✓ Mühürlü · " + state.sealCode;
      document.getElementById("verifyInput").value = state.sealCode;
      localStorage.setItem("signudoc:v1", JSON.stringify(state));
      renderFields();
    });
    document.getElementById("verifyBtn").addEventListener("click", () => {
      const code = document.getElementById("verifyInput").value.trim();
      document.getElementById("verifyOut").textContent = (code && code === state.sealCode)
        ? "✓ Geçerli PAdES Mührü doğrulandı (" + state.fields.length + " alan, bozulmamış hash zinciri)."
        : "⚠ Bu mühür kodu aktif belgeyle eşleşmiyor.";
    });
    addLog("Belge #2026-049 oluşturuldu");
    renderFields();
  </script>
</body>
</html>`;
  }

  function buildPerspectivePivotHtml() {
    return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Perspective — Canlı Akan Veri, Pivot & Isı Haritası</title>
  <style>
    :root { --bg:#090d16; --sf:#111827; --sf2:#1e293b; --ink:#f8fafc; --mut:#94a3b8; --acc:#38bdf8; --line:rgba(148,163,184,.18); }
    * { box-sizing:border-box; }
    body { margin:0; font-family:Inter,system-ui,sans-serif; background:var(--bg); color:var(--ink); }
    header { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; padding:12px 20px; background:var(--sf); border-bottom:1px solid var(--line); }
    .controls { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
    select, button { min-height:36px; padding:0 12px; border-radius:9px; border:1px solid var(--line); background:var(--sf2); color:var(--ink); font-size:12.5px; font-weight:600; cursor:pointer; }
    button.on { background:var(--acc); color:#082f49; border-color:transparent; }
    main { max-width:1140px; margin:0 auto; padding:18px; display:grid; gap:14px; }
    .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:10px; }
    .kpi { background:var(--sf); border:1px solid var(--line); border-radius:12px; padding:12px 14px; }
    .kpi small { color:var(--mut); font-size:11.5px; }
    .kpi strong { display:block; font-size:21px; margin-top:4px; font-variant-numeric:tabular-nums; }
    table { width:100%; border-collapse:collapse; background:var(--sf); border-radius:12px; overflow:hidden; font-variant-numeric:tabular-nums; font-size:13px; }
    th, td { padding:10px 12px; border-bottom:1px solid var(--line); text-align:left; }
    th { color:var(--mut); font-size:11.5px; text-transform:uppercase; background:rgba(255,255,255,.03); }
    td.num, th.num { text-align:right; }
    .bar-wrap { display:grid; gap:8px; background:var(--sf); padding:16px; border-radius:12px; border:1px solid var(--line); }
    .bar-row { display:grid; grid-template-columns:150px 1fr 110px; gap:10px; align-items:center; font-size:13px; }
    .bar-track { height:18px; background:var(--sf2); border-radius:6px; overflow:hidden; }
    .bar-fill { height:100%; background:linear-gradient(90deg,#0284c7,#38bdf8); border-radius:6px; transition:width 180ms ease; }
  </style>
</head>
<body>
  <header>
    <div><strong>Perspective · Canlı Veri Grid & Pivot Motoru</strong> <span id="streamBadge" style="color:#34d399;font-size:12px;margin-left:8px">● Canlı Akış</span></div>
    <div class="controls">
      <label style="font-size:12px;color:var(--mut)">Pivot Grupla:
        <select id="pivotBy" aria-label="Pivot gruplama alanı">
          <option value="region">Bölgeye Göre</option>
          <option value="product">Ürüne Göre</option>
          <option value="channel">Kanala Göre</option>
          <option value="none">Ham Akış (Grupsuz)</option>
        </select>
      </label>
      <select id="aggMode" aria-label="Özetleme fonksiyonu">
        <option value="sum">Toplam Ciro (₺)</option>
        <option value="avg">Ortalama Sepet (₺)</option>
        <option value="count">İşlem Adedi</option>
      </select>
      <button type="button" id="viewTable" class="on">Isı Tablosu</button>
      <button type="button" id="viewChart">Grafik</button>
      <button type="button" id="toggleStream">Duraklat</button>
      <button type="button" id="exportCsv">CSV İndir</button>
    </div>
  </header>
  <main>
    <section class="kpis" id="kpiRow"></section>
    <section id="gridMount"></section>
  </main>
  <script>
    const REGIONS = ["Marmara", "İç Anadolu", "Ege", "Akdeniz", "Avrupa İhracat"];
    const PRODUCTS = ["Kurumsal SaaS", "AI Ajan Paketi", "Bulut BaaS", "E-İmza Kurumsal"];
    const CHANNELS = ["Web Self-Servis", "Kurumsal Satış", "Bayi Ağı"];
    let streaming = true, view = "table", ticks = 0;
    const rows = Array.from({ length: 18 }, (_, i) => ({
      id: 1000 + i,
      region: REGIONS[i % REGIONS.length],
      product: PRODUCTS[i % PRODUCTS.length],
      channel: CHANNELS[i % CHANNELS.length],
      amount: 12000 + ((i * 7919) % 48000),
      delta: ((i % 5) - 1.5) * 4.2
    }));

    function computeGroups() {
      const by = document.getElementById("pivotBy").value;
      const agg = document.getElementById("aggMode").value;
      if (by === "none") return rows.slice(0, 12).map((r) => ({ key: "#" + r.id + " · " + r.region, sub: r.product + " (" + r.channel + ")", val: r.amount, count: 1, delta: r.delta }));
      const map = new Map();
      for (const r of rows) {
        const k = r[by];
        const cur = map.get(k) || { key: k, sum: 0, count: 0, deltaSum: 0 };
        cur.sum += r.amount; cur.count += 1; cur.deltaSum += r.delta;
        map.set(k, cur);
      }
      return [...map.values()].map((g) => ({
        key: g.key,
        sub: g.count + " canlı kayıt",
        val: agg === "sum" ? g.sum : agg === "avg" ? Math.round(g.sum / g.count) : g.count,
        count: g.count,
        delta: +(g.deltaSum / g.count).toFixed(1)
      })).sort((a, b) => b.val - a.val);
    }

    function render() {
      const groups = computeGroups();
      const total = rows.reduce((a, b) => a + b.amount, 0);
      const maxVal = Math.max(1, ...groups.map((g) => g.val));
      document.getElementById("kpiRow").innerHTML =
        '<div class="kpi"><small>Toplam Canlı Hacim</small><strong>' + total.toLocaleString("tr-TR") + ' ₺</strong></div>' +
        '<div class="kpi"><small>Aktif Kayıt / Akış</small><strong>' + rows.length + ' satır (+' + ticks + ')</strong></div>' +
        '<div class="kpi"><small>Lider Grup</small><strong>' + (groups[0]?.key || "—") + '</strong></div>';

      if (view === "chart") {
        document.getElementById("gridMount").innerHTML = '<div class="bar-wrap">' + groups.map((g) =>
          '<div class="bar-row"><strong>' + g.key + '</strong><div class="bar-track"><div class="bar-fill" style="width:' + Math.round((g.val / maxVal) * 100) + '%"></div></div><span style="text-align:right">' + g.val.toLocaleString("tr-TR") + '</span></div>'
        ).join("") + '</div>';
      } else {
        document.getElementById("gridMount").innerHTML = '<table><thead><tr><th>Grup / Kayıt</th><th>Ayrıntı</th><th class="num">Değer</th><th class="num">Değişim</th></tr></thead><tbody>' +
          groups.map((g) => {
            const heat = Math.round((g.val / maxVal) * 28);
            const col = g.delta >= 0 ? "#34d399" : "#f87171";
            return '<tr style="background:rgba(56,189,248,0.' + String(heat).padStart(2, "0") + ')"><td><strong>' + g.key + '</strong></td><td style="color:var(--mut)">' + g.sub + '</td><td class="num"><strong>' + g.val.toLocaleString("tr-TR") + '</strong></td><td class="num" style="color:' + col + '">' + (g.delta >= 0 ? "+" : "") + g.delta + '%</td></tr>';
          }).join("") + '</tbody></table>';
      }
    }

    setInterval(() => {
      if (!streaming || document.hidden) return;
      ticks++;
      const idx = ticks % rows.length;
      rows[idx].amount += Math.round((Math.random() - 0.35) * 6500);
      if (rows[idx].amount < 4000) rows[idx].amount = 8500;
      rows[idx].delta = +((Math.random() - 0.38) * 14).toFixed(1);
      render();
    }, 1100);

    document.getElementById("pivotBy").addEventListener("change", render);
    document.getElementById("aggMode").addEventListener("change", render);
    document.getElementById("viewTable").addEventListener("click", (e) => { view = "table"; e.target.classList.add("on"); document.getElementById("viewChart").classList.remove("on"); render(); });
    document.getElementById("viewChart").addEventListener("click", (e) => { view = "chart"; e.target.classList.add("on"); document.getElementById("viewTable").classList.remove("on"); render(); });
    document.getElementById("toggleStream").addEventListener("click", (e) => {
      streaming = !streaming;
      e.target.textContent = streaming ? "Duraklat" : "Akışı Başlat";
      document.getElementById("streamBadge").textContent = streaming ? "● Canlı Akış" : "⏸ Duraklatıldı";
    });
    document.getElementById("exportCsv").addEventListener("click", () => {
      const csv = "Grup,Deger,Degisim\\n" + computeGroups().map((g) => [g.key, g.val, g.delta].join(",")).join("\\n");
      const a = document.createElement("a");
      a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
      a.download = "perspective-pivot.csv";
      a.click();
    });
    render();
  </script>
</body>
</html>`;
  }

  function buildPstackPotetoHtml() {
    return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>pstack Poteto-Mode — Akış Yönlendirici & Statechart Doğrulama</title>
  <style>
    :root { --bg:#0c0a14; --sf:#161326; --sf2:#211c38; --ink:#f5f3ff; --mut:#a79ec9; --acc:#a78bfa; --ok:#34d399; --line:rgba(167,139,250,.22); }
    * { box-sizing:border-box; }
    body { margin:0; font-family:Inter,system-ui,sans-serif; background:var(--bg); color:var(--ink); }
    header { padding:14px 22px; background:var(--sf); border-bottom:1px solid var(--line); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; }
    main { max-width:1080px; margin:0 auto; padding:20px; display:grid; grid-template-columns:1fr 1fr; gap:18px; }
    .card { background:var(--sf); border:1px solid var(--line); border-radius:16px; padding:18px; display:grid; gap:12px; }
    input, button { min-height:40px; border-radius:10px; border:1px solid var(--line); background:var(--sf2); color:var(--ink); padding:0 13px; font-size:13px; }
    button { cursor:pointer; font-weight:600; }
    button.pri { background:var(--acc); color:#170f2e; border-color:transparent; font-weight:700; }
    .nodes { display:flex; gap:8px; flex-wrap:wrap; }
    .node { padding:8px 13px; border-radius:10px; border:1px solid var(--line); background:var(--sf2); font-size:12.5px; font-weight:700; }
    .node.active { background:rgba(52,211,153,.18); border-color:var(--ok); color:var(--ok); }
    .log { font-family:ui-monospace,monospace; font-size:12px; background:#08060e; padding:12px; border-radius:10px; border:1px solid var(--line); min-height:110px; color:#ddd6fe; }
    @media(max-width:780px){ main{grid-template-columns:1fr;} }
  </style>
</head>
<body>
  <header>
    <strong>pstack · Poteto-Mode Görev Yönlendirici & Statechart Doğrulayıcı</strong>
    <span style="font-size:12px;color:var(--ok)">✓ Biçimsel Değişmezler Etkin</span>
  </header>
  <main>
    <section class="card">
      <h2 style="margin:0;font-size:17px">1. Poteto-Mode Görev Sınıflandırma</h2>
      <input id="goalIn" aria-label="Geliştirme hedefi" value="Ödeme onayında çift çekim yarış durumunu önle ve durum makinesi kur">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="pri" id="routeBtn">Akışı Yönlendir</button>
        <button type="button" data-sample="Sepet ekranındaki karmaşık kartları sadeleştir (deslop)">Deslop Örneği</button>
        <button type="button" data-sample="Filtre değişince tablo neden boş kalıyor kök nedenini bul">How+Why Örneği</button>
      </div>
      <div class="log" id="routeOut"></div>
    </section>
    <section class="card">
      <h2 style="margin:0;font-size:17px">2. Canlı Statechart & Değişmez (Invariant) Simülatörü</h2>
      <div class="nodes" id="stateNodes"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" data-ev="SUBMIT">İncelemeye Gönder</button>
        <button type="button" data-ev="APPROVE">Onayla</button>
        <button type="button" data-ev="SEAL" class="pri">Mühürle (İdempotent)</button>
        <button type="button" data-ev="EDIT">Belgeyi Düzenle</button>
        <button type="button" data-ev="RESET">Sıfırla</button>
      </div>
      <div class="log" id="fsmLog"></div>
    </section>
  </main>
  <script>
    const STATES = ["TASLAK", "İNCELEMEDE", "ONAYLI", "MÜHÜRLÜ"];
    const TRANSITIONS = {
      TASLAK: { SUBMIT: "İNCELEMEDE", EDIT: "TASLAK" },
      İNCELEMEDE: { APPROVE: "ONAYLI", EDIT: "TASLAK" },
      ONAYLI: { SEAL: "MÜHÜRLÜ", EDIT: "TASLAK" },
      MÜHÜRLÜ: {}
    };
    let cur = "TASLAK";
    function renderFsm(msg) {
      document.getElementById("stateNodes").innerHTML = STATES.map((s) => '<span class="node' + (s === cur ? " active" : "") + '">' + (s === cur ? "● " : "") + s + '</span>').join("");
      document.getElementById("fsmLog").innerHTML = msg;
    }
    document.querySelectorAll("[data-ev]").forEach((b) => b.addEventListener("click", () => {
      const ev = b.dataset.ev;
      if (ev === "RESET") { cur = "TASLAK"; renderFsm("Durum makinesi TASLAK durumuna sıfırlandı."); return; }
      const next = TRANSITIONS[cur][ev];
      if (!next) {
        renderFsm("🛡 DEĞİŞMEZ KORUNDU: [" + cur + "] durumunda '" + ev + "' eylemi yasaktır! (Mühürlü veya onaysız geçiş engellendi)");
        return;
      }
      const prev = cur; cur = next;
      renderFsm("✓ Geçerli geçiş: " + prev + " → " + cur + " (" + ev + ")");
    }));
    function routeGoal() {
      const g = document.getElementById("goalIn").value.toLocaleLowerCase("tr");
      let wf = "Statechart & Mimari Kurulum (/poteto mimari)", pr = "principle-model-the-domain";
      if (/neden|bozuk|hata|boş/.test(g)) { wf = "How + Why Kök Neden (/poteto hata)"; pr = "principle-fix-root-causes"; }
      else if (/sadeleştir|deslop|kalabalık/.test(g)) { wf = "Deslop Yalınlaştırma (/poteto yalinlastir)"; pr = "principle-subtract-before-you-add"; }
      else if (/çift|yarış|ödeme|mühür|doğrula/.test(g)) { wf = "Biçimsel Değişmez Doğrulama (/poteto dogrula)"; pr = "create-formal-verification-skill"; }
      document.getElementById("routeOut").innerHTML = "<strong>Seçilen Akış:</strong> " + wf + "<br><strong>İlke:</strong> " + pr + "<br><strong>Doğrulama:</strong> Yalnız hedef etki yarıçapı (Blast Radius) güncellenir ve self-test çalışır.";
    }
    document.getElementById("routeBtn").addEventListener("click", routeGoal);
    document.querySelectorAll("[data-sample]").forEach((b) => b.addEventListener("click", () => { document.getElementById("goalIn").value = b.dataset.sample; routeGoal(); }));
    routeGoal();
    renderFsm("Hazır: Durum geçişlerini ve mühür değişmezini yukarıdaki düğmelerle sınayın.");
  </script>
</body>
</html>`;
  }

  function buildInteractiveConsoleHtml({ title, badge, accent, tabs, rowsSeed, actionLabel }) {
    const safeTabs = JSON.stringify(tabs);
    const safeRows = JSON.stringify(rowsSeed);
    return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <style>
    :root { --bg:#090d16; --sf:#111827; --sf2:#1e293b; --ink:#f1f5f9; --mut:#94a3b8; --acc:${accent}; --line:rgba(148,163,184,.18); }
    * { box-sizing:border-box; }
    body { margin:0; font-family:Inter,system-ui,sans-serif; background:var(--bg); color:var(--ink); display:flex; flex-direction:column; min-height:100vh; }
    header { display:flex; justify-content:space-between; align-items:center; padding:13px 20px; background:var(--sf); border-bottom:1px solid var(--line); flex-wrap:wrap; gap:10px; }
    .badge { padding:4px 10px; border-radius:999px; font-size:11.5px; font-weight:700; background:rgba(255,255,255,.08); color:var(--acc); }
    .layout { display:grid; grid-template-columns:220px 1fr; flex:1; }
    nav { background:var(--sf); border-right:1px solid var(--line); padding:14px; display:flex; flex-direction:column; gap:6px; }
    nav button { text-align:left; min-height:38px; padding:0 12px; border-radius:10px; border:1px solid transparent; background:transparent; color:var(--mut); font-weight:600; cursor:pointer; }
    nav button.on { background:var(--sf2); color:var(--ink); border-color:var(--acc); }
    main { padding:20px; display:grid; gap:14px; align-content:start; }
    .bar { display:flex; gap:8px; flex-wrap:wrap; }
    input, button.act { min-height:38px; border-radius:10px; border:1px solid var(--line); background:var(--sf2); color:var(--ink); padding:0 13px; font-size:13px; }
    button.act { background:var(--acc); color:#06121e; border-color:transparent; font-weight:700; cursor:pointer; white-space:nowrap; flex:none; }
    .list { display:grid; gap:9px; }
    .item { display:flex; justify-content:space-between; align-items:center; padding:12px 14px; border-radius:12px; background:var(--sf); border:1px solid var(--line); gap:10px; }
    .item > div { min-width:0; overflow-wrap:anywhere; }
    footer { padding:7px 16px; font-size:11.5px; color:var(--mut); background:var(--sf); border-top:1px solid var(--line); display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; }
    @media(max-width:740px){ .layout{grid-template-columns:1fr;grid-template-rows:auto 1fr;} nav{flex-direction:row;align-items:center;overflow-x:auto;padding:10px 12px;gap:6px;border-right:0;border-bottom:1px solid var(--line);scrollbar-width:none;} nav::-webkit-scrollbar{display:none;} nav button{flex:0 0 auto;white-space:nowrap;text-align:center;min-height:34px;height:34px;padding:0 12px;} }
  </style>
</head>
<body>
  <header>
    <div><strong>${title}</strong> <span class="badge">${badge}</span></div>
    <input id="q" type="search" aria-label="Kayıt veya komut ara (⌘K)" placeholder="Hızlı filtrele (⌘K)…">
  </header>
  <div class="layout">
    <nav id="tabsNav" aria-label="Modül sekmeleri"></nav>
    <main>
      <form class="bar" id="addForm">
        <input id="newTitle" aria-label="Yeni görev veya kayıt adı" placeholder="Yeni kayıt, adım veya komut girin…" style="flex:1" required>
        <button type="submit" class="act">${actionLabel}</button>
      </form>
      <div class="list" id="listMount"></div>
    </main>
  </div>
  <footer><span id="statusTxt">Hazır · Yerel durum aktif</span><span>⌘K Hızlı Odak · 0 Bağımlılık</span></footer>
  <script>
    const TABS = ${safeTabs};
    let activeTab = TABS[0];
    let items = ${safeRows};
    function render() {
      const q = document.getElementById("q").value.toLocaleLowerCase("tr").trim();
      document.getElementById("tabsNav").innerHTML = TABS.map((t) => '<button type="button" class="' + (t === activeTab ? "on" : "") + '" data-t="' + t + '">' + t + '</button>').join("");
      document.querySelectorAll("#tabsNav button").forEach((b) => b.addEventListener("click", () => { activeTab = b.dataset.t; render(); }));
      const shown = items.filter((x) => (x.tab === activeTab || activeTab === TABS[0]) && (!q || x.title.toLocaleLowerCase("tr").includes(q) || x.meta.toLocaleLowerCase("tr").includes(q)));
      document.getElementById("listMount").innerHTML = shown.length ? shown.map((x, idx) =>
        '<div class="item"><div><strong>' + x.title + '</strong><div style="font-size:12px;color:var(--mut);margin-top:2px">' + x.tab + ' · ' + x.meta + '</div></div><button type="button" class="act" data-idx="' + idx + '" style="min-height:32px;font-size:12px">' + x.state + '</button></div>'
      ).join("") : '<div class="item">Filtreye uygun kayıt yok.</div>';
      document.querySelectorAll("[data-idx]").forEach((b) => b.addEventListener("click", () => {
        const it = shown[Number(b.dataset.idx)];
        if (it) { it.state = it.state === "✓ Doğrulandı" ? "Çalışıyor" : "✓ Doğrulandı"; render(); }
      }));
      document.getElementById("statusTxt").textContent = "Modül: " + activeTab + " · " + shown.length + " aktif öğe";
    }
    document.getElementById("q").addEventListener("input", render);
    document.getElementById("addForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = document.getElementById("newTitle").value.trim();
      if (!val) return;
      items.unshift({ tab: activeTab, title: val, meta: "Az önce eklendi · Otomatik doğrulandı", state: "Aktif" });
      document.getElementById("newTitle").value = "";
      render();
    });
    window.addEventListener("keydown", (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); document.getElementById("q").focus(); } });
    render();
  </script>
</body>
</html>`;
  }

  function buildArnisVoxelHtml() {
    return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Arnis — Coğrafi Haritadan 3B Voxel Şehir Üretici</title>
  <style>
    :root { --bg:#07110e; --sf:#0f1f1a; --sf2:#162e26; --ink:#ecfdf5; --mut:#86efac; --acc:#10b981; --line:rgba(16,185,129,.22); }
    * { box-sizing:border-box; }
    body { margin:0; font-family:Inter,system-ui,sans-serif; background:var(--bg); color:var(--ink); }
    header { display:flex; justify-content:space-between; align-items:center; padding:13px 20px; background:var(--sf); border-bottom:1px solid var(--line); flex-wrap:wrap; gap:10px; }
    main { max-width:1120px; margin:0 auto; padding:18px; display:grid; grid-template-columns:1.35fr .85fr; gap:18px; align-items:start; }
    .stage { background:var(--sf); border:1px solid var(--line); border-radius:16px; padding:14px; }
    canvas { width:100%; height:360px; display:block; cursor:grab; border-radius:12px; background:#040b09; }
    .panel { background:var(--sf); border:1px solid var(--line); border-radius:16px; padding:16px; display:grid; gap:12px; }
    select, button { min-height:38px; border-radius:10px; border:1px solid var(--line); background:var(--sf2); color:var(--ink); padding:0 12px; font-size:13px; font-weight:600; cursor:pointer; }
    button.pri { background:var(--acc); color:#022c22; border-color:transparent; font-weight:700; }
    @media(max-width:800px){ main{grid-template-columns:1fr;} }
  </style>
</head>
<body>
  <header>
    <strong>Arnis · Coğrafi Bölgeden 3B Voxel & Blok Dünyası Üretici</strong>
    <span id="bboxLabel" style="font-family:ui-monospace,monospace;font-size:12px;color:var(--mut)">bbox: 41.005,28.970 → 41.016,28.985</span>
  </header>
  <main>
    <section class="stage">
      <canvas id="voxelCv" width="640" height="360"></canvas>
    </section>
    <aside class="panel">
      <label style="font-size:12px;color:var(--mut)">Coğrafi Bölge (OpenStreetMap Şablonu)
        <select id="regionSel" aria-label="Coğrafi bölge seçin" style="width:100%;margin-top:5px">
          <option value="istanbul">İstanbul · Tarihi Yarımada & Boğaz</option>
          <option value="kapadokya">Nevşehir · Kapadokya Peri Bacaları</option>
          <option value="izmir">İzmir · Kordon & Körfez Kıyısı</option>
        </select>
      </label>
      <label style="font-size:12px;color:var(--mut)">Mevsim & Işık Teması
        <select id="seasonSel" aria-label="Mevsim teması" style="width:100%;margin-top:5px">
          <option value="day">Gündüz Güneşi</option>
          <option value="winter">Kış & Kar Katmanı</option>
          <option value="night">Gece Şehir Işıkları</option>
        </select>
      </label>
      <button type="button" class="pri" id="regenBtn">Yeni Voxel Dünyası Üret</button>
      <div id="statsBox" style="font-size:12.5px;line-height:1.6;background:#040b09;padding:12px;border-radius:10px;border:1px solid var(--line)"></div>
    </aside>
  </main>
  <script>
    const cv = document.getElementById("voxelCv"), ctx = cv.getContext("2d");
    let seed = 7, angle = 0.65, grid = [];
    const BBOX = { istanbul: "41.005,28.970 → 41.016,28.985", kapadokya: "38.640,34.825 → 38.652,34.841", izmir: "38.423,27.128 → 38.436,27.144" };
    function buildGrid() {
      const reg = document.getElementById("regionSel").value;
      document.getElementById("bboxLabel").textContent = "bbox: " + BBOX[reg];
      grid = [];
      let blocks = 0;
      for (let x = -5; x <= 5; x++) {
        for (let z = -5; z <= 5; z++) {
          const river = (reg === "istanbul" && x + z > 4) || (reg === "izmir" && z > 2);
          const h = river ? 1 : reg === "kapadokya" ? 1 + ((Math.abs(x * 13 + z * 7 + seed) % 6)) : 1 + ((Math.abs(x * 17 + z * 11 + seed) % 5));
          const type = river ? "water" : (x + z + seed) % 4 === 0 ? "park" : h >= 4 ? "tower" : "building";
          blocks += h * 120;
          grid.push({ x, z, h, type });
        }
      }
      document.getElementById("statsBox").innerHTML = "<strong>Üretim Özeti:</strong><br>• Toplam Voxel Hücresi: 121 parsel<br>• Tahmini Blok: " + blocks.toLocaleString("tr-TR") + " blok<br>• Hedef: Minecraft Java 1.21.4 / Luanti / JSON";
    }
    cv.addEventListener("pointermove", (e) => { if (e.buttons) angle += e.movementX * 0.01; });
    function draw(t) {
      if (!document.hidden) {
        const season = document.getElementById("seasonSel").value;
        ctx.fillStyle = season === "night" ? "#030712" : season === "winter" ? "#0f172a" : "#04130f";
        ctx.fillRect(0, 0, cv.width, cv.height);
        const a = angle + t * 0.00025;
        const projected = grid.map((cell) => {
          const rx = cell.x * Math.cos(a) - cell.z * Math.sin(a);
          const rz = cell.x * Math.sin(a) + cell.z * Math.cos(a);
          return { ...cell, rx, rz };
        }).sort((p, q) => (p.rx + p.rz) - (q.rx + q.rz));

        for (const c of projected) {
          const sx = cv.width / 2 + (c.rx - c.rz) * 22;
          const sy = 215 + (c.rx + c.rz) * 11;
          const bh = c.h * 16;
          let col = "#10b981";
          if (c.type === "water") col = "#0284c7";
          else if (c.type === "park") col = season === "winter" ? "#e2e8f0" : "#22c55e";
          else if (c.type === "tower") col = season === "night" ? "#f59e0b" : "#d97742";
          else col = season === "winter" ? "#cbd5e1" : "#64748b";
          ctx.fillStyle = col;
          ctx.fillRect(sx - 12, sy - bh, 24, bh);
          ctx.strokeStyle = "rgba(0,0,0,.35)";
          ctx.strokeRect(sx - 12, sy - bh, 24, bh);
        }
      }
      requestAnimationFrame(draw);
    }
    document.getElementById("regionSel").addEventListener("change", () => { seed += 3; buildGrid(); });
    document.getElementById("seasonSel").addEventListener("change", buildGrid);
    document.getElementById("regenBtn").addEventListener("click", () => { seed += 5; buildGrid(); });
    buildGrid();
    requestAnimationFrame(draw);
  </script>
</body>
</html>`;
  }

  const OPEN_SOURCE_DISCOVERY_APPS = Object.freeze([
    {
      id: "atlas-erp",
      repo: "gitmapp/atlas-erp",
      license: "MIT",
      category: "saas",
      tone: "#0f766e",
      title: "AtlasERP · Çok Kiracılı Kurumsal ERP",
      skillId: "plan-erp-uretim",
      skillShort: "Tam Yığın ERP",
      extraSkills: ["plan-stok-depo", "plan-on-muhasebe"],
      kind: "app",
      themeId: "modern-saas",
      modules: ["Stok & Depo", "Cari & Fatura", "Org RBAC", "Belge & Cron"],
      desc: "Stok, cari hesap, sipariş ve fatura, çok kiracılı organizasyon, belge depolama ve zamanlanmış görevlerle tam yığın çalışan kurumsal ERP uygulaması.",
      prompt: "Çok kiracılı kurumsal ERP uygulaması yap: stok ve depo yönetimi, cari hesaplar, %20 KDV fatura ve sipariş akışı, organizasyon RBAC, belge depolama ve zamanlanmış görevler (cron) olsun.",
      htmlUrl: "templates/atlas-erp.html",
      previewMeta: { badge: "Tam Yığın ERP", nodes: ["Stok & Cari", "Fatura %20", "Org & Cron"], bars: [92, 86, 96, 88] },
      buildHtml: () => ""
    },
    {
      id: "signudoc-esign",
      repo: "NYLLON-SOFTWARE/SignuDoc",
      license: "MIT",
      category: "saas",
      tone: "#10b981",
      title: "SignuDoc · E-İmza & PAdES Sertifika Stüdyosu",
      skillId: "plan-eimza-sozlesme",
      skillShort: "E-İmza & Mühür",
      extraSkills: ["kalite-denetim-izi", "kalite-pstack-poteto"],
      kind: "app",
      themeId: "spatial-zumrut",
      modules: ["Belge Üstü Alan Yerleştirme", "Canlı İmza Pedi", "SHA-256 Hash Zinciri", "Açık Doğrulama"],
      desc: "Sözleşme sayfasına tıklayarak imza/tarih/kaşe alanı yerleştiren, canlı çizim imzayla mühürleyen ve hash zincirli denetim sertifikası doğrulayan kurumsal e-imza uygulaması.",
      prompt: "SignuDoc tarzında kurumsal e-imza ve sözleşme mühürleme uygulaması yap @imza @poteto: belge tuvali üstüne tıklayarak imza/tarih/kaşe alanı yerleştirme, HTML5 Canvas imza çizim pedi, SHA-256 hash zincirli denetim kaydı ve mühür doğrulama ekranı olsun.",
      previewMeta: { badge: "✓ PAdES SHA-256", nodes: ["Belge Yükle", "Alan Koy", "Mühürle"], bars: [45, 72, 88, 100] },
      buildHtml: buildSignuDocHtml
    },
    {
      id: "perspective-pivot",
      repo: "perspective-dev/perspective",
      license: "Apache-2.0",
      category: "data",
      tone: "#38bdf8",
      title: "Perspective · Canlı Akan Veri & Pivot Analitik",
      skillId: "tasarim-canli-pivot-analitik",
      skillShort: "Canlı Pivot BI",
      extraSkills: ["kalite-temiz-mimari"],
      kind: "app",
      themeId: "kinetik-kobalt",
      modules: ["Canlı Veri Akışı", "Satır/Sütun Pivot", "Isı Haritalı Tablo", "Grafik & CSV"],
      desc: "Sürekli akan gerçek zamanlı verileri tarayıcıda anlık olarak Bölge/Ürün/Kanal bazında pivotlayan, koşullu ısı haritası ve çubuk grafikle sunan yüksek hızlı BI panosu.",
      prompt: "Perspective tarzında canlı akan veri ızgarası ve pivot analitik uygulaması oluştur @pivot: canlı veri akışı duraklat/başlat, Bölge/Ürün/Kanal pivot gruplama, Toplam/Ortalama özetleme, koşullu ısı haritalı tablo ↔ grafik geçişi ve CSV dışa aktarma bulunsun.",
      previewMeta: { badge: "⚡ Canlı Pivot", nodes: ["Akış", "Pivot Grupla", "Isı Grafik"], bars: [60, 92, 74, 98] },
      buildHtml: buildPerspectivePivotHtml
    },
    {
      id: "pstack-poteto",
      repo: "michael-denyer/pstack-claude",
      license: "MIT",
      category: "agents",
      tone: "#a78bfa",
      title: "pstack Poteto-Mode · Akış & Statechart Stüdyosu",
      skillId: "kalite-pstack-poteto",
      skillShort: "pstack Poteto",
      extraSkills: ["kalite-test-senaryo"],
      kind: "app",
      themeId: "neobank",
      modules: ["Poteto Görev Yönlendirici", "Canlı Statechart", "How & Why Kök Neden", "Değişmez Kilidi"],
      desc: "Geliştirme hedefini doğru mühendislik akışına yönlendiren, geçersiz durum geçişlerini ve yarış durumlarını Statechart değişmezleriyle (invariant) engelleyen kalite stüdyosu.",
      prompt: "pstack Poteto-Mode disiplininde görev yönlendirme ve Statechart iş akışı doğrulama uygulaması yap @poteto: hedefi Statechart / How+Why / Deslop / Değişmez Doğrulama akışlarına ayırsın ve canlı durum makinesi simülatörüyle geçersiz geçişleri engellesin.",
      previewMeta: { badge: "✦ poteto-mode", nodes: ["Hedef", "Statechart", "Doğrula ✓"], bars: [70, 85, 95, 100] },
      buildHtml: buildPstackPotetoHtml
    },
    {
      id: "agentscope-sop",
      repo: "agentscope-ai/agentscope",
      license: "Apache-2.0",
      category: "agents",
      tone: "#f59e0b",
      title: "AgentScope · Çok Ajanlı TeamPipeline & SOP",
      skillId: "plan-coklu-ajan-orkestrasyon",
      skillShort: "Çoklu Ajan SOP",
      extraSkills: ["kalite-rol-yetki"],
      kind: "app",
      themeId: "istanbul-noir",
      modules: ["Lider → Üye Ajanlar", "SOP Adım Motoru", "Model Yönlendirme", "İnsan Onay Kapısı"],
      desc: "Lider ajanın işi Araştırmacı, Kodlayıcı ve Denetmen ajanlara SOP adımlarıyla dağıttığı, her adımda kabul ölçütü ve onay kapısı işleten çok kullanıcılı ajan servisi.",
      prompt: "AgentScope 2.0 tarzında çok ajanlı TeamPipeline ve SOP görev orkestrasyon uygulaması kur: Lider ajan hedefi Araştırmacı, Kodlayıcı ve Denetmen ajanlara dağıtsın, model yönlendirme kuralları ve insan onay kapısı bulunsun.",
      previewMeta: { badge: "🤖 TeamPipeline", nodes: ["Lider", "Araştırma", "Kod & Onay"], bars: [55, 78, 90, 86] },
      buildHtml: () => buildInteractiveConsoleHtml({
        title: "AgentScope · Çok Ajanlı TeamPipeline & SOP Servisi",
        badge: "4 Uzman Ajan Aktif",
        accent: "#f59e0b",
        tabs: ["Tüm SOP Adımları", "Lider Planlayıcı", "Araştırmacı Ajan", "Kodlayıcı & Denetmen", "Model Yönlendirme"],
        rowsSeed: [
          { tab: "Lider Planlayıcı", title: "SOP #1 · Müşteri İstemini Mimari Alt Görevlere Böl", meta: "Antigravity · Neon Orkestra · Kabul ölçütü tanımlandı", state: "✓ Doğrulandı" },
          { tab: "Araştırmacı Ajan", title: "SOP #2 · Şema ve Yetki Sınırlarını Tara", meta: "Antigravity · Neon Orkestra · 0 güvenlik çakışması", state: "✓ Doğrulandı" },
          { tab: "Kodlayıcı & Denetmen", title: "SOP #3 · UI/UX Ekranlarını ve Self-Testleri Üret", meta: "Antigravity · Neon Orkestra · 3 Denetmen Onayı", state: "Çalışıyor" },
          { tab: "Model Yönlendirme", title: "Kural · Hızlı Cila İsteklerini Otomatik Hız Katmanına Yönlendir", meta: "Otomatik gecikme optimizasyonu", state: "Aktif" }
        ],
        actionLabel: "+ SOP Görevi Başlat"
      })
    },
    {
      id: "appwrite-baas",
      repo: "appwrite/appwrite",
      license: "BSD-3-Clause",
      category: "cloud",
      tone: "#f43f5e",
      title: "Appwrite · BaaS, Realtime & MCP Konsolu",
      skillId: "plan-backend-konsol",
      skillShort: "BaaS & Realtime",
      extraSkills: ["kalite-rol-yetki"],
      kind: "app",
      themeId: "neobank",
      modules: ["Auth & Magic URL", "Koleksiyon Şeması", "Storage Kasası", "Realtime & MCP"],
      desc: "Kimlik doğrulama, şema doğrulamalı veritabanı koleksiyonları, dosya depolama kovaları, canlı Realtime olayları ve MCP ajan erişimini tek ekranda birleştiren backend konsolu.",
      prompt: "Appwrite tarzında hepsi-bir-arada BaaS ve MCP uygulama yönetim konsolu yap: Auth oturumları, şema doğrulamalı Veritabanı koleksiyonları, Dosya Depolama kovaları, canlı Realtime olay akışı ve maskeli MCP ajan anahtarları olsun.",
      previewMeta: { badge: "⚡ MCP + BaaS", nodes: ["Auth", "DB Şema", "Realtime"], bars: [80, 94, 68, 92] },
      buildHtml: () => buildInteractiveConsoleHtml({
        title: "Appwrite · BaaS, Realtime & MCP Uygulama Konsolu",
        badge: "MCP Server Bağlı",
        accent: "#fb7185",
        tabs: ["Genel Bakış", "Auth & Oturumlar", "Veritabanı Şeması", "Storage Kasası", "Realtime & MCP"],
        rowsSeed: [
          { tab: "Auth & Oturumlar", title: "Magic URL + OAuth2 (GitHub & Google) Giriş Akışı", meta: "1.420 aktif oturum · JWT süresi 24s", state: "✓ Doğrulandı" },
          { tab: "Veritabanı Şeması", title: "Koleksiyon: orders {customerId, totalKurus, status}", meta: "Rol izni: user:read, admin:write · 3 indeks", state: "Aktif" },
          { tab: "Storage Kasası", title: "Kova: contracts-vault (Şifreli PDF & Görsel)", meta: "Max 25MB · Antivirüs & MIME kontrolü açık", state: "✓ Doğrulandı" },
          { tab: "Realtime & MCP", title: "MCP Araç Köprüsü · databases.listDocuments", meta: "Kodlama ajanları için salt-okunur şema erişimi", state: "Aktif" }
        ],
        actionLabel: "+ Koleksiyon / Kural Ekle"
      })
    },
    {
      id: "olake-cdc",
      repo: "datazip-inc/olake-go",
      license: "Apache-2.0",
      category: "data",
      tone: "#06b6d4",
      title: "OLake · CDC Veri Hattı & Iceberg Lakehouse",
      skillId: "plan-veri-hatti-lakehouse",
      skillShort: "CDC Veri Hattı",
      extraSkills: ["tasarim-canli-pivot-analitik"],
      kind: "app",
      themeId: "kinetik-kobalt",
      modules: ["Postgres/Kafka CDC", "580K satır/sn İzleme", "Şema Evrimi Uyarısı", "Apache Iceberg"],
      desc: "Veritabanlarındaki değişiklikleri (CDC) gerçek zamanlı yakalayıp Apache Iceberg ve Parquet tablolarına aktaran, şema değişikliklerini veri kaybı olmadan yakalayan veri mühendisliği stüdyosu.",
      prompt: "OLake tarzında yüksek hızlı CDC veri aktarım ve Apache Iceberg / Parquet Lakehouse yönetim uygulaması oluştur @pivot: kaynak bağlayıcılar, saniyedeki satır hızı telemetrisi, şema evrimi uyarısı ve kesinti sonrası offset devam kontrolü bulunsun.",
      previewMeta: { badge: "580K satır/sn", nodes: ["Postgres CDC", "Şema Keşfi", "Iceberg"], bars: [88, 96, 91, 99] },
      buildHtml: () => buildInteractiveConsoleHtml({
        title: "OLake · Gerçek Zamanlı CDC → Apache Iceberg Stüdyosu",
        badge: "580.000 satır/sn",
        accent: "#22d3ee",
        tabs: ["Tüm Boru Hatları", "Kaynak Bağlayıcılar", "Şema Evrimi", "Iceberg Bölümleme", "Offset Günlüğü"],
        rowsSeed: [
          { tab: "Kaynak Bağlayıcılar", title: "postgres-prod-orders → iceberg.sales.orders", meta: "CDC LSN #94821 · Gecikme: 140ms · 580K satır/sn", state: "✓ Doğrulandı" },
          { tab: "Kaynak Bağlayıcılar", title: "kafka-events-stream → s3://lakehouse/events.parquet", meta: "Zstd sıkıştırma · Saatlik bölümleme", state: "Çalışıyor" },
          { tab: "Şema Evrimi", title: "Şema Farkı Algılandı: customers.loyalty_tier (string eklendi)", meta: "Kesintisiz Iceberg kolon evrimi uygulandı", state: "✓ Doğrulandı" },
          { tab: "Offset Günlüğü", title: "İdempotent Checkpoint #409 · Sıfır Veri Tekrarı", meta: "Kesinti sonrası otomatik devam hazır", state: "Aktif" }
        ],
        actionLabel: "+ Yeni CDC Hattı Kur"
      })
    },
    {
      id: "pentagi-security",
      repo: "vxcontrol/pentagi",
      license: "MIT",
      category: "cloud",
      tone: "#eab308",
      title: "PentAGI · Yetkili Güvenlik & OWASP Matrisi",
      skillId: "kalite-yetkili-guvenlik-denetimi",
      skillShort: "Yetkili Güvenlik",
      extraSkills: ["kalite-denetim-izi"],
      kind: "app",
      themeId: "istanbul-noir",
      modules: ["Yetkili Kapsam Kilidi", "OWASP Risk Matrisi", "Bulgu Bilgi Grafiği", "İyileştirme Raporu"],
      desc: "Yalnız yazılı izinli varlıklar için güvenlik kontrol listelerini, OWASP risk derecelerini, bulgu-kanıt zincirini ve düzeltme doğrulama (remediation) sürecini yöneten savunma panosu.",
      prompt: "PentAGI ilhamıyla yetkili güvenlik denetimi ve OWASP zafiyet iyileştirme yönetim uygulaması yap @guvenlik: zorunlu sahiplik/yetki kapsam onayı, Kritik/Yüksek/Orta risk matrisi, bulgu kanıt zinciri ve Açık → Düzeltildi → Doğrulandı takip raporu olsun.",
      previewMeta: { badge: "🛡 Yetkili Kapsam", nodes: ["İzin Onayı", "OWASP Tarama", "İyileştirme"], bars: [35, 62, 84, 96] },
      buildHtml: () => buildInteractiveConsoleHtml({
        title: "PentAGI · Yetkili Güvenlik Denetimi & İyileştirme Matrisi",
        badge: "Yalnız Yetkili Varlıklar",
        accent: "#facc15",
        tabs: ["Risk Matrisi", "Kapsam & Yetki Onayı", "OWASP Bulguları", "Bilgi Grafiği", "Yönetici Raporu"],
        rowsSeed: [
          { tab: "Kapsam & Yetki Onayı", title: "Yetkili Hedef: staging.kurum.internal (Yazılı İzin #2026-88)", meta: "Yalıtılmış denetim kapsamı doğrulandı", state: "✓ Doğrulandı" },
          { tab: "OWASP Bulguları", title: "[Yüksek] A01 · Rol Kontrolsüz Fatura İndirme Uç Noktası", meta: "Öneri: kaynak sahipliği + rol anahtarı kontrolü ekle", state: "Çalışıyor" },
          { tab: "OWASP Bulguları", title: "[Orta] A03 · Arama Parametresinde Eksik HTML Kaçışı", meta: "Öneri: tüm çıktılarda güvenli metin bağlama uygulandı", state: "✓ Doğrulandı" },
          { tab: "Yönetici Raporu", title: "Sürüm Öncesi Savunma Skoru: 94 / 100", meta: "Kritik bulgu: 0 · Doğrulanan yama: 11", state: "Aktif" }
        ],
        actionLabel: "+ Yetkili Bulgu Kaydet"
      })
    },
    {
      id: "opensandbox-ide",
      repo: "opensandbox-group/OpenSandbox",
      license: "Apache-2.0",
      category: "cloud",
      tone: "#6366f1",
      title: "OpenSandbox · Yalıtılmış Kod & Terminal Kutusu",
      skillId: "plan-sandbox-calisma-ortami",
      skillShort: "Sandbox Ortamı",
      extraSkills: ["tasarim-yerel-masaustu-kabuk"],
      kind: "app",
      themeId: "neobank",
      modules: ["Konteyner Yaşam Döngüsü", "Sanal Dosya Ağacı", "Canlı Komut Konsolu", "Snapshot & Kota"],
      desc: "Yapay zekâ ajanları ve geliştiriciler için CPU/bellek kotalı yalıtılmış çalışma kutusu, sanal dosya gezgini, komut çıktısı konsolu ve tek tıkla temiz snapshot geri yükleme ortamı.",
      prompt: "OpenSandbox tarzında yalıtılmış kod çalışma ortamı ve konteyner yönetim uygulaması yap @sandbox: başlat/durdur/sıfırla yaşam döngüsü, CPU ve bellek kota çubukları, sanal dosya gezgini, komut konsolu ve tek tıkla snapshot geri yükleme bulunsun.",
      previewMeta: { badge: "📦 CPU %14 · 128MB", nodes: ["Dosyalar", "Terminal", "Snapshot"], bars: [42, 58, 49, 64] },
      buildHtml: () => buildInteractiveConsoleHtml({
        title: "OpenSandbox · Yalıtılmış Ajan & Kod Çalışma Kutusu",
        badge: "CPU %14 · RAM 128/512 MB",
        accent: "#818cf8",
        tabs: ["Çalışma Kutusu", "Sanal Dosyalar", "Komut Konsolu", "Güvenlik Kotaları", "Snapshot Geçmişi"],
        rowsSeed: [
          { tab: "Sanal Dosyalar", title: "/workspace/src/index.mjs · 4.2 KB", meta: "Salt-okunur kök dışında yalıtılmış çalışma dizini", state: "Aktif" },
          { tab: "Komut Konsolu", title: "$ node --test src/invariant.test.mjs → 12/12 geçti (48ms)", meta: "Çıkış kodu: 0 · Ağ erişimi: yalnız izinli liste", state: "✓ Doğrulandı" },
          { tab: "Güvenlik Kotaları", title: "Bellek Üst Sınırı: 512 MB · Zaman Aşımı: 30 sn", meta: "Aşım durumunda otomatik güvenli sonlandırma", state: "✓ Doğrulandı" },
          { tab: "Snapshot Geçmişi", title: "snap-clean-v1 · Temiz Bağımlılık ve Test Durumu", meta: "Tek tıkla 120ms içinde geri yüklenebilir", state: "Aktif" }
        ],
        actionLabel: "+ Komut / Snapshot Çalıştır"
      })
    },
    {
      id: "mygo-desktop",
      repo: "egoist/mygo",
      license: "MIT",
      category: "spatial",
      tone: "#ec4899",
      title: "MyGo · Ultra-Hafif Masaüstü & ⌘K Yerel Kabuk",
      skillId: "tasarim-yerel-masaustu-kabuk",
      skillShort: "Yerel Masaüstü UI",
      extraSkills: ["kalite-temiz-mimari"],
      kind: "app",
      themeId: "isvicre-brut",
      modules: ["Sıfır Gecikmeli Bölünmüş Panel", "⌘K Komut Paleti", "Sanal Hızlı Liste", "26px Durum Çubuğu"],
      desc: "Birkaç megabaytlık yerel masaüstü uygulamaları gibi anında açılan, klavye komut paletli (⌘K), bölünmüş panelli ve sanal listeli yüksek hızlı üretkenlik kabuğu.",
      prompt: "MyGo ilhamıyla ultra-hafif masaüstü ve mobil yerel uygulama kabuğu tasarımında görev ve not stüdyosu yap: dar kenar şeridi, liste + detay bölünmüş panel, Ctrl/⌘+K hızlı komut paleti, sanal hızlı liste ve 26px canlı alt durum çubuğu olsun.",
      previewMeta: { badge: "⌘K Yerel Hız", nodes: ["Kenar Şerit", "Bölünmüş Panel", "⌘K Palet"], bars: [95, 98, 92, 100] },
      buildHtml: () => buildInteractiveConsoleHtml({
        title: "MyGo · Ultra-Hafif Yerel Masaüstü & Mobil Uygulama Kabuğu",
        badge: "⌘K Komut Paleti · 60 FPS",
        accent: "#f472b6",
        tabs: ["Hızlı Görevler", "Bölünmüş Editör", "Tipli IPC Olayları", "Klavye Kısayolları", "Sistem Tepsisi"],
        rowsSeed: [
          { tab: "Hızlı Görevler", title: "⌘K Komut Paleti ile Anında Görünüm ve Eylem Geçişi", meta: "0ms pencere açılışı · Tam klavye ve ekran okuyucu uyumu", state: "✓ Doğrulandı" },
          { tab: "Bölünmüş Editör", title: "Sanal Liste (10.000+ Satır Akıcı Kaydırma)", meta: "Yalnız görünür pencere dilimi çizilir", state: "Aktif" },
          { tab: "Tipli IPC Olayları", title: "ui.window.notify → Görev Tamamlandı Bildirimi", meta: "Masaüstü, iOS ve Android ortak arayüz sözleşmesi", state: "✓ Doğrulandı" }
        ],
        actionLabel: "+ Hızlı Öğe Ekle"
      })
    },
    {
      id: "arnis-voxel",
      repo: "louis-e/arnis",
      license: "Apache-2.0",
      category: "spatial",
      tone: "#22c55e",
      title: "Arnis · Gerçek Haritadan 3B Voxel Dünya Üretici",
      skillId: "plan-harita-voxel-dunya",
      skillShort: "3B Voxel Harita",
      extraSkills: ["tasarim-3b-sahne"],
      kind: "app",
      themeId: "atelier-ada",
      modules: ["Koordinat BBox Seçici", "Yükselti & Bina Katmanı", "60fps 3B Voxel Tuval", "Mevsim & Ölçek"],
      desc: "Seçilen coğrafi bölgenin yol, bina, kıyı ve arazi yükseltisi katmanlarını birleştirip tarayıcıda döndürülebilir 3B izometrik voxel/blok şehir dünyasına çeviren simülasyon aracı.",
      prompt: "Arnis tarzında coğrafi harita bölgesinden (bounding-box koordinat) 3B izometrik voxel şehir dünyası üreten etkileşimli uygulama yap @voxel @3b: şehir şablonları, mevsim/ışık seçici, fareyle döndürülen 60fps HTML5 Canvas voxel tuvali ve blok istatistikleri olsun.",
      previewMeta: { badge: "🌍 OSM → 3B Voxel", nodes: ["BBox Seç", "Yükselti", "3B Dünya"], bars: [65, 88, 94, 82] },
      buildHtml: buildArnisVoxelHtml
    }
  ]);

  function composeCombinedArchitecturePrompt(selectedApps, potetoMode) {
    const apps = selectedApps.length ? selectedApps : [OPEN_SOURCE_DISCOVERY_APPS[0]];
    const mode = POTETO_CLIENT_MODES.find((m) => m.id === potetoMode) || POTETO_CLIENT_MODES[0];
    const titles = apps.map((a) => a.skillShort).join(" + ");
    const mods = [...new Set(apps.flatMap((a) => a.modules))].slice(0, 8).join(", ");
    return `${titles} yeteneklerini birleştiren uçtan uca etkileşimli bir uygulama geliştir (@poteto @denetmen). İçereceği modüller: ${mods}. Mühendislik akışı (${mode.label}): ${mode.steps}. Tüm ekranlar gerçekçi Türkçe başlangıç verileriyle, localStorage kalıcılığıyla, boş/hata durumlarıyla ve yüksek UI/UX okunabilirliğiyle çalışsın.`;
  }

  function GitmappDiscoveryHub({ React, html, Icon }) {
    const { useState, useMemo } = React;

    function AppUiUxDiscoveryHub({
      variant = "home",
      onOpenExampleInStudio,
      onLaunchWithSkills,
      onUsePrompt,
      onNavigateExplore
    }) {
      const [category, setCategory] = useState("all");
      const [query, setQuery] = useState("");
      const [selectedIds, setSelectedIds] = useState(["signudoc-esign", "perspective-pivot"]);
      const [potetoMode, setPotetoMode] = useState("statechart-architect");
      const [previewApp, setPreviewApp] = useState(null);
      const [previewDevice, setPreviewDevice] = useState("desktop");

      const visibleApps = useMemo(() => {
        const q = query.trim().toLocaleLowerCase("tr");
        return OPEN_SOURCE_DISCOVERY_APPS.filter((app) => {
          if (category !== "all" && app.category !== category) return false;
          if (!q) return true;
          const hay = [app.title, app.repo, app.desc, app.skillShort, ...app.modules].join(" ").toLocaleLowerCase("tr");
          return hay.includes(q);
        });
      }, [category, query]);

      const selectedApps = useMemo(
        () => OPEN_SOURCE_DISCOVERY_APPS.filter((a) => selectedIds.includes(a.id)),
        [selectedIds]
      );
      const activeMode = POTETO_CLIENT_MODES.find((m) => m.id === potetoMode) || POTETO_CLIENT_MODES[0];
      const combinedPrompt = useMemo(
        () => composeCombinedArchitecturePrompt(selectedApps, potetoMode),
        [selectedApps, potetoMode]
      );
      const combinedSkillIds = useMemo(
        () => [...new Set(["kalite-pstack-poteto", ...selectedApps.flatMap((a) => [a.skillId, ...(a.extraSkills || [])])])].slice(0, 6),
        [selectedApps]
      );

      function toggleSkillApp(id) {
        setSelectedIds((prev) => {
          if (prev.includes(id)) return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
          return [...prev.slice(-3), id];
        });
      }

      async function openAppInStudio(app) {
        if (!app || !onOpenExampleInStudio) return;
        let htmlSrc = "";
        if (app.htmlUrl) {
          try {
            const resp = await fetch(app.htmlUrl);
            if (resp.ok) htmlSrc = await resp.text();
          } catch {}
        }
        if (!htmlSrc && typeof app.buildHtml === "function") htmlSrc = app.buildHtml();
        onOpenExampleInStudio({
          id: app.id,
          title: app.title.split(" · ")[0] + " Uygulaması",
          html: htmlSrc,
          kind: app.kind,
          theme: app.themeId,
          promptSkills: [app.skillId, ...(app.extraSkills || [])],
          prompt: app.prompt
        });
      }

      return html`<section class=${"ag-disc-hub is-" + variant} aria-label="UI/UX Gelişmiş Uygulama Keşfet Vitrini ve Açık Kaynak Becerileri">
        <header class="ag-disc-hd">
          <div class="ag-disc-title-wrap">
            <div class="ag-disc-kicker">
              <span class="ag-disc-badge"><${Icon} n="compass" s=${13}/> UI/UX Uygulama Keşfet Vitrini</span>
              <span class="ag-disc-badge is-emerald"><${Icon} n="github" s=${12}/> 11 Canlı Uygulama & Mimari Becerisi</span>
            </div>
            <h2>İnteraktif Uygulama UI/UX Örneklerini Keşfet, <span>Becerileri Birleştirerek Üret.</span></h2>
            <p>E-imza mühürlemeden canlı akan pivot tablolara, pstack <code>poteto-mode</code> durum makinelerinden çok ajanlı SOP, BaaS konsolu ve 3B voxel haritalara kadar 10 yeni yeteneği canlı deneyin veya tek tıkla Stüdyo'da kendi uygulamanıza dönüştürün.</p>
          </div>
          <div class="ag-disc-hd-actions">
            ${variant === "home" && onNavigateExplore && html`
              <button type="button" class="btn g s" onClick=${onNavigateExplore}>
                <${Icon} n="compass" s=${14}/> Keşfet Sayfasında Tam Ekran Aç
              </button>
            `}
          </div>
        </header>

        <div class="ag-poteto-lab" role="region" aria-label="İnteraktif Beceri Birleştirici ve pstack Poteto-Mode Akış Kurucu">
          <div class="ag-poteto-top">
            <div class="ag-poteto-brand">
              <span class="ag-poteto-pill"><${Icon} n="cpu" s=${13}/> pstack · poteto-mode</span>
              <strong style=${{ fontSize: "13.5px" }}>İnteraktif Beceri Birleştirici (${selectedApps.length} beceri seçili)</strong>
            </div>
            <div class="ag-poteto-modes" role="group" aria-label="Poteto-Mode mühendislik akışı seç">
              ${POTETO_CLIENT_MODES.map((m) => html`
                <button
                  key=${m.id}
                  type="button"
                  aria-pressed=${potetoMode === m.id}
                  class=${"ag-poteto-mode-btn" + (potetoMode === m.id ? " on" : "")}
                  onClick=${() => setPotetoMode(m.id)}
                >
                  ${m.label}
                </button>
              `)}
            </div>
          </div>

          <div class="ag-poteto-skill-chips" role="group" aria-label="Birleştirilecek uygulama becerileri">
            ${OPEN_SOURCE_DISCOVERY_APPS.map((app) => {
              const on = selectedIds.includes(app.id);
              return html`<button
                key=${app.id}
                type="button"
                aria-pressed=${on}
                class=${"ag-skill-toggle" + (on ? " on" : "")}
                onClick=${() => toggleSkillApp(app.id)}
              >
                <i style=${{ background: app.tone }} aria-hidden="true"></i>
                <span>${on ? "✓ " : "+ "}${app.skillShort}</span>
              </button>`;
            })}
          </div>

          <div class="ag-poteto-recipe">
            <div class="ag-poteto-steps">
              <strong>${activeMode.tag} · ${selectedApps.map((a) => a.skillShort).join(" + ")}</strong>
              <small>${activeMode.steps} · (${activeMode.principle})</small>
            </div>
            <div class="ag-poteto-cta">
              ${onUsePrompt && html`
                <button type="button" class="btn g s" onClick=${() => onUsePrompt(combinedPrompt, "app", combinedSkillIds)}>
                  <${Icon} n="edit" s=${13}/> İsteme Yerleştir
                </button>
              `}
              ${(onLaunchWithSkills || onUsePrompt) && html`
                <button type="button" class="btn s" onClick=${() => {
                  if (onLaunchWithSkills) onLaunchWithSkills({ prompt: combinedPrompt, kind: "app", skills: combinedSkillIds });
                  else if (onUsePrompt) onUsePrompt(combinedPrompt, "app", combinedSkillIds);
                }}>
                  <${Icon} n="rocket" s=${13}/> Seçili Becerilerle Uygulamayı Kur
                </button>
              `}
            </div>
          </div>
        </div>

        <div class="ag-disc-toolbar">
          <div class="ag-disc-cats" role="tablist" aria-label="Uygulama UI/UX kategorileri">
            ${DISCOVERY_CATEGORIES.map((c) => html`
              <button
                key=${c.id}
                type="button"
                role="tab"
                aria-selected=${category === c.id}
                class=${"ag-disc-cat" + (category === c.id ? " on" : "")}
                onClick=${() => setCategory(c.id)}
              >
                ${c.label}
              </button>
            `)}
          </div>
          <label class="ag-disc-search">
            <${Icon} n="search" s=${14}/>
            <input
              type="search"
              aria-label="Keşfet uygulama ve becerilerinde ara"
              value=${query}
              placeholder="E-imza, pivot, ajan, BaaS, voxel ara…"
              onInput=${(e) => setQuery(e.target.value)}
            />
          </label>
        </div>

        <div class="ag-disc-grid">
          ${visibleApps.map((app) => {
            const combined = selectedIds.includes(app.id);
            return html`<article key=${app.id} class="ag-disc-card" style=${{ "--card-tone": app.tone }}>
              <div class="ag-disc-screen" onClick=${() => setPreviewApp(app)} title="Canlı etkileşimli uygulamayı açmak için tıklayın">
                <div class="ag-disc-screen-top">
                  <span class="ag-disc-repo-pill"><${Icon} n="github" s=${11}/> ${app.repo}</span>
                  <span class="ag-disc-lic">${app.license}</span>
                </div>
                <div class="ag-mini-ui">
                  <div class="ag-mini-row">
                    <strong style=${{ fontSize: "11.5px" }}>${app.skillShort}</strong>
                    <span class="ag-mini-tag">${app.previewMeta.badge}</span>
                  </div>
                  <div class="ag-mini-nodes">
                    ${app.previewMeta.nodes.map((n, idx) => html`
                      ${idx > 0 && html`<em aria-hidden="true">→</em>`}
                      <span key=${n}>${n}</span>
                    `)}
                  </div>
                  <div class="ag-mini-bars" aria-hidden="true">
                    ${app.previewMeta.bars.map((h, idx) => html`<i key=${idx} style=${{ height: Math.round((h / 100) * 28) + "px" }}></i>`)}
                  </div>
                </div>
              </div>

              <div class="ag-disc-body">
                <h3>${app.title}</h3>
                <p>${app.desc}</p>
                <div class="ag-disc-modules">
                  ${app.modules.map((m) => html`<span key=${m}>${m}</span>`)}
                </div>
                <div class="ag-disc-actions">
                  <button type="button" class="btn g s" onClick=${() => setPreviewApp(app)}>
                    <${Icon} n="play" s=${12}/> Canlı Dene
                  </button>
                  ${onOpenExampleInStudio ? html`
                    <button type="button" class="btn s" onClick=${() => openAppInStudio(app)}>
                      <${Icon} n="rocket" s=${12}/> Stüdyo'da Aç
                    </button>
                  ` : onLaunchWithSkills ? html`
                    <button type="button" class="btn s" onClick=${() => onLaunchWithSkills({
                      prompt: app.prompt,
                      kind: app.kind,
                      theme: app.themeId,
                      skills: [app.skillId, ...(app.extraSkills || [])]
                    })}>
                      <${Icon} n="rocket" s=${12}/> Bu Beceriyle Kur
                    </button>
                  ` : null}
                  <button
                    type="button"
                    aria-pressed=${combined}
                    aria-label=${app.skillShort + " becerisini birleştiriciye ekle"}
                    class=${"ag-disc-combine-btn" + (combined ? " on" : "")}
                    onClick=${() => toggleSkillApp(app.id)}
                  >
                    ${combined ? "✓ Seçili" : "+ Birleştir"}
                  </button>
                </div>
              </div>
            </article>`;
          })}
        </div>

        ${previewApp && (() => {
          const modalNode = html`
          <div class="ag-disc-modal-bg" role="dialog" aria-modal="true" aria-label=${previewApp.title + " canlı uygulama önizlemesi"} onClick=${() => setPreviewApp(null)}>
            <div class="ag-disc-modal" onClick=${(e) => e.stopPropagation()}>
              <header class="ag-disc-modal-hd">
                <div class="ag-disc-modal-meta">
                  <strong>${previewApp.title}</strong>
                  <small>Açık Kaynak Mimari: ${previewApp.repo} (${previewApp.license}) · Gitmapp Beceri: ${previewApp.skillId}</small>
                </div>
                <div class="ag-disc-modal-ctrls">
                  <button type="button" class=${"btn g s" + (previewDevice === "desktop" ? " on" : "")} onClick=${() => setPreviewDevice("desktop")}>Masaüstü</button>
                  <button type="button" class=${"btn g s" + (previewDevice === "tablet" ? " on" : "")} onClick=${() => setPreviewDevice("tablet")}>Tablet</button>
                  <button type="button" class=${"btn g s" + (previewDevice === "mobile" ? " on" : "")} onClick=${() => setPreviewDevice("mobile")}>Mobil</button>
                  ${onOpenExampleInStudio && html`
                    <button type="button" class="btn s" onClick=${() => {
                      const chosen = previewApp;
                      setPreviewApp(null);
                      openAppInStudio(chosen);
                    }}>
                      <${Icon} n="rocket" s=${13}/> Stüdyo'da Aç & Özelleştir
                    </button>
                  `}
                  <button type="button" class="ib" aria-label="Canlı uygulama önizlemesini kapat" onClick=${() => setPreviewApp(null)}><${Icon} n="x" s=${17}/></button>
                </div>
              </header>
              <div class=${"ag-disc-modal-stage is-" + previewDevice}>
                ${previewApp.htmlUrl ? html`
                  <iframe
                    class="ag-disc-preview-frame"
                    title=${previewApp.title}
                    sandbox="allow-scripts allow-downloads allow-forms"
                    src=${previewApp.htmlUrl}
                  ></iframe>
                ` : html`
                  <iframe
                    class="ag-disc-preview-frame"
                    title=${previewApp.title}
                    sandbox="allow-scripts allow-downloads allow-forms"
                    srcdoc=${previewApp.buildHtml()}
                  ></iframe>
                `}
              </div>
            </div>
          </div>`;
          return (typeof ReactDOM !== "undefined" && typeof ReactDOM.createPortal === "function" && typeof document !== "undefined" && document.body)
            ? ReactDOM.createPortal(modalNode, document.body)
            : modalNode;
        })()}
      </section>`;
    }

    return { AppUiUxDiscoveryHub };
  }

  GitmappDiscoveryHub.DISCOVERY_CATEGORIES = DISCOVERY_CATEGORIES;
  GitmappDiscoveryHub.POTETO_CLIENT_MODES = POTETO_CLIENT_MODES;
  GitmappDiscoveryHub.OPEN_SOURCE_DISCOVERY_APPS = OPEN_SOURCE_DISCOVERY_APPS;
  GitmappDiscoveryHub.composeCombinedArchitecturePrompt = composeCombinedArchitecturePrompt;

  global.GitmappDiscoveryHub = GitmappDiscoveryHub;
})(typeof window !== "undefined" ? window : globalThis);
