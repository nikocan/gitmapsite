/* Gitmapp v9.20.0 — Görsel İletişim ve Rehberli Sunum Kiti
 * Tüm ekranlar, kartlar ve Stüdyo içi akışlar için:
 * - Özetleyici başlık + sade Türkçe açıklama + 3 adımlı görsel kullanım rehberi + vektör sahne
 * - Kart içi mini arayüz önizlemeleri (yazı yerine yazı + görsel iletişim)
 * - Dekoratif tüm SVG'lerde aria-hidden="true"
 */
(function (root) {
  "use strict";

  const SCENE_META = Object.freeze({
    "daily-ideas": { tone: "#60a5fa", tone2: "#a78bfa" },
    "git8-flow": { tone: "#34d399", tone2: "#60a5fa" },
    "agent-hub": { tone: "#a78bfa", tone2: "#34d399" },
    "oti-chat": { tone: "#60a5fa", tone2: "#22d3ee" },
    "studio-create": { tone: "#60a5fa", tone2: "#34d399" },
    "studio-preview": { tone: "#34d399", tone2: "#60a5fa" },
    "studio-design": { tone: "#a78bfa", tone2: "#fbbf24" },
    "action-center": { tone: "#fbbf24", tone2: "#34d399" },
    "projects-hub": { tone: "#60a5fa", tone2: "#a78bfa" }
  });

  const CARD_THEMES = Object.freeze({
    ticaret: { color: "#34d399", label: "E-Ticaret & Mağaza" },
    sosyal: { color: "#a78bfa", label: "Topluluk & Akış" },
    is: { color: "#60a5fa", label: "İş & Yönetim Paneli" },
    oyun: { color: "#fb7185", label: "Oyun & Etkileşim" },
    egitim: { color: "#fbbf24", label: "Eğitim & Kurs" },
    kesfet: { color: "#22d3ee", label: "Keşif & Harita" },
    medya: { color: "#f472b6", label: "Medya & İçerik" },
    arac: { color: "#60a5fa", label: "Üretkenlik Aracı" },
    app: { color: "#60a5fa", label: "Uygulama" },
    site: { color: "#34d399", label: "Web Sitesi" },
    game: { color: "#fb7185", label: "Oyun" },
    guvenlik: { color: "#fb7185", label: "Güvenlik Denetimi" },
    performans: { color: "#fbbf24", label: "Hız & İşletim" },
    gelistirme: { color: "#60a5fa", label: "Kod & Geliştirme" },
    bakim: { color: "#34d399", label: "Bakım & Sağlık" },
    olay: { color: "#f97316", label: "Olay Müdahale" },
    seo: { color: "#22d3ee", label: "SEO & Erişilebilirlik" },
    erp: { color: "#60a5fa", label: "ERP & Ofis Operasyonu" }
  });

  function factory({ React, html }) {
    function HeroScene({ scene = "studio-create" }) {
      switch (scene) {
        case "git8-flow":
          return html`<svg viewBox="0 0 360 176" fill="none" aria-hidden="true">
            <rect x="10" y="16" width="100" height="144" rx="16" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".16"/>
            <rect x="22" y="28" width="32" height="32" rx="10" fill="#60a5fa" fill-opacity=".22" stroke="#60a5fa" stroke-opacity=".5"/>
            <path d="M32 44l4 4 8-9" stroke="#60a5fa" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
            <rect x="22" y="72" width="70" height="9" rx="4.5" fill="currentColor" fill-opacity=".75"/>
            <rect x="22" y="88" width="54" height="6" rx="3" fill="currentColor" fill-opacity=".35"/>
            <rect x="22" y="108" width="76" height="18" rx="9" fill="#60a5fa" fill-opacity=".18"/>
            <rect x="30" y="114" width="44" height="6" rx="3" fill="#60a5fa"/>
            <rect x="22" y="132" width="76" height="16" rx="8" fill="currentColor" fill-opacity=".08"/>

            <path d="M112 88h22" stroke="#34d399" stroke-width="2.5" stroke-dasharray="4 4" stroke-linecap="round"/>
            <path d="M129 82l7 6-7 6" stroke="#34d399" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>

            <rect x="138" y="34" width="84" height="108" rx="16" fill="#34d399" fill-opacity=".12" stroke="#34d399" stroke-opacity=".46"/>
            <circle cx="180" cy="68" r="18" fill="#34d399" fill-opacity=".22" stroke="#34d399" stroke-opacity=".6"/>
            <path d="M172 68h16M180 60v16" stroke="#34d399" stroke-width="2.4" stroke-linecap="round"/>
            <rect x="152" y="96" width="56" height="8" rx="4" fill="currentColor" fill-opacity=".8"/>
            <rect x="158" y="112" width="44" height="16" rx="8" fill="#34d399" fill-opacity=".25"/>
            <circle cx="192" cy="120" r="5" fill="#34d399"/>

            <path d="M224 88h22" stroke="#60a5fa" stroke-width="2.5" stroke-dasharray="4 4" stroke-linecap="round"/>
            <path d="M241 82l7 6-7 6" stroke="#60a5fa" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>

            <rect x="250" y="16" width="100" height="144" rx="16" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".16"/>
            <rect x="262" y="28" width="76" height="36" rx="11" fill="#34d399" fill-opacity=".16" stroke="#34d399" stroke-opacity=".42"/>
            <circle cx="276" cy="46" r="7" fill="#34d399"/>
            <rect x="289" y="38" width="40" height="6" rx="3" fill="currentColor" fill-opacity=".8"/>
            <rect x="289" y="49" width="30" height="5" rx="2.5" fill="currentColor" fill-opacity=".42"/>
            <rect x="262" y="74" width="76" height="32" rx="10" fill="currentColor" fill-opacity=".08"/>
            <rect x="272" y="84" width="52" height="6" rx="3" fill="currentColor" fill-opacity=".5"/>
            <rect x="272" y="94" width="36" height="5" rx="2.5" fill="currentColor" fill-opacity=".28"/>
            <rect x="262" y="114" width="76" height="32" rx="10" fill="currentColor" fill-opacity=".06"/>
            <rect x="272" y="124" width="46" height="6" rx="3" fill="currentColor" fill-opacity=".45"/>
            <rect x="272" y="134" width="54" height="5" rx="2.5" fill="currentColor" fill-opacity=".25"/>
          </svg>`;

        case "agent-hub":
          return html`<svg viewBox="0 0 360 176" fill="none" aria-hidden="true">
            <rect x="12" y="14" width="212" height="148" rx="18" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".16"/>
            <rect x="26" y="28" width="38" height="38" rx="12" fill="#a78bfa" fill-opacity=".22" stroke="#a78bfa" stroke-opacity=".52"/>
            <circle cx="45" cy="44" r="7" stroke="#a78bfa" stroke-width="2.2"/>
            <path d="M35 58c2.2-4 6-6 10-6s7.8 2 10 6" stroke="#a78bfa" stroke-width="2.2" stroke-linecap="round"/>
            <rect x="74" y="33" width="90" height="9" rx="4.5" fill="currentColor" fill-opacity=".82"/>
            <rect x="74" y="49" width="64" height="6" rx="3" fill="currentColor" fill-opacity=".4"/>
            <circle cx="204" cy="38" r="6" fill="#34d399"/>

            <rect x="26" y="80" width="184" height="28" rx="10" fill="currentColor" fill-opacity=".07"/>
            <rect x="36" y="90" width="72" height="7" rx="3.5" fill="currentColor" fill-opacity=".45"/>
            <rect x="118" y="90" width="80" height="7" rx="3.5" fill="currentColor" fill-opacity=".14"/>
            <rect x="118" y="90" width="62" height="7" rx="3.5" fill="#34d399"/>

            <rect x="26" y="118" width="56" height="30" rx="10" fill="#60a5fa" fill-opacity=".16" stroke="#60a5fa" stroke-opacity=".35"/>
            <rect x="36" y="128" width="28" height="9" rx="4.5" fill="#60a5fa"/>
            <rect x="90" y="118" width="56" height="30" rx="10" fill="#34d399" fill-opacity=".15" stroke="#34d399" stroke-opacity=".35"/>
            <rect x="100" y="128" width="32" height="9" rx="4.5" fill="#34d399"/>
            <rect x="154" y="118" width="56" height="30" rx="10" fill="#fbbf24" fill-opacity=".15" stroke="#fbbf24" stroke-opacity=".35"/>
            <rect x="164" y="128" width="26" height="9" rx="4.5" fill="#fbbf24"/>

            <rect x="236" y="18" width="112" height="66" rx="15" fill="#34d399" fill-opacity=".12" stroke="#34d399" stroke-opacity=".38"/>
            <rect x="248" y="30" width="44" height="7" rx="3.5" fill="#34d399"/>
            <rect x="248" y="45" width="84" height="6" rx="3" fill="currentColor" fill-opacity=".55"/>
            <rect x="248" y="57" width="66" height="6" rx="3" fill="currentColor" fill-opacity=".32"/>
            <rect x="236" y="94" width="112" height="64" rx="15" fill="#60a5fa" fill-opacity=".12" stroke="#60a5fa" stroke-opacity=".38"/>
            <rect x="248" y="106" width="56" height="7" rx="3.5" fill="#60a5fa"/>
            <path d="M248 138l16-14 14 9 20-18 18 11 16-12" stroke="#60a5fa" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>`;

        case "daily-ideas":
          return html`<svg viewBox="0 0 360 176" fill="none" aria-hidden="true">
            <rect x="14" y="20" width="102" height="136" rx="16" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".15"/>
            <rect x="24" y="30" width="82" height="48" rx="10" fill="#a78bfa" fill-opacity=".2"/>
            <circle cx="44" cy="54" r="10" fill="#a78bfa"/>
            <rect x="60" y="46" width="36" height="6" rx="3" fill="currentColor" fill-opacity=".65"/>
            <rect x="60" y="57" width="26" height="5" rx="2.5" fill="currentColor" fill-opacity=".35"/>
            <rect x="24" y="90" width="68" height="8" rx="4" fill="currentColor" fill-opacity=".75"/>
            <rect x="24" y="105" width="80" height="5" rx="2.5" fill="currentColor" fill-opacity=".35"/>
            <rect x="24" y="128" width="58" height="18" rx="9" fill="#a78bfa" fill-opacity=".24"/>

            <rect x="128" y="10" width="106" height="156" rx="18" fill="#60a5fa" fill-opacity=".12" stroke="#60a5fa" stroke-opacity=".48"/>
            <rect x="140" y="22" width="82" height="58" rx="12" fill="#60a5fa" fill-opacity=".22"/>
            <path d="M152 64l14-18 14 10 16-22 14 16" stroke="#60a5fa" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
            <rect x="140" y="92" width="74" height="9" rx="4.5" fill="currentColor" fill-opacity=".86"/>
            <rect x="140" y="108" width="82" height="6" rx="3" fill="currentColor" fill-opacity=".42"/>
            <rect x="140" y="120" width="62" height="6" rx="3" fill="currentColor" fill-opacity=".28"/>
            <rect x="140" y="136" width="82" height="20" rx="10" fill="#34d399"/>
            <rect x="158" y="143" width="46" height="6" rx="3" fill="#0d1b16"/>

            <rect x="246" y="20" width="100" height="136" rx="16" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".15"/>
            <rect x="256" y="30" width="80" height="48" rx="10" fill="#34d399" fill-opacity=".18"/>
            <rect x="266" y="42" width="24" height="24" rx="7" fill="#34d399"/>
            <rect x="296" y="46" width="30" height="6" rx="3" fill="currentColor" fill-opacity=".6"/>
            <rect x="296" y="57" width="22" height="5" rx="2.5" fill="currentColor" fill-opacity=".35"/>
            <rect x="256" y="90" width="66" height="8" rx="4" fill="currentColor" fill-opacity=".72"/>
            <rect x="256" y="105" width="76" height="5" rx="2.5" fill="currentColor" fill-opacity=".35"/>
            <rect x="256" y="128" width="62" height="18" rx="9" fill="#34d399" fill-opacity=".22"/>
          </svg>`;

        case "studio-preview":
          return html`<svg viewBox="0 0 360 144" fill="none" aria-hidden="true">
            <rect x="12" y="10" width="232" height="124" rx="14" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".18"/>
            <circle cx="28" cy="24" r="4" fill="#fb7185"/>
            <circle cx="40" cy="24" r="4" fill="#fbbf24"/>
            <circle cx="52" cy="24" r="4" fill="#34d399"/>
            <rect x="70" y="19" width="120" height="10" rx="5" fill="currentColor" fill-opacity=".1"/>
            <rect x="26" y="42" width="112" height="38" rx="10" fill="#60a5fa" fill-opacity=".2" stroke="#60a5fa" stroke-opacity=".45"/>
            <rect x="36" y="52" width="62" height="7" rx="3.5" fill="currentColor" fill-opacity=".82"/>
            <rect x="36" y="64" width="44" height="6" rx="3" fill="#60a5fa"/>
            <rect x="146" y="42" width="84" height="38" rx="10" fill="#34d399" fill-opacity=".18"/>
            <rect x="26" y="88" width="64" height="34" rx="9" fill="currentColor" fill-opacity=".08"/>
            <rect x="98" y="88" width="64" height="34" rx="9" fill="currentColor" fill-opacity=".08"/>
            <rect x="170" y="88" width="60" height="34" rx="9" fill="#a78bfa" fill-opacity=".18"/>

            <rect x="260" y="18" width="86" height="116" rx="16" fill="currentColor" fill-opacity=".07" stroke="#34d399" stroke-opacity=".45"/>
            <rect x="290" y="26" width="26" height="4" rx="2" fill="currentColor" fill-opacity=".28"/>
            <rect x="272" y="40" width="62" height="34" rx="9" fill="#34d399" fill-opacity=".22"/>
            <rect x="272" y="82" width="62" height="14" rx="6" fill="currentColor" fill-opacity=".12"/>
            <rect x="272" y="102" width="62" height="20" rx="8" fill="#60a5fa" fill-opacity=".25"/>
          </svg>`;

        case "studio-design":
          return html`<svg viewBox="0 0 360 144" fill="none" aria-hidden="true">
            <rect x="12" y="12" width="214" height="120" rx="15" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".18"/>
            <rect x="28" y="28" width="182" height="46" rx="11" fill="#a78bfa" fill-opacity=".16" stroke="#a78bfa" stroke-dasharray="5 4" stroke-width="1.6"/>
            <circle cx="28" cy="28" r="4" fill="#a78bfa"/>
            <circle cx="210" cy="28" r="4" fill="#a78bfa"/>
            <circle cx="28" cy="74" r="4" fill="#a78bfa"/>
            <circle cx="210" cy="74" r="4" fill="#a78bfa"/>
            <rect x="42" y="42" width="96" height="9" rx="4.5" fill="currentColor" fill-opacity=".85"/>
            <rect x="42" y="57" width="64" height="6" rx="3" fill="currentColor" fill-opacity=".4"/>
            <rect x="28" y="84" width="86" height="34" rx="9" fill="currentColor" fill-opacity=".08"/>
            <rect x="124" y="84" width="86" height="34" rx="9" fill="#fbbf24" fill-opacity=".18"/>

            <rect x="240" y="12" width="108" height="120" rx="15" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".18"/>
            <rect x="254" y="24" width="54" height="7" rx="3.5" fill="currentColor" fill-opacity=".65"/>
            <circle cx="264" cy="48" r="9" fill="#60a5fa"/>
            <circle cx="288" cy="48" r="9" fill="#34d399"/>
            <circle cx="312" cy="48" r="9" fill="#a78bfa"/>
            <circle cx="334" cy="48" r="9" fill="#fbbf24"/>
            <rect x="254" y="70" width="80" height="8" rx="4" fill="currentColor" fill-opacity=".14"/>
            <rect x="254" y="70" width="52" height="8" rx="4" fill="#a78bfa"/>
            <rect x="254" y="90" width="80" height="8" rx="4" fill="currentColor" fill-opacity=".14"/>
            <rect x="254" y="90" width="64" height="8" rx="4" fill="#34d399"/>
            <rect x="254" y="108" width="80" height="14" rx="7" fill="#60a5fa" fill-opacity=".28"/>
          </svg>`;

        case "action-center":
          return html`<svg viewBox="0 0 360 176" fill="none" aria-hidden="true">
            <rect x="16" y="16" width="328" height="44" rx="14" fill="#34d399" fill-opacity=".14" stroke="#34d399" stroke-opacity=".42"/>
            <circle cx="42" cy="38" r="11" fill="#34d399"/>
            <path d="M37 38l3.5 3.5L47 35" stroke="#0d1b16" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            <rect x="64" y="29" width="128" height="8" rx="4" fill="currentColor" fill-opacity=".84"/>
            <rect x="64" y="42" width="164" height="6" rx="3" fill="currentColor" fill-opacity=".42"/>
            <rect x="274" y="27" width="56" height="22" rx="11" fill="#34d399" fill-opacity=".26"/>

            <rect x="16" y="68" width="328" height="44" rx="14" fill="#fbbf24" fill-opacity=".12" stroke="#fbbf24" stroke-opacity=".4"/>
            <circle cx="42" cy="90" r="11" fill="#fbbf24"/>
            <rect x="64" y="81" width="144" height="8" rx="4" fill="currentColor" fill-opacity=".8"/>
            <rect x="64" y="94" width="182" height="6" rx="3" fill="currentColor" fill-opacity=".4"/>
            <rect x="274" y="79" width="56" height="22" rx="11" fill="#fbbf24" fill-opacity=".24"/>

            <rect x="16" y="120" width="328" height="40" rx="14" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".16"/>
            <circle cx="42" cy="140" r="10" fill="#60a5fa"/>
            <rect x="64" y="132" width="118" height="7" rx="3.5" fill="currentColor" fill-opacity=".7"/>
            <rect x="64" y="144" width="150" height="5" rx="2.5" fill="currentColor" fill-opacity=".35"/>
            <rect x="274" y="130" width="56" height="20" rx="10" fill="#60a5fa" fill-opacity=".22"/>
          </svg>`;

        case "projects-hub":
          return html`<svg viewBox="0 0 360 176" fill="none" aria-hidden="true">
            <rect x="12" y="18" width="106" height="140" rx="16" fill="#60a5fa" fill-opacity=".12" stroke="#60a5fa" stroke-opacity=".4"/>
            <rect x="24" y="30" width="82" height="58" rx="10" fill="#60a5fa" fill-opacity=".22"/>
            <rect x="34" y="42" width="42" height="7" rx="3.5" fill="currentColor" fill-opacity=".8"/>
            <rect x="34" y="55" width="60" height="20" rx="6" fill="currentColor" fill-opacity=".16"/>
            <rect x="24" y="100" width="70" height="8" rx="4" fill="currentColor" fill-opacity=".8"/>
            <rect x="24" y="114" width="52" height="6" rx="3" fill="currentColor" fill-opacity=".4"/>
            <rect x="24" y="132" width="48" height="16" rx="8" fill="#34d399" fill-opacity=".28"/>

            <rect x="128" y="18" width="106" height="140" rx="16" fill="#a78bfa" fill-opacity=".12" stroke="#a78bfa" stroke-opacity=".4"/>
            <rect x="140" y="30" width="82" height="58" rx="10" fill="#a78bfa" fill-opacity=".22"/>
            <circle cx="162" cy="59" r="14" fill="#a78bfa"/>
            <rect x="182" y="48" width="30" height="7" rx="3.5" fill="currentColor" fill-opacity=".75"/>
            <rect x="182" y="61" width="24" height="6" rx="3" fill="currentColor" fill-opacity=".4"/>
            <rect x="140" y="100" width="76" height="8" rx="4" fill="currentColor" fill-opacity=".8"/>
            <rect x="140" y="114" width="58" height="6" rx="3" fill="currentColor" fill-opacity=".4"/>
            <rect x="140" y="132" width="54" height="16" rx="8" fill="#a78bfa" fill-opacity=".28"/>

            <rect x="244" y="18" width="104" height="140" rx="16" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".22" stroke-dasharray="5 4"/>
            <circle cx="296" cy="76" r="20" fill="#34d399" fill-opacity=".18" stroke="#34d399" stroke-opacity=".5"/>
            <path d="M288 76h16M296 68v16" stroke="#34d399" stroke-width="2.6" stroke-linecap="round"/>
            <rect x="266" y="110" width="60" height="8" rx="4" fill="currentColor" fill-opacity=".72"/>
            <rect x="274" y="124" width="44" height="6" rx="3" fill="currentColor" fill-opacity=".38"/>
          </svg>`;

        default:
          return html`<svg viewBox="0 0 360 176" fill="none" aria-hidden="true">
            <rect x="14" y="16" width="150" height="144" rx="16" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".18"/>
            <rect x="28" y="30" width="90" height="9" rx="4.5" fill="currentColor" fill-opacity=".8"/>
            <rect x="28" y="47" width="118" height="24" rx="10" fill="#60a5fa" fill-opacity=".18"/>
            <rect x="28" y="80" width="118" height="36" rx="10" fill="currentColor" fill-opacity=".08"/>
            <rect x="28" y="126" width="74" height="20" rx="10" fill="#34d399"/>
            <rect x="178" y="16" width="168" height="144" rx="16" fill="#60a5fa" fill-opacity=".1" stroke="#60a5fa" stroke-opacity=".4"/>
            <rect x="192" y="30" width="140" height="58" rx="11" fill="#60a5fa" fill-opacity=".2"/>
            <path d="M206 72l22-22 20 14 26-24 24 18 20-16" stroke="#34d399" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
            <rect x="192" y="98" width="66" height="48" rx="10" fill="currentColor" fill-opacity=".08"/>
            <rect x="266" y="98" width="66" height="48" rx="10" fill="#a78bfa" fill-opacity=".2"/>
          </svg>`;
      }
    }

    function CardVisual({ kind = "arac", color, tag }) {
      const meta = CARD_THEMES[kind] || CARD_THEMES.arac;
      const c = /^#[0-9a-f]{6}$/i.test(color || "") ? color : meta.color;
      const label = tag || meta.label;
      let art;
      if (kind === "ticaret") {
        art = html`<svg viewBox="0 0 240 104" fill="none" aria-hidden="true">
          <rect x="10" y="14" width="66" height="76" rx="11" fill=${c} fill-opacity=".22" stroke=${c} stroke-opacity=".42"/>
          <rect x="20" y="24" width="46" height="32" rx="7" fill="currentColor" fill-opacity=".16"/>
          <rect x="20" y="64" width="38" height="6" rx="3" fill="currentColor" fill-opacity=".75"/>
          <rect x="20" y="74" width="24" height="6" rx="3" fill=${c}/>
          <rect x="86" y="14" width="66" height="76" rx="11" fill="currentColor" fill-opacity=".07" stroke="currentColor" stroke-opacity=".15"/>
          <rect x="96" y="24" width="46" height="32" rx="7" fill=${c} fill-opacity=".18"/>
          <rect x="96" y="64" width="40" height="6" rx="3" fill="currentColor" fill-opacity=".68"/>
          <rect x="96" y="74" width="28" height="6" rx="3" fill="currentColor" fill-opacity=".35"/>
          <rect x="162" y="14" width="68" height="76" rx="11" fill="currentColor" fill-opacity=".07" stroke="currentColor" stroke-opacity=".15"/>
          <circle cx="196" cy="40" r="14" fill=${c} fill-opacity=".26"/>
          <rect x="174" y="64" width="44" height="16" rx="8" fill=${c}/>
        </svg>`;
      } else if (kind === "sosyal") {
        art = html`<svg viewBox="0 0 240 104" fill="none" aria-hidden="true">
          <rect x="12" y="14" width="216" height="34" rx="12" fill="currentColor" fill-opacity=".08" stroke="currentColor" stroke-opacity=".15"/>
          <circle cx="32" cy="31" r="10" fill=${c}/>
          <rect x="50" y="23" width="76" height="6" rx="3" fill="currentColor" fill-opacity=".8"/>
          <rect x="50" y="34" width="112" height="5" rx="2.5" fill="currentColor" fill-opacity=".4"/>
          <rect x="12" y="56" width="216" height="34" rx="12" fill=${c} fill-opacity=".14" stroke=${c} stroke-opacity=".38"/>
          <circle cx="32" cy="73" r="10" fill="#34d399"/>
          <rect x="50" y="65" width="94" height="6" rx="3" fill="currentColor" fill-opacity=".8"/>
          <rect x="50" y="76" width="84" height="5" rx="2.5" fill="currentColor" fill-opacity=".42"/>
          <rect x="178" y="65" width="38" height="16" rx="8" fill=${c}/>
        </svg>`;
      } else if (kind === "oyun" || kind === "game") {
        art = html`<svg viewBox="0 0 240 104" fill="none" aria-hidden="true">
          <rect x="12" y="12" width="216" height="80" rx="14" fill="currentColor" fill-opacity=".07" stroke=${c} stroke-opacity=".38"/>
          <rect x="26" y="24" width="42" height="12" rx="6" fill=${c} fill-opacity=".35"/>
          <rect x="74" y="24" width="42" height="12" rx="6" fill="#60a5fa" fill-opacity=".35"/>
          <rect x="122" y="24" width="42" height="12" rx="6" fill="#fbbf24" fill-opacity=".35"/>
          <rect x="170" y="24" width="44" height="12" rx="6" fill="#34d399" fill-opacity=".35"/>
          <circle cx="118" cy="58" r="8" fill=${c}/>
          <circle cx="152" cy="48" r="5" fill="#22d3ee"/>
          <rect x="86" y="74" width="68" height="9" rx="4.5" fill=${c}/>
        </svg>`;
      } else if (kind === "guvenlik" || kind === "olay") {
        art = html`<svg viewBox="0 0 240 104" fill="none" aria-hidden="true">
          <path d="M56 20l30 11v21c0 19-12 31-30 37-18-6-30-18-30-37V31l30-11z" fill=${c} fill-opacity=".22" stroke=${c} stroke-width="2"/>
          <path d="M46 54l7 7 15-16" stroke=${c} stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="104" y="24" width="120" height="16" rx="8" fill="currentColor" fill-opacity=".09"/>
          <rect x="114" y="29" width="68" height="6" rx="3" fill="currentColor" fill-opacity=".75"/>
          <rect x="104" y="48" width="120" height="16" rx="8" fill=${c} fill-opacity=".15"/>
          <rect x="114" y="53" width="84" height="6" rx="3" fill=${c}/>
          <rect x="104" y="72" width="90" height="14" rx="7" fill="#34d399" fill-opacity=".22"/>
        </svg>`;
      } else if (kind === "performans" || kind === "seo" || kind === "kesfet") {
        art = html`<svg viewBox="0 0 240 104" fill="none" aria-hidden="true">
          <rect x="12" y="14" width="216" height="76" rx="12" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".14"/>
          <path d="M28 74l32-24 28 12 36-32 32 16 48-24" stroke=${c} stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="124" cy="30" r="6" fill=${c}/>
          <circle cx="204" cy="22" r="6" fill="#34d399"/>
          <rect x="28" y="24" width="48" height="14" rx="7" fill=${c} fill-opacity=".22"/>
        </svg>`;
      } else if (kind === "site") {
        art = html`<svg viewBox="0 0 240 104" fill="none" aria-hidden="true">
          <rect x="12" y="12" width="216" height="80" rx="12" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".16"/>
          <rect x="24" y="22" width="102" height="32" rx="8" fill=${c} fill-opacity=".22"/>
          <rect x="34" y="30" width="64" height="6" rx="3" fill="currentColor" fill-opacity=".8"/>
          <rect x="34" y="41" width="42" height="5" rx="2.5" fill=${c}/>
          <rect x="134" y="22" width="82" height="60" rx="9" fill=${c} fill-opacity=".16" stroke=${c} stroke-opacity=".35"/>
          <rect x="24" y="62" width="47" height="20" rx="6" fill="currentColor" fill-opacity=".1"/>
          <rect x="79" y="62" width="47" height="20" rx="6" fill="currentColor" fill-opacity=".1"/>
        </svg>`;
      } else if (kind === "egitim" || kind === "medya") {
        art = html`<svg viewBox="0 0 240 104" fill="none" aria-hidden="true">
          <rect x="12" y="14" width="128" height="76" rx="12" fill=${c} fill-opacity=".18" stroke=${c} stroke-opacity=".4"/>
          <circle cx="76" cy="52" r="18" fill=${c} fill-opacity=".3"/>
          <path d="M71 44l14 8-14 8V44z" fill="currentColor"/>
          <rect x="150" y="18" width="76" height="18" rx="8" fill="currentColor" fill-opacity=".1"/>
          <rect x="150" y="43" width="76" height="18" rx="8" fill="currentColor" fill-opacity=".08"/>
          <rect x="150" y="68" width="58" height="18" rx="8" fill=${c} fill-opacity=".25"/>
        </svg>`;
      } else {
        /* is / erp / gelistirme / bakim / app / arac — dashboard + workflow card */
        art = html`<svg viewBox="0 0 240 104" fill="none" aria-hidden="true">
          <rect x="12" y="14" width="62" height="76" rx="11" fill="currentColor" fill-opacity=".08" stroke="currentColor" stroke-opacity=".14"/>
          <rect x="22" y="26" width="42" height="7" rx="3.5" fill=${c}/>
          <rect x="22" y="42" width="36" height="6" rx="3" fill="currentColor" fill-opacity=".4"/>
          <rect x="22" y="55" width="40" height="6" rx="3" fill="currentColor" fill-opacity=".32"/>
          <rect x="22" y="68" width="30" height="6" rx="3" fill="currentColor" fill-opacity=".26"/>
          <rect x="84" y="14" width="68" height="34" rx="10" fill=${c} fill-opacity=".2" stroke=${c} stroke-opacity=".4"/>
          <rect x="94" y="26" width="34" height="9" rx="4.5" fill=${c}/>
          <rect x="160" y="14" width="68" height="34" rx="10" fill="#34d399" fill-opacity=".18" stroke="#34d399" stroke-opacity=".36"/>
          <rect x="170" y="26" width="38" height="9" rx="4.5" fill="#34d399"/>
          <rect x="84" y="56" width="144" height="34" rx="10" fill="currentColor" fill-opacity=".07" stroke="currentColor" stroke-opacity=".14"/>
          <rect x="96" y="67" width="84" height="6" rx="3" fill="currentColor" fill-opacity=".6"/>
          <rect x="96" y="77" width="112" height="5" rx="2.5" fill="currentColor" fill-opacity=".28"/>
        </svg>`;
      }
      return html`<div class="gm-vcard-stage" style=${{ "--card-c": c }}>
        ${label && html`<span class="gm-vcard-stage-tag">${label}</span>`}
        ${art}
      </div>`;
    }

    function MiniGlyph({ kind = "app", color = "#60a5fa" }) {
      if (kind === "build") {
        return html`<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="6" y="8" width="36" height="32" rx="8" fill=${color} fill-opacity=".18" stroke=${color} stroke-opacity=".55" stroke-width="1.5"/>
          <rect x="12" y="15" width="16" height="10" rx="3" fill=${color}/>
          <rect x="31" y="15" width="7" height="18" rx="3" fill="currentColor" fill-opacity=".3"/>
          <rect x="12" y="28" width="16" height="5" rx="2.5" fill="currentColor" fill-opacity=".5"/>
        </svg>`;
      }
      if (kind === "review") {
        return html`<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="22" cy="22" r="11" fill=${color} fill-opacity=".18" stroke=${color} stroke-width="2"/>
          <path d="M18 22l3 3 6-6" stroke=${color} stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M31 31l8 8" stroke=${color} stroke-width="2.6" stroke-linecap="round"/>
        </svg>`;
      }
      if (kind === "auto") {
        return html`<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="6" y="16" width="13" height="16" rx="4" fill=${color} fill-opacity=".24" stroke=${color} stroke-width="1.6"/>
          <path d="M21 24h6m-2-3l3 3-3 3" stroke=${color} stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="29" y="16" width="13" height="16" rx="4" fill="#34d399" fill-opacity=".24" stroke="#34d399" stroke-width="1.6"/>
        </svg>`;
      }
      return html`<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <circle cx="24" cy="24" r="14" fill=${color} fill-opacity=".16" stroke=${color} stroke-opacity=".55" stroke-width="1.6"/>
        <path d="M24 14l2.8 6.8L34 24l-7.2 3.2L24 34l-2.8-6.8L14 24l7.2-3.2L24 14z" fill=${color}/>
      </svg>`;
    }

    function VisualPageHero({
      eyebrow,
      title,
      description,
      scene = "studio-create",
      steps = [],
      legend = [],
      actions = null,
      headingTag = "h1",
      className = ""
    }) {
      const tones = SCENE_META[scene] || SCENE_META["studio-create"];
      const Heading = headingTag;
      return html`<header
        class=${"gm-vhero" + (className ? " " + className : "")}
        style=${{ "--vg-tone": tones.tone, "--vg-tone-2": tones.tone2 }}
      >
        <div class="gm-vhero-grid">
          <div class="gm-vhero-copy">
            ${eyebrow && html`<span class="gm-vhero-eyebrow"><i aria-hidden="true"></i><span>${eyebrow}</span></span>`}
            <${Heading} class="gm-vhero-title">${title}</${Heading}>
            ${description && html`<p class="gm-vhero-desc">${description}</p>`}
            ${actions && html`<div class="gm-vhero-actions">${actions}</div>`}
          </div>
        </div>
        ${steps.length > 0 && html`<details class="gm-vhero-howto">
          <summary>Nasıl kullanılır?</summary>
          <ol class="gm-vsteps" aria-label="Nasıl kullanılır?">
            ${steps.map((s, i) => html`<li key=${s.title || i} class="gm-vstep">
              <span class="gm-vstep-num" aria-hidden="true">${i + 1}</span>
              <div><strong>${s.title}</strong><small>${s.desc}</small></div>
            </li>`)}
          </ol>
        </details>`}
        ${legend.length > 0 && html`<div class="gm-vlegend" aria-label="Bilgi açıklamaları">
          ${legend.map((item, i) => html`<span key=${item.label || i} class="gm-vlegend-item">
            <i class="gm-vlegend-dot" style=${{ "--dot": item.color || tones.tone }} aria-hidden="true"></i>
            <span><b>${item.label}:</b> ${item.text}</span>
          </span>`)}
        </div>`}
      </header>`;
    }

    function StudioFlowGuide({ compact = false }) {
      const steps = [
        { k: "build", c: "#60a5fa", t: "1. Ne istediğini anlat", d: "Tek cümle yaz ya da görsel bir başlangıç kartı seç." },
        { k: "review", c: "#34d399", t: "2. Canlı önizle & düzenle", d: "Sağ sahnede sonucu gör; metne veya öğeye dokunup değiştir." },
        { k: "auto", c: "#a78bfa", t: "3. Onayla & yayına al", d: "Değişiklikler ayrı dalda test edilir; canlıya çıkış senin onayında." }
      ];
      return html`<div class=${"gm-studio-flow-guide" + (compact ? " is-compact" : "")} role="region" aria-label="Stüdyo nasıl çalışır?">
        ${steps.map((s) => html`<div key=${s.t} class="gm-studio-flow-step" style=${{ "--step-c": s.c }}>
          <span class="gm-studio-flow-step-art"><${MiniGlyph} kind=${s.k} color=${s.c}/></span>
          <div><strong>${s.t}</strong><small>${s.d}</small></div>
        </div>`)}
      </div>`;
    }

    return {
      VisualPageHero,
      HeroScene,
      CardVisual,
      MiniGlyph,
      StudioFlowGuide,
      CARD_THEMES
    };
  }

  root.GitmappVisualGuide = factory;
})(typeof window === "undefined" ? globalThis : window);
