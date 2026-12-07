/* Gitmapp v6.79.0 — AI Stüdyo Yapboz Tasarım Sahnesi (Figma + Freeform + AI Studio)
 * - Keserken ve yapıştırırken narin AI Stüdyo ışık çerçevesi & iniş parlaması
 * - Sıfır üst üste binme & yapışmama (otomatik boş yer bulma, sürüklemede çakışma önleme, Yan Yana Diz)
 * - Otomatik Türkçe parça isimlendirme, canlı parça sayacı ve seçilebilir/silinebilir Sahne Parçaları Listesi
 * - AI Akıl Yürütme + Otomatik Öneriler + Sahne Üzerinde Canlı Animasyonlu Yapboz Birleştirme
 * - Tek tıkla narin AI Stüdyo ışık süzmesiyle Geliştirme Alanına aktarım (görsel + ilk komut hazır)
 */
window.GitmappDesignCanvas = function ({ React, html, Icon, api, LS, toast, openAuth }) {
  const { useState, useEffect, useRef, useCallback, useMemo } = React;

  const INK_COLORS = ["#8ab4f8", "#e8edf6", "#6dd58c", "#f6c465", "#f28b82", "#1a68d6"];
  const DEFAULT_SWATCHES = ["#4285f4", "#8ab4f8", "#6dd58c", "#171b24"];
  const NOTE_TINTS = [
    ["neutral", "Nötr", "#272f40"],
    ["sapphire", "Safir", "#4285f4"],
    ["emerald", "Zümrüt", "#34a853"],
    ["amber", "Kehribar", "#fbbc04"]
  ];
  const QUICK_WEB = [
    ["Stripe", "https://stripe.com"],
    ["Linear", "https://linear.app"],
    ["Apple", "https://www.apple.com"],
    ["Vercel", "https://vercel.com"],
    ["Airbnb", "https://www.airbnb.com"]
  ];
  const PIN_SUGGESTIONS = [
    "Bu renk paletini al",
    "Bu buton stilini kullan",
    "Başlığı sola hizala",
    "Mobil alt menü ekle"
  ];
  const SYNTH_PRESETS = [
    "Modern mobil uygulama arayüzü üret",
    "Ferah ürün tanıtım sayfası tasarla",
    "Temiz yönetim paneli oluştur"
  ];
  const PUZZLE_TARGETS = [
    ["auto", "Otomatik Öner", "sparkles"],
    ["site", "Web Sayfası", "globe"],
    ["app", "Mobil Uygulama", "phone"],
    ["dashboard", "Yönetim Paneli", "layout"],
    ["game", "Oyun / İnteraktif", "play"]
  ];
  const GEN_STEPS = [
    "Ekran görüntüleri, web kesitleri ve notlar okunuyor…",
    "Renk paleti, tipografi ve yerleşim sentezleniyor…",
    "Çalışan arayüz sahne içinde oluşturuluyor…"
  ];
  const ROLE_LABELS = {
    header: "Üst Menü",
    hero: "Ana Başlık",
    pricing: "Fiyat Kartı",
    card: "Özellik Kartı",
    form: "Form Alanı",
    cta: "Eylem Alanı",
    footer: "Alt Bilgi",
    section: "Bölüm",
    image: "Ekran Parçası",
    "style-dna": "Stil DNA",
    note: "Tasarım Notu",
    frame: "Sahne Çerçevesi",
    artboard: "Birleşik Tasarım"
  };
  const ROLE_PRIORITY = {
    header: 1,
    hero: 2,
    section: 3,
    card: 4,
    pricing: 5,
    image: 4,
    form: 6,
    cta: 7,
    footer: 8,
    "style-dna": 9,
    note: 9
  };
  const PIECE_GAP_X = 36;
  const PIECE_GAP_Y = 56;

  const uid = () => "dc_" + Math.random().toString(36).slice(2, 10);

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function prefersReducedMotion() {
    try {
      return typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return false;
    }
  }

  function currentAppSpectrum() {
    try {
      const ds = document.documentElement?.getAttribute("data-spectrum");
      return ds === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  }

  function extractPaletteValues(paletteObj) {
    if (!paletteObj || typeof paletteObj !== "object") return [];
    const seen = new Set();
    const out = [];
    for (const val of Object.values(paletteObj)) {
      const hx = String(val || "").trim();
      if (/^#[0-9a-f]{6}$/i.test(hx) && !seen.has(hx.toLowerCase())) {
        seen.add(hx.toLowerCase());
        out.push(hx);
      }
    }
    return out.slice(0, 6);
  }

  // ---------- Sıfır Örtüşme & Yapışmayan Yerleşim Motoru ----------
  function rectsOverlap(a, b, padX = PIECE_GAP_X, padY = PIECE_GAP_Y) {
    return (
      a.x < b.x + b.w + padX &&
      a.x + a.w + padX > b.x &&
      a.y < b.y + b.h + padY &&
      a.y + a.h + padY > b.y
    );
  }

  function findNonOverlappingSpot(existingItems, w, h, prefX, prefY, opts = {}) {
    const exclude = opts.excludeIds ? new Set(opts.excludeIds) : new Set();
    const gapX = opts.gapX ?? PIECE_GAP_X;
    const gapY = opts.gapY ?? PIECE_GAP_Y;
    const includeFrames = opts.includeFrames === true;
    const obstacles = (existingItems || []).filter((it) => {
      if (!it || exclude.has(it.id)) return false;
      if (!includeFrames && it.kind === "frame") return false;
      return true;
    });

    const isFree = (cx, cy) => {
      const box = { x: cx, y: cy, w, h };
      return !obstacles.some((o) => rectsOverlap(box, o, gapX, gapY));
    };

    const rx = Math.round(prefX);
    const ry = Math.round(prefY);
    if (!obstacles.length || isFree(rx, ry)) {
      return { x: rx, y: ry };
    }

    // 1) Önce tercih edilen konuma en yakın satırda sağa yan yana dizmeyi dene
    const sorted = [...obstacles].sort((a, b) => (Math.abs(a.y - ry) < 120 && Math.abs(b.y - ry) >= 120) ? -1 : (a.y - b.y) || (a.x - b.x));
    const candidates = [];
    for (const o of sorted) {
      candidates.push({ x: o.x + o.w + gapX, y: o.y });
      candidates.push({ x: o.x, y: o.y + o.h + gapY });
      candidates.push({ x: o.x - w - gapX, y: o.y });
      candidates.push({ x: o.x, y: o.y - h - gapY });
    }
    // En yakın boş komşu adayı seç (ekranda yan yana ve anlaşılır dursun)
    candidates.sort((a, b) => {
      const da = Math.hypot(a.x - rx, (a.y - ry) * 1.15);
      const db = Math.hypot(b.x - rx, (b.y - ry) * 1.15);
      return da - db;
    });
    for (const c of candidates) {
      if (isFree(Math.round(c.x), Math.round(c.y))) {
        return { x: Math.round(c.x), y: Math.round(c.y) };
      }
    }

    // 2) Yedek: temiz satır ızgarasında garanti boş yer bul
    const minX = Math.min(...obstacles.map((o) => o.x));
    const maxY = Math.max(...obstacles.map((o) => o.y + o.h));
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 6; col++) {
        const cx = Math.round(minX + col * (w + gapX));
        const cy = Math.round(maxY + gapY + row * (h + gapY));
        if (isFree(cx, cy)) return { x: cx, y: cy };
      }
    }
    return { x: Math.round(minX), y: Math.round(maxY + gapY) };
  }

  function arrangeSideBySideLayout(itemsList, pinsList, origin = { x: 80, y: 120 }) {
    if (!itemsList.length) return { items: itemsList, pins: pinsList };
    const maxRowWidth = 1140;
    const gapX = 40;
    const gapY = 68;
    // Önce normal parçalar, sonra artboard'lar en sağda/temiz sırada
    const regulars = itemsList.filter((it) => it.kind !== "artboard");
    const artboards = itemsList.filter((it) => it.kind === "artboard");
    const ordered = [...regulars, ...artboards];

    let curX = Math.round(origin.x);
    let curY = Math.round(origin.y);
    let rowMaxH = 0;
    const deltas = new Map();
    const placedById = new Map();

    for (const it of ordered) {
      if (curX > origin.x && curX + it.w - origin.x > maxRowWidth) {
        curX = Math.round(origin.x);
        curY += rowMaxH + gapY;
        rowMaxH = 0;
      }
      deltas.set(it.id, { dx: curX - it.x, dy: curY - it.y });
      placedById.set(it.id, { ...it, x: curX, y: curY });
      curX += it.w + gapX;
      rowMaxH = Math.max(rowMaxH, it.h);
    }

    const nextItems = itemsList.map((it) => placedById.get(it.id) || it);
    const nextPins = (pinsList || []).map((p) => {
      const d = p.itemId ? deltas.get(p.itemId) : null;
      return d ? { ...p, x: Math.round(p.x + d.dx), y: Math.round(p.y + d.dy) } : p;
    });
    return { items: nextItems, pins: nextPins };
  }

  // ---------- Akıllı Otomatik İsimlendirme & Rol Çıkarımı ----------
  function inferPieceRole(item) {
    if (!item) return "section";
    if (item.role && ROLE_LABELS[item.role]) return item.role;
    if (item.kind === "image") return "image";
    if (item.kind === "style-dna") return "style-dna";
    if (item.kind === "note") return "note";
    if (item.kind === "frame") return "frame";
    if (item.kind === "artboard") return "artboard";

    const tag = String(item.tag || "").toLowerCase();
    const low = (String(item.title || "") + " " + String(item.text || "") + " " + String(item.label || "")).toLowerCase();
    if (tag === "nav" || tag === "header" || /(navbar|navigation|üst menü|menu)/i.test(low)) return "header";
    if (tag === "footer" || /(copyright|all rights|gizlilik|alt bilgi)/i.test(low)) return "footer";
    if (tag === "form" || /(sign up|log in|giriş|kayıt|email|e-posta|subscribe)/i.test(low)) return "form";
    if (/(pricing|plan|billing|pro plan|monthly|fiyat|paket|ücret|abonelik|\$|€|₺)/i.test(low)) return "pricing";
    if (tag === "h1" || /(accept|hero|welcome|build|modern|launch|başla|platform|payments)/i.test(low)) return "hero";
    if (tag === "button" || tag === "a" || /(get started|start now|hemen başla|dene|satın al|buton)/i.test(low)) return "cta";
    if (tag === "article" || (item.w && item.w <= 420 && item.h && item.h <= 380)) return "card";
    return "section";
  }

  function nextPieceNumber(existingItems) {
    let maxNo = 0;
    for (const it of (existingItems || [])) {
      if (Number.isFinite(it.pieceNo)) maxNo = Math.max(maxNo, it.pieceNo);
    }
    return Math.max(maxNo, (existingItems || []).length) + 1;
  }

  function autoNamePiece(rawItem, existingItems = []) {
    const role = inferPieceRole(rawItem);
    const num = Number.isFinite(rawItem.pieceNo) ? rawItem.pieceNo : nextPieceNumber(existingItems);
    const roleLabel = ROLE_LABELS[role] || "Parça";
    const cleanHint = String(rawItem.rawLabel || rawItem.label || rawItem.title || "")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 24);

    if (rawItem.kind === "artboard") {
      return rawItem.title || `Birleşik Tasarım V${(existingItems || []).filter((i) => i.kind === "artboard").length + 1}`;
    }
    if (rawItem.kind === "frame") {
      const dev = rawItem.frameDevice === "desktop" ? "Web Sahnesi" : "Mobil Sahne";
      return `${dev} #${num}`;
    }
    if (rawItem.kind === "note") {
      return cleanHint && cleanHint !== "Tasarım Notu" ? `${cleanHint}` : `Tasarım Notu #${num}`;
    }
    if (rawItem.kind === "style-dna") {
      return cleanHint ? `Stil DNA · ${cleanHint}` : `Stil DNA #${num}`;
    }
    if (rawItem.kind === "image") {
      if (cleanHint && !/^(img|image|screenshot|ekran|photo|dc_)/i.test(cleanHint)) {
        return `${cleanHint} #${num}`;
      }
      return `Ekran Parçası #${num}`;
    }
    // web-clip: rol + kısa anlaşılır bağlam
    if (cleanHint && cleanHint.toLowerCase() !== roleLabel.toLowerCase() && !/^<[a-z0-9]+>$/i.test(cleanHint)) {
      return `${roleLabel} · ${cleanHint}`;
    }
    return `${roleLabel} #${num}`;
  }

  function kindBadgeLabel(kind) {
    if (kind === "web-clip") return "Web Kesit";
    if (kind === "image") return "Görsel";
    if (kind === "style-dna") return "Stil DNA";
    if (kind === "note") return "Not";
    if (kind === "frame") return "Çerçeve";
    if (kind === "artboard") return "Canlı Tasarım";
    return "Parça";
  }

  // ---------- Yapboz AI Akıl Yürütme & Canlı Birleştirme Planlayıcısı ----------
  function analyzeStageForPuzzle({
    pieces = [],
    pins = [],
    notes = [],
    goal = "",
    device = "mobile",
    tone = "dark",
    radius = "soft",
    palette = [],
    targetOverride = "auto"
  }) {
    const activePieces = pieces.filter((p) => p && p.kind !== "artboard");
    const roleCounts = {};
    for (const p of activePieces) {
      const r = inferPieceRole(p);
      roleCounts[r] = (roleCounts[r] || 0) + 1;
    }
    const allText = [
      goal,
      ...activePieces.map((p) => `${p.title || ""} ${p.text || ""} ${p.body || ""}`),
      ...pins.map((p) => p.note || ""),
      ...notes.map((n) => `${n.title || ""} ${n.body || ""}`)
    ].join(" ").toLowerCase();

    // Hedef ürün tipini akıl yürütme ile belirle
    let targetType = targetOverride && targetOverride !== "auto" ? targetOverride : "";
    if (!targetType) {
      if (/(oyun|game|skor|seviye|bulmaca|yarışma|arcade)/i.test(allText)) targetType = "game";
      else if (/(panel|dashboard|yönetim|rapor|analitik|kpi|tablo|crm)/i.test(allText)) targetType = "dashboard";
      else if (/(mobil|uygulama|app|randevu|sepet|alt menü|ios|android)/i.test(allText) || device === "mobile") targetType = "app";
      else targetType = "site";
    }
    const targetLabels = {
      site: "Web Sayfası",
      app: "Mobil Uygulama",
      dashboard: "Yönetim Paneli",
      game: "İnteraktif Oyun / Deneyim"
    };
    const targetLabel = targetLabels[targetType] || "Web Sayfası";

    // Sektör / domain çıkarımı
    let domainLabel = "Modern Dijital Ürün";
    if (/(payment|billing|stripe|ödeme|fatura|abonelik|plan|pro plan|fiyat)/i.test(allText)) domainLabel = "Ödeme & Abonelik Platformu";
    else if (/(randevu|klinik|kuaför|rezervasyon|saat)/i.test(allText)) domainLabel = "Randevu & Rezervasyon Sistemi";
    else if (/(mağaza|ürün|sepet|e-ticaret|shop|store|satış)/i.test(allText)) domainLabel = "E-Ticaret & Ürün Vitrini";
    else if (/(ai|yapay zekâ|stüdyo|otomasyon|ajan|saas|linear|vercel)/i.test(allText)) domainLabel = "Yapay Zekâ / SaaS Çalışma Alanı";
    else if (/(portfolyo|ajans|tasarım|showcase|galeri)/i.test(allText)) domainLabel = "Kreatif Portfolyo & Tanıtım";

    const cleanGoal = String(goal || "").trim();
    const purpose = cleanGoal
      ? `${cleanGoal} (${targetLabel})`
      : `${domainLabel} · ${targetLabel}`;

    // Parçaları mantıksal yapboz sırasına diz (üstten alta)
    const visualPieces = activePieces.filter((p) => p.kind !== "note" && p.kind !== "frame");
    const sortedPieces = [...visualPieces].sort((a, b) => {
      const pa = ROLE_PRIORITY[inferPieceRole(a)] || 5;
      const pb = ROLE_PRIORITY[inferPieceRole(b)] || 5;
      return pa - pb || a.y - b.y || a.x - b.x;
    });

    const noteInstructions = [
      ...pins.filter((p) => p.note && p.note.trim()).map((p, idx) => `#${idx + 1} (${p.target || "Sahne"}): ${p.note.trim()}`),
      ...notes.filter((n) => n.body && n.body.trim()).map((n) => `${n.title || "Not"}: ${n.body.trim()}`)
    ];

    const reasoning = [];
    reasoning.push(
      cleanGoal
        ? `Hedef anlaşıldı: “${cleanGoal}” doğrultusunda ${targetLabel.toLowerCase()} kurgulanıyor.`
        : `Sahnedeki ${activePieces.length} parça incelendi; içerik ve yerleşimden bunun bir “${domainLabel}” (${targetLabel}) olduğu belirlendi.`
    );
    if (sortedPieces.length) {
      const flowDesc = sortedPieces.slice(0, 4).map((p) => `“${p.title}” (${ROLE_LABELS[inferPieceRole(p)] || "Bölüm"})`).join(" → ");
      reasoning.push(`Yapboz akışı belirlendi: ${flowDesc} sırasıyla birleştirilecek.`);
    }
    if (noteInstructions.length) {
      reasoning.push(`${noteInstructions.length} kullanıcı notu tasarıma doğrudan uygulanıyor: ${noteInstructions.slice(0, 2).join(" · ")}.`);
    }
    if (palette.length) {
      reasoning.push(`Renk uyumu: ${palette.slice(0, 4).join(", ")} paleti ve ${tone === "dark" ? "koyu" : tone === "vibrant" ? "neşeli" : "açık"} yüzey dili korunuyor.`);
    }

    // Eksik bölümler için akıllı AI otomatik öneriler
    const suggestions = [];
    if (!roleCounts.header) {
      suggestions.push({
        id: "sug_navbar",
        role: "header",
        label: targetType === "app" ? "Üst Uygulama Başlığı & Durum Çubuğu" : "Üst Gezinme Çubuğu (Navbar)",
        detail: "Marka logosu, hızlı menü ve ana eylem düğmesi",
        enabled: true
      });
    }
    if (!roleCounts.hero && !sortedPieces.some((p) => inferPieceRole(p) === "hero")) {
      suggestions.push({
        id: "sug_hero",
        role: "hero",
        label: "Karşılama & Değer Önerisi Alanı",
        detail: "Güçlü başlık, açıklama ve birincil aksiyon düğmesi",
        enabled: true
      });
    }
    if (targetType === "app" || /alt menü|mobil/i.test(allText)) {
      suggestions.push({
        id: "sug_tabbar",
        role: "footer",
        label: "Mobil Alt Sekme Çubuğu",
        detail: "Ana Sayfa, Keşfet, İşlemler ve Profil hızlı geçişi",
        enabled: true
      });
    } else if (!roleCounts.footer) {
      suggestions.push({
        id: "sug_footer",
        role: "footer",
        label: "Dönüşüm Çağrısı (CTA) & Alt Bilgi",
        detail: "Hemen başla çağrısı ve düzenli alt bağlantılar",
        enabled: true
      });
    }
    if (roleCounts.pricing || sortedPieces.length >= 2) {
      suggestions.push({
        id: "sug_trust",
        role: "cta",
        label: "Güven Metrikleri & Hızlı Eylem Şeridi",
        detail: "Seçilen buton stiliyle uyumlu etkileşimli şerit",
        enabled: true
      });
    }

    // Hedef sahne içindeki yapboz yuvalarını hesapla
    const slotCount = Math.max(1, sortedPieces.length);
    const planSlots = sortedPieces.map((piece, idx) => ({
      pieceId: piece.id,
      title: piece.title,
      role: inferPieceRole(piece),
      roleLabel: ROLE_LABELS[inferPieceRole(piece)] || "Bölüm",
      order: idx + 1,
      normY: slotCount === 1 ? 0.16 : 0.14 + (idx / Math.max(1, slotCount)) * 0.68,
      normH: clamp(0.68 / Math.max(1, slotCount) - 0.03, 0.16, 0.42)
    }));

    return {
      targetType,
      targetLabel,
      domainLabel,
      purpose,
      reasoning,
      suggestions,
      noteInstructions,
      planSlots,
      orderedPieces: sortedPieces
    };
  }

  // ---------- Canlı Birleştirilmiş Hazır Görsel HTML Üretici ----------
  function composePuzzleHtml({
    plan,
    pieces = [],
    pins = [],
    notes = [],
    palette = [],
    tone = "dark",
    radius = "soft",
    device = "mobile",
    title = "Birleşik Tasarım",
    enabledSuggestionIds = null
  }) {
    const isDark = tone === "dark";
    const isVibrant = tone === "vibrant";
    const accent = palette.find((c) => !/^#(0|1|f|e)[0-9a-f]{5}$/i.test(c)) || palette[0] || "#4285f4";
    const accent2 = palette[1] && palette[1].toLowerCase() !== accent.toLowerCase() ? palette[1] : "#8ab4f8";
    const bg = isDark ? "#0d111a" : isVibrant ? "#f6f7ff" : "#f7f9fc";
    const cardBg = isDark ? "#151b28" : "#ffffff";
    const cardBorder = isDark ? "rgba(138,180,248,0.18)" : "rgba(15,23,42,0.10)";
    const ink = isDark ? "#eef3fc" : "#111827";
    const muted = isDark ? "#9aa8c2" : "#52607a";
    const rCard = radius === "sharp" ? "8px" : radius === "pill" ? "24px" : "16px";
    const rBtn = radius === "sharp" ? "6px" : radius === "pill" ? "999px" : "12px";

    const enabledSet = enabledSuggestionIds ? new Set(enabledSuggestionIds) : null;
    const activeSugs = (plan?.suggestions || []).filter((s) => enabledSet ? enabledSet.has(s.id) : s.enabled);
    const hasSug = (id) => activeSugs.some((s) => s.id === id);

    const ordered = (plan?.orderedPieces?.length ? plan.orderedPieces : pieces.filter((p) => p.kind !== "artboard" && p.kind !== "note" && p.kind !== "frame"));
    const noteTextAll = [
      ...pins.map((p) => p.note || ""),
      ...notes.map((n) => `${n.title || ""} ${n.body || ""}`)
    ].join(" ");
    const alignLeft = /sola hizala|left/i.test(noteTextAll);
    const useButtonStyleNote = /buton stili|button/i.test(noteTextAll);

    const renderedSections = ordered.map((it, idx) => {
      const roleLbl = ROLE_LABELS[inferPieceRole(it)] || "Bölüm";
      const piecePins = pins.filter((p) => p.itemId === it.id && p.note);
      const pinBadges = piecePins.map((p) => `<span class="gm-note-chip">✦ ${escapeHtml(p.note)}</span>`).join("");

      if (it.kind === "image" && it.dataUrl) {
        return `
          <section class="gm-sec gm-sec-img" data-piece="${idx + 1}">
            <div class="gm-sec-meta"><span>#${idx + 1} · ${escapeHtml(roleLbl)}</span><b>${escapeHtml(it.title)}</b></div>
            <div class="gm-img-box"><img src="${it.dataUrl}" alt="${escapeHtml(it.title)}"/></div>
            ${pinBadges ? `<div class="gm-note-row">${pinBadges}</div>` : ""}
          </section>`;
      }
      if (it.kind === "style-dna") {
        const sw = (it.colors || []).map((c) => `<span class="gm-sw"><i style="background:${escapeHtml(c)}"></i>${escapeHtml(c)}</span>`).join("");
        return `
          <section class="gm-sec gm-sec-dna" data-piece="${idx + 1}">
            <div class="gm-sec-meta"><span>Tasarım DNA</span><b>${escapeHtml(it.title)}</b></div>
            <div class="gm-sw-row">${sw}</div>
          </section>`;
      }
      // web-clip: gerçek HTML kesitini izole ve okunaklı kutuda sun + çıkarılan metin/aksiyon
      const safePreview = String(it.html || "")
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/\son[a-z]+\s*=/gi, " data-off-");
      const heading = escapeHtml(it.title || roleLbl);
      const excerpt = escapeHtml((it.text || "").slice(0, 180));
      return `
        <section class="gm-sec gm-sec-clip" data-piece="${idx + 1}">
          <div class="gm-sec-meta"><span>#${idx + 1} · ${escapeHtml(roleLbl)}</span><b>${heading}</b></div>
          <div class="gm-clip-render" style="background:${escapeHtml(it.bg || "#ffffff")}">
            <div class="gm-clip-inner">${safePreview || `<p style="margin:0;color:#111827">${excerpt || heading}</p>`}</div>
          </div>
          ${pinBadges ? `<div class="gm-note-row">${pinBadges}</div>` : ""}
        </section>`;
    }).join("\n");

    const notesSection = (notes.filter((n) => n.body).length > 0 || pins.filter((p) => p.note).length > 0) ? `
      <section class="gm-sec gm-sec-notes">
        <div class="gm-sec-meta"><span>Uygulanan Notlar</span><b>Tasarım Talimatları</b></div>
        <div class="gm-note-row">
          ${notes.filter((n) => n.body).map((n) => `<span class="gm-note-chip">📝 ${escapeHtml(n.title ? n.title + ": " + n.body : n.body)}</span>`).join("")}
          ${pins.filter((p) => p.note).map((p, i) => `<span class="gm-note-chip">#${i + 1} ${escapeHtml(p.note)}</span>`).join("")}
        </div>
      </section>` : "";

    const navbarHtml = hasSug("sug_navbar") ? `
      <header class="gm-nav">
        <div class="gm-brand"><span class="gm-logo"></span><strong>${escapeHtml(title || "Gitmapp Proje")}</strong></div>
        <nav class="gm-links">
          <a href="#ozellikler">Özellikler</a>
          <a href="#planlar">Planlar</a>
          <a href="#iletisim">Başla</a>
        </nav>
        <button type="button" class="gm-cta-sm" onclick="gmAction('Hemen Başla seçildi')">Başla</button>
      </header>` : "";

    const heroHtml = hasSug("sug_hero") ? `
      <section class="gm-hero ${alignLeft ? "left" : ""}">
        <span class="gm-pill">✦ ${escapeHtml(plan?.targetLabel || "Birleşik Tasarım")}</span>
        <h1>${escapeHtml(plan?.purpose || title || "Yeni Dijital Deneyim")}</h1>
        <p>${escapeHtml(plan?.reasoning?.[0] || "Seçilen ekran parçaları, renk paleti ve tasarım notları tek bir akıcı arayüzde birleştirildi.")}</p>
        <div class="gm-hero-acts">
          <button type="button" class="gm-btn-primary" onclick="gmAction('Ana eylem başlatıldı')">Hemen Dene</button>
          <button type="button" class="gm-btn-ghost" onclick="gmAction('Önizleme detayı açıldı')">Canlı İncele</button>
        </div>
      </section>` : "";

    const trustHtml = hasSug("sug_trust") ? `
      <section class="gm-trust">
        <div><strong>99.9%</strong><span>Kesintisiz Çalışma</span></div>
        <div><strong>${Math.max(1, ordered.length)} Parça</strong><span>Tek Arayüzde Uyumlu</span></div>
        <div><strong>Hazır</strong><span>Geliştirmeye Aktarılabilir</span></div>
      </section>` : "";

    const footerHtml = hasSug("sug_tabbar") ? `
      <nav class="gm-tabbar" aria-label="Mobil alt menü">
        <button type="button" class="on" onclick="gmTab(this,'Ana Sayfa')">Ana Sayfa</button>
        <button type="button" onclick="gmTab(this,'Keşfet')">Keşfet</button>
        <button type="button" onclick="gmTab(this,'İşlemler')">İşlemler</button>
        <button type="button" onclick="gmTab(this,'Profil')">Profil</button>
      </nav>` : hasSug("sug_footer") ? `
      <footer class="gm-footer">
        <div><strong>${escapeHtml(title || "Tasarım")}</strong> · ${escapeHtml(plan?.domainLabel || "Hazır Önizleme")}</div>
        <button type="button" class="gm-btn-primary" onclick="gmAction('Dönüşüm butonu tıklandı')">Ücretsiz Başla →</button>
      </footer>` : "";

    const isMobileLayout = device === "mobile" || plan?.targetType === "app";

    return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title || "Birleşik Tasarım")}</title>
<style>
  :root{--bg:${bg};--card:${cardBg};--line:${cardBorder};--ink:${ink};--muted:${muted};--acc:${accent};--acc2:${accent2};--rc:${rCard};--rb:${rBtn}}
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;min-height:100%;background:var(--bg);color:var(--ink);font-family:Inter,-apple-system,BlinkMacSystemFont,system-ui,sans-serif;line-height:1.5}
  body{padding-bottom:${hasSug("sug_tabbar") ? "76px" : "28px"};background-image:radial-gradient(circle at 18% 8%,color-mix(in srgb,var(--acc) 18%,transparent),transparent 46%),radial-gradient(circle at 86% 18%,color-mix(in srgb,var(--acc2) 14%,transparent),transparent 42%)}
  .gm-shell{max-width:${isMobileLayout ? "430px" : "1040px"};margin:0 auto;padding:16px;display:flex;flex-direction:column;gap:16px}
  .gm-nav{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-radius:var(--rc);background:color-mix(in srgb,var(--card) 88%,transparent);border:1px solid var(--line);backdrop-filter:blur(12px);position:sticky;top:10px;z-index:20}
  .gm-brand{display:flex;align-items:center;gap:9px;font-size:14px}
  .gm-logo{width:24px;height:24px;border-radius:8px;background:linear-gradient(135deg,var(--acc),var(--acc2));display:inline-block;box-shadow:0 6px 16px -4px color-mix(in srgb,var(--acc) 55%,transparent)}
  .gm-links{display:${isMobileLayout ? "none" : "flex"};gap:16px;font-size:13px}
  .gm-links a{color:var(--muted);text-decoration:none;font-weight:500}
  .gm-links a:hover{color:var(--ink)}
  .gm-cta-sm,.gm-btn-primary{border:0;border-radius:var(--rb);background:linear-gradient(135deg,var(--acc),var(--acc2));color:#ffffff;font:650 13px/1 inherit;padding:10px 16px;cursor:pointer;box-shadow:${useButtonStyleNote ? "0 10px 24px -6px color-mix(in srgb,var(--acc) 65%,transparent),inset 0 1px 0 rgba(255,255,255,.35)" : "0 8px 20px -8px color-mix(in srgb,var(--acc) 55%,transparent)"};transition:transform .14s ease,filter .14s ease}
  .gm-cta-sm:hover,.gm-btn-primary:hover{filter:brightness(1.06);transform:translateY(-1px)}
  .gm-btn-ghost{border:1px solid var(--line);border-radius:var(--rb);background:var(--card);color:var(--ink);font:600 13px/1 inherit;padding:10px 16px;cursor:pointer}
  .gm-hero{padding:${isMobileLayout ? "22px 18px" : "34px 28px"};border-radius:var(--rc);background:var(--card);border:1px solid var(--line);text-align:${alignLeft ? "left" : "center"};display:flex;flex-direction:column;align-items:${alignLeft ? "flex-start" : "center"};gap:12px}
  .gm-pill{display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:999px;background:color-mix(in srgb,var(--acc) 16%,transparent);color:var(--acc);font:650 11.5px/1 inherit;border:1px solid color-mix(in srgb,var(--acc) 32%,transparent)}
  .gm-hero h1{margin:0;font-size:${isMobileLayout ? "22px" : "30px"};line-height:1.18;letter-spacing:-.02em;max-width:22ch}
  .gm-hero p{margin:0;font-size:13.5px;color:var(--muted);max-width:54ch}
  .gm-hero-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}
  .gm-grid{display:grid;grid-template-columns:${isMobileLayout ? "1fr" : "repeat(auto-fit,minmax(300px,1fr))"};gap:14px}
  .gm-sec{border-radius:var(--rc);background:var(--card);border:1px solid var(--line);padding:14px;display:flex;flex-direction:column;gap:10px;overflow:hidden}
  .gm-sec-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--muted)}
  .gm-sec-meta b{color:var(--ink);font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .gm-clip-render{border-radius:12px;overflow:hidden;border:1px solid rgba(15,23,42,.08);padding:12px;color:#111827;max-height:300px;overflow-y:auto}
  .gm-clip-inner{font-size:13px;line-height:1.45}
  .gm-clip-inner img{max-width:100%;height:auto;border-radius:8px}
  .gm-img-box{border-radius:12px;overflow:hidden;border:1px solid var(--line)}
  .gm-img-box img{width:100%;height:auto;display:block}
  .gm-sw-row,.gm-note-row{display:flex;flex-wrap:wrap;gap:6px}
  .gm-sw,.gm-note-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;background:color-mix(in srgb,var(--acc) 12%,transparent);border:1px solid color-mix(in srgb,var(--acc) 26%,transparent);font:550 11.5px/1.2 inherit;color:var(--ink)}
  .gm-sw i{width:11px;height:11px;border-radius:50%;display:inline-block}
  .gm-trust{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:14px;border-radius:var(--rc);background:var(--card);border:1px solid var(--line);text-align:center}
  .gm-trust strong{display:block;font-size:16px;color:var(--ink)}
  .gm-trust span{font-size:11px;color:var(--muted)}
  .gm-footer{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:16px;border-radius:var(--rc);background:var(--card);border:1px solid var(--line);font-size:12.5px;color:var(--muted)}
  .gm-tabbar{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);width:min(410px,calc(100% - 20px));display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:6px;border-radius:999px;background:color-mix(in srgb,var(--card) 92%,transparent);border:1px solid var(--line);backdrop-filter:blur(16px);box-shadow:0 12px 30px -10px rgba(0,0,0,.45)}
  .gm-tabbar button{border:0;border-radius:999px;background:transparent;color:var(--muted);font:600 11.5px/1 inherit;padding:9px 4px;cursor:pointer}
  .gm-tabbar button.on{background:color-mix(in srgb,var(--acc) 22%,transparent);color:var(--acc)}
  .gm-toast{position:fixed;top:16px;right:16px;padding:9px 14px;border-radius:999px;background:#0f172a;color:#eef4ff;border:1px solid rgba(138,180,248,.45);font:600 12px/1.2 inherit;opacity:0;transform:translateY(-6px);transition:all .2s ease;pointer-events:none;z-index:99}
  .gm-toast.show{opacity:1;transform:translateY(0)}
</style>
</head>
<body>
  <div class="gm-toast" id="gmToast" role="status"></div>
  <main class="gm-shell">
    ${navbarHtml}
    ${heroHtml}
    <div class="gm-grid">${renderedSections}</div>
    ${notesSection}
    ${trustHtml}
    ${footerHtml}
  </main>
  <script>
    function gmAction(msg){var t=document.getElementById('gmToast');if(!t)return;t.textContent='✦ '+msg;t.classList.add('show');clearTimeout(window.__gt);window.__gt=setTimeout(function(){t.classList.remove('show')},1800)}
    function gmTab(btn,lbl){document.querySelectorAll('.gm-tabbar button').forEach(function(b){b.classList.remove('on')});btn.classList.add('on');gmAction(lbl+' sekmesi')}
  </script>
</body>
</html>`;
  }

  function compressImage(fileOrBlob, maxDim = 1100) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Görsel okunamadı"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Görsel yüklenemedi"));
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const ctx = c.getContext("2d");
          ctx.fillStyle = "#171b24";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = c.toDataURL("image/jpeg", 0.84);
          const colors = sampleColors(ctx, w, h);
          resolve({ dataUrl, width: img.width, height: img.height, colors });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(fileOrBlob);
    });
  }

  function sampleColors(ctx, w, h) {
    try {
      const buckets = new Map();
      const stepX = Math.max(1, Math.floor(w / 18));
      const stepY = Math.max(1, Math.floor(h / 18));
      const data = ctx.getImageData(0, 0, w, h).data;
      for (let y = 0; y < h; y += stepY) {
        for (let x = 0; x < w; x += stepX) {
          const i = (y * w + x) * 4;
          const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
          if (a < 180) continue;
          const qr = Math.round(r / 24) * 24;
          const qg = Math.round(g / 24) * 24;
          const qb = Math.round(b / 24) * 24;
          const hx = "#" + [qr, qg, qb].map((n) => clamp(n, 0, 255).toString(16).padStart(2, "0")).join("");
          buckets.set(hx, (buckets.get(hx) || 0) + 1);
        }
      }
      return [...buckets.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([hex]) => hex)
        .filter((hex) => hex !== "#ffffff" && hex !== "#f0f0f0" && hex !== "#000000")
        .slice(0, 4);
    } catch {
      return [];
    }
  }

  function clipSrcDoc(clip) {
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:10px;background:${clip.bg || "#ffffff"};overflow:hidden;box-sizing:border-box}*{box-sizing:border-box}${clip.css || ""}</style></head><body>${clip.html || ""}</body></html>`;
  }

  function strokeToPath(points) {
    if (!points || points.length < 2) return "";
    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 1; i < points.length - 1; i++) {
      const mx = (points[i].x + points[i + 1].x) / 2;
      const my = (points[i].y + points[i + 1].y) / 2;
      d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
    }
    const last = points[points.length - 1];
    d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    return d;
  }

  async function renderBoardComposite(items, strokes, pins, isDark = true) {
    if (!items.length && !strokes.length && !pins.length) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const it of items) {
      minX = Math.min(minX, it.x);
      minY = Math.min(minY, it.y);
      maxX = Math.max(maxX, it.x + it.w);
      maxY = Math.max(maxY, it.y + it.h);
    }
    for (const st of strokes) {
      for (const p of (st.points || [])) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
    }
    for (const pin of pins) {
      minX = Math.min(minX, pin.x - 20);
      minY = Math.min(minY, pin.y - 20);
      maxX = Math.max(maxX, pin.x + 20);
      maxY = Math.max(maxY, pin.y + 20);
    }
    if (!Number.isFinite(minX)) return null;
    const pad = 44;
    const bw = Math.max(260, maxX - minX + pad * 2);
    const bh = Math.max(260, maxY - minY + pad * 2);
    const scale = Math.min(1, 1200 / Math.max(bw, bh));
    const cw = Math.max(260, Math.round(bw * scale));
    const ch = Math.max(260, Math.round(bh * scale));

    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = isDark ? "#0e1015" : "#f4f7fc";
    ctx.fillRect(0, 0, cw, ch);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-minX + pad, -minY + pad);

    for (const it of items) {
      ctx.save();
      const cardFill = it.kind === "frame"
        ? (isDark ? "#13161d" : "#ffffff")
        : it.kind === "note"
          ? (isDark ? "#1b2232" : "#eef3fa")
          : (it.bg || (isDark ? "#171b24" : "#ffffff"));
      ctx.fillStyle = cardFill;
      ctx.strokeStyle = it.kind === "frame" ? "#8ab4f8" : (isDark ? "#2b3346" : "#cbd5e1");
      ctx.lineWidth = it.kind === "frame" ? 2 : 1.5;
      if (it.kind === "frame") ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(it.x, it.y, it.w, it.h, 14) : ctx.rect(it.x, it.y, it.w, it.h);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      if (it.kind === "image" && it.dataUrl) {
        try {
          const img = await new Promise((res, rej) => {
            const el = new Image();
            el.onload = () => res(el);
            el.onerror = rej;
            el.src = it.dataUrl;
          });
          ctx.drawImage(img, it.x, it.y, it.w, it.h);
        } catch {}
      } else {
        ctx.fillStyle = isDark ? "#e8edf6" : "#161c28";
        ctx.font = "600 14px system-ui,sans-serif";
        ctx.fillText(String(it.title || it.label || it.kind).slice(0, 44), it.x + 14, it.y + 26);
        const bodyText = it.kind === "note" ? (it.body || "") : (it.text || "");
        if (bodyText) {
          ctx.fillStyle = isDark ? "#9aa6bc" : "#4b576e";
          ctx.font = "400 12px system-ui,sans-serif";
          const lines = String(bodyText).slice(0, 200).split(/\n/);
          lines.slice(0, 5).forEach((ln, li) => {
            ctx.fillText(ln.slice(0, 54), it.x + 14, it.y + 48 + li * 17);
          });
        }
        if (Array.isArray(it.colors) && it.colors.length) {
          it.colors.slice(0, 6).forEach((hx, idx) => {
            ctx.fillStyle = hx;
            ctx.beginPath();
            ctx.arc(it.x + 22 + idx * 22, it.y + it.h - 20, 7, 0, Math.PI * 2);
            ctx.fill();
          });
        }
      }
      ctx.restore();
    }

    for (const st of strokes) {
      if (!st.points || st.points.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = st.color || "#8ab4f8";
      ctx.lineWidth = st.size || 3;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.globalAlpha = st.size >= 10 ? 0.35 : 1;
      ctx.beginPath();
      ctx.moveTo(st.points[0].x, st.points[0].y);
      for (let i = 1; i < st.points.length; i++) ctx.lineTo(st.points[i].x, st.points[i].y);
      ctx.stroke();
      if (st.type === "arrow") {
        const a = st.points[st.points.length - 2];
        const b = st.points[st.points.length - 1];
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - 14 * Math.cos(ang - 0.45), b.y - 14 * Math.sin(ang - 0.45));
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - 14 * Math.cos(ang + 0.45), b.y - 14 * Math.sin(ang + 0.45));
        ctx.stroke();
      }
      ctx.restore();
    }

    pins.forEach((pin, idx) => {
      ctx.save();
      ctx.fillStyle = "#8ab4f8";
      ctx.beginPath();
      ctx.arc(pin.x, pin.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isDark ? "#0e1015" : "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "#062047";
      ctx.font = "700 13px system-ui,sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(idx + 1), pin.x, pin.y);
      ctx.restore();
    });

    ctx.restore();
    return canvas.toDataURL("image/jpeg", 0.84);
  }

  function DesignCanvas({
    auth,
    embedded = false,
    projectTitle = "",
    projectHtml = "",
    onBack,
    onSwitchToElementEdit,
    onPromoteToStudio
  }) {
    const storageKey = "gmWhiteCanvas:" + (auth?.user?.id || "guest");
    const saved = useMemo(() => LS.get(storageKey, null) || {}, [storageKey]);

    const [boardTitle, setBoardTitle] = useState(projectTitle || saved.title || "Tasarım Sahnesi");
    const [items, setItems] = useState(() => Array.isArray(saved.items) ? saved.items : []);
    const [strokes, setStrokes] = useState(() => Array.isArray(saved.strokes) ? saved.strokes : []);
    const [pins, setPins] = useState(() => Array.isArray(saved.pins) ? saved.pins : []);
    const [selectedIds, setSelectedIds] = useState([]);
    const [openPinId, setOpenPinId] = useState(null);

    const [cam, setCam] = useState({ x: 80, y: 90, z: 1 });
    const [tool, setTool] = useState("select"); // select | hand | pen | arrow | frame | note | comment | eraser
    const [inkColor, setInkColor] = useState("#8ab4f8");
    const [inkSize, setInkSize] = useState(3);
    const [device, setDevice] = useState("mobile"); // mobile | tablet | desktop
    const [tone, setTone] = useState(() => saved.tone || currentAppSpectrum()); // light | dark | vibrant
    const [radius, setRadius] = useState(() => saved.radius || "soft"); // sharp | soft | pill
    const [surface, setSurface] = useState(() => saved.surface || "auto"); // auto | dark | light
    const [gridStyle, setGridStyle] = useState(() => saved.gridStyle || "dots"); // dots | grid | none
    const [customColors, setCustomColors] = useState(() => Array.isArray(saved.customColors) ? saved.customColors : []);
    const [lockedColors, setLockedColors] = useState(() => Array.isArray(saved.lockedColors) ? saved.lockedColors : []);

    const [history, setHistory] = useState([]);
    const [redoStack, setRedoStack] = useState([]);
    const [guides, setGuides] = useState({ x: null, y: null });
    const [marquee, setMarquee] = useState(null);
    const [draftFrame, setDraftFrame] = useState(null);
    const [draftStroke, setDraftStroke] = useState(null);
    const [panning, setPanning] = useState(false);
    const [confirmClear, setConfirmClear] = useState(false);

    // Parça listesi, iniş parlaması, sürükleme çakışma uyarısı & yan yana dizme kayması
    const [piecesOpen, setPiecesOpen] = useState(false);
    const [editingPieceId, setEditingPieceId] = useState(null);
    const [justLandedIds, setJustLandedIds] = useState([]);
    const [landingBeacon, setLandingBeacon] = useState(null); // { key, x, y, w, h, label }
    const [collidingIds, setCollidingIds] = useState([]);
    const [gliding, setGliding] = useState(false);

    // AI Sentez, Akıl Yürütme & Canlı Yapboz Birleştirme
    const [synthOpen, setSynthOpen] = useState(false);
    const [synthGoal, setSynthGoal] = useState("");
    const [puzzleTarget, setPuzzleTarget] = useState("auto"); // auto | site | app | dashboard | game
    const [disabledSuggestions, setDisabledSuggestions] = useState([]);
    const [genBusy, setGenBusy] = useState(false);
    const [genStep, setGenStep] = useState(0);
    const [puzzleRun, setPuzzleRun] = useState(null);
    // puzzleRun = { active, phase, statusText, targetBox, activePieceId, flyingPiece, landedSlotIds, plan, trail }

    // Tek tıkla Geliştirme Alanına AI Stüdyo ışık süzmesi aktarımı
    const [magicTransfer, setMagicTransfer] = useState(null); // { targetId, label }

    // Sağ açılır Canlı Web Önizleme & Bölüm Kesici
    const [webOpen, setWebOpen] = useState(false);
    const [webInput, setWebInput] = useState("https://stripe.com");
    const [webPage, setWebPage] = useState(null);
    const [webHistory, setWebHistory] = useState([]);
    const [webDevice, setWebDevice] = useState("desktop");
    const [webLoading, setWebLoading] = useState(false);
    const [webError, setWebError] = useState("");
    const [clipMode, setClipMode] = useState(true);
    const [drawerWidth, setDrawerWidth] = useState(null);
    const [drawerResizing, setDrawerResizing] = useState(false);

    const viewportRef = useRef(null);
    const fileInputRef = useRef(null);
    const webFrameRef = useRef(null);
    const webAbortRef = useRef(null);
    const touchPointers = useRef(new Map());
    const pinchRef = useRef(null);
    const spaceHeld = useRef(false);
    const puzzleTimers = useRef([]);
    const camRef = useRef(cam);
    camRef.current = cam;
    const itemsRef = useRef(items);
    itemsRef.current = items;

    const webLiveDoc = webPage?.html || "";

    useEffect(() => {
      return () => {
        puzzleTimers.current.forEach((t) => clearTimeout(t));
        puzzleTimers.current = [];
      };
    }, []);

    // Otomatik taslak kaydı
    useEffect(() => {
      const compactItems = items.slice(-28).map((it) => ({
        ...it,
        generating: false,
        css: it.css ? it.css.slice(0, 20000) : undefined
      }));
      LS.set(storageKey, {
        title: boardTitle,
        items: compactItems,
        strokes: strokes.slice(-80),
        pins: pins.slice(-30),
        tone,
        radius,
        surface,
        gridStyle,
        customColors: customColors.slice(0, 6),
        lockedColors: lockedColors.slice(0, 6)
      });
    }, [storageKey, boardTitle, items, strokes, pins, tone, radius, surface, gridStyle, customColors, lockedColors]);

    useEffect(() => {
      if (!confirmClear) return;
      const t = setTimeout(() => setConfirmClear(false), 3500);
      return () => clearTimeout(t);
    }, [confirmClear]);

    const hasProjectHtml = !!(projectHtml && projectHtml.trim().length > 40);

    const triggerLandingGlow = useCallback((id, box, label = "") => {
      if (id) {
        setJustLandedIds((prev) => [...prev.filter((x) => x !== id), id]);
        setTimeout(() => {
          setJustLandedIds((prev) => prev.filter((x) => x !== id));
        }, 1250);
      }
      if (box) {
        const key = uid();
        setLandingBeacon({ key, x: box.x, y: box.y, w: box.w, h: box.h, label });
        setTimeout(() => {
          setLandingBeacon((cur) => (cur && cur.key === key ? null : cur));
        }, 1150);
      }
    }, []);

    const triggerGlide = useCallback(() => {
      setGliding(true);
      setTimeout(() => setGliding(false), 420);
    }, []);

    const pushHistory = useCallback(() => {
      setHistory((h) => [...h.slice(-24), { items, strokes, pins }]);
      setRedoStack([]);
    }, [items, strokes, pins]);

    const undo = useCallback(() => {
      setHistory((h) => {
        if (!h.length) return h;
        const prev = h[h.length - 1];
        setRedoStack((r) => [...r.slice(-24), { items, strokes, pins }]);
        setItems(prev.items);
        setStrokes(prev.strokes);
        setPins(prev.pins);
        return h.slice(0, -1);
      });
    }, [items, strokes, pins]);

    const redo = useCallback(() => {
      setRedoStack((r) => {
        if (!r.length) return r;
        const next = r[r.length - 1];
        setHistory((h) => [...h.slice(-24), { items, strokes, pins }]);
        setItems(next.items);
        setStrokes(next.strokes);
        setPins(next.pins);
        return r.slice(0, -1);
      });
    }, [items, strokes, pins]);

    // Sahneden ve özel seçimlerden toplanan renk paleti
    const palette = useMemo(() => {
      const all = [];
      const seen = new Set();
      const pushHex = (c) => {
        if (/^#[0-9a-f]{6}$/i.test(c) && !seen.has(c.toLowerCase())) {
          seen.add(c.toLowerCase());
          all.push(c);
        }
      };
      for (const c of customColors) pushHex(c);
      for (const it of items) {
        for (const c of (it.colors || [])) pushHex(c);
      }
      if (!all.length) DEFAULT_SWATCHES.forEach(pushHex);
      return all.slice(0, 8);
    }, [items, customColors]);

    // Anlık Yapboz AI Akıl Yürütme Planı (parçalar, notlar veya hedef değiştikçe canlı güncellenir)
    const scopePiecesForAI = useMemo(() => {
      const selectedNonArt = selectedIds.length
        ? items.filter((it) => selectedIds.includes(it.id) && it.kind !== "artboard")
        : [];
      return selectedNonArt.length ? selectedNonArt : items.filter((it) => it.kind !== "artboard");
    }, [items, selectedIds]);

    const livePuzzlePlan = useMemo(() => {
      const scopeIds = new Set(scopePiecesForAI.map((it) => it.id));
      const scopePins = selectedIds.length ? pins.filter((p) => !p.itemId || scopeIds.has(p.itemId)) : pins;
      const scopeNotes = scopePiecesForAI.filter((it) => it.kind === "note");
      return analyzeStageForPuzzle({
        pieces: scopePiecesForAI,
        pins: scopePins,
        notes: scopeNotes,
        goal: synthGoal,
        device,
        tone,
        radius,
        palette: lockedColors.length ? lockedColors : palette,
        targetOverride: puzzleTarget
      });
    }, [scopePiecesForAI, pins, selectedIds, synthGoal, device, tone, radius, lockedColors, palette, puzzleTarget]);

    const screenToWorld = useCallback((clientX, clientY) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const c = camRef.current;
      return {
        x: (clientX - rect.left - c.x) / c.z,
        y: (clientY - rect.top - c.y) / c.z
      };
    }, []);

    const viewportCenterWorld = useCallback(() => {
      const rect = viewportRef.current?.getBoundingClientRect();
      const c = camRef.current;
      if (!rect) return { x: 240, y: 180 };
      return {
        x: Math.round((rect.width / 2 - c.x) / c.z),
        y: Math.round((rect.height / 2 - c.y) / c.z)
      };
    }, []);

    const zoomBy = useCallback((factor) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      setCam((c) => {
        const nz = clamp(c.z * factor, 0.28, 2.4);
        if (!rect) return { ...c, z: nz };
        const cx = rect.width / 2;
        const cy = rect.height / 2;
        return {
          x: cx - ((cx - c.x) / c.z) * nz,
          y: cy - ((cy - c.y) / c.z) * nz,
          z: nz
        };
      });
    }, []);

    const focusBoxesInView = useCallback((boxes, pad = 110) => {
      if (!boxes || !boxes.length) return;
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const b of boxes) {
        minX = Math.min(minX, b.x);
        minY = Math.min(minY, b.y);
        maxX = Math.max(maxX, b.x + b.w);
        maxY = Math.max(maxY, b.y + b.h);
      }
      if (!Number.isFinite(minX)) return;
      const z = clamp(
        Math.min((rect.width - pad * 2) / Math.max(220, maxX - minX), (rect.height - pad * 2) / Math.max(220, maxY - minY)),
        0.34,
        1.15
      );
      setCam({
        x: Math.round(rect.width / 2 - ((minX + maxX) / 2) * z),
        y: Math.round(rect.height / 2 - ((minY + maxY) / 2) * z),
        z
      });
    }, []);

    const focusItemInView = useCallback((it) => {
      if (!it) return;
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      const z = clamp(camRef.current.z, 0.65, 1.15);
      setCam({
        x: Math.round(rect.width / 2 - (it.x + it.w / 2) * z),
        y: Math.round(rect.height / 2 - (it.y + it.h / 2) * z),
        z
      });
    }, []);

    const removePieceById = useCallback((id) => {
      pushHistory();
      setItems((prev) => prev.filter((x) => x.id !== id));
      setPins((prev) => prev.filter((p) => p.itemId !== id));
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      setEditingPieceId((cur) => (cur === id ? null : cur));
    }, [pushHistory]);

    const arrangeAllSideBySide = useCallback(() => {
      if (itemsRef.current.length < 2) return;
      pushHistory();
      triggerGlide();
      const baseOrigin = {
        x: Math.min(...itemsRef.current.map((i) => i.x), 80),
        y: Math.min(...itemsRef.current.map((i) => i.y), 120)
      };
      const arranged = arrangeSideBySideLayout(itemsRef.current, pins, baseOrigin);
      setItems(arranged.items);
      setPins(arranged.pins);
      setTimeout(() => focusBoxesInView(arranged.items, 110), 60);
      toast && toast("Parçalar yan yana, üst üste binmeden dizildi");
    }, [pins, pushHistory, triggerGlide, focusBoxesInView, toast]);

    const duplicateItems = useCallback((idsToDup) => {
      const targetIds = idsToDup?.length ? idsToDup : selectedIds;
      if (!targetIds.length) return;
      const set = new Set(targetIds);
      const source = itemsRef.current;
      const running = [...source];
      const clones = [];
      for (const it of source.filter((x) => set.has(x.id))) {
        const spot = findNonOverlappingSpot(running, it.w, it.h, it.x + it.w + PIECE_GAP_X, it.y, { includeFrames: it.kind === "frame" });
        const pieceNo = nextPieceNumber(running);
        const clone = {
          ...it,
          id: uid(),
          pieceNo,
          title: autoNamePiece({ ...it, pieceNo, rawLabel: it.rawLabel || it.title }, running),
          x: spot.x,
          y: spot.y,
          generating: false
        };
        running.push(clone);
        clones.push(clone);
      }
      if (!clones.length) return;
      pushHistory();
      setItems(running);
      setSelectedIds(clones.map((c) => c.id));
      triggerLandingGlow(clones[0].id, clones[0], clones[0].title);
      toast && toast(clones.length > 1 ? `${clones.length} parça yanına çoğaltıldı` : `“${clones[0].title}” yanına çoğaltıldı`);
    }, [selectedIds, pushHistory, triggerLandingGlow, toast]);

    const addImageFiles = useCallback(async (fileList, dropPt = null) => {
      const list = [...(fileList || [])].filter((f) => f && f.type && f.type.startsWith("image/"));
      if (!list.length) return;
      pushHistory();
      const center = dropPt || viewportCenterWorld();
      const created = [];
      for (const file of list.slice(0, 5)) {
        try {
          const { dataUrl, width, height, colors } = await compressImage(file);
          const ratio = width && height ? width / height : 1.3;
          const w = clamp(Math.round(ratio > 1 ? 300 : 210), 170, 360);
          const h = clamp(Math.round(w / ratio), 140, 420);
          const id = uid();
          const rawLabel = (file.name || "Ekran görüntüsü").replace(/\.[^.]+$/, "").slice(0, 36);
          let placedItem = null;
          setItems((prev) => {
            const spot = findNonOverlappingSpot(prev, w, h, center.x - w / 2, center.y - h / 2);
            const pieceNo = nextPieceNumber(prev);
            placedItem = {
              id,
              kind: "image",
              role: "image",
              pieceNo,
              rawLabel,
              title: autoNamePiece({ kind: "image", rawLabel, pieceNo }, prev),
              x: spot.x,
              y: spot.y,
              w,
              h,
              dataUrl,
              colors
            };
            return [...prev, placedItem];
          });
          if (placedItem) {
            created.push(placedItem);
            triggerLandingGlow(id, placedItem, placedItem.title);
          }
          setSelectedIds([id]);
        } catch (err) {
          toast && toast(err.message || "Görsel eklenemedi");
        }
      }
      if (created.length) {
        toast && toast(created.length > 1 ? `${created.length} ekran parçası sahneye eklendi` : `“${created[0].title}” sahneye yerleşti`);
      }
    }, [pushHistory, viewportCenterWorld, triggerLandingGlow, toast]);

    // ⌘V panodan görsel yapıştırma + klavye kısayolları
    useEffect(() => {
      const onPaste = (e) => {
        if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
        const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith("image/"));
        if (files.length) {
          e.preventDefault();
          addImageFiles(files);
        }
      };
      const onKeyDown = (e) => {
        if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
        if (e.code === "Space") spaceHeld.current = true;
        const mod = e.metaKey || e.ctrlKey;
        const k = e.key.toLowerCase();
        if (mod && k === "z") {
          e.preventDefault();
          if (e.shiftKey) redo(); else undo();
          return;
        }
        if (mod && k === "d" && selectedIds.length) {
          e.preventDefault();
          duplicateItems(selectedIds);
          return;
        }
        if (mod && k === "a" && items.length) {
          e.preventDefault();
          setSelectedIds(items.map((it) => it.id));
          return;
        }
        if ((e.key === "Delete" || e.key === "Backspace") && selectedIds.length) {
          e.preventDefault();
          pushHistory();
          const drop = new Set(selectedIds);
          setItems((prev) => prev.filter((it) => !drop.has(it.id)));
          setPins((prev) => prev.filter((p) => !drop.has(p.itemId)));
          setSelectedIds([]);
          return;
        }
        if (!mod && !e.altKey) {
          if (k === "v") setTool("select");
          else if (k === "h") setTool("hand");
          else if (k === "p") setTool("pen");
          else if (k === "a") setTool("arrow");
          else if (k === "f") setTool("frame");
          else if (k === "n") setTool("note");
          else if (k === "c") setTool("comment");
          else if (k === "e") setTool("eraser");
          else if (k === "=" || k === "+") zoomBy(1.18);
          else if (k === "-") zoomBy(0.85);
          else if (k === "0") fitView();
        }
      };
      const onKeyUp = (e) => {
        if (e.code === "Space") spaceHeld.current = false;
      };
      addEventListener("paste", onPaste);
      addEventListener("keydown", onKeyDown);
      addEventListener("keyup", onKeyUp);
      return () => {
        removeEventListener("paste", onPaste);
        removeEventListener("keydown", onKeyDown);
        removeEventListener("keyup", onKeyUp);
      };
    }, [addImageFiles, selectedIds, items, undo, redo, pushHistory, duplicateItems, zoomBy]);

    // Sağ Canlı Web Önizleme köprüsünden gelen "clip" ve "nav" mesajlarını dinle
    useEffect(() => {
      const onMsg = (ev) => {
        const d = ev.data;
        if (!d || d.gm !== "explorer") return;
        if (webFrameRef.current && ev.source !== webFrameRef.current.contentWindow) return;
        if (d.type === "ready" && clipMode) {
          webFrameRef.current?.contentWindow?.postMessage({ gm: "explorer-cmd", cmd: "clip-mode", on: true }, "*");
        } else if (d.type === "nav" && d.url) {
          loadLiveWeb(d.url);
        } else if (d.type === "clip" && d.html) {
          pushHistory();
          const center = viewportCenterWorld();
          const w = clamp(Math.round(d.width || 340), 220, 440);
          const h = clamp(Math.round(d.height || 240), 150, 400);
          const id = uid();
          let newPiece = null;
          setItems((prev) => {
            const spot = findNonOverlappingSpot(prev, w, h, center.x - w / 2, center.y - h / 2);
            const pieceNo = nextPieceNumber(prev);
            const rawDraft = {
              kind: "web-clip",
              role: d.role || "",
              tag: d.tag || "section",
              rawLabel: d.label || d.title || "",
              text: d.text || "",
              w,
              h,
              pieceNo
            };
            const role = inferPieceRole(rawDraft);
            const autoTitle = autoNamePiece({ ...rawDraft, role }, prev);
            newPiece = {
              id,
              kind: "web-clip",
              role,
              pieceNo,
              rawLabel: d.label || d.title || "",
              title: autoTitle,
              url: d.url || "",
              tag: d.tag || "section",
              html: d.html,
              css: d.css || "",
              colors: Array.isArray(d.colors) ? d.colors : [],
              font: d.font || "",
              radius: d.radius || "",
              bg: d.bg || "#ffffff",
              text: d.text || "",
              x: spot.x,
              y: spot.y,
              w,
              h
            };
            return [...prev, newPiece];
          });
          setSelectedIds([id]);
          if (newPiece) {
            triggerLandingGlow(id, newPiece, newPiece.title);
            toast && toast(`✦ “${newPiece.title}” ışıkla sahneye yerleşti`);
          }
        }
      };
      addEventListener("message", onMsg);
      return () => removeEventListener("message", onMsg);
    }, [clipMode, pushHistory, viewportCenterWorld, triggerLandingGlow, toast]);

    useEffect(() => {
      webFrameRef.current?.contentWindow?.postMessage({ gm: "explorer-cmd", cmd: "clip-mode", on: clipMode }, "*");
    }, [clipMode, webLiveDoc]);

    async function loadLiveWeb(rawUrl, opts = {}) {
      let u = String(rawUrl || webInput || "").trim();
      if (!u) return;
      if (!/^https?:\/\//i.test(u)) u = "https://" + u;
      const targetDevice = opts.device || webDevice;
      setWebInput(u);
      if (!auth?.user) {
        setWebError("Canlı web önizleme ve bölüm kesici için giriş yapmalısın.");
        return;
      }
      if (webAbortRef.current) {
        try { webAbortRef.current.abort(); } catch {}
      }
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      webAbortRef.current = ctrl;
      setWebLoading(true);
      setWebError("");
      try {
        const res = await api("POST", "/api/explorer/live", { url: u, device: targetDevice }, ctrl?.signal);
        if (ctrl && webAbortRef.current !== ctrl) return;
        const page = res?.page || (res?.html ? { html: res.html, finalUrl: u, title: res.title || "" } : null);
        if (!page || !page.html) {
          throw new Error("Sayfa içeriği açılamadı. Başka bir adres dene veya ekran görüntüsü yapıştır.");
        }
        if (webPage?.finalUrl && !opts.fromBack && webPage.finalUrl !== (page.finalUrl || u)) {
          setWebHistory((prev) => [...prev.slice(-10), webPage.finalUrl]);
        }
        setWebPage(page);
        if (page.finalUrl) setWebInput(page.finalUrl);
        setClipMode(true);
      } catch (err) {
        if (ctrl?.signal?.aborted) return;
        setWebError(err.message || "Web sayfası yüklenemedi.");
      } finally {
        if (!ctrl || webAbortRef.current === ctrl) setWebLoading(false);
      }
    }

    function addSiteDnaCard() {
      if (!webPage) return;
      const colors = extractPaletteValues(webPage.palette);
      const fonts = Array.isArray(webPage.fonts) ? webPage.fonts.slice(0, 4) : [];
      pushHistory();
      const c = viewportCenterWorld();
      const id = uid();
      const w = 290;
      const h = 196;
      let created = null;
      setItems((prev) => {
        const spot = findNonOverlappingSpot(prev, w, h, c.x - w / 2, c.y - h / 2);
        const pieceNo = nextPieceNumber(prev);
        const rawLabel = (webPage.title || "Web Stili").slice(0, 32);
        created = {
          id,
          kind: "style-dna",
          role: "style-dna",
          pieceNo,
          rawLabel,
          title: autoNamePiece({ kind: "style-dna", rawLabel, pieceNo }, prev),
          url: webPage.finalUrl || webInput,
          colors,
          fonts,
          text: [webPage.title, fonts.length ? "Font: " + fonts.join(", ") : "", colors.length ? "Palet: " + colors.join(", ") : ""].filter(Boolean).join(" · "),
          x: spot.x,
          y: spot.y,
          w,
          h
        };
        return [...prev, created];
      });
      setSelectedIds([id]);
      if (created) triggerLandingGlow(id, created, created.title);
      toast && toast("Site renk ve yazı tipi DNA’sı sahneye yerleşti");
    }

    function addWireframe(kind = "mobile", customRect = null) {
      pushHistory();
      const c = viewportCenterWorld();
      const w = customRect ? Math.max(180, Math.round(customRect.w)) : (kind === "mobile" ? 320 : 540);
      const h = customRect ? Math.max(140, Math.round(customRect.h)) : (kind === "mobile" ? 560 : 350);
      const prefX = customRect ? Math.round(customRect.x) : Math.round(c.x - w / 2);
      const prefY = customRect ? Math.round(customRect.y) : Math.round(c.y - h / 2);
      const id = uid();
      let created = null;
      setItems((prev) => {
        const spot = customRect
          ? { x: prefX, y: prefY }
          : findNonOverlappingSpot(prev, w, h, prefX, prefY, { includeFrames: true });
        const pieceNo = nextPieceNumber(prev);
        created = {
          id,
          kind: "frame",
          role: "frame",
          pieceNo,
          frameDevice: kind,
          title: autoNamePiece({ kind: "frame", frameDevice: kind, pieceNo }, prev),
          x: spot.x,
          y: spot.y,
          w,
          h,
          colors: []
        };
        return [...prev, created];
      });
      setSelectedIds([id]);
      if (created) triggerLandingGlow(id, created, created.title);
      setTool("select");
    }

    function addNoteCard(pos = null, tint = "sapphire") {
      pushHistory();
      const c = pos || viewportCenterWorld();
      const w = 250;
      const h = 168;
      const id = uid();
      let created = null;
      setItems((prev) => {
        const spot = findNonOverlappingSpot(prev, w, h, c.x - w / 2, c.y - h / 2);
        const pieceNo = nextPieceNumber(prev);
        created = {
          id,
          kind: "note",
          role: "note",
          pieceNo,
          title: autoNamePiece({ kind: "note", pieceNo }, prev),
          body: "",
          tint,
          x: spot.x,
          y: spot.y,
          w,
          h,
          colors: []
        };
        return [...prev, created];
      });
      setSelectedIds([id]);
      if (created) triggerLandingGlow(id, created, created.title);
      setTool("select");
    }

    function importCurrentProjectArtboard() {
      if (!hasProjectHtml) return;
      pushHistory();
      const c = viewportCenterWorld();
      const w = device === "mobile" ? 375 : 680;
      const h = device === "mobile" ? 660 : 480;
      const id = uid();
      let created = null;
      setItems((prev) => {
        const spot = findNonOverlappingSpot(prev, w, h, c.x - w / 2, c.y - h / 2);
        const pieceNo = nextPieceNumber(prev);
        created = {
          id,
          kind: "artboard",
          role: "artboard",
          pieceNo,
          title: (projectTitle || "Mevcut Proje") + " · Canlı",
          html: projectHtml,
          device,
          interactive: false,
          x: spot.x,
          y: spot.y,
          w,
          h,
          colors: []
        };
        return [...prev, created];
      });
      setSelectedIds([id]);
      if (created) triggerLandingGlow(id, created, created.title);
      toast && toast("Mevcut proje sahneye artboard olarak alındı");
    }

    function addPinAt(wx, wy, itemId = null, targetLabel = "Sahne") {
      pushHistory();
      const id = uid();
      setPins((prev) => [...prev, { id, x: Math.round(wx), y: Math.round(wy), itemId, target: targetLabel, note: "" }]);
      setOpenPinId(id);
      setTool("select");
    }

    function startPinDrag(e, pin) {
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX, startY = e.clientY;
      const ox = pin.x, oy = pin.y;
      let dragged = false;
      const move = (ev) => {
        const z = camRef.current.z;
        const dx = (ev.clientX - startX) / z;
        const dy = (ev.clientY - startY) / z;
        if (!dragged && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 4) {
          dragged = true;
          pushHistory();
        }
        if (dragged) {
          setPins((prev) => prev.map((p) => p.id === pin.id ? { ...p, x: Math.round(ox + dx), y: Math.round(oy + dy) } : p));
        }
      };
      const up = () => {
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        removeEventListener("pointercancel", up);
        if (!dragged) {
          setOpenPinId((cur) => cur === pin.id ? null : pin.id);
        }
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
      addEventListener("pointercancel", up);
    }

    // İki parmak (iPad / dokunmatik) pinch-to-zoom & pan desteği
    function onViewportPointerMoveTouch(e) {
      if (e.pointerType !== "touch" || !touchPointers.current.has(e.pointerId)) return;
      touchPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPointers.current.size === 2 && pinchRef.current) {
        const pts = [...touchPointers.current.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const rect = viewportRef.current?.getBoundingClientRect();
        if (!rect) return;
        const init = pinchRef.current;
        const nz = clamp(init.cam.z * (dist / Math.max(10, init.dist)), 0.28, 2.4);
        const localMidX = midX - rect.left;
        const localMidY = midY - rect.top;
        const initLocalX = init.midX - rect.left;
        const initLocalY = init.midY - rect.top;
        setCam({
          x: localMidX - ((initLocalX - init.cam.x) / init.cam.z) * nz,
          y: localMidY - ((initLocalY - init.cam.y) / init.cam.z) * nz,
          z: nz
        });
      }
    }

    function onViewportPointerEndTouch(e) {
      if (e.pointerType !== "touch") return;
      touchPointers.current.delete(e.pointerId);
      if (touchPointers.current.size < 2) pinchRef.current = null;
    }

    // Tuval fare / parmak etkileşimi
    function onViewportPointerDown(e) {
      if (e.target.closest(".gm-dc-item,.gm-dc-pin,.gm-dc-hud-top,.gm-dc-dock-wrap,.gm-dc-empty-card,.gm-dc-pieces-panel,.gm-dc-puzzle-hud")) return;

      if (e.pointerType === "touch") {
        touchPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (touchPointers.current.size === 2) {
          const pts = [...touchPointers.current.values()];
          pinchRef.current = {
            dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
            midX: (pts[0].x + pts[1].x) / 2,
            midY: (pts[0].y + pts[1].y) / 2,
            cam: { ...camRef.current }
          };
          return;
        }
      }

      setOpenPinId(null);
      const pt = screenToWorld(e.clientX, e.clientY);

      if (tool === "hand" || spaceHeld.current || e.button === 1) {
        e.preventDefault();
        setPanning(true);
        const startX = e.clientX, startY = e.clientY;
        const startCam = { ...camRef.current };
        const move = (ev) => {
          if (pinchRef.current) return;
          setCam({ ...startCam, x: startCam.x + (ev.clientX - startX), y: startCam.y + (ev.clientY - startY) });
        };
        const up = () => {
          removeEventListener("pointermove", move);
          removeEventListener("pointerup", up);
          removeEventListener("pointercancel", up);
          setPanning(false);
        };
        addEventListener("pointermove", move);
        addEventListener("pointerup", up);
        addEventListener("pointercancel", up);
        return;
      }

      if (tool === "comment") {
        e.preventDefault();
        addPinAt(pt.x, pt.y, null, "Genel Sahne");
        return;
      }

      if (tool === "note") {
        e.preventDefault();
        addNoteCard(pt);
        return;
      }

      if (tool === "frame") {
        e.preventDefault();
        const start = pt;
        let box = { x: start.x, y: start.y, w: 0, h: 0 };
        setDraftFrame(box);
        const move = (ev) => {
          const cur = screenToWorld(ev.clientX, ev.clientY);
          box = {
            x: Math.min(start.x, cur.x),
            y: Math.min(start.y, cur.y),
            w: Math.abs(cur.x - start.x),
            h: Math.abs(cur.y - start.y)
          };
          setDraftFrame(box);
        };
        const up = () => {
          removeEventListener("pointermove", move);
          removeEventListener("pointerup", up);
          removeEventListener("pointercancel", up);
          setDraftFrame(null);
          const kind = device === "desktop" ? "desktop" : "mobile";
          if (box.w >= 48 && box.h >= 48) {
            addWireframe(box.w > box.h ? "desktop" : "mobile", box);
          } else {
            const dw = kind === "mobile" ? 320 : 540;
            const dh = kind === "mobile" ? 560 : 350;
            addWireframe(kind, { x: start.x - dw / 2, y: start.y - dh / 2, w: dw, h: dh });
          }
        };
        addEventListener("pointermove", move);
        addEventListener("pointerup", up);
        addEventListener("pointercancel", up);
        return;
      }

      if (tool === "pen" || tool === "arrow") {
        e.preventDefault();
        const isArrow = tool === "arrow";
        let pts = [pt];
        setDraftStroke({ id: uid(), type: isArrow ? "arrow" : "pen", color: inkColor, size: inkSize, points: pts });
        const move = (ev) => {
          if (pinchRef.current) return;
          const np = screenToWorld(ev.clientX, ev.clientY);
          pts = isArrow ? [pt, np] : [...pts, np];
          setDraftStroke({ id: "draft", type: isArrow ? "arrow" : "pen", color: inkColor, size: inkSize, points: pts });
        };
        const up = () => {
          removeEventListener("pointermove", move);
          removeEventListener("pointerup", up);
          removeEventListener("pointercancel", up);
          setDraftStroke(null);
          if (pts.length >= 2) {
            pushHistory();
            setStrokes((prev) => [...prev, { id: uid(), type: isArrow ? "arrow" : "pen", color: inkColor, size: inkSize, points: pts }]);
          }
        };
        addEventListener("pointermove", move);
        addEventListener("pointerup", up);
        addEventListener("pointercancel", up);
        return;
      }

      if (tool === "select") {
        setSelectedIds([]);
        const start = pt;
        const move = (ev) => {
          if (pinchRef.current) return;
          const cur = screenToWorld(ev.clientX, ev.clientY);
          const box = {
            x: Math.min(start.x, cur.x),
            y: Math.min(start.y, cur.y),
            w: Math.abs(cur.x - start.x),
            h: Math.abs(cur.y - start.y)
          };
          setMarquee(box);
          const hits = items
            .filter((it) => it.x < box.x + box.w && it.x + it.w > box.x && it.y < box.y + box.h && it.y + it.h > box.y)
            .map((it) => it.id);
          setSelectedIds(hits);
        };
        const up = () => {
          removeEventListener("pointermove", move);
          removeEventListener("pointerup", up);
          removeEventListener("pointercancel", up);
          setMarquee(null);
        };
        addEventListener("pointermove", move);
        addEventListener("pointerup", up);
        addEventListener("pointercancel", up);
      }
    }

    function onViewportWheel(e) {
      e.preventDefault();
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (e.ctrlKey || e.metaKey) {
        const factor = Math.exp(-e.deltaY * 0.0025);
        setCam((c) => {
          const nz = clamp(c.z * factor, 0.28, 2.4);
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          return {
            x: mx - ((mx - c.x) / c.z) * nz,
            y: my - ((my - c.y) / c.z) * nz,
            z: nz
          };
        });
      } else {
        setCam((c) => ({ ...c, x: c.x - e.deltaX, y: c.y - e.deltaY }));
      }
    }

    // Kart sürükleme + çakışmasız yan yana hizalama + bırakınca üst üste binmeyi otomatik çözme
    function startItemDrag(e, item) {
      if (e.target.closest("button,input,textarea")) return;
      if (tool === "comment") {
        e.preventDefault();
        e.stopPropagation();
        const pt = screenToWorld(e.clientX, e.clientY);
        addPinAt(pt.x, pt.y, item.id, item.title || item.kind);
        return;
      }
      if (tool !== "select") return;
      e.preventDefault();
      e.stopPropagation();
      const nextSel = e.shiftKey
        ? (selectedIds.includes(item.id) ? selectedIds : [...selectedIds, item.id])
        : (selectedIds.includes(item.id) ? selectedIds : [item.id]);
      setSelectedIds(nextSel);

      const selSet = new Set(nextSel);
      const startX = e.clientX, startY = e.clientY;
      const snapItems = items.map((it) => ({ ...it }));
      const snapPins = pins.map((p) => ({ ...p }));
      const others = snapItems.filter((it) => !selSet.has(it.id) && it.kind !== "frame");
      let moved = false;
      let latestItems = snapItems;
      let latestPins = snapPins;

      const move = (ev) => {
        const z = camRef.current.z;
        let dx = (ev.clientX - startX) / z;
        let dy = (ev.clientY - startY) / z;
        if (!moved && Math.hypot(dx, dy) > 2) {
          moved = true;
          pushHistory();
        }
        let gx = null, gy = null;
        const base = snapItems.find((x) => x.id === item.id);
        if (base && others.length) {
          const tx = base.x + dx;
          const ty = base.y + dy;
          for (const o of others) {
            // Yan yana nefes paylı manyetik hizalama (yapışmadan düzenli aralıkla)
            if (Math.abs(tx - (o.x + o.w + PIECE_GAP_X)) < 8) { dx = o.x + o.w + PIECE_GAP_X - base.x; gx = o.x + o.w + PIECE_GAP_X; }
            else if (Math.abs(tx + base.w + PIECE_GAP_X - o.x) < 8) { dx = o.x - base.w - PIECE_GAP_X - base.x; gx = o.x - PIECE_GAP_X; }
            else if (Math.abs(tx - o.x) < 6) { dx = o.x - base.x; gx = o.x; }
            if (Math.abs(ty - o.y) < 6) { dy = o.y - base.y; gy = o.y; }
            else if (Math.abs(ty + base.h - (o.y + o.h)) < 6) { dy = o.y + o.h - base.h - base.y; gy = o.y + o.h; }
          }
        }
        setGuides({ x: gx, y: gy });
        latestItems = snapItems.map((it) => selSet.has(it.id) ? { ...it, x: Math.round(it.x + dx), y: Math.round(it.y + dy) } : it);
        latestPins = snapPins.map((p) => selSet.has(p.itemId) ? { ...p, x: Math.round(p.x + dx), y: Math.round(p.y + dy) } : p);

        // Sürüklerken başka parçanın üstüne geliniyorsa nazik görsel geri bildirim ver
        if (item.kind !== "frame") {
          const movedBoxes = latestItems.filter((it) => selSet.has(it.id) && it.kind !== "frame");
          const hits = movedBoxes.filter((mb) => others.some((o) => rectsOverlap(mb, o, 14, 24))).map((mb) => mb.id);
          setCollidingIds(hits);
        }
        setItems(latestItems);
        setPins(latestPins);
      };

      const up = () => {
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        removeEventListener("pointercancel", up);
        setGuides({ x: null, y: null });
        setCollidingIds([]);

        // Bırakınca herhangi bir parça üst üste biniyorsa otomatik temiz boşluğa kaydır
        if (moved && item.kind !== "frame") {
          let resolved = [...latestItems];
          let pinAdjust = new Map();
          let anyResolved = false;
          for (const id of nextSel) {
            const cur = resolved.find((x) => x.id === id);
            if (!cur || cur.kind === "frame") continue;
            const othersNow = resolved.filter((x) => x.id !== id && x.kind !== "frame");
            const overlaps = othersNow.some((o) => rectsOverlap(cur, o, 18, 32));
            if (overlaps) {
              const cleanSpot = findNonOverlappingSpot(resolved, cur.w, cur.h, cur.x, cur.y, { excludeIds: [id], gapX: 28, gapY: 46 });
              pinAdjust.set(id, { dx: cleanSpot.x - cur.x, dy: cleanSpot.y - cur.y });
              resolved = resolved.map((x) => x.id === id ? { ...x, x: cleanSpot.x, y: cleanSpot.y } : x);
              anyResolved = true;
            }
          }
          if (anyResolved) {
            triggerGlide();
            setItems(resolved);
            setPins(latestPins.map((p) => {
              const adj = p.itemId ? pinAdjust.get(p.itemId) : null;
              return adj ? { ...p, x: Math.round(p.x + adj.dx), y: Math.round(p.y + adj.dy) } : p;
            }));
          }
        }
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
      addEventListener("pointercancel", up);
    }

    function startItemResize(e, item) {
      e.preventDefault();
      e.stopPropagation();
      pushHistory();
      const startX = e.clientX, startY = e.clientY;
      const sw = item.w, sh = item.h;
      const move = (ev) => {
        const z = camRef.current.z;
        const nw = Math.max(150, Math.round(sw + (ev.clientX - startX) / z));
        const nh = Math.max(100, Math.round(sh + (ev.clientY - startY) / z));
        setItems((prev) => prev.map((it) => it.id === item.id ? { ...it, w: nw, h: nh } : it));
      };
      const up = () => {
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        removeEventListener("pointercancel", up);
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
      addEventListener("pointercancel", up);
    }

    function startDrawerResize(e) {
      e.preventDefault();
      const startX = e.clientX;
      const drawerEl = e.currentTarget.parentElement;
      const startW = drawerEl ? drawerEl.getBoundingClientRect().width : 400;
      setDrawerResizing(true);
      const move = (ev) => {
        const nextW = clamp(Math.round(startW + (startX - ev.clientX)), 300, 680);
        setDrawerWidth(nextW);
      };
      const up = () => {
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        removeEventListener("pointercancel", up);
        setDrawerResizing(false);
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
      addEventListener("pointercancel", up);
    }

    function fitView() {
      if (!items.length) {
        setCam({ x: 80, y: 90, z: 1 });
        return;
      }
      focusBoxesInView(items, 100);
    }

    async function exportBoardPng() {
      const isDarkFloor = surface === "dark" || (surface === "auto" && currentAppSpectrum() === "dark");
      const dataUrl = await renderBoardComposite(items, strokes, pins, isDarkFloor);
      if (!dataUrl) {
        toast && toast("Dışa aktarılacak sahne öğesi yok");
        return;
      }
      try {
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = (boardTitle || "tasarim-sahnesi").toLowerCase().replace(/[^a-z0-9çğıöşü-]+/gi, "-") + ".jpg";
        a.click();
        toast && toast("Tasarım sahnesi görsel olarak indirildi");
      } catch {
        toast && toast("Görsel indirilemedi");
      }
    }

    function clearBoard() {
      if (!confirmClear) {
        setConfirmClear(true);
        toast && toast("Sahneyi temizlemek için tekrar tıkla");
        return;
      }
      pushHistory();
      setItems([]);
      setStrokes([]);
      setPins([]);
      setSelectedIds([]);
      setOpenPinId(null);
      setPuzzleRun(null);
      setConfirmClear(false);
      toast && toast("Sahne temizlendi (⌘Z ile geri alabilirsin)");
    }

    // ---------- Yapboz Canlı Animasyonlu Birleştirme + Akıl Yürütme ----------
    function toggleSuggestion(sugId) {
      setDisabledSuggestions((prev) => prev.includes(sugId) ? prev.filter((x) => x !== sugId) : [...prev, sugId]);
    }

    function buildReadyDevPrompt(plan, activePieces, activePins, activeNotes, activeColors) {
      const pieceSummary = activePieces
        .filter((p) => p.kind !== "artboard" && p.kind !== "frame")
        .slice(0, 8)
        .map((p, i) => `${i + 1}. ${p.title} (${ROLE_LABELS[inferPieceRole(p)] || kindBadgeLabel(p.kind)})`)
        .join(", ");
      const noteLines = [
        ...activePins.filter((p) => p.note).map((p, i) => `İpucu #${i + 1} (${p.target}): ${p.note}`),
        ...activeNotes.filter((n) => n.body).map((n) => `${n.title}: ${n.body}`)
      ];
      const enabledSugs = (plan?.suggestions || [])
        .filter((s) => !disabledSuggestions.includes(s.id))
        .map((s) => s.label);

      return [
        `Tasarım Sahnesi’nden birleştirilen “${plan?.purpose || boardTitle}” görselini çalışır ve üretime hazır hâle getir.`,
        pieceSummary ? `Birleştirilen parçalar: ${pieceSummary}.` : "",
        noteLines.length ? `Tasarım notları: ${noteLines.join(" · ")}.` : "",
        enabledSugs.length ? `Otomatik önerilen ek bölümler: ${enabledSugs.join(", ")}.` : "",
        activeColors.length ? `Renk paleti: ${activeColors.slice(0, 5).join(", ")} (${tone === "dark" ? "koyu" : tone === "vibrant" ? "neşeli" : "açık"} tema, ${radius === "sharp" ? "keskin" : radius === "pill" ? "hap" : "yumuşak"} köşeler).` : ""
      ].filter(Boolean).join("\n");
    }

    async function runPuzzleAssembly({ withAiUpgrade = false, overridePrompt = "" } = {}) {
      if (genBusy || puzzleRun?.active) return;

      const scopeItems = scopePiecesForAI;
      const scopeIds = new Set(scopeItems.map((it) => it.id));
      const scopePins = selectedIds.length ? pins.filter((p) => !p.itemId || scopeIds.has(p.itemId)) : pins;
      const scopeNotes = scopeItems.filter((it) => it.kind === "note");
      const userGoal = String(overridePrompt || synthGoal || "").trim();

      if (!scopeItems.length && !strokes.length && !scopePins.length && !userGoal) {
        setSynthOpen(true);
        toast && toast("Önce sahneye en az bir kesit, görsel, not veya hedef ekle");
        return;
      }

      const activeColors = lockedColors.length ? lockedColors : palette.slice(0, 6);
      const plan = analyzeStageForPuzzle({
        pieces: scopeItems,
        pins: scopePins,
        notes: scopeNotes,
        goal: userGoal,
        device,
        tone,
        radius,
        palette: activeColors,
        targetOverride: puzzleTarget
      });
      const effectiveDevice = plan.targetType === "site" || plan.targetType === "dashboard" ? "desktop" : (plan.targetType === "app" ? "mobile" : device);
      const enabledSugIds = plan.suggestions.filter((s) => !disabledSuggestions.includes(s.id)).map((s) => s.id);

      const artW = effectiveDevice === "mobile" ? 396 : effectiveDevice === "tablet" ? 680 : 920;
      const artH = effectiveDevice === "mobile" ? 720 : 620;

      // Hedef yapboz sahnesini mevcut parçaların sağında çakışmasız konumlandır
      const prefX = scopeItems.length ? Math.max(...scopeItems.map((it) => it.x + it.w)) + 72 : viewportCenterWorld().x - artW / 2;
      const prefY = scopeItems.length ? Math.min(...scopeItems.map((it) => it.y)) : viewportCenterWorld().y - artH / 2;
      const spot = findNonOverlappingSpot(itemsRef.current, artW, artH, prefX, prefY, { gapX: 52, gapY: 56 });
      const targetBox = { x: spot.x, y: spot.y, w: artW, h: artH };

      setSynthOpen(false);
      pushHistory();
      focusBoxesInView([...scopeItems, targetBox], 96);

      const reduced = prefersReducedMotion();
      const stepMs = reduced ? 60 : 580;
      const slots = plan.planSlots;
      const assembledHtml = composePuzzleHtml({
        plan,
        pieces: scopeItems,
        pins: scopePins,
        notes: scopeNotes,
        palette: activeColors,
        tone,
        radius,
        device: effectiveDevice,
        title: boardTitle || plan.domainLabel,
        enabledSuggestionIds: enabledSugIds
      });

      // Eski zamanlayıcıları temizle
      puzzleTimers.current.forEach((t) => clearTimeout(t));
      puzzleTimers.current = [];

      setPuzzleRun({
        active: true,
        phase: "reasoning",
        statusText: plan.reasoning[0] || "Akıl yürütülüyor ve yapboz planı hazırlanıyor…",
        targetBox,
        activePieceId: null,
        flyingPiece: null,
        landedSlotIds: [],
        plan,
        trail: null
      });

      const schedule = (fn, delay) => {
        const t = setTimeout(fn, delay);
        puzzleTimers.current.push(t);
        return t;
      };

      // Her parçayı sırayla canlı animasyonla hedef sahnedeki yuvasına uçurup yerleştir
      let cursorMs = reduced ? 60 : 480;
      slots.forEach((slot, idx) => {
        const src = scopeItems.find((p) => p.id === slot.pieceId);
        if (!src) return;
        const toX = Math.round(targetBox.x + 22);
        const toY = Math.round(targetBox.y + 44 + slot.normY * (targetBox.h - 88));
        const toW = Math.round(targetBox.w - 44);
        const toH = Math.round(Math.max(82, slot.normH * (targetBox.h - 90)));

        schedule(() => {
          setPuzzleRun((cur) => cur ? {
            ...cur,
            phase: "assembling",
            statusText: `Parça ${idx + 1}/${slots.length} · “${src.title}” → ${slot.roleLabel} yuvasına taşınıyor…`,
            activePieceId: src.id,
            flyingPiece: {
              key: uid(),
              id: src.id,
              title: src.title,
              roleLabel: slot.roleLabel,
              kind: src.kind,
              dataUrl: src.dataUrl || "",
              colors: src.colors || [],
              fromX: src.x,
              fromY: src.y,
              fromW: Math.min(src.w, 240),
              fromH: Math.min(src.h, 150),
              toX,
              toY,
              toW,
              toH
            },
            trail: {
              x1: Math.round(src.x + src.w / 2),
              y1: Math.round(src.y + src.h / 2),
              x2: Math.round(toX + toW / 2),
              y2: Math.round(toY + toH / 2)
            }
          } : null);
        }, cursorMs);

        schedule(() => {
          setPuzzleRun((cur) => cur ? {
            ...cur,
            landedSlotIds: [...cur.landedSlotIds, slot.pieceId]
          } : null);
        }, cursorMs + Math.round(stepMs * 0.68));

        cursorMs += stepMs;
      });

      // Otomatik AI önerileri tamamlanıyor adımı
      if (enabledSugIds.length) {
        schedule(() => {
          const names = plan.suggestions.filter((s) => enabledSugIds.includes(s.id)).map((s) => s.label).slice(0, 2).join(" & ");
          setPuzzleRun((cur) => cur ? {
            ...cur,
            phase: "polishing",
            activePieceId: null,
            flyingPiece: null,
            trail: null,
            statusText: `Otomatik öneriler ekleniyor: ${names}…`
          } : null);
        }, cursorMs);
        cursorMs += reduced ? 50 : 480;
      }

      // Final: hazır etkileşimli Artboard sahnede belirir + isteğe bağlı AI senteziyle zenginleştirilir
      schedule(() => {
        const versionNum = itemsRef.current.filter((it) => it.kind === "artboard").length + 1;
        const artId = uid();
        const pieceNo = nextPieceNumber(itemsRef.current);
        const readyPrompt = buildReadyDevPrompt(plan, scopeItems, scopePins, scopeNotes, activeColors);

        const newArtboard = {
          id: artId,
          kind: "artboard",
          role: "artboard",
          pieceNo,
          title: `Birleşik ${plan.targetLabel} V${versionNum}`,
          device: effectiveDevice,
          targetType: plan.targetType,
          generating: false,
          html: assembledHtml,
          interactive: true,
          x: targetBox.x,
          y: targetBox.y,
          w: targetBox.w,
          h: targetBox.h,
          colors: activeColors.slice(0, 5),
          puzzleMeta: {
            purpose: plan.purpose,
            targetType: plan.targetType,
            reasoning: plan.reasoning,
            readyPrompt
          }
        };

        setItems((prev) => [...prev, newArtboard]);
        setSelectedIds([artId]);
        setPuzzleRun(null);
        triggerLandingGlow(artId, targetBox, newArtboard.title);
        toast && toast(`✦ ${newArtboard.title} sahnede hazır! Tek tıkla geliştirmeye aktarabilirsin.`);

        // Kullanıcı girişliyse ve tam AI sentezi seçildiyse arka planda derinleştir
        if (withAiUpgrade && auth?.user) {
          runCanvasSynthesis(userGoal || plan.purpose, newArtboard, { upgradeTargetId: artId, plan, enabledSugIds });
        }
      }, cursorMs + (reduced ? 40 : 240));
    }

    // ---------- Çerçevesiz Sahne İçi AI Sentez ----------
    async function runCanvasSynthesis(overridePrompt = "", baseArtboard = null, opts = {}) {
      if (genBusy) return;
      if (!auth?.user) {
        openAuth && openAuth("Tasarım sahnesinden yapay zekâyla tasarım üretmek için giriş yap.");
        return;
      }
      const scopeItems = selectedIds.length
        ? items.filter((it) => selectedIds.includes(it.id) && it.kind !== "artboard")
        : items.filter((it) => it.kind !== "artboard");
      const scopeIds = new Set(scopeItems.map((it) => it.id));
      const scopePins = selectedIds.length
        ? pins.filter((p) => !p.itemId || scopeIds.has(p.itemId))
        : pins;

      const userGoal = String(overridePrompt || synthGoal || "").trim();
      if (!scopeItems.length && !strokes.length && !scopePins.length && !userGoal && !baseArtboard) {
        setSynthOpen(true);
        toast && toast("Sahneye en az bir kesit, ekran görüntüsü, not, çizim veya kısa hedef ekle");
        return;
      }

      setGenBusy(true);
      setGenStep(0);
      setSynthOpen(false);
      if (!opts.upgradeTargetId) pushHistory();

      let artId = opts.upgradeTargetId || uid();
      const versionNum = items.filter((it) => it.kind === "artboard").length + 1;

      if (!opts.upgradeTargetId) {
        let anchorX = viewportCenterWorld().x + 40;
        let anchorY = viewportCenterWorld().y - 240;
        if (baseArtboard) {
          anchorX = baseArtboard.x + baseArtboard.w + 48;
          anchorY = baseArtboard.y;
        } else if (scopeItems.length) {
          anchorX = Math.max(...scopeItems.map((it) => it.x + it.w)) + 56;
          anchorY = Math.min(...scopeItems.map((it) => it.y));
        }
        const artW = device === "mobile" ? 390 : device === "tablet" ? 680 : 960;
        const artH = device === "mobile" ? 720 : 600;
        const spot = findNonOverlappingSpot(itemsRef.current, artW, artH, anchorX, anchorY);
        const pieceNo = nextPieceNumber(itemsRef.current);

        setItems((prev) => [
          ...prev,
          {
            id: artId,
            kind: "artboard",
            role: "artboard",
            pieceNo,
            title: `Canlı Tasarım V${versionNum} · ${device === "mobile" ? "Mobil" : device === "tablet" ? "Tablet" : "Web"}`,
            device,
            generating: true,
            html: "",
            interactive: true,
            x: spot.x,
            y: spot.y,
            w: artW,
            h: artH,
            colors: lockedColors.length ? lockedColors : palette.slice(0, 4)
          }
        ]);
        setSelectedIds([artId]);
      } else {
        setItems((prev) => prev.map((it) => it.id === artId ? { ...it, generating: true } : it));
      }

      const stepTimer1 = setTimeout(() => setGenStep(1), 1600);
      const stepTimer2 = setTimeout(() => setGenStep(2), 4200);

      try {
        const isDarkFloor = surface === "dark" || (surface === "auto" && currentAppSpectrum() === "dark");
        const images = [];
        const boardData = await renderBoardComposite(scopeItems, strokes, scopePins, isDarkFloor);
        if (boardData && boardData.length < 680000) {
          images.push({ data: boardData, role: "board", n: 1 });
        }
        for (const it of scopeItems.filter((x) => x.kind === "image" && x.dataUrl).slice(0, 5)) {
          if (it.dataUrl.length < 680000) {
            images.push({ data: it.dataUrl, role: "ref", n: images.length + 1 });
          }
        }

        const activeColors = lockedColors.length ? lockedColors : palette.slice(0, 6);
        const clips = scopeItems.filter((x) => x.kind === "web-clip" || x.kind === "style-dna").slice(0, 6).map((c) => ({
          title: c.title,
          tag: c.tag || c.kind,
          font: c.font || (Array.isArray(c.fonts) ? c.fonts[0] || "" : ""),
          radius: c.radius || "",
          colors: c.colors || [],
          text: c.text || ""
        }));
        const notes = scopeItems.filter((x) => x.kind === "note" && (x.title || x.body)).slice(0, 10).map((n) => ({
          title: n.title || "Not",
          body: n.body || ""
        }));
        const pinBrief = scopePins.map((p, idx) => ({ n: idx + 1, target: p.target, note: p.note })).filter((p) => p.note);
        const plan = opts.plan || livePuzzlePlan;
        const acceptedSugs = (plan?.suggestions || [])
          .filter((s) => (opts.enabledSugIds ? opts.enabledSugIds.includes(s.id) : !disabledSuggestions.includes(s.id)))
          .map((s) => s.label);

        const synthesizedPrompt = [
          userGoal || `Tasarım Sahnesi’ndeki görsel ipuçları, web kesitleri, not kartları, el çizimleri ve iğne notlarından eksiksiz çalışan bir ${device === "mobile" ? "mobil uygulama" : "web tasarım"} üret.`,
          notes.length ? "Sahne not kartları:\n" + notes.map((n) => `- ${n.title}: ${n.body}`).join("\n") : "",
          pinBrief.length ? "İğne notları:\n" + pinBrief.map((p) => `#${p.n} (${p.target}): ${p.note}`).join("\n") : "",
          clips.length ? "Web kesit & stil referansları: " + clips.map((c) => `${c.title} [${c.colors.join(",")}]`).join(" · ") : ""
        ].filter(Boolean).join("\n\n");

        const res = await api("POST", "/api/ai/generate", {
          prompt: synthesizedPrompt,
          html: baseArtboard?.html || undefined,
          kind: plan?.targetType === "game" ? "game" : (device === "desktop" || plan?.targetType === "site" ? "site" : "app"),
          images,
          designCanvas: {
            device,
            tone,
            radius,
            purpose: plan?.purpose || userGoal,
            targetType: plan?.targetType || "",
            suggestions: acceptedSugs,
            pieces: scopeItems.slice(0, 12).map((p) => ({ name: p.title, kind: p.kind, role: inferPieceRole(p) })),
            colors: activeColors,
            pins: pinBrief,
            notes,
            clips,
            hasSketch: strokes.length > 0
          }
        });

        const htmlOut = res.html || "";
        if (!htmlOut) throw new Error("Yapay zekâ tasarım çıktısı döndürmedi.");

        setItems((prev) => prev.map((it) => it.id === artId ? { ...it, generating: false, html: htmlOut, interactive: true } : it));
        toast && toast(`Canlı Tasarım V${versionNum} sahnede hazır`);
      } catch (err) {
        if (opts.upgradeTargetId) {
          // Yapboz önizlemesini koru; sessizce hazır halde bırak
          setItems((prev) => prev.map((it) => it.id === artId ? { ...it, generating: false } : it));
        } else {
          setItems((prev) => prev.filter((it) => it.id !== artId));
          toast && toast(err.message || "Tasarım üretilemedi");
        }
      } finally {
        clearTimeout(stepTimer1);
        clearTimeout(stepTimer2);
        setGenBusy(false);
        setGenStep(0);
      }
    }

    // ---------- Tek Tıkla Narin AI Stüdyo Işık Süzmesiyle Geliştirme Alanına Aktarım ----------
    async function promoteWithMagicBeam(targetArtboard = null, opts = {}) {
      if (magicTransfer) return;
      if (!onPromoteToStudio) {
        toast && toast("Geliştirme alanı bağlantısı hazır değil");
        return;
      }

      const activeColors = lockedColors.length ? lockedColors : palette.slice(0, 6);
      const artboard = targetArtboard || items.find((it) => selectedIds.includes(it.id) && it.kind === "artboard" && it.html) || [...items].reverse().find((it) => it.kind === "artboard" && it.html);
      const scopeItems = scopePiecesForAI;
      const scopeNotes = scopeItems.filter((it) => it.kind === "note");
      const plan = livePuzzlePlan;

      let artHtml = artboard?.html || "";
      let artDev = artboard?.device || (plan.targetType === "site" || plan.targetType === "dashboard" ? "desktop" : device);
      let artKind = artboard?.targetType === "game" ? "game" : (artDev === "desktop" || plan.targetType === "site" ? "site" : "app");

      if (!artHtml) {
        if (!scopeItems.length && !strokes.length && !pins.length) {
          toast && toast("Aktarmak için sahneye önce parça veya kesit ekle");
          return;
        }
        const enabledSugIds = plan.suggestions.filter((s) => !disabledSuggestions.includes(s.id)).map((s) => s.id);
        artHtml = composePuzzleHtml({
          plan,
          pieces: scopeItems,
          pins,
          notes: scopeNotes,
          palette: activeColors,
          tone,
          radius,
          device: artDev,
          title: boardTitle || plan.domainLabel,
          enabledSuggestionIds: enabledSugIds
        });
      }

      const readyPrompt = artboard?.puzzleMeta?.readyPrompt || buildReadyDevPrompt(plan, scopeItems, pins, scopeNotes, activeColors);
      setMagicTransfer({ targetId: artboard?.id || "stage", label: "AI Stüdyo ışığıyla geliştirme alanına aktarılıyor…" });

      const isDarkFloor = surface === "dark" || (surface === "auto" && currentAppSpectrum() === "dark");
      let boardImage = null;
      try {
        boardImage = await renderBoardComposite(items, strokes, pins, isDarkFloor);
      } catch {}

      const waitMs = prefersReducedMotion() ? 60 : 680;
      await new Promise((r) => setTimeout(r, waitMs));
      setMagicTransfer(null);

      onPromoteToStudio({
        html: artHtml,
        title: boardTitle || plan.domainLabel || "Tasarım Sahnesi",
        openDesign: !!opts.openDesign,
        device: artDev,
        kind: artKind,
        save: !!opts.save,
        templatePrompt: readyPrompt,
        boardImage,
        palette: activeColors.slice(0, 5),
        magicBeam: true
      });
    }

    function toggleColorLock(hex) {
      setLockedColors((prev) => prev.includes(hex) ? prev.filter((x) => x !== hex) : [...prev, hex].slice(0, 6));
    }

    function addCustomColor(hex) {
      if (!/^#[0-9a-f]{6}$/i.test(hex)) return;
      setCustomColors((prev) => [hex, ...prev.filter((c) => c.toLowerCase() !== hex.toLowerCase())].slice(0, 6));
      setLockedColors((prev) => prev.includes(hex) ? prev : [...prev, hex].slice(0, 6));
    }

    function cycleSurface() {
      const order = ["auto", "dark", "light"];
      const next = order[(order.indexOf(surface) + 1) % order.length];
      setSurface(next);
      toast && toast(next === "auto" ? "Tuval zemini: Uygulama teması" : next === "dark" ? "Tuval zemini: Koyu" : "Tuval zemini: Açık");
    }

    function cycleGrid() {
      const order = ["dots", "grid", "none"];
      const next = order[(order.indexOf(gridStyle) + 1) % order.length];
      setGridStyle(next);
    }

    function openArtboardNewTab(artHtml) {
      try {
        const b = new Blob([artHtml], { type: "text/html" });
        const u = URL.createObjectURL(b);
        window.open(u, "_blank", "noopener,noreferrer");
        setTimeout(() => URL.revokeObjectURL(u), 15000);
      } catch {}
    }

    const selectionCount = selectedIds.filter((id) => items.some((it) => it.id === id && it.kind !== "artboard")).length;
    const totalPieces = items.length;
    const latestArtboard = useMemo(() => [...items].reverse().find((it) => it.kind === "artboard" && it.html && !it.generating) || null, [items]);
    const stats = useMemo(() => ({
      images: items.filter((i) => i.kind === "image").length,
      clips: items.filter((i) => i.kind === "web-clip" || i.kind === "style-dna").length,
      notes: items.filter((i) => i.kind === "note").length,
      frames: items.filter((i) => i.kind === "frame").length,
      pins: pins.filter((p) => p.note).length,
      strokes: strokes.length
    }), [items, pins, strokes]);

    const webPageColors = useMemo(() => extractPaletteValues(webPage?.palette), [webPage]);
    const isEmpty = !items.length && !strokes.length && !pins.length;

    return html`
      <div
        class=${"gm-dc-root" + (embedded ? " embedded" : "") + (magicTransfer ? " gm-dc-magic-active" : "")}
        onDragOver=${(e) => e.preventDefault()}
        onDrop=${(e) => {
          e.preventDefault();
          if (e.dataTransfer?.files?.length) {
            addImageFiles(e.dataTransfer.files, screenToWorld(e.clientX, e.clientY));
          }
        }}
      >
        <input
          ref=${fileInputRef}
          type="file"
          hidden=${true}
          multiple=${true}
          accept="image/*"
          aria-label="Sahneye ekran görüntüsü veya görsel ekle"
          onChange=${(e) => { addImageFiles(e.target.files); e.target.value = ""; }}
        />

        <div class="gm-dc-stage-wrap">
          <div
            ref=${viewportRef}
            class="gm-dc-viewport"
            data-tool=${tool}
            data-panning=${panning}
            data-surface=${surface}
            data-grid=${gridStyle}
            data-magic-sweep=${!!magicTransfer}
            onPointerDown=${onViewportPointerDown}
            onPointerMove=${onViewportPointerMoveTouch}
            onPointerUp=${onViewportPointerEndTouch}
            onPointerCancel=${onViewportPointerEndTouch}
            onWheel=${onViewportWheel}
            role="application"
            aria-label="Tasarım Sahnesi"
          >
            <!-- Narin AI Stüdyo Işık Süzmesi Katmanı (Tek Tıkla Geliştirme Alanına Aktarım) -->
            ${magicTransfer && html`
              <div class="gm-dc-magic-veil" role="status" aria-live="polite">
                <div class="gm-dc-magic-pill">
                  <${Icon} n="sparkles" s=${15}/>
                  <span>${magicTransfer.label}</span>
                </div>
              </div>
            `}

            <!-- Üst Birleşik HUD (Üst Kontrol + DNA Şeridi, sıfır örtüşme) -->
            <div class="gm-dc-hud-top">
              <div class="gm-dc-topbar">
                <div class="gm-dc-pillbar">
                  ${onBack && html`
                    <button type="button" class="gm-dc-btn ic" aria-label="Stüdyoya dön" title="Stüdyoya dön" onClick=${onBack}>
                      <${Icon} n="arrowLeft" s=${16}/>
                    </button>
                    <span class="gm-dc-sep" aria-hidden="true"></span>
                  `}
                  <input
                    class="gm-dc-title-in"
                    aria-label="Tasarım sahnesi adı"
                    value=${boardTitle}
                    onInput=${(e) => setBoardTitle(e.target.value.slice(0, 60))}
                  />
                  <span class="gm-dc-sep" aria-hidden="true"></span>
                  <button
                    type="button"
                    class=${"gm-dc-btn" + (piecesOpen ? " on" : "")}
                    aria-pressed=${piecesOpen}
                    aria-label=${"Sahnedeki parçalar listesi, toplam " + totalPieces + " parça"}
                    title="Sahnedeki tüm parçaları gör, seç veya sil"
                    onClick=${() => setPiecesOpen((v) => !v)}
                  >
                    <${Icon} n="layers" s=${14}/>
                    <span class="hide-sm">Parçalar</span>
                    <span class="gm-dc-count-pill">${totalPieces}</span>
                  </button>
                  ${totalPieces >= 2 && html`
                    <button
                      type="button"
                      class="gm-dc-btn ic"
                      aria-label="Parçaları yan yana diz"
                      title="Parçaları üst üste binmeden yan yana diz"
                      onClick=${arrangeAllSideBySide}
                    ><${Icon} n="grid" s=${14}/></button>
                  `}
                  ${onSwitchToElementEdit && hasProjectHtml && html`
                    <span class="gm-dc-sep" aria-hidden="true"></span>
                    <button type="button" class="gm-dc-btn on" aria-pressed="true">Fikir Tahtası</button>
                    <button type="button" class="gm-dc-btn" onClick=${() => onSwitchToElementEdit(null)}>Öğe Düzenle</button>
                  `}
                </div>

                <div class="gm-dc-pillbar">
                  <button type="button" class="gm-dc-btn ic" aria-pressed=${device === "mobile"} aria-label="Mobil hedef" title="Mobil (390×844)" onClick=${() => setDevice("mobile")}><${Icon} n="phone" s=${15}/></button>
                  <button type="button" class="gm-dc-btn ic" aria-pressed=${device === "tablet"} aria-label="Tablet hedef" title="Tablet" onClick=${() => setDevice("tablet")}><${Icon} n="tablet" s=${15}/></button>
                  <button type="button" class="gm-dc-btn ic" aria-pressed=${device === "desktop"} aria-label="Web hedef" title="Web Masaüstü" onClick=${() => setDevice("desktop")}><${Icon} n="monitor" s=${15}/></button>
                  <span class="gm-dc-sep" aria-hidden="true"></span>
                  <button type="button" class="gm-dc-btn ic" disabled=${!history.length} aria-label="Geri al" title="Geri al (⌘Z)" onClick=${undo}><${Icon} n="undo" s=${15}/></button>
                  <button type="button" class="gm-dc-btn ic" disabled=${!redoStack.length} aria-label="Yinele" title="Yinele (⇧⌘Z)" onClick=${redo}><${Icon} n="refresh" s=${14}/></button>
                  <span class="gm-dc-sep" aria-hidden="true"></span>
                  <button type="button" class="gm-dc-btn ic hide-md" aria-label="Uzaklaştır" title="Uzaklaştır (-)" onClick=${() => zoomBy(0.84)}><${Icon} n="minus" s=${14}/></button>
                  <button type="button" class="gm-dc-btn" aria-label="Sahneyi sığdır" title="Tüm parçaları ekrana sığdır (0)" onClick=${fitView}>%${Math.round(cam.z * 100)}</button>
                  <button type="button" class="gm-dc-btn ic hide-md" aria-label="Yakınlaştır" title="Yakınlaştır (+)" onClick=${() => zoomBy(1.18)}><${Icon} n="plus" s=${14}/></button>
                </div>

                <div class="gm-dc-pillbar">
                  <button
                    type="button"
                    class="gm-dc-btn ic"
                    aria-label="Tuval zeminini değiştir"
                    title=${surface === "auto" ? "Zemin: Uygulama teması (değiştirmek için tıkla)" : surface === "dark" ? "Zemin: Koyu" : "Zemin: Açık"}
                    onClick=${cycleSurface}
                  ><${Icon} n=${surface === "light" ? "sun" : surface === "dark" ? "moon" : "palette"} s=${15}/></button>
                  <button
                    type="button"
                    class="gm-dc-btn ic"
                    aria-label="Izgara görünümünü değiştir"
                    title=${gridStyle === "dots" ? "Izgara: Nokta" : gridStyle === "grid" ? "Izgara: Çizgi" : "Izgara: Kapalı"}
                    onClick=${cycleGrid}
                  ><${Icon} n="grid" s=${14}/></button>
                  ${!isEmpty && html`
                    <button type="button" class="gm-dc-btn ic" aria-label="Sahneyi görsel olarak indir" title="Sahneyi görsel olarak indir" onClick=${exportBoardPng}>
                      <${Icon} n="download" s=${15}/>
                    </button>
                    <button
                      type="button"
                      class=${"gm-dc-btn ic" + (confirmClear ? " danger-soft" : "")}
                      aria-label=${confirmClear ? "Temizlemeyi onayla" : "Sahneyi temizle"}
                      title=${confirmClear ? "Onaylamak için tekrar tıkla" : "Sahneyi temizle"}
                      onClick=${clearBoard}
                    ><${Icon} n="trash" s=${14}/></button>
                  `}
                  ${hasProjectHtml && html`
                    <span class="gm-dc-sep" aria-hidden="true"></span>
                    <button type="button" class="gm-dc-btn" title="Mevcut Stüdyo projesini sahneye artboard olarak getir" onClick=${importCurrentProjectArtboard}>
                      <${Icon} n="layout" s=${15}/>
                      <span class="hide-sm">Projeyi Al</span>
                    </button>
                  `}
                  <span class="gm-dc-sep" aria-hidden="true"></span>
                  <button
                    type="button"
                    class=${"gm-dc-btn" + (webOpen ? " on" : " outline")}
                    aria-pressed=${webOpen}
                    onClick=${() => {
                      const next = !webOpen;
                      setWebOpen(next);
                      if (next && !webLiveDoc && !webLoading && auth?.user) loadLiveWeb(webInput);
                    }}
                  >
                    <${Icon} n="globe" s=${15}/>
                    <span class="hide-sm">Web Kesici</span>
                  </button>
                </div>
              </div>

              <!-- Canlı DNA & Stil Çubuğu -->
              <div class="gm-dc-dnabar" role="toolbar" aria-label="Tasarım renk ve biçim ayarları">
                <div class="gm-dc-swatches" role="group" aria-label="Sahneden toplanan renkler">
                  ${palette.map((hx) => html`
                    <button
                      type="button"
                      key=${hx}
                      class="gm-dc-swatch"
                      style=${{ background: hx }}
                      aria-pressed=${lockedColors.includes(hx)}
                      aria-label=${"Renk " + hx + (lockedColors.includes(hx) ? " seçili" : "")}
                      title=${hx + " · tasarımda kullanmak için tıkla"}
                      onClick=${() => toggleColorLock(hx)}
                    ></button>
                  `)}
                  <label class="gm-dc-swatch-add" title="Özel marka rengi ekle">
                    <${Icon} n="plus" s=${11}/>
                    <input
                      type="color"
                      aria-label="Özel renk ekle"
                      value=${lockedColors[0] || "#4285f4"}
                      onChange=${(e) => addCustomColor(e.target.value)}
                    />
                  </label>
                </div>
                <span class="gm-dc-sep" aria-hidden="true"></span>
                ${[["light", "Açık"], ["dark", "Koyu"], ["vibrant", "Neşeli"]].map(([id, lbl]) => html`
                  <button type="button" key=${id} class="gm-dc-chip" aria-pressed=${tone === id} onClick=${() => setTone(id)}>${lbl}</button>
                `)}
                <span class="gm-dc-sep" aria-hidden="true"></span>
                ${[["sharp", "Keskin"], ["soft", "Yumuşak"], ["pill", "Hap"]].map(([id, lbl]) => html`
                  <button type="button" key=${id} class="gm-dc-chip" aria-pressed=${radius === id} onClick=${() => setRadius(id)}>${lbl}</button>
                `)}
              </div>
            </div>

            <!-- Canlı Yapboz Anlatım Şeridi (Birleştirme Sırasında) -->
            ${puzzleRun && puzzleRun.active && html`
              <div class="gm-dc-puzzle-hud" role="status" aria-live="polite">
                <span class="gm-dc-puzzle-dot" aria-hidden="true"></span>
                <${Icon} n="puzzle" s=${15}/>
                <strong>Yapboz Birleştiriliyor</strong>
                <span class="gm-dc-puzzle-txt">${puzzleRun.statusText}</span>
              </div>
            `}

            <!-- Sahne Parçaları Listesi Paneli (Otomatik İsimler · Seç · Odaklan · Çıkar/Sil) -->
            ${piecesOpen && html`
              <aside class="gm-dc-pieces-panel" aria-label="Sahnedeki parçalar listesi" onPointerDown=${(e) => e.stopPropagation()}>
                <header class="gm-dc-pieces-head">
                  <div class="gm-dc-pieces-title">
                    <${Icon} n="layers" s=${15}/>
                    <strong>Sahne Parçaları</strong>
                    <span class="gm-dc-count-pill">${totalPieces}</span>
                  </div>
                  <div class="gm-dc-pieces-hacts">
                    ${totalPieces >= 2 && html`
                      <button type="button" class="gm-dc-mini hi" title="Üst üste binmeden yan yana diz" onClick=${arrangeAllSideBySide}>
                        <${Icon} n="grid" s=${12}/> Diz
                      </button>
                    `}
                    <button type="button" class="gm-dc-mini" aria-label="Parça listesini kapat" onClick=${() => setPiecesOpen(false)}>
                      <${Icon} n="x" s=${13}/>
                    </button>
                  </div>
                </header>

                ${items.length === 0 ? html`
                  <div class="gm-dc-pieces-empty">
                    <p>Sahnede henüz parça yok. Web Kesici ile bir bölüm kes veya görsel yapıştır; her parça otomatik isim alır.</p>
                  </div>
                ` : html`
                  <ul class="gm-dc-pieces-list">
                    ${items.map((it, idx) => {
                      const isSel = selectedIds.includes(it.id);
                      const pinCount = pins.filter((p) => p.itemId === it.id && p.note).length;
                      const isEditing = editingPieceId === it.id;
                      return html`
                        <li key=${it.id} class=${"gm-dc-piece-row" + (isSel ? " on" : "")}>
                          <button
                            type="button"
                            class="gm-dc-piece-check"
                            aria-pressed=${isSel}
                            aria-label=${it.title + (isSel ? " seçimini kaldır" : " parçasını seç")}
                            title=${isSel ? "Seçimi kaldır" : "Birleştirmeye dahil et"}
                            onClick=${() => setSelectedIds((prev) => prev.includes(it.id) ? prev.filter((x) => x !== it.id) : [...prev, it.id])}
                          >${isSel ? html`<${Icon} n="check" s=${11}/>` : idx + 1}</button>

                          <div
                            class="gm-dc-piece-main"
                            onClick=${() => {
                              setSelectedIds([it.id]);
                              focusItemInView(it);
                            }}
                          >
                            ${isEditing ? html`
                              <input
                                class="gm-dc-piece-rename"
                                aria-label="Parça adını düzenle"
                                value=${it.title}
                                autoFocus=${true}
                                onClick=${(e) => e.stopPropagation()}
                                onInput=${(e) => setItems((prev) => prev.map((x) => x.id === it.id ? { ...x, title: e.target.value.slice(0, 60) } : x))}
                                onBlur=${() => setEditingPieceId(null)}
                                onKeyDown=${(e) => { if (e.key === "Enter" || e.key === "Escape") setEditingPieceId(null); }}
                              />
                            ` : html`
                              <span class="gm-dc-piece-name" title=${it.title}>${it.title}</span>
                            `}
                            <span class="gm-dc-piece-sub">
                              ${kindBadgeLabel(it.kind)}
                              ${it.kind === "web-clip" ? " · " + (ROLE_LABELS[inferPieceRole(it)] || "Bölüm") : ""}
                              ${pinCount > 0 ? ` · ${pinCount} not` : ""}
                            </span>
                          </div>

                          <div class="gm-dc-piece-acts">
                            <button
                              type="button"
                              class="gm-dc-mini"
                              aria-label=${it.title + " adını değiştir"}
                              title="Yeniden adlandır"
                              onClick=${(e) => { e.stopPropagation(); setEditingPieceId(isEditing ? null : it.id); }}
                            ><${Icon} n="edit" s=${12}/></button>
                            <button
                              type="button"
                              class="gm-dc-mini bad"
                              aria-label=${it.title + " parçasını sahneden çıkar"}
                              title="Sahneden çıkar / sil"
                              onClick=${(e) => { e.stopPropagation(); removePieceById(it.id); }}
                            ><${Icon} n="trash" s=${12}/></button>
                          </div>
                        </li>
                      `;
                    })}
                  </ul>
                  <footer class="gm-dc-pieces-foot">
                    <button
                      type="button"
                      class="gm-dc-chip"
                      onClick=${() => setSelectedIds(selectedIds.length === items.length ? [] : items.map((it) => it.id))}
                    >${selectedIds.length === items.length ? "Seçimi Temizle" : "Tümünü Seç"}</button>
                    <button
                      type="button"
                      class="gm-dc-btn accent"
                      style=${{ height: "30px", padding: "0 12px", fontSize: "12px" }}
                      onClick=${() => { setSynthOpen(true); }}
                    ><${Icon} n="puzzle" s=${13}/> Yapay Zekâ ile Birleştir</button>
                  </footer>
                `}
              </aside>
            `}

            <!-- Boş Sahne Başlangıç Kartı -->
            ${isEmpty && html`
              <div class="gm-dc-empty-hint">
                <div class="gm-dc-empty-card">
                  <div class="gm-dc-empty-ic"><${Icon} n="sparkles" s=${22}/></div>
                  <h2>Tasarım Sahnen Hazır</h2>
                  <p>Sağdan canlı bir web sitesi açıp beğendiğin bölümü narin ışık çerçevesiyle kes, <b>⌘V</b> ile ekran görüntüsü yapıştır veya not ekle — parçalar üst üste binmeden yerleşsin, yapay zekâ yapboz gibi canlı animasyonla birleştirip tek tıkla geliştirmeye aktarsın.</p>
                  <div class="gm-dc-empty-acts">
                    <button type="button" class="gm-dc-btn accent" onClick=${() => { setWebOpen(true); if (!webLiveDoc && !webLoading && auth?.user) loadLiveWeb(webInput); }}>
                      <${Icon} n="globe" s=${15}/> Web’den Alan Kes
                    </button>
                    <button type="button" class="gm-dc-btn outline" onClick=${() => fileInputRef.current?.click()}>
                      <${Icon} n="image" s=${15}/> Görsel Ekle
                    </button>
                    <button type="button" class="gm-dc-btn outline" onClick=${() => addNoteCard()}>
                      <${Icon} n="type" s=${15}/> Not Kartı
                    </button>
                    <button type="button" class="gm-dc-btn outline" onClick=${() => addWireframe(device === "desktop" ? "desktop" : "mobile")}>
                      <${Icon} n=${device === "desktop" ? "monitor" : "phone"} s=${15}/> ${device === "desktop" ? "Web Çerçevesi" : "Mobil Çerçeve"}
                    </button>
                  </div>
                  <div class="gm-dc-empty-shortcuts">
                    <span><kbd>⌘V</kbd> Yapıştır</span>
                    <span><kbd>V</kbd> Seç</span>
                    <span><kbd>F</kbd> Çerçeve çiz</span>
                    <span><kbd>N</kbd> Not</span>
                    <span><kbd>P</kbd> Çiz</span>
                  </div>
                </div>
              </div>
            `}

            <!-- Sonsuz Tuval Dünyası -->
            <div class=${"gm-dc-world" + (gliding ? " gliding" : "")} style=${{ transform: `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.z})` }}>
              ${guides.x !== null && html`<div class="gm-dc-guide-x" style=${{ left: guides.x + "px" }}></div>`}
              ${guides.y !== null && html`<div class="gm-dc-guide-y" style=${{ top: guides.y + "px" }}></div>`}
              ${marquee && html`<div class="gm-dc-marquee" style=${{ left: marquee.x + "px", top: marquee.y + "px", width: marquee.w + "px", height: marquee.h + "px" }}></div>`}
              ${draftFrame && draftFrame.w > 10 && draftFrame.h > 10 && html`
                <div class="gm-dc-draft-frame" style=${{ left: draftFrame.x + "px", top: draftFrame.y + "px", width: draftFrame.w + "px", height: draftFrame.h + "px" }}>
                  <span>${Math.round(draftFrame.w)}×${Math.round(draftFrame.h)}</span>
                </div>
              `}

              <!-- Yapıştırma / Yerleşim Alanı Parlama Işığı -->
              ${landingBeacon && html`
                <div
                  key=${landingBeacon.key}
                  class="gm-dc-drop-beacon"
                  style=${{ left: landingBeacon.x + "px", top: landingBeacon.y + "px", width: landingBeacon.w + "px", height: landingBeacon.h + "px" }}
                  aria-hidden="true"
                ></div>
              `}

              <!-- Canlı Yapboz Hedef Sahnesi & Işık Yolu -->
              ${puzzleRun && puzzleRun.active && puzzleRun.targetBox && html`
                <div
                  class="gm-dc-puzzle-stage"
                  style=${{
                    left: puzzleRun.targetBox.x + "px",
                    top: puzzleRun.targetBox.y + "px",
                    width: puzzleRun.targetBox.w + "px",
                    height: puzzleRun.targetBox.h + "px"
                  }}
                >
                  <div class="gm-dc-puzzle-stage-head">
                    <${Icon} n="sparkles" s=${13}/>
                    <span>${puzzleRun.plan?.targetLabel || "Birleşik Sahne"} · Canlı Yapboz</span>
                  </div>
                  <div class="gm-dc-puzzle-slots">
                    ${(puzzleRun.plan?.planSlots || []).map((slot) => {
                      const landed = puzzleRun.landedSlotIds.includes(slot.pieceId);
                      const incoming = puzzleRun.activePieceId === slot.pieceId && !landed;
                      return html`
                        <div
                          key=${slot.pieceId}
                          class=${"gm-dc-puzzle-slot" + (landed ? " landed" : incoming ? " incoming" : "")}
                        >
                          <span class="gm-dc-puzzle-slot-idx">#${slot.order}</span>
                          <div>
                            <strong>${slot.title}</strong>
                            <small>${landed ? "Yerleşti ✓" : incoming ? "Geliyor…" : slot.roleLabel}</small>
                          </div>
                        </div>
                      `;
                    })}
                  </div>
                </div>
              `}

              ${puzzleRun && puzzleRun.active && puzzleRun.trail && html`
                <svg class="gm-dc-puzzle-trail-svg" aria-hidden="true">
                  <defs>
                    <linearGradient id="gmPuzzleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stop-color="#8ab4f8" stop-opacity="0.25"/>
                      <stop offset="50%" stop-color="#c084fc" stop-opacity="0.9"/>
                      <stop offset="100%" stop-color="#7dd3fc" stop-opacity="0.95"/>
                    </linearGradient>
                  </defs>
                  <path
                    class="gm-dc-puzzle-trail-path"
                    d=${`M ${puzzleRun.trail.x1} ${puzzleRun.trail.y1} Q ${(puzzleRun.trail.x1 + puzzleRun.trail.x2) / 2} ${Math.min(puzzleRun.trail.y1, puzzleRun.trail.y2) - 90} ${puzzleRun.trail.x2} ${puzzleRun.trail.y2}`}
                    stroke="url(#gmPuzzleGrad)"
                    stroke-width="3"
                    fill="none"
                  />
                </svg>
              `}

              ${puzzleRun && puzzleRun.active && puzzleRun.flyingPiece && html`
                <div
                  key=${puzzleRun.flyingPiece.key}
                  class="gm-dc-puzzle-fly"
                  style=${{
                    "--fx": puzzleRun.flyingPiece.fromX + "px",
                    "--fy": puzzleRun.flyingPiece.fromY + "px",
                    "--fw": puzzleRun.flyingPiece.fromW + "px",
                    "--fh": puzzleRun.flyingPiece.fromH + "px",
                    "--tx": puzzleRun.flyingPiece.toX + "px",
                    "--ty": puzzleRun.flyingPiece.toY + "px",
                    "--tw": puzzleRun.flyingPiece.toW + "px",
                    "--th": puzzleRun.flyingPiece.toH + "px"
                  }}
                  aria-hidden="true"
                >
                  <span class="gm-dc-puzzle-fly-tag">✦ ${puzzleRun.flyingPiece.roleLabel}</span>
                  <strong>${puzzleRun.flyingPiece.title}</strong>
                </div>
              `}

              <!-- Taşınabilir Parça Kartları -->
              ${items.map((it, idx) => {
                const piecePinCount = pins.filter((p) => p.itemId === it.id && p.note).length;
                return html`
                <article
                  key=${it.id}
                  class="gm-dc-item"
                  data-kind=${it.kind}
                  data-tint=${it.tint || "neutral"}
                  data-selected=${selectedIds.includes(it.id)}
                  data-generating=${!!it.generating}
                  data-interactive=${!!it.interactive}
                  data-just-landed=${justLandedIds.includes(it.id)}
                  data-colliding=${collidingIds.includes(it.id)}
                  data-puzzle-active=${puzzleRun?.activePieceId === it.id}
                  data-magic-beam=${magicTransfer && (magicTransfer.targetId === it.id || (magicTransfer.targetId === "stage" && it.kind === "artboard"))}
                  style=${{ transform: `translate3d(${it.x}px, ${it.y}px, 0)`, width: it.w + "px", height: it.h + "px" }}
                  onPointerDown=${(e) => startItemDrag(e, it)}
                >
                  <div class="gm-dc-item-head">
                    <span class="gm-dc-item-tag" title=${it.title + " · " + kindBadgeLabel(it.kind)}>
                      <span class="gm-dc-item-num">#${idx + 1}</span>
                      <${Icon} n=${it.kind === "artboard" ? "sparkles" : it.kind === "web-clip" ? "globe" : it.kind === "style-dna" ? "palette" : it.kind === "note" ? "type" : it.kind === "frame" ? (it.frameDevice === "desktop" ? "monitor" : "phone") : "image"} s=${11}/>
                      <span>${it.title}</span>
                      ${piecePinCount > 0 && html`<span class="gm-dc-item-notebadge">${piecePinCount} not</span>`}
                    </span>
                    <div class="gm-dc-item-acts">
                      <button
                        type="button"
                        class="gm-dc-mini"
                        title="Bu parçaya iğne notu bırak"
                        aria-label="Bu parçaya not ekle"
                        onClick=${(e) => { e.stopPropagation(); addPinAt(it.x + it.w - 22, it.y + 24, it.id, it.title); }}
                      ><${Icon} n="chat" s=${12}/> Not</button>
                      <button
                        type="button"
                        class="gm-dc-mini"
                        title="Çoğalt (⌘D)"
                        aria-label="Parçayı çoğalt"
                        onClick=${(e) => { e.stopPropagation(); duplicateItems([it.id]); }}
                      ><${Icon} n="copy" s=${12}/></button>
                      ${it.kind === "artboard" && it.html && !it.generating && html`
                        <button
                          type="button"
                          class=${"gm-dc-mini" + (it.interactive ? " hi" : "")}
                          title=${it.interactive ? "Taşıma moduna geç" : "Canlı önizleme etkileşimini aç"}
                          aria-pressed=${!!it.interactive}
                          onClick=${(e) => {
                            e.stopPropagation();
                            setItems((prev) => prev.map((x) => x.id === it.id ? { ...x, interactive: !x.interactive } : x));
                          }}
                        ><${Icon} n=${it.interactive ? "cursor" : "move"} s=${12}/> ${it.interactive ? "Canlı" : "Taşı"}</button>
                        <button
                          type="button"
                          class="gm-dc-mini magic"
                          title="Narin AI Stüdyo ışığıyla geliştirme alanına aktar ve ilk komutu hazırla"
                          onClick=${(e) => {
                            e.stopPropagation();
                            promoteWithMagicBeam(it, { openDesign: false, save: false });
                          }}
                        ><${Icon} n="rocket" s=${12}/> Geliştirmeye Aktar</button>
                        <button
                          type="button"
                          class="gm-dc-mini hi"
                          title="Tasarım Stüdyosu öğe düzenleyicisinde aç"
                          onClick=${(e) => {
                            e.stopPropagation();
                            if (onSwitchToElementEdit) onSwitchToElementEdit(it.html);
                            else promoteWithMagicBeam(it, { openDesign: true, save: false });
                          }}
                        ><${Icon} n="studioDesign" s=${12}/> Düzenle</button>
                        <button
                          type="button"
                          class="gm-dc-mini hi"
                          title="Yanına yeni varyasyon üret"
                          onClick=${(e) => { e.stopPropagation(); runCanvasSynthesis("Bu tasarımın daha cesur ve yenilikçi V+ alternatif varyasyonunu üret.", it); }}
                        ><${Icon} n="sparkles" s=${12}/> V+</button>
                        <button
                          type="button"
                          class="gm-dc-mini hi"
                          title="Stüdyo projesine aktar ve kaydet"
                          onClick=${(e) => {
                            e.stopPropagation();
                            promoteWithMagicBeam(it, { openDesign: false, save: true });
                          }}
                        ><${Icon} n="save" s=${12}/> Kaydet</button>
                        <button
                          type="button"
                          class="gm-dc-mini"
                          aria-label="Yeni sekmede aç"
                          title="Yeni sekmede aç"
                          onClick=${(e) => { e.stopPropagation(); openArtboardNewTab(it.html); }}
                        ><${Icon} n="external" s=${12}/></button>
                      `}
                      <button
                        type="button"
                        class="gm-dc-mini bad"
                        aria-label="Parçayı sil"
                        title="Sil"
                        onClick=${(e) => {
                          e.stopPropagation();
                          removePieceById(it.id);
                        }}
                      ><${Icon} n="x" s=${12}/></button>
                    </div>
                  </div>

                  <div class="gm-dc-item-body">
                    ${it.kind === "image" && html`<img src=${it.dataUrl} alt=${it.title}/>`}
                    ${it.kind === "web-clip" && html`
                      <iframe title=${it.title} sandbox="allow-same-origin" srcdoc=${clipSrcDoc(it)}></iframe>
                      <div class="gm-dc-clip-shield" aria-hidden="true"></div>
                    `}
                    ${it.kind === "style-dna" && html`
                      <div class="gm-dc-dna-card">
                        <div class="gm-dc-dna-card-url">${it.url || ""}</div>
                        <div class="gm-dc-dna-card-title">${it.title}</div>
                        ${Array.isArray(it.colors) && it.colors.length > 0 && html`
                          <div class="gm-dc-dna-card-swatches">
                            ${it.colors.map((hx) => html`
                              <span key=${hx} class="gm-dc-dna-card-sw"><i style=${{ background: hx }}></i>${hx}</span>
                            `)}
                          </div>
                        `}
                        ${Array.isArray(it.fonts) && it.fonts.length > 0 && html`
                          <div class="gm-dc-dna-card-fonts">
                            ${it.fonts.map((f) => html`<span key=${f}>${f}</span>`)}
                          </div>
                        `}
                      </div>
                    `}
                    ${it.kind === "note" && html`
                      <div class="gm-dc-note-wrap" onPointerDown=${(e) => { if (e.target.closest("input,textarea,button")) e.stopPropagation(); }}>
                        <div class="gm-dc-note-top">
                          <input
                            class="gm-dc-note-title"
                            aria-label="Not başlığı"
                            placeholder="Başlık…"
                            value=${it.title || ""}
                            onInput=${(e) => setItems((prev) => prev.map((x) => x.id === it.id ? { ...x, title: e.target.value.slice(0, 60) } : x))}
                          />
                          <div class="gm-dc-note-tints" role="group" aria-label="Not kartı rengi">
                            ${NOTE_TINTS.map(([tid, tlbl, tcol]) => html`
                              <button
                                type="button"
                                key=${tid}
                                class="gm-dc-note-tint"
                                style=${{ background: tcol }}
                                aria-label=${"Kart rengi " + tlbl}
                                aria-pressed=${(it.tint || "neutral") === tid}
                                onClick=${() => setItems((prev) => prev.map((x) => x.id === it.id ? { ...x, tint: tid } : x))}
                              ></button>
                            `)}
                          </div>
                        </div>
                        <textarea
                          class="gm-dc-note-body"
                          aria-label="Not içeriği"
                          placeholder="Özellik, kullanıcı akışı veya tasarım talimatı yaz… Yapay zekâ birleştirmede bunu doğrudan uygular."
                          value=${it.body || ""}
                          onInput=${(e) => setItems((prev) => prev.map((x) => x.id === it.id ? { ...x, body: e.target.value.slice(0, 800) } : x))}
                        ></textarea>
                      </div>
                    `}
                    ${it.kind === "frame" && html`
                      <div class="gm-dc-frame-inner">
                        <div class="gm-dc-frame-chrome">
                          <span class="gm-dc-frame-dots" aria-hidden="true"><i></i><i></i><i></i></span>
                          <span>${it.w}×${it.h}</span>
                        </div>
                        <div class="gm-dc-frame-empty">
                          <div>
                            <${Icon} n=${it.frameDevice === "mobile" ? "phone" : "monitor"} s=${26}/>
                            <div style=${{ marginTop: "6px" }}>İçine çiz, kesit sürükle veya not bırak</div>
                          </div>
                        </div>
                      </div>
                    `}
                    ${it.kind === "artboard" && (it.generating ? html`
                      <div class="gm-dc-gen-view" role="status">
                        <div class="gm-dc-gen-orb"><${Icon} n="sparkles" s=${22}/></div>
                        <strong>Tasarım Sentezleniyor</strong>
                        <div class="gm-dc-gen-steps">
                          ${GEN_STEPS.map((st, sIdx) => html`
                            <span key=${st} class=${sIdx <= genStep ? "on" : ""}>
                              <${Icon} n=${sIdx < genStep ? "check" : "sparkles"} s=${13}/> ${st}
                            </span>
                          `)}
                        </div>
                      </div>
                    ` : html`
                      <iframe title=${it.title} sandbox="allow-scripts allow-forms allow-modals allow-popups" srcdoc=${it.html}></iframe>
                      <div class="gm-dc-clip-shield" aria-hidden="true"></div>
                    `)}
                  </div>

                  <div class="gm-dc-resize" title="Boyutlandır" onPointerDown=${(e) => startItemResize(e, it)}></div>
                </article>
              `;
              })}

              <!-- El Çizimi & Ok Vektör Katmanı -->
              <svg class="gm-dc-ink-layer" data-erasable=${tool === "eraser"} aria-hidden="true">
                ${[...strokes, ...(draftStroke ? [draftStroke] : [])].map((st) => {
                  const pts = st.points || [];
                  if (pts.length < 2) return null;
                  const onErase = tool === "eraser" ? (e) => {
                    e.stopPropagation();
                    pushHistory();
                    setStrokes((prev) => prev.filter((x) => x.id !== st.id));
                  } : undefined;
                  if (st.type === "arrow") {
                    const a = pts[0], b = pts[pts.length - 1];
                    const ang = Math.atan2(b.y - a.y, b.x - a.x);
                    const h1x = b.x - 14 * Math.cos(ang - 0.45), h1y = b.y - 14 * Math.sin(ang - 0.45);
                    const h2x = b.x - 14 * Math.cos(ang + 0.45), h2y = b.y - 14 * Math.sin(ang + 0.45);
                    return html`
                      <g key=${st.id} stroke=${st.color} stroke-width=${st.size} stroke-linecap="round" stroke-linejoin="round" fill="none" onPointerDown=${onErase}>
                        <line x1=${a.x} y1=${a.y} x2=${b.x} y2=${b.y}/>
                        <path d=${`M ${h1x} ${h1y} L ${b.x} ${b.y} L ${h2x} ${h2y}`}/>
                      </g>
                    `;
                  }
                  return html`
                    <path
                      key=${st.id}
                      d=${strokeToPath(pts)}
                      stroke=${st.color}
                      stroke-width=${st.size}
                      stroke-opacity=${st.size >= 10 ? 0.35 : 1}
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      fill="none"
                      onPointerDown=${onErase}
                    />
                  `;
                })}
              </svg>

              <!-- Sürüklenebilir Numaralı İğne Notları -->
              ${pins.map((pin, idx) => html`
                <div key=${pin.id} class="gm-dc-pin" style=${{ left: pin.x + "px", top: pin.y + "px" }}>
                  <button
                    type="button"
                    class="gm-dc-pin-dot"
                    aria-expanded=${openPinId === pin.id}
                    aria-label=${"İğne notu " + (idx + 1) + (pin.note ? ": " + pin.note : "")}
                    title=${(pin.note || "Not eklemek için tıkla") + " (sürükleyerek taşı)"}
                    onPointerDown=${(e) => startPinDrag(e, pin)}
                  >${idx + 1}</button>
                  ${openPinId === pin.id && html`
                    <div class="gm-dc-pin-pop" onPointerDown=${(e) => e.stopPropagation()}>
                      <header>
                        <span>İpucu #${idx + 1} · ${pin.target}</span>
                        <button
                          type="button"
                          class="gm-dc-mini bad"
                          aria-label="Notu sil"
                          onClick=${() => {
                            pushHistory();
                            setPins((prev) => prev.filter((p) => p.id !== pin.id));
                            setOpenPinId(null);
                          }}
                        ><${Icon} n="trash" s=${12}/></button>
                      </header>
                      <textarea
                        aria-label=${"İpucu notu " + (idx + 1)}
                        placeholder="Yapay zekâya bu parça için ne yapmasını söyle…"
                        value=${pin.note}
                        onInput=${(e) => setPins((prev) => prev.map((p) => p.id === pin.id ? { ...p, note: e.target.value } : p))}
                      ></textarea>
                      <div class="gm-dc-pin-quick">
                        ${PIN_SUGGESTIONS.map((s) => html`
                          <button
                            type="button"
                            key=${s}
                            onClick=${() => setPins((prev) => prev.map((p) => p.id === pin.id ? { ...p, note: p.note ? p.note + " · " + s : s } : p))}
                          >${s}</button>
                        `)}
                      </div>
                    </div>
                  `}
                </div>
              `)}
            </div>

            <!-- Alt Yüzen Araç Çubuğu + AI Akıl Yürütme & Yapboz Paneli -->
            <div class="gm-dc-dock-wrap">
              ${synthOpen && html`
                <form class="gm-dc-synth-panel" onSubmit=${(e) => { e.preventDefault(); runPuzzleAssembly({ withAiUpgrade: false }); }}>
                  <div class="gm-dc-synth-ask">
                    <div class="gm-dc-synth-ask-title">
                      <${Icon} n="brain" s=${15}/>
                      <strong>${scopePiecesForAI.length ? `Bu ${scopePiecesForAI.length} parçayla ne yapmak istiyorsun?` : "Sahnede ne tasarlamak istiyorsun?"}</strong>
                    </div>
                    <button type="button" class="gm-dc-btn ic" aria-label="Kapat" onClick=${() => setSynthOpen(false)}>
                      <${Icon} n="x" s=${15}/>
                    </button>
                  </div>

                  <div class="gm-dc-target-chips" role="group" aria-label="Hedef ürün türü">
                    ${PUZZLE_TARGETS.map(([tid, tlbl, tic]) => html`
                      <button
                        type="button"
                        key=${tid}
                        class="gm-dc-chip"
                        aria-pressed=${puzzleTarget === tid}
                        onClick=${() => {
                          setPuzzleTarget(tid);
                          if (tid === "site" || tid === "dashboard") setDevice("desktop");
                          else if (tid === "app") setDevice("mobile");
                        }}
                      ><${Icon} n=${tic} s=${11}/> ${tlbl}</button>
                    `)}
                  </div>

                  <div class="gm-dc-synth-bar">
                    <${Icon} n="sparkles" s=${16}/>
                    <input
                      type="text"
                      aria-label="Bu parçalarla ne yapmak istediğini yaz"
                      placeholder="Örn. ‘Ödeme ve abonelik sayfası yap’ veya boş bırak — yapay zekâ kendisi önersin…"
                      value=${synthGoal}
                      onInput=${(e) => setSynthGoal(e.target.value)}
                    />
                  </div>

                  <!-- Canlı Akıl Yürütme & Otomatik Öneriler -->
                  ${(scopePiecesForAI.length > 0 || synthGoal.trim()) && html`
                    <div class="gm-dc-reason-box">
                      <div class="gm-dc-reason-head">
                        <span><${Icon} n="sparkles" s=${12}/> Akıl Yürütme · ${livePuzzlePlan.purpose}</span>
                      </div>
                      <ul class="gm-dc-reason-list">
                        ${livePuzzlePlan.reasoning.slice(0, 3).map((line, i) => html`<li key=${i}>${line}</li>`)}
                      </ul>
                      ${livePuzzlePlan.suggestions.length > 0 && html`
                        <div class="gm-dc-sug-row" role="group" aria-label="AI otomatik ekleme önerileri">
                          <span class="gm-dc-sug-lbl">Otomatik öneriler:</span>
                          ${livePuzzlePlan.suggestions.map((sug) => {
                            const on = !disabledSuggestions.includes(sug.id);
                            return html`
                              <button
                                type="button"
                                key=${sug.id}
                                class="gm-dc-chip"
                                aria-pressed=${on}
                                title=${sug.detail}
                                onClick=${() => toggleSuggestion(sug.id)}
                              >${on ? "✓ " : "+ "}${sug.label}</button>
                            `;
                          })}
                        </div>
                      `}
                    </div>
                  `}

                  <div class="gm-dc-synth-meta">
                    <div class="gm-dc-synth-pills">
                      ${stats.images > 0 && html`<span class="gm-dc-synth-badge">${stats.images} görsel</span>`}
                      ${stats.clips > 0 && html`<span class="gm-dc-synth-badge">${stats.clips} web kesiti</span>`}
                      ${stats.notes > 0 && html`<span class="gm-dc-synth-badge">${stats.notes} not kartı</span>`}
                      ${stats.pins > 0 && html`<span class="gm-dc-synth-badge">${stats.pins} iğne notu</span>`}
                      ${stats.strokes > 0 && html`<span class="gm-dc-synth-badge">${stats.strokes} çizim</span>`}
                      ${!stats.images && !stats.clips && !stats.notes && !stats.pins && !stats.strokes && html`
                        ${SYNTH_PRESETS.map((p) => html`
                          <button type="button" key=${p} class="gm-dc-chip" onClick=${() => setSynthGoal(p)}>${p}</button>
                        `)}
                      `}
                    </div>
                    <div class="gm-dc-synth-acts">
                      <button
                        type="submit"
                        class="gm-dc-btn joy"
                        disabled=${genBusy || !!puzzleRun?.active}
                      >
                        <${Icon} n="puzzle" s=${14}/>
                        <span>${puzzleRun?.active ? "Birleştiriliyor…" : "Canlı Birleştir"}</span>
                      </button>
                      <button
                        type="button"
                        class="gm-dc-btn outline"
                        disabled=${genBusy || !!puzzleRun?.active}
                        title="Canlı yapboz animasyonuyla birlikte tam yapay zekâ kodu sentezle"
                        onClick=${() => runPuzzleAssembly({ withAiUpgrade: true })}
                      >
                        <${Icon} n="sparkles" s=${13}/>
                        <span>${genBusy ? "Üretiliyor…" : "AI Sentez"}</span>
                      </button>
                    </div>
                  </div>
                </form>
              `}

              ${(tool === "pen" || tool === "arrow") && html`
                <div class="gm-dc-ink-opts" role="group" aria-label="Çizim rengi ve kalınlığı">
                  ${INK_COLORS.map((c) => html`
                    <button
                      type="button"
                      key=${c}
                      class="gm-dc-swatch"
                      style=${{ background: c }}
                      aria-pressed=${inkColor === c}
                      aria-label=${"Kalem rengi " + c}
                      onClick=${() => setInkColor(c)}
                    ></button>
                  `)}
                  <span class="gm-dc-sep" aria-hidden="true"></span>
                  ${[[2, "İnce"], [4, "Orta"], [12, "Fosforlu"]].map(([sz, lbl]) => html`
                    <button type="button" key=${sz} class="gm-dc-chip" aria-pressed=${inkSize === sz} onClick=${() => setInkSize(sz)}>${lbl}</button>
                  `)}
                </div>
              `}

              <div class="gm-dc-dock" role="toolbar" aria-label="Tasarım araçları">
                <button type="button" class="gm-dc-tool" aria-pressed=${tool === "select"} aria-label="Seç ve taşı (V)" title="Seç / Taşı (V)" onClick=${() => setTool("select")}><${Icon} n="cursor" s=${16}/><span>Seç</span></button>
                <button type="button" class="gm-dc-tool" aria-pressed=${tool === "hand"} aria-label="Sahneyi kaydır (H)" title="Kaydır (H)" onClick=${() => setTool("hand")}><${Icon} n="move" s=${16}/><span>Kaydır</span></button>
                <button type="button" class="gm-dc-tool" aria-pressed=${tool === "pen"} aria-label="Serbest çizim kalemi (P)" title="Elle Çiz (P)" onClick=${() => setTool("pen")}><${Icon} n="pen" s=${16}/><span>Çiz</span></button>
                <button type="button" class="gm-dc-tool" aria-pressed=${tool === "arrow"} aria-label="Ok ile bağla (A)" title="Ok Bağlantısı (A)" onClick=${() => setTool("arrow")}><${Icon} n="arrow" s=${16}/><span>Ok</span></button>
                <button type="button" class="gm-dc-tool" aria-pressed=${tool === "frame"} aria-label="Çerçeve çiz veya ekle (F)" title="Çerçeve Çiz (F)" onClick=${() => setTool("frame")}><${Icon} n="layout" s=${16}/><span>Çerçeve</span></button>
                <button type="button" class="gm-dc-tool" aria-pressed=${tool === "note"} aria-label="Not kartı ekle (N)" title="Not Kartı (N)" onClick=${() => setTool("note")}><${Icon} n="type" s=${16}/><span>Kart</span></button>
                <button type="button" class="gm-dc-tool" aria-pressed=${tool === "comment"} aria-label="İğne notu ekle (C)" title="İğne Notu (C)" onClick=${() => setTool("comment")}><${Icon} n="chat" s=${16}/><span>İpucu</span></button>
                <button type="button" class="gm-dc-tool" aria-pressed=${tool === "eraser"} aria-label="Çizim silgisi (E)" title="Silgi (E)" onClick=${() => setTool("eraser")}><${Icon} n="trash" s=${15}/></button>
                <span class="gm-dc-sep" aria-hidden="true"></span>
                <button type="button" class="gm-dc-tool" aria-label="Ekran görüntüsü veya görsel ekle" title="Görsel Ekle (veya ⌘V yapıştır)" onClick=${() => fileInputRef.current?.click()}><${Icon} n="image" s=${16}/><span>Görsel</span></button>
                <span class="gm-dc-sep" aria-hidden="true"></span>
                <button
                  type="button"
                  class="gm-dc-btn joy"
                  disabled=${genBusy || !!puzzleRun?.active}
                  title="Yapay zekâ akıl yürütmesiyle parçaları canlı yapboz gibi birleştir"
                  onClick=${() => setSynthOpen((v) => !v)}
                >
                  <${Icon} n="sparkles" s=${15}/>
                  <span>${puzzleRun?.active ? "Birleştiriliyor…" : genBusy ? "Üretiliyor…" : selectionCount ? `Tasarıma Uygula (${selectionCount})` : "Tasarıma Uygula"}</span>
                </button>
                ${(!isEmpty || latestArtboard) && onPromoteToStudio && html`
                  <button
                    type="button"
                    class="gm-dc-btn magic-send"
                    disabled=${!!magicTransfer || !!puzzleRun?.active}
                    title="Tek tıkla narin AI Stüdyo ışığıyla geliştirme alanına aktar ve ilk komutu hazırla"
                    onClick=${() => promoteWithMagicBeam(latestArtboard, { openDesign: false, save: false })}
                  >
                    <${Icon} n="rocket" s=${14}/>
                    <span class="hide-sm">Geliştirmeye Aktar</span>
                  </button>
                `}
              </div>
            </div>
          </div>

          <!-- Sağda Açılır Canlı Web Önizleme & Anında Alan Kesici -->
          <aside
            class=${"gm-dc-webdrawer" + (webOpen ? " open" : "") + (drawerResizing ? " resizing" : "")}
            style=${drawerWidth ? { "--dc-drawer-w": drawerWidth + "px" } : undefined}
            aria-label="Canlı Web Önizleme ve Bölüm Kesici"
          >
            ${webOpen && html`<div class="gm-dc-webresize" title="Paneli genişlet veya daralt" onPointerDown=${startDrawerResize}></div>`}
            <div class="gm-dc-webhead">
              <div class="gm-dc-webrow">
                ${webHistory.length > 0 && html`
                  <button
                    type="button"
                    class="gm-dc-btn ic"
                    aria-label="Önceki web sayfasına dön"
                    title="Geri"
                    onClick=${() => {
                      const prev = webHistory[webHistory.length - 1];
                      setWebHistory((h) => h.slice(0, -1));
                      loadLiveWeb(prev, { fromBack: true });
                    }}
                  ><${Icon} n="arrowLeft" s=${15}/></button>
                `}
                <input
                  class="gm-dc-weburl"
                  type="url"
                  aria-label="Canlı web adresi"
                  placeholder="https://ornek.com"
                  value=${webInput}
                  onInput=${(e) => setWebInput(e.target.value)}
                  onKeyDown=${(e) => { if (e.key === "Enter") loadLiveWeb(webInput); }}
                />
                <button type="button" class="gm-dc-btn accent" disabled=${webLoading} onClick=${() => loadLiveWeb(webInput)}>
                  ${webLoading ? "…" : "Aç"}
                </button>
                <button type="button" class="gm-dc-btn ic" aria-label="Web önizlemeyi kapat" onClick=${() => setWebOpen(false)}>
                  <${Icon} n="x" s=${16}/>
                </button>
              </div>
              <div class="gm-dc-webquick">
                ${QUICK_WEB.map(([lbl, u]) => html`
                  <button type="button" key=${u} class="gm-dc-chip" onClick=${() => loadLiveWeb(u)}>${lbl}</button>
                `)}
                <span class="gm-dc-sep" aria-hidden="true"></span>
                <button
                  type="button"
                  class="gm-dc-chip"
                  aria-pressed=${webDevice === "desktop"}
                  onClick=${() => {
                    setWebDevice("desktop");
                    if (webLiveDoc) loadLiveWeb(webInput, { device: "desktop", fromBack: true });
                  }}
                >Web</button>
                <button
                  type="button"
                  class="gm-dc-chip"
                  aria-pressed=${webDevice === "mobile"}
                  onClick=${() => {
                    setWebDevice("mobile");
                    if (webLiveDoc) loadLiveWeb(webInput, { device: "mobile", fromBack: true });
                  }}
                >Mobil</button>
              </div>
            </div>

            ${webLiveDoc && html`
              <div class="gm-dc-clip-banner">
                <span>${clipMode ? "Beğendiğin bölüme tıkla → ışıkla kesilip boş alana yerleşir" : "Gezinme modu · bağlantılara tıklayabilirsin"}</span>
                <button type="button" class=${"gm-dc-btn" + (clipMode ? " accent" : " outline")} style=${{ height: "28px", padding: "0 10px", fontSize: "11.5px" }} aria-pressed=${clipMode} onClick=${() => setClipMode((v) => !v)}>
                  <${Icon} n="scissors" s=${13}/> ${clipMode ? "Alan Seç: Açık" : "Alan Seç"}
                </button>
              </div>
              <div class="gm-dc-webdna">
                <div class="gm-dc-webdna-sw">
                  ${webPageColors.slice(0, 5).map((hx) => html`<span key=${hx} class="gm-dc-webdna-dot" style=${{ background: hx }} title=${hx}></span>`)}
                  <span>${webPage?.fonts?.[0] || webPage?.title?.slice(0, 22) || "Tasarım DNA"}</span>
                </div>
                <button type="button" class="gm-dc-chip" onClick=${addSiteDnaCard}>+ Stil Kartı</button>
              </div>
            `}

            <div class="gm-dc-webframe" data-device=${webDevice}>
              ${webLoading ? html`
                <div class="gm-dc-webempty" role="status">
                  <div class="gm-dc-webempty-box">
                    <div class="gm-dc-spinner" aria-hidden="true"></div>
                    <strong>Canlı sayfa hazırlanıyor…</strong>
                    <span>${webInput}</span>
                    <button type="button" class="gm-dc-btn outline" onClick=${() => { try { webAbortRef.current?.abort(); } catch {} setWebLoading(false); }}>Vazgeç</button>
                  </div>
                </div>
              ` : webError ? html`
                <div class="gm-dc-webempty">
                  <div class="gm-dc-webempty-box">
                    <div class="gm-dc-webempty-ic"><${Icon} n="alert" s=${20}/></div>
                    <p style=${{ color: "var(--dc-bad)", fontWeight: 600, margin: 0 }}>${webError}</p>
                    <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" }}>
                      ${!auth?.user ? html`
                        <button type="button" class="gm-dc-btn accent" onClick=${() => openAuth && openAuth("Canlı web önizleme için giriş yap.")}>Giriş yap</button>
                      ` : html`
                        <button type="button" class="gm-dc-btn accent" onClick=${() => loadLiveWeb(webInput)}>Tekrar dene</button>
                      `}
                    </div>
                  </div>
                </div>
              ` : webLiveDoc ? html`
                <iframe
                  ref=${webFrameRef}
                  title="Canlı Web Alan Seçici"
                  sandbox="allow-scripts allow-same-origin allow-forms"
                  srcdoc=${webLiveDoc}
                  onLoad=${() => {
                    if (clipMode) webFrameRef.current?.contentWindow?.postMessage({ gm: "explorer-cmd", cmd: "clip-mode", on: true }, "*");
                  }}
                ></iframe>
              ` : html`
                <div class="gm-dc-webempty">
                  <div class="gm-dc-webempty-box">
                    <div class="gm-dc-webempty-ic"><${Icon} n="globe" s=${22}/></div>
                    <p style=${{ margin: 0 }}>Bir web sitesi aç, beğendiğin kartı, başlığı veya renk/tipografi DNA’sını tek tıkla kesip doğrudan tasarım sahnesine yerleştir.</p>
                    <button type="button" class="gm-dc-btn accent" onClick=${() => loadLiveWeb(webInput)}>
                      <${Icon} n="globe" s=${14}/> ${webInput.replace(/^https?:\/\/(www\.)?/, "").slice(0, 22)} Aç
                    </button>
                  </div>
                </div>
              `}
            </div>
          </aside>
        </div>
      </div>
    `;
  }

  return {
    DesignCanvas,
    // Test edilebilir saf yardımcı motorlar
    _helpers: {
      findNonOverlappingSpot,
      arrangeSideBySideLayout,
      autoNamePiece,
      inferPieceRole,
      analyzeStageForPuzzle,
      composePuzzleHtml
    }
  };
};
