/* Gitmapp v6.72.0 — Beyaz Tasarım Sahnesi (Figma + Apple Freeform + AI Studio)
 * Saf beyaz sonsuz tuval, sağda açılır Canlı Web Önizleme & Bölüm Kesici,
 * Apple hassasiyetinde parmak/fare taşıma + hizalama, ⌘V yapıştırma, el çizimi/ok/çerçeve,
 * ChatGPT tarzı numaralı iğne notları ve çerçevesiz sahne içi canlı AI Artboard sentezi.
 */
window.GitmappDesignCanvas = function ({ React, html, Icon, api, LS, toast, openAuth }) {
  const { useState, useEffect, useRef, useCallback, useMemo } = React;

  const INK_COLORS = ["#0f172a", "#2563eb", "#7c3aed", "#ec4899", "#10b981", "#f59e0b"];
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
  const GEN_STEPS = [
    "Ekran görüntüleri, web kesitleri ve notlar okunuyor…",
    "Renk paleti, tipografi ve el çizimi yerleşimi sentezleniyor…",
    "Çalışan arayüz sahne içinde oluşturuluyor…"
  ];

  const uid = () => "dc_" + Math.random().toString(36).slice(2, 10);

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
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
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = c.toDataURL("image/jpeg", 0.84);
          // Küçük örneklemeyle baskın 4 rengi otomatik çıkar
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
        .filter((hex) => hex !== "#ffffff" && hex !== "#f0f0f0")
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

  async function renderBoardComposite(items, strokes, pins) {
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
    const pad = 40;
    const bw = Math.max(240, maxX - minX + pad * 2);
    const bh = Math.max(240, maxY - minY + pad * 2);
    const scale = Math.min(1, 1024 / Math.max(bw, bh));
    const cw = Math.max(240, Math.round(bw * scale));
    const ch = Math.max(240, Math.round(bh * scale));

    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fafbfd";
    ctx.fillRect(0, 0, cw, ch);
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-minX + pad, -minY + pad);

    // 1. Kartlar
    for (const it of items) {
      ctx.save();
      ctx.fillStyle = it.kind === "frame" ? "#ffffff" : (it.bg || "#ffffff");
      ctx.strokeStyle = it.kind === "frame" ? "#6366f1" : "#cbd5e1";
      ctx.lineWidth = it.kind === "frame" ? 2.5 : 1.5;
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
        ctx.fillStyle = "#0f172a";
        ctx.font = "600 14px system-ui,sans-serif";
        ctx.fillText(String(it.title || it.label || it.kind).slice(0, 40), it.x + 14, it.y + 26);
        if (it.text) {
          ctx.fillStyle = "#475569";
          ctx.font = "400 12px system-ui,sans-serif";
          ctx.fillText(String(it.text).slice(0, 64), it.x + 14, it.y + 48);
        }
        if (Array.isArray(it.colors) && it.colors.length) {
          it.colors.slice(0, 5).forEach((hx, idx) => {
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
      ctx.strokeStyle = st.color || "#0f172a";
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
      ctx.fillStyle = "#2563eb";
      ctx.beginPath();
      ctx.arc(pin.x, pin.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 13px system-ui,sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(idx + 1), pin.x, pin.y);
      ctx.restore();
    });

    ctx.restore();
    return canvas.toDataURL("image/jpeg", 0.82);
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
    const [tool, setTool] = useState("select"); // select | hand | pen | arrow | frame | comment | eraser
    const [inkColor, setInkColor] = useState("#2563eb");
    const [inkSize, setInkSize] = useState(3);
    const [device, setDevice] = useState("mobile"); // mobile | tablet | desktop
    const [tone, setTone] = useState("light"); // light | dark | vibrant
    const [radius, setRadius] = useState("soft"); // sharp | soft | pill
    const [lockedColors, setLockedColors] = useState([]);

    const [history, setHistory] = useState([]);
    const [redoStack, setRedoStack] = useState([]);
    const [guides, setGuides] = useState({ x: null, y: null });
    const [marquee, setMarquee] = useState(null);
    const [draftStroke, setDraftStroke] = useState(null);
    const [panning, setPanning] = useState(false);

    // Sentez çubuğu & sahne içi üretim
    const [synthOpen, setSynthOpen] = useState(false);
    const [synthGoal, setSynthGoal] = useState("");
    const [genBusy, setGenBusy] = useState(false);
    const [genStep, setGenStep] = useState(0);

    // Sağ açılır Canlı Web Önizleme & Bölüm Kesici
    const [webOpen, setWebOpen] = useState(false);
    const [webInput, setWebInput] = useState("https://stripe.com");
    const [webLiveDoc, setWebLiveDoc] = useState("");
    const [webLoading, setWebLoading] = useState(false);
    const [webError, setWebError] = useState("");
    const [clipMode, setClipMode] = useState(false);

    const viewportRef = useRef(null);
    const fileInputRef = useRef(null);
    const webFrameRef = useRef(null);
    const spaceHeld = useRef(false);
    const camRef = useRef(cam);
    camRef.current = cam;

    // Otomatik taslak kaydı (görselleri çok büyütmeden güvenli sınırla)
    useEffect(() => {
      const compactItems = items.slice(-24).map((it) => ({
        ...it,
        generating: false,
        css: it.css ? it.css.slice(0, 20000) : undefined
      }));
      LS.set(storageKey, { title: boardTitle, items: compactItems, strokes: strokes.slice(-80), pins: pins.slice(-30) });
    }, [storageKey, boardTitle, items, strokes, pins]);

    // Mevcut proje HTML'i varsa ve tahta boşsa, isteğe bağlı olarak 1 tıkta artboard getirme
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

    // Sahneden otomatik toplanan renk paleti
    const palette = useMemo(() => {
      const all = [];
      const seen = new Set();
      for (const it of items) {
        for (const c of (it.colors || [])) {
          if (/^#[0-9a-f]{6}$/i.test(c) && !seen.has(c.toLowerCase())) {
            seen.add(c.toLowerCase());
            all.push(c);
          }
        }
      }
      return all.slice(0, 8);
    }, [items]);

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
      toast && toast(list.length > 1 ? list.length + " görsel sahneye eklendi" : "Ekran görüntüsü beyaz sahneye eklendi");
    }, [pushHistory, viewportCenterWorld, toast]);

    // ⌘V / Ctrl+V panodan ekran görüntüsü yapıştırma + kısayollar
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
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
          e.preventDefault();
          if (e.shiftKey) redo(); else undo();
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
        const k = e.key.toLowerCase();
        if (!e.metaKey && !e.ctrlKey && !e.altKey) {
          if (k === "v") setTool("select");
          else if (k === "h") setTool("hand");
          else if (k === "p") setTool("pen");
          else if (k === "a") setTool("arrow");
          else if (k === "f") setTool("frame");
          else if (k === "c") setTool("comment");
          else if (k === "e") setTool("eraser");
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
    }, [addImageFiles, selectedIds, undo, redo, pushHistory]);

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
          const w = clamp(Math.round(d.width || 340), 220, 420);
          const h = clamp(Math.round(d.height || 240), 150, 380);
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
          toast && toast("“" + (d.label || d.tag || "Bölüm") + "” beyaz sahneye eklendi ✨");
        }
      };
      addEventListener("message", onMsg);
      return () => removeEventListener("message", onMsg);
    }, [clipMode, pushHistory, viewportCenterWorld, toast]);

    useEffect(() => {
      webFrameRef.current?.contentWindow?.postMessage({ gm: "explorer-cmd", cmd: "clip-mode", on: clipMode }, "*");
    }, [clipMode, webLiveDoc]);

    async function loadLiveWeb(rawUrl) {
      let u = String(rawUrl || webInput || "").trim();
      if (!u) return;
      if (!/^https?:\/\//i.test(u)) u = "https://" + u;
      setWebInput(u);
      if (!auth?.user) {
        setWebError("Canlı web önizleme ve bölüm kesici için giriş yapmalısın.");
        return;
      }
      setWebLoading(true);
      setWebError("");
      try {
        const res = await api("POST", "/api/explorer/live", { url: u, mode: "desktop" });
        setWebLiveDoc(res.html || "");
        setClipMode(true);
      } catch (err) {
        setWebError(err.message || "Web sayfası yüklenemedi.");
      } finally {
        setWebLoading(false);
      }
    }

    function addWireframe(kind = "mobile") {
      pushHistory();
      const c = viewportCenterWorld();
      const w = kind === "mobile" ? 320 : 520;
      const h = kind === "mobile" ? 560 : 340;
      const id = uid();
      setItems((prev) => [
        ...prev,
        {
          id,
          kind: "frame",
          frameDevice: kind,
          title: kind === "mobile" ? "Mobil Çerçeve · 390×844" : "Web Çerçevesi · 1440",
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
      toast && toast("Mevcut proje beyaz sahneye artboard olarak alındı");
    }

    function addPinAt(wx, wy, itemId = null, targetLabel = "Sahne") {
      pushHistory();
      const id = uid();
      setPins((prev) => [...prev, { id, x: Math.round(wx), y: Math.round(wy), itemId, target: targetLabel, note: "" }]);
      setOpenPinId(id);
      setTool("select");
    }

    // Tuval fare / parmak etkileşimi (pan, çizim, ok, çerçeve, pin, kement)
    function onViewportPointerDown(e) {
      if (e.target.closest(".gm-dc-item,.gm-dc-pin,.gm-dc-topbar,.gm-dc-dnabar,.gm-dc-dock-wrap,.gm-dc-empty-card")) return;
      setOpenPinId(null);
      const pt = screenToWorld(e.clientX, e.clientY);

      if (tool === "hand" || spaceHeld.current || e.button === 1) {
        e.preventDefault();
        setPanning(true);
        const startX = e.clientX, startY = e.clientY;
        const startCam = { ...camRef.current };
        const move = (ev) => {
          setCam({ ...startCam, x: startCam.x + (ev.clientX - startX), y: startCam.y + (ev.clientY - startY) });
        };
        const up = () => {
          removeEventListener("pointermove", move);
          removeEventListener("pointerup", up);
          setPanning(false);
        };
        addEventListener("pointermove", move);
        addEventListener("pointerup", up);
        return;
      }

      if (tool === "comment") {
        e.preventDefault();
        addPinAt(pt.x, pt.y, null, "Genel Sahne");
        return;
      }

      if (tool === "frame") {
        e.preventDefault();
        addWireframe(device === "desktop" ? "desktop" : "mobile");
        return;
      }

      if (tool === "pen" || tool === "arrow") {
        e.preventDefault();
        const isArrow = tool === "arrow";
        let pts = [pt];
        setDraftStroke({ id: uid(), type: isArrow ? "arrow" : "pen", color: inkColor, size: inkSize, points: pts });
        const move = (ev) => {
          const np = screenToWorld(ev.clientX, ev.clientY);
          pts = isArrow ? [pt, np] : [...pts, np];
          setDraftStroke({ id: "draft", type: isArrow ? "arrow" : "pen", color: inkColor, size: inkSize, points: pts });
        };
        const up = () => {
          removeEventListener("pointermove", move);
          removeEventListener("pointerup", up);
          setDraftStroke(null);
          if (pts.length >= 2) {
            pushHistory();
            setStrokes((prev) => [...prev, { id: uid(), type: isArrow ? "arrow" : "pen", color: inkColor, size: inkSize, points: pts }]);
          }
        };
        addEventListener("pointermove", move);
        addEventListener("pointerup", up);
        return;
      }

      // Seçim kementi (boş tuvalde sürükleyerek çoklu seçim)
      if (tool === "select") {
        setSelectedIds([]);
        const start = pt;
        const move = (ev) => {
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
          setMarquee(null);
        };
        addEventListener("pointermove", move);
        addEventListener("pointerup", up);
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

    // Kart sürükleme + Figma manyetik hizalama + bağlı pinleri birlikte taşıma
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
      const others = snapItems.filter((it) => !selSet.has(it.id));
      let moved = false;

      const move = (ev) => {
        const z = camRef.current.z;
        let dx = (ev.clientX - startX) / z;
        let dy = (ev.clientY - startY) / z;
        if (!moved && Math.hypot(dx, dy) > 2) {
          moved = true;
          pushHistory();
        }
        // Figma akıllı hizalama (6px manyetik tutma)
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
      const up = () => {
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        setGuides({ x: null, y: null });
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
    }

    function startItemResize(e, item) {
      e.preventDefault();
      e.stopPropagation();
      pushHistory();
      const startX = e.clientX, startY = e.clientY;
      const sw = item.w, sh = item.h;
      const move = (ev) => {
        const z = camRef.current.z;
        const nw = Math.max(140, Math.round(sw + (ev.clientX - startX) / z));
        const nh = Math.max(100, Math.round(sh + (ev.clientY - startY) / z));
        setItems((prev) => prev.map((it) => it.id === item.id ? { ...it, w: nw, h: nh } : it));
      };
      const up = () => {
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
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
      const pad = 90;
      const z = clamp(Math.min((rect.width - pad * 2) / Math.max(200, maxX - minX), (rect.height - pad * 2) / Math.max(200, maxY - minY)), 0.35, 1.25);
      setCam({
        x: Math.round(rect.width / 2 - ((minX + maxX) / 2) * z),
        y: Math.round(rect.height / 2 - ((minY + maxY) / 2) * z),
        z
      });
    }

    // ---------- Çerçevesiz Sahne İçi Sihirli AI Sentez ----------
    async function runCanvasSynthesis(overridePrompt = "", baseArtboard = null) {
      if (genBusy) return;
      if (!auth?.user) {
        openAuth && openAuth("Beyaz sahneden yapay zekâyla tasarım üretmek için giriş yap.");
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
        toast && toast("Sahneye en az bir kesit, ekran görüntüsü, çizim, not veya kısa hedef ekle");
        return;
      }

      setGenBusy(true);
      setGenStep(0);
      setSynthOpen(false);
      pushHistory();

      // Yeni artboard'ı seçili parçaların hemen sağına çerçevesiz yerleştir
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
        // 1. Tahta kompozitini ve bireysel ekran görüntülerini hazırla (en fazla 6 görsel)
        const images = [];
        const boardData = await renderBoardComposite(scopeItems, strokes, scopePins);
        if (boardData && boardData.length < 680000) {
          images.push({ data: boardData, role: "board", n: 1 });
        }
        for (const it of scopeItems.filter((x) => x.kind === "image" && x.dataUrl).slice(0, 5)) {
          if (it.dataUrl.length < 680000) {
            images.push({ data: it.dataUrl, role: "ref", n: images.length + 1 });
          }
        }

        const activeColors = lockedColors.length ? lockedColors : palette.slice(0, 6);
        const clips = scopeItems.filter((x) => x.kind === "web-clip").slice(0, 6).map((c) => ({
          title: c.title,
          tag: c.tag,
          font: c.font,
          radius: c.radius,
          colors: c.colors,
          text: c.text
        }));
        const pinBrief = scopePins.map((p, idx) => ({ n: idx + 1, target: p.target, note: p.note })).filter((p) => p.note);

        const synthesizedPrompt = [
          userGoal || `Beyaz Tasarım Sahnesi’ndeki görsel ipuçları, web kesitleri, el çizimleri ve iğne notlarından eksiksiz çalışan bir ${device === "mobile" ? "mobil uygulama" : "web tasarım"} üret.`,
          pinBrief.length ? "İğne notları:\n" + pinBrief.map((p) => `#${p.n} (${p.target}): ${p.note}`).join("\n") : "",
          clips.length ? "Web kesit stilleri: " + clips.map((c) => `${c.title} [${c.colors.join(",")}]`).join(" · ") : ""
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
            clips,
            hasSketch: strokes.length > 0
          }
        });

        const htmlOut = res.html || "";
        if (!htmlOut) throw new Error("Yapay zekâ tasarım çıktısı döndürmedi.");

        setItems((prev) => prev.map((it) => it.id === artId ? { ...it, generating: false, html: htmlOut, interactive: true } : it));
        toast && toast(`Canlı Tasarım V${versionNum} sahnede hazır ✨`);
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

    function openArtboardNewTab(artHtml) {
      try {
        const b = new Blob([artHtml], { type: "text/html" });
        const u = URL.createObjectURL(b);
        window.open(u, "_blank", "noopener,noreferrer");
        setTimeout(() => URL.revokeObjectURL(u), 15000);
      } catch {}
    }

    const selectionCount = selectedIds.filter((id) => items.some((it) => it.id === id && it.kind !== "artboard")).length;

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
            onPointerDown=${onViewportPointerDown}
            onWheel=${onViewportWheel}
            role="application"
            aria-label="Beyaz Tasarım Sahnesi"
          >
            <!-- Üst Yüzen Figma / Apple Kontrol Barı -->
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
                <button type="button" class="gm-dc-btn" aria-label="Sahneyi sığdır" title="Tüm parçaları ekrana sığdır" onClick=${fitView}>%${Math.round(cam.z * 100)}</button>
              </div>

              <div class="gm-dc-pillbar">
                ${hasProjectHtml && html`
                  <button type="button" class="gm-dc-btn" title="Mevcut Stüdyo projesini sahneye artboard olarak getir" onClick=${importCurrentProjectArtboard}>
                    <${Icon} n="layout" s=${15}/>
                    <span class="hide-sm">Projeyi Al</span>
                  </button>
                `}
                <button
                  type="button"
                  class=${"gm-dc-btn" + (webOpen ? " accent" : "")}
                  aria-pressed=${webOpen}
                  onClick=${() => {
                    const next = !webOpen;
                    setWebOpen(next);
                    if (next && !webLiveDoc && auth?.user) loadLiveWeb(webInput);
                  }}
                >
                  <${Icon} n="globe" s=${15}/>
                  <span class="hide-sm">Web Önizleme</span>
                </button>
              </div>
            </div>

            <!-- Canlı DNA & Stil Çubuğu -->
            <div class="gm-dc-dnabar" role="toolbar" aria-label="Tasarım renk ve biçim ayarları">
              <div class="gm-dc-swatches" role="group" aria-label="Sahneden toplanan renkler">
                ${(palette.length ? palette : ["#2563eb", "#7c3aed", "#0f172a", "#10b981"]).map((hx) => html`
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

            <!-- Boş Sahne Neşeli Başlangıç İpucu -->
            ${!items.length && !strokes.length && !pins.length && html`
              <div class="gm-dc-empty-hint">
                <div class="gm-dc-empty-card">
                  <div class="gm-dc-empty-ic"><${Icon} n="sparkles" s=${24}/></div>
                  <h2>Beyaz Tasarım Sahnen Hazır</h2>
                  <p>Sağdan bir web sitesi açıp beğendiğin bölümü tek tıkla buraya düşür, <b>⌘V</b> ile ekran görüntüsü yapıştır, elinle çiz veya iğne notu bırak — yapay zekâ hepsini canlı tasarıma dönüştürsün.</p>
                  <div class="gm-dc-empty-acts">
                    <button type="button" class="gm-dc-btn accent" onClick=${() => { setWebOpen(true); if (!webLiveDoc && auth?.user) loadLiveWeb(webInput); }}>
                      <${Icon} n="globe" s=${15}/> Web’den Alan Kes
                    </button>
                    <button type="button" class="gm-dc-btn" style=${{ borderColor: "rgba(15,23,42,.14)" }} onClick=${() => fileInputRef.current?.click()}>
                      <${Icon} n="image" s=${15}/> Ekran Görüntüsü Ekle
                    </button>
                    <button type="button" class="gm-dc-btn" style=${{ borderColor: "rgba(15,23,42,.14)" }} onClick=${() => addWireframe("mobile")}>
                      <${Icon} n="phone" s=${15}/> Mobil Çerçeve
                    </button>
                  </div>
                </div>
              </div>
            `}

            <!-- Sonsuz Tuval Dünyası -->
            <div class="gm-dc-world" style=${{ transform: `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.z})` }}>
              ${guides.x !== null && html`<div class="gm-dc-guide-x" style=${{ left: guides.x + "px" }}></div>`}
              ${guides.y !== null && html`<div class="gm-dc-guide-y" style=${{ top: guides.y + "px" }}></div>`}
              ${marquee && html`<div class="gm-dc-marquee" style=${{ left: marquee.x + "px", top: marquee.y + "px", width: marquee.w + "px", height: marquee.h + "px" }}></div>`}

              <!-- Taşınabilir Kartlar -->
              ${items.map((it) => html`
                <article
                  key=${it.id}
                  class="gm-dc-item"
                  data-kind=${it.kind}
                  data-selected=${selectedIds.includes(it.id)}
                  data-generating=${!!it.generating}
                  data-interactive=${!!it.interactive}
                  style=${{ transform: `translate3d(${it.x}px, ${it.y}px, 0)`, width: it.w + "px", height: it.h + "px" }}
                  onPointerDown=${(e) => startItemDrag(e, it)}
                >
                  <div class="gm-dc-item-head">
                    <span class="gm-dc-item-tag" title=${it.title}>
                      <${Icon} n=${it.kind === "artboard" ? "sparkles" : it.kind === "web-clip" ? "globe" : it.kind === "frame" ? "phone" : "image"} s=${11}/>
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
                      ${it.kind === "artboard" && it.html && !it.generating && html`
                        <button
                          type="button"
                          class="gm-dc-mini hi"
                          title="Eski Tasarım Stüdyosu öğe düzenleyicisinde aç"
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
                    ${it.kind === "frame" && html`
                      <div style=${{ height: "100%", display: "grid", placeItems: "center", color: "#6366f1", fontSize: "12.5px", fontWeight: 600, padding: "16px", textAlign: "center" }}>
                        <div>
                          <${Icon} n=${it.frameDevice === "mobile" ? "phone" : "monitor"} s=${26}/>
                          <div style=${{ marginTop: "6px" }}>İçine çiz, kesit sürükle veya not bırak</div>
                        </div>
                      </div>
                    `}
                    ${it.kind === "artboard" && (it.generating ? html`
                      <div class="gm-dc-gen-view" role="status">
                        <div class="gm-dc-gen-orb"><${Icon} n="sparkles" s=${24}/></div>
                        <strong>Sihirli Tasarım Sentezleniyor</strong>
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

              <!-- ChatGPT Tarzı Numaralı İğne Notları -->
              ${pins.map((pin, idx) => html`
                <div key=${pin.id} class="gm-dc-pin" style=${{ left: pin.x + "px", top: pin.y + "px" }}>
                  <button
                    type="button"
                    class="gm-dc-pin-dot"
                    aria-expanded=${openPinId === pin.id}
                    aria-label=${"İğne notu " + (idx + 1) + (pin.note ? ": " + pin.note : "")}
                    title=${pin.note || "Not eklemek için tıkla"}
                    onClick=${(e) => { e.stopPropagation(); setOpenPinId((cur) => cur === pin.id ? null : pin.id); }}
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

            <!-- Alt Yüzen Sihirli Araç Çubuğu + Sentez Barı -->
            <div class="gm-dc-dock-wrap">
              ${synthOpen && html`
                <form class="gm-dc-synth-bar" onSubmit=${(e) => { e.preventDefault(); runCanvasSynthesis(); }}>
                  <${Icon} n="sparkles" s=${16} c="#6366f1"/>
                  <input
                    type="text"
                    aria-label="Tasarım hedefi (isteğe bağlı)"
                    placeholder="İsteğe bağlı özet: ör. ‘Bu parçalarla ferah bir klinik randevu mobil uygulaması üret’…"
                    value=${synthGoal}
                    onInput=${(e) => setSynthGoal(e.target.value)}
                  />
                  <button type="submit" class="gm-dc-btn joy" disabled=${genBusy}>
                    ${genBusy ? "Oluşturuluyor…" : "Oluştur"}
                  </button>
                  <button type="button" class="gm-dc-btn ic" aria-label="Kapat" onClick=${() => setSynthOpen(false)}>
                    <${Icon} n="x" s=${15}/>
                  </button>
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
                <button type="button" class="gm-dc-tool" aria-pressed=${tool === "frame"} aria-label="Çerçeve ekle (F)" title="Mobil/Web Çerçeve (F)" onClick=${() => addWireframe(device === "desktop" ? "desktop" : "mobile")}><${Icon} n="layout" s=${16}/><span>Çerçeve</span></button>
                <button type="button" class="gm-dc-tool" aria-pressed=${tool === "comment"} aria-label="İğne notu ekle (C)" title="İpucu Notu Bırak (C)" onClick=${() => setTool("comment")}><${Icon} n="chat" s=${16}/><span>Not</span></button>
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
                  <span>${genBusy ? "Üretiliyor…" : selectionCount ? `Seçileni Uygula (${selectionCount})` : "Tasarıma Uygula"}</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Sağda Açılır Canlı Web Önizleme & Anında Alan Kesici -->
          <aside class=${"gm-dc-webdrawer" + (webOpen ? " open" : "")} aria-label="Canlı Web Önizleme ve Bölüm Kesici">
            <div class="gm-dc-webhead">
              <div class="gm-dc-webrow">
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
              </div>
            </div>

            ${webLiveDoc && html`
              <div class="gm-dc-clip-banner">
                <span>${clipMode ? "Sitede beğendiğin bölüme tıkla → beyaz sahneye düşer" : "Gezinme modu açık · linklere tıklayabilirsin"}</span>
                <button type="button" class=${"gm-dc-btn" + (clipMode ? " accent" : "")} style=${{ height: "28px", padding: "0 10px", fontSize: "11.5px" }} aria-pressed=${clipMode} onClick=${() => setClipMode((v) => !v)}>
                  <${Icon} n="scissors" s=${13}/> ${clipMode ? "Alan Seç: Açık" : "Alan Seç"}
                </button>
              </div>
            `}

            <div class="gm-dc-webframe">
              ${webError ? html`
                <div class="gm-dc-webempty">
                  <div>
                    <p style=${{ color: "#dc2626", fontWeight: 600 }}>${webError}</p>
                    ${!auth?.user && html`
                      <button type="button" class="gm-dc-btn accent" onClick=${() => openAuth && openAuth("Canlı web önizleme için giriş yap.")}>Giriş yap</button>
                    `}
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
                  <div>
                    <${Icon} n="globe" s=${28}/>
                    <p>Bir web sitesi aç, beğendiğin kartı, başlığı veya menüyü tek tıkla kesip doğrudan beyaz sahneye yerleştir.</p>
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
