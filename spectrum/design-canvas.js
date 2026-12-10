/* Gitmapp v6.79.0 — Gemini Uyumlu Tasarım Sahnesi (Figma + Freeform + AI Studio)
 * Uygulamanın Gece/Gündüz Gemini renk sistemiyle tam uyumlu sonsuz tuval,
 * Chrome tarzı gezinti ve kullanıcı kontrollü Sık Kullanılanlar ile Canlı Web Önizleme & Bölüm Kesici,
 * iki parmak yakınlaştırma/kaydırma, sürüklenebilir iğne notları, düzenlenebilir not kartları,
 * çizerek çerçeve oluşturma ve çerçevesiz sahne içi canlı AI Artboard sentezi.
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
  const WEB_BOOKMARKS_KEY = "gm_web_bookmarks_v1";
  const WEB_BOOKMARKS_EVENT = "gm:web-bookmarks-changed";
  const WEB_SUGGESTIONS = [
    { label: "Stripe", url: "https://stripe.com" },
    { label: "Linear", url: "https://linear.app" },
    { label: "Apple", url: "https://www.apple.com" },
    { label: "Vercel", url: "https://vercel.com" },
    { label: "Airbnb", url: "https://www.airbnb.com" },
    { label: "GitHub", url: "https://github.com" },
    { label: "Dribbble", url: "https://dribbble.com" }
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
  const GEN_STEPS = [
    "Ekran görüntüleri, web kesitleri ve notlar okunuyor…",
    "Renk paleti, tipografi ve yerleşim sentezleniyor…",
    "Çalışan arayüz sahne içinde oluşturuluyor…"
  ];

  const uid = () => "dc_" + Math.random().toString(36).slice(2, 10);

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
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

  function normalizeBookmarkUrl(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (/^https?:\/\//i.test(s)) return s;
    if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(s) || /^localhost(:\d+)?/i.test(s) || /^127\.0\.0\.1(:\d+)?/i.test(s)) {
      return "https://" + s;
    }
    return "";
  }

  function sameWebUrl(a, b) {
    const clean = (v) => normalizeBookmarkUrl(v).replace(/\/+$/, "").toLowerCase();
    const ca = clean(a);
    return !!ca && ca === clean(b);
  }

  function hostLabel(rawUrl) {
    try {
      const u = new URL(normalizeBookmarkUrl(rawUrl));
      const host = u.hostname.replace(/^www\./i, "");
      const base = host.split(".")[0] || host;
      return base.charAt(0).toUpperCase() + base.slice(1);
    } catch {
      return String(rawUrl || "Site").replace(/^https?:\/\/(www\.)?/i, "").slice(0, 18) || "Site";
    }
  }

  function readWebBookmarks() {
    try {
      const raw = localStorage.getItem(WEB_BOOKMARKS_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr
        .filter((x) => x && typeof x.url === "string" && normalizeBookmarkUrl(x.url))
        .slice(0, 32)
        .map((x) => ({
          id: x.id || uid(),
          label: String(x.label || hostLabel(x.url)).trim().slice(0, 28) || hostLabel(x.url),
          url: normalizeBookmarkUrl(x.url)
        }));
    } catch {
      return [];
    }
  }

  function writeWebBookmarks(list) {
    try {
      localStorage.setItem(WEB_BOOKMARKS_KEY, JSON.stringify(list));
    } catch {}
    try {
      window.dispatchEvent(new CustomEvent(WEB_BOOKMARKS_EVENT));
    } catch {}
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

    // 1. Kartlar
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

    // 2. El çizimleri ve oklar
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

    // 3. Numaralı iğne notları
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

    // Sentez çubuğu & sahne içi üretim
    const [synthOpen, setSynthOpen] = useState(false);
    const [synthGoal, setSynthGoal] = useState("");
    const [genBusy, setGenBusy] = useState(false);
    const [genStep, setGenStep] = useState(0);

    // Sağ açılır Canlı Web Önizleme & Bölüm Kesici (Chrome tarzı gezinti + kullanıcı Sık Kullanılanları)
    const [webOpen, setWebOpen] = useState(false);
    const [bookmarks, setBookmarks] = useState(() => readWebBookmarks());
    const [bmPopOpen, setBmPopOpen] = useState(false);
    const [bmTitleDraft, setBmTitleDraft] = useState("");
    const [bmUrlDraft, setBmUrlDraft] = useState("");
    const [bmEditingId, setBmEditingId] = useState(null);
    const [webInput, setWebInput] = useState(() => readWebBookmarks()[0]?.url || "");
    const [webPage, setWebPage] = useState(null); // { html, finalUrl, title, description, palette, fonts }
    const [webHistory, setWebHistory] = useState([]);
    const [webHistIdx, setWebHistIdx] = useState(-1);
    const [webDevice, setWebDevice] = useState("desktop"); // desktop | mobile
    const [webLoading, setWebLoading] = useState(false);
    const [webError, setWebError] = useState("");
    const [clipMode, setClipMode] = useState(true);
    const [drawerWidth, setDrawerWidth] = useState(null);
    const [drawerResizing, setDrawerResizing] = useState(false);

    const viewportRef = useRef(null);
    const fileInputRef = useRef(null);
    const webFrameRef = useRef(null);
    const webUrlRef = useRef(null);
    const webAbortRef = useRef(null);
    const touchPointers = useRef(new Map());
    const pinchRef = useRef(null);
    const spaceHeld = useRef(false);
    const camRef = useRef(cam);
    camRef.current = cam;

    useEffect(() => {
      const syncBookmarks = () => setBookmarks(readWebBookmarks());
      addEventListener(WEB_BOOKMARKS_EVENT, syncBookmarks);
      addEventListener("storage", syncBookmarks);
      return () => {
        removeEventListener(WEB_BOOKMARKS_EVENT, syncBookmarks);
        removeEventListener("storage", syncBookmarks);
      };
    }, []);

    const webLiveDoc = webPage?.html || "";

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
      if (!rect) return { x: 180, y: 120 };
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

    const duplicateItems = useCallback((idsToDup) => {
      const targetIds = idsToDup?.length ? idsToDup : selectedIds;
      if (!targetIds.length) return;
      const set = new Set(targetIds);
      const clones = items
        .filter((it) => set.has(it.id))
        .map((it) => ({
          ...it,
          id: uid(),
          x: it.x + 28,
          y: it.y + 28,
          generating: false
        }));
      if (!clones.length) return;
      pushHistory();
      setItems((prev) => [...prev, ...clones]);
      setSelectedIds(clones.map((c) => c.id));
      toast && toast(clones.length > 1 ? `${clones.length} öğe çoğaltıldı` : "Öğe çoğaltıldı");
    }, [items, selectedIds, pushHistory, toast]);

    const addImageFiles = useCallback(async (fileList, dropPt = null) => {
      const list = [...(fileList || [])].filter((f) => f && f.type && f.type.startsWith("image/"));
      if (!list.length) return;
      pushHistory();
      const center = dropPt || viewportCenterWorld();
      let offset = 0;
      for (const file of list.slice(0, 5)) {
        try {
          const { dataUrl, width, height, colors } = await compressImage(file);
          const ratio = width && height ? width / height : 1.3;
          const w = clamp(Math.round(ratio > 1 ? 300 : 210), 170, 360);
          const h = clamp(Math.round(w / ratio), 140, 420);
          const id = uid();
          setItems((prev) => [
            ...prev,
            {
              id,
              kind: "image",
              title: (file.name || "Ekran görüntüsü").replace(/\.[^.]+$/, "").slice(0, 36),
              x: Math.round(center.x - w / 2 + offset),
              y: Math.round(center.y - h / 2 + offset),
              w,
              h,
              dataUrl,
              colors
            }
          ]);
          setSelectedIds([id]);
          offset += 26;
        } catch (err) {
          toast && toast(err.message || "Görsel eklenemedi");
        }
      }
      toast && toast(list.length > 1 ? list.length + " görsel sahneye eklendi" : "Ekran görüntüsü sahneye eklendi");
    }, [pushHistory, viewportCenterWorld, toast]);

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

    // Canva, Higgsfield ve MCP çıktılarının doğrudan Tasarım Sahnesi'ne taşınabilir kart olarak eklenmesi
    useEffect(() => {
      const addAssetCard = (asset) => {
        if (!asset?.url) return;
        pushHistory();
        const center = viewportCenterWorld();
        const w = 320, h = 240;
        const id = uid();
        setItems((prev) => [
          ...prev,
          {
            id,
            kind: "image",
            title: String(asset.name || (asset.src ? asset.src + " tasarımı" : "Tasarım görseli")).slice(0, 44),
            x: Math.round(center.x - w / 2),
            y: Math.round(center.y - h / 2),
            w,
            h,
            dataUrl: asset.url,
            colors: Array.isArray(asset.colors) ? asset.colors : []
          }
        ]);
        setSelectedIds([id]);
        toast && toast((asset.src ? asset.src + " çıktısı" : "Tasarım") + " Tasarım Sahnesi'ne eklendi");
      };
      if (window.__gmPendingCanvasAsset) {
        const queued = window.__gmPendingCanvasAsset;
        window.__gmPendingCanvasAsset = null;
        addAssetCard(queued);
      }
      const onAsset = (ev) => addAssetCard(ev?.detail);
      addEventListener("gm:canvas-add-asset", onAsset);
      return () => removeEventListener("gm:canvas-add-asset", onAsset);
    }, [pushHistory, viewportCenterWorld, toast]);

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
          setItems((prev) => [
            ...prev,
            {
              id,
              kind: "web-clip",
              title: d.label || d.title || "<" + (d.tag || "section") + ">",
              url: d.url || "",
              tag: d.tag || "section",
              html: d.html,
              css: d.css || "",
              colors: Array.isArray(d.colors) ? d.colors : [],
              font: d.font || "",
              radius: d.radius || "",
              bg: d.bg || "#ffffff",
              text: d.text || "",
              x: Math.round(center.x - w / 2 + (prev.length % 4) * 24),
              y: Math.round(center.y - h / 2 + (prev.length % 4) * 24),
              w,
              h
            }
          ]);
          setSelectedIds([id]);
          toast && toast("“" + (d.label || d.tag || "Bölüm") + "” tasarım sahnesine eklendi");
        }
      };
      addEventListener("message", onMsg);
      return () => removeEventListener("message", onMsg);
    }, [clipMode, pushHistory, viewportCenterWorld, toast]);

    useEffect(() => {
      webFrameRef.current?.contentWindow?.postMessage({ gm: "explorer-cmd", cmd: "clip-mode", on: clipMode }, "*");
    }, [clipMode, webLiveDoc]);

    async function loadLiveWeb(rawUrl, opts = {}) {
      const u = normalizeBookmarkUrl(rawUrl || webInput || "");
      if (!u) {
        if (rawUrl || webInput) setWebError("Geçerli bir web adresi gir (ör. https://stripe.com).");
        return;
      }
      const targetDevice = opts.device || webDevice;
      setWebInput(u);
      setBmPopOpen(false);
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
        const resolvedUrl = page.finalUrl || u;
        if (!opts.fromHistory && !opts.fromBack) {
          setWebHistory((prev) => {
            const head = prev.slice(0, webHistIdx + 1);
            if (head[head.length - 1] === resolvedUrl) {
              setWebHistIdx(head.length - 1);
              return head;
            }
            const next = [...head.slice(-24), resolvedUrl];
            setWebHistIdx(next.length - 1);
            return next;
          });
        }
        setWebPage(page);
        setWebInput(resolvedUrl);
        setClipMode(true);
      } catch (err) {
        if (ctrl?.signal?.aborted) return;
        setWebError(err.message || "Web sayfası yüklenemedi.");
      } finally {
        if (!ctrl || webAbortRef.current === ctrl) setWebLoading(false);
      }
    }

    function navigateWebHistory(delta) {
      const nextIdx = webHistIdx + delta;
      if (nextIdx < 0 || nextIdx >= webHistory.length) return;
      setWebHistIdx(nextIdx);
      loadLiveWeb(webHistory[nextIdx], { fromHistory: true });
    }

    function reloadOrStopWeb() {
      if (webLoading) {
        try { webAbortRef.current?.abort(); } catch {}
        setWebLoading(false);
        return;
      }
      const target = webPage?.finalUrl || webInput;
      if (target) loadLiveWeb(target, { fromHistory: true });
    }

    const currentWebUrl = normalizeBookmarkUrl(webPage?.finalUrl || webInput);
    const activeBookmark = useMemo(
      () => bookmarks.find((b) => sameWebUrl(b.url, currentWebUrl)) || null,
      [bookmarks, currentWebUrl]
    );

    function commitBookmarks(nextList) {
      setBookmarks(nextList);
      writeWebBookmarks(nextList);
    }

    function openBookmarkManager(editItem = null) {
      if (editItem) {
        setBmEditingId(editItem.id);
        setBmTitleDraft(editItem.label);
        setBmUrlDraft(editItem.url);
      } else if (currentWebUrl && !activeBookmark) {
        setBmEditingId(null);
        setBmTitleDraft((webPage?.title || hostLabel(currentWebUrl)).slice(0, 28));
        setBmUrlDraft(currentWebUrl);
      } else {
        setBmEditingId(null);
        setBmTitleDraft("");
        setBmUrlDraft("");
      }
      setBmPopOpen(true);
    }

    function toggleCurrentBookmark() {
      if (!currentWebUrl) {
        openBookmarkManager(null);
        return;
      }
      if (activeBookmark) {
        openBookmarkManager(activeBookmark);
        return;
      }
      const label = (webPage?.title || hostLabel(currentWebUrl)).trim().slice(0, 28) || hostLabel(currentWebUrl);
      const next = [...bookmarks, { id: uid(), label, url: currentWebUrl }];
      commitBookmarks(next);
      toast && toast(`“${label}” sık kullanılanlara eklendi`);
    }

    function saveBookmarkDraft(e) {
      if (e && e.preventDefault) e.preventDefault();
      const norm = normalizeBookmarkUrl(bmUrlDraft);
      if (!norm) {
        toast && toast("Geçerli bir web adresi gir (ör. https://stripe.com)");
        return;
      }
      const label = String(bmTitleDraft || "").trim().slice(0, 28) || hostLabel(norm);
      if (bmEditingId) {
        const next = bookmarks.map((b) => (b.id === bmEditingId ? { ...b, label, url: norm } : b));
        commitBookmarks(next);
        toast && toast(`“${label}” güncellendi`);
      } else {
        const exists = bookmarks.find((b) => sameWebUrl(b.url, norm));
        if (exists) {
          const next = bookmarks.map((b) => (b.id === exists.id ? { ...b, label, url: norm } : b));
          commitBookmarks(next);
          toast && toast(`“${label}” güncellendi`);
        } else {
          commitBookmarks([...bookmarks, { id: uid(), label, url: norm }]);
          toast && toast(`“${label}” sık kullanılanlara eklendi`);
        }
      }
      setBmEditingId(null);
      setBmTitleDraft("");
      setBmUrlDraft("");
      setBmPopOpen(false);
    }

    function removeBookmarkById(id) {
      const target = bookmarks.find((b) => b.id === id);
      const next = bookmarks.filter((b) => b.id !== id);
      commitBookmarks(next);
      if (bmEditingId === id) {
        setBmEditingId(null);
        setBmTitleDraft("");
        setBmUrlDraft("");
      }
      if (target && toast) toast(`“${target.label}” sık kullanılanlardan kaldırıldı`);
    }

    function toggleSuggestedBookmark(sug) {
      const existing = bookmarks.find((b) => sameWebUrl(b.url, sug.url));
      if (existing) {
        removeBookmarkById(existing.id);
      } else {
        commitBookmarks([...bookmarks, { id: uid(), label: sug.label, url: sug.url }]);
        toast && toast(`“${sug.label}” sık kullanılanlara eklendi`);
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
      setItems((prev) => [
        ...prev,
        {
          id,
          kind: "style-dna",
          title: (webPage.title || "Web Stili").slice(0, 38),
          url: webPage.finalUrl || webInput,
          colors,
          fonts,
          text: [webPage.title, fonts.length ? "Font: " + fonts.join(", ") : "", colors.length ? "Palet: " + colors.join(", ") : ""].filter(Boolean).join(" · "),
          x: Math.round(c.x - w / 2 + (prev.length % 4) * 22),
          y: Math.round(c.y - h / 2 + (prev.length % 4) * 22),
          w,
          h
        }
      ]);
      setSelectedIds([id]);
      toast && toast("Site renk ve yazı tipi DNA’sı sahneye eklendi");
    }

    function addWireframe(kind = "mobile", customRect = null) {
      pushHistory();
      const c = viewportCenterWorld();
      const w = customRect ? Math.max(180, Math.round(customRect.w)) : (kind === "mobile" ? 320 : 540);
      const h = customRect ? Math.max(140, Math.round(customRect.h)) : (kind === "mobile" ? 560 : 350);
      const x = customRect ? Math.round(customRect.x) : Math.round(c.x - w / 2);
      const y = customRect ? Math.round(customRect.y) : Math.round(c.y - h / 2);
      const id = uid();
      setItems((prev) => [
        ...prev,
        {
          id,
          kind: "frame",
          frameDevice: kind,
          title: kind === "mobile" ? `Mobil Çerçeve · ${w}×${h}` : `Web Çerçevesi · ${w}×${h}`,
          x,
          y,
          w,
          h,
          colors: []
        }
      ]);
      setSelectedIds([id]);
      setTool("select");
    }

    function addNoteCard(pos = null, tint = "sapphire") {
      pushHistory();
      const c = pos || viewportCenterWorld();
      const w = 250;
      const h = 168;
      const id = uid();
      setItems((prev) => [
        ...prev,
        {
          id,
          kind: "note",
          title: "Tasarım Notu",
          body: "",
          tint,
          x: Math.round(c.x - w / 2),
          y: Math.round(c.y - h / 2),
          w,
          h,
          colors: []
        }
      ]);
      setSelectedIds([id]);
      setTool("select");
    }

    function importCurrentProjectArtboard() {
      if (!hasProjectHtml) return;
      pushHistory();
      const c = viewportCenterWorld();
      const w = device === "mobile" ? 375 : 680;
      const h = device === "mobile" ? 660 : 480;
      const id = uid();
      setItems((prev) => [
        ...prev,
        {
          id,
          kind: "artboard",
          title: (projectTitle || "Mevcut Proje") + " · Canlı",
          html: projectHtml,
          device,
          interactive: false,
          x: Math.round(c.x - w / 2),
          y: Math.round(c.y - h / 2),
          w,
          h,
          colors: []
        }
      ]);
      setSelectedIds([id]);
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

    // Tuval fare / parmak etkileşimi (pan, çizim, ok, çerçeve çizimi, not, pin, kement)
    function onViewportPointerDown(e) {
      if (e.target.closest(".gm-dc-item,.gm-dc-pin,.gm-dc-hud-top,.gm-dc-dock-wrap,.gm-dc-empty-card")) return;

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

      // Seçim kementi (boş tuvalde sürükleyerek çoklu seçim)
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

    // Kart sürükleme + Figma manyetik hizalama + bağlı pinleri birlikte taşıma (iframe korumalı, 60fps rAF)
    function startItemDrag(e, item) {
      if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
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
      try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch {}
      window.GitmappGestures?.setGlobalDrag?.(true);
      const nextSel = e.shiftKey
        ? (selectedIds.includes(item.id) ? selectedIds : [...selectedIds, item.id])
        : (selectedIds.includes(item.id) ? selectedIds : [item.id]);
      setSelectedIds(nextSel);

      const selSet = new Set(nextSel);
      const startX = e.clientX, startY = e.clientY;
      const snapItems = items.map((it) => ({ ...it }));
      const snapPins = pins.map((p) => ({ ...p }));
      const others = snapItems.filter((it) => !selSet.has(it.id));
      let moved = false;
      let rafId = 0;
      let lastEv = null;
      let active = true;

      const commitFrame = () => {
        rafId = 0;
        if (!active || !lastEv) return;
        const z = camRef.current.z;
        let dx = (lastEv.clientX - startX) / z;
        let dy = (lastEv.clientY - startY) / z;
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
            if (Math.abs(tx - o.x) < 6) { dx = o.x - base.x; gx = o.x; }
            else if (Math.abs(tx + base.w - (o.x + o.w)) < 6) { dx = o.x + o.w - base.w - base.x; gx = o.x + o.w; }
            if (Math.abs(ty - o.y) < 6) { dy = o.y - base.y; gy = o.y; }
            else if (Math.abs(ty + base.h - (o.y + o.h)) < 6) { dy = o.y + o.h - base.h - base.y; gy = o.y + o.h; }
          }
        }
        setGuides({ x: gx, y: gy });
        setItems(snapItems.map((it) => selSet.has(it.id) ? { ...it, x: Math.round(it.x + dx), y: Math.round(it.y + dy) } : it));
        setPins(snapPins.map((p) => selSet.has(p.itemId) ? { ...p, x: Math.round(p.x + dx), y: Math.round(p.y + dy) } : p));
      };

      const move = (ev) => {
        if (!active || ev.pointerId !== e.pointerId) return;
        lastEv = ev;
        if (!rafId) rafId = requestAnimationFrame(commitFrame);
      };
      const up = (ev) => {
        if (!active || (ev && ev.pointerId !== undefined && ev.pointerId !== e.pointerId)) return;
        active = false;
        if (rafId) { cancelAnimationFrame(rafId); commitFrame(); }
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        removeEventListener("pointercancel", up);
        window.GitmappGestures?.setGlobalDrag?.(false);
        setGuides({ x: null, y: null });
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
      addEventListener("pointercancel", up);
    }

    function startItemResize(e, item) {
      if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
      e.preventDefault();
      e.stopPropagation();
      try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch {}
      window.GitmappGestures?.setGlobalDrag?.(true);
      pushHistory();
      const startX = e.clientX, startY = e.clientY;
      const sw = item.w, sh = item.h;
      let rafId = 0, lastEv = null, active = true;
      const applySize = () => {
        rafId = 0;
        if (!active || !lastEv) return;
        const z = camRef.current.z;
        const nw = Math.max(150, Math.round(sw + (lastEv.clientX - startX) / z));
        const nh = Math.max(100, Math.round(sh + (lastEv.clientY - startY) / z));
        setItems((prev) => prev.map((it) => it.id === item.id ? { ...it, w: nw, h: nh } : it));
      };
      const move = (ev) => {
        if (!active || ev.pointerId !== e.pointerId) return;
        lastEv = ev;
        if (!rafId) rafId = requestAnimationFrame(applySize);
      };
      const up = (ev) => {
        if (!active || (ev && ev.pointerId !== undefined && ev.pointerId !== e.pointerId)) return;
        active = false;
        if (rafId) { cancelAnimationFrame(rafId); applySize(); }
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        removeEventListener("pointercancel", up);
        window.GitmappGestures?.setGlobalDrag?.(false);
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
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const it of items) {
        minX = Math.min(minX, it.x);
        minY = Math.min(minY, it.y);
        maxX = Math.max(maxX, it.x + it.w);
        maxY = Math.max(maxY, it.y + it.h);
      }
      const pad = 100;
      const z = clamp(Math.min((rect.width - pad * 2) / Math.max(200, maxX - minX), (rect.height - pad * 2) / Math.max(200, maxY - minY)), 0.35, 1.25);
      setCam({
        x: Math.round(rect.width / 2 - ((minX + maxX) / 2) * z),
        y: Math.round(rect.height / 2 - ((minY + maxY) / 2) * z),
        z
      });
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
      setConfirmClear(false);
      toast && toast("Sahne temizlendi (⌘Z ile geri alabilirsin)");
    }

    // ---------- Çerçevesiz Sahne İçi AI Sentez ----------
    async function runCanvasSynthesis(overridePrompt = "", baseArtboard = null) {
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
      pushHistory();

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
      const artId = uid();
      const versionNum = items.filter((it) => it.kind === "artboard").length + 1;

      setItems((prev) => [
        ...prev,
        {
          id: artId,
          kind: "artboard",
          title: `Canlı Tasarım V${versionNum} · ${device === "mobile" ? "Mobil" : device === "tablet" ? "Tablet" : "Web"}`,
          device,
          generating: true,
          html: "",
          interactive: true,
          x: Math.round(anchorX),
          y: Math.round(anchorY),
          w: artW,
          h: artH,
          colors: lockedColors.length ? lockedColors : palette.slice(0, 4)
        }
      ]);
      setSelectedIds([artId]);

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

        const synthesizedPrompt = [
          userGoal || `Tasarım Sahnesi’ndeki görsel ipuçları, web kesitleri, not kartları, el çizimleri ve iğne notlarından eksiksiz çalışan bir ${device === "mobile" ? "mobil uygulama" : "web tasarım"} üret.`,
          notes.length ? "Sahne not kartları:\n" + notes.map((n) => `- ${n.title}: ${n.body}`).join("\n") : "",
          pinBrief.length ? "İğne notları:\n" + pinBrief.map((p) => `#${p.n} (${p.target}): ${p.note}`).join("\n") : "",
          clips.length ? "Web kesit & stil referansları: " + clips.map((c) => `${c.title} [${c.colors.join(",")}]`).join(" · ") : ""
        ].filter(Boolean).join("\n\n");

        const res = await api("POST", "/api/ai/generate", {
          prompt: synthesizedPrompt,
          html: baseArtboard?.html || undefined,
          kind: device === "desktop" ? "site" : "app",
          images,
          designCanvas: {
            device,
            tone,
            radius,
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
        setItems((prev) => prev.filter((it) => it.id !== artId));
        toast && toast(err.message || "Tasarım üretilemedi");
      } finally {
        clearTimeout(stepTimer1);
        clearTimeout(stepTimer2);
        setGenBusy(false);
        setGenStep(0);
      }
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
        class=${"gm-dc-root" + (embedded ? " embedded" : "")}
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
            onPointerDown=${onViewportPointerDown}
            onPointerMove=${onViewportPointerMoveTouch}
            onPointerUp=${onViewportPointerEndTouch}
            onPointerCancel=${onViewportPointerEndTouch}
            onWheel=${onViewportWheel}
            role="application"
            aria-label="Tasarım Sahnesi"
          >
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
                      if (next && !webLiveDoc && !webLoading && auth?.user && webInput.trim()) loadLiveWeb(webInput);
                      else if (next && !webInput.trim()) setTimeout(() => webUrlRef.current?.focus(), 180);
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

            <!-- Boş Sahne Başlangıç Kartı -->
            ${isEmpty && html`
              <div class="gm-dc-empty-hint">
                <div class="gm-dc-empty-card">
                  <div class="gm-dc-empty-ic"><${Icon} n="sparkles" s=${22}/></div>
                  <h2>Tasarım Sahnen Hazır</h2>
                  <p>Sağdan canlı bir web sitesi açıp beğendiğin bölümü veya stil DNA’sını tek tıkla sahneye al, <b>⌘V</b> ile ekran görüntüsü yapıştır, not kartı veya çizim ekle — yapay zekâ hepsini çalışan tasarıma dönüştürsün.</p>
                  <div class="gm-dc-empty-acts">
                    <button type="button" class="gm-dc-btn accent" onClick=${() => { setWebOpen(true); if (!webLiveDoc && !webLoading && auth?.user && webInput.trim()) loadLiveWeb(webInput); else if (!webInput.trim()) setTimeout(() => webUrlRef.current?.focus(), 180); }}>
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
            <div class="gm-dc-world" style=${{ transform: `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.z})` }}>
              ${guides.x !== null && html`<div class="gm-dc-guide-x" style=${{ left: guides.x + "px" }}></div>`}
              ${guides.y !== null && html`<div class="gm-dc-guide-y" style=${{ top: guides.y + "px" }}></div>`}
              ${marquee && html`<div class="gm-dc-marquee" style=${{ left: marquee.x + "px", top: marquee.y + "px", width: marquee.w + "px", height: marquee.h + "px" }}></div>`}
              ${draftFrame && draftFrame.w > 10 && draftFrame.h > 10 && html`
                <div class="gm-dc-draft-frame" style=${{ left: draftFrame.x + "px", top: draftFrame.y + "px", width: draftFrame.w + "px", height: draftFrame.h + "px" }}>
                  <span>${Math.round(draftFrame.w)}×${Math.round(draftFrame.h)}</span>
                </div>
              `}

              <!-- Taşınabilir Kartlar -->
              ${items.map((it) => html`
                <article
                  key=${it.id}
                  class="gm-dc-item"
                  data-kind=${it.kind}
                  data-tint=${it.tint || "neutral"}
                  data-selected=${selectedIds.includes(it.id)}
                  data-generating=${!!it.generating}
                  data-interactive=${!!it.interactive}
                  style=${{ transform: `translate3d(${it.x}px, ${it.y}px, 0)`, width: it.w + "px", height: it.h + "px" }}
                  onPointerDown=${(e) => startItemDrag(e, it)}
                >
                  <div class="gm-dc-item-head">
                    <span class="gm-dc-item-tag" title=${it.title}>
                      <${Icon} n=${it.kind === "artboard" ? "sparkles" : it.kind === "web-clip" ? "globe" : it.kind === "style-dna" ? "palette" : it.kind === "note" ? "type" : it.kind === "frame" ? (it.frameDevice === "desktop" ? "monitor" : "phone") : "image"} s=${11}/>
                      <span>${it.title}</span>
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
                          class="gm-dc-mini hi"
                          title="Tasarım Stüdyosu öğe düzenleyicisinde aç"
                          onClick=${(e) => {
                            e.stopPropagation();
                            if (onSwitchToElementEdit) onSwitchToElementEdit(it.html);
                            else if (onPromoteToStudio) onPromoteToStudio({ html: it.html, title: boardTitle, openDesign: true, device: it.device });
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
                            onPromoteToStudio && onPromoteToStudio({ html: it.html, title: boardTitle, openDesign: false, device: it.device, save: true });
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
                          pushHistory();
                          setItems((prev) => prev.filter((x) => x.id !== it.id));
                          setPins((prev) => prev.filter((p) => p.itemId !== it.id));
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
                          placeholder="Özellik, kullanıcı akışı veya tasarım talimatı yaz… Yapay zekâ sentezde bunu doğrudan uygular."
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
                          ${GEN_STEPS.map((st, idx) => html`
                            <span key=${st} class=${idx <= genStep ? "on" : ""}>
                              <${Icon} n=${idx < genStep ? "check" : "sparkles"} s=${13}/> ${st}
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
              `)}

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

            <!-- Alt Yüzen Araç Çubuğu + AI Sentez Paneli -->
            <div class="gm-dc-dock-wrap">
              ${synthOpen && html`
                <form class="gm-dc-synth-panel" onSubmit=${(e) => { e.preventDefault(); runCanvasSynthesis(); }}>
                  <div class="gm-dc-synth-bar">
                    <${Icon} n="sparkles" s=${16}/>
                    <input
                      type="text"
                      aria-label="Tasarım hedefi (isteğe bağlı)"
                      placeholder="Hedefini yaz: ör. ‘Bu kesitler ve notlarla temiz bir randevu uygulaması üret’…"
                      value=${synthGoal}
                      onInput=${(e) => setSynthGoal(e.target.value)}
                    />
                    <button type="submit" class="gm-dc-btn joy" disabled=${genBusy}>
                      ${genBusy ? "Oluşturuluyor…" : "Oluştur"}
                    </button>
                    <button type="button" class="gm-dc-btn ic" aria-label="Kapat" onClick=${() => setSynthOpen(false)}>
                      <${Icon} n="x" s=${15}/>
                    </button>
                  </div>
                  <div class="gm-dc-synth-meta">
                    <div class="gm-dc-synth-pills">
                      ${stats.images > 0 && html`<span class="gm-dc-synth-badge">${stats.images} görsel</span>`}
                      ${stats.clips > 0 && html`<span class="gm-dc-synth-badge">${stats.clips} web stili</span>`}
                      ${stats.notes > 0 && html`<span class="gm-dc-synth-badge">${stats.notes} not kartı</span>`}
                      ${stats.pins > 0 && html`<span class="gm-dc-synth-badge">${stats.pins} iğne notu</span>`}
                      ${stats.strokes > 0 && html`<span class="gm-dc-synth-badge">${stats.strokes} çizim</span>`}
                      ${!stats.images && !stats.clips && !stats.notes && !stats.pins && !stats.strokes && html`
                        ${SYNTH_PRESETS.map((p) => html`
                          <button type="button" key=${p} class="gm-dc-chip" onClick=${() => setSynthGoal(p)}>${p}</button>
                        `)}
                      `}
                    </div>
                    <span>${device === "mobile" ? "Mobil" : device === "tablet" ? "Tablet" : "Web"} · ${tone === "dark" ? "Koyu" : tone === "vibrant" ? "Neşeli" : "Açık"}</span>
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
                  disabled=${genBusy}
                  onClick=${() => setSynthOpen((v) => !v)}
                >
                  <${Icon} n="sparkles" s=${15}/>
                  <span>${genBusy ? "Üretiliyor…" : selectionCount ? `Uygula (${selectionCount})` : "Tasarıma Uygula"}</span>
                </button>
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
              <!-- Chrome tarzı gezinti ve adres çubuğu -->
              <div class="gm-dc-chrome-nav" role="toolbar" aria-label="Web gezinti çubuğu">
                <div class="gm-dc-chrome-navbtns">
                  <button
                    type="button"
                    class="gm-dc-chrome-btn"
                    disabled=${webHistIdx <= 0}
                    aria-label="Geri"
                    title="Geri"
                    onClick=${() => navigateWebHistory(-1)}
                  ><${Icon} n="arrowLeft" s=${15}/></button>
                  <button
                    type="button"
                    class="gm-dc-chrome-btn"
                    disabled=${webHistIdx < 0 || webHistIdx >= webHistory.length - 1}
                    aria-label="İleri"
                    title="İleri"
                    onClick=${() => navigateWebHistory(1)}
                  ><${Icon} n="arrowRight" s=${15}/></button>
                  <button
                    type="button"
                    class="gm-dc-chrome-btn"
                    disabled=${!webLoading && !currentWebUrl}
                    aria-label=${webLoading ? "Yüklemeyi durdur" : "Sayfayı yenile"}
                    title=${webLoading ? "Durdur" : "Yenile"}
                    onClick=${reloadOrStopWeb}
                  ><${Icon} n=${webLoading ? "x" : "refresh"} s=${14}/></button>
                </div>

                <form
                  class="gm-dc-omnibox"
                  onSubmit=${(e) => {
                    e.preventDefault();
                    loadLiveWeb(webInput);
                  }}
                >
                  <span class="gm-dc-omni-sec" aria-hidden="true" title=${/^https:\/\//i.test(currentWebUrl) ? "Güvenli bağlantı (HTTPS)" : "Web adresi"}>
                    <${Icon} n=${/^https:\/\//i.test(currentWebUrl) ? "lock" : "globe"} s=${13}/>
                  </span>
                  <input
                    ref=${webUrlRef}
                    class="gm-dc-weburl"
                    type="text"
                    inputMode="url"
                    spellCheck="false"
                    autoCapitalize="none"
                    autoCorrect="off"
                    aria-label="Canlı web adresi"
                    placeholder="Adres yaz (örn. stripe.com)"
                    value=${webInput}
                    onInput=${(e) => setWebInput(e.target.value)}
                  />
                  <button
                    type="button"
                    class="gm-dc-star-btn"
                    data-saved=${!!activeBookmark}
                    aria-pressed=${!!activeBookmark}
                    aria-label=${activeBookmark ? "Sık kullanılanı düzenle veya kaldır" : "Sık kullanılanlara ekle"}
                    title=${activeBookmark ? "Sık kullanılanı düzenle" : "Sık kullanılanlara ekle"}
                    onClick=${toggleCurrentBookmark}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill=${activeBookmark ? "currentColor" : "none"} stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                    </svg>
                  </button>
                  <button
                    type="submit"
                    class="gm-dc-go-btn"
                    disabled=${webLoading || !webInput.trim()}
                    aria-label="Web adresine git"
                    title="Git"
                  >
                    <${Icon} n="arrowRight" s=${13}/>
                  </button>
                </form>

                <div class="gm-dc-chrome-utils">
                  <button
                    type="button"
                    class=${"gm-dc-chrome-btn" + (webDevice === "mobile" ? " active" : "")}
                    aria-pressed=${webDevice === "mobile"}
                    aria-label=${webDevice === "mobile" ? "Masaüstü görünümüne geç" : "Mobil görünümüne geç"}
                    title=${webDevice === "mobile" ? "Mobil görünüm açık · Masaüstüne geç" : "Masaüstü görünümü · Mobile geç"}
                    onClick=${() => {
                      const nextDev = webDevice === "desktop" ? "mobile" : "desktop";
                      setWebDevice(nextDev);
                      if (webLiveDoc) loadLiveWeb(webPage?.finalUrl || webInput, { device: nextDev, fromHistory: true });
                    }}
                  ><${Icon} n=${webDevice === "mobile" ? "phone" : "monitor"} s=${15}/></button>
                  <button
                    type="button"
                    class="gm-dc-chrome-btn"
                    aria-label="Web önizlemeyi kapat"
                    title="Kapat"
                    onClick=${() => setWebOpen(false)}
                  ><${Icon} n="x" s=${15}/></button>
                </div>
              </div>

              <!-- Chrome Sık Kullanılanlar Çubuğu (yalnızca kullanıcının ekledikleri) -->
              <div class="gm-dc-bmbar" role="navigation" aria-label="Sık kullanılanlar">
                <div class="gm-dc-bmlist">
                  ${bookmarks.length === 0 ? html`
                    <span class="gm-dc-bm-empty">Sık kullanılanlar boş · yıldızla veya istersen ekle</span>
                  ` : bookmarks.map((b) => {
                    const isCur = sameWebUrl(b.url, currentWebUrl);
                    const letter = (b.label || hostLabel(b.url)).charAt(0).toUpperCase();
                    return html`
                      <span key=${b.id} class=${"gm-dc-bm-item" + (isCur ? " active" : "")}>
                        <button
                          type="button"
                          class="gm-dc-bm-link"
                          aria-current=${isCur ? "page" : undefined}
                          title=${b.url}
                          onClick=${() => loadLiveWeb(b.url)}
                        >
                          <span class="gm-dc-bm-mono" aria-hidden="true">${letter}</span>
                          <span>${b.label}</span>
                        </button>
                        <button
                          type="button"
                          class="gm-dc-bm-del"
                          aria-label=${`${b.label} sık kullanılanını kaldır`}
                          title="Kaldır"
                          onClick=${(e) => {
                            e.stopPropagation();
                            removeBookmarkById(b.id);
                          }}
                        ><${Icon} n="x" s=${11}/></button>
                      </span>
                    `;
                  })}
                </div>
                <button
                  type="button"
                  class=${"gm-dc-bm-add" + (bmPopOpen ? " on" : "")}
                  aria-expanded=${bmPopOpen}
                  aria-label="Sık kullanılanları yönet veya ekle"
                  title="Sık kullanılan ekle / önerilenler"
                  onClick=${() => (bmPopOpen ? setBmPopOpen(false) : openBookmarkManager(null))}
                >
                  <${Icon} n="plus" s=${12}/>
                  <span>Ekle</span>
                </button>
              </div>

              ${bmPopOpen && html`
                <div class="gm-dc-bmpop" role="dialog" aria-label="Sık kullanılanlar yöneticisi">
                  <div class="gm-dc-bmpop-head">
                    <strong>${bmEditingId ? "Sık Kullanılanı Düzenle" : "Sık Kullanılanlara Ekle"}</strong>
                    <button type="button" class="gm-dc-chrome-btn sm" aria-label="Kapat" onClick=${() => setBmPopOpen(false)}>
                      <${Icon} n="x" s=${13}/>
                    </button>
                  </div>
                  <form class="gm-dc-bmpop-form" onSubmit=${saveBookmarkDraft}>
                    <input
                      type="text"
                      aria-label="Sık kullanılan adı"
                      placeholder="Başlık (isteğe bağlı, ör. Stripe)"
                      value=${bmTitleDraft}
                      onInput=${(e) => setBmTitleDraft(e.target.value)}
                    />
                    <input
                      type="text"
                      inputMode="url"
                      aria-label="Sık kullanılan adresi"
                      placeholder="https://ornek.com"
                      value=${bmUrlDraft}
                      onInput=${(e) => setBmUrlDraft(e.target.value)}
                    />
                    <div class="gm-dc-bmpop-acts">
                      ${bmEditingId && html`
                        <button type="button" class="gm-dc-btn outline danger-soft" onClick=${() => { removeBookmarkById(bmEditingId); setBmPopOpen(false); }}>Kaldır</button>
                      `}
                      <button type="submit" class="gm-dc-btn accent">${bmEditingId ? "Güncelle" : "Kaydet"}</button>
                    </div>
                  </form>
                  <div class="gm-dc-bmpop-sec">
                    <span class="gm-dc-bmpop-lbl">Önerilen siteler · istersen ekle</span>
                    <div class="gm-dc-bm-sugs">
                      ${WEB_SUGGESTIONS.map((s) => {
                        const saved = bookmarks.some((b) => sameWebUrl(b.url, s.url));
                        return html`
                          <button
                            key=${s.url}
                            type="button"
                            class=${"gm-dc-bm-sug" + (saved ? " saved" : "")}
                            aria-pressed=${saved}
                            onClick=${() => toggleSuggestedBookmark(s)}
                          >
                            <${Icon} n=${saved ? "check" : "plus"} s=${11}/>
                            <span>${s.label}</span>
                          </button>
                        `;
                      })}
                    </div>
                  </div>
                </div>
              `}

              ${webLoading && html`<div class="gm-dc-chrome-progress" aria-hidden="true"><span></span></div>`}
            </div>

            ${webLiveDoc && html`
              <div class="gm-dc-clip-banner">
                <span>${clipMode ? "Beğendiğin bölüme tıkla → sahneye düşer" : "Gezinme modu · bağlantılara tıklayabilirsin"}</span>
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
                    <button type="button" class="gm-dc-btn outline" onClick=${reloadOrStopWeb}>Vazgeç</button>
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
                    <p style=${{ margin: 0 }}>Yukarıdaki adres çubuğundan bir site aç veya kendi sık kullanılanlarından seç; beğendiğin bölümü ve stil DNA’sını tek tıkla sahneye aktar.</p>
                    <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" }}>
                      ${currentWebUrl ? html`
                        <button type="button" class="gm-dc-btn accent" onClick=${() => loadLiveWeb(currentWebUrl)}>
                          <${Icon} n="globe" s=${14}/> ${hostLabel(currentWebUrl)} Aç
                        </button>
                      ` : html`
                        <button type="button" class="gm-dc-btn accent" onClick=${() => webUrlRef.current?.focus()}>
                          <${Icon} n="search" s=${14}/> Adres Gir
                        </button>
                      `}
                      <button type="button" class="gm-dc-btn outline" onClick=${() => openBookmarkManager(null)}>
                        <${Icon} n="plus" s=${13}/> Sık Kullanılanlar
                      </button>
                    </div>
                  </div>
                </div>
              `}
            </div>
          </aside>
        </div>
      </div>
    `;
  }

  return { DesignCanvas };
};
