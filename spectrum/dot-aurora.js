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

  root.GitmappDotAuroraState = Object.freeze({ resolveState, clampLevel, clampPosition, labels: LABELS });

  root.GitmappDotAurora = function ({ React, html }) {
    function Orb({ state = "idle", level = 0, size = 120, compact = false, className = "", provider = "", fallback = false, switchSeq = 0 }) {
      const id = React.useId().replace(/[^a-z0-9_-]/gi, "");
      const [visible, setVisible] = React.useState(() => !root.document?.hidden);
      React.useEffect(() => {
        const onVisibility = () => setVisible(!root.document?.hidden);
        root.document?.addEventListener?.("visibilitychange", onVisibility);
        return () => root.document?.removeEventListener?.("visibilitychange", onVisibility);
      }, []);
      const mood = resolveState(state);
      const engine = provider === "gemini" || provider === "openai" ? provider : "";
      const isFallback = !!fallback;
      const burstSeq = Number.isInteger(switchSeq) && switchSeq > 0 ? switchSeq : 0;
      const energy = ["offline", "paused", "idle", "error"].includes(mood) ? 0 : clampLevel(level);
      const px = Math.max(16, Math.min(360, Number(size) || 120));
      const ref = name => "url(#aurora-" + id + "-" + name + ")";
      return html`<span class=${"gm-aurora-orb" + (compact ? " is-compact" : "") + (className ? " " + className : "")}
        data-state=${mood} data-provider=${engine || undefined} data-fallback=${isFallback ? "true" : undefined} data-switching=${burstSeq > 0 ? "true" : undefined} data-visible=${visible ? "true" : "false"} aria-hidden="true"
        style=${{ "--aurora-size": px + "px", "--aurora-level": energy, "--aurora-scale": 1 + energy * .09 }}>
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
            <g class="gm-aurora-pattern gm-aurora-pattern-gemini" aria-hidden="true">
              <path d="M50 22C52.5 38 62 47.5 78 50C62 52.5 52.5 62 50 78C47.5 62 38 52.5 22 50C38 47.5 47.5 38 50 22Z" fill="var(--aurora-d)" fill-opacity=".22" stroke="var(--aurora-a)" stroke-width=".9"/>
              <circle cx="50" cy="50" r="14" stroke="var(--aurora-d)" stroke-opacity=".45" stroke-width=".6" stroke-dasharray="3 3"/>
            </g>
            <g class="gm-aurora-pattern gm-aurora-pattern-openai" aria-hidden="true">
              <polygon points="50,21 75,35.5 75,64.5 50,79 25,64.5 25,35.5" stroke="var(--aurora-a)" stroke-width="1.05" fill="var(--aurora-b)" fill-opacity=".14"/>
              <polygon points="50,29 68,39.5 68,60.5 50,71 32,60.5 32,39.5" stroke="var(--aurora-d)" stroke-width=".8" stroke-opacity=".85" transform="rotate(30 50 50)"/>
              <circle cx="50" cy="50" r="11" stroke="var(--aurora-d)" stroke-width=".95" stroke-opacity=".8"/>
            </g>
            <g class="gm-aurora-pattern gm-aurora-pattern-switch" stroke="var(--aurora-d)" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M38 45a13 13 0 0 1 22-4"/>
              <path d="M57 38l3.5 3.2-4.4 1.2"/>
              <path d="M62 55a13 13 0 0 1-22 4"/>
              <path d="M43 62l-3.5-3.2 4.4-1.2"/>
            </g>
            <ellipse cx="32" cy="26" rx="19" ry="6" transform="rotate(-33 32 26)" fill=${ref("light")} opacity=".85"/>
            <ellipse class="gm-aurora-glint" cx="73" cy="61" rx="13" ry="8" fill=${ref("light")} opacity=".5"/>
          </g>
          <path d="M18 40A34 34 0 0 1 59 17" stroke="#efffff" stroke-opacity=".68" stroke-width="1.15" stroke-linecap="round"/>
          <circle cx="50" cy="50" r="37.7" stroke=${ref("rim")} stroke-width=".55" opacity=".95"/>
          ${burstSeq > 0 && html`<g key=${"sw-" + burstSeq} class="gm-aurora-switch-burst" aria-hidden="true">
            <circle class="gm-aurora-switch-ring" cx="50" cy="50" r="39" stroke="var(--aurora-a)" stroke-width="2.2"/>
            <circle class="gm-aurora-switch-ring is-outer" cx="50" cy="50" r="42" stroke="var(--aurora-d)" stroke-width="1.1"/>
            <g class="gm-aurora-switch-arcs" stroke="var(--aurora-d)" stroke-width="1.6" stroke-linecap="round">
              <path d="M20 38a32 32 0 0 1 56-6"/>
              <path d="M80 62a32 32 0 0 1-56 6"/>
            </g>
          </g>`}
        </svg>
      </span>`;
    }

    function CallIcon({ kind = "start", size = 22, className = "" }) {
      const cls = "gm-call-glyph gm-call-glyph-" + kind + (className ? " " + className : "");
      const common = {
        viewBox: "0 0 24 24",
        width: size,
        height: size,
        fill: "none",
        stroke: "currentColor",
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "aria-hidden": "true",
        focusable: "false",
        className: cls
      };
      if (kind === "start" || kind === "call-oti") {
        // Sculpted angled phone handset + two radiating voice-wave arcs
        return html`<svg ...${common} strokeWidth="1.9">
          <path d="M5.4 4.2h2.7a1.5 1.5 0 0 1 1.45 1.15l.65 2.65a1.5 1.5 0 0 1-.42 1.44l-1.55 1.48a12.5 12.5 0 0 0 4.85 4.85l1.48-1.55a1.5 1.5 0 0 1 1.44-.42l2.65.65A1.5 1.5 0 0 1 19.8 15.9v2.7a1.8 1.8 0 0 1-1.96 1.79A15.6 15.6 0 0 1 3.61 6.16 1.8 1.8 0 0 1 5.4 4.2Z" fill="currentColor" fillOpacity="0.18"/>
          <path d="M14.5 5.6a4.8 4.8 0 0 1 3.9 3.9" strokeWidth="1.85"/>
          <path d="M14.5 2.5a8 8 0 0 1 7 7" strokeWidth="1.7" opacity="0.82"/>
        </svg>`;
      }
      if (kind === "end" || kind === "hangup") {
        // Unmistakable downward-curved horizontal hang-up handset
        return html`<svg ...${common} strokeWidth="1.85">
          <path d="M3.2 14.9c-.6-1.1-.4-2.5.6-3.3 2.5-2 5.3-3.1 8.2-3.1s5.7 1.1 8.2 3.1c1 .8 1.2 2.2.6 3.3l-.9 1.6a1.5 1.5 0 0 1-1.9.65l-2.3-.95a1.5 1.5 0 0 1-.92-1.38v-1.25a9.4 9.4 0 0 0-5.56 0v1.25a1.5 1.5 0 0 1-.92 1.38l-2.3.95a1.5 1.5 0 0 1-1.9-.65l-.9-1.6Z" fill="currentColor" fillOpacity="0.22"/>
        </svg>`;
      }
      if (kind === "mic") {
        return html`<svg ...${common} strokeWidth="1.85">
          <rect x="9" y="2.8" width="6" height="10.4" rx="3" fill="currentColor" fillOpacity="0.18"/>
          <path d="M5.5 10.6v1.2a6.5 6.5 0 0 0 13 0v-1.2M12 18.3V21.2M8.8 21.2h6.4"/>
        </svg>`;
      }
      if (kind === "mic-off") {
        return html`<svg ...${common} strokeWidth="1.85">
          <path d="M9.4 4.4A3 3 0 0 1 15 5.8v4.3" fill="none"/>
          <path d="M9 9.2v1a3 3 0 0 0 4.9 2.3" fill="currentColor" fillOpacity="0.12"/>
          <path d="M5.5 10.6v1.2a6.5 6.5 0 0 0 10.5 5.1M18.5 10.6v1.2c0 .6-.08 1.18-.24 1.72M12 18.3V21.2M8.8 21.2h6.4"/>
          <path d="M3.2 3.2 20.8 20.8" strokeWidth="2"/>
        </svg>`;
      }
      if (kind === "speaker" || kind === "sound-on") {
        return html`<svg ...${common} strokeWidth="1.85">
          <path d="M4.2 9.4h3.3l4.6-3.7a.9.9 0 0 1 1.45.7v11.2a.9.9 0 0 1-1.45.7L7.5 14.6H4.2a1.2 1.2 0 0 1-1.2-1.2v-2.8a1.2 1.2 0 0 1 1.2-1.2Z" fill="currentColor" fillOpacity="0.18"/>
          <path d="M16.9 9.1a4.2 4.2 0 0 1 0 5.8"/>
          <path d="M19.6 6.4a8 8 0 0 1 0 11.2" opacity="0.82"/>
        </svg>`;
      }
      if (kind === "speaker-off" || kind === "sound-off") {
        return html`<svg ...${common} strokeWidth="1.85">
          <path d="M4.2 9.4h3.3l4.6-3.7a.9.9 0 0 1 1.45.7v11.2a.9.9 0 0 1-1.45.7L7.5 14.6H4.2a1.2 1.2 0 0 1-1.2-1.2v-2.8a1.2 1.2 0 0 1 1.2-1.2Z" fill="currentColor" fillOpacity="0.14"/>
          <path d="M17 9.6l4.4 4.8M21.4 9.6l-4.4 4.8" strokeWidth="1.95"/>
        </svg>`;
      }
      if (kind === "pause") {
        return html`<svg ...${common} strokeWidth="1.85">
          <rect x="6.6" y="4.8" width="4" height="14.4" rx="1.6" fill="currentColor" fillOpacity="0.18"/>
          <rect x="13.4" y="4.8" width="4" height="14.4" rx="1.6" fill="currentColor" fillOpacity="0.18"/>
        </svg>`;
      }
      if (kind === "resume") {
        return html`<svg ...${common} strokeWidth="1.85">
          <path d="M7.6 5.4a1.2 1.2 0 0 1 1.82-1.03l10 6.6a1.2 1.2 0 0 1 0 2.06l-10 6.6A1.2 1.2 0 0 1 7.6 18.6V5.4Z" fill="currentColor" fillOpacity="0.22"/>
        </svg>`;
      }
      if (kind === "switch" || kind === "fallback") {
        return html`<svg ...${common} strokeWidth="1.9">
          <path d="M6.5 9.5A7.5 7.5 0 0 1 18.8 7"/>
          <path d="M16.2 4.4 19.2 7.2 15.8 9.2"/>
          <path d="M17.5 14.5A7.5 7.5 0 0 1 5.2 17"/>
          <path d="M7.8 19.6 4.8 16.8 8.2 14.8"/>
        </svg>`;
      }
      if (kind === "wave" || kind === "live") {
        return html`<svg ...${common} strokeWidth="2.1">
          <line class="gm-cw b1" x1="4" y1="10" x2="4" y2="14"/>
          <line class="gm-cw b2" x1="8" y1="6.5" x2="8" y2="17.5"/>
          <line class="gm-cw b3" x1="12" y1="3.8" x2="12" y2="20.2"/>
          <line class="gm-cw b4" x1="16" y1="7" x2="16" y2="17"/>
          <line class="gm-cw b5" x1="20" y1="9.5" x2="20" y2="14.5"/>
        </svg>`;
      }
      if (kind === "stop") {
        return html`<svg ...${common} strokeWidth="1.85">
          <rect x="6.4" y="6.4" width="11.2" height="11.2" rx="2.6" fill="currentColor" fillOpacity="0.22"/>
        </svg>`;
      }
      const path = {
        close: "m6.5 6.5 11 11m0-11-11 11",
        minimize: "M5 12h14",
        move: "m9 5 3-3 3 3M12 2v20m-3-3 3 3 3-3M5 9l-3 3 3 3M2 12h20m-3-3 3 3-3 3"
      }[kind] || "M5 12h14";
      return html`<svg ...${common} strokeWidth="1.85"><path d=${path}/></svg>`;
    }

    return { Orb, CallIcon };
  };
})(typeof window === "undefined" ? globalThis : window);
