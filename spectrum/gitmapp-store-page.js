/* Gitmapp v9.52.0 — Keşfet İndirilebilir Video Banner & Apple App Store / Google Play Store Vitrini */
(function (root) {
  "use strict";

  const PRICE_USD = 990;
  const PRICE_USD_CENTS = 99000;
  const DEFAULT_APP_ICON = "pwa/icon-192.png?v=corp3";
  const PROMO_VIDEO = "./brand/film/gitmapp.mp4";
  const PROMO_POSTER = "./brand/film/poster.jpg";
  const PROMO_CAPTIONS = "./brand/film/captions-en.vtt";

  const SCREENSHOTS = [
    {
      id: "discover-dark",
      src: "catalog/gitmapp-store/screen-discover-dark.jpg",
      title: "Keşfet · Editoryal Vitrin",
      sub: "Renkli koleksiyonlar, hikâyeler ve canlı önizlemeler",
      phone: false,
    },
    {
      id: "oti-plan",
      src: "catalog/gitmapp-store/screen-oti-plan.jpg",
      title: "Oti · 5 Aşamalı Yürütme Planı",
      sub: "Uygulama, web sitesi ve oyun için canlı aşama senkronu",
      phone: false,
    },
    {
      id: "template-detail",
      src: "catalog/gitmapp-store/screen-template-detail.jpg",
      title: "Şablon Ayrıntısı & Özelleştirme",
      sub: "App Store tarzı inceleme ve tek tıkla Stüdyo’ya aktarım",
      phone: false,
    },
    {
      id: "discover-light",
      src: "catalog/gitmapp-store/screen-discover-light.jpg",
      title: "Aydınlık Tema & Koleksiyonlar",
      sub: "Açık ve koyu temada yüksek kontrastlı editoryal düzen",
      phone: false,
    },
    {
      id: "mobile-oti",
      src: "catalog/gitmapp-store/screen-mobile-oti.jpg",
      title: "Mobil 390px · Oti Canlı Yürütme",
      sub: "Telefonda kesilmeden çalışan onay ve yol haritası",
      phone: true,
    },
    {
      id: "mobile-discover",
      src: "catalog/gitmapp-store/screen-mobile-discover.jpg",
      title: "Mobil 390px · Keşfet",
      sub: "Dokunmatik uyumlu kaydırılabilir vitrin ve kartlar",
      phone: true,
    },
  ];

  const FEATURES = [
    {
      icon: "sparkles",
      title: "Oti Sesli & Yazılı Asistan",
      desc: "Türkçe fikrini konuşarak ya da yazarak anlat. Oti amacı algılar, yol haritasını gösterir ve onayınla yürütür.",
    },
    {
      icon: "grid",
      title: "1 / 2 / 3 Bölmeli Canlı Stüdyo",
      desc: "Sohbet, Geliştirme ve Tasarım bölmeleri arasında geçiş yaparken taslağın, akışın ve canlı önizlemen korunur.",
    },
    {
      icon: "gamepad",
      title: "Uygulama, Web ve Oyun Akışları",
      desc: "Her ürün türü için özel 5 aşamalı plan: uygulama, web sitesi veya oyun hedeflerinde adım adım net ilerleme.",
    },
    {
      icon: "compass",
      title: "Editoryal Keşfet & Şablon Galerisi",
      desc: "Sektöre göre filtrelenen hazır koleksiyonlar, canlı önizleme pencereleri ve tek dokunuşla özelleştirme.",
    },
    {
      icon: "download",
      title: "Çoklu Platform İndirme",
      desc: "İmzalı Android APK, iOS WebClip profili, masaüstü PWA ve Capacitor 6 mağaza ZIP paketi tek yerden indirilir.",
    },
    {
      icon: "branch",
      title: "Git, Dal, PR ve Tek Tık Yayın",
      desc: "Otomatik dal açma, fark (diff) inceleme, güvenli yayın onayı ve özel alan adı + SSL bağlantısı.",
    },
    {
      icon: "refresh",
      title: "İndirdikten Sonra Güncellemelere Açık",
      desc: "Canlı /api/app/updates kanalı ve Service Worker desteğiyle yeni sürümleri anında denetle ve uygula.",
    },
    {
      icon: "code",
      title: "Gitmapp Tarafından Geliştirilebilir",
      desc: "Paketteki gitmapp-manifest.json ve düzenlenebilir HTML5 kabuğu doğrudan Gitmapp Stüdyo’da açılır.",
    },
  ];

  const KOCARI_PRICE_USD = 400;
  const KOCARI_PRICE_USD_CENTS = 40000;
  const KOCARI_DEMO_URL = "templates/kocari.html";
  const KOCARI_ICON = "templates/art/kocari/icon-512.png";

  const KOCARI_FEATURES = [
    {
      icon: "grid",
      title: "Salon & Atomik Masa Yönetimi",
      desc: "Salon, Teras ve Bahçe bölgelerinde 22 masa haritası; masa açma, taşıma ve adisyon birleştirme.",
    },
    {
      icon: "edit",
      title: "Hızlı POS & Kurs Yönetimi",
      desc: "Kategorili menü, kalan porsiyon uyarısı, sıra (kurs) seçimi, ürün notu, ikram ve iptal akışı.",
    },
    {
      icon: "monitor",
      title: "Canlı Mutfak & Bar (KDS)",
      desc: "Mutfak ve bar istasyonlarına ayrı biletler, 15/20 dk gecikme uyarısı ve sesli hazır bildirimi.",
    },
    {
      icon: "scan",
      title: "QR Masa Siparişi & Garson",
      desc: "Masa bazlı QR kartları, kalori/alerjen içeren mobil menü ve doğrudan mutfağa düşen sipariş.",
    },
    {
      icon: "creditCard",
      title: "Kasa & Bölünmüş Ödeme",
      desc: "Nakit, kart, yemek kartı, kişi/ürün bazlı hesap bölme, kör sayımlı kapanış ve 80/58 mm fiş.",
    },
    {
      icon: "box",
      title: "Stok, Reçete & Fire",
      desc: "Reçete bazlı otomatik stok düşümü, maliyet/marj hesabı, tedarikçi mal kabul ve fire takibi.",
    },
    {
      icon: "chart",
      title: "Raporlar & Kâr-Zarar",
      desc: "Dönem karşılaştırmalı ciro, maliyet, fire ve gider analizi ile tek tıkla CSV dışa aktarma.",
    },
    {
      icon: "sparkles",
      title: "AI Danışman & 3 Özgün Tema",
      desc: "Canlı veriden yanıtlayan işletme danışmanı, Gece Kadife / Zümrüt Salon / Bakır Sabah temaları.",
    },
  ];

  function fmtUsd(cents) {
    const val = (Number(cents) || 0) / 100;
    return "$" + val.toLocaleString("en-US", { minimumFractionDigits: val % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
  }

  function fmtTry(kurus) {
    const val = (Number(kurus) || 0) / 100;
    return val.toLocaleString("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  function fmtSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "";
    return bytes >= 1048576 ? (bytes / 1048576).toFixed(2) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  function buildEditableGitmappStarterHtml(version = "9.52.0") {
    const safeVer = String(version || "9.52.0").replace(/[^0-9.a-zA-Z-]/g, "");
    return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gitmapp Uygulaması · v${safeVer}</title>
<style>
  :root { --bg: #0c111b; --card: #151d2c; --ink: #f4f7fb; --mut: #a3b1c6; --acc: #2563eb; --ok: #10b981; --line: rgba(255,255,255,.12); }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Inter, system-ui, -apple-system, sans-serif; background: radial-gradient(circle at 18% 0%, rgba(37,99,235,.22), transparent 46%), var(--bg); color: var(--ink); min-height: 100vh; padding: 28px 20px; }
  .wrap { max-width: 920px; margin: 0 auto; display: grid; gap: 18px; }
  .hero { background: var(--card); border: 1px solid var(--line); border-radius: 22px; padding: 28px; display: grid; gap: 12px; }
  .pill { width: fit-content; padding: 4px 12px; border-radius: 999px; background: rgba(16,185,129,.16); color: #6ee7b7; font-size: 12px; font-weight: 700; }
  h1 { margin: 0; font-size: clamp(28px, 4vw, 40px); letter-spacing: -0.03em; }
  p { margin: 0; color: var(--mut); line-height: 1.55; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
  .tile { background: var(--card); border: 1px solid var(--line); border-radius: 18px; padding: 18px; }
  .tile h2 { margin: 0 0 6px; font-size: 16px; }
  .acts { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 6px; }
  button { min-height: 40px; padding: 0 18px; border-radius: 999px; border: 1px solid var(--line); background: var(--acc); color: #fff; font: 600 14px/1 Inter, system-ui, sans-serif; cursor: pointer; }
  button.alt { background: rgba(255,255,255,.07); color: var(--ink); }
  #status { font-size: 13px; color: #93c5fd; }
</style>
</head>
<body>
<main class="wrap">
  <section class="hero">
    <span class="pill">v${safeVer} · $990 Tam Sürüm · Güncellemelere Açık</span>
    <h1>Gitmapp Uygulaması Çalışma Alanı</h1>
    <p>Bu proje Gitmapp Stüdyo’da doğrudan düzenlenmek, yeni modüller eklenmek ve indirme sonrası güncelleme kanalına bağlanmak üzere hazırlandı.</p>
    <div class="acts">
      <button type="button" onclick="checkUpdate()">Güncellemeleri Denetle</button>
      <button type="button" class="alt" onclick="addModule()">Örnek Modül Ekle</button>
    </div>
    <div id="status" role="status">Kanal: stable · Güncel sürüm v${safeVer}</div>
  </section>
  <section class="grid" id="modules">
    <article class="tile"><h2>Oti Yürütme Motoru</h2><p>Uygulama, web sitesi ve oyun için 5 aşamalı onaylı çalışma planı.</p></article>
    <article class="tile"><h2>Çoklu Platform Dağıtım</h2><p>Android APK, iOS profili, PWA ve geliştirilebilir ZIP çıktısı.</p></article>
    <article class="tile"><h2>Canlı Güncelleme Kanalı</h2><p>İndirdikten sonra yeni sürümler /api/app/updates ile kontrol edilir.</p></article>
  </section>
</main>
<script>
  let modCount = 3;
  function checkUpdate() {
    document.getElementById("status").textContent = "Güncelleme kanalı açık · v${safeVer} kararlı sürüm çalışıyor.";
  }
  function addModule() {
    modCount += 1;
    const el = document.createElement("article");
    el.className = "tile";
    el.innerHTML = "<h2>Yeni Modül #" + modCount + "</h2><p>Gitmapp Stüdyo ve Oti ile bu modülü kendi iş akışına uyarla.</p>";
    document.getElementById("modules").appendChild(el);
    document.getElementById("status").textContent = modCount + " modül aktif · Gitmapp Stüdyo’da düzenlenebilir.";
  }
</script>
</body>
</html>`;
  }

  function create({ React, html, Icon, api, API, getToken, toast, copyText, version = "9.64.0", changelog = [] }) {
    const { useState, useEffect, useRef, useCallback } = React;
    const apiBase = String(API || "https://api.gitmapp.com").replace(/\/+$/, "");

    function useReducedMotion() {
      const [reduced, setReduced] = useState(() => {
        try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
      });
      useEffect(() => {
        let mq;
        try {
          mq = window.matchMedia("(prefers-reduced-motion: reduce)");
          const onChange = (e) => setReduced(!!e.matches);
          mq.addEventListener("change", onChange);
          return () => mq.removeEventListener("change", onChange);
        } catch {
          return undefined;
        }
      }, []);
      return reduced;
    }

    function GitmappVideoBanner({ onOpenPage, onDownload, onDevelop, priceUsd = PRICE_USD, version: propVer }) {
      const ver = propVer || version;
      const reducedMotion = useReducedMotion();
      const videoRef = useRef(null);
      const userPausedRef = useRef(false);
      const [inView, setInView] = useState(typeof IntersectionObserver !== "function");
      const [playing, setPlaying] = useState(false);
      const [muted, setMuted] = useState(true);

      useEffect(() => {
        const v = videoRef.current;
        if (!v || typeof IntersectionObserver !== "function") return;
        const obs = new IntersectionObserver(
          (entries) => { setInView(entries.some((e) => e.isIntersecting)); },
          { threshold: 0.15 }
        );
        obs.observe(v);
        return () => obs.disconnect();
      }, []);

      useEffect(() => {
        const v = videoRef.current;
        if (!v) return;
        if (reducedMotion || !inView) {
          v.removeAttribute("autoplay");
          v.pause();
          setPlaying(false);
        } else if (!userPausedRef.current) {
          v.muted = true;
          const p = v.play();
          if (p && typeof p.then === "function") {
            p.then(() => setPlaying(true)).catch(() => setPlaying(false));
          }
        }
      }, [reducedMotion, inView]);

      const togglePlay = () => {
        const v = videoRef.current;
        if (!v) return;
        if (v.paused) {
          userPausedRef.current = false;
          const p = v.play();
          if (p && typeof p.then === "function") p.then(() => setPlaying(true)).catch(() => {});
          else setPlaying(true);
        } else {
          userPausedRef.current = true;
          v.pause();
          setPlaying(false);
        }
      };

      const toggleMute = () => {
        const v = videoRef.current;
        if (!v) return;
        const next = !v.muted;
        v.muted = next;
        setMuted(next);
      };

      return html`<section class="gm-gmapp-banner" aria-label="Gitmapp Uygulaması tanıtım video bannerı">
        <div class="gm-gmapp-banner-stage">
          <video
            ref=${videoRef}
            class="gm-gmapp-banner-video"
            width="1280"
            height="720"
            poster=${PROMO_POSTER}
            preload=${inView ? "metadata" : "none"}
            loop
            muted=${muted}
            playsInline
            autoPlay=${!reducedMotion && inView}
            aria-label="Gitmapp tanıtım videosu"
          >
            <source src=${PROMO_VIDEO} type="video/mp4"/>
            <track kind="captions" src=${PROMO_CAPTIONS} srcLang="en" label="English"/>
          </video>
          <div class="gm-gmapp-banner-scrim" aria-hidden="true"></div>
          <div class="gm-gmapp-banner-top">
            <div class="gm-gmapp-badges">
              <span class="gm-gmapp-kicker"><${Icon} n="play" s=${12}/> Tanıtım Filmi · HD</span>
              <span class="gm-gmapp-kicker is-price">$${priceUsd} · Tek Seferlik</span>
              <span class="gm-gmapp-kicker">v${ver}</span>
            </div>
            <div class="gm-gmapp-media-ctrls">
              <button type="button" class="gm-gmapp-icon-btn" aria-label=${playing ? "Tanıtım videosunu duraklat" : "Tanıtım videosunu oynat"} title=${playing ? "Duraklat" : "Oynat"} onClick=${togglePlay}>
                <${Icon} n=${playing ? "pause" : "play"} s=${15}/>
              </button>
              <button type="button" class="gm-gmapp-icon-btn" aria-label=${muted ? "Videonun sesini aç" : "Videonun sesini kapat"} title=${muted ? "Sesi aç" : "Sesi kapat"} onClick=${toggleMute}>
                <${Icon} n=${muted ? "volumeX" : "volume"} s=${15}/>
              </button>
            </div>
          </div>
        </div>
        <div class="gm-gmapp-dock">
          <div class="gm-gmapp-dock-left">
            <img class="gm-gmapp-squircle" src=${DEFAULT_APP_ICON} width="58" height="58" alt="Gitmapp uygulama simgesi"/>
            <div class="gm-gmapp-dock-copy">
              <h2>Gitmapp</h2>
              <p>Yapay zekâ uygulama, web sitesi ve oyun stüdyosu — indir, sürekli güncelle ve Gitmapp içinde geliştir.</p>
              <div class="gm-gmapp-micro-pills">
                <span><${Icon} n="refresh" s=${11}/> Güncellemelere Açık</span>
                <span><${Icon} n="code" s=${11}/> Gitmapp’te Geliştirilebilir</span>
                <span><${Icon} n="device" s=${11}/> Android · iOS · Masaüstü</span>
              </div>
            </div>
          </div>
          <div class="gm-gmapp-dock-acts">
            <button type="button" class="gm-gas-btn is-primary" onClick=${onDownload || onOpenPage}>
              <${Icon} n="download" s=${15}/> $${priceUsd} · İndir
            </button>
            <button type="button" class="gm-gas-btn is-glass" onClick=${onOpenPage}>
              <${Icon} n="external" s=${14}/> Tanıtım Sayfası
            </button>
            ${onDevelop && html`<button type="button" class="gm-gas-btn is-glass" onClick=${onDevelop}>
              <${Icon} n="sparkles" s=${14}/> Stüdyo’da Geliştir
            </button>`}
          </div>
        </div>
      </section>`;
    }

    function AppEditionCheckoutModal({ auth, openAuth, close, editionData, onPurchased }) {
      const dlgRef = useRef(null);
      const [method, setMethod] = useState(editionData?.methods?.card ? "card" : "havale");
      const [havaleCur, setHavaleCur] = useState("usd");
      const [profile, setProfile] = useState(() => editionData?.billingProfile || {
        fullName: auth?.user?.name || "",
        email: auth?.user?.email || "",
        country: "TR",
        companyName: "",
        taxOffice: "",
        taxId: "",
      });
      const [busy, setBusy] = useState(false);
      const [hv, setHv] = useState(null);
      const [err, setErr] = useState("");

      useEffect(() => {
        const dlg = dlgRef.current;
        if (dlg && !dlg.open) {
          try { dlg.showModal(); } catch {}
        }
        return () => { if (dlg?.open) try { dlg.close(); } catch {} };
      }, []);

      const prod = editionData?.product || {
        title: "Gitmapp Uygulaması · Tam Sürüm",
        priceUsdCents: PRICE_USD_CENTS,
        priceTryKurus: Math.round(PRICE_USD * 35.5 * 100),
        credits: 5000,
      };
      const methods = editionData?.methods || { card: false, havale: null };
      const shownPrice = method === "card" || havaleCur === "usd"
        ? fmtUsd(prod.priceUsdCents)
        : fmtTry(prod.priceTryKurus);

      const submit = async (e) => {
        e.preventDefault();
        if (!auth?.user) {
          close();
          openAuth?.("Gitmapp Uygulaması ($990) lisansını satın almak için giriş yap.");
          return;
        }
        setBusy(true);
        setErr("");
        try {
          const currency = method === "card" ? "usd" : havaleCur;
          const amount = currency === "usd" ? prod.priceUsdCents : prod.priceTryKurus;
          const res = await api("POST", "/api/billing/app-edition-checkout", {
            method,
            currency,
            billingProfile: profile,
            returnUrl: location.origin + location.pathname,
            quote: { amount, currency },
            termsAccepted: true,
          });
          if (res.url) {
            location.href = res.url;
            return;
          }
          setHv(res);
          onPurchased?.(res);
        } catch (ex) {
          setErr(ex.message || "Ödeme başlatılamadı.");
        } finally {
          setBusy(false);
        }
      };

      return html`<dialog ref=${dlgRef} class="gm-gas-dialog" aria-label="Gitmapp Uygulaması $990 satın alma" onCancel=${(e) => { e.preventDefault(); close(); }} onClick=${(e) => { if (e.target === dlgRef.current) close(); }}>
        <div class="gm-gas-dialog-inner">
          <div class="gm-gas-dialog-hd">
            <div>
              <b>${prod.title} · ${fmtUsd(prod.priceUsdCents)}</b>
              <div style=${{ fontSize: "12.5px", color: "var(--gas-muted)" }}>Tek seferlik lisans · ${(prod.credits || 5000).toLocaleString("tr-TR")} kredi · Sürekli güncelleme</div>
            </div>
            <button type="button" class="gm-gas-carousel-btn" aria-label="Satın alma penceresini kapat" onClick=${close}>
              <${Icon} n="x" s=${16}/>
            </button>
          </div>
          ${hv ? html`<div class="gm-gas-panel" style=${{ padding: "14px" }}>
            <b>Havale/EFT Talebin Oluşturuldu</b>
            <p>Açıklama alanına <code>${hv.payment.id}</code> yazarak <b>${hv.payment.currency === "usd" ? fmtUsd(hv.payment.amount) : fmtTry(hv.payment.amount)}</b> gönder. Onaylandıktan sonra lisans anahtarın ve indirme hakların aktifleşir.</p>
            ${hv.havale?.iban && html`<div class="gm-gas-hash"><span>IBAN:</span><code>${hv.havale.iban}</code><button type="button" class="gm-gas-btn is-sm" onClick=${() => copyText?.(hv.havale.iban, toast, "IBAN kopyalandı")}>Kopyala</button></div>`}
            <div class="gm-appstore-header-acts">
              <button type="button" class="gm-gas-btn is-primary" onClick=${close}>Tamam</button>
            </div>
          </div>` : html`<form onSubmit=${submit} style=${{ display: "grid", gap: "12px" }}>
            <div class="gm-appstore-header-acts">
              <button type="button" class=${"gm-gas-btn is-sm" + (method === "card" ? " is-primary" : "")} aria-pressed=${method === "card"} onClick=${() => setMethod("card")}>Kart (Stripe · USD)</button>
              <button type="button" class=${"gm-gas-btn is-sm" + (method === "havale" ? " is-primary" : "")} aria-pressed=${method === "havale"} onClick=${() => setMethod("havale")}>Havale / EFT</button>
              ${method === "havale" && html`<button type="button" class="gm-gas-btn is-sm" onClick=${() => setHavaleCur((c) => c === "usd" ? "try" : "usd")}>Para birimi: ${havaleCur.toUpperCase()}</button>`}
            </div>
            <div class="gm-gas-form-grid">
              <div class="gm-gas-field">
                <label for="gas-fullName">Ad Soyad / Yetkili</label>
                <input id="gas-fullName" class="gm-gas-input" required value=${profile.fullName || ""} onInput=${(e) => setProfile({ ...profile, fullName: e.target.value })} placeholder="Ad Soyad"/>
              </div>
              <div class="gm-gas-field">
                <label for="gas-email">Fatura E-postası</label>
                <input id="gas-email" class="gm-gas-input" type="email" required value=${profile.email || ""} onInput=${(e) => setProfile({ ...profile, email: e.target.value })} placeholder="ornek@firma.com"/>
              </div>
              <div class="gm-gas-field">
                <label for="gas-company">Şirket Ünvanı (İsteğe bağlı)</label>
                <input id="gas-company" class="gm-gas-input" value=${profile.companyName || ""} onInput=${(e) => setProfile({ ...profile, companyName: e.target.value })} placeholder="Firma Adı"/>
              </div>
              <div class="gm-gas-field">
                <label for="gas-taxId">VKN / TCKN (İsteğe bağlı)</label>
                <input id="gas-taxId" class="gm-gas-input" value=${profile.taxId || ""} onInput=${(e) => setProfile({ ...profile, taxId: e.target.value })} placeholder="Vergi veya Kimlik No"/>
              </div>
            </div>
            ${!methods.card && method === "card" && html`<p style=${{ margin: 0, fontSize: "12.5px", color: "var(--gas-muted)" }}>Kart ödemesi şu an yapılandırılmamışsa Havale/EFT seçeneğini kullanabilir ya da mevcut lisans anahtarını etkinleştirebilirsin.</p>`}
            ${err && html`<p role="alert" style=${{ margin: 0, fontSize: "13px", color: "#f87171" }}>${err}</p>`}
            <div class="gm-appstore-header-acts" style=${{ justifyContent: "space-between", alignItems: "center" }}>
              <strong style=${{ fontSize: "18px" }}>Toplam: ${shownPrice}</strong>
              <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button type="button" class="gm-gas-btn" onClick=${close}>Vazgeç</button>
                <button type="submit" class="gm-gas-btn is-primary" disabled=${busy || (method === "card" && !methods.card && !auth?.user)}>
                  ${busy ? "Hazırlanıyor…" : auth?.user ? `${shownPrice} ile Ödemeye Geç` : "Giriş Yap ve Satın Al"}
                </button>
              </div>
            </div>
          </form>`}
        </div>
      </dialog>`;
    }

    function GitmappAppStorePage({ auth, openAuth, installed, installApp, go, backToStore, onOpenExample, initialAction = "" }) {
      const reducedMotion = useReducedMotion();
      const videoRef = useRef(null);
      const trackRef = useRef(null);
      const lightboxRef = useRef(null);
      const [playing, setPlaying] = useState(false);
      const [muted, setMuted] = useState(true);
      const [activeSlide, setActiveSlide] = useState(0);
      const [announce, setAnnounce] = useState("");
      const [lightboxShot, setLightboxShot] = useState(null);
      const [meta, setMeta] = useState(null);
      const [edition, setEdition] = useState(null);
      const [updateInfo, setUpdateInfo] = useState(null);
      const [checkingUpd, setCheckingUpd] = useState(false);
      const [autoCheck, setAutoCheck] = useState(() => {
        try { return localStorage.getItem("gm:appAutoUpdateCheck") !== "0"; } catch { return true; }
      });
      const [checkoutOpen, setCheckoutOpen] = useState(false);
      const [licKey, setLicKey] = useState("");
      const [licBusy, setLicBusy] = useState(false);

      useEffect(() => {
        let alive = true;
        api("GET", "/api/app/download/meta").then((d) => { if (alive) setMeta(d); }).catch(() => {});
        api("GET", "/api/app/edition").then((d) => { if (alive) setEdition(d); }).catch(() => {});
        return () => { alive = false; };
      }, [auth?.user?.id]);

      useEffect(() => {
        if (initialAction === "indir") {
          setTimeout(() => document.getElementById("gm-app-downloads")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" }), 120);
        } else if (initialAction === "gelistir" && onOpenExample) {
          onOpenExample({
            title: "Gitmapp Uygulaması",
            kind: "app",
            html: buildEditableGitmappStarterHtml(version),
            templatePrompt: "Gitmapp Uygulaması geliştirilebilir başlangıç çalışma alanı",
          });
        }
      }, [initialAction]);

      useEffect(() => {
        const dlg = lightboxRef.current;
        if (!dlg) return;
        if (lightboxShot && !dlg.open) {
          try { dlg.showModal(); } catch {}
        } else if (!lightboxShot && dlg.open) {
          try { dlg.close(); } catch {}
        }
      }, [lightboxShot]);

      const togglePlay = () => {
        const v = videoRef.current;
        if (!v) return;
        if (v.paused) {
          const p = v.play();
          if (p && typeof p.then === "function") p.then(() => setPlaying(true)).catch(() => {});
          else setPlaying(true);
        } else {
          v.pause();
          setPlaying(false);
        }
      };

      const toggleMute = () => {
        const v = videoRef.current;
        if (!v) return;
        v.muted = !v.muted;
        setMuted(v.muted);
      };

      const goSlide = useCallback((idx) => {
        const track = trackRef.current;
        if (!track) return;
        const clamped = Math.max(0, Math.min(SCREENSHOTS.length - 1, idx));
        const slide = track.children[clamped];
        if (!slide) return;
        track.scrollTo({ left: slide.offsetLeft - track.offsetLeft, behavior: reducedMotion ? "auto" : "smooth" });
        setActiveSlide(clamped);
        setAnnounce(`${clamped + 1} / ${SCREENSHOTS.length}: ${SCREENSHOTS[clamped].title}`);
      }, [reducedMotion]);

      const syncSlideOnScroll = () => {
        const track = trackRef.current;
        if (!track) return;
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < track.children.length; i++) {
          const child = track.children[i];
          const dist = Math.abs((child.offsetLeft - track.offsetLeft) - track.scrollLeft);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i;
          }
        }
        if (bestIdx !== activeSlide) setActiveSlide(bestIdx);
      };

      const checkUpdates = async () => {
        setCheckingUpd(true);
        try {
          const data = await api("GET", `/api/app/updates?current=${encodeURIComponent(version)}`);
          setUpdateInfo(data);
          toast?.(data.updateAvailable ? `Yeni sürüm hazır: v${data.latestVersion}` : `Uygulaman güncel (v${data.latestVersion || version})`);
        } catch (ex) {
          setUpdateInfo({ ok: false, error: ex.message || "Güncelleme kanalı şu an ulaşılamıyor." });
        } finally {
          setCheckingUpd(false);
        }
      };

      const toggleAutoCheck = (e) => {
        const on = !!e.target.checked;
        setAutoCheck(on);
        try { localStorage.setItem("gm:appAutoUpdateCheck", on ? "1" : "0"); } catch {}
      };

      const openEditableInStudio = () => {
        if (!onOpenExample) { go?.("studio"); return; }
        onOpenExample({
          title: "Gitmapp Uygulaması",
          kind: "app",
          html: buildEditableGitmappStarterHtml(version),
          templatePrompt: "Gitmapp Uygulaması üzerinde yeni modül ve ekran geliştir",
        });
      };

      const activateLicense = async (e) => {
        e.preventDefault();
        if (!auth?.user) {
          openAuth?.("Lisans anahtarını etkinleştirmek için giriş yap.");
          return;
        }
        const clean = licKey.trim().toUpperCase();
        if (!clean) return;
        setLicBusy(true);
        try {
          const j = await api("POST", "/api/billing/app-edition-activate", { licenseKey: clean });
          setEdition((prev) => ({ ...(prev || {}), license: j.license }));
          setLicKey("");
          toast?.("Gitmapp Uygulaması lisansın etkinleştirildi.");
        } catch (ex) {
          toast?.(ex.message || "Lisans anahtarı doğrulanamadı.");
        } finally {
          setLicBusy(false);
        }
      };

      const sharePage = async () => {
        const url = location.origin + location.pathname + "#app/gitmapp";
        try {
          if (navigator.share) {
            await navigator.share({ title: "Gitmapp Uygulaması ($990)", text: "Tanıtım, indirme ve Gitmapp’te geliştirme sayfası", url });
            return;
          }
          copyText ? copyText(url, toast, "Sayfa bağlantısı kopyalandı") : await navigator.clipboard?.writeText(url);
        } catch {}
      };

      const p = meta?.platforms || {};
      const apkUrl = p.androidApk?.url || `${apiBase}/api/app/download/gitmapp-android.apk`;
      const iosUrl = p.iosProfile?.url || `${apiBase}/api/app/download/gitmapp-ios.mobileconfig`;
      const devZipUrl = p.developableBundle?.url || `${apiBase}/api/app/download/gitmapp-developable-bundle.zip`;
      const prod = edition?.product || { priceUsdCents: PRICE_USD_CENTS, priceTryKurus: Math.round(PRICE_USD * 35.5 * 100), credits: 5000 };
      const activeLic = edition?.license?.status === "active" ? edition.license : null;
      const latestNotes = Array.isArray(changelog) ? changelog.slice(0, 3) : [];
      const priceLabel = fmtUsd(prod.priceUsdCents);

      return html`<article class="gm-appstore" aria-label="Gitmapp Uygulaması tanıtım ve indirme sayfası">
        <div class="gm-appstore-topbar">
          <button type="button" class="gm-appstore-back" onClick=${backToStore || (() => go?.("magaza"))}>
            <${Icon} n="chevLeft" s=${16}/> Keşfet
          </button>
          <div class="gm-appstore-topmeta">
            <span class="gm-gas-pill is-ok"><${Icon} n="refresh" s=${12}/> v${version} · Güncellemelere Açık</span>
            <button type="button" class="gm-gas-btn is-sm" onClick=${sharePage}>
              <${Icon} n="share" s=${14}/> Paylaş
            </button>
          </div>
        </div>

        <section class="gm-appstore-cinema" aria-label="Gitmapp tanıtım videosu">
          <video
            ref=${videoRef}
            width="1280"
            height="720"
            poster=${PROMO_POSTER}
            preload="metadata"
            controls
            playsInline
            muted=${muted}
            aria-label="Gitmapp resmi tanıtım filmi"
          >
            <source src=${PROMO_VIDEO} type="video/mp4"/>
            <track kind="captions" src=${PROMO_CAPTIONS} srcLang="en" label="English"/>
          </video>
          <div class="gm-appstore-cinema-scrim" aria-hidden="true"></div>
          <div class="gm-appstore-cinema-bar">
            <div class="gm-gmapp-badges">
              <span class="gm-gmapp-kicker"><${Icon} n="play" s=${12}/> Tanıtım Filmi · HD</span>
            </div>
            <a class="gm-gas-btn is-glass is-sm" href=${PROMO_VIDEO} download="gitmapp-tanitim.mp4">
              <${Icon} n="download" s=${14}/> Tanıtım Videosunu İndir
            </a>
          </div>
        </section>

        <header class="gm-appstore-header">
          <img class="gm-appstore-appicon" src=${DEFAULT_APP_ICON} width="96" height="96" alt="Gitmapp uygulama simgesi"/>
          <div class="gm-appstore-titlebox">
            <div class="gm-appstore-devline">
              <strong>Gitmapp Teknoloji</strong>
              <span>·</span>
              <span>Resmi Uygulama & Stüdyo Paketi</span>
            </div>
            <h1>Gitmapp</h1>
            <p class="gm-appstore-subtitle">Yapay zekâ ile uygulama, web sitesi ve oyun üret; indir, sürekli güncelle ve Gitmapp içinde dilediğin gibi geliştir.</p>
            <div class="gm-appstore-header-acts">
              ${activeLic
                ? html`<span class="gm-gas-key">${activeLic.licenseKey}</span>`
                : html`<button type="button" class="gm-gas-btn is-primary" onClick=${() => setCheckoutOpen(true)}>
                  <${Icon} n="sparkles" s=${15}/> ${priceLabel} · Satın Al ve Lisansla
                </button>`}
              <button type="button" class="gm-gas-btn" onClick=${() => document.getElementById("gm-app-downloads")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" })}>
                <${Icon} n="download" s=${15}/> Uygulamayı İndir
              </button>
              <button type="button" class="gm-gas-btn" onClick=${openEditableInStudio}>
                <${Icon} n="code" s=${15}/> Gitmapp’te Geliştir
              </button>
            </div>
          </div>
          <div class="gm-appstore-pricebox">
            <span class="gm-gas-pill is-ok">Tam Sürüm</span>
            <div class="gm-appstore-price">${priceLabel}<small>USD</small></div>
            <small style=${{ color: "var(--gas-muted)", fontSize: "12px" }}>Tek seferlik · ≈ ${fmtTry(prod.priceTryKurus)}</small>
            <small style=${{ color: "var(--gas-muted)", fontSize: "11.5px" }}>${(prod.credits || 5000).toLocaleString("tr-TR")} kredi dahil</small>
          </div>
        </header>

        <dl class="gm-appstore-meta" aria-label="Uygulama teknik bilgileri">
          <div><dt>FİYAT</dt><dd>${priceLabel}</dd><small>Tek seferlik</small></div>
          <div><dt>SÜRÜM</dt><dd>v${version}</dd><small>Kararlı kanal</small></div>
          <div><dt>GÜNCELLEME</dt><dd>Sürekli Açık</dd><small>Canlı denetim</small></div>
          <div><dt>GELİŞTİRME</dt><dd>Gitmapp’e Açık</dd><small>Stüdyo + Git</small></div>
          <div><dt>PLATFORM</dt><dd>Android · iOS · Web</dd><small>APK / Profil / ZIP</small></div>
          <div><dt>DİL</dt><dd>Türkçe / EN</dd><small>Tam destek</small></div>
        </dl>

        <section class="gm-appstore-sec" role="region" aria-roledescription="carousel" aria-label="Uygulama ekran görüntüleri">
          <div class="gm-appstore-sec-hd">
            <div>
              <h2>Ekran Görüntüleri</h2>
              <p>Masaüstü, tablet ve mobil (390px) gerçek uygulama arayüzlerini kaydır veya büyüt.</p>
            </div>
            <div class="gm-gas-carousel-nav">
              <button type="button" class="gm-gas-carousel-btn" aria-label="Önceki ekran görüntüsü" disabled=${activeSlide === 0} onClick=${() => goSlide(activeSlide - 1)}>
                <${Icon} n="chevLeft" s=${16}/>
              </button>
              <button type="button" class="gm-gas-carousel-btn" aria-label="Sonraki ekran görüntüsü" disabled=${activeSlide >= SCREENSHOTS.length - 1} onClick=${() => goSlide(activeSlide + 1)}>
                <${Icon} n="chevRight" s=${16}/>
              </button>
            </div>
          </div>
          <div class="gm-gas-track" ref=${trackRef} onScroll=${syncSlideOnScroll} tabindex="0" role="group" aria-label="Ekran görüntüleri galerisi">
            ${SCREENSHOTS.map((shot, idx) => html`<figure key=${shot.id} class=${"gm-gas-slide" + (shot.phone ? " is-phone" : "")} role="group" aria-roledescription="slide" aria-label=${`${idx + 1} / ${SCREENSHOTS.length}: ${shot.title}`}>
              <button type="button" class="gm-gas-shot-btn" aria-label=${shot.title + " ekran görüntüsünü büyüt"} onClick=${() => setLightboxShot(shot)}>
                <img src=${shot.src} alt=${shot.title} loading=${idx < 3 ? "eager" : "lazy"}/>
              </button>
              <figcaption>
                <b>${shot.title}</b>
                <small>${shot.sub}</small>
              </figcaption>
            </figure>`)}
          </div>
          <nav class="gm-gas-markers" aria-label="Ekran görüntüsü seç">
            ${SCREENSHOTS.map((shot, idx) => html`<button key=${shot.id} type="button" aria-label=${`${idx + 1}. ekran: ${shot.title}`} aria-current=${activeSlide === idx ? "true" : undefined} onClick=${() => goSlide(idx)}></button>`)}
          </nav>
          <p class="gm-gas-sr" role="status" aria-live="polite">${announce}</p>
        </section>

        <section class="gm-appstore-sec" aria-labelledby="gm-gas-features-title">
          <div class="gm-appstore-sec-hd">
            <div>
              <h2 id="gm-gas-features-title">Tüm Özellikler</h2>
              <p>App Store ve Google Play Store kalitesinde tek çalışma alanı, uçtan uca üretim ve sürekli güncelleme.</p>
            </div>
          </div>
          <div class="gm-gas-features">
            ${FEATURES.map((f) => html`<article key=${f.title} class="gm-gas-feat-card">
              <span class="gm-gas-feat-ic" aria-hidden="true"><${Icon} n=${f.icon} s=${20}/></span>
              <h3>${f.title}</h3>
              <p>${f.desc}</p>
            </article>`)}
          </div>
        </section>

        <section class="gm-appstore-sec" id="gm-app-downloads" aria-labelledby="gm-gas-dl-title">
          <div class="gm-appstore-sec-hd">
            <div>
              <h2 id="gm-gas-dl-title">İndir, Güncelle ve Gitmapp ile Geliştir</h2>
              <p>İstediğin platforma hemen kur; indirdikten sonra güncellemelere açık kalır ve Gitmapp içinde düzenlenebilir.</p>
            </div>
          </div>
          <div class="gm-gas-dl-grid">
            <article class="gm-gas-dl-card">
              <div class="gm-gas-dl-head">
                <h3><${Icon} n="phone" s=${18}/> Android APK</h3>
                <span class="gm-gas-pill is-ok">v2 İmzalı</span>
              </div>
              <p>Android 7.0+ için doğrudan kurulabilir <code>com.gitmapp.studio</code> paketi. Sesli Oti ve dosya yükleme destekli.</p>
              ${p.androidApk?.sha256 && html`<div class="gm-gas-hash"><span>SHA-256:</span><code>${p.androidApk.sha256}</code><button type="button" class="gm-gas-btn is-sm" aria-label="Android APK SHA-256 kopyala" onClick=${() => copyText?.(p.androidApk.sha256, toast, "APK SHA-256 kopyalandı")}>Kopyala</button></div>`}
              <div class="gm-gas-dl-acts">
                <a class="gm-gas-btn is-primary is-sm" href=${apkUrl} download><${Icon} n="download" s=${14}/> APK İndir</a>
                ${p.androidApk?.bytes && html`<span class="gm-gas-pill">${fmtSize(p.androidApk.bytes)}</span>`}
              </div>
            </article>

            <article class="gm-gas-dl-card">
              <div class="gm-gas-dl-head">
                <h3><${Icon} n="device" s=${18}/> iPhone & iPad</h3>
                <span class="gm-gas-pill is-ok">iOS 16+</span>
              </div>
              <p>Apple WebClip profiliyle ana ekrana tam ekran kur veya Safari’den <b>Paylaş › Ana Ekrana Ekle</b> adımlarını izle.</p>
              ${p.iosProfile?.sha256 && html`<div class="gm-gas-hash"><span>SHA-256:</span><code>${p.iosProfile.sha256}</code><button type="button" class="gm-gas-btn is-sm" aria-label="iOS profil SHA-256 kopyala" onClick=${() => copyText?.(p.iosProfile.sha256, toast, "iOS SHA-256 kopyalandı")}>Kopyala</button></div>`}
              <div class="gm-gas-dl-acts">
                <a class="gm-gas-btn is-primary is-sm" href=${iosUrl} download><${Icon} n="download" s=${14}/> iOS Profili İndir</a>
              </div>
            </article>

            <article class="gm-gas-dl-card">
              <div class="gm-gas-dl-head">
                <h3><${Icon} n="monitor" s=${18}/> Masaüstü & PWA</h3>
                <span class="gm-gas-pill">Otomatik</span>
              </div>
              <p>macOS, Windows ve Linux’ta bağımsız pencere olarak kur; tarayıcı üzerinden anında güncelleme alır.</p>
              <div class="gm-gas-dl-acts">
                <button type="button" class="gm-gas-btn is-primary is-sm" onClick=${() => {
                  if (installed) { toast?.("Gitmapp zaten cihazında kurulu."); return; }
                  if (window.__gmInstallPrompt || window.GMD?.installEvt) installApp?.();
                  else toast?.("Tarayıcı adres çubuğundaki Yükle simgesinden kurabilirsin.");
                }}><${Icon} n="download" s=${14}/> ${installed ? "Kurulu" : "Cihaza Kur"}</button>
              </div>
            </article>

            <article class="gm-gas-dl-card is-featured">
              <div class="gm-gas-dl-head">
                <h3><${Icon} n="code" s=${18}/> Geliştirilebilir Paket</h3>
                <span class="gm-gas-pill is-ok">ZIP + Manifest</span>
              </div>
              <p><code>gitmapp-manifest.json</code>, canlı güncelleme denetleyicisi, Service Worker ve düzenlenebilir HTML5 uygulama kabuğu içerir.</p>
              ${p.developableBundle?.sha256 && html`<div class="gm-gas-hash"><span>SHA-256:</span><code>${p.developableBundle.sha256}</code><button type="button" class="gm-gas-btn is-sm" aria-label="Geliştirilebilir ZIP SHA-256 kopyala" onClick=${() => copyText?.(p.developableBundle.sha256, toast, "ZIP SHA-256 kopyalandı")}>Kopyala</button></div>`}
              <div class="gm-gas-dl-acts">
                <a class="gm-gas-btn is-primary is-sm" href=${devZipUrl} download><${Icon} n="download" s=${14}/> Paketi İndir (.zip)</a>
                ${p.developableBundle?.bytes && html`<span class="gm-gas-pill">${fmtSize(p.developableBundle.bytes)}</span>`}
              </div>
            </article>
          </div>

          <div class="gm-gas-devbox">
            <div class="gm-gas-devbox-hd">
              <div>
                <h3>Gitmapp Tarafından Geliştirilebilir</h3>
                <p>İndirdiğin sürüm kapalı kutu değildir: Gitmapp Stüdyo ve Oti ile yeni modül, tema ve ekran ekleyip yayınlayabilirsin.</p>
              </div>
              <button type="button" class="gm-gas-btn is-primary" onClick=${openEditableInStudio}>
                <${Icon} n="sparkles" s=${15}/> Gitmapp Stüdyo’da Aç ve Geliştir
              </button>
            </div>
            <ol class="gm-gas-devsteps">
              <li><span>1</span><div><b>İndir ya da Stüdyo’da aç</b><small>Geliştirilebilir ZIP paketini al veya tek tıkla editöre aktar.</small></div></li>
              <li><span>2</span><div><b>Oti ile özelleştir</b><small>Yeni modül, renk teması, iş akışı ve bağlantı ekle.</small></div></li>
              <li><span>3</span><div><b>Güncelle ve yayınla</b><small>Dal/PR incelemesiyle yeni sürümü güncelleme kanalına çıkar.</small></div></li>
            </ol>
          </div>
        </section>

        <section class="gm-gas-split" aria-label="Güncelleme kanalı ve lisans yönetimi">
          <div class="gm-gas-panel">
            <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
              <h3>Yenilikler & Canlı Güncelleme Kanalı</h3>
              <span class="gm-gas-pill is-ok">Kanal: stable</span>
            </div>
            <p>Uygulamayı indirdikten sonra yeni sürümler, güvenlik iyileştirmeleri ve Oti geliştirmeleri <code>/api/app/updates</code> kanalından açık olarak takip edilir.</p>
            <div class="gm-gas-upd-status" role="status" aria-live="polite">
              <span>${
                updateInfo?.error
                  ? updateInfo.error
                  : updateInfo?.ok
                    ? (updateInfo.updateAvailable ? `Yeni sürüm mevcut: v${updateInfo.latestVersion}` : `Uygulaman güncel · v${updateInfo.latestVersion}`)
                    : `Mevcut sürüm: v${version} · Güncellemelere açık`
              }</span>
              <button type="button" class="gm-gas-btn is-sm" disabled=${checkingUpd} onClick=${checkUpdates}>
                <${Icon} n="refresh" s=${13}/> ${checkingUpd ? "Denetleniyor…" : "Güncellemeleri Denetle"}
              </button>
            </div>
            <label class="gm-gas-toggle">
              <input type="checkbox" aria-label="Açılışta yeni sürümleri otomatik kontrol et" checked=${autoCheck} onChange=${toggleAutoCheck}/>
              Açılışta yeni sürümleri otomatik kontrol et
            </label>
            ${latestNotes.length > 0 && html`<ul class="gm-gas-notes">
              ${latestNotes.map((entry) => html`<li key=${entry.v}><b>v${entry.v} · ${entry.date}</b><span>${entry.items?.[0] || ""}</span></li>`)}
            </ul>`}
          </div>

          <div class="gm-gas-panel">
            <h3>${priceLabel} Lisans Kapsamı & Aktivasyon</h3>
            <p>Tek seferlik ticari lisans: tüm platform paketleri, sürekli güncellemeler, Gitmapp Stüdyo geliştirilebilirliği ve ${(prod.credits || 5000).toLocaleString("tr-TR")} başlangıç kredisi dahil.</p>
            ${activeLic
              ? html`<div style=${{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <span class="gm-gas-key">${activeLic.licenseKey}</span>
                <button type="button" class="gm-gas-btn is-sm" onClick=${() => copyText?.(activeLic.licenseKey, toast, "Lisans anahtarı kopyalandı")}>Kopyala</button>
              </div>`
              : html`<div class="gm-appstore-header-acts">
                <button type="button" class="gm-gas-btn is-primary" onClick=${() => setCheckoutOpen(true)}>
                  <${Icon} n="sparkles" s=${14}/> ${priceLabel} Satın Al
                </button>
              </div>
              <form class="gm-gas-license-form" onSubmit=${activateLicense}>
                <input class="gm-gas-input" aria-label="Gitmapp Uygulaması lisans anahtarı" placeholder="GM-APP-XXXX-XXXX-XXXX" value=${licKey} onInput=${(e) => setLicKey(e.target.value)}/>
                <button type="submit" class="gm-gas-btn is-sm" disabled=${licBusy || !licKey.trim()}>
                  ${licBusy ? "Kontrol…" : "Etkinleştir"}
                </button>
              </form>`}
            <p style=${{ fontSize: "12px" }}>İndirme merkezinin tam sürümünü görmek için <button type="button" style=${{ border: 0, background: "transparent", color: "var(--gas-accent)", padding: 0, font: "inherit", textDecoration: "underline", cursor: "pointer" }} onClick=${() => go?.("indir")}>Uygulamayı İndir</button> ekranına geçebilirsin.</p>
          </div>
        </section>

        <section class="gm-appstore-sec" aria-label="Veri güvenliği ve gizlilik">
          <div class="gm-gas-privacy">
            <div><${Icon} n="lock" s=${20}/><div><b>İmzalı & SHA-256 Doğrulanmış</b><small>APK, profil ve geliştirilebilir ZIP paketleri özet doğrulamasıyla sunulur.</small></div></div>
            <div><${Icon} n="shield" s=${20}/><div><b>Onaylı Geliştirme & Dal Güvenliği</b><small>Ajanlar yalnız kendi dalında çalışır; yayın her zaman senin onayını bekler.</small></div></div>
            <div><${Icon} n="user" s=${20}/><div><b>Şeffaf Veri Kontrolü</b><small>Hesap ve fatura verileri en az düzeyde tutulur; dilediğin an dışa aktarılabilir.</small></div></div>
          </div>
        </section>

        <dialog ref=${lightboxRef} class="gm-gas-dialog" aria-label="Ekran görüntüsü önizlemesi" onCancel=${(e) => { e.preventDefault(); setLightboxShot(null); }} onClick=${(e) => { if (e.target === lightboxRef.current) setLightboxShot(null); }}>
          ${lightboxShot && html`<div class="gm-gas-dialog-inner">
            <div class="gm-gas-dialog-hd">
              <div><b>${lightboxShot.title}</b><div style=${{ fontSize: "12.5px", color: "var(--gas-muted)" }}>${lightboxShot.sub}</div></div>
              <button type="button" class="gm-gas-carousel-btn" aria-label="Önizlemeyi kapat" onClick=${() => setLightboxShot(null)}><${Icon} n="x" s=${16}/></button>
            </div>
            <img class="gm-gas-lightbox-img" src=${lightboxShot.src} alt=${lightboxShot.title}/>
          </div>`}
        </dialog>

        ${checkoutOpen && html`<${AppEditionCheckoutModal}
          auth=${auth}
          openAuth=${openAuth}
          close=${() => setCheckoutOpen(false)}
          editionData=${edition}
          onPurchased=${() => api("GET", "/api/app/edition").then(setEdition).catch(() => {})}
        />`}
      </article>`;
    }

    function KocariCheckoutModal({ auth, openAuth, close, data, onPurchased }) {
      const dlgRef = useRef(null);
      const [method, setMethod] = useState(data?.methods?.card ? "card" : "havale");
      const [havaleCur, setHavaleCur] = useState("usd");
      const [profile, setProfile] = useState(() => data?.billingProfile || {
        fullName: auth?.user?.name || "",
        email: auth?.user?.email || "",
        country: "TR",
        companyName: "",
        taxOffice: "",
        taxId: "",
      });
      const [busy, setBusy] = useState(false);
      const [hv, setHv] = useState(null);
      const [err, setErr] = useState("");

      useEffect(() => {
        const dlg = dlgRef.current;
        if (dlg && !dlg.open) {
          try { dlg.showModal(); } catch {}
        }
        return () => { if (dlg?.open) try { dlg.close(); } catch {} };
      }, []);

      const prod = data?.product || {
        title: "Koçari · Restoran & Mutfak Yönetim Sistemi",
        priceUsdCents: KOCARI_PRICE_USD_CENTS,
        priceTryKurus: Math.round(KOCARI_PRICE_USD * 35.5 * 100),
        credits: 0,
      };
      const methods = data?.methods || { card: false, havale: null };
      const shownPrice = method === "card" || havaleCur === "usd"
        ? fmtUsd(prod.priceUsdCents)
        : fmtTry(prod.priceTryKurus);

      const submit = async (e) => {
        e.preventDefault();
        if (!auth?.user) {
          close();
          openAuth?.("Koçari ($400) ticari lisansını satın almak için giriş yap.");
          return;
        }
        setBusy(true);
        setErr("");
        try {
          const currency = method === "card" ? "usd" : havaleCur;
          const amount = currency === "usd" ? prod.priceUsdCents : prod.priceTryKurus;
          const res = await api("POST", "/api/billing/kocari-checkout", {
            method,
            currency,
            billingProfile: profile,
            returnUrl: location.origin + location.pathname,
            quote: { amount, currency },
            termsAccepted: true,
          });
          if (res.url) {
            location.href = res.url;
            return;
          }
          setHv(res);
          onPurchased?.(res);
        } catch (ex) {
          setErr(ex.message || "Ödeme başlatılamadı.");
        } finally {
          setBusy(false);
        }
      };

      return html`<dialog ref=${dlgRef} class="gm-gas-dialog" aria-label="Koçari $400 satın alma" onCancel=${(e) => { e.preventDefault(); close(); }} onClick=${(e) => { if (e.target === dlgRef.current) close(); }}>
        <div class="gm-gas-dialog-inner">
          <div class="gm-gas-dialog-hd">
            <div>
              <b>${prod.title} · ${fmtUsd(prod.priceUsdCents)}</b>
              <div style=${{ fontSize: "12.5px", color: "var(--gas-muted)" }}>Tek seferlik ticari lisans · 16 modül · Docker + SQL kurulum paketi dahil</div>
            </div>
            <button type="button" class="gm-gas-carousel-btn" aria-label="Satın alma penceresini kapat" onClick=${close}>
              <${Icon} n="x" s=${16}/>
            </button>
          </div>
          ${hv ? html`<div class="gm-gas-panel" style=${{ padding: "14px" }}>
            <b>Havale/EFT Talebin Oluşturuldu</b>
            <p>Açıklama alanına <code>${hv.payment.id}</code> yazarak <b>${hv.payment.currency === "usd" ? fmtUsd(hv.payment.amount) : fmtTry(hv.payment.amount)}</b> gönder. Onaylandıktan sonra lisans anahtarın (<code>GM-KOC-...</code>) ve tam kurulum paketi indirme hakkın aktifleşir.</p>
            ${hv.havale?.iban && html`<div class="gm-gas-hash"><span>IBAN:</span><code>${hv.havale.iban}</code><button type="button" class="gm-gas-btn is-sm" onClick=${() => copyText?.(hv.havale.iban, toast, "IBAN kopyalandı")}>Kopyala</button></div>`}
            <div class="gm-appstore-header-acts">
              <button type="button" class="gm-gas-btn is-primary" onClick=${close}>Tamam</button>
            </div>
          </div>` : html`<form onSubmit=${submit} style=${{ display: "grid", gap: "12px" }}>
            <div class="gm-appstore-header-acts">
              <button type="button" class=${"gm-gas-btn is-sm" + (method === "card" ? " is-primary" : "")} aria-pressed=${method === "card"} onClick=${() => setMethod("card")}>Kart (Stripe · USD)</button>
              <button type="button" class=${"gm-gas-btn is-sm" + (method === "havale" ? " is-primary" : "")} aria-pressed=${method === "havale"} onClick=${() => setMethod("havale")}>Havale / EFT</button>
              ${method === "havale" && html`<button type="button" class="gm-gas-btn is-sm" onClick=${() => setHavaleCur((c) => c === "usd" ? "try" : "usd")}>Para birimi: ${havaleCur.toUpperCase()}</button>`}
            </div>
            <div class="gm-gas-form-grid">
              <div class="gm-gas-field">
                <label for="koc-fullName">Ad Soyad / Yetkili</label>
                <input id="koc-fullName" class="gm-gas-input" required value=${profile.fullName || ""} onInput=${(e) => setProfile({ ...profile, fullName: e.target.value })} placeholder="Ad Soyad"/>
              </div>
              <div class="gm-gas-field">
                <label for="koc-email">Fatura E-postası</label>
                <input id="koc-email" class="gm-gas-input" type="email" required value=${profile.email || ""} onInput=${(e) => setProfile({ ...profile, email: e.target.value })} placeholder="ornek@firma.com"/>
              </div>
              <div class="gm-gas-field">
                <label for="koc-company">İşletme / Restoran Adı (İsteğe bağlı)</label>
                <input id="koc-company" class="gm-gas-input" value=${profile.companyName || ""} onInput=${(e) => setProfile({ ...profile, companyName: e.target.value })} placeholder="Restoran veya Firma Adı"/>
              </div>
              <div class="gm-gas-field">
                <label for="koc-taxId">VKN / TCKN (İsteğe bağlı)</label>
                <input id="koc-taxId" class="gm-gas-input" value=${profile.taxId || ""} onInput=${(e) => setProfile({ ...profile, taxId: e.target.value })} placeholder="Vergi veya Kimlik No"/>
              </div>
            </div>
            ${!methods.card && method === "card" && html`<p style=${{ margin: 0, fontSize: "12.5px", color: "var(--gas-muted)" }}>Kart ödemesi şu an yapılandırılmamışsa Havale/EFT seçeneğini kullanabilir ya da mevcut lisans anahtarını etkinleştirebilirsin.</p>`}
            ${err && html`<p role="alert" style=${{ margin: 0, fontSize: "13px", color: "#f87171" }}>${err}</p>`}
            <div class="gm-appstore-header-acts" style=${{ justifyContent: "space-between", alignItems: "center" }}>
              <strong style=${{ fontSize: "18px" }}>Toplam: ${shownPrice}</strong>
              <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button type="button" class="gm-gas-btn" onClick=${close}>Vazgeç</button>
                <button type="submit" class="gm-gas-btn is-primary" disabled=${busy || (method === "card" && !methods.card && !auth?.user)}>
                  ${busy ? "Hazırlanıyor…" : auth?.user ? `${shownPrice} ile Ödemeye Geç` : "Giriş Yap ve Satın Al"}
                </button>
              </div>
            </div>
          </form>`}
        </div>
      </dialog>`;
    }

    function KocariAppStorePage({ auth, openAuth, go, backToStore, onOpenExample, initialAction = "" }) {
      const reducedMotion = useReducedMotion();
      const [info, setInfo] = useState(null);
      const [meta, setMeta] = useState(null);
      const [device, setDevice] = useState("desktop");
      const [fullscreen, setFullscreen] = useState(false);
      const [frameKey, setFrameKey] = useState(0);
      const [checkoutOpen, setCheckoutOpen] = useState(false);
      const [licKey, setLicKey] = useState("");
      const [licBusy, setLicBusy] = useState(false);
      const [dlBusy, setDlBusy] = useState(false);

      const loadInfo = useCallback(() => {
        api("GET", "/api/ready-apps/kocari").then(setInfo).catch(() => {});
        api("GET", "/api/ready-apps/kocari/meta").then(setMeta).catch(() => {});
      }, []);

      useEffect(() => {
        loadInfo();
      }, [auth?.user?.id, loadInfo]);

      useEffect(() => {
        if (!auth?.user || typeof location === "undefined") return;
        const qs = new URLSearchParams(String(location.hash || "").split("?")[1] || "");
        const payId = qs.get("odeme");
        const prod = qs.get("urun");
        const cancelled = qs.get("iptal");
        if (payId && prod === "kocari-app" && !cancelled) {
          api("POST", `/api/billing/payments/${encodeURIComponent(payId)}/verify`).then((res) => {
            if (res?.payment?.status === "paid") {
              toast?.("Koçari ($400) lisansın aktifleşti! Kurulum paketini hemen indirebilirsin.");
              loadInfo();
            }
          }).catch(() => {});
        }
      }, [auth?.user?.id, loadInfo]);

      useEffect(() => {
        if (initialAction === "demo") {
          setTimeout(() => document.getElementById("gm-kocari-demo")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" }), 120);
        } else if (initialAction === "satin-al") {
          setCheckoutOpen(true);
        } else if (initialAction === "gelistir" && info) {
          if (info.owned || info.license?.status === "active" || auth?.user?.admin) {
            openInStudio();
          } else {
            setCheckoutOpen(true);
          }
        }
      }, [initialAction, reducedMotion, info?.owned, info?.license?.status, auth?.user?.admin]);

      const readToken = () => {
        try { if (typeof getToken === "function") return getToken() || ""; } catch {}
        try { return localStorage.getItem("gms_tok") || localStorage.getItem("gm_tok") || ""; } catch { return ""; }
      };

      const owned = Boolean(info?.owned || info?.license?.status === "active" || auth?.user?.admin);
      const activeLic = info?.license?.status === "active" ? info.license : null;
      const prod = info?.product || {
        title: "Koçari · Restoran & Mutfak Yönetim Sistemi",
        priceUsd: KOCARI_PRICE_USD,
        priceUsdCents: KOCARI_PRICE_USD_CENTS,
        priceTryKurus: Math.round(KOCARI_PRICE_USD * 35.5 * 100),
      };
      const priceLabel = fmtUsd(prod.priceUsdCents || KOCARI_PRICE_USD_CENTS);
      const pendingHavale = (info?.payments || []).find((p) => p.status === "pending" && p.method === "havale");

      const downloadPackage = async () => {
        if (!auth?.user) {
          openAuth?.("Koçari kurulum paketini indirmek için giriş yap.");
          return;
        }
        if (!owned) {
          setCheckoutOpen(true);
          return;
        }
        setDlBusy(true);
        try {
          const tok = readToken();
          const resp = await fetch(`${apiBase}/api/ready-apps/kocari/download`, {
            headers: tok ? { Authorization: "Bearer " + tok } : {},
          });
          if (!resp.ok) {
            const j = await resp.json().catch(() => ({}));
            if (resp.status === 402) setCheckoutOpen(true);
            toast?.(j.error || "Paket indirilemedi.");
            return;
          }
          const blob = await resp.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = meta?.packageFilename || `kocari-restaurant-os-v${version}.zip`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          toast?.("Koçari kurulum paketi indiriliyor.");
        } catch (ex) {
          toast?.(ex.message || "Paket indirilemedi.");
        } finally {
          setDlBusy(false);
        }
      };

      const openInStudio = async () => {
        if (!owned) {
          setCheckoutOpen(true);
          return;
        }
        if (!onOpenExample) {
          go?.("studio");
          return;
        }
        try {
          const resp = await fetch(KOCARI_DEMO_URL);
          const htmlSrc = resp.ok ? await resp.text() : "";
          onOpenExample({
            id: "kocari-app",
            title: "Koçari RestaurantOS",
            kind: "app",
            html: htmlSrc,
            templatePrompt: "Koçari restoran ve mutfak yönetim sistemini markama göre özelleştir",
          });
        } catch {
          toast?.("Kaynak dosyası yüklenemedi.");
        }
      };

      const activateLicense = async (e) => {
        e.preventDefault();
        if (!auth?.user) {
          openAuth?.("Lisans anahtarını etkinleştirmek için giriş yap.");
          return;
        }
        const clean = licKey.trim().toUpperCase();
        if (!clean) return;
        setLicBusy(true);
        try {
          const j = await api("POST", "/api/billing/kocari-activate", { licenseKey: clean });
          setInfo((prev) => ({ ...(prev || {}), license: j.license, owned: true }));
          setLicKey("");
          toast?.("Koçari lisansın etkinleştirildi!");
        } catch (ex) {
          toast?.(ex.message || "Lisans anahtarı doğrulanamadı.");
        } finally {
          setLicBusy(false);
        }
      };

      const sharePage = async () => {
        const url = location.origin + location.pathname + "#app/kocari";
        try {
          if (navigator.share) {
            await navigator.share({ title: "Koçari · Restoran Sistemi ($400)", text: "Tam canlı demo ve tek seferlik $400 ticari lisans", url });
            return;
          }
          copyText ? copyText(url, toast, "Sayfa bağlantısı kopyalandı") : await navigator.clipboard?.writeText(url);
        } catch {}
      };

      return html`<article class="gm-appstore" aria-label="Koçari hazır uygulama, canlı demo ve $400 satın alma sayfası">
        <div class="gm-appstore-topbar">
          <button type="button" class="gm-appstore-back" onClick=${backToStore || (() => go?.("magaza"))}>
            <${Icon} n="chevLeft" s=${16}/> Keşfet
          </button>
          <div class="gm-appstore-topmeta">
            <span class="gm-gas-pill is-ok"><${Icon} n="play" s=${12}/> Hazır Uygulama · Canlı Demo Açık</span>
            <button type="button" class="gm-gas-btn is-sm" onClick=${sharePage}>
              <${Icon} n="share" s=${14}/> Paylaş
            </button>
          </div>
        </div>

        <header class="gm-appstore-header">
          <img class="gm-appstore-appicon" src=${KOCARI_ICON} width="96" height="96" alt="Koçari uygulama simgesi" style=${{ objectFit: "cover" }}/>
          <div class="gm-appstore-titlebox">
            <div class="gm-appstore-devline">
              <strong>Gitmapp Hazır Uygulamalar</strong>
              <span>·</span>
              <span>Restoran &amp; Mutfak İşletim Sistemi</span>
            </div>
            <h1>Koçari RestaurantOS</h1>
            <p class="gm-appstore-subtitle">Salon haritası, POS adisyon, canlı mutfak/bar KDS, QR masa siparişi, kasa, stok, reçete, fire, satın alma, raporlar ve AI danışman. Ücretsiz tam demoyu hemen dene, beğenirsen tek seferlik ${priceLabel} ticari lisansla satın al.</p>
            <div class="gm-appstore-header-acts">
              <button type="button" class="gm-gas-btn is-primary" onClick=${() => document.getElementById("gm-kocari-demo")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" })}>
                <${Icon} n="play" s=${15}/> Canlı Demoyu Kullan
              </button>
              ${owned
                ? html`<button type="button" class="gm-gas-btn" disabled=${dlBusy} onClick=${downloadPackage}>
                  <${Icon} n="download" s=${15}/> ${dlBusy ? "İndiriliyor…" : "Kurulum Paketini İndir (.zip)"}
                </button>`
                : html`<button type="button" class="gm-gas-btn" onClick=${() => setCheckoutOpen(true)}>
                  <${Icon} n="sparkles" s=${15}/> ${priceLabel} · Satın Al ve Lisansla
                </button>`}
              <button type="button" class="gm-gas-btn" onClick=${openInStudio}>
                <${Icon} n="code" s=${15}/> Gitmapp Stüdyo’da Geliştir
              </button>
            </div>
          </div>
          <div class="gm-appstore-pricebox">
            <span class="gm-gas-pill is-ok">${owned ? "Lisans Aktif" : "Tam Demo Ücretsiz"}</span>
            <div class="gm-appstore-price">${priceLabel}<small>USD</small></div>
            <small style=${{ color: "var(--gas-muted)", fontSize: "12px" }}>Tek seferlik · ≈ ${fmtTry(prod.priceTryKurus)}</small>
            <small style=${{ color: "var(--gas-muted)", fontSize: "11.5px" }}>16 modül + Docker + SQL</small>
          </div>
        </header>

        <dl class="gm-appstore-meta" aria-label="Koçari teknik bilgileri">
          <div><dt>FİYAT</dt><dd>${priceLabel}</dd><small>Tek seferlik</small></div>
          <div><dt>DEMO</dt><dd>Tam Sürüm</dd><small>Sınırsız dene</small></div>
          <div><dt>MODÜL</dt><dd>16 Ekran</dd><small>Uçtan uca</small></div>
          <div><dt>TEMA</dt><dd>3 Özgün Tema</dd><small>Koyu &amp; Açık</small></div>
          <div><dt>TESLİM</dt><dd>ZIP + Docker</dd><small>SQL şema dahil</small></div>
          <div><dt>GELİŞTİRME</dt><dd>Gitmapp’e Açık</dd><small>Stüdyo uyumlu</small></div>
        </dl>

        <section class="gm-appstore-sec" id="gm-kocari-demo" aria-labelledby="gm-kocari-demo-title">
          <div class="gm-appstore-sec-hd">
            <div>
              <h2 id="gm-kocari-demo-title">Canlı İnteraktif Demo</h2>
              <p>Aşağıdaki canlı uygulamada masa aç, sipariş gir, mutfak KDS’ten hazırla, QR misafir ekranını dene ve raporları incele. Tüm değişikliklerin tarayıcında saklanır.</p>
            </div>
          </div>
          <div class=${"gm-kocari-demo-stage" + (fullscreen ? " is-fullscreen" : "")}>
            <div class="gm-kocari-demo-bar">
              <div class="gm-kocari-demo-meta">
                <span class="gm-gas-pill is-ok">Canlı Demo</span>
                <strong>Koçari RestaurantOS</strong>
              </div>
              <div class="gm-kocari-demo-ctrls" role="group" aria-label="Demo önizleme kontrolleri">
                ${[["desktop", "Masaüstü"], ["tablet", "Tablet"], ["mobile", "Telefon"]].map(([k, l]) => html`<button key=${k} type="button" class=${"gm-gas-btn is-sm" + (device === k ? " is-primary" : "")} aria-pressed=${device === k} onClick=${() => setDevice(k)}>${l}</button>`)}
                <button type="button" class="gm-gas-btn is-sm" onClick=${() => setFullscreen((v) => !v)}>${fullscreen ? "Küçült" : "Tam Ekran"}</button>
                <button type="button" class="gm-gas-btn is-sm" aria-label="Demoyu yenile" onClick=${() => setFrameKey((k) => k + 1)}><${Icon} n="refresh" s=${13}/> Yenile</button>
                <a class="gm-gas-btn is-sm" href=${KOCARI_DEMO_URL} target="_blank" rel="noopener noreferrer"><${Icon} n="external" s=${13}/> Yeni Sekmede Aç</a>
              </div>
            </div>
            <div class="gm-kocari-demo-canvas">
              <iframe
                key=${frameKey}
                class=${"gm-kocari-demo-frame is-" + device}
                src=${KOCARI_DEMO_URL}
                title="Koçari canlı uygulama demosu"
                sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups"
              ></iframe>
            </div>
          </div>
        </section>

        <section class="gm-appstore-sec" aria-labelledby="gm-kocari-feat-title">
          <div class="gm-appstore-sec-hd">
            <div>
              <h2 id="gm-kocari-feat-title">Tüm Modüller ve Özellikler</h2>
              <p>Gerçek bir restoranın günlük operasyonundan arka ofis muhasebesine kadar tüm iş akışları eksiksiz hazır.</p>
            </div>
          </div>
          <div class="gm-gas-features">
            ${KOCARI_FEATURES.map((f) => html`<article key=${f.title} class="gm-gas-feat-card">
              <span class="gm-gas-feat-ic" aria-hidden="true"><${Icon} n=${f.icon} s=${20}/></span>
              <h3>${f.title}</h3>
              <p>${f.desc}</p>
            </article>`)}
          </div>
        </section>

        <section class="gm-gas-split" aria-label="Paket içeriği ve lisans aktivasyonu">
          <div class="gm-gas-panel">
            <h3>${priceLabel} Kurulum Paketi &amp; Stüdyo</h3>
            <p>Satın aldığında kendi sunucuna tek komutla kurabileceğin tam kaynak HTML5/PWA uygulaması, Docker dosyaları ve çok kiracılı PostgreSQL şema özeti açılır.</p>
            <ul class="qra-app-f" style=${{ paddingLeft: "18px", margin: "0" }}>
              <li><code>www/index.html</code> — 16 modül, 3 tema</li>
              <li><code>docker/Dockerfile</code> &amp; <code>docker-compose.yml</code></li>
              <li><code>db/schema-summary.sql</code> — Çok kiracılı şema</li>
              <li><code>KURULUM-VE-YAYIN.md</code> — Kurulum rehberi</li>
            </ul>
            ${meta?.packageSha256 && html`<div class="gm-gas-hash"><span>SHA-256:</span><code>${meta.packageSha256}</code><button type="button" class="gm-gas-btn is-sm" aria-label="Koçari paket SHA-256 kopyala" onClick=${() => copyText?.(meta.packageSha256, toast, "SHA-256 kopyalandı")}>Kopyala</button></div>`}
            <div class="gm-appstore-header-acts">
              <button type="button" class="gm-gas-btn is-primary" disabled=${dlBusy} onClick=${downloadPackage}>
                <${Icon} n="download" s=${14}/> ${dlBusy ? "İndiriliyor…" : owned ? "Paketi İndir (.zip)" : `${priceLabel} · Satın Al ve İndir`}
              </button>
              <button type="button" class="gm-gas-btn" onClick=${openInStudio}>
                <${Icon} n="code" s=${14}/> Gitmapp Stüdyo’da Geliştir
              </button>
            </div>
          </div>

          <div class="gm-gas-panel">
            <h3>Lisans Durumu &amp; Aktivasyon</h3>
            <p>${owned ? "Koçari tam ticari lisansın aktif. Kurulum paketini dilediğin zaman indirebilir ve Gitmapp Stüdyo’da özelleştirebilirsin." : "Tek seferlik $400 ödeme ile ömür boyu ticari kullanım lisansı edin. Önce yukarıdaki demoyu sınırsız dene."}</p>
            ${activeLic
              ? html`<div style=${{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <span class="gm-gas-key">${activeLic.licenseKey}</span>
                <button type="button" class="gm-gas-btn is-sm" onClick=${() => copyText?.(activeLic.licenseKey, toast, "Lisans anahtarı kopyalandı")}>Kopyala</button>
              </div>`
              : html`${pendingHavale && html`<div class="gm-gas-upd-status" role="status"><span>Bekleyen Havale talebi: <b>${pendingHavale.id}</b></span></div>`}
              <div class="gm-appstore-header-acts">
                <button type="button" class="gm-gas-btn is-primary" onClick=${() => setCheckoutOpen(true)}>
                  <${Icon} n="sparkles" s=${14}/> ${priceLabel} Satın Al
                </button>
              </div>
              <form class="gm-gas-license-form" onSubmit=${activateLicense}>
                <label for="koc-lic-key" class="gm-gas-sr">Koçari lisans anahtarı</label>
                <input id="koc-lic-key" class="gm-gas-input" aria-label="Koçari lisans anahtarı" placeholder="GM-KOC-XXXX-XXXX-XXXX" value=${licKey} onInput=${(e) => setLicKey(e.target.value)}/>
                <button type="submit" class="gm-gas-btn is-sm" disabled=${licBusy || !licKey.trim()}>
                  ${licBusy ? "Kontrol…" : "Etkinleştir"}
                </button>
              </form>`}
          </div>
        </section>

        <section class="gm-appstore-sec" aria-label="Lisans ve güvenlik güvencesi">
          <div class="gm-gas-privacy">
            <div><${Icon} n="lock" s=${20}/><div><b>Lisans Korumalı İndirme</b><small>Kurulum ZIP paketi yalnız doğrulanmış lisans sahipleri için imzalı özetle indirilir.</small></div></div>
            <div><${Icon} n="shield" s=${20}/><div><b>İzole Demo Verisi</b><small>Demoda yaptığın hiçbir işlem gerçek bir işletmenin verisini etkilemez.</small></div></div>
            <div><${Icon} n="code" s=${20}/><div><b>Kendi Sunucunda Çalışır</b><small>Docker ve PostgreSQL şemasıyla verilerin tamamen senin kontrolünde kalır.</small></div></div>
          </div>
        </section>

        ${checkoutOpen && html`<${KocariCheckoutModal}
          auth=${auth}
          openAuth=${openAuth}
          close=${() => setCheckoutOpen(false)}
          data=${info}
          onPurchased=${loadInfo}
        />`}
      </article>`;
    }

    return {
      GitmappVideoBanner,
      GitmappAppStorePage,
      AppEditionCheckoutModal,
      KocariAppStorePage,
      KocariCheckoutModal,
      buildEditableGitmappStarterHtml,
      SCREENSHOTS,
      FEATURES,
      KOCARI_FEATURES,
      PRICE_USD,
      KOCARI_PRICE_USD,
    };
  }

  root.GitmappAppStore = {
    create,
    buildEditableGitmappStarterHtml,
    SCREENSHOTS,
    FEATURES,
    KOCARI_FEATURES,
    PRICE_USD,
    KOCARI_PRICE_USD,
  };
})(typeof window !== "undefined" ? window : globalThis);
