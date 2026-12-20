/* Live element tools shared by the preview and the design canvas. */
(() => {
  const kinds = {
    image: ["Görsel", "image"], video: ["Video", "video"], text: ["Metin", "type"],
    button: ["Düğme", "pointer"], link: ["Bağlantı", "link"], field: ["Form alanı", "sliders"],
    form: ["Form", "list"], section: ["Bölüm", "layers"], container: ["Kapsayıcı", "box"],
    page: ["Sayfa", "layout"]
  };
  const group = (label, key, options) => ({ label, key, options });
  const entrance = group("Giriş geçişi", "motionIn", [
    ["none", "Kapalı", "Öğe doğrudan görünür"],
    ["fade", "Belirerek", "Yumuşak bir opaklık geçişi"],
    ["rise", "Yukarı süzül", "Aşağıdan yerini alır"],
    ["slide", "Yandan kay", "Soldan yerini alır"],
    ["zoom", "Yakınlaşarak aç", "Küçükten gerçek boyutuna gelir"],
    ["reveal", "Perdeyi aç", "Alttan açılan görünüm"]
  ]);
  const hover = group("İmleç ve odak geçişi", "motionHover", [
    ["none", "Kapalı", "Ek hareket yok"],
    ["lift", "Hafif yüksel", "Öğe birkaç piksel yukarı çıkar"],
    ["grow", "Hafif büyüt", "Öğe öne doğru yaklaşır"],
    ["bright", "Işığı artır", "Öğe hafifçe aydınlanır"],
    ["glow", "Yumuşak parıltı", "Öğenin çevresinde ince bir ışık"]
  ]);
  const filters = group("Görsel efektleri", "filter", [
    ["none", "Filtresiz", "Görseli doğal renklerinde göster"],
    ["saturate(1.3)", "Canlı renkler", "Renkleri daha doygun göster"],
    ["grayscale(1)", "Siyah beyaz", "Renkleri gri tonlara dönüştür"],
    ["sepia(.55)", "Sıcak ton", "Görsele sıcak ton ver"],
    ["contrast(1.2)", "Keskin kontrast", "Açık ve koyu tonları ayır"],
    ["blur(2px)", "Yumuşak odak", "Ayrıntıları hafifçe yumuşat"]
  ]);
  const shadow = group("Derinlik", "boxShadow", [
    ["none", "Gölgesiz", "Düz yüzey"],
    ["0 8px 24px rgba(0, 0, 0, 0.16)", "Yumuşak gölge", "Hafif derinlik"],
    ["0 12px 32px rgba(0, 0, 0, 0.28)", "Belirgin gölge", "Yüzeyi arka plandan ayır"]
  ]);
  const crop = group("Görsel yerleşimi", "objectFit", [
    ["cover", "Alanı doldur", "Oranı koru, taşan kenarları kırp"],
    ["contain", "Tamamını göster", "Görselin tamamını alana sığdır"],
    ["fill", "Alana yay", "Görseli alanın ölçülerine uyarla"]
  ]);
  const backgroundCrop = group(crop.label, "backgroundSize", crop.options.map(([value, name, description]) =>
    [value === "fill" ? "100% 100%" : value, name, description]));
  const align = group("Metin hizası", "textAlign", [
    ["left", "Sola hizala", "Metni sol kenara al"],
    ["center", "Ortala", "Metni ortada hizala"],
    ["right", "Sağa hizala", "Metni sağ kenara al"]
  ]);
  const layout = group("İçerik düzeni", "flexDirection", [
    ["row", "Yan yana", "Alt öğeleri yatay sırala"],
    ["column", "Alt alta", "Alt öğeleri dikey sırala"]
  ]);
  const motion = [entrance, hover];
  const groups = {
    image: [filters, crop, ...motion, shadow], video: [filters, crop, ...motion, shadow],
    button: [hover, shadow, entrance, align], link: [hover, entrance, align],
    text: [align, entrance, hover], field: [shadow, hover, entrance],
    form: [layout, shadow, ...motion], section: [layout, ...motion, shadow],
    container: [shadow, layout, ...motion], page: [entrance]
  };

  // Serialized into the preview and the exported project. Keep it self-contained.
  function visualRules() {
    const entrance = {
      fade: [{ opacity: 0 }, {}],
      rise: [{ opacity: 0, translate: "0 14px" }, {}],
      slide: [{ opacity: 0, translate: "-18px 0" }, {}],
      zoom: [{ opacity: 0, scale: ".93" }, {}],
      reveal: [{ clipPath: "inset(0 0 100% 0)" }, {}]
    };
    const hover = {
      lift: { translate: "0 -4px" }, grow: { scale: "1.035" },
      bright: { filter: "brightness(1.14)" }, glow: { boxShadow: "0 0 0 3px rgb(141 117 253 / .48), 0 8px 24px rgb(0 0 0 / .2)" }
    };
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const filter = /^(none|grayscale\(1\)|sepia\(\.55\)|saturate\(1\.3\)|contrast\(1\.2\)|blur\(2px\))$/;
    const cssName = key => key.replace(/[A-Z]/g, letter => "-" + letter.toLowerCase());
    const duration = v => Number.isFinite(v.motionMs) ? Math.min(1200, Math.max(120, v.motionMs)) : 420;
    const easing = "cubic-bezier(.2,.7,.2,1)";
    const styles = {
      color: "color", backgroundColor: "background-color", borderColor: "border-color", borderStyle: "border-style",
      boxShadow: "box-shadow", fontFamily: "font-family", textAlign: "text-align", flexDirection: "flex-direction",
      justifyContent: "justify-content"
    };
    function surface(style, values) {
      for (const [key, property] of Object.entries(styles)) {
        if (typeof values[key] === "string") style.setProperty(property, values[key], "important");
      }
      for (const key of ["padding", "fontSize", "borderRadius", "borderWidth", "gap"]) {
        if (Number.isFinite(values[key])) style.setProperty(cssName(key), values[key] + "px", "important");
      }
      if (values.flexDirection === "row" || values.flexDirection === "column") style.setProperty("display", "flex", "important");
      if (filter.test(values.filter)) style.setProperty("filter", values.filter, "important");
      if (["cover", "contain", "fill", "scale-down", "none"].includes(values.objectFit)) style.setProperty("object-fit", values.objectFit, "important");
      if (["cover", "contain", "100% 100%"].includes(values.backgroundSize)) style.setProperty("background-size", values.backgroundSize, "important");
      if (Number.isFinite(values.opacity)) style.setProperty("opacity", Math.min(1, Math.max(0, values.opacity)), "important");
    }
    function write(group, rule) {
      return group.cssRules[group.insertRule(rule, group.cssRules.length)];
    }
    function register(sheet, selector, values, index) {
      const style = write(sheet, selector + " {}").style;
      surface(style, values);
      if (Object.hasOwn(entrance, values.motionIn)) {
        const name = "gitmapp-design-in-" + index;
        const reduced = write(sheet, "@media (prefers-reduced-motion: no-preference) {}");
        const from = Object.entries(entrance[values.motionIn][0]).map(([key, value]) => cssName(key) + ":" + value).join(";");
        write(reduced, "@keyframes " + name + " { from { " + from + " } }");
        write(reduced, selector + " {}").style.setProperty("animation", name + " " + duration(values) + "ms " + easing, "important");
      }
      if (Object.hasOwn(hover, values.motionHover)) {
        const effect = hover[values.motionHover];
        const interaction = write(sheet, "@media (prefers-reduced-motion: no-preference) {}");
        write(interaction, selector + " {}").style.setProperty("transition", cssName(Object.keys(effect)[0]) + " " + duration(values) + "ms " + easing, "important");
        for (const [suffix, group] of [[":focus-visible", interaction], [":hover", write(interaction, "@media (hover: hover) {}")]]) {
          const active = write(group, selector + suffix + " {}").style;
          for (const [key, value] of Object.entries(effect)) {
            const end = key === "filter" && values.filter && values.filter !== "none" && filter.test(values.filter) ? values.filter + " " + value : value;
            active.setProperty(cssName(key), end, "important");
          }
        }
      }
      return style;
    }
    function animate(element, key, value, timing) {
      if (reducedMotion.matches || !element?.animate) return null;
      const motion = key === "motionIn" ? entrance : hover;
      if (!Object.hasOwn(motion, value)) return null;
      const effect = motion[value];
      const end = Array.isArray(effect) ? undefined : { ...effect };
      if (end?.filter) {
        const current = getComputedStyle(element).filter;
        if (current !== "none") end.filter = current + " " + end.filter;
      }
      return element.animate(Array.isArray(effect) ? effect : [{}, end], {
        duration: duration(timing), easing, fill: "none", direction: end ? "alternate" : "normal", iterations: end ? 2 : 1
      });
    }
    return { register, surface, animate };
  }

  // The sandbox reports only structural and presentation data; it never reads field values.
  function bridge(nodePath, describe, resolve, tryOption, initial) {
    let selecting = initial, hovered = null, pinned = null, due = 0, update = 0, last = null;
    const outline = document.createElement("style");
    outline.textContent = "[data-gm-tool-hover]{outline:2px solid #775bf5!important;outline-offset:-2px!important;cursor:crosshair!important}";
    document.head.append(outline);
    const send = (gm, data = {}) => parent.postMessage({ gm, ...data }, "*");
    function subject(node) {
      if (!(node instanceof Element) || node === document.documentElement || node === document.body) return null;
      const svg = node.closest("svg");
      return (svg?.parentElement?.closest("button,a,[role=button]") || svg || node).closest("img,video,svg,input,select,textarea,button,a,[role=button]") || node;
    }
    function kind(el, styles) {
      if (el.matches("img,picture,svg") || (el.matches("div,figure,span") && styles.backgroundImage.startsWith("url("))) return "image";
      if (el.matches("video")) return "video";
      if (el.matches("button,[role=button],input[type=button],input[type=submit]")) return "button";
      if (el.matches("a")) return "link";
      if (el.matches("input,textarea,select,label")) return "field";
      if (el.matches("form")) return "form";
      if (el === document.body) return "page";
      if (el.matches("main,section,article,aside,header,footer,nav,figure,[role=region]")) return "section";
      if (el.matches("h1,h2,h3,h4,h5,h6,p,span,strong,em,b,small,blockquote,time") || !el.childElementCount && el.textContent.trim()) return "text";
      return "container";
    }
    function rect(el) {
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height, viewWidth: innerWidth, viewHeight: innerHeight };
    }
    function expose(el, locked, keyboard = false) {
      if (!el?.isConnected) return;
      const path = nodePath(el), info = describe(el), styles = getComputedStyle(el);
      const type = kind(el, styles);
      last = { path, element: el };
      send("element-tools", { target: { ...info, path, kind: type, rect: rect(el) }, locked, keyboard });
    }
    function clearHover() {
      clearTimeout(due);
      hovered?.removeAttribute("data-gm-tool-hover");
      hovered = null;
    }
    function clear() {
      clearHover();
      pinned?.removeAttribute("data-gm-tool-hover");
      pinned = last = null;
      cancelAnimationFrame(update);
      update = 0;
      tryOption(null);
    }
    window.addEventListener("pointerover", event => {
      if (!selecting || pinned || event.pointerType === "touch") return;
      const el = subject(event.target);
      if (!el || el === hovered) return;
      clearHover();
      hovered = el;
      // Hover only outlines. The panel opens on click, so moving the pointer
      // towards an open panel never swaps or moves it.
      el.setAttribute("data-gm-tool-hover", "");
    }, true);
    window.addEventListener("pointerout", event => {
      if (!event.relatedTarget || !subject(event.relatedTarget)) clearHover();
    }, true);
    function follow() {
      if (!last || update) return;
      update = requestAnimationFrame(() => {
        update = 0;
        if (last?.element.isConnected) send("element-tools-anchor", { path: last.path, rect: rect(last.element) });
        else if (last) { clear(); send("element-tools-close"); }
      });
    }
    window.addEventListener("scroll", follow, { capture: true, passive: true });
    window.addEventListener("resize", follow);
    window.addEventListener("focusin", event => {
      if (selecting && !pinned && event.target.matches?.(":focus-visible")) expose(subject(event.target), false);
    });
    window.addEventListener("click", event => {
      if (!selecting) return;
      const el = subject(event.target);
      if (!el) return;
      clear();
      pinned = el;
      el.setAttribute("data-gm-tool-hover", "");
      expose(el, true, event.detail === 0);
    }, true);
    window.addEventListener("keydown", event => {
      if (!selecting || event.key !== "Escape" || !last) return;
      clear();
      send("element-tools-close");
    }, true);
    window.addEventListener("message", event => {
      if (event.source !== parent || !event.data) return;
      const message = event.data;
      if (message.gm === "design-mode" || message.gm === "picker-mode") {
        const next = message.gm === "design-mode" ? message.selecting : message.mode === "select";
        if (next !== selecting) clear();
        selecting = next;
      }
      if (!selecting) return;
      if (message.gm === "element-tools-option") tryOption(message.value);
      if (message.gm === "element-tools-pin") {
        clearHover();
        pinned?.removeAttribute("data-gm-tool-hover");
        pinned = resolve(message.path);
        pinned?.setAttribute("data-gm-tool-hover", "");
      }
      if (message.gm === "element-tools-dismiss") clear();
    });
    return subject;
  }

  window.GitmappElementTools = { kinds, groups, backgroundCrop, visualRules, bridge };
})();

/* Öğe denetçisi v2: tıklayınca açılır, taşınır, boyutlandırılır, sağa sabitlenir ve
   yerini hatırlar. Sekmeler: Stil, Hareket, Efekt. */
window.GitmappElementTools.createPanel = function ({ React, html, Icon, validTarget }) {
  const { useEffect, useLayoutEffect, useRef, useState } = React;
  const { kinds, groups, backgroundCrop, visualRules } = window.GitmappElementTools;
  const validRect = rect => rect && ["x", "y", "width", "height", "viewWidth", "viewHeight"].every(key => Number.isFinite(rect[key]));
  const visual = visualRules();

  function useTarget(frame, enabled, source) {
    const [selection, setSelection] = useState(null);
    const post = message => frame.current?.contentWindow?.postMessage(message, "*");
    useEffect(() => {
      setSelection(null);
      if (!enabled) return;
      function receive(event) {
        if (event.source !== frame.current?.contentWindow) return;
        const message = event.data;
        if (message?.gm === "element-tools-close") setSelection(null);
        if (message?.gm === "element-tools-anchor" && validTarget(message.path) && validRect(message.rect)) {
          setSelection(current => current && JSON.stringify(current.target.path) === JSON.stringify(message.path)
            ? { ...current, target: { ...current.target, rect: message.rect } } : current);
        }
        if (message?.gm !== "element-tools") return;
        const target = message.target;
        if (!validTarget(target?.path) || !Object.hasOwn(kinds, target.kind) || target.tag !== target.path.at(-1).tag ||
            typeof target.label !== "string" || typeof target.original !== "string" || target.original.length > 500 ||
            !validRect(target.rect)) return;
        const current = target.current && typeof target.current === "object" ? Object.fromEntries(
          Object.entries(target.current).filter(([,v]) => typeof v === "string" && v.length <= 500 || Number.isFinite(v))
        ) : {};
        setSelection({ target: { ...target, current, label: target.label.slice(0,70) }, locked: message.locked === true, keyboard: message.keyboard === true });
      }
      window.addEventListener("message", receive);
      return () => {
        window.removeEventListener("message", receive);
        post({ gm: "element-tools-dismiss" });
      };
    }, [enabled, source]);
    function dismiss() {
      post({ gm: "element-tools-dismiss" });
      setSelection(null);
    }
    function pin() {
      if (!selection || selection.locked) return;
      post({ gm: "element-tools-pin", path: selection.target.path });
      setSelection({ ...selection, locked: true });
    }
    function preview(key, value, timing) {
      post({ gm: "element-tools-option", value: key && selection ? { path: selection.target.path, key, value, timing } : null });
    }
    return { selection: enabled ? selection : null, pin, dismiss, preview };
  }

  // Konum, boyut, yerleşim ve açık sekme seçimler arasında ve sayfa yenilense de korunur.
  const STORE = "gm.elementPanel.v2";
  const MIN_W = 264, MAX_W = 560, MIN_H = 220, PAD = 8, SNAP = 36;
  const defaults = { mode: "auto", x: PAD, y: PAD, w: 320, h: 0, dockW: 320, sheetH: 0, collapsed: false, tab: "style" };
  function readLayout() {
    try { return { ...defaults, ...JSON.parse(localStorage.getItem(STORE) || "{}") }; } catch { return { ...defaults }; }
  }
  function writeLayout(layout) {
    try { localStorage.setItem(STORE, JSON.stringify(layout)); } catch {}
  }
  const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));
  const isSheet = () => window.innerWidth < 720;

  const fieldSets = {
    text: [["color", "Yazı rengi", "color"], ["fontSize", "Yazı boyutu", "range", 8, 96, 1, "px"]],
    box: [["backgroundColor", "Dolgu", "color"], ["padding", "İç boşluk", "range", 0, 96, 1, "px"], ["borderRadius", "Köşe yuvarlaklığı", "range", 0, 64, 1, "px"]],
    media: [["opacity", "Opaklık", "range", 0, 1, .05, "%"], ["borderRadius", "Köşe yuvarlaklığı", "range", 0, 64, 1, "px"]],
    gap: [["gap", "Öğe aralığı", "range", 0, 96, 1, "px"]]
  };
  const tabOf = { textAlign: "style", flexDirection: "style", motionIn: "motion", motionHover: "motion", filter: "effect", objectFit: "effect", backgroundSize: "effect", boxShadow: "effect" };
  const segmentNames = { left: "Sol", center: "Orta", right: "Sağ", row: "Yan yana", column: "Alt alta" };
  const tabs = [["style", "Stil", "palette"], ["motion", "Hareket", "play"], ["effect", "Efekt", "sparkles"], ["blocks", "Blok", "layers"]];
  const speeds = [[180, "Hızlı"], [420, "Dengeli"], [720, "Yavaş"], [1000, "Çok yavaş"]];

  function Panel({ frame, tools, saved, onApply, onDetails, onRequest, onImage, onReplaceImage, onStructure }) {
    const { target, keyboard } = tools.selection;
    const [type, icon] = kinds[target.kind];
    const kind = target.kind;
    const usesBackground = kind === "image" && !["img", "picture", "svg"].includes(target.tag);
    const choices = usesBackground ? groups.image.map(item => item.key === "objectFit" ? backgroundCrop : item) : groups[kind].filter(item =>
      item.key !== "objectFit" || ["img", "video"].includes(target.tag));
    const isMedia = kind === "image" || kind === "video";
    const isText = kind === "text" || kind === "link";
    const fields = isMedia ? fieldSets.media : isText ? fieldSets.text :
      [...fieldSets.box, ...(kind === "button" || kind === "field" ? fieldSets.text : []), ...(["form", "container", "section"].includes(kind) ? fieldSets.gap : [])];
    const available = tabs.filter(([id]) => id === "blocks" ? Boolean(onStructure) && kind !== "page"
      : id === "style" ? fields.length || choices.some(c => tabOf[c.key] === "style") || target.leaf
      : choices.some(c => tabOf[c.key] === id));

    const layout = useRef(readLayout());
    const [tab, setTabState] = useState(available.some(([id]) => id === layout.current.tab) ? layout.current.tab : available[0][0]);
    const [mode, setMode] = useState(layout.current.mode);
    const [collapsed, setCollapsed] = useState(layout.current.collapsed);
    const [values, setValues] = useState({});
    const [notice, setNotice] = useState("");
    const [request, setRequest] = useState("");
    const [timing, setTiming] = useState(null);
    const [gesture, setGesture] = useState("");
    const [snap, setSnap] = useState(false);
    const [blockPos, setBlockPos] = useState("after");
    const panelRef = useRef(null), grip = useRef(null), action = useRef(null), sample = useRef(null), timers = useRef({}), replaceIn = useRef(null);
    const current = { ...target.current, ...saved, ...values };
    const speed = timing ?? saved?.motionMs ?? 420;
    const image = typeof target.image === "string" && /^(https?:\/\/|data:image\/(?:jpeg|png|webp|gif|svg\+xml);base64,|\/api\/)/i.test(target.image) ? target.image : "";
    const showImageTools = isMedia || !!image;
    const thumbnail = image.startsWith("data:image/") || image.startsWith(location.origin + "/templates/art/") ? image : "";

    function save(patch) {
      Object.assign(layout.current, patch);
      writeLayout(layout.current);
    }
    function frameBox() {
      const view = frame.current?.getBoundingClientRect();
      return view && view.width > 0 ? view : { left: 0, top: 0, right: innerWidth, bottom: innerHeight, width: innerWidth, height: innerHeight };
    }
    // Paneli React yeniden çizimi olmadan yerleştirir; sürüklerken titreme olmaz.
    function place() {
      const panel = panelRef.current;
      if (!panel || action.current) return;
      const L = layout.current, vw = innerWidth, vh = innerHeight, style = panel.style;
      const maxH = vh - PAD * 2;
      panel.dataset.mode = isSheet() ? "sheet" : L.mode;
      if (isSheet()) {
        const h = L.collapsed ? null : clamp(L.sheetH || Math.round(vh * .52), MIN_H, vh * .86);
        Object.assign(style, { left: PAD + "px", width: vw - PAD * 2 + "px", height: h ? h + "px" : "", maxHeight: maxH + "px" });
        style.top = vh - (h ?? panel.offsetHeight) - PAD + "px";
        return;
      }
      const view = frameBox();
      if (L.mode === "dock" && view.width >= MIN_W + 160) {
        const w = clamp(L.dockW, MIN_W, Math.min(MAX_W, view.width - 120));
        const top = Math.max(PAD, view.top + PAD), bottom = Math.min(vh - PAD, view.bottom - PAD);
        Object.assign(style, { width: w + "px", left: clamp(view.right - w - PAD, PAD, vw - w - PAD) + "px", top: top + "px",
          height: L.collapsed ? "" : Math.max(MIN_H, bottom - top) + "px", maxHeight: maxH + "px" });
        return;
      }
      const w = clamp(L.w, MIN_W, Math.min(MAX_W, vw - PAD * 2));
      style.width = w + "px";
      style.height = L.collapsed || !L.h ? "" : clamp(L.h, MIN_H, maxH) + "px";
      style.maxHeight = (L.h ? maxH : Math.min(maxH, 520)) + "px";
      const h = panel.offsetHeight;
      let x = L.x, y = L.y;
      if (L.mode !== "free") {
        const r = target.rect;
        const sx = view.width / Math.max(1, r.viewWidth), sy = view.height / Math.max(1, r.viewHeight);
        const left = view.left + r.x * sx, right = left + r.width * sx, top = view.top + r.y * sy, bottom = top + r.height * sy;
        const side = right + 12 + w <= vw - PAD ? right + 12 : left - w - 12 >= PAD ? left - w - 12 : null;
        x = side ?? vw - w - PAD;
        y = side !== null ? top : bottom + 12 + h <= vh - PAD ? bottom + 12 : top - h - 12;
      }
      style.left = clamp(x, PAD, vw - w - PAD) + "px";
      style.top = clamp(y, PAD, vh - h - PAD) + "px";
    }
    useLayoutEffect(() => {
      place();
      const observer = new ResizeObserver(() => place());
      observer.observe(panelRef.current);
      if (frame.current) observer.observe(frame.current);
      addEventListener("resize", place);
      addEventListener("scroll", place, true);
      return () => { observer.disconnect(); removeEventListener("resize", place); removeEventListener("scroll", place, true); };
    }, [target.rect, mode, collapsed, frame]);
    useEffect(() => { if (keyboard) grip.current?.focus({ preventScroll: true }); }, [keyboard]);
    useEffect(() => () => { Object.values(timers.current).forEach(clearTimeout); sample.current?.cancel(); tools.preview(); }, []);

    function setTab(id) { stopPreview(); setTabState(id); save({ tab: id }); }
    function changeMode(next) { save({ mode: next }); setMode(next); }
    function toggleDock() {
      tools.pin();
      if (layout.current.mode === "dock") {
        const box = panelRef.current.getBoundingClientRect();
        save({ x: box.left - 24, y: box.top + 24, w: Math.min(layout.current.w, box.width) });
        changeMode("free");
      } else changeMode("dock");
    }
    function toggleCollapse() { save({ collapsed: !collapsed }); setCollapsed(!collapsed); }

    // Tek işaretçi akışı: başlıktan sürükle, kenar ve köşeden boyutlandır.
    function begin(event, kindOfGesture, edge = "") {
      if (event.button !== 0) return;
      if (kindOfGesture === "move" && event.target.closest("button,input,select,textarea,a")) return;
      event.preventDefault();
      tools.pin();
      stopPreview();
      const panel = panelRef.current, box = panel.getBoundingClientRect();
      if (kindOfGesture === "move" && layout.current.mode === "dock" && !isSheet()) {
        const w = Math.min(layout.current.w, box.width);
        panel.style.width = w + "px";
        panel.style.height = layout.current.h ? layout.current.h + "px" : "";
        panel.style.left = clamp(event.clientX - w / 2, PAD, innerWidth - w - PAD) + "px";
      }
      const start = panel.getBoundingClientRect();
      action.current = { kind: kindOfGesture, edge, id: event.pointerId, x: event.clientX, y: event.clientY, box: start };
      setGesture(kindOfGesture);
      window.GitmappGestures?.setGlobalDrag?.(true);
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch {}
    }
    function track(event) {
      const a = action.current;
      if (!a || a.id !== event.pointerId) return;
      const dx = event.clientX - a.x, dy = event.clientY - a.y;
      // Tarayıcı işaretçi olaylarını zaten kare başına birleştirir; doğrudan yazmak
      // bırakma anındaki konumun kaybolmasını önler.
      {
        const style = panelRef.current.style, b = a.box, vw = innerWidth, vh = innerHeight;
        if (a.kind === "move") {
          if (isSheet()) return;
          const x = clamp(b.left + dx, PAD, vw - b.width - PAD), y = clamp(b.top + dy, PAD, vh - b.height - PAD);
          style.left = x + "px"; style.top = y + "px";
          a.x2 = x; a.y2 = y;
          // Sabitleme yalnız imleç tuvalin ya da ekranın sağ kenarına değince önerilir.
          const edge = Math.min(frameBox().right, vw);
          const near = Math.abs(edge - event.clientX) < SNAP || vw - event.clientX < SNAP;
          if (near !== a.snap) { a.snap = near; setSnap(near); }
          return;
        }
        if (isSheet()) {
          const h = clamp(b.height - dy, MIN_H, vh * .86);
          style.height = h + "px"; style.top = vh - h - PAD + "px"; a.h = h;
          return;
        }
        let { left, top, width, height } = b;
        if (a.edge.includes("e")) width = clamp(b.width + dx, MIN_W, Math.min(MAX_W, vw - b.left - PAD));
        if (a.edge.includes("w")) { width = clamp(b.width - dx, MIN_W, Math.min(MAX_W, b.right - PAD)); left = b.right - width; }
        if (a.edge.includes("s")) height = clamp(b.height + dy, MIN_H, vh - b.top - PAD);
        Object.assign(style, { left: left + "px", width: width + "px" });
        if (a.edge.includes("s")) { style.height = height + "px"; style.maxHeight = vh - PAD * 2 + "px"; }
        Object.assign(a, { x2: left, y2: top, w: width, h: a.edge.includes("s") ? height : a.h });
      }
    }
    function finish(event) {
      const a = action.current;
      if (!a || (event && a.id !== event.pointerId)) return;
      action.current = null;
      setGesture(""); setSnap(false);
      window.GitmappGestures?.setGlobalDrag?.(false);
      if (a.kind === "move") {
        if (a.snap) changeMode("dock");
        else if (a.x2 !== undefined) { save({ x: a.x2, y: a.y2 }); changeMode("free"); }
      } else if (isSheet()) { if (a.h) save({ sheetH: Math.round(a.h) }); }
      else if (layout.current.mode === "dock") { if (a.w) save({ dockW: Math.round(a.w) }); }
      else {
        const patch = { mode: "free", x: a.x2 ?? a.box.left, y: a.y2 ?? a.box.top };
        if (a.w) patch.w = Math.round(a.w);
        if (a.h) patch.h = Math.round(a.h);
        save(patch);
        setMode("free");
      }
      place();
    }
    function keyMove(event) {
      const step = event.shiftKey ? 48 : 16;
      const offsets = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      const offset = offsets[event.key];
      if (!offset || isSheet()) return;
      event.preventDefault();
      tools.pin();
      const box = panelRef.current.getBoundingClientRect();
      save({ x: box.left + offset[0], y: box.top + offset[1], w: box.width });
      if (layout.current.mode !== "free") changeMode("free"); else place();
    }

    function stopPreview() {
      clearTimeout(timers.current.sample);
      sample.current?.cancel();
      sample.current = null;
      tools.preview();
    }
    function play(event, key, value) {
      if (event.pointerType === "touch") return;
      stopPreview();
      tools.preview(key, value, { motionMs: speed });
      const example = event.currentTarget.querySelector(".et-example");
      sample.current = key.startsWith("motion") ? visual.animate(example, key, value, { motionMs: speed }) : null;
    }
    function flash(text) {
      setNotice(text);
      clearTimeout(timers.current.notice);
      timers.current.notice = setTimeout(() => setNotice(""), 2600);
    }
    function apply(patch, label) {
      tools.pin();
      stopPreview();
      if (onApply(target, patch) === false) return false;
      setValues(previous => ({ ...previous, ...patch }));
      flash(label);
      return true;
    }
    function close() {
      if (panelRef.current.contains(document.activeElement)) frame.current?.focus();
      tools.dismiss();
    }
    const chosen = (key, value) => value === (current[key] ?? (key.startsWith("motion") ? "none" : undefined));

    function Segments({ group }) {
      return html`<div class="et-block" key=${group.key}><span class="et-label">${group.label}</span>
        <div class="et-seg" role="group" aria-label=${group.label}>${group.options.map(([value, name, description]) => html`<button type="button" key=${value}
          aria-pressed=${chosen(group.key, value)} title=${description} onClick=${() => apply({ [group.key]: value }, name + " uygulandı")}
          onPointerEnter=${event => event.pointerType !== "touch" && tools.preview(group.key, value)} onPointerLeave=${stopPreview}>${segmentNames[value] || name}</button>`)}</div></div>`;
    }
    function Chips({ group }) {
      const motion = group.key.startsWith("motion");
      return html`<div class="et-block" key=${group.key}><span class="et-label">${group.label}</span>
        <div class="et-chips" role="group" aria-label=${group.label}>${group.options.map(([value, name, description]) => html`<button type="button" key=${value}
          class="et-chip" aria-pressed=${chosen(group.key, value)} title=${description}
          onPointerEnter=${event => play(event, group.key, value)} onPointerLeave=${stopPreview} onFocus=${event => play(event, group.key, value)} onBlur=${stopPreview}
          onClick=${() => apply(motion ? { [group.key]: value, motionMs: speed } : { [group.key]: value }, name + " uygulandı")}>
          <span class="et-swatch" aria-hidden="true"><span class="et-example" style=${["boxShadow", "filter"].includes(group.key) ? { [group.key]: value } : null}>
            ${thumbnail ? html`<img src=${thumbnail} alt="" referrerpolicy="no-referrer" style=${group.key === "objectFit" || group.key === "backgroundSize" ? { objectFit: value === "100% 100%" ? "fill" : value } : null}/>`
              : html`<${Icon} n=${icon} s=${14}/>`}</span></span>
          <span class="et-chip-name">${name}</span></button>`)}</div></div>`;
    }
    function Field([key, label, inputType, min, max, step, unit]) {
      if (inputType === "color") {
        const value = /^#[a-f\d]{6}$/i.test(current[key]) ? current[key] : "#ffffff";
        return html`<label class="et-row" key=${key}><span>${label}</span><span class="et-color"><input type="color" aria-label=${label} value=${value}
          onInput=${event => tools.preview(key, event.target.value)} onChange=${event => apply({ [key]: event.target.value }, label + " güncellendi")}/><code>${value.toUpperCase()}</code></span></label>`;
      }
      const value = clamp(Number(current[key] ?? min), min, max);
      const shown = unit === "%" ? Math.round(value * 100) + "%" : Math.round(value) + unit;
      return html`<label class="et-row" key=${key}><span>${label}</span><span class="et-range"><input type="range" aria-label=${label} min=${min} max=${max} step=${step} value=${value}
        onInput=${event => { const next = Number(event.target.value); setValues(previous => ({ ...previous, [key]: next })); tools.preview(key, next); }}
        onChange=${event => apply({ [key]: Number(event.target.value) }, label + " güncellendi")}/><output>${shown}</output></span></label>`;
    }
    function TextField() {
      const commit = event => {
        const text = event.target.value;
        if (text !== (target.current?.text ?? "") && text !== saved?.text) apply({ text }, "Metin güncellendi");
      };
      return html`<label class="et-row et-text"><span>Metin</span><input type="text" aria-label="Öğe metni" maxLength=${500} defaultValue=${current.text ?? ""}
        onKeyDown=${event => { if (event.key === "Enter") { event.preventDefault(); commit(event); } }} onBlur=${commit}/></label>`;
    }
    function runStructure(payload, doneText) {
      if (!onStructure) return false;
      tools.pin();
      stopPreview();
      const ok = onStructure({ ...payload, target });
      if (ok !== false && doneText) flash(doneText);
      return ok;
    }
    function AttrField({ attr, label, ariaLabel, placeholder, initial, maxLength = 500 }) {
      const key = JSON.stringify(target.path) + ":" + attr;
      const commit = event => {
        const value = event.target.value;
        if (value === (initial ?? "")) return;
        runStructure({ action: "set-attr", attr, value }, label + " güncellendi (0 kredi)");
      };
      return html`<label class="et-row et-text" key=${key}><span>${label}</span><input type="text" aria-label=${ariaLabel} placeholder=${placeholder} maxLength=${maxLength} defaultValue=${initial ?? ""}
        onKeyDown=${event => { if (event.key === "Enter") { event.preventDefault(); commit(event); } }} onBlur=${commit}/></label>`;
    }

    const groupsFor = id => choices.filter(item => tabOf[item.key] === id);
    const segmentKeys = ["textAlign", "flexDirection"];
    const readyBlocks = window.GitmappVisualEdits?.listBlocks?.() || [];
    const sheet = isSheet();
    // Kapsayıcı (contain / container-type) içinde "fixed" kayar; panel her zaman sayfa kökünde çizilir.
    const portal = node => window.ReactDOM?.createPortal ? window.ReactDOM.createPortal(node, document.body) : node;
    return portal(html`<section ref=${panelRef} class="et-panel" role="dialog" aria-label=${"Öğe denetçisi: " + type}
      data-mode=${sheet ? "sheet" : mode} data-collapsed=${collapsed} data-gesture=${gesture} data-snap=${snap}
      onPointerEnter=${tools.pin} onFocus=${tools.pin}
      onKeyDown=${event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); } }}>
      ${sheet && html`<div class="et-sheet-grip" aria-hidden="true" onPointerDown=${event => begin(event, "resize", "n")} onPointerMove=${track} onPointerUp=${finish} onPointerCancel=${finish}><i></i></div>`}
      <header class="et-head" onPointerDown=${event => begin(event, "move")} onPointerMove=${track} onPointerUp=${finish} onPointerCancel=${finish}
        onDoubleClick=${event => { if (!event.target.closest("button") && !sheet) toggleDock(); }}>
        <span class="et-kind-icon" aria-hidden="true"><${Icon} n=${icon} s=${16}/></span>
        <span class="et-title"><strong title=${target.label}>${target.label === target.tag ? type : target.label || type}</strong><span>${type} · <code>${target.tag}</code></span></span>
        <span class="et-head-actions">
          ${!sheet && html`<button type="button" class="et-icon" ref=${grip} aria-label="Paneli taşı" title="Başlıktan sürükle · ok tuşlarıyla taşı (Shift: hızlı)" onKeyDown=${keyMove}><${Icon} n="move" s=${15}/></button>
          <button type="button" class="et-icon" aria-pressed=${mode === "dock"} aria-label=${mode === "dock" ? "Paneli serbest bırak" : "Paneli sağa sabitle"}
            title=${mode === "dock" ? "Serbest pencere yap" : "Tuvalin sağına sabitle (başlığa çift tıkla)"} onClick=${toggleDock}><${Icon} n="panelR" s=${15}/></button>`}
          <button type="button" class="et-icon" aria-expanded=${!collapsed} aria-label=${collapsed ? "Paneli genişlet" : "Paneli küçült"} onClick=${toggleCollapse}><${Icon} n=${collapsed ? "chevDown" : "minus"} s=${15}/></button>
          <button type="button" class="et-icon" aria-label="Öğe denetçisini kapat" title="Kapat (Esc)" onClick=${close}><${Icon} n="x" s=${15}/></button>
        </span>
      </header>
      ${!collapsed && html`
        ${available.length > 1 && html`<div class="et-tabs" role="tablist" aria-label="Düzenleme bölümleri">${available.map(([id, label, glyph]) => html`<button type="button" key=${id}
          role="tab" aria-selected=${tab === id} onClick=${() => setTab(id)}><${Icon} n=${glyph} s=${14}/><span>${label}</span></button>`)}</div>`}
        <div class="et-body" role="tabpanel" onPointerLeave=${stopPreview}>
          ${tab === "style" && html`
            ${groupsFor("style").filter(g => segmentKeys.includes(g.key)).map(group => Segments({ group }))}
            ${(fields.length > 0 || target.leaf || (onStructure && (kind === "link" || target.tag === "img"))) && html`<div class="et-block"><span class="et-label">Görünüm</span><div class="et-rows">
              ${target.leaf && TextField()}
              ${onStructure && kind === "link" && AttrField({ attr: "href", label: "Bağlantı (href)", ariaLabel: "Bağlantı adresi", placeholder: "https:// veya #bolum", initial: target.current?.href ?? "" })}
              ${onStructure && target.tag === "img" && AttrField({ attr: "alt", label: "Alt metin", ariaLabel: "Görsel alt metni", placeholder: "Görseli kısaca açıkla", initial: target.current?.alt ?? "", maxLength: 300 })}
              ${onStructure && target.tag === "img" && AttrField({ attr: "src", label: "Görsel adresi", ariaLabel: "Görsel adresi", placeholder: "https:// veya /gorsel.png", initial: target.current?.srcUrl ?? "", maxLength: 500 })}
              ${fields.map(Field)}</div></div>`}`}
          ${tab === "motion" && html`
            ${groupsFor("motion").map(group => Chips({ group }))}
            <div class="et-block"><span class="et-label">Süre</span><div class="et-seg" role="group" aria-label="Geçiş süresi">${speeds.map(([ms, label]) => html`<button type="button" key=${ms}
              aria-pressed=${speed === ms} title=${ms + " ms"} onClick=${() => {
                setTiming(ms);
                if (["motionIn", "motionHover"].some(key => current[key] && current[key] !== "none")) apply({ motionMs: ms }, "Süre: " + label);
              }}>${label}</button>`)}</div></div>`}
          ${tab === "effect" && groupsFor("effect").map(group => Chips({ group }))}
          ${tab === "blocks" && onStructure && html`
            <div class="et-block">
              <div class="et-label-row"><span class="et-label">Öğe işlemleri</span><span class="et-zero-pill">0 kredi</span></div>
              <div class="et-actions" role="group" aria-label="Öğe yapı işlemleri">
                <button type="button" class="et-action" aria-label="Seçili öğeyi çoğalt" title="Seçili öğeyi çoğalt (0 kredi)" onClick=${() => runStructure({ action: "duplicate" }, "Öğe çoğaltıldı (0 kredi)")}><${Icon} n="copy" s=${15}/><span>Çoğalt</span></button>
                <button type="button" class="et-action" aria-label="Yukarı taşı" title="Bir sıra yukarı taşı (0 kredi)" onClick=${() => runStructure({ action: "move-up" }, "Yukarı taşındı (0 kredi)")}><${Icon} n="chevUp" s=${15}/><span>Yukarı</span></button>
                <button type="button" class="et-action" aria-label="Aşağı taşı" title="Bir sıra aşağı taşı (0 kredi)" onClick=${() => runStructure({ action: "move-down" }, "Aşağı taşındı (0 kredi)")}><${Icon} n="chevDown" s=${15}/><span>Aşağı</span></button>
                <button type="button" class="et-action et-action-danger" aria-label="Seçili öğeyi sil" title="Seçili öğeyi sil (0 kredi)" onClick=${() => runStructure({ action: "delete" }, "Öğe silindi (0 kredi)")}><${Icon} n="trash" s=${15}/><span>Sil</span></button>
              </div>
            </div>
            <div class="et-block">
              <div class="et-label-row"><span class="et-label">Konumlu blok ekle</span><span class="et-zero-pill">0 kredi</span></div>
              <div class="et-seg" role="group" aria-label="Blok ekleme konumu">
                <button type="button" aria-pressed=${blockPos === "before"} onClick=${() => setBlockPos("before")}>Üstüne</button>
                <button type="button" aria-pressed=${blockPos === "after"} onClick=${() => setBlockPos("after")}>Altına</button>
              </div>
              <div class="et-block-grid" role="group" aria-label="Hazır bloklar">${readyBlocks.map(block => html`<button type="button" key=${block.id} class="et-block-card"
                aria-label=${block.label + " bloğunu " + (blockPos === "before" ? "üstüne" : "altına") + " ekle"}
                title=${block.desc + " (0 kredi)"}
                onClick=${() => runStructure({ action: "insert-block", position: blockPos, blockId: block.id }, block.label + " eklendi (0 kredi)")}>
                <${Icon} n=${block.icon} s=${15}/><strong>${block.label}</strong><small>${block.desc}</small></button>`)}</div>
            </div>`}
        </div>
        <footer class="et-foot">
          ${onRequest && html`<form class="et-ask" onSubmit=${event => { event.preventDefault(); const text = request.trim(); if (text && onRequest(target, text) !== false) close(); }}>
            <input type="text" aria-label="Seçili öğe için istek" maxLength=${600} placeholder="Bu öğe için ne değişsin?" value=${request} onInput=${event => setRequest(event.target.value)}/>
            <button type="submit" class="et-send" aria-label="İsteği gönder" disabled=${!request.trim()}><${Icon} n="arrowUp" s=${15}/></button>
          </form>`}
          <div class="et-foot-row">
            ${onDetails && html`<button type="button" class="et-link" onClick=${() => { if (onDetails(target) !== false) tools.dismiss(); }}><${Icon} n="sliders" s=${14}/> Tüm özellikler</button>`}
            ${onReplaceImage && showImageTools && html`<input ref=${replaceIn} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" hidden aria-label="Yeni görsel dosyası seç" onChange=${event => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              if (file.size > 4 * 1024 * 1024) { setNotice("Görsel en fazla 4 MB olabilir"); return; }
              const reader = new FileReader();
              reader.onload = () => {
                const dataUrl = String(reader.result || "");
                if (!dataUrl) return;
                onReplaceImage({ target, url: image || "", file, dataUrl, name: file.name || target.label });
                setNotice("Görsel değiştirildi");
                tools.dismiss();
              };
              reader.readAsDataURL(file);
            }}/><button type="button" class="et-link" onClick=${() => replaceIn.current?.click()}><${Icon} n="upload" s=${14}/> Görseli değiştir</button>`}
            ${onImage && image && html`<button type="button" class="et-link" onClick=${() => { onImage({ url: image, name: target.label }); tools.dismiss(); }}><${Icon} n="image" s=${14}/> Görseli düzenle</button>`}
            <span class="et-status" role="status" aria-live="polite">${notice || (onStructure ? "Görsel düzenleme · 0 kredi" : "")}</span>
          </div>
        </footer>
        ${!sheet && mode !== "dock" && html`
          <span class="et-resize" data-edge="e" aria-hidden="true" onPointerDown=${event => begin(event, "resize", "e")} onPointerMove=${track} onPointerUp=${finish} onPointerCancel=${finish}></span>
          <span class="et-resize" data-edge="w" aria-hidden="true" onPointerDown=${event => begin(event, "resize", "w")} onPointerMove=${track} onPointerUp=${finish} onPointerCancel=${finish}></span>
          <span class="et-resize" data-edge="s" aria-hidden="true" onPointerDown=${event => begin(event, "resize", "s")} onPointerMove=${track} onPointerUp=${finish} onPointerCancel=${finish}></span>
          <span class="et-resize" data-edge="se" aria-hidden="true" onPointerDown=${event => begin(event, "resize", "se")} onPointerMove=${track} onPointerUp=${finish} onPointerCancel=${finish}></span>`}
        ${!sheet && mode === "dock" && html`<span class="et-resize" data-edge="w" aria-hidden="true" onPointerDown=${event => begin(event, "resize", "w")} onPointerMove=${track} onPointerUp=${finish} onPointerCancel=${finish}></span>`}
      `}
    </section>`);
  }
  return { Panel, useTarget };
};
