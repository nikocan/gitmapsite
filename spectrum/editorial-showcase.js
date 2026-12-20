/* Gitmapp v9.50.0 — App Store kalitesinde editoryal vitrin ve görsel kart sistemi.
 * Keşfet (#magaza), Şablon Galerisi (Oti), Şablonlar (#sablonlar) ve Uygulama Detayı için ortak bileşenler.
 * Dış bağımlılık yok; React 18 + htm ile tarayıcıda ve Node VM testlerinde güvenle çalışır.
 */
(function (root) {
  "use strict";

  const EDITORIAL_ART = Object.freeze({
    heroStudio: "catalog/editorial/hero-spotlight-studio.jpg",
    heroAi: "catalog/editorial/hero-spotlight-ai.jpg",
    storyCommerce: "catalog/editorial/story-commerce.jpg",
    storyWellness: "catalog/editorial/story-wellness.jpg",
    storyBusiness: "catalog/editorial/story-business.jpg",
    storyArcade: "catalog/editorial/story-arcade.jpg",
    colDesign: "catalog/editorial/col-design-studio.jpg",
    colCommerce: "catalog/editorial/col-commerce-kit.jpg",
    colBooking: "catalog/editorial/col-booking-health.jpg",
    colGames: "catalog/editorial/col-game-garden.jpg"
  });

  // Apple tarzı düz geometrik koleksiyon kartları (IMG_1970.jpeg konsepti)
  const COLLECTIONS = Object.freeze([
    {
      id: "design",
      title: "Gitmapp’in tasarım atölyesi",
      subtitle: "Web sitesi & marka vitrinleri",
      img: EDITORIAL_ART.colDesign,
      kind: "site",
      discoverType: "Web",
      accent: "#a855f7",
      gradient: ["#7c3aed", "#ec4899"]
    },
    {
      id: "commerce",
      title: "Mağaza ve e-ticaret kiti",
      subtitle: "Katalog, sepet & ödeme akışları",
      img: EDITORIAL_ART.colCommerce,
      kind: "site",
      discoverType: "E-ticaret",
      accent: "#10b981",
      gradient: ["#059669", "#06b6d4"]
    },
    {
      id: "wellness",
      title: "Randevu ve yaşam merkezi",
      subtitle: "Sağlık, spor, salon & takvim",
      img: EDITORIAL_ART.colBooking,
      kind: "app",
      discoverType: "Mobil",
      accent: "#ec4899",
      gradient: ["#db2777", "#f43f5e"]
    },
    {
      id: "games",
      title: "Oyun ve etkileşim bahçesi",
      subtitle: "Arcade, bulmaca & strateji",
      img: EDITORIAL_ART.colGames,
      kind: "game",
      discoverType: "Oyun",
      accent: "#f59e0b",
      gradient: ["#f59e0b", "#ef4444"]
    }
  ]);

  // Öne çıkan editoryal hikâye kartları (IMG_1971.png & IMG_1965.jpeg konsepti)
  const STORIES = Object.freeze([
    {
      id: "story-forma",
      templateId: "forma",
      kicker: "ŞİMDİ DENE",
      title: "Forma Mağaza",
      subtitle: "Filtrelenebilir katalog ve modern sepet akışı",
      appName: "Forma Mağaza",
      appSub: "Perakende & E-ticaret",
      img: EDITORIAL_ART.storyCommerce,
      accent: "#2563eb",
      gradient: ["#2563eb", "#ec4899"],
      glyph: "bag",
      kind: "site",
      cta: "İncele"
    },
    {
      id: "story-pilates",
      templateId: "pilates",
      kicker: "ÖNE ÇIKAN",
      title: "Forme Pilates & Seans",
      subtitle: "Ders takvimini ve deneme randevularını kolayca yönet",
      appName: "Forme Pilates",
      appSub: "Spor & Wellness",
      img: EDITORIAL_ART.storyWellness,
      accent: "#7c3aed",
      gradient: ["#a855f7", "#ec4899"],
      glyph: "heart",
      kind: "site",
      cta: "İncele"
    },
    {
      id: "story-crm",
      templateId: "crm",
      kicker: "İŞ & OPERASYON",
      title: "Nova CRM Kokpiti",
      subtitle: "Satış hunisi, müşteri kartları ve anlık görev takibi",
      appName: "Nova CRM",
      appSub: "İş & Satış · Panel",
      img: EDITORIAL_ART.storyBusiness,
      accent: "#0ea5e9",
      gradient: ["#0284c7", "#14b8a6"],
      glyph: "chart",
      kind: "app",
      cta: "Aç"
    },
    {
      id: "story-arcade",
      templateId: "ins-game-crystal-puzzle",
      kicker: "OYUN ATÖLYESİ",
      title: "Kristal Eşleştirme & Arcade",
      subtitle: "Dokunmatik ve klavye uyumlu etkileşimli oyunlar",
      appName: "Kristal Eşleştirme",
      appSub: "Bulmaca · Oyun",
      img: EDITORIAL_ART.storyArcade,
      accent: "#db2777",
      gradient: ["#6366f1", "#ec4899"],
      glyph: "gamepad",
      kind: "game",
      cta: "Oyna"
    }
  ]);

  // Mevcut yerel fotoğraf varlıkları (templates/art/<id>.webp)
  const ART_WEBP_IDS = new Set([
    "cicek", "detaygaraj", "dukkan", "emlak", "etkinlik",
    "fotostudyo", "kavurma", "konak", "mimari", "patik",
    "percem", "pilates", "rota", "sofra"
  ]);

  // Tüm şablon ve türler için canlı 2-duraklı gradyan paletleri
  const PALETTE_BY_ID = Object.freeze({
    forma: ["#2563eb", "#4f46e5"],
    mimari: ["#0f766e", "#10b981"],
    cicek: ["#db2777", "#fb7185"],
    pilates: ["#65a30d", "#14b8a6"],
    etkinlik: ["#d97706", "#f43f5e"],
    detaygaraj: ["#0284c7", "#38bdf8"],
    kavurma: ["#b45309", "#f59e0b"],
    patik: ["#059669", "#34d399"],
    fotostudyo: ["#7c3aed", "#c084fc"],
    molaseans: ["#e11d48", "#fb923c"],
    akisoperasyon: ["#0ea5e9", "#6366f1"],
    "oracle-teshis": ["#7e22ce", "#ec4899"],
    gitsap: ["#047857", "#06b6d4"],
    crm: ["#4f46e5", "#06b6d4"],
    muhasebe: ["#059669", "#2563eb"],
    stok: ["#ea580c", "#facc15"],
    sigorta: ["#1d4ed8", "#10b981"],
    klinik: ["#0284c7", "#14b8a6"],
    emlak: ["#0f766e", "#f59e0b"],
    sigortasite: ["#2563eb", "#06b6d4"],
    restoran: ["#c2410c", "#f59e0b"],
    adisyon: ["#d97706", "#ef4444"],
    iade: ["#059669", "#2dd4bf"],
    sira: ["#be185d", "#f472b6"],
    takip: ["#0369a1", "#38bdf8"],
    yoklama: ["#15803d", "#4ade80"],
    kiyas: ["#0d9488", "#22d3ee"],
    rota: ["#d97706", "#84cc16"],
    bakim: ["#16a34a", "#0ea5e9"],
    kasa: ["#334155", "#6366f1"],
    mesai: ["#6d28d9", "#a78bfa"],
    fatura: ["#1e40af", "#60a5fa"],
    dukkan: ["#16a34a", "#facc15"],
    ziyaret: ["#0f766e", "#2dd4bf"],
    konak: ["#0284c7", "#818cf8"],
    muayene: ["#0369a1", "#22d3ee"],
    firsat: ["#ea580c", "#ec4899"],
    sofra: ["#9d174d", "#f59e0b"],
    derslik: ["#4338ca", "#38bdf8"],
    usta: ["#0f766e", "#10b981"],
    percem: ["#a21caf", "#fb7185"],
    "ins-game-neon-drift": ["#06b6d4", "#ec4899"],
    "ins-game-crystal-puzzle": ["#6366f1", "#a855f7"],
    "ins-game-arena-trivia": ["#f59e0b", "#ef4444"],
    "ins-game-sky-defense": ["#10b981", "#0ea5e9"],
    "ins-game-platform": ["#8b5cf6", "#3b82f6"],
    "ins-game-space": ["#ec4899", "#f43f5e"],
    oti: ["#6d28d9", "#ec4899"]
  });

  // 18 temiz Apple tarzı geometrik SVG ikon yolu (emoji yok)
  const GLYPH_PATHS = Object.freeze({
    bag: "M6 8h12l1.2 11.2A1.8 1.8 0 0 1 17.4 21H6.6a1.8 1.8 0 0 1-1.8-1.8L6 8zm3 0a3 3 0 0 1 6 0",
    building: "M4 21V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v15M15 10h3a2 2 0 0 1 2 2v9M8 8h1m3 0h1M8 12h1m3 0h1M8 16h1m3 0h1M2 21h20",
    flower: "M12 12a3 3 0 1 0 0-.01M12 4a2.8 2.8 0 0 1 2.2 4.5M18.9 8a2.8 2.8 0 0 1-1.6 4.7M18.9 16a2.8 2.8 0 0 1-4.8 1.2M12 20a2.8 2.8 0 0 1-2.2-4.5M5.1 16a2.8 2.8 0 0 1 1.6-4.7M5.1 8a2.8 2.8 0 0 1 4.8-1.2",
    heart: "M12 20.5s-7-4.5-9.2-8.8C1.2 8.4 3.4 5 7 5c2.1 0 3.7 1.1 5 2.8C13.3 6.1 14.9 5 17 5c3.6 0 5.8 3.4 4.2 6.7-2.2 4.3-9.2 8.8-9.2 8.8z",
    sparkles: "M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3zm6.5 12l.8 2.2L21.5 18l-2.2.8-.8 2.2-.8-2.2L15.5 18l2.2-.8.8-2.2z",
    wrench: "M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4 17l3 3 4.9-4.9a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2.8-2.8 2.4-2.8z",
    coffee: "M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9zm12 1h2a2.5 2.5 0 0 1 0 5h-2M7 5c0 1 1 1.5 1 2.5M11 4c0 1 1 1.5 1 2.5",
    paw: "M12 12.5c-2.6 0-5 2.1-5 4.3 0 1.8 1.5 2.7 3 2.7 1.2 0 1.5-.5 2-.5s.8.5 2 .5c1.5 0 3-.9 3-2.7 0-2.2-2.4-4.3-5-4.3zM7.5 10.5a1.5 1.8 0 1 0 0-3.6 1.5 1.8 0 0 0 0 3.6zm3-2.3a1.5 1.8 0 1 0 0-3.6 1.5 1.8 0 0 0 0 3.6zm3 0a1.5 1.8 0 1 0 0-3.6 1.5 1.8 0 0 0 0 3.6zm3 2.3a1.5 1.8 0 1 0 0-3.6 1.5 1.8 0 0 0 0 3.6z",
    camera: "M4 8h3l1.8-2.5h6.4L17 8h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zm8 9a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
    receipt: "M6 3h12v18l-2.5-1.6L13 21l-2.5-1.6L8 21l-2-1.6V3zm3 5h6M9 12h6M9 16h3",
    scissors: "M6 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zm0 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12",
    calendar: "M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7zm0 4h16M8 3v4M16 3v4",
    book: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16zm0 0v14A2.5 2.5 0 0 1 6.5 17H20",
    compass: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm3.5-12.5l-2.2 5.7-5.8 2.3 2.3-5.8 5.7-2.2z",
    chart: "M4 19h16M7 16v-5M12 16V7M17 16v-3",
    shield: "M12 3l7.5 3v5.5c0 4.8-3.2 8.4-7.5 9.8-4.3-1.4-7.5-5-7.5-9.8V6L12 3zm-2.5 9l1.8 1.8 3.5-3.8",
    gamepad: "M6.5 9h11a4.5 4.5 0 0 1 4.4 5.4l-.8 3.6a2.3 2.3 0 0 1-3.9 1.1L15 17H9l-2.2 2.1a2.3 2.3 0 0 1-3.9-1.1l-.8-3.6A4.5 4.5 0 0 1 6.5 9zM7 13h4M9 11v4m6.5-2h.01M18 11.5h.01",
    layers: "M12 3l9 4.5-9 4.5-9-4.5L12 3zM3 12.5L12 17l9-4.5M3 17l9 4.5 9-4.5"
  });

  const GLYPH_BY_ID = Object.freeze({
    forma: "bag", dukkan: "bag", iade: "bag",
    mimari: "building", emlak: "building", kiyas: "building", ziyaret: "building", konak: "building",
    cicek: "flower",
    pilates: "heart", molaseans: "heart",
    etkinlik: "sparkles", oti: "sparkles",
    detaygaraj: "wrench", bakim: "wrench", usta: "wrench",
    kavurma: "coffee", restoran: "coffee", sofra: "coffee", adisyon: "coffee",
    patik: "paw",
    fotostudyo: "camera",
    muhasebe: "receipt", fatura: "receipt", kasa: "receipt",
    percem: "scissors", sira: "scissors",
    takip: "calendar", muayene: "calendar", klinik: "calendar", mesai: "calendar",
    derslik: "book", yoklama: "book",
    rota: "compass",
    crm: "chart", firsat: "chart", akisoperasyon: "chart", stok: "layers", "oracle-teshis": "shield", gitsap: "layers",
    sigorta: "shield", sigortasite: "shield",
    "ins-game-neon-drift": "gamepad",
    "ins-game-crystal-puzzle": "gamepad",
    "ins-game-arena-trivia": "sparkles",
    "ins-game-sky-defense": "shield",
    "ins-game-platform": "gamepad",
    "ins-game-space": "gamepad"
  });

  function inferGlyph(item) {
    if (!item) return "layers";
    if (item.glyph && GLYPH_PATHS[item.glyph]) return item.glyph;
    if (item.id && GLYPH_BY_ID[item.id]) return GLYPH_BY_ID[item.id];
    const kind = String(item.kind || item.type || "").toLowerCase();
    const hay = [item.sector, item.category, item.name, item.title].filter(Boolean).join(" ").toLowerCase();
    if (kind === "game" || /oyun|arcade|bulmaca|yarış|strateji/.test(hay)) return "gamepad";
    if (/mağaza|ticaret|sepet|butik|perakende|alışveriş/.test(hay)) return "bag";
    if (/mimar|emlak|konut|otel|pansiyon/.test(hay)) return "building";
    if (/çiçek|hediye|botanik/.test(hay)) return "flower";
    if (/pilates|spor|wellness|sağlık|fitness/.test(hay)) return "heart";
    if (/veteriner|evcil/.test(hay)) return "paw";
    if (/foto|prodüksiyon|galeri|medya/.test(hay)) return "camera";
    if (/kahve|restoran|yemek|kafe|adisyon|sofra/.test(hay)) return "coffee";
    if (/servis|garaj|oto|bakım|atölye/.test(hay)) return "wrench";
    if (/kuaför|güzellik|salon|perçem/.test(hay)) return "scissors";
    if (/fatura|muhasebe|finans|kasa|vergi/.test(hay)) return "receipt";
    if (/sigorta|güvenlik|koruma/.test(hay)) return "shield";
    if (/eğitim|ders|okul|yoklama/.test(hay)) return "book";
    if (/turizm|rota|seyahat|gezi/.test(hay)) return "compass";
    if (/randevu|takvim|seans|klinik|poliklinik/.test(hay)) return "calendar";
    if (/crm|satış|ajans|fırsat|rapor|operasyon/.test(hay)) return "chart";
    return "layers";
  }

  function inferGradient(item) {
    if (!item) return ["#3b82f6", "#6366f1"];
    if (Array.isArray(item.gradient) && item.gradient.length >= 2) return item.gradient;
    if (item.id && PALETTE_BY_ID[item.id]) return PALETTE_BY_ID[item.id];
    const kind = String(item.kind || item.type || "").toLowerCase();
    if (item.pr && /^#[0-9a-f]{3,8}$/i.test(item.pr)) {
      const c2 = item.ac && /^#[0-9a-f]{3,8}$/i.test(item.ac) && item.ac.toLowerCase() !== item.pr.toLowerCase()
        ? item.ac
        : kind === "game" ? "#ec4899" : kind === "site" ? "#3b82f6" : "#06b6d4";
      return [item.pr, c2];
    }
    if (item.accent && /^#[0-9a-f]{3,8}$/i.test(item.accent)) {
      return [item.accent, kind === "game" ? "#a855f7" : "#2563eb"];
    }
    if (kind === "game" || kind === "oyun") return ["#7c3aed", "#ec4899"];
    if (kind === "site" || kind === "web") return ["#2563eb", "#0ea5e9"];
    return ["#0f766e", "#2563eb"];
  }

  function fallbackFor(item) {
    const kind = String(item?.kind || item?.type || "").toLowerCase();
    if (kind === "game" || kind === "oyun") return EDITORIAL_ART.storyArcade;
    const hay = [item?.sector, item?.name, item?.title].filter(Boolean).join(" ").toLowerCase();
    if (/mağaza|ticaret|butik|perakende|çiçek|kahve|restoran/.test(hay)) return EDITORIAL_ART.storyCommerce;
    if (/pilates|spor|wellness|sağlık|salon|güzellik|randevu|veteriner/.test(hay)) return EDITORIAL_ART.storyWellness;
    return EDITORIAL_ART.storyBusiness;
  }

  function getVisual(item) {
    const id = String(item?.id || "");
    const kind = String(item?.kind || item?.type || "app").toLowerCase();
    const gradient = inferGradient(item);
    const glyph = inferGlyph(item);
    const fallbackImg = fallbackFor(item);
    let coverImg = item?.img || item?.cover || "";
    if (!coverImg && id) {
      if (id === "forma") coverImg = EDITORIAL_ART.storyCommerce;
      else if (ART_WEBP_IDS.has(id)) coverImg = "templates/art/" + id + ".webp";
      else if (/^[a-z0-9-]+$/i.test(id) && !id.startsWith("ins-") && !id.startsWith("lib-") && !id.startsWith("sector-") && !id.startsWith("brief-")) {
        coverImg = "templates/previews/" + id + "-dark-0.webp";
      }
    }
    if (!coverImg) coverImg = fallbackImg;
    const kicker = kind === "game" || kind === "oyun"
      ? "Oyun"
      : kind === "site" || kind === "web"
        ? "Web Sitesi"
        : item?.type === "panel" || kind === "panel"
          ? "Yönetim Paneli"
          : "Uygulama";
    return {
      gradient,
      glyph,
      glyphPath: GLYPH_PATHS[glyph] || GLYPH_PATHS.layers,
      coverImg,
      fallbackImg,
      kicker
    };
  }

  function prefersReducedMotion() {
    return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  }

  function create({ React, html, Icon }) {
    const { useRef, useState, useEffect, useCallback } = React;

    function SquircleIcon({ item, size = 54, className = "" }) {
      const v = getVisual(item);
      const glyphSize = Math.round(size * 0.5);
      const style = {
        width: size + "px",
        height: size + "px",
        background: `linear-gradient(145deg, ${v.gradient[0]}, ${v.gradient[1]})`
      };
      return html`<span class=${"gm-es-squircle" + (className ? " " + className : "")} style=${style} aria-hidden="true">
        <svg width=${glyphSize} height=${glyphSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d=${v.glyphPath}/>
        </svg>
      </span>`;
    }

    function EditorialImg({ src, fallback, alt = "", className = "", eager = false, highPriority = false }) {
      const [current, setCurrent] = useState(src || fallback);
      useEffect(() => { setCurrent(src || fallback); }, [src, fallback]);
      return html`<img
        class=${className}
        src=${current}
        alt=${alt}
        loading=${highPriority || eager ? "eager" : "lazy"}
        fetchpriority=${highPriority ? "high" : undefined}
        decoding=${highPriority || eager ? "sync" : "async"}
        onError=${() => { if (fallback && current !== fallback) setCurrent(fallback); }}
      />`;
    }

    function useCarouselTrack(labelPrefix) {
      const trackRef = useRef(null);
      const prevBtnRef = useRef(null);
      const nextBtnRef = useRef(null);
      const [bounds, setBounds] = useState({ start: true, end: false });
      const [status, setStatus] = useState("");
      const sync = useCallback(() => {
        const el = trackRef.current;
        if (!el) return;
        const start = el.scrollLeft <= 4;
        const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
        setBounds({ start, end });
      }, []);
      useEffect(() => {
        const el = trackRef.current;
        if (!el) return;
        const raf = requestAnimationFrame(sync);
        let ro = null;
        if (typeof ResizeObserver === "function") {
          ro = new ResizeObserver(sync);
          ro.observe(el);
        }
        return () => { cancelAnimationFrame(raf); ro?.disconnect(); };
      }, [sync]);
      const step = useCallback(dir => {
        const el = trackRef.current;
        if (!el) return;
        const dist = Math.max(240, Math.round(el.clientWidth * 0.76));
        const willHitStart = dir < 0 && el.scrollLeft - dist <= 4;
        const willHitEnd = dir > 0 && el.scrollLeft + dist + el.clientWidth >= el.scrollWidth - 4;
        el.scrollBy({ left: dir * dist, behavior: prefersReducedMotion() ? "auto" : "smooth" });
        setStatus(dir > 0 ? `${labelPrefix}: sonraki kartlar gösteriliyor` : `${labelPrefix}: önceki kartlar gösteriliyor`);
        if (willHitStart && document.activeElement === prevBtnRef.current) nextBtnRef.current?.focus();
        if (willHitEnd && document.activeElement === nextBtnRef.current) prevBtnRef.current?.focus();
        setTimeout(sync, 280);
      }, [labelPrefix, sync]);
      return { trackRef, prevBtnRef, nextBtnRef, bounds, status, sync, step };
    }

    function EditorialBentoHero({ items = [], onPickItem, onPickSpotlight, compact = false, lcp = false }) {
      const dockIds = ["forma", "mimari", "pilates", "crm", "ins-game-neon-drift"];
      const byId = new Map((items || []).map(x => [x.id, x]));
      const fallbackDock = [
        { id: "forma", name: "Forma Mağaza", sector: "E-ticaret", kind: "site" },
        { id: "mimari", name: "Mihenk Mimarlık", sector: "Mimarlık", kind: "site" },
        { id: "pilates", name: "Forme Pilates", sector: "Spor & Wellness", kind: "site" },
        { id: "crm", name: "Nova CRM", sector: "İş & Satış", kind: "app" },
        { id: "ins-game-neon-drift", name: "Neon Drift", sector: "Oyun", kind: "game", prompt: "Synthwave estetiğinde akıcı bir 2D/canvas Neon Drift arcade yarış oyunu geliştir." }
      ];
      const dock = dockIds.map((id, i) => byId.get(id) || fallbackDock[i]);
      const spotlightItem = { id: "oti", name: "Oti Asistan", sector: "Yapay Zekâ", kind: "app", glyph: "sparkles", gradient: ["#7c3aed", "#ec4899"] };

      return html`<section class=${"gm-es-bento" + (compact ? " is-compact" : "")} aria-label="Öne çıkan vitrin">
        <article class="gm-es-bento-main">
          <${EditorialImg}
            className="gm-es-bento-img"
            src=${EDITORIAL_ART.heroStudio}
            fallback=${EDITORIAL_ART.storyCommerce}
            alt=""
            eager=${true}
            highPriority=${lcp}
          />
          <div class="gm-es-bento-scrim" aria-hidden="true"></div>
          <div class="gm-es-bento-copy">
            <span class="gm-es-kicker">BİRAZ İLHAM ALALIM</span>
            <h2>Fikrini dakikalar içinde yayına al</h2>
            <p class="gm-es-bento-sub">Web siteleri, uygulamalar ve oyunlar tek vitrinde; seç, önizle ve kendine göre uyarla.</p>
          </div>
          <div class="gm-es-dock" role="group" aria-label="Hızlı başlangıç ikonları">
            ${dock.map(item => html`<button
              type="button"
              key=${item.id}
              class="gm-es-dock-btn"
              title=${item.name || item.title}
              aria-label=${(item.name || item.title) + " şablonunu aç"}
              onClick=${() => onPickItem?.(item)}
            >
              <${SquircleIcon} item=${item} size=${compact ? 42 : 52}/>
              <span class="gm-es-dock-label">${(item.name || item.title || "").split(" ")[0]}</span>
            </button>`)}
          </div>
        </article>

        <article class="gm-es-bento-side">
          <${EditorialImg}
            className="gm-es-bento-img"
            src=${EDITORIAL_ART.heroAi}
            fallback=${EDITORIAL_ART.storyBusiness}
            alt=""
            eager=${true}
          />
          <div class="gm-es-bento-scrim is-deep" aria-hidden="true"></div>
          <div class="gm-es-side-copy">
            <span class="gm-es-kicker">SESLİ & YAZILI</span>
            <h3>Oti ile konuşarak üret</h3>
            <p>Fikrini anlat; tasarım, kod ve canlı önizleme birlikte gelsin.</p>
          </div>
          <div class="gm-es-glass-bar">
            <${SquircleIcon} item=${spotlightItem} size=${compact ? 38 : 42}/>
            <div class="gm-es-glass-meta">
              <strong>Kişisel Asistan</strong>
              <small>Stüdyo & Canlı Ses</small>
            </div>
            <button type="button" class="gm-es-pill-btn is-light" onClick=${() => onPickSpotlight ? onPickSpotlight() : onPickItem?.(dock[0])}>Aç</button>
          </div>
        </article>
      </section>`;
    }

    function EditorialCollectionRail({ onPickCollection, activeId = "", title = "Koleksiyonları keşfet" }) {
      const car = useCarouselTrack(title);
      return html`<section class="gm-es-section" role="region" aria-roledescription="carousel" aria-label=${title}>
        <div class="gm-es-section-hd">
          <div>
            <h3>${title}</h3>
          </div>
          <div class="gm-es-nav">
            <button type="button" ref=${car.prevBtnRef} class="gm-es-nav-btn" aria-label="Önceki koleksiyonlar" disabled=${car.bounds.start} onClick=${() => car.step(-1)}>
              <${Icon} n="chevLeft" s=${16}/>
            </button>
            <button type="button" ref=${car.nextBtnRef} class="gm-es-nav-btn" aria-label="Sonraki koleksiyonlar" disabled=${car.bounds.end} onClick=${() => car.step(1)}>
              <${Icon} n="chevRight" s=${16}/>
            </button>
          </div>
        </div>
        <div class="gm-es-rail gm-es-col-rail" ref=${car.trackRef} onScroll=${car.sync} tabindex="0" role="group" aria-label=${title}>
          ${COLLECTIONS.map((col, idx) => html`<button
            type="button"
            key=${col.id}
            role="group"
            aria-roledescription="slide"
            aria-label=${`${idx + 1} / ${COLLECTIONS.length}: ${col.title}`}
            aria-pressed=${activeId === col.id}
            class=${"gm-es-col-card" + (activeId === col.id ? " is-active" : "")}
            onClick=${() => onPickCollection?.(col)}
          >
            <span class="gm-es-col-media" style=${{ background: `linear-gradient(135deg, ${col.gradient[0]}, ${col.gradient[1]})` }}>
              <${EditorialImg} src=${col.img} fallback=${EDITORIAL_ART.storyBusiness} alt="" eager=${idx < 2}/>
            </span>
            <span class="gm-es-col-caption">
              <strong>${col.title}</strong>
              <small>${col.subtitle}</small>
            </span>
          </button>`)}
        </div>
        <span class="gm-es-sr" role="status" aria-live="polite">${car.status}</span>
      </section>`;
    }

    function EditorialStoryRail({ items = [], onPickItem, kindFilter = "all", title = "Öne çıkan hikâyeler" }) {
      const car = useCarouselTrack(title);
      const byId = new Map((items || []).map(x => [x.id, x]));
      const matchingStories = kindFilter === "all"
        ? STORIES
        : [...STORIES.filter(s => s.kind === kindFilter), ...STORIES.filter(s => s.kind !== kindFilter).slice(0, 1)];
      const cards = matchingStories.map(st => {
        const linked = byId.get(st.templateId);
        return { story: st, item: linked || { id: st.templateId, name: st.appName, sector: st.appSub, kind: st.kind, desc: st.subtitle, gradient: st.gradient, glyph: st.glyph, img: st.img } };
      });
      // Kategori filtreli görünümde o türden ekstra zengin kart ekle
      if (kindFilter !== "all" && items.length) {
        const usedIds = new Set(cards.map(c => c.item.id));
        const extras = items.filter(x => (x.kind || "app") === kindFilter && !usedIds.has(x.id)).slice(0, 3);
        extras.forEach((ext, i) => {
          const v = getVisual(ext);
          cards.push({
            story: {
              id: "ext-" + ext.id,
              kicker: i === 0 ? "ŞİMDİ POPÜLER" : "EDİTÖR SEÇİMİ",
              title: ext.name || ext.title,
              subtitle: (ext.desc || ext.sub || ext.sector || "").slice(0, 72),
              appName: ext.name || ext.title,
              appSub: ext.sector || v.kicker,
              img: v.coverImg,
              fallbackImg: v.fallbackImg,
              accent: v.gradient[0],
              gradient: v.gradient,
              glyph: v.glyph,
              cta: ext.kind === "game" ? "Oyna" : "İncele"
            },
            item: ext
          });
        });
      }
      return html`<section class="gm-es-section" role="region" aria-roledescription="carousel" aria-label=${title}>
        <div class="gm-es-section-hd">
          <div>
            <h3>${title}</h3>
          </div>
          <div class="gm-es-nav">
            <button type="button" ref=${car.prevBtnRef} class="gm-es-nav-btn" aria-label="Önceki hikâyeler" disabled=${car.bounds.start} onClick=${() => car.step(-1)}>
              <${Icon} n="chevLeft" s=${16}/>
            </button>
            <button type="button" ref=${car.nextBtnRef} class="gm-es-nav-btn" aria-label="Sonraki hikâyeler" disabled=${car.bounds.end} onClick=${() => car.step(1)}>
              <${Icon} n="chevRight" s=${16}/>
            </button>
          </div>
        </div>
        <div class="gm-es-rail gm-es-story-rail" ref=${car.trackRef} onScroll=${car.sync} tabindex="0" role="group" aria-label=${title}>
          ${cards.map(({ story, item }, idx) => html`<article key=${story.id} class="gm-es-story" role="group" aria-roledescription="slide" aria-label=${`${idx + 1} / ${cards.length}: ${story.title}`}>
            <div class="gm-es-story-hd">
              <span class="gm-es-story-kicker" style=${{ color: story.accent }}>${story.kicker}</span>
              <h4>${story.title}</h4>
              <p>${story.subtitle}</p>
            </div>
            <div class="gm-es-story-card" style=${{ background: `linear-gradient(145deg, ${story.gradient[0]}, ${story.gradient[1]})` }}>
              <button type="button" class="gm-es-story-hit" aria-label=${story.title + " detayını aç"} onClick=${() => onPickItem?.(item)}>
                <${EditorialImg} src=${story.img} fallback=${story.fallbackImg || EDITORIAL_ART.storyBusiness} alt="" eager=${idx < 3}/>
              </button>
              <div class="gm-es-glass-bar is-story">
                <${SquircleIcon} item=${{ ...item, gradient: story.gradient, glyph: story.glyph }} size=${40}/>
                <div class="gm-es-glass-meta">
                  <strong>${story.appName}</strong>
                  <small>${story.appSub}</small>
                </div>
                <button type="button" class="gm-es-pill-btn is-light" onClick=${() => onPickItem?.(item)}>${story.cta || "İncele"}</button>
              </div>
            </div>
          </article>`)}
        </div>
        <span class="gm-es-sr" role="status" aria-live="polite">${car.status}</span>
      </section>`;
    }

    function EditorialAppGrid({ items = [], onPickItem, title = "Beğenebilirsiniz", subtitle = "", ctaLabel = "İncele", moreAction = null }) {
      if (!items.length) return null;
      return html`<section class="gm-es-section" aria-label=${title}>
        <div class="gm-es-section-hd">
          <div>
            <h3>${moreAction ? html`<button type="button" class="gm-es-hd-link" onClick=${moreAction}>${title} <${Icon} n="chevRight" s=${18}/></button>` : title}</h3>
            ${subtitle && html`<p class="gm-es-section-sub">${subtitle}</p>`}
          </div>
        </div>
        <div class="gm-es-app-grid">
          ${items.map(item => {
            const v = getVisual(item);
            return html`<article key=${item.id} class="gm-es-app-row">
              <button type="button" class="gm-es-app-row-hit" aria-label=${(item.name || item.title) + " incele"} onClick=${() => onPickItem?.(item)}>
                <${SquircleIcon} item=${item} size=${52}/>
                <span class="gm-es-app-row-meta">
                  <strong>${item.name || item.title}</strong>
                  <small>${item.sector || v.kicker}</small>
                </span>
              </button>
              <button type="button" class="gm-es-pill-btn" onClick=${() => onPickItem?.(item)}>${ctaLabel}</button>
            </article>`;
          })}
        </div>
      </section>`;
    }

    function EditorialTemplateCard({ item, onLaunch, onPreview = null, className = "gm-dot-tpl-card", ctaLabel = "Başlat", eager = false }) {
      const v = getVisual(item);
      const feats = Array.isArray(item.feat) ? item.feat.slice(0, 3) : [];
      const handleMediaClick = () => (onPreview ? onPreview(item) : onLaunch?.(item));
      return html`<article class=${className + " gm-es-tpl-card"}>
        <button type="button" class="gm-es-tpl-media" style=${{ background: `linear-gradient(145deg, ${v.gradient[0]}, ${v.gradient[1]})` }} aria-label=${(item.name || item.title) + (onPreview ? " ayrıntılarını incele" : " şablonunu başlat")} onClick=${handleMediaClick}>
          <${EditorialImg} src=${v.coverImg} fallback=${v.fallbackImg} alt="" className="gm-es-tpl-img" eager=${eager}/>
          <span class="gm-es-tpl-media-scrim" aria-hidden="true"></span>
          <span class="gm-es-tpl-badge">${v.kicker}</span>
        </button>
        <div class="gm-es-tpl-body">
          <div class="gm-es-tpl-top">
            <${SquircleIcon} item=${item} size=${44}/>
            <div class="gm-es-tpl-meta">
              <b>${item.name || item.title}</b>
              <small>${[item.sector, v.kicker].filter(Boolean).join(" · ")}</small>
            </div>
            <button type="button" class="gm-dot-b is-pri gm-es-pill-btn" onClick=${() => onLaunch?.(item)}>${ctaLabel}</button>
          </div>
          ${item.desc && html`<p class="gm-es-tpl-desc">${item.desc}</p>`}
          ${feats.length > 0 && html`<div class="gm-es-tpl-feats">${feats.map(f => html`<span key=${f}>${f}</span>`)}</div>`}
        </div>
      </article>`;
    }

    function EditorialDetailSheet({ item, onClose, onLaunch, onCustomize, backLabel = "Şablon Galerisi", launchLabel }) {
      if (!item) return null;
      const v = getVisual(item);
      const kind = String(item.kind || item.type || "app").toLowerCase();
      const feats = Array.isArray(item.feat) ? item.feat : [];
      const primaryLabel = launchLabel || (kind === "game" ? "Oyunu Stüdyo’da Başlat" : "Stüdyo’da Başlat");
      const meta = [
        ["TÜR", v.kicker],
        ["SEKTÖR", item.sector || "Genel"],
        ["ÖZELLİK", `${feats.length || 3} modül`],
        ["ÖNİZLEME", "Canlı & Mobil"]
      ];
      const steps = [
        ["1", "Çalışan taslağı açar", "Şablon ya da başlangıç akışı anında Stüdyo’ya yüklenir."],
        ["2", "Konuşarak uyarlar", "Renk, metin, özellik ve bölümleri Oti ile adım adım değiştirirsin."],
        ["3", "Onayınla hazırlar", "Kontrol tamamlandığında canlı önizlemeyi inceleyip yayına alırsın."]
      ];
      return html`<section class="gm-es-detail" aria-label=${(item.name || item.title) + " ayrıntıları"}>
        <div class="gm-es-detail-nav">
          <button type="button" class="gm-es-detail-back" aria-label="Galeriye dön" onClick=${onClose}>
            <${Icon} n="chevLeft" s=${16}/> ${backLabel}
          </button>
          <button type="button" class="gm-dot-ib is-sm" aria-label="Ayrıntıyı kapat" onClick=${onClose}>
            <${Icon} n="x" s=${16}/>
          </button>
        </div>
        <div class="gm-es-detail-hero" style=${{ background: `linear-gradient(145deg, ${v.gradient[0]}, ${v.gradient[1]})` }}>
          <${EditorialImg} src=${v.coverImg} fallback=${v.fallbackImg} alt="" eager=${true}/>
          <span class="gm-es-detail-scrim" aria-hidden="true"></span>
          <span class="gm-es-tpl-badge">${v.kicker}</span>
        </div>
        <div class="gm-es-detail-head">
          <${SquircleIcon} item=${item} size=${68}/>
          <div class="gm-es-detail-title">
            <h3>${item.name || item.title}</h3>
            <small>${[item.sector, v.kicker].filter(Boolean).join(" · ")}</small>
            <div class="gm-es-detail-acts">
              <button type="button" class="gm-es-detail-pri" onClick=${() => onLaunch?.(item)}>${primaryLabel}</button>
              ${onCustomize && html`<button type="button" class="gm-es-pill-btn" onClick=${() => onCustomize(item)}>Oti ile Özelleştir</button>`}
            </div>
          </div>
        </div>
        <dl class="gm-es-detail-meta" aria-label="Şablon bilgileri">
          ${meta.map(([lbl, val]) => html`<div key=${lbl}><dt>${lbl}</dt><dd>${val}</dd></div>`)}
        </dl>
        ${(item.desc || item.sub) && html`<p class="gm-es-detail-desc">${item.desc || item.sub}</p>`}
        ${feats.length > 0 && html`<div class="gm-es-detail-feats" aria-label="İçerdiği özellikler">
          ${feats.map(f => html`<span key=${f}>${f}</span>`)}
        </div>`}
        <div class="gm-es-detail-how">
          <strong>Oti nasıl yürütür?</strong>
          <ol>
            ${steps.map(([n, t, d]) => html`<li key=${n}><span aria-hidden="true">${n}</span><div><b>${t}</b><small>${d}</small></div></li>`)}
          </ol>
        </div>
      </section>`;
    }

    return {
      COLLECTIONS,
      STORIES,
      EDITORIAL_ART,
      getVisual,
      matchesCollection,
      SquircleIcon,
      EditorialBentoHero,
      EditorialCollectionRail,
      EditorialStoryRail,
      EditorialAppGrid,
      EditorialTemplateCard,
      EditorialDetailSheet
    };
  }

  function matchesCollection(item, colId) {
    const col = String(colId || "").toLowerCase();
    if (!col || col === "all") return true;
    if (!item) return false;
    const id = String(item.id || "").toLowerCase();
    const kind = String(item.kind || item.type || "").toLowerCase();
    const sector = String(item.sector || item.category || "").toLocaleLowerCase("tr-TR");
    if (col === "games") {
      return kind === "game" || /oyun|arcade|bulmaca|strateji|yarış|yaris/i.test(sector);
    }
    if (col === "wellness") {
      if (["pilates", "molaseans", "patik", "percem", "sira", "takip", "muayene", "klinik"].includes(id)) return true;
      return /spor|wellness|sağlık|saglik|veteriner|kuaför|kuafor|güzellik|guzellik|randevu|seans|klinik/i.test(sector);
    }
    if (col === "commerce") {
      if (["forma", "dukkan", "cicek", "kavurma", "restoran", "sofra", "adisyon", "iade", "etkinlik"].includes(id)) return true;
      return /perakende|ticaret|çiçek|cicek|kahve|yemek|kafe|mağaza|magaza|restoran|davet/i.test(sector);
    }
    if (col === "design") {
      if (["mimari", "fotostudyo", "emlak", "konak", "rota", "kiyas", "ziyaret", "sigortasite", "detaygaraj", "etkinlik", "forma"].includes(id)) return true;
      return (kind === "site" || item.type === "site") && /mimar|foto|emlak|turizm|otel|portföy|portfoy|vitrin|marka|sigorta|otomotiv/i.test(sector);
    }
    return true;
  }

  root.GitmappEditorial = {
    COLLECTIONS,
    STORIES,
    EDITORIAL_ART,
    getVisual,
    matchesCollection,
    create
  };
})(typeof window !== "undefined" ? window : globalThis);
