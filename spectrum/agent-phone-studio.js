/* Gitmapp v7.11.0 — Kişisel Ajan Telefon Uygulaması Stüdyosu (Android .apk + iOS .mobileconfig)
 * Oti sohbet düzeni ve kişisel asistan önizlemesi.
 */
(function (root) {
  "use strict";

  function svgToDataUrl(svgText) {
    if (!svgText) return "";
    const bytes = new TextEncoder().encode(String(svgText));
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return "data:image/svg+xml;base64," + btoa(bin);
  }

  const FALLBACK_MOBILE_WALLPAPERS = [
    { id: "gece-turuncu", name: "Gece Mavisi & Sıcak Turuncu", subtitle: "İmza Katmanlı İpek", badge: "İmza", darkBg: "#040B1C", lightBg: "#FFF5EE", accent: "#2563EB", accent2: "#FF6B2B", swatches: ["#0D2454", "#2563EB", "#FF6B2B"], previewBg: "radial-gradient(circle at 22% 20%, rgba(37,99,235,0.85), transparent 55%), radial-gradient(circle at 84% 78%, rgba(255,107,43,0.92), transparent 54%), linear-gradient(155deg, #040B1C 0%, #0D2454 100%)", lightPreviewBg: "radial-gradient(circle at 22% 20%, rgba(37,99,235,0.22), transparent 55%), radial-gradient(circle at 84% 78%, rgba(255,107,43,0.34), transparent 54%), linear-gradient(155deg, #FFF7F2 0%, #F2F6FF 100%)" },
    { id: "apple-gece", name: "Apple Gece İpeği", subtitle: "Akışkan Koyu Metalik", badge: "Apple Tarzı", darkBg: "#050B18", lightBg: "#EEF5FF", accent: "#0A84FF", accent2: "#5E5CE6", swatches: ["#0A84FF", "#38BDF8", "#5E5CE6"], previewBg: "radial-gradient(circle at 24% 18%, rgba(10,132,255,0.84), transparent 56%), radial-gradient(circle at 80% 78%, rgba(94,92,230,0.82), transparent 54%), linear-gradient(160deg, #050B18 0%, #102B5C 100%)", lightPreviewBg: "radial-gradient(circle at 24% 18%, rgba(10,132,255,0.22), transparent 56%), radial-gradient(circle at 80% 78%, rgba(94,92,230,0.20), transparent 54%), linear-gradient(160deg, #EEF5FF 0%, #E7F0FF 100%)" },
    { id: "sicak-gunbatimi", name: "Sıcak Gün Batımı", subtitle: "Kehribar & Mercan Parıltısı", badge: "Sıcak", darkBg: "#140A06", lightBg: "#FFF6EE", accent: "#FF6B2B", accent2: "#FF9F43", swatches: ["#FF6B2B", "#FF9F43", "#FB7185"], previewBg: "radial-gradient(circle at 20% 25%, rgba(255,107,43,0.88), transparent 56%), radial-gradient(circle at 80% 76%, rgba(251,113,133,0.72), transparent 55%), linear-gradient(155deg, #140A06 0%, #2B120C 52%, #0D1633 100%)", lightPreviewBg: "radial-gradient(circle at 20% 25%, rgba(255,107,43,0.28), transparent 56%), radial-gradient(circle at 80% 76%, rgba(251,113,133,0.22), transparent 55%), linear-gradient(155deg, #FFF6EE 0%, #FFEFE8 100%)" },
    { id: "kuzey-isigi", name: "Kuzey Işığı", subtitle: "Buzul Cam & Turkuaz", badge: "Ferah", darkBg: "#061322", lightBg: "#F0F9FF", accent: "#38BDF8", accent2: "#14B8A6", swatches: ["#38BDF8", "#14B8A6", "#3B82F6"], previewBg: "radial-gradient(circle at 22% 20%, rgba(56,189,248,0.8), transparent 56%), radial-gradient(circle at 82% 76%, rgba(20,184,166,0.75), transparent 55%), linear-gradient(160deg, #061322 0%, #0B334D 100%)", lightPreviewBg: "radial-gradient(circle at 22% 20%, rgba(56,189,248,0.24), transparent 56%), radial-gradient(circle at 82% 76%, rgba(20,184,166,0.2), transparent 55%), linear-gradient(160deg, #F0F9FF 0%, #E8FBF6 100%)" },
    { id: "saglik-yasam", name: "Canlı Sağlık & Dinçlik", subtitle: "Apple Health / Vital", badge: "Sağlık", darkBg: "#08121E", lightBg: "#FFF4F6", accent: "#FF2D55", accent2: "#34C759", swatches: ["#FF2D55", "#34C759", "#38BDF8"], previewBg: "radial-gradient(circle at 22% 24%, rgba(255,45,85,0.82), transparent 56%), radial-gradient(circle at 82% 74%, rgba(52,199,89,0.72), transparent 54%), linear-gradient(155deg, #08121E 0%, #16152B 52%, #0B2536 100%)", lightPreviewBg: "radial-gradient(circle at 22% 24%, rgba(255,45,85,0.2), transparent 56%), radial-gradient(circle at 82% 74%, rgba(52,199,89,0.18), transparent 54%), linear-gradient(155deg, #FFF5F7 0%, #F2FCF7 100%)" },
    { id: "titanyum-gunduz", name: "Titanyum Gündüz", subtitle: "Temiz Doğal Işık", badge: "Aydınlık", darkBg: "#0E1726", lightBg: "#F2F6FC", accent: "#2563EB", accent2: "#0EA5E9", swatches: ["#2563EB", "#0EA5E9", "#F97316"], previewBg: "radial-gradient(circle at 24% 20%, rgba(37,99,235,0.68), transparent 55%), radial-gradient(circle at 82% 76%, rgba(249,115,22,0.52), transparent 54%), linear-gradient(155deg, #0E1726 0%, #1F3252 100%)", lightPreviewBg: "radial-gradient(circle at 24% 20%, rgba(37,99,235,0.16), transparent 55%), radial-gradient(circle at 82% 76%, rgba(249,115,22,0.16), transparent 54%), linear-gradient(155deg, #F8FAFC 0%, #EDF3FC 100%)" },
    { id: "gece-zumrut", name: "Gece Zümrüt & Safir", subtitle: "Odak & Akış", badge: "Odak", darkBg: "#041311", lightBg: "#EFFCF7", accent: "#10B981", accent2: "#0EA5E9", swatches: ["#10B981", "#0EA5E9", "#F59E0B"], previewBg: "radial-gradient(circle at 22% 20%, rgba(16,185,129,0.82), transparent 56%), radial-gradient(circle at 82% 76%, rgba(14,165,233,0.74), transparent 54%), linear-gradient(158deg, #041311 0%, #0B2D38 100%)", lightPreviewBg: "radial-gradient(circle at 22% 20%, rgba(16,185,129,0.22), transparent 56%), radial-gradient(circle at 82% 76%, rgba(14,165,233,0.18), transparent 54%), linear-gradient(158deg, #EFFCF7 0%, #E9F7FE 100%)" }
  ];

  const FALLBACK_COLOR_PALETTES = [
    { id: "okyanus", name: "Okyanus & Mercan", accent: "#06b6d4", accent2: "#2563eb", accent3: "#ff6b4a", swatches: ["#06b6d4", "#2563eb", "#ff6b4a"] },
    { id: "gunes", name: "Güneş & Kehribar", accent: "#f59e0b", accent2: "#f97316", accent3: "#fb7185", swatches: ["#f59e0b", "#f97316", "#fb7185"] },
    { id: "zumrut", name: "Zümrüt & Safir", accent: "#10b981", accent2: "#0ea5e9", accent3: "#f59e0b", swatches: ["#10b981", "#0ea5e9", "#f59e0b"] },
    { id: "kuzey", name: "Kuzey Işığı", accent: "#38bdf8", accent2: "#14b8a6", accent3: "#3b82f6", swatches: ["#38bdf8", "#14b8a6", "#3b82f6"] },
    { id: "mercan", name: "Mercan & Gün Batımı", accent: "#f43f5e", accent2: "#fb923c", accent3: "#06b6d4", swatches: ["#f43f5e", "#fb923c", "#06b6d4"] },
    { id: "gunduz", name: "Ferah Gündüz", accent: "#0284c7", accent2: "#059669", accent3: "#ea580c", swatches: ["#0284c7", "#059669", "#ea580c"] }
  ];

  const FALLBACK_MOBILE_TEMPLATES = [
    {
      id: "orb-ses",
      name: "Canlı Ses & Kuzey Işığı",
      tagline: "Işıltılı etkileşimli ses küresi, atmosferik arka plan ve canlı özet kartları.",
      surfaceTheme: "dark",
      colorPalette: "kuzey",
      emblem: "orb",
      density: "ferah",
      showOrb: true,
      showKpis: true,
      tabs: ["Asistan", "Posta", "Akış", "Bulut"],
      quickActions: [
        { label: "Bugünü Özetle", command: "Bugünkü e-postaları ve acil görevleri özetle" },
        { label: "Acil Mailler", command: "Bugünkü mailleri özetle" },
        { label: "Sesli Not Al", command: "Toplantı notu al: Günün öncelikli kararları" },
        { label: "KPI Durumu", command: "Durumu ölç ve KPI özetini ekrana getir" }
      ]
    },
    {
      id: "komuta-kart",
      name: "Yönetici Komuta Kartları",
      tagline: "Zümrüt-safir telemetri şeridi, öncelikli posta/onay akışı ve güçlü yönetim kartları.",
      surfaceTheme: "dark",
      colorPalette: "zumrut",
      emblem: "command",
      density: "kompakt",
      showOrb: false,
      showKpis: true,
      tabs: ["Asistan", "Posta", "Akış", "Bulut"],
      quickActions: [
        { label: "Nakit & KPI", command: "Gelir, gider ve KPI özetini çıkar" },
        { label: "Acil Postalar", command: "Bugünkü mailleri özetle" },
        { label: "Onay Bekleyenler", command: "Durumu ölç ve KPI özetini ekrana getir" },
        { label: "Teklif Hazırla", command: "Müşterilerim için hızlı mobil teklif sayfası yap" }
      ]
    },
    {
      id: "saha-hizli",
      name: "Saha & Hızlı İşlem Paneli",
      tagline: "Canlı okyanus-mercan aksiyon karoları, tek elle hızlı sesli komut ve net saha özeti.",
      surfaceTheme: "dark",
      colorPalette: "okyanus",
      emblem: "compass",
      density: "ferah",
      showOrb: true,
      showKpis: true,
      tabs: ["Asistan", "Posta", "Akış", "Bulut"],
      quickActions: [
        { label: "Ziyaret Notu", command: "Yeni müşteri ziyareti ve teklif notu ekle" },
        { label: "Sorun Çöz", command: "Stok ve teslimat gecikmesi sorunu yaşıyorum, çözüm kur" },
        { label: "Günü Özetle", command: "Bugünkü tüm saha hareketlerini özetle" },
        { label: "Posta Tara", command: "Bugünkü mailleri özetle" }
      ]
    },
    {
      id: "vitrin-kreator",
      name: "Kreatör & Müşteri Vitrini",
      tagline: "Mercan-gün batımı stüdyo atmosferi, canlı vitrin kartları ve anında sayfa üretici.",
      surfaceTheme: "dark",
      colorPalette: "mercan",
      emblem: "prism",
      density: "ferah",
      showOrb: true,
      showKpis: false,
      tabs: ["Asistan", "Posta", "Akış", "Bulut"],
      quickActions: [
        { label: "Web Taslağı Yap", command: "Müşterilerim için mobil web sayfası yap" },
        { label: "Mailleri Özetle", command: "Bugünkü mailleri özetle" },
        { label: "Yeni Talep Notu", command: "Yeni müşteri vitrini kaydı ekle" }
      ]
    },
    {
      id: "gunduz-sade",
      name: "Ferah Gündüz & Odak",
      tagline: "Işıltılı gündüz zemini, canlı gök mavisi-zümrüt vurgular ve yüksek okunabilirlik.",
      surfaceTheme: "light",
      colorPalette: "gunduz",
      emblem: "sun",
      density: "ferah",
      showOrb: true,
      showKpis: true,
      tabs: ["Asistan", "Posta", "Akış", "Bulut"],
      quickActions: [
        { label: "Ne Yapabilirsin?", command: "Bana bugün nasıl yardımcı olabileceğini özetle" },
        { label: "Maillerimi Oku", command: "Bugünkü mailleri özetle" },
        { label: "Hatırlatma Kur", command: "Toplantı notu al: Yarın sabah 09:00 brifing" },
        { label: "Hızlı Kayıt", command: "Yeni müşteri talebi notu ekle" }
      ]
    }
  ];

  root.GitmappAgentPhoneStudio = function ({ React, html, Icon, api, toast }) {
    const { useState, useEffect, useMemo, useRef } = React;

    function resolvePaletteClient(palId, tpl, catalog) {
      const list = (catalog?.mobileColorPalettes?.length ? catalog.mobileColorPalettes : FALLBACK_COLOR_PALETTES);
      return list.find((p) => p.id === palId) || list.find((p) => p.id === tpl?.colorPalette) || list[0];
    }

    function resolveWallpaperClient(wpId, catalog) {
      const list = (catalog?.mobileWallpapers?.length ? catalog.mobileWallpapers : FALLBACK_MOBILE_WALLPAPERS);
      return list.find((w) => w.id === wpId) || list[0];
    }

    function normalizeUiClient(agent, catalog) {
      const tpls = (catalog?.mobileUiTemplates?.length ? catalog.mobileUiTemplates : FALLBACK_MOBILE_TEMPLATES);
      const raw = agent?.mobileUi || {};
      const tpl = tpls.find((t) => t.id === raw.templateId) || tpls[0];
      const pal = resolvePaletteClient(raw.colorPalette, tpl, catalog);
      const wp = resolveWallpaperClient(raw.wallpaper, catalog);
      return {
        templateId: tpl.id,
        templateName: raw.templateName || tpl.name,
        surfaceTheme: raw.surfaceTheme === "light" || raw.surfaceTheme === "dark" ? raw.surfaceTheme : tpl.surfaceTheme,
        colorPalette: pal.id,
        paletteObj: pal,
        wallpaper: wp.id,
        wallpaperObj: wp,
        platformStyle: raw.platformStyle === "android" ? "android" : "apple",
        emblem: raw.emblem || tpl.emblem || "orb",
        density: raw.density === "kompakt" || raw.density === "ferah" ? raw.density : tpl.density,
        greeting: raw.greeting || `${agent?.name || "Kişisel Asistanım"} hazır.`,
        showOrb: typeof raw.showOrb === "boolean" ? raw.showOrb : tpl.showOrb !== false,
        showKpis: typeof raw.showKpis === "boolean" ? raw.showKpis : tpl.showKpis !== false,
        tabs: Array.isArray(raw.tabs) && raw.tabs.length === 4 ? raw.tabs : tpl.tabs,
        quickActions: Array.isArray(raw.quickActions) && raw.quickActions.length ? raw.quickActions : tpl.quickActions,
      };
    }

    const CERAMIC_GLYPHS = new Set(["heart", "pulse", "stethoscope", "pill", "droplet", "nutrition", "calendar"]);

    function PreviewSquircleGlyph({ kind = "layers" }) {
      const sw = 1.9;
      if (kind === "heart") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-4.5-9.2-9A5.4 5.4 0 0 1 12 6.2 5.4 5.4 0 0 1 21.2 12C19 16.5 12 21 12 21z"/></svg>`;
      if (kind === "droplet") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.7l5.3 6.2a7 7 0 1 1-10.6 0L12 2.7z"/><path d="M9.5 14.5a3 3 0 0 0 2.5 2.5"/></svg>`;
      if (kind === "pill") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 20.5 19 12a4.95 4.95 0 1 0-7-7L3.5 13.5a4.95 4.95 0 1 0 7 7z"/><path d="M8.5 8.5l7 7"/></svg>`;
      if (kind === "moon") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/></svg>`;
      if (kind === "pulse" || kind === "activity") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l2.2-5.5L13 18l2.5-6H21"/></svg>`;
      if (kind === "nutrition") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20c4.5 0 7-3.4 7-7.5 0-3.2-2-5.5-4.5-5.5-1.1 0-1.9.4-2.5 1-.6-.6-1.4-1-2.5-1C7 7 5 9.3 5 12.5 5 16.6 7.5 20 12 20z"/><path d="M12 7c0-2.2 1.5-3.8 3.5-4"/></svg>`;
      if (kind === "stethoscope") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4v5a4 4 0 0 0 8 0V4"/><path d="M8 13v3a5 5 0 0 0 10 0v-2"/><circle cx="18" cy="9" r="2"/></svg>`;
      if (kind === "mind") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6c0 2.6 1.7 4.8 4 5.6V19h4v-4.4c2.3-.8 4-3 4-5.6a6 6 0 0 0-6-6z"/></svg>`;
      if (kind === "flame") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22c4.4 0 7-3 7-6.8 0-2.7-1.4-4.7-3.2-6.4-.5 2-1.9 3-3.2 2.4.7-2.6-.1-5.6-2.4-7.7-.2 3-2 4.8-3.4 6.7C5.6 11.7 5 13.4 5 15.2 5 19 7.6 22 12 22z"/></svg>`;
      if (kind === "runner") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="15" cy="3" r="2"/><path d="M6 17l3-4 4 1 3-4"/><path d="M10 10l4-1 3 3"/><path d="M9 21l2-5"/></svg>`;
      if (kind === "dumbbell") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12"/></svg>`;
      if (kind === "wallet") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M16 12h5"/></svg>`;
      if (kind === "receipt") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>`;
      if (kind === "coins") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="5"/><path d="M15 11a5 5 0 1 1 0 10 5 5 0 0 1 0-10z"/></svg>`;
      if (kind === "truck") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h11v9H3zM14 9h4l3 3v3h-7z"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>`;
      if (kind === "building") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 11h4v10M2 21h20"/></svg>`;
      if (kind === "camera" || kind === "image") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M21 15l-5-5L5 19"/></svg>`;
      if (kind === "music") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/></svg>`;
      if (kind === "palette") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 0 0 0 18 1.5 1.5 0 0 0 1.5-1.5c0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1A1.5 1.5 0 0 1 14.2 16H16a5 5 0 0 0 5-5c0-4.4-4-8-9-8z"/></svg>`;
      if (kind === "book" || kind === "note") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4z"/><path d="M20 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z"/></svg>`;
      if (kind === "gamepad") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 11h4M8 9v4M5 7h14a3 3 0 0 1 3 3l-.8 5.2A3 3 0 0 1 18.2 18c-1.4 0-2.5-.9-3-2H8.8c-.5 1.1-1.6 2-3 2a3 3 0 0 1-3-2.8L2 10a3 3 0 0 1 3-3z"/></svg>`;
      if (kind === "compass") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3 6.3-2.1z"/></svg>`;
      if (kind === "briefcase") return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="7" width="16" height="12" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M4 12h16"/></svg>`;
      if (kind === "users" || kind === "crm") {
        return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
      }
      if (kind === "calendar") {
        return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`;
      }
      if (kind === "shield") {
        return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
      }
      if (kind === "bell") {
        return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`;
      }
      if (kind === "box" || kind === "stock") {
        return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>`;
      }
      if (kind === "chart" || kind === "finance") {
        return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>`;
      }
      if (kind === "mail") {
        return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`;
      }
      if (kind === "globe") {
        return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
      }
      if (kind === "check" || kind === "tasks") {
        return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`;
      }
      if (kind === "sparkles") {
        return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z"/></svg>`;
      }
      return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`;
    }

    const PREVIEW_TILE_COLORS = ["#2563EB", "#059669", "#D97706", "#7C3AED", "#0284C7", "#E11D48"];

    function inferPreviewIcon(m) {
      const explicit = String(m?.icon || "").trim();
      if (explicit && explicit !== "grid") return { icon: explicit, color: m.color };
      const low = String((m?.title || "") + " " + (m?.description || "")).toLocaleLowerCase("tr");
      if (/(^|\W)(su|hidrasyon|bardak)(\W|$)/.test(low)) return { icon: "droplet", color: "#0EA5E9" };
      if (/(ila[cç]|vitamin|doz)/.test(low)) return { icon: "pill", color: "#FF375F" };
      if (/(uyku|dinlenme)/.test(low)) return { icon: "moon", color: "#5E5CE6" };
      if (/(tansiyon|nab[ıi]z|[sş]eker|kalp|vital)/.test(low)) return { icon: "pulse", color: "#FF2D55" };
      if (/(kalori|beslenme|diyet|[oö][gğ][uü]n)/.test(low)) return { icon: "nutrition", color: "#34C759" };
      if (/(klinik|hasta|doktor|sa[gğ]l[ıi]k)/.test(low)) return { icon: "stethoscope", color: "#FF2D55" };
      if (/(antrenman|fitness|spor|ko[sş]u|ad[ıi]m)/.test(low)) return { icon: "dumbbell", color: "#FF6B2B" };
      if (/(kasa|nakit|gelir|gider|tahsilat)/.test(low)) return { icon: "wallet", color: "#7C3AED" };
      if (/(m[uü][sş]teri|crm|sat[ıi][sş]|teklif)/.test(low)) return { icon: "users", color: "#0284C7" };
      if (/(stok|envanter|depo)/.test(low)) return { icon: "box", color: "#D97706" };
      if (/(randevu|takvim)/.test(low)) return { icon: "calendar", color: "#F43F5E" };
      return { icon: m?.kind || "grid", color: m?.color };
    }

    function resolvePreviewApps(agent, demoScenario) {
      if (Array.isArray(demoScenario?.springboardApps) && demoScenario.springboardApps.length) {
        return demoScenario.springboardApps.map((app, i) => ({
          id: app.id || "sb-" + i,
          title: app.title,
          icon: app.icon || "grid",
          color: app.color || PREVIEW_TILE_COLORS[i % PREVIEW_TILE_COLORS.length],
          isCeramic: CERAMIC_GLYPHS.has(app.icon || ""),
          badge: app.badge || 0,
          mod: (demoScenario.starterModules || [])[i] || (demoScenario.starterModules || [])[0] || null
        }));
      }
      const mods = Array.isArray(agent?.modules) ? agent.modules : [];
      if (mods.length) {
        return mods.slice(0, 6).map((m, i) => {
          const inf = inferPreviewIcon(m);
          return {
            id: m.id || "mod-" + i,
            title: m.title,
            icon: inf.icon,
            color: inf.color || PREVIEW_TILE_COLORS[i % PREVIEW_TILE_COLORS.length],
            isCeramic: CERAMIC_GLYPHS.has(inf.icon),
            badge: m.openCount || 0,
            mod: m
          };
        });
      }
      return [
        { id: "st-crm", title: "Müşteri CRM", icon: "users", color: "#2563EB", badge: 2 },
        { id: "st-health", title: "Su & Sağlık", icon: "droplet", color: "#0EA5E9", isCeramic: true, badge: 1 },
        { id: "st-cash", title: "Kasa & Nakit", icon: "wallet", color: "#7C3AED" },
        { id: "st-media", title: "Medya", icon: "sparkles", color: "#D97706" }
      ];
    }

    function AgentLogoSvg({ emblem = "orb", palette, uid = "p" }) {
      const a1 = palette?.accent || "#06b6d4";
      const a2 = palette?.accent2 || "#2563eb";
      const a3 = palette?.accent3 || "#ff6b4a";
      const g1 = `gmlg_${uid}_1`;
      const g2 = `gmlg_${uid}_2`;
      return html`<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id=${g1} x1="4" y1="3" x2="45" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color=${a2}/>
            <stop offset="52%" stop-color=${a1}/>
            <stop offset="100%" stop-color=${a3}/>
          </linearGradient>
          <radialGradient id=${g2} cx="28%" cy="18%" r="68%">
            <stop offset="0%" stop-color="rgba(255,255,255,0.44)"/>
            <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
          </radialGradient>
        </defs>
        <rect width="48" height="48" rx="15" fill=${`url(#${g1})`}/>
        <rect width="48" height="48" rx="15" fill=${`url(#${g2})`}/>
        <rect x="1" y="1" width="46" height="46" rx="14" stroke="rgba(255,255,255,0.34)" stroke-width="1.2"/>
        ${emblem === "compass" ? html`
          <circle cx="24" cy="24" r="13" fill="none" stroke="rgba(255,255,255,0.32)" stroke-width="1.4" stroke-dasharray="3 2.5"/>
          <path d="M24 10L28.4 19.6L38 24L28.4 28.4L24 38L19.6 28.4L10 24L19.6 19.6Z" fill="#FFFFFF"/>
          <circle cx="24" cy="24" r="3" fill=${a2}/>
        ` : emblem === "command" ? html`
          <rect x="11" y="25" width="5.2" height="11.5" rx="2.6" fill="rgba(255,255,255,0.82)"/>
          <rect x="18.8" y="18.5" width="5.2" height="18" rx="2.6" fill="#FFFFFF"/>
          <rect x="26.6" y="12.5" width="5.2" height="24" rx="2.6" fill="#FEF3C7"/>
        ` : emblem === "prism" ? html`
          <polygon points="24,9 37,24 24,39 11,24" fill="#FFFFFF" opacity="0.96"/>
          <polygon points="24,13 33,24 24,24" fill=${a3} opacity="0.34"/>
        ` : emblem === "sun" ? html`
          <circle cx="24" cy="24" r="7.4" fill="#FFFFFF"/>
          <circle cx="24" cy="24" r="12.4" fill="none" stroke="rgba(255,255,255,0.62)" stroke-width="1.8" stroke-dasharray="4 3"/>
        ` : html`
          <circle cx="24" cy="24" r="13.5" fill="none" stroke="rgba(255,255,255,0.36)" stroke-width="1.6"/>
          <path d="M24 9.5C25.6 17.2 30.8 22.4 38.5 24C30.8 25.6 25.6 30.8 24 38.5C22.4 30.8 17.2 25.6 9.5 24C17.2 22.4 22.4 17.2 24 9.5Z" fill="#FFFFFF"/>
        `}
      </svg>`;
    }

    function BeginnerAutopilotBar({ auth, openAuth, onCreated }) {
      const [goal, setGoal] = useState("");
      const [busy, setBusy] = useState(false);

      const STARTERS = [
        "Maillerimi Gmail gibi özetle, müşteri randevusu & gelir takibi yap",
        "Saha satış, teklif ve sesli günlük not asistanı kur",
        "Günlük brifing, onaylı aksiyon ve öncelikli posta asistanı kur"
      ];

      const submitAutopilot = async (e) => {
        e?.preventDefault?.();
        const text = goal.trim();
        if (!text || busy) return;
        if (!auth?.user) {
          openAuth?.("Tek tıkla kişisel ajan uygulamanı kurmak için giriş yap.");
          return;
        }
        setBusy(true);
        try {
          const res = await api("POST", "/api/dot-factory/autopilot", { goal: text });
          setGoal("");
          toast?.(`${res?.agent?.name || "Kişisel ajan"} Android APK & iOS kurulum paketiyle hazır!`);
          await onCreated?.(res.agent, res.mobileBundle);
        } catch (err) {
          toast?.(err.message || "Kurulum tamamlanamadı");
        } finally {
          setBusy(false);
        }
      };

      return html`<section class="aps-autopilot-bar" aria-label="Tek Adımda Telefon Uygulaması Kurulumu">
        <div class="aps-autopilot-head">
          <div>
            <h2>Asistanın ne yapsın?</h2>
            <p class="aps-autopilot-sub">Görevini tarif et. Ardından görünümünü ayarla ve telefonunda dene.</p>
          </div>
          <button type="button" class="fs-btn" onClick=${() => window.dispatchEvent(new CustomEvent("gm:dot-call", { detail: { panel: "call", source: "autopilot" } }))}>
            <${Icon} n="mic" s=${15}/> Sesli anlat
          </button>
        </div>

        <form class="aps-autopilot-form" onSubmit=${submitAutopilot}>
          <input aria-label="Kişisel ajanın ne iş yapsın?" value=${goal} onInput=${(e) => setGoal(e.target.value)} placeholder="Örn: Gelen mailleri özetle, müşteri işlerimi ve günlük notlarımı sesli yönet…"/>
          <button type="submit" class="fs-btn primary" disabled=${busy || !goal.trim()}>
            <${Icon} n="sparkles" s=${15}/> ${busy ? "Kuruluyor…" : "Tek Seferde Kur"}
          </button>
        </form>

        <div class="aps-chip-row" aria-label="Örnek başlangıç hedefleri">
          ${STARTERS.map((s) => html`<button type="button" key=${s} class="aps-chip" onClick=${() => setGoal(s)}>${s}</button>`)}
        </div>
      </section>`;
    }

    function GmailPreviewRow({ msg, onOpen, onArchive, onSummarize, onStar }) {
      const [dragX, setDragX] = useState(0);
      const swipeRef = useRef({ active: false, sx: 0, sy: 0, moved: false });

      return html`<div class="gm-mail-swipe">
        <div class="gm-mail-bg" aria-hidden="true">
          <span class="gm-bg-r">Özetle</span>
          <span class="gm-bg-l">Arşivle</span>
        </div>
        <div
          class=${"gm-mail-row" + (msg.unread ? " is-unread" : "")}
          role="button"
          tabindex="0"
          style=${dragX ? { transform: `translate3d(${dragX}px,0,0)`, transition: "none" } : undefined}
          onPointerDown=${(e) => {
            if (e.target.closest(".gm-mail-star")) return;
            swipeRef.current = { active: true, sx: e.clientX, sy: e.clientY, moved: false };
          }}
          onPointerMove=${(e) => {
            const st = swipeRef.current;
            if (!st.active) return;
            const dx = e.clientX - st.sx;
            const dy = e.clientY - st.sy;
            if (!st.moved && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
              st.active = false;
              setDragX(0);
              return;
            }
            if (Math.abs(dx) > 8) {
              st.moved = true;
              setDragX(Math.max(-120, Math.min(120, dx)));
            }
          }}
          onPointerUp=${() => {
            const st = swipeRef.current;
            if (!st.active) return;
            const finalDx = dragX;
            st.active = false;
            setDragX(0);
            if (finalDx <= -68) onArchive?.(msg);
            else if (finalDx >= 68) onSummarize?.(msg);
            else if (!st.moved) onOpen?.(msg);
          }}
          onPointerCancel=${() => { swipeRef.current.active = false; setDragX(0); }}
          onKeyDown=${(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen?.(msg); } }}>
          <span class="gm-mail-av" style=${{ background: msg.avatarColor || "#8AB4F8" }} aria-hidden="true">${msg.fromInitial || "G"}</span>
          <div class="gm-mail-body">
            <div class="gm-mail-top">
              <span class="gm-mail-sender">${msg.fromDisplay || msg.from || "Gönderen"}</span>
              <span class="gm-mail-time">${msg.timeLabel || ""}</span>
            </div>
            <div class="gm-mail-subj">${msg.subject || ""}</div>
            <div class="gm-mail-snip">${msg.snippet || ""}</div>
          </div>
          <button
            type="button"
            class=${"gm-mail-star" + (msg.starred ? " is-star" : "")}
            aria-label=${msg.starred ? "Yıldızı kaldır" : "Yıldız ekle"}
            onClick=${(e) => { e.stopPropagation(); onStar?.(msg); }}>
            ${msg.starred ? "★" : "☆"}
          </button>
        </div>
      </div>`;
    }

    function MobilePhonePreview({ agent, catalog, standalone = false, onSpeak, demoScenario = null, initialView }) {
      const effectiveAgent = useMemo(() => {
        if (!demoScenario) return agent;
        return {
          ...(agent || {}),
          name: agent?.name || demoScenario.name,
          roleTitle: agent?.roleTitle || demoScenario.roleTitle,
          category: agent?.category || demoScenario.category,
          atmosphere: agent?.atmosphere || demoScenario.atmosphere,
          accent: agent?.accent || demoScenario.accent,
          cloudActive: true,
          mobileUi: agent?.mobileUi || {
            templateId: demoScenario.templateId,
            colorPalette: demoScenario.colorPalette,
            surfaceTheme: "dark",
            greeting: demoScenario.tagline,
            quickActions: (demoScenario.voiceExamples || []).map((ex) => ({ label: ex.slice(0, 28), command: ex }))
          },
          modules: agent?.modules?.length ? agent.modules : (demoScenario.starterModules || []).map((m, i) => ({
            id: m.slug || "dm-" + i,
            title: m.title,
            kind: m.kind,
            description: m.description,
            recordCount: 5 + i * 3,
            openCount: 2 + i
          }))
        };
      }, [agent, demoScenario]);

      const ui = useMemo(() => normalizeUiClient(effectiveAgent, catalog), [effectiveAgent, catalog]);
      const previewApps = useMemo(() => resolvePreviewApps(effectiveAgent, demoScenario), [effectiveAgent, demoScenario]);
      const previewWallpapers = catalog?.mobileWallpapers?.length ? catalog.mobileWallpapers : FALLBACK_MOBILE_WALLPAPERS;
      const [localWpOverride, setLocalWpOverride] = useState("");
      const [localPlatOverride, setLocalPlatOverride] = useState("");
      const [previewQuickCount, setPreviewQuickCount] = useState(0);
      const previewWallpaper = localWpOverride || ui.wallpaper || "gece-turuncu";
      const previewPlatform = localPlatOverride || ui.platformStyle || "apple";
      useEffect(() => { setLocalWpOverride(""); setLocalPlatOverride(""); }, [effectiveAgent?.id, ui.wallpaper, ui.platformStyle]);
      const [screenMode, setScreenMode] = useState(() => initialView || (demoScenario ? "home" : "app"));
      const [viewIdx, setViewIdx] = useState(0); // 0: Asistan, 1: Posta, 2: Akış
      const [mailFilter, setMailFilter] = useState("all");
      const [homeData, setHomeData] = useState(null);
      const [demoTurns, setDemoTurns] = useState([]);
      const [demoCards, setDemoCards] = useState(() => demoScenario?.demoCards || []);
      const [activeMiniApp, setActiveMiniApp] = useState(null);
      const [spotQuery, setSpotQuery] = useState("");
      const [draft, setDraft] = useState("");
      const [liveActive, setLiveActive] = useState(false);
      const [liveStatus, setLiveStatus] = useState("Dinliyorum…");
      const [pending, setPending] = useState("");
      const sending = useRef(false);
      const liveSessionRef = useRef(null), voiceAgentRef = useRef(effectiveAgent?.id);
      voiceAgentRef.current = effectiveAgent?.id;
      const thread = useRef(null);
      const input = useRef(null);
      const stick = useRef(true);

      useEffect(() => {
        if (!demoScenario) return;
        setScreenMode(initialView || "home");
        setActiveMiniApp(null);
        setViewIdx(0);
        setDemoTurns([
          { id: "d-init", role: "dot", text: `${demoScenario.name} hazır. ${demoScenario.tagline}` }
        ]);
        setDemoCards(demoScenario.demoCards || []);
      }, [demoScenario?.id, initialView]);

      const turns = demoScenario && !effectiveAgent?.id ? demoTurns : (homeData?.turns || effectiveAgent?.turns || []);
      const firstQuestion = demoScenario && !effectiveAgent?.id ? 0 : turns.findIndex((t) => t.role === "user");
      const started = firstQuestion >= 0 && turns.length > 0;

      useEffect(() => {
        if (stick.current && thread.current) thread.current.scrollTop = thread.current.scrollHeight;
      }, [turns.length, turns.at(-1)?.id, pending]);
      React.useLayoutEffect(() => {
        const box = input.current;
        if (!box) return;
        if (window.GitmappAutoSizeTextarea) { window.GitmappAutoSizeTextarea(box, 160); return; }
        box.style.height = "auto"; box.style.height = Math.min(box.scrollHeight, 160) + "px";
      }, [draft]);
      useEffect(() => { stopVoice(); return releaseVoice; }, [effectiveAgent?.id]);
      useEffect(() => {
        const hidden = () => { if (document.hidden) stopVoice(); };
        const stopOther = (event) => { if (event.detail?.source !== "agentPhone") stopVoice(); };
        addEventListener("pagehide", stopVoice); document.addEventListener("visibilitychange", hidden); addEventListener("gm:voice-stop-all", stopOther);
        return () => { removeEventListener("pagehide", stopVoice); document.removeEventListener("visibilitychange", hidden); removeEventListener("gm:voice-stop-all", stopOther); };
      }, []);
      const [sheet, setSheet] = useState(null);
      const pagerSwipeRef = useRef({ active: false, sx: 0, sy: 0 });

      const revision = useRef(0);
      const loadHome = async () => {
        const current = ++revision.current;
        if (!effectiveAgent?.id) { setHomeData(null); return; }
        try {
          const res = await api("GET", `/api/dot-factory/mobile/${encodeURIComponent(effectiveAgent.id)}/home`);
          if (res && current === revision.current) setHomeData(res);
        } catch {}
      };

      useEffect(() => {
        loadHome();
      }, [effectiveAgent?.id, effectiveAgent?.updated]);

      const derivedTurnsCards = useMemo(() => {
        if (demoScenario && !effectiveAgent?.id) return demoCards;
        if (homeData?.cards?.length) return homeData.cards;
        const revTurns = [...(effectiveAgent?.turns || [])].reverse().filter((t) => t.role === "dot");
        if (!revTurns.length) {
          return [{
            id: "welcome",
            badge: "Sesli Asistan",
            title: `${effectiveAgent?.name || "Kişisel Asistan"} Hazır`,
            subtitle: ui.greeting,
            kpis: [
              { label: "Okunmamış", value: String(homeData?.mail?.unreadCount || 0) },
              { label: "Bekleyen Onay", value: String(homeData?.approvals?.length || 0) },
              { label: "Bulut 7/24", value: effectiveAgent?.cloudActive === false ? "Pasif" : "Aktif" }
            ]
          }];
        }
        return revTurns.slice(0, 4).map((t) => ({
          id: "turn-" + t.id,
          badge: t.a2ui?.badge || "Yanıt",
          title: t.a2ui?.title || effectiveAgent?.name || "Yanıt",
          subtitle: t.a2ui?.subtitle || t.text,
          kpis: t.a2ui?.kpis || [],
          items: t.a2ui?.items || []
        }));
      }, [homeData, effectiveAgent?.turns, effectiveAgent?.name, effectiveAgent?.cloudActive, ui.greeting, demoScenario, effectiveAgent?.id, demoCards]);

      const mails = useMemo(() => {
        if (homeData?.mail?.items?.length) return homeData.mail.items;
        if (demoScenario && !effectiveAgent?.id) {
          return [
            {
              id: "dm-1",
              fromInitial: (demoScenario.name || "A").slice(0, 1),
              avatarColor: demoScenario.accent || "#2563EB",
              fromDisplay: demoScenario.categoryLabel || "Örnek Akış",
              timeLabel: "09:15",
              subject: `${demoScenario.badge || "Asistan"} · Günlük Özet Hazır`,
              snippet: demoScenario.voiceExamples?.[0] || demoScenario.tagline,
              unread: true,
              starred: true,
              priority: 2
            },
            {
              id: "dm-2",
              fromInitial: "O",
              avatarColor: "#06B6D4",
              fromDisplay: "Oti Güvenlik Kalkanı",
              timeLabel: "Dün",
              subject: "Dış Gönderim İçin Tek Dokunuş Onayı",
              snippet: demoScenario.boundaryNote,
              unread: false,
              starred: false,
              priority: 1
            }
          ];
        }
        return [];
      }, [homeData?.mail?.items, demoScenario, effectiveAgent?.id]);
      const unreadCount = homeData?.mail?.unreadCount ?? mails.filter((m) => m.unread).length;
      const filteredMails = mails.filter((m) => {
        if (mailFilter === "unread") return m.unread;
        if (mailFilter === "priority") return m.priority >= 2 || m.starred || m.category === "acil";
        return true;
      });

      const sendCommand = async (rawText, channel = "text", fromTool = false) => {
        const text = String(rawText || draft || "").trim();
        if (text.length < 2) return { error: "En az iki karakter yaz." };
        if (!fromTool && liveSessionRef.current) {
          if (liveSessionRef.current.sendText(text)) { setDraft(""); return { queued: true }; }
          toast?.("Ses bağlantısı hazırlanıyor."); return { error: "Ses bağlantısı hazırlanıyor." };
        }
        if (sending.current) return { error: "Önceki yanıtı bekle." };
        const owner = effectiveAgent?.id, operation = {};
        sending.current = operation; ++revision.current;
        const typed = channel === "text" && text === draft.trim();
        if (typed) setDraft("");
        setSheet(null); setActiveMiniApp(null); setScreenMode("app"); stick.current = true; setViewIdx(0); setPending(text);
        try {
          if (!owner && demoScenario) {
            const chainLine = (demoScenario.chainDemo || []).map((c) => `${c.step}. ${c.title}`).join(" → ");
            const simReply = /mail|posta/i.test(text)
              ? `${unreadCount} okunmamış öncelikli iletin var. İlk yanıt taslağı onay kutuna hazırlandı (${demoScenario.boundaryNote}).`
              : /ekle|sütun|alan|büyüt|uygulama/i.test(text)
                ? `Harika: “${text}” isteği şemaya eklemeli olarak işlendi (${previewApps[0]?.title || "Ana Modül"} güncellendi, mevcut verilerin korundu).`
                : `Anlaşıldı · ${chainLine || demoScenario.tagline}. ${demoScenario.boundaryNote}`;
            setDemoTurns((prev) => [
              ...prev,
              { id: "u-" + Date.now(), role: "user", text },
              { id: "d-" + (Date.now() + 1), role: "dot", text: simReply }
            ]);
            return { ok: true, simulated: true };
          }
          if (!owner) return await onSpeak?.(text);
          const res = await api("POST", `/api/dot-factory/mobile/${encodeURIComponent(owner)}/speak`, { message: text, channel, audio: false });
          if (voiceAgentRef.current === owner) {
            ++revision.current; if (res?.home) setHomeData(res.home); else await loadHome();
          }
          return res;
        } catch (error) {
          if (voiceAgentRef.current === owner) { if (typed) setDraft((value) => value || text); toast?.(error.message || "Mesaj gönderilemedi."); }
          return { error: error.message || "İşlem tamamlanamadı." };
        } finally { if (sending.current === operation) { sending.current = false; setPending(""); } }
      };

      const runMailAction = async (msg, action) => {
        if (!effectiveAgent?.id || !msg?.id) {
          if (demoScenario) toast?.(action === "archive" ? "Örnek ileti arşivlendi" : "Örnek yanıt taslağı Akış'a hazırlandı");
          return;
        }
        try {
          const res = await api("POST", `/api/dot-factory/mobile/${encodeURIComponent(effectiveAgent.id)}/mail/${encodeURIComponent(msg.id)}/action`, { action });
          if (res?.home) setHomeData(res.home);
          if (action === "archive") toast?.("E-posta arşivlendi");
          else if (action === "summarize" || action === "draft_reply") {
            setSheet({
              title: action === "draft_reply" ? "Yanıt Taslağı Hazır" : msg.subject,
              meta: msg.fromDisplay,
              body: res?.reply || msg.summary || msg.body,
              msg
            });
          }
        } catch (err) {
          toast?.(err.message);
        }
      };

      const openMailSheet = (msg) => {
        if (msg.unread && effectiveAgent?.id) void runMailAction(msg, "read");
        setSheet({
          title: msg.subject,
          meta: `${msg.fromDisplay}${msg.timeLabel ? " · " + msg.timeLabel : ""}`,
          body: msg.body || msg.summary || msg.snippet || demoScenario?.tagline,
          msg
        });
      };

      function releaseVoice() {
        const session = liveSessionRef.current; liveSessionRef.current = null;
        session?.close();
        window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { source: "agentPhone", busy: false } }));
      }
      const stopVoice = () => { releaseVoice(); setLiveActive(false); };
      const toggleVoice = () => {
        if (liveSessionRef.current) { stopVoice(); return; }
        if (sending.current) return toast?.("Önceki yanıtı bekle.");
        if (!effectiveAgent?.id || (!window.GitmappGeminiLive && !window.GitmappOpenAIRealtime)) return toast?.("Önce asistanını kaydet. Sesli görüşme Gemini 4 Live ile çalışır.");
        const owner = effectiveAgent.id, voiceSessionId = crypto.randomUUID();
        window.dispatchEvent(new CustomEvent("gm:voice-stop-all", { detail: { source: "agentPhone" } }));
        window.GitmappDotAudio?.stopSpeaking?.();
        window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { source: "agentPhone", busy: true } }));
        setLiveActive(true);
        // Birincil Gemini 4 Live; sağlayıcı/bağlantı hatasında otomatik OpenAI yedeği (Oti ile aynı kural).
        const startEngine = (engine) => {
          const isGemini = engine === "gemini";
          setLiveStatus(isGemini ? "Gemini 4 Live ses bağlantısı hazırlanıyor…" : "Yedek ses motoru bağlanıyor…");
          let connected = false;
          const client = isGemini ? window.GitmappGeminiLive : window.GitmappOpenAIRealtime;
          const session = client.createSession({
            connect: isGemini
              ? ({ signal, resumptionHandle }) => api("POST", `/api/dot-factory/mobile/${encodeURIComponent(owner)}/live-token`, { voiceSessionId, renewalId: crypto.randomUUID(), provider: "gitmapp", resumptionHandle }, signal)
              : ({ sdp, signal }) => api("POST", `/api/dot-factory/mobile/${encodeURIComponent(owner)}/voice`, { sdp, voiceSessionId, renewalId: crypto.randomUUID(), provider: "gitmapp" }, signal),
            history: turns.map((turn) => ({ role: turn.role === "user" ? "user" : "assistant", text: turn.text })),
            ...(isGemini ? {} : { toolResponse: { tools: [], tool_choice: "none" } }),
            onState: (state) => { if (liveSessionRef.current === session) setLiveStatus(state === "connecting" ? "Bağlanıyor…" : state === "speaking" ? "Yanıt veriyorum…" : "Dinliyorum…"); },
            onInputTranscriptFinal: (text) => { if (liveSessionRef.current === session) setLiveStatus("Sen: " + text); },
            onOutputTranscript: (text) => { if (liveSessionRef.current === session) setLiveStatus(text); },
            onToolCall: (call) => {
              if (liveSessionRef.current !== session || voiceAgentRef.current !== owner || call.name !== "agent_command") return { error: "Ses oturumu veya asistan değişti." };
              return sendCommand(call.args?.message, "voice", true);
            },
            onError: (error) => { if (liveSessionRef.current === session && connected) toast?.(error.message || "Ses bağlantısı kapandı."); },
            onClose: () => { if (liveSessionRef.current === session) stopVoice(); }
          });
          liveSessionRef.current = session;
          session.ready.then(() => { connected = true; }).catch((error) => {
            if (liveSessionRef.current !== session) return;
            if (isGemini && window.GitmappOpenAIRealtime && window.GitmappGeminiLive.canFallback?.(error)) {
              liveSessionRef.current = null;
              try { session.close(); } catch {}
              toast?.("Gemini 4 Live bağlanamadı, yedek ses motoruna geçiliyor…");
              startEngine("openai");
              return;
            }
            toast?.(error?.message || "Ses bağlantısı açılamadı.");
            stopVoice();
          });
        };
        startEngine(window.GitmappGeminiLive ? "gemini" : "openai");
      };

      const quickPrompts = (ui.quickActions || []).slice(0, 4);
      const featuredApp = previewApps[0] || { id: "feat", title: "Mini Uygulama", icon: "grid", color: "#2563EB", badge: 2 };

      const screenContent = html`<div
        class="gm-mob-screen" data-oti-chat="phone" data-density=${ui.density}
        data-spectrum-owned="1"
        data-screen-mode=${screenMode}
        data-ui-template=${ui.templateId}
        data-surface-theme=${ui.surfaceTheme}
        data-color-palette=${ui.colorPalette}
        data-wallpaper=${previewWallpaper}
        data-platform-style=${previewPlatform}>
        <header class="gm-mob-head">
          <div class="gm-mob-toprow">
            <div class="gm-mob-brand">
              <span class="gm-mob-spark" aria-hidden="true">
                ${effectiveAgent?.avatarUrl ? html`<img alt="" src=${effectiveAgent.avatarUrl}/>` : html`<${AgentLogoSvg} emblem=${ui.emblem} palette=${ui.paletteObj} uid=${effectiveAgent?.id || demoScenario?.id || "prev"}/>`}
              </span>
              <div class="gm-mob-title">
                <div class="gm-mob-title-row">
                  <b>${effectiveAgent?.name || "Kişisel Asistan"}</b>
                </div>
                <small class="gm-mob-sub">${effectiveAgent?.roleTitle || "Sesli Kişisel Yapay Zekâ Asistanı"}</small>
              </div>
            </div>
            ${screenMode === "home" && html`<button
              type="button"
              class="gm-sb-wp-dot"
              title="Duvar kağıdını değiştir"
              aria-label="Duvar kağıdını değiştir"
              onClick=${() => {
                const idx = previewWallpapers.findIndex((w) => w.id === previewWallpaper);
                const next = previewWallpapers[(idx + 1) % previewWallpapers.length] || previewWallpapers[0];
                setLocalWpOverride(next.id);
                toast?.("Önizleme duvar kağıdı: " + next.name);
              }}>
              <i style=${{ background: `linear-gradient(135deg, ${ui.wallpaperObj?.swatches?.[0] || "#0D2454"}, ${ui.wallpaperObj?.swatches?.[2] || "#FF6B2B"})` }}></i>
            </button>`}
            <button
              type="button"
              class=${"gm-mob-mode-pill" + (screenMode === "home" ? " is-active" : "")}
              aria-pressed=${screenMode === "home"}
              onClick=${() => { setActiveMiniApp(null); setScreenMode((m) => (m === "home" ? "app" : "home")); }}>
              ${screenMode === "home" ? "Asistana Geç" : "Ana Ekran"}
            </button>
          </div>
          ${screenMode === "app" && html`<nav class="gm-mob-seg" role="tablist" aria-label="Asistan görünümleri">
            <button type="button" role="tab" aria-selected=${viewIdx === 0} class=${"gm-mob-seg-btn" + (viewIdx === 0 ? " is-active" : "")} onClick=${() => setViewIdx(0)}>Asistan</button>
            <button type="button" role="tab" aria-selected=${viewIdx === 1} class=${"gm-mob-seg-btn" + (viewIdx === 1 ? " is-active" : "")} onClick=${() => setViewIdx(1)}>
              Posta ${unreadCount > 0 && html`<span class="gm-mob-badge">${unreadCount}</span>`}
            </button>
            <button type="button" role="tab" aria-selected=${viewIdx === 2} class=${"gm-mob-seg-btn" + (viewIdx === 2 ? " is-active" : "")} onClick=${() => setViewIdx(2)}>Akış</button>
          </nav>`}
        </header>

        ${screenMode === "home" ? html`
          <div class="gm-sb-wrap" aria-label="Telefon Ana Ekran Önizlemesi">
            <div class="gm-sb-scroll">
              <div class="gm-sb-widgets">
                <div class="gm-sb-widget">
                  <span class="gm-sb-wkicker">7/24 Akıllı Özet</span>
                  <div class="gm-sb-wstats">
                    <div><small>Uygulama</small><strong>${previewApps.length}</strong></div>
                    <div><small>Posta</small><strong>${unreadCount}</strong></div>
                  </div>
                </div>
                <button type="button" class="gm-sb-widget is-tap" onClick=${() => setActiveMiniApp(featuredApp)}>
                  <span class="gm-sb-wkicker">Öne Çıkan Modül</span>
                  <strong class="gm-sb-wtitle">${featuredApp.title}</strong>
                  <small class="gm-sb-wmeta">Açmak için dokun ›</small>
                </button>
              </div>

              <div class="gm-sb-grid" role="list" aria-label="Ana ekran mini uygulamaları">
                ${previewApps.slice(0, 7).map((app) => html`
                  <button type="button" key=${app.id} class="gm-sb-tile" onClick=${() => setActiveMiniApp(app)}>
                    <span class=${"gm-sb-squircle" + (app.isCeramic ? " is-ceramic" : "")} style=${app.isCeramic ? { color: app.color } : { background: app.color }}>
                      <${PreviewSquircleGlyph} kind=${app.icon}/>
                      ${app.badge > 0 && html`<span class="gm-sb-badge">${app.badge}</span>`}
                    </span>
                    <span class="gm-sb-label">${app.title}</span>
                  </button>
                `)}
                <button type="button" class="gm-sb-tile" onClick=${() => sendCommand("Bana yeni bir mini uygulama kur", "text")}>
                  <span class="gm-sb-squircle is-add">
                    <${Icon} n="plus" s=${20}/>
                  </span>
                  <span class="gm-sb-label">Yeni Ekle</span>
                </button>
              </div>
            </div>

            <div class="gm-sb-bottom">
              <form class="gm-sb-spotlight" onSubmit=${(e) => {
                e.preventDefault();
                if (!spotQuery.trim()) return;
                const qText = spotQuery.trim();
                setSpotQuery("");
                void sendCommand(qText, "text");
              }}>
                <input
                  aria-label="Ana ekranda ara veya asistana söyle"
                  value=${spotQuery}
                  onInput=${(e) => setSpotQuery(e.target.value)}
                  placeholder="Spotlight veya komut yaz…"/>
                <button type="submit" class="gm-sb-spot-btn" aria-label="Çalıştır"><${Icon} n="arrowUp" s=${15}/></button>
              </form>

              <nav class="gm-sb-dock" aria-label="Hızlı alt çubuk">
                <button type="button" class="gm-sb-tile" onClick=${() => { setScreenMode("app"); setViewIdx(0); }}>
                  <span class="gm-sb-squircle" style=${{ background: "linear-gradient(135deg,#06B6D4,#2563EB)" }}><${Icon} n="sparkles" s=${19}/></span>
                  <span class="gm-sb-label">Asistan</span>
                </button>
                <button type="button" class="gm-sb-tile" onClick=${() => { setScreenMode("app"); setViewIdx(1); }}>
                  <span class="gm-sb-squircle" style=${{ background: "linear-gradient(135deg,#3B82F6,#4F46E5)" }}>
                    <${PreviewSquircleGlyph} kind="mail"/>
                    ${unreadCount > 0 && html`<span class="gm-sb-badge">${unreadCount}</span>`}
                  </span>
                  <span class="gm-sb-label">Posta</span>
                </button>
                <button type="button" class="gm-sb-tile" onClick=${() => { setScreenMode("app"); setViewIdx(2); }}>
                  <span class="gm-sb-squircle" style=${{ background: "linear-gradient(135deg,#10B981,#0D9488)" }}><${PreviewSquircleGlyph} kind="chart"/></span>
                  <span class="gm-sb-label">Akış</span>
                </button>
                <button type="button" class="gm-sb-tile" onClick=${() => setActiveMiniApp(featuredApp)}>
                  <span class="gm-sb-squircle" style=${{ background: featuredApp.color }}><${PreviewSquircleGlyph} kind=${featuredApp.icon}/></span>
                  <span class="gm-sb-label">${featuredApp.title}</span>
                </button>
              </nav>
            </div>
          </div>
        ` : html`
          <div class="gm-mob-pager"
            onPointerDown=${(e) => {
              if (e.target.closest(".gm-mail-swipe") || e.target.closest(".gm-mob-chips")) {
                pagerSwipeRef.current.active = false;
                return;
              }
              pagerSwipeRef.current = { active: true, sx: e.clientX, sy: e.clientY };
            }}
            onPointerUp=${(e) => {
              const st = pagerSwipeRef.current;
              if (!st.active) return;
              st.active = false;
              const dx = e.clientX - st.sx;
              const dy = e.clientY - st.sy;
              if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
                setViewIdx((cur) => Math.max(0, Math.min(2, cur + (dx < 0 ? 1 : -1))));
              }
            }}>
            <div class="gm-mob-track" style=${{ transform: `translate3d(-${viewIdx * 33.3333}%, 0, 0)` }}>
              <section class="gm-mob-pane" aria-label="Asistan" inert=${viewIdx===0?undefined:""} ref=${thread} onScroll=${(e)=>{const n=e.currentTarget;stick.current=n.scrollHeight-n.scrollTop-n.clientHeight<64;}}>
                ${!started && !pending && html`<div class="oti-welcome">
                <h2>${ui.greeting}</h2>
                <div class="gm-mob-chips" aria-label="Hızlı sesli komutlar">
                  ${quickPrompts.map((qa, idx) => html`<button type="button" key=${qa.label} class="gm-mob-chip" data-tone=${idx % 3 === 1 ? "warm" : idx % 3 === 2 ? "good" : "pri"} onClick=${() => sendCommand(qa.command, "text")}>
                    <span class="gm-mob-chip-dot" aria-hidden="true"></span>
                    <span>${qa.label}</span>
                  </button>`)}
                </div>
                </div>`}
                <div class="oti-thread" role="log" aria-label="Sohbet">
                  ${started && turns.slice(turns.length < 30 ? firstQuestion : 0).map((t)=>html`<div key=${t.id} class=${"oti-line "+(t.role==="user"?"user":"assistant")} aria-label=${t.role==="user"?"Sen":effectiveAgent.name}>${t.text}</div>`)}
                  ${pending && html`<div class="oti-line user">${pending}</div><div class="oti-line assistant">Yanıt hazırlanıyor…</div>`}
                </div>
                ${(homeData?.approvals || []).map((ap) => html`<article key=${ap.id} class="gm-mob-card">
                  <div class="gm-mob-card-head">
                    <b>${ap.summary}</b>
                    <span class="gm-mob-tag">İnsan Onayı</span>
                  </div>
                  <p class="gm-mob-prose">Açık onayın olmadan işlem yürütülmez.</p>
                  <div class="gm-mob-btn-row">
                    <button type="button" class="gm-mob-pill-btn good" onClick=${async () => {
                      await api("POST", `/api/dot-factory/mobile/${encodeURIComponent(effectiveAgent.id)}/approvals/${encodeURIComponent(ap.id)}/decide`, { approve: true });
                      toast?.("Onaylandı");
                      await loadHome();
                    }}>Onayla</button>
                    <button type="button" class="gm-mob-pill-btn" onClick=${async () => {
                      await api("POST", `/api/dot-factory/mobile/${encodeURIComponent(effectiveAgent.id)}/approvals/${encodeURIComponent(ap.id)}/decide`, { approve: false });
                      toast?.("İptal edildi");
                      await loadHome();
                    }}>Reddet</button>
                  </div>
                </article>`)}
              </section>

              <section class="gm-mob-pane" aria-label="Posta" inert=${viewIdx===1?undefined:""}>
                <div class="gm-mail-filters" role="group" aria-label="Posta süzgeci">
                  ${[["all", "Tümü"], ["unread", "Okunmamış"], ["priority", "Öncelikli"]].map(([k, lbl]) => html`
                    <button type="button" key=${k} class=${"gm-mail-flt" + (mailFilter === k ? " is-on" : "")} onClick=${() => setMailFilter(k)}>${lbl}</button>
                  `)}
                </div>
                ${filteredMails.length ? html`<div class="gm-mail-list">
                  ${filteredMails.map((m) => html`<${GmailPreviewRow}
                    key=${m.id}
                    msg=${m}
                    onOpen=${openMailSheet}
                    onArchive=${(msg) => runMailAction(msg, "archive")}
                    onSummarize=${(msg) => runMailAction(msg, "summarize")}
                    onStar=${(msg) => runMailAction(msg, "star")}/>`)}
                </div>` : html`<article class="gm-mob-card">
                  <div class="gm-mob-card-head"><b>Gelen Kutusu Temiz</b><span class="gm-mob-tag">Posta</span></div>
                  <p class="gm-mob-prose">Asistana “Maillerimi özetle” diyerek ya da Gmail / IMAP bağlayarak postalarını burada Gmail düzeninde yönetebilirsin.</p>
                </article>`}
              </section>

              <section class="gm-mob-pane" aria-label="Akış" inert=${viewIdx===2?undefined:""}>
                ${derivedTurnsCards.map((c, cIdx) => html`<article key=${c.id || "dc-" + cIdx} class="gm-mob-card">
                  <div class="gm-mob-card-head">
                    <b>${c.title}</b>
                    ${c.badge && html`<span class="gm-mob-tag">${c.badge}</span>`}
                  </div>
                  ${c.subtitle && html`<p class="gm-mob-prose">${c.subtitle}</p>`}
                  ${Array.isArray(c.kpis) && c.kpis.length > 0 && html`<div class="gm-mob-kpis">
                    ${c.kpis.slice(0, 3).map((k, idx) => html`<div key=${idx} class="gm-mob-kpi"><small>${k.label}</small><strong>${k.value}</strong></div>`)}
                  </div>`}
                  ${Array.isArray(c.items) && c.items.length > 0 && html`<div class="gm-mob-items">
                    ${c.items.slice(0, 4).map((it, idx) => html`<div key=${idx} class="gm-mob-item">
                      <div><b>${it.title}</b>${it.subtitle && html`<small>${it.subtitle}</small>`}</div>
                      ${it.badge && html`<span class="gm-mob-tag good">${it.badge}</span>`}
                    </div>`)}
                  </div>`}
                </article>`)}

                <article class="gm-mob-card">
                  <div class="gm-mob-card-head">
                    <b>Arka Plan Otomasyonu</b>
                    <span class="gm-mob-tag good">${effectiveAgent?.cloudActive === false ? "Duraklatıldı" : "7/24 Aktif"}</span>
                  </div>
                  <p class="gm-mob-prose">Uygulama kapalıyken bile acil e-postalar, günlük brifingler ve hatırlatmalar arka planda hazırlanır.</p>
                  <div class="gm-mob-kpis">
                    <div class="gm-mob-kpi"><small>Okunmamış</small><strong>${unreadCount}</strong></div>
                    <div class="gm-mob-kpi"><small>Onay</small><strong>${homeData?.approvals?.length || 0}</strong></div>
                    <div class="gm-mob-kpi"><small>Akış</small><strong>${(homeData?.feed || []).length || previewApps.length}</strong></div>
                  </div>
                  ${(homeData?.feed || []).length > 0 && html`<div class="gm-mob-items">
                    ${homeData.feed.slice(0, 5).map((ev, i) => html`<div key=${i} class="gm-mob-item">
                      <div><b>${ev.title}</b><small>${ev.subtitle}</small></div>
                      <span class="gm-mob-tag">${ev.badge}</span>
                    </div>`)}
                  </div>`}
                </article>
              </section>
            </div>
          </div>

          <footer class="gm-mob-dock">
            ${liveActive && html`<div class="gm-live-wave-bar" role="status">
              <div class="gm-wave-bars" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
              <span style=${{ flex: 1, minWidth: 0, fontSize: "12px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>${liveStatus}</span>
              <button type="button" class="gm-mob-pill-btn pri" style=${{ padding: "8px 14px", fontSize: "12px" }} onClick=${stopVoice}>Bitir</button>
            </div>`}
            <form class="gm-mob-composer" onSubmit=${(e) => { e.preventDefault(); void sendCommand(draft, "text"); }}>
              <button type="button" class="gm-mob-ico" aria-label="Hızlı işlemler" onClick=${() => setSheet({
                title: "Hızlı Komutlar",
                meta: effectiveAgent?.name || "Kişisel Asistan",
                body: "Tek dokunuşla çalıştırmak istediğin işlemi seç:",
                isQuickMenu: true
              })}>
                <${Icon} n="plus" s=${17}/>
              </button>
              <textarea ref=${input} rows="1" maxlength="3000" aria-label="Asistana yaz" value=${draft}
                onInput=${(e)=>setDraft(e.target.value)} placeholder="Bir şey sor veya görev ver…"
                onKeyDown=${(e)=>{if(e.key==="Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !matchMedia("(pointer:coarse)").matches){e.preventDefault();e.currentTarget.form.requestSubmit();}}}></textarea>
              ${draft.trim() && html`<button type="submit" disabled=${!!pending} class="gm-mob-ico is-send" aria-label="Gönder"><${Icon} n="arrowUp" s=${16}/></button>`}
              <button type="button" hidden=${!!draft.trim()||liveActive} class=${"gm-mob-ico is-live" + (liveActive ? " on" : "")} aria-label="Canlı sesli konuşmayı başlat" aria-pressed=${liveActive} onClick=${toggleVoice}>
                <${Icon} n="mic" s=${16}/>
              </button>
            </form>
          </footer>
        `}

        <button
          type="button"
          class="gm-sb-homebar"
          aria-label=${screenMode === "home" ? "Asistan sohbetine geç" : "Ana ekrana dön"}
          onClick=${() => { setActiveMiniApp(null); setScreenMode((m) => (m === "home" ? "app" : "home")); }}>
          <span></span>
        </button>

        ${activeMiniApp && (() => {
          const isHealthApp = CERAMIC_GLYPHS.has(activeMiniApp.icon) || ["dumbbell", "runner", "flame"].includes(activeMiniApp.icon) || /(sa[gğ]l[ıi]k|su|ila[cç]|uyku|tansiyon|nab[ıi]z|spor|fitness|kalori)/i.test(activeMiniApp.title || "");
          const ringPct = Math.min(100, 62 + previewQuickCount * 12);
          return html`<div class="gm-mob-sheet-bg" role="dialog" aria-modal="true" onClick=${(e) => { if (e.target === e.currentTarget) setActiveMiniApp(null); }}>
            <div class="gm-mob-sheet">
              <div class="gm-mob-grab" aria-hidden="true"></div>
              <h4>${activeMiniApp.title}</h4>
              <small>${activeMiniApp.mod?.description || effectiveAgent?.name || "Canlı Mini Uygulama"}</small>
              ${isHealthApp && html`<div class="gm-health-hero">
                <div class="gm-health-ring-wrap">
                  <progress class="gm-health-ring" value=${ringPct} max="100" style=${{ "--gm-ring": String(ringPct) }} aria-label=${activeMiniApp.title + " halkası"}></progress>
                  <span class="gm-health-ring-val">%${ringPct}</span>
                </div>
                <div style=${{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "6px" }}>
                  <b style=${{ fontSize: "13px" }}>${previewPlatform === "android" ? "Material 3 Sağlık Kartı" : "Apple Health Halkası"}</b>
                  <small style=${{ margin: 0 }}>Hedef takibi ve tek dokunuşla kayıt</small>
                  <button type="button" class="gm-mob-pill-btn pri" onClick=${() => { setPreviewQuickCount((c) => c + 1); toast?.("Sağlık kaydı eklendi"); }}>+ Hızlı Kayıt Ekle</button>
                </div>
              </div>`}
              <div class="gm-mob-kpis" style=${{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
                <div class="gm-mob-kpi"><small>Kayıt</small><strong>${(activeMiniApp.mod?.recordCount ?? 8) + previewQuickCount}</strong></div>
                <div class="gm-mob-kpi"><small>Öncelik</small><strong>${activeMiniApp.badge || activeMiniApp.mod?.openCount || 2} Açık</strong></div>
              </div>
              ${Array.isArray(demoScenario?.chainDemo) && demoScenario.chainDemo.length > 0 && html`
                <div class="gm-mob-items">
                  ${demoScenario.chainDemo.map((st, idx) => html`<div key=${idx} class="gm-mob-item">
                    <div><b>${st.step}. ${st.title}</b><small>${st.detail}</small></div>
                  </div>`)}
                </div>
              `}
              <div class="gm-mob-btn-row">
                <button type="button" class="gm-mob-pill-btn pri" onClick=${() => sendCommand(demoScenario?.progressionPrompts?.[0] || `${activeMiniApp.title} uygulamasına yeni alan ekle`, "text")}>Asistanla Büyüt ✨</button>
                <button type="button" class="gm-mob-pill-btn" onClick=${() => sendCommand(`${activeMiniApp.title} durumunu özetle`, "text")}>Özeti Gör</button>
                <button type="button" class="gm-mob-pill-btn" onClick=${() => setActiveMiniApp(null)}>Ana Ekrana Dön</button>
              </div>
            </div>
          </div>`;
        })()}

        ${sheet && html`<div class="gm-mob-sheet-bg" role="dialog" aria-modal="true" onClick=${(e) => { if (e.target === e.currentTarget) setSheet(null); }}>
          <div class="gm-mob-sheet">
            <div class="gm-mob-grab" aria-hidden="true"></div>
            <h4>${sheet.title}</h4>
            <small>${sheet.meta}</small>
            <p>${sheet.body}</p>
            ${sheet.isQuickMenu ? html`<div class="gm-mob-btn-row">
              <button type="button" class="gm-mob-pill-btn pri" onClick=${() => sendCommand("Bugünkü durumu ve görevleri özetle", "text")}>Günü Özetle</button>
              <button type="button" class="gm-mob-pill-btn" onClick=${() => sendCommand("Bugünkü mailleri özetle", "text")}>Mailleri Özetle</button>
              <button type="button" class="gm-mob-pill-btn" onClick=${() => setSheet(null)}>Kapat</button>
            </div>` : sheet.msg ? html`<div class="gm-mob-btn-row">
              <button type="button" class="gm-mob-pill-btn pri" onClick=${() => runMailAction(sheet.msg, "draft_reply")}>Yanıt Taslağı</button>
              <button type="button" class="gm-mob-pill-btn good" onClick=${() => { setSheet(null); void runMailAction(sheet.msg, "archive"); }}>Arşivle</button>
              <button type="button" class="gm-mob-pill-btn" onClick=${() => setSheet(null)}>Kapat</button>
            </div>` : html`<div class="gm-mob-btn-row">
              <button type="button" class="gm-mob-pill-btn" onClick=${() => setSheet(null)}>Kapat</button>
            </div>`}
          </div>
        </div>`}
      </div>`;

      if (standalone) {
        return html`<main class="aps-standalone-root" aria-label="Kişisel Asistan Telefon Uygulaması">${screenContent}</main>`;
      }
      return html`<div class="aps-phone-bezel" aria-label="Canlı Telefon Ekranı Önizlemesi">${screenContent}</div>`;
    }

    function PhoneAppStudio({ agent, catalog, auth, openAuth, onReloadAgent, onSpeak, onGoTab }) {
      const [changes, setChanges] = useState({});
      const [preview, setPreview] = useState(false);
      const [editorSection, setEditorSection] = useState("kimlik");
      const grid = useRef(null);
      useEffect(() => {
        if (preview) grid.current?.scrollIntoView({ block: "start" });
      }, [preview]);
      const [bundle, setBundle] = useState(null);
      const [readiness, setReadiness] = useState(null);
      const [themeQuery, setThemeQuery] = useState("");
      const [evolveDraft, setEvolveDraft] = useState("");
      const [busy, setBusy] = useState("");

      const refreshBundle = async () => {
        if (!auth?.user || !agent?.id) { setBundle(null); setReadiness(null); return; }
        try {
          const [b, r] = await Promise.all([
            api("GET", `/api/dot-factory/agents/${agent.id}/mobile-bundle`),
            api("GET", `/api/dot-factory/agents/${agent.id}/readiness`).catch(() => null),
          ]);
          setBundle(b);
          if (r) setReadiness(r);
        } catch {}
      };

      useEffect(() => { refreshBundle(); }, [agent?.id, agent?.updated, auth?.user?.id]);

      if (!auth?.user) {
        return html`<div class="aps-card" style=${{ textAlign: "center", padding: "24px" }}>
          <h3 style=${{ margin: "0 0 6px" }}>Telefon Uygulaması Paketleme İçin Giriş Yap</h3>
          <p class="aps-autopilot-sub">Android APK, iPhone Profili ve sesli asistanını telefonuna indir.</p>
          <div><button type="button" class="fs-btn primary" onClick=${() => openAuth?.("Telefon uygulaması stüdyosu için giriş yap.")}>Giriş Yap / Başla</button></div>
        </div>`;
      }

      if (!agent) {
        return html`<div class="aps-card" style=${{ textAlign: "center", padding: "24px" }}>
          <h3 style=${{ margin: "0 0 6px" }}>Henüz Seçili Kişisel Ajanın Yok</h3>
          <p class="aps-autopilot-sub">Yukarıdaki “Tek Seferde Kur” kutusuna tek cümle yaz; Android APK ve iPhone uygulaması anında oluşturulsun.</p>
        </div>`;
      }

      const tpls = (catalog?.mobileUiTemplates?.length ? catalog.mobileUiTemplates : FALLBACK_MOBILE_TEMPLATES);
      const ui = normalizeUiClient(agent, catalog);
      const change = (field, value) => setChanges((prev) => ({ ...prev, [field]: value }));
      const edited = {
        ...agent,
        name: changes.name ?? agent.name,
        roleTitle: changes.roleTitle ?? agent.roleTitle ?? "",
        persona: changes.persona ?? agent.persona ?? "",
        voiceStyle: changes.voiceStyle ?? agent.voiceStyle ?? "kurumsal",
        scope: changes.scope ?? agent.scope ?? "hibrit",
        atmosphere: changes.atmosphere ?? agent.atmosphere ?? "aurora",
        proactiveOn: changes.proactiveOn ?? (agent.proactiveOn !== false),
        avatarUrl: changes.avatarUrl ?? agent.avatarUrl,
        mobileUi: { ...agent.mobileUi, greeting: changes.greeting ?? ui.greeting, quickActions: changes.quickActions ?? ui.quickActions },
      };
      const saveIdentity = async (e) => {
        e.preventDefault();
        setBusy("identity");
        try {
          const { greeting, quickActions, ...identity } = changes;
          await api("PATCH", `/api/dot-factory/agents/${agent.id}`, { ...identity, mobileUi: edited.mobileUi });
          await onReloadAgent?.(agent.id);
          await refreshBundle();
          setChanges({});
          toast?.("Asistan kimliği ve ayarları kaydedildi.");
        } catch (err) { toast?.(err.message || "Kaydedilemedi."); } finally { setBusy(""); }
      };
      const saveAtmosphere = async (atmoId) => {
        if (busy) return;
        setBusy("atmo-" + atmoId);
        try {
          await api("PATCH", `/api/dot-factory/agents/${agent.id}`, { atmosphere: atmoId });
          await onReloadAgent?.(agent.id);
          await refreshBundle();
          toast?.("3B atmosfer güncellendi.");
        } catch (err) { toast?.(err.message || "Atmosfer güncellenemedi."); } finally { setBusy(""); }
      };
      const savePhoneTheme = async (themeNum) => {
        if (busy) return;
        setBusy("ptheme");
        try {
          await api("PATCH", `/api/dot-factory/mobile/${agent.id}/layout`, { phoneTheme: Number(themeNum) || 0 });
          await onReloadAgent?.(agent.id);
          await refreshBundle();
          toast?.(Number(themeNum) === 0 ? "Standart telefon görünümüne dönüldü." : "Etkileşimli telefon teması kaydedildi.");
        } catch (err) { toast?.(err.message || "Telefon teması kaydedilemedi."); } finally { setBusy(""); }
      };
      const runTestAll = async () => {
        if (busy) return;
        setBusy("test-all");
        try {
          const res = await api("POST", `/api/dot-factory/agents/${agent.id}/test-all`, {});
          if (res?.readiness) setReadiness(res.readiness);
          const passed = (res?.results || []).filter((x) => x.passed).length;
          const total = (res?.results || []).length;
          toast?.(`Toplu öz-test tamamlandı: ${passed}/${total} modül geçti.`);
          await onReloadAgent?.(agent.id);
        } catch (err) { toast?.(err.message || "Toplu test çalıştırılamadı."); } finally { setBusy(""); }
      };
      const jumpToReadinessItem = (item) => {
        if (item.action === "test_all") { runTestAll(); return; }
        if (item.targetTab === "telefon" || !item.targetTab) {
          if (item.section) setEditorSection(item.section);
          return;
        }
        onGoTab?.(item.targetTab);
      };
      const phoneThemesAll = Array.isArray(window.GitmappPhoneThemes?.themes) ? window.GitmappPhoneThemes.themes : [];
      const curPhoneTheme = Number(agent?.mobileUi?.phoneTheme || bundle?.mobileUi?.phoneTheme || 0);
      const qThemeLow = themeQuery.trim().toLocaleLowerCase("tr");
      const filteredPhoneThemes = phoneThemesAll.filter((t) => !qThemeLow || String(t.name || "").toLocaleLowerCase("tr").includes(qThemeLow) || String(t.title || "").toLocaleLowerCase("tr").includes(qThemeLow));
      const uploadLogo = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 500000) {
          toast?.("500 KB veya daha küçük bir PNG, JPEG ya da WebP seç."); return;
        }
        const reader = new FileReader();
        reader.onload = () => change("avatarUrl", reader.result);
        reader.readAsDataURL(file);
      };
      const qrUrl = svgToDataUrl(bundle?.qrSvg || "");

      const patchMobileUi = async (payload, labelBusy = "save") => {
        if (busy) return;
        setBusy(labelBusy);
        try {
          const res = await api("PATCH", `/api/dot-factory/agents/${agent.id}/mobile-ui`, payload);
          toast?.(res?.note || "Telefon görünümü güncellendi");
          await onReloadAgent?.(agent.id);
          await refreshBundle();
        } catch (err) {
          toast?.(err.message || "Güncellenemedi");
        } finally {
          setBusy("");
        }
      };

      const submitEvolve = async (e) => {
        e.preventDefault();
        const cmd = evolveDraft.trim();
        if (!cmd) return;
        await patchMobileUi({ command: cmd }, "evolve");
        setEvolveDraft("");
      };

      const revokeDevices = async () => {
        setBusy("revoke");
        try {
          await api("POST", `/api/dot-factory/agents/${agent.id}/device-tokens/revoke`, {});
          toast?.("Eski telefon bağlantıları iptal edildi, yeni bağlantılar oluşturuldu.");
          await refreshBundle();
        } catch (err) {
          toast?.(err.message || "Bağlantı yenilenemedi");
        } finally {
          setBusy("");
        }
      };

      const recommendedId = agent?.recommendedMobileUiTemplateId || ui.templateId;
      const pkgAndroid = bundle?.packages?.android;
      const pkgIos = bundle?.packages?.ios;
      const pkgStore = bundle?.packages?.store;

      return html`<section class="aps-studio-grid" ref=${grid} data-preview=${preview?"on":"off"} aria-label="Asistanı özelleştir">
        <div class="aps-switch">
          <button type="button" aria-pressed=${!preview} onClick=${()=>setPreview(false)}>Düzenle</button>
          <button type="button" aria-pressed=${preview} onClick=${()=>setPreview(true)}>Telefon önizlemesi</button>
        </div>
        <div class="aps-controls-col" data-section=${editorSection}>
          <nav class="aps-subnav" aria-label="Düzenleyici bölümleri">
            ${[["kimlik", "Kimlik"], ["gorunum", "Görünüm"], ["kurulum", "Kurulum"]].map(([k, lbl]) => html`
              <button type="button" key=${k} class=${"aps-subnav-btn" + (editorSection === k ? " is-active" : "")} aria-pressed=${editorSection === k} onClick=${() => setEditorSection(k)}>${lbl}</button>
            `)}
          </nav>

          <form class="aps-card aps-personal" data-sec="kimlik" onSubmit=${saveIdentity}>
            <h3>Asistanın kimliği ve davranışı</h3>
            <label>Adı<input required minlength="2" maxlength="56" value=${edited.name} onInput=${(e)=>change("name",e.target.value)}/></label>
            <label>Rol başlığı<input maxlength="120" value=${edited.roleTitle} placeholder="Örn. Müşteri ve Satış Asistanı" onInput=${(e)=>change("roleTitle",e.target.value)}/></label>
            <label>Karşılama mesajı<input required maxlength="120" value=${edited.mobileUi.greeting} onInput=${(e)=>change("greeting",e.target.value)}/></label>
            <label>Kişilik ve çalışma talimatı<textarea rows="3" maxlength="600" value=${edited.persona} placeholder="Örn. Kısa ve net yanıt ver, acil talepleri her zaman öne çıkar." onInput=${(e)=>change("persona",e.target.value)}></textarea></label>
            <div class="aps-two-col">
              <label>Konuşma tonu
                <select aria-label="Konuşma tonu" value=${edited.voiceStyle} onChange=${(e)=>change("voiceStyle",e.target.value)}>
                  ${[["kurumsal", "Kurumsal"], ["yonetici", "Yönetici"], ["samimi", "Samimi"], ["enerjik", "Enerjik"], ["sakin", "Sakin"], ["yaratici", "Yaratıcı"], ["hizli", "Hızlı"], ["resmi", "Resmi"]].map(([v, l]) => html`<option key=${v} value=${v}>${l}</option>`)}
                </select>
              </label>
              <label>Çalışma kapsamı
                <select aria-label="Çalışma kapsamı" value=${edited.scope} onChange=${(e)=>change("scope",e.target.value)}>
                  <option value="hibrit">Hibrit (İş + Kişisel)</option>
                  <option value="is">İş</option>
                  <option value="kisisel">Kişisel</option>
                </select>
              </label>
            </div>
            <label class="aps-check-row">
              <input type="checkbox" aria-label="Proaktif önerileri aç" checked=${Boolean(edited.proactiveOn)} onChange=${(e)=>change("proactiveOn",e.target.checked)}/>
              <span>Proaktif önerileri aç (açık işler ve eksikler için kendiliğinden öneri üret)</span>
            </label>
            <label>Logo · 500 KB’a kadar<input type="file" accept="image/png,image/jpeg,image/webp" onChange=${uploadLogo}/></label>
            ${edited.avatarUrl && html`<button type="button" class="fs-btn" onClick=${()=>change("avatarUrl","")}>Şablon simgesini kullan</button>`}
            <details><summary>Başlangıç kısayolları</summary>
            ${edited.mobileUi.quickActions.map((qa,i)=>html`<div key=${i} class="aps-shortcut">
              ${["label","command"].map((k)=>html`<label key=${k}>${i+1}. ${k==="label"?"Başlık":"Komut"}
                <input required aria-label=${(i+1)+". "+(k==="label"?"Başlık":"Komut")} maxlength=${k==="label"?36:180} value=${qa[k]} onInput=${(e)=>change("quickActions",edited.mobileUi.quickActions.map((item,j)=>i===j?{...item,[k]:e.target.value}:item))}/></label>`)}
            </div>`)}</details>
            <button type="submit" class="fs-btn primary" disabled=${!!busy || !Object.keys(changes).length || edited.name.trim().length<2}>Değişiklikleri kaydet</button>
          </form>

          <div class="aps-card" data-sec="gorunum">
            <div class="aps-card-head">
              <h3>Canlı 3B atmosfer</h3>
              <span class="fs-badge info">${(catalog?.atmospheres || []).find((x) => x.id === edited.atmosphere)?.name || "Aurora"}</span>
            </div>
            <div class="aps-atmo-grid" role="group" aria-label="Canlı 3B atmosfer seçimi">
              ${(catalog?.atmospheres?.length ? catalog.atmospheres : [
                { id: "aurora", name: "Aurora", tagline: "Kuzey ışığı derinliği", accent: "#38bdf8" },
                { id: "safir", name: "Safir", tagline: "Kurumsal odak", accent: "#2563eb" },
                { id: "amber", name: "Amber", tagline: "Sıcak enerji", accent: "#f59e0b" },
                { id: "minimal", name: "Minimal", tagline: "Dingin yüzey", accent: "#94a3b8" },
              ]).map((at) => {
                const isOn = edited.atmosphere === at.id;
                return html`<button type="button" key=${at.id} class=${"aps-atmo-btn" + (isOn ? " is-active" : "")} aria-pressed=${isOn} disabled=${!!busy} onClick=${() => saveAtmosphere(at.id)}>
                  <i style=${{ background: at.accent }} aria-hidden="true"></i>
                  <b>${at.name}</b>
                  <small>${at.tagline || ""}</small>
                </button>`;
              })}
            </div>
          </div>

          <div class="aps-card" data-sec="gorunum">
            <div class="aps-card-head">
              <h3>Asistan şablonu</h3>
              <span class="fs-badge ok">Aktif: ${ui.templateName}</span>
            </div>
            <div class="aps-tpl-grid">
              ${tpls.map((tpl) => {
                const isSel = ui.templateId === tpl.id;
                const isRec = recommendedId === tpl.id;
                const tplPal = resolvePaletteClient(tpl.colorPalette, tpl, catalog);
                return html`<button type="button" key=${tpl.id} class=${"aps-tpl-card" + (isSel ? " is-selected" : "")} disabled=${!!busy} onClick=${() => patchMobileUi({ templateId: tpl.id }, "tpl-" + tpl.id)}>
                  <div class="aps-tpl-wire" data-wire=${tpl.id} style=${{ "--w-a1": tplPal.accent, "--w-a2": tplPal.accent2, "--w-a3": tplPal.accent3 }}>
                    <span class="aps-tpl-wire-orb" aria-hidden="true"></span>
                    <div class="aps-tpl-wire-bars"><span></span><span></span></div>
                  </div>
                  <div class="aps-tpl-title-row">
                    <b>${tpl.name}</b>
                    ${isSel ? html`<span class="fs-badge ok">Seçili</span>` : isRec ? html`<span class="fs-badge info">Önerilen</span>` : ""}
                  </div>
                  <p class="aps-tpl-desc">${tpl.tagline}</p>
                </button>`;
              })}
            </div>
          </div>

          ${phoneThemesAll.length > 0 && html`<div class="aps-card" data-sec="gorunum">
            <div class="aps-card-head">
              <h3>Etkileşimli telefon temaları (${phoneThemesAll.length})</h3>
              <span class="fs-badge info">${curPhoneTheme === 0 ? "Standart" : (phoneThemesAll[curPhoneTheme - 1]?.name || ("Tema #" + curPhoneTheme))}</span>
            </div>
            <label class="aps-ptheme-search">Tema ara
              <input type="search" aria-label="Tema ara" value=${themeQuery} placeholder="Örn. Kasa, Depo, Yörünge…" onInput=${(e) => setThemeQuery(e.target.value)}/>
            </label>
            <div class="aps-ptheme-grid" role="group" aria-label="Etkileşimli telefon teması seçimi">
              <button type="button" class=${"aps-ptheme-btn" + (curPhoneTheme === 0 ? " is-active" : "")} aria-pressed=${curPhoneTheme === 0} disabled=${!!busy} onClick=${() => savePhoneTheme(0)}>
                <i style=${{ background: "linear-gradient(135deg,#0f172a,#38bdf8)" }} aria-hidden="true"></i>
                <span>Standart</span>
              </button>
              ${filteredPhoneThemes.slice(0, 18).map((pt) => html`<button type="button" key=${pt.id} class=${"aps-ptheme-btn" + (curPhoneTheme === pt.id ? " is-active" : "")} aria-pressed=${curPhoneTheme === pt.id} disabled=${!!busy} onClick=${() => savePhoneTheme(pt.id)}>
                <i style=${{ background: pt.bg, boxShadow: `inset 0 0 0 2px ${pt.accent}` }} aria-hidden="true"></i>
                <span>${pt.name}</span>
              </button>`)}
            </div>
          </div>`}

          <div class="aps-card" data-sec="gorunum">
            <div class="aps-card-head">
              <h3>Duvar kağıdı & telefon stili</h3>
              <span class="fs-badge info">${ui.wallpaperObj?.name || "Gece Mavisi & Sıcak Turuncu"}</span>
            </div>

            <div class="aps-wp-carousel" role="group" aria-label="Sağa sola kaydırılabilir duvar kağıtları">
              ${(catalog?.mobileWallpapers?.length ? catalog.mobileWallpapers : FALLBACK_MOBILE_WALLPAPERS).map((wp) => {
                const isOn = ui.wallpaper === wp.id;
                const isLight = ui.surfaceTheme === "light";
                return html`<button
                  type="button"
                  key=${wp.id}
                  class=${"aps-wp-card" + (isOn ? " is-active" : "")}
                  aria-pressed=${isOn}
                  disabled=${!!busy}
                  onClick=${() => patchMobileUi({ wallpaper: wp.id }, "wp-" + wp.id)}>
                  <div class=${"aps-wp-preview" + (isLight ? " is-light" : "")} style=${{ background: isLight ? (wp.lightPreviewBg || wp.previewGrad || wp.lightBg) : (wp.previewBg || wp.previewGrad || wp.darkBg) }}>
                    <span class="aps-wp-badge">${wp.badge || wp.mood || "Tema"}</span>
                    <span class="aps-wp-swatches" aria-hidden="true">
                      ${(wp.swatches || [wp.accent, wp.accent2]).slice(0, 3).map((hex, i) => html`<i key=${i} style=${{ background: hex }}></i>`)}
                    </span>
                  </div>
                  <b>${wp.name}</b>
                  <small>${wp.subtitle || wp.tagline || ""}</small>
                </button>`;
              })}
            </div>

            <div class="aps-seg" role="group" aria-label="Telefon arayüz stili">
              <button type="button" class=${"aps-seg-btn" + (ui.platformStyle !== "android" ? " is-active" : "")} onClick=${() => patchMobileUi({ platformStyle: "apple" })}>Apple iOS</button>
              <button type="button" class=${"aps-seg-btn" + (ui.platformStyle === "android" ? " is-active" : "")} onClick=${() => patchMobileUi({ platformStyle: "android" })}>Android Material 3</button>
            </div>
          </div>

          <div class="aps-card" data-sec="gorunum">
            <div class="aps-card-head">
              <h3>Renk ve görünüm</h3>
              <span class="fs-badge info">${ui.paletteObj?.name || "Canlı Palet"}</span>
            </div>

            <div class="aps-palette-grid" role="group" aria-label="Canlı renk paletleri">
              ${(catalog?.mobileColorPalettes?.length ? catalog.mobileColorPalettes : FALLBACK_COLOR_PALETTES).map((pal) => {
                const isOn = ui.colorPalette === pal.id;
                return html`<button
                  type="button"
                  key=${pal.id}
                  class=${"aps-pal-btn" + (isOn ? " is-active" : "")}
                  aria-pressed=${isOn}
                  disabled=${!!busy}
                  onClick=${() => patchMobileUi({ colorPalette: pal.id }, "pal-" + pal.id)}>
                  <span class="aps-pal-swatches" aria-hidden="true">
                    ${(pal.swatches || [pal.accent, pal.accent2, pal.accent3]).slice(0, 3).map((hex, i) => html`<i key=${i} style=${{ background: hex }}></i>`)}
                  </span>
                  <span class="aps-pal-name">${pal.name}</span>
                </button>`;
              })}
            </div>

            <div class="aps-toggle-grid">
              <div class="aps-seg" role="group" aria-label="Yüzey teması">
                <button type="button" class=${"aps-seg-btn" + (ui.surfaceTheme === "dark" ? " is-active" : "")} onClick=${() => patchMobileUi({ surfaceTheme: "dark" })}>Gece (Koyu)</button>
                <button type="button" class=${"aps-seg-btn" + (ui.surfaceTheme === "light" ? " is-active" : "")} onClick=${() => patchMobileUi({ surfaceTheme: "light" })}>Gündüz (Aydınlık)</button>
              </div>
              <div class="aps-seg" role="group" aria-label="Kart yoğunluğu">
                <button type="button" class=${"aps-seg-btn" + (ui.density === "ferah" ? " is-active" : "")} onClick=${() => patchMobileUi({ density: "ferah" })}>Ferah</button>
                <button type="button" class=${"aps-seg-btn" + (ui.density === "kompakt" ? " is-active" : "")} onClick=${() => patchMobileUi({ density: "kompakt" })}>Kompakt</button>
              </div>
            </div>

            <form class="aps-evolve-form" onSubmit=${submitEvolve}>
              <input aria-label="Telefon arayüzünü doğal dille geliştir" value=${evolveDraft} onInput=${(e) => setEvolveDraft(e.target.value)} placeholder="Örn: Gece mavisi ve sıcak turuncu duvar kağıdı yap…"/>
              <button type="submit" class="fs-btn primary" disabled=${busy === "evolve" || !evolveDraft.trim()}>Uygula</button>
            </form>

            <div class="aps-chip-row" aria-label="Hazır sesli tercihler">
              ${[
                "Gece mavisi turuncu duvar kağıdı yap",
                "Sağlık duvar kağıdı ve Android tarzı yap",
                "Mercan renk paleti yap",
                "Gündüz sade yap",
                "Hızlı Tahsilat düğmesi ekle"
              ].map((cmd) => html`<button type="button" key=${cmd} class="aps-chip" onClick=${() => patchMobileUi({ command: cmd }, "chip")}>${cmd}</button>`)}
            </div>
          </div>

          <div class="aps-card" data-sec="kurulum">
            <div class="aps-card-head">
              <h3>Kullanıma hazırlık kontrol listesi</h3>
              <span class=${"fs-badge " + (readiness?.score === 100 ? "ok" : "info")}>${readiness ? `%${readiness.score} (${readiness.readyCount}/${readiness.totalCount})` : "Ölçülüyor…"}</span>
            </div>
            ${readiness && html`
              <div class="aps-ready-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${readiness.score} aria-label="Kullanıma hazırlık yüzdesi">
                <div class="aps-ready-fill" style=${{ width: `${readiness.score}%` }}></div>
              </div>
              <div class="aps-ready-list">
                ${(readiness.items || []).map((it) => html`<div key=${it.id} class="aps-ready-row">
                  <div class="aps-ready-meta">
                    <b>${it.title}</b>
                    <small>${it.detail}</small>
                  </div>
                  ${it.ok
                    ? html`<span class="fs-badge ok">Hazır</span>`
                    : html`<button type="button" class="fs-btn sm" disabled=${busy === "test-all"} onClick=${() => jumpToReadinessItem(it)}>${it.action === "test_all" ? "Test Et" : "Tamamla"}</button>`}
                </div>`)}
              </div>
              <div class="aps-actions-row">
                <button type="button" class="fs-btn primary" disabled=${busy === "test-all" || !readiness.moduleCount} onClick=${runTestAll}>
                  <${Icon} n="check" s=${15}/> ${busy === "test-all" ? "Test ediliyor…" : "Tüm Modülleri Şimdi Test Et"}
                </button>
              </div>
            `}
          </div>

          <div class="aps-card" data-sec="kurulum">
            <div class="aps-card-head">
              <h3>Telefona kur</h3>
              <span class="fs-badge info">${agent.cloudActive === false ? "Bulut Duraklatıldı" : "7/24 Bulut Bağlı"}</span>
            </div>
            <p class="aps-autopilot-sub">Android için APK paketini indir. iPhone veya iPad’de ana ekran profilini kur.</p>

            <div class="aps-package-row">
              ${qrUrl && html`<div class="aps-qr-box"><img src=${qrUrl} alt="Telefon uygulama kurulum QR kodu"/></div>`}
              <div class="aps-pkg-stack">
                <div class="aps-actions-row">
                  ${pkgAndroid?.downloadUrl && html`<a
                    class="fs-btn primary"
                    href=${pkgAndroid.downloadUrl}
                    download=${pkgAndroid.filename || "kisisel-ajan.apk"}>
                    <${Icon} n="download" s=${15}/> Android Uygulamasını İndir (.apk)
                  </a>`}
                  ${pkgIos?.downloadUrl && html`<a
                    class="fs-btn primary"
                    href=${pkgIos.downloadUrl}
                    download=${pkgIos.filename || "kisisel-ajan-ios.mobileconfig"}>
                    <${Icon} n="phone" s=${15}/> iPhone / iPad Profili (.mobileconfig)
                  </a>`}
                  ${bundle?.standaloneAppUrl && html`<a
                    class="fs-btn"
                    href=${bundle.standaloneAppUrl}
                    target="_blank"
                    rel="noopener noreferrer">
                    <${Icon} n="external" s=${15}/> Tam Ekran Uygulamayı Aç
                  </a>`}
                  ${pkgStore?.downloadUrl && html`<a
                    class="fs-btn"
                    href=${pkgStore.downloadUrl}
                    download=${pkgStore.filename || "kisisel-ajan-capacitor.zip"}>
                    <${Icon} n="layers" s=${15}/> Mağaza Projesi (Capacitor .zip)
                  </a>`}
                  <button type="button" class="fs-btn" disabled=${busy === "revoke"} onClick=${revokeDevices}>
                    <${Icon} n="shield" s=${15}/> Cihaz Erişimini Yenile
                  </button>
                </div>

                <div class="aps-install-hints">
                  <div class="aps-install-hint">
                    <b>Android (APK)</b>
                    <span>İmzalı .apk dosyasını indirip yükle; mikrofon izni verip sesli kullan.</span>
                  </div>
                  <div class="aps-install-hint">
                    <b>iPhone / iPad (iOS)</b>
                    <span>Safari'de .mobileconfig indir › Ayarlar › İndirilen Profil'den ana ekrana ekle.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>

        <aside class="aps-phone-col" aria-label="Canlı Telefon Önizlemesi">
          <${MobilePhonePreview} key=${edited?.id}
            agent=${edited}
            catalog=${catalog}
            standalone=${false}
            onSpeak=${onSpeak}/>
        </aside>
      </section>`;
    }

    return { BeginnerAutopilotBar, MobilePhonePreview, PhoneAppStudio };
  };
})(window);
