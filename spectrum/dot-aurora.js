(function (root) {
  "use strict";

  const STATES = new Set(["idle", "starting", "listening", "thinking", "working", "speaking", "paused", "offline", "error", "navigating"]);
  const LABELS = Object.freeze({
    idle: "Hazırım", starting: "Ses bağlanıyor", listening: "Seni dinliyorum", thinking: "Düşünüyorum",
    working: "Çalışıyorum", speaking: "Konuşuyorum", paused: "Görüşme duraklatıldı", offline: "Çevrimdışı",
    error: "Ses bağlantısını kontrol et", navigating: "Sayfaya geçiyorum"
  });

  function clampLevel(value) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, Math.min(1, number)) : 0;
  }

  function resolveState(value = {}) {
    if (typeof value === "string") return STATES.has(value) ? value : "idle";
    if (!value || typeof value !== "object") return "idle";
    if (value.offline) return "offline";
    if (value.error) return "error";
    if (value.paused) return "paused";
    if (value.navigating) return "navigating";
    if (value.speaking) return "speaking";
    if (value.starting || ["connecting", "recovering", "starting"].includes(value.status)) return "starting";
    if (value.working || value.busy) return "working";
    if (value.thinking) return "thinking";
    if (value.listening) return "listening";
    return STATES.has(value.status) ? value.status : "idle";
  }

  // Positions are absolute visual-viewport coordinates; oversized panels stay reachable.
  function clampPosition(position = {}, panel = {}, viewport = {}, margin = 12) {
    const finite = (number, fallback) => Number.isFinite(Number(number)) ? Number(number) : fallback;
    const width = Math.max(0, finite(viewport.width, 0));
    const height = Math.max(0, finite(viewport.height, 0));
    const left = finite(viewport.offsetLeft, 0);
    const top = finite(viewport.offsetTop, 0);
    const gap = Math.max(0, finite(margin, 12));
    const minX = left + Math.min(gap, width / 2);
    const minY = top + Math.min(gap, height / 2);
    const maxX = Math.max(minX, left + width - Math.max(0, finite(panel.width, 0)) - gap);
    const maxY = Math.max(minY, top + height - Math.max(0, finite(panel.height, 0)) - gap);
    return {
      x: Math.max(minX, Math.min(maxX, finite(position.x, minX))),
      y: Math.max(minY, Math.min(maxY, finite(position.y, minY)))
    };
  }

  const MUTED_STATES = new Set(["paused", "offline", "error"]);
  const PALETTES = Object.freeze({
    aurora: Object.freeze({ id: "aurora", label: "Aurora", a: "#74f6ff", b: "#18d0ed", c: "#4688ff", d: "#9d7bff", sapphire: "#1748b8", azure: "#2d7eff", cyan: "#5ce8ff", swatch: "#2d7eff" }),
    turkuaz: Object.freeze({ id: "turkuaz", label: "Turkuaz", a: "#58fff0", b: "#00b3a6", c: "#15c7d6", d: "#8efcf4", sapphire: "#095f66", azure: "#00a39c", cyan: "#42f5e6", swatch: "#00b3a6" }),
    bakir: Object.freeze({ id: "bakir", label: "Bakır", a: "#ffd29d", b: "#ea7c38", c: "#f4ad53", d: "#ffe7c7", sapphire: "#7c3415", azure: "#c95d22", cyan: "#ffb56b", swatch: "#ea7c38" }),
    safir: Object.freeze({ id: "safir", label: "Safir", a: "#90d5ff", b: "#2563eb", c: "#1e40af", d: "#c7e8ff", sapphire: "#133694", azure: "#2563eb", cyan: "#60a5fa", swatch: "#2563eb" }),
    mor: Object.freeze({ id: "mor", label: "Mor", a: "#dcb8ff", b: "#8a57ff", c: "#c084fc", d: "#f0dbff", sapphire: "#4a1d96", azure: "#7c3aed", cyan: "#c084fc", swatch: "#8a57ff" }),
    yesil: Object.freeze({ id: "yesil", label: "Yeşil", a: "#86efac", b: "#10b981", c: "#059669", d: "#bbf7d0", sapphire: "#065f46", azure: "#10b981", cyan: "#34d399", swatch: "#10b981" }),
    inci: Object.freeze({ id: "inci", label: "İnci", a: "#e0f2fe", b: "#94a3b8", c: "#cbd5e1", d: "#f8fafc", sapphire: "#334155", azure: "#64748b", cyan: "#bae6fd", swatch: "#94a3b8" }),
    spektrum: Object.freeze({ id: "spektrum", label: "Spektrum", a: "#ff9ecd", b: "#5979ff", c: "#22d3ee", d: "#fde047", sapphire: "#3730a3", azure: "#2563eb", cyan: "#22d3ee", swatch: "#5979ff" })
  });
  const PALETTE_ALIASES = Object.freeze({
    tema: "aurora",
    mavi: "safir",
    blue: "safir",
    copper: "bakir",
    emerald: "yesil",
    pearl: "inci",
    purple: "mor",
    teal: "turkuaz",
    turquoise: "turkuaz",
    spectrum: "spektrum"
  });
  const HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

  function normalizeHex(value) {
    if (typeof value !== "string") return "";
    const trimmed = value.trim();
    if (!HEX_RE.test(trimmed)) return "";
    if (trimmed.length === 4) {
      return ("#" + trimmed[1] + trimmed[1] + trimmed[2] + trimmed[2] + trimmed[3] + trimmed[3]).toLowerCase();
    }
    return trimmed.toLowerCase();
  }

  function mixHex(hex, targetRgb, ratio) {
    const clean = normalizeHex(hex);
    if (!clean) return "#2563eb";
    const r = parseInt(clean.slice(1, 3), 16);
    const g = parseInt(clean.slice(3, 5), 16);
    const b = parseInt(clean.slice(5, 7), 16);
    const mix = (from, to) => Math.max(0, Math.min(255, Math.round(from + (to - from) * ratio)));
    const rr = mix(r, targetRgb[0]).toString(16).padStart(2, "0");
    const gg = mix(g, targetRgb[1]).toString(16).padStart(2, "0");
    const bb = mix(b, targetRgb[2]).toString(16).padStart(2, "0");
    return "#" + rr + gg + bb;
  }

  function resolvePalette(palette, accent) {
    const rawKey = typeof palette === "string" ? palette.trim().toLowerCase() : "";
    const key = PALETTE_ALIASES[rawKey] || rawKey;
    const hex = normalizeHex(accent);
    if (hex && (!key || key === "custom")) {
      return Object.freeze({
        id: "custom",
        label: "Özel",
        a: mixHex(hex, [255, 255, 255], 0.42),
        b: hex,
        c: mixHex(hex, [14, 24, 56], 0.28),
        d: mixHex(hex, [255, 255, 255], 0.68),
        sapphire: mixHex(hex, [8, 16, 40], 0.56),
        azure: hex,
        cyan: mixHex(hex, [220, 248, 255], 0.45),
        swatch: hex,
        isCustom: true
      });
    }
    const base = PALETTES[key] || PALETTES.aurora;
    if (hex) {
      return Object.freeze({
        id: base.id === "aurora" && !PALETTES[key] ? "custom" : base.id,
        label: PALETTES[key] ? base.label : "Özel",
        a: mixHex(hex, [255, 255, 255], 0.42),
        b: hex,
        c: mixHex(hex, [14, 24, 56], 0.28),
        d: mixHex(hex, [255, 255, 255], 0.68),
        sapphire: mixHex(hex, [8, 16, 40], 0.56),
        azure: hex,
        cyan: mixHex(hex, [220, 248, 255], 0.45),
        swatch: hex,
        isCustom: true
      });
    }
    return Object.freeze({ ...base, isCustom: base.id !== "aurora" });
  }

  root.GitmappDotAuroraState = Object.freeze({ resolveState, clampLevel, clampPosition, labels: LABELS, PALETTES, resolvePalette });

  root.GitmappDotAurora = function ({ React, html }) {
    function Orb({ state = "idle", level = 0, size = 120, compact = false, className = "", palette = "", accent = "" }) {
      const id = React.useId().replace(/[^a-z0-9_-]/gi, "");
      const [visible, setVisible] = React.useState(() => !root.document?.hidden);
      React.useEffect(() => {
        const onVisibility = () => setVisible(!root.document?.hidden);
        root.document?.addEventListener?.("visibilitychange", onVisibility);
        return () => root.document?.removeEventListener?.("visibilitychange", onVisibility);
      }, []);
      const mood = resolveState(state);
      const energy = ["offline", "paused", "idle", "error"].includes(mood) ? 0 : clampLevel(level);
      const px = Math.max(16, Math.min(360, Number(size) || 120));
      const pal = resolvePalette(palette, accent);
      const orbStyle = { "--aurora-size": px + "px", "--aurora-level": energy, "--aurora-scale": 1 + energy * .09 };
      if (pal.isCustom && !MUTED_STATES.has(mood)) {
        orbStyle["--aurora-a"] = pal.a;
        orbStyle["--aurora-b"] = pal.b;
        orbStyle["--aurora-c"] = pal.c;
        orbStyle["--aurora-d"] = pal.d;
      }
      const ref = name => "url(#aurora-" + id + "-" + name + ")";
      return html`<span class=${"gm-aurora-orb" + (compact ? " is-compact" : "") + (className ? " " + className : "")}
        data-state=${mood} data-palette=${pal.id} data-visible=${visible ? "true" : "false"} aria-hidden="true"
        style=${orbStyle}>
        <svg class="gm-aurora-object" viewBox="0 0 100 100" width=${px} height=${px} focusable="false" aria-hidden="true" fill="none">
          <defs>
            <radialGradient id=${"aurora-" + id + "-glass"} cx="30%" cy="20%" r="85%">
              <stop offset="0" stop-color="var(--aurora-a)" stop-opacity=".42"/>
              <stop offset=".32" stop-color="var(--aurora-b)" stop-opacity=".18"/>
              <stop offset=".76" stop-color="#070e29" stop-opacity=".9"/>
              <stop offset="1" stop-color="var(--aurora-c)" stop-opacity=".58"/>
            </radialGradient>
            <linearGradient id=${"aurora-" + id + "-ribbon"} x1="10%" y1="12%" x2="89%" y2="94%">
              <stop stop-color="var(--aurora-a)"/>
              <stop offset=".34" stop-color="var(--aurora-b)"/>
              <stop offset=".66" stop-color="var(--aurora-c)"/>
              <stop offset=".86" stop-color="var(--aurora-d)"/>
              <stop offset="1" stop-color="var(--aurora-a)"/>
            </linearGradient>
            <linearGradient id=${"aurora-" + id + "-silk"} x1="15%" y1="90%" x2="85%" y2="10%">
              <stop stop-color="var(--aurora-a)" stop-opacity=".04"/>
              <stop offset=".48" stop-color="var(--aurora-b)" stop-opacity=".2"/>
              <stop offset=".76" stop-color="var(--aurora-a)" stop-opacity=".9"/>
              <stop offset="1" stop-color="#ffffff" stop-opacity=".9"/>
            </linearGradient>
            <linearGradient id=${"aurora-" + id + "-rim"} x1="12%" y1="9%" x2="89%" y2="94%">
              <stop stop-color="#f4feff"/>
              <stop offset=".26" stop-color="var(--aurora-a)"/>
              <stop offset=".58" stop-color="var(--aurora-c)" stop-opacity=".36"/>
              <stop offset=".82" stop-color="var(--aurora-d)"/>
              <stop offset="1" stop-color="var(--aurora-b)"/>
            </linearGradient>
            <radialGradient id=${"aurora-" + id + "-light"}>
              <stop stop-color="#fff" stop-opacity=".9"/>
              <stop offset=".24" stop-color="var(--aurora-a)" stop-opacity=".5"/>
              <stop offset="1" stop-color="var(--aurora-a)" stop-opacity="0"/>
            </radialGradient>
            <filter id=${"aurora-" + id + "-glow"} x="-40%" y="-40%" width="180%" height="180%" color-interpolation-filters="sRGB">
              <feGaussianBlur stdDeviation="1.6"/>
            </filter>
            <clipPath id=${"aurora-" + id + "-clip"}><circle cx="50" cy="50" r="37.3"/></clipPath>
          </defs>
          <g class="gm-aurora-satellite" stroke=${ref("ribbon")} stroke-width=".8" opacity=".7">
            <ellipse cx="50" cy="50" rx="46" ry="18" transform="rotate(-28 50 50)"/>
            <ellipse cx="50" cy="50" rx="43" ry="20" transform="rotate(56 50 50)"/>
          </g>
          <circle cx="50" cy="50" r="38" fill=${ref("glass")} stroke=${ref("rim")} stroke-width=".9"/>
          <g clip-path=${ref("clip")}>
            <g class="gm-aurora-flow gm-aurora-flow-a">
              <path d="M9 55C21 6 39 9 59 28C78 46 88 43 92 30C84 62 75 74 53 61C31 47 18 41 9 55Z" fill=${ref("silk")}/>
              <path class="gm-aurora-glow" d="M12 56C26 14 43 20 61 37C76 51 87 48 92 34" stroke=${ref("ribbon")} stroke-width="3.8" opacity=".7" filter=${ref("glow")}/>
              <path d="M12 56C26 14 43 20 61 37C76 51 87 48 92 34" stroke=${ref("ribbon")} stroke-width="2.1" stroke-linecap="round"/>
              <path d="M12 56C26 14 43 20 61 37C76 51 87 48 92 34" stroke="#dfffff" stroke-opacity=".46" stroke-width=".55"/>
            </g>
            <g class="gm-aurora-flow gm-aurora-flow-b">
              <path d="M11 68C25 83 40 67 45 46C53 13 82 15 90 40C81 30 67 34 61 56C52 89 22 91 11 68Z" fill=${ref("silk")} opacity=".8"/>
              <path class="gm-aurora-glow" d="M10 67C27 83 39 66 46 45C56 15 83 15 91 40" stroke=${ref("ribbon")} stroke-width="3.3" opacity=".65" filter=${ref("glow")}/>
              <path d="M10 67C27 83 39 66 46 45C56 15 83 15 91 40" stroke=${ref("ribbon")} stroke-width="1.65"/>
              <path d="M14 73C30 85 43 69 49 48C57 22 78 21 89 40" stroke="var(--aurora-c)" stroke-opacity=".8" stroke-width=".6"/>
            </g>
            <g class="gm-aurora-flow gm-aurora-flow-c">
              <path d="M15 32C30 55 59 29 79 43C95 55 82 78 64 85C78 69 81 55 63 53C40 50 22 61 15 32Z" fill=${ref("ribbon")} opacity=".3"/>
              <path class="gm-aurora-glow" d="M16 32C33 57 59 29 79 43C96 56 82 78 65 85" stroke=${ref("ribbon")} stroke-width="3.5" opacity=".7" filter=${ref("glow")}/>
              <path d="M16 32C33 57 59 29 79 43C96 56 82 78 65 85" stroke=${ref("ribbon")} stroke-width="1.7"/>
              <path d="M16 32C33 57 59 29 79 43C96 56 82 78 65 85" stroke="#fff" stroke-opacity=".45" stroke-width=".5"/>
            </g>
            <g class="gm-aurora-facets" stroke="var(--aurora-a)" stroke-width=".7" opacity=".65">
              <path d="M24 23L62 16L84 38L72 74L34 86L15 56Z M24 23L72 74L62 16L15 56L84 38L34 86L24 23Z"/>
            </g>
            <ellipse cx="32" cy="26" rx="19" ry="6" transform="rotate(-33 32 26)" fill=${ref("light")} opacity=".85"/>
            <ellipse class="gm-aurora-glint" cx="73" cy="61" rx="13" ry="8" fill=${ref("light")} opacity=".5"/>
          </g>
          <path d="M18 40A34 34 0 0 1 59 17" stroke="#efffff" stroke-opacity=".68" stroke-width="1.15" stroke-linecap="round"/>
          <circle cx="50" cy="50" r="37.7" stroke=${ref("rim")} stroke-width=".55" opacity=".95"/>
        </svg>
      </span>`;
    }

    function CallIcon({ kind = "start", size = 22 }) {
      const path = {
        start: "M7.1 3.2 10 7.8 7.8 10c1.5 3 3.2 4.7 6.2 6.2l2.2-2.2 4.6 2.9-.6 3.2c-.2.7-.8 1.1-1.5 1.1C10.1 20.4 3.6 13.9 2.8 5.3c0-.7.4-1.3 1.1-1.5l3.2-.6Z",
        end: "M3.2 10.2a16.7 16.7 0 0 1 17.6 0c.8.5 1.2 1.3 1 2.2l-.5 2.4a1.6 1.6 0 0 1-2 1.2l-3.1-.8a1.4 1.4 0 0 1-1-1.5l.2-1.7a11.4 11.4 0 0 0-6.8 0l.2 1.7a1.4 1.4 0 0 1-1 1.5l-3.1.8a1.6 1.6 0 0 1-2-1.2l-.5-2.4c-.2-.9.2-1.7 1-2.2Z",
        mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm-6 8v1a6 6 0 0 0 12 0v-1M12 18v3m-3 0h6",
        "mic-off": "m3 3 18 18M9 9v3a3 3 0 0 0 5.1 2.1M9.4 4.5A3 3 0 0 1 15 6v5M6 11v1a6 6 0 0 0 10.2 4.3M18 11v1c0 .6-.1 1.2-.3 1.7M12 18v3m-3 0h6",
        resume: "m9 5 10 7-10 7V5Z",
        pause: "M8 5v14M16 5v14",
        stop: "M6 6h12v12H6z",
        close: "m6 6 12 12M18 6 6 18",
        minimize: "M5 12h14",
        move: "m9 5 3-3 3 3M12 2v20m-3-3 3 3 3-3M5 9l-3 3 3 3M2 12h20m-3-3 3 3-3 3"
      }[kind] || "M5 12h14";
      const filled = ["start", "end", "resume", "stop"].includes(kind);
      return html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill=${filled ? "currentColor" : "none"} stroke=${filled ? "none" : "currentColor"}
        stroke-width=${kind === "pause" ? 3.8 : 1.8} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d=${path}/></svg>`;
    }

    function AgentIcon({ name = "Ajan", state = "idle", size = 28, palette = "", accent = "", status = "", className = "" }) {
      const px = Math.max(18, Math.min(96, Number(size) || 28));
      const cleanStatus = ["ok", "warn", "off", "live"].includes(status) ? status : "";
      return html`<span class=${"gm-agent-icon" + (className ? " " + className : "")}
        data-agent-icon="aurora" data-status=${cleanStatus || undefined}
        title=${name || undefined} aria-hidden="true"
        style=${{ "--agent-icon-size": px + "px" }}>
        <${Orb} state=${state} size=${px} compact=${px <= 44} palette=${palette} accent=${accent}/>
        ${cleanStatus && html`<span class=${"gm-agent-status-dot is-" + cleanStatus} aria-hidden="true"></span>`}
      </span>`;
    }

    return { Orb, CallIcon, AgentIcon };
  };
})(typeof window === "undefined" ? globalThis : window);
