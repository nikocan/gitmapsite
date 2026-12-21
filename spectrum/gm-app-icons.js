/* Gitmapp v9.63.0 — Uygulama simge seti (Apple tarzı)
   Nerede: sol menüdeki modüller (Genel bakış, Projeler, Stüdyo, …) ve Oti.
   Ne yapar: Her modüle iOS uygulama simgesi gibi yumuşak köşeli (squircle) degrade zemin + beyaz, ince çizgili sembol üretir.
   Renkler Gitmapp'in koyu erik/gül arka planıyla uyumludur; tonlar birbirinden ayrılır ama bağırmaz.
   Testler: server/oti-dock.test.mjs (her modülün simgesi var, SVG geçerli). */
(function (global) {
  "use strict";

  // [üst renk, alt renk]
  const TONES = {
    genel: ["#5AA9FF", "#2F5BEA"],
    projeler: ["#8C8CFF", "#4B3FD8"],
    studyo: ["#FF6FA5", "#C2257A"],
    saha: ["#4BE0A0", "#119A6A"],
    sahamerkez: ["#3FD7D7", "#137E9C"],
    ajanlar: ["#C38BFF", "#7A35E0"],
    git8: ["#FFB25C", "#E2582B"],
    yonetim: ["#F7DE5A", "#D69A12"],
    raporlar: ["#FF8A8A", "#D63A5A"],
    ozel: ["#A9A3B5", "#5D566B"],
    oti: ["#FF8DC0", "#8E3BEF"]
  };

  // 24×24 sembol çizimleri (beyaz, yuvarlak uçlu). SF Symbols yalınlığında; mevcut Gitmapp ikonlarına yakın.
  const GLYPHS = {
    genel: '<path d="M4.5 10.6 12 4.5l7.5 6.1V19a1 1 0 0 1-1 1h-4v-5.2h-5V20h-4a1 1 0 0 1-1-1z"/>',
    projeler: '<path d="M3.5 7.2A1.7 1.7 0 0 1 5.2 5.5h4l1.8 2h7.8a1.7 1.7 0 0 1 1.7 1.7v8.6a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7z"/><path d="M3.5 10.5h17"/>',
    studyo: '<path d="M12 3.5c.5 3.8 1.8 5.4 5.6 6-3.8.6-5.1 2.2-5.6 6-.5-3.8-1.8-5.4-5.6-6 3.8-.6 5.1-2.2 5.6-6z"/><path d="M18.3 15.2c.2 1.5.8 2.1 2.2 2.3-1.4.2-2 .8-2.2 2.3-.2-1.5-.8-2.1-2.2-2.3 1.4-.2 2-.8 2.2-2.3z"/>',
    saha: '<path d="M12 20.5s6.2-5.4 6.2-10.3a6.2 6.2 0 0 0-12.4 0c0 4.9 6.2 10.3 6.2 10.3z"/><circle cx="12" cy="10.2" r="2.3"/>',
    sahamerkez: '<path d="M4.5 19.5h15"/><path d="M7 16v-4"/><path d="M11 16V8"/><path d="M15 16v-6"/><path d="M19 16V5.5"/>',
    ajanlar: '<rect x="5" y="8" width="14" height="10.5" rx="3.2"/><path d="M12 8V5"/><circle cx="12" cy="4.2" r="1"/><path d="M9.5 13h.01M14.5 13h.01" stroke-width="2.6"/><path d="M3 12.5v2M21 12.5v2"/>',
    git8: '<circle cx="7" cy="6" r="2"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="9" r="2"/><path d="M7 8v8"/><path d="M17 11c0 3-3 4-8.4 5.4"/>',
    yonetim: '<path d="M12 3.8 5.5 6.3v5.4c0 4.3 2.9 7 6.5 8.5 3.6-1.5 6.5-4.2 6.5-8.5V6.3z"/><path d="m9.2 12.2 2 2 3.8-4"/>',
    raporlar: '<path d="M7 3.8h6.8L18.5 8.5v10.2a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5V5.3A1.5 1.5 0 0 1 7 3.8z"/><path d="M13.5 3.8v5h5"/><path d="M8.8 13h6.4M8.8 16.5h4.4"/>',
    ozel: '<path d="M5 7.5h8M17 7.5h2"/><circle cx="15" cy="7.5" r="2"/><path d="M5 16.5h2M11 16.5h8"/><circle cx="9" cy="16.5" r="2"/>',
    oti: '<circle cx="12" cy="12" r="6.2"/><path d="M8.6 12.6c.9 1.5 2 2.2 3.4 2.2s2.5-.7 3.4-2.2"/><path d="M9.6 9.8h.01M14.4 9.8h.01" stroke-width="2.4"/>'
  };

  // Apple'ın simge eğrisine yakın, 100×100 kutuda sürekli eğrili kare (squircle)
  const SQUIRCLE = "M50 0C82 0 100 4 100 50S82 100 50 100 0 96 0 50 18 0 50 0Z";

  let uid = 0;
  function tile(id, size = 22, opts = {}) {
    const key = TONES[id] ? id : "ozel";
    const [top, bottom] = TONES[key];
    const g = "gmai" + (++uid);
    const glyph = GLYPHS[key];
    const sw = size <= 20 ? 2 : 1.75;
    const label = opts.label ? ` role="img" aria-label="${String(opts.label).replace(/"/g, "")}"` : ' aria-hidden="true" focusable="false"';
    return `<svg class="gm-app-icon" width="${size}" height="${size}" viewBox="0 0 100 100"${label}>` +
      `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>` +
      `<linearGradient id="${g}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>` +
      `<path d="${SQUIRCLE}" fill="url(#${g})"/>` +
      `<path d="${SQUIRCLE}" fill="url(#${g}h)"/>` +
      `<path d="${SQUIRCLE}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.5"/>` +
      `<g transform="translate(18 18) scale(2.666)" fill="none" stroke="#fff" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>` +
      `</svg>`;
  }

  global.GitmappAppIcons = { tile, TONES, GLYPHS, ids: Object.keys(TONES) };
  if (typeof module !== "undefined" && module.exports) module.exports = global.GitmappAppIcons;
})(typeof window !== "undefined" ? window : globalThis);
