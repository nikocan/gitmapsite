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
      el.setAttribute("data-gm-tool-hover", "");
      due = setTimeout(() => expose(el, false), 210);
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

  const surfaceFields = {
    text: [["color", "Yazı rengi", "color"], ["fontSize", "Yazı boyutu", "number", 1, 96]],
    box: [["backgroundColor", "Dolgu rengi", "color"], ["padding", "İç boşluk", "number", 0, 96], ["borderRadius", "Köşe", "number", 0, 96]],
    media: [["opacity", "Opaklık", "number", 0, 1, .05], ["borderRadius", "Köşe", "number", 0, 96]]
  };

  function Panel({ frame, tools, saved, onApply, onDetails, onRequest, onImage }) {
    const { target, locked, keyboard } = tools.selection;
    const [type, icon] = kinds[target.kind];
    const usesBackground = target.kind === "image" && !["img", "picture", "svg"].includes(target.tag);
    const choices = usesBackground ? groups.image.map(item => item.key === "objectFit" ? backgroundCrop : item) : groups[target.kind].filter(item =>
      item.key !== "objectFit" || ["img", "video"].includes(target.tag)
    );
    const [open, setOpen] = useState(choices[0].key);
    const [draft, setDraft] = useState({});
    const [notice, setNotice] = useState("");
    const [request, setRequest] = useState("");
    const [requestOpen, setRequestOpen] = useState(false);
    const [timing, setTiming] = useState(null);
    const [position, setPosition] = useState(null);
    const windowRef = useRef(null), grip = useRef(null), drag = useRef(null), sample = useRef(null), sampleTimer = useRef(0);
    const kind = target.kind;
    const isMedia = kind === "image" || kind === "video";
    const isText = kind === "text" || kind === "link";
    const fields = isMedia ? surfaceFields.media : isText ? surfaceFields.text :
      [...surfaceFields.box, ...(kind === "button" || kind === "field" ? surfaceFields.text : []),
       ...(["form", "container", "section"].includes(kind) ? [["gap", "Öğe aralığı", "number", 0, 96]] : [])];
    const current = { ...target.current, ...saved };
    const speed = timing ?? saved?.motionMs ?? 420;
    const image = typeof target.image === "string" && /^(https?:\/\/|data:image\/(?:jpeg|png|webp|gif);base64,)/i.test(target.image) ? target.image : "";
    const thumbnail = image.startsWith("data:image/") || image.startsWith(location.origin + "/templates/art/") ? image : "";
    const [dragging, setDragging] = useState(false);
    function movePanel() {
      const panel = windowRef.current, iframe = frame.current;
      if (!panel || !iframe) return;
      const vw = window.innerWidth, vh = window.innerHeight, pad = 10;
      const host = panel.offsetParent;
      const hostRect = host && host !== document.body && host !== document.documentElement ? host.getBoundingClientRect() : { left: 0, top: 0 };
      const rightObstruction = document.querySelector("#scene-inspector:not([hidden]), .ag-right-panel.open");
      const rightLimit = rightObstruction ? Math.min(vw, rightObstruction.getBoundingClientRect().left) : vw;
      const bottomObstruction = document.querySelector(".studio-focus .ws-in, .studio-editing .ws-in");
      const bottomLimit = bottomObstruction ? Math.min(vh, bottomObstruction.getBoundingClientRect().top) : vh;
      const availW = Math.max(220, rightLimit - pad * 2);
      panel.style.maxWidth = Math.min(340, availW) + "px";
      const view = iframe.getBoundingClientRect();
      const r = target.rect, w = Math.min(panel.offsetWidth || 320, Math.min(340, availW)), h = panel.offsetHeight || 280;
      const xScale = view.width / Math.max(1, r.viewWidth), yScale = view.height / Math.max(1, r.viewHeight);
      const left = view.left + r.x * xScale, right = left + r.width * xScale;
      const top = view.top + r.y * yScale, bottom = top + r.height * yScale;
      const maxX = Math.max(pad, rightLimit - w - pad);
      const maxY = Math.max(pad, bottomLimit - h - pad);
      const isNarrow = rightLimit < w * 1.75;
      const side = right + 12 <= maxX ? right + 12 : left - w - 12 >= pad ? left - w - 12 : null;
      const x = side ?? maxX;
      const y = side !== null && !isNarrow ? top : bottom + 12 <= maxY ? bottom + 12 :
        top - h - 12 >= pad ? top - h - 12 : (top > bottomLimit / 2 ? pad : maxY);
      const clampedX = Math.min(maxX, Math.max(pad, position?.x ?? x));
      const clampedY = Math.min(maxY, Math.max(pad, position?.y ?? y));
      panel.style.left = Math.round(clampedX - hostRect.left) + "px";
      panel.style.top = Math.round(clampedY - hostRect.top) + "px";
    }
    useLayoutEffect(() => {
      movePanel();
      const observer = new ResizeObserver(movePanel);
      observer.observe(windowRef.current);
      if (frame.current) observer.observe(frame.current);
      window.addEventListener("resize", movePanel);
      window.addEventListener("scroll", movePanel, true);
      return () => {
        observer.disconnect();
        window.removeEventListener("resize", movePanel);
        window.removeEventListener("scroll", movePanel, true);
      };
    }, [position, target.rect, frame]);
    useEffect(() => {
      if (keyboard) grip.current?.focus({ preventScroll: true });
    }, [keyboard]);
    useEffect(() => () => {
      clearTimeout(sampleTimer.current);
      sample.current?.cancel();
      tools.preview();
    }, []);

    function dragStart(event) {
      if (event.button !== 0) return;
      if (event.currentTarget.classList.contains("et-head") && event.target.closest("button") && !event.target.closest('[aria-label="Paneli taşı"]')) return;
      event.preventDefault();
      tools.pin();
      const panel = windowRef.current;
      const box = panel.getBoundingClientRect();
      drag.current = { x: event.clientX - box.left, y: event.clientY - box.top, id: event.pointerId };
      setDragging(true);
      window.GitmappGestures?.setGlobalDrag?.(true);
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch {}
    }
    function dragMove(event) {
      if (!drag.current || drag.current.id !== event.pointerId) return;
      const panel = windowRef.current;
      const pad = 8;
      const maxX = Math.max(pad, window.innerWidth - (panel?.offsetWidth || 320) - pad);
      const maxY = Math.max(pad, window.innerHeight - (panel?.offsetHeight || 160) - pad);
      setPosition({
        x: Math.min(maxX, Math.max(pad, event.clientX - drag.current.x)),
        y: Math.min(maxY, Math.max(pad, event.clientY - drag.current.y))
      });
    }
    function dragEnd() {
      if (!drag.current) return;
      drag.current = null;
      setDragging(false);
      window.GitmappGestures?.setGlobalDrag?.(false);
    }
    function keyMove(event) {
      const offsets = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] };
      const offset = offsets[event.key];
      if (!offset) return;
      event.preventDefault();
      tools.pin();
      const box = windowRef.current.getBoundingClientRect();
      setPosition({ x: box.left + offset[0], y: box.top + offset[1] });
    }
    function stopPreview() {
      clearTimeout(sampleTimer.current);
      sample.current?.cancel();
      tools.preview();
    }
    function play(event, key, value, explicit = false) {
      if (event.pointerType === "touch" && !explicit) return;
      stopPreview();
      if (explicit) tools.pin();
      tools.preview(key, value, { motionMs: speed });
      const example = event.currentTarget.closest(".et-option-row")?.querySelector(".et-example");
      sample.current = key.startsWith("motion") ? visual.animate(example, key, value, { motionMs: speed }) : null;
      if (explicit) sampleTimer.current = setTimeout(stopPreview, Math.max(1600, speed * 2 + 100));
    }
    function apply(patch, label) {
      tools.pin();
      stopPreview();
      if (onApply(target, patch) === false) return;
      setNotice(label);
    }
    function close() {
      if (windowRef.current.contains(document.activeElement)) frame.current?.focus();
      tools.dismiss();
    }
    function setSection(key) {
      stopPreview();
      setOpen(open === key ? "" : key);
    }
    function chosen(key, value) {
      return value === (current[key] ?? (key.startsWith("motion") ? "none" : undefined));
    }
    return html`<section ref=${windowRef} class="et-panel" role="dialog" aria-label="Öğe düzenleyici"
      data-locked=${locked} data-dragging=${dragging} onPointerEnter=${tools.pin} onFocus=${tools.pin}
      onKeyDown=${event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); } }}>
      <header class="et-head" title="Sürükleyerek ekranın herhangi bir yerine taşı"
        onPointerDown=${dragStart} onPointerMove=${dragMove} onPointerUp=${dragEnd} onPointerCancel=${dragEnd} onLostPointerCapture=${dragEnd}>
        <span class="et-kind-icon"><${Icon} n=${icon} s=${19}/></span>
        <span class="et-title"><span>${type} <code>${"<" + target.tag + ">"}</code></span><strong title=${target.label}>${target.label === target.tag ? type : target.label || type}</strong></span>
        <button type="button" class="et-icon" ref=${grip} aria-label="Paneli taşı" title="Sürükle veya ok tuşlarıyla taşı"
          onKeyDown=${keyMove}><${Icon} n="move" s=${17}/></button>
        <button type="button" class="et-icon" aria-label="Öğe düzenleyiciyi kapat" onClick=${close}><${Icon} n="x" s=${17}/></button>
      </header>
      <div class="et-scroll" onPointerLeave=${stopPreview}>
        ${choices.map(({ label, key, options }) => html`<div class="et-group" key=${key}>
          <button type="button" class="et-toggle" aria-label=${label} aria-expanded=${open === key} onClick=${() => setSection(key)}>
            <span>${label}${options.some(([v]) => chosen(key,v) && v !== "none") && html`<small>${options.find(([v]) => chosen(key,v))?.[1]}</small>`}</span><i aria-hidden="true"></i>
          </button>
          ${open === key && html`<div class="et-options" role="group" aria-label=${label}>
            ${options.map(([value, name, description]) => html`<div class="et-option-row" key=${value}><button type="button" class="et-option"
              aria-pressed=${chosen(key, value)} onPointerEnter=${event => play(event,key,value)} onPointerLeave=${stopPreview}
              onFocus=${event => play(event,key,value)} onBlur=${stopPreview}
              onClick=${() => apply(key.startsWith("motion") ? { [key]: value, motionMs: speed } : { [key]: value }, name + " uygulandı")}>
              <span class="et-sample" aria-hidden="true"><span class="et-example" style=${key === "boxShadow" || key === "filter" || key === "textAlign" ? { [key]: value } : null}>
                ${thumbnail ? html`<img src=${thumbnail} alt="" referrerpolicy="no-referrer" style=${key === "objectFit" || key === "backgroundSize" ? { objectFit: value === "100% 100%" ? "fill" : value } : null}/>` : html`<${Icon} n=${icon} s=${16}/>`}
              </span></span><span class="et-option-copy"><strong>${name}</strong><span>${description}</span></span>
              <span class="et-mark" aria-hidden="true"><${Icon} n=${chosen(key,value) ? "check" : "plus"} s=${14}/></span>
            </button><button type="button" class="et-icon et-try" aria-label=${name + " efektini dene"} title="Tuvalde dene" onClick=${event => play(event,key,value,true)}><${Icon} n="play" s=${15}/></button></div>`)}
            ${key.startsWith("motion") && html`<label class="et-speed">Süre
              <select aria-label="Geçiş süresi" value=${speed} onChange=${event => {
                const ms=Number(event.target.value);
                setTiming(ms);
                if (current[key] && current[key] !== "none") apply({ motionMs: ms }, "Geçiş süresi güncellendi");
              }}>
                ${[180, 420, 720, 1000].map((ms,i) => html`<option key=${ms} value=${ms}>${["Hızlı", "Dengeli", "Yavaş", "Çok yavaş"][i]} · ${ms} ms</option>`)}
              </select></label>`}
          </div>`}
        </div>`)}
        <div class="et-group">
          <button type="button" class="et-toggle" aria-expanded=${open === "surface"} onClick=${() => setSection("surface")}><span>Görünüm ve içerik</span><i aria-hidden="true"></i></button>
          ${open === "surface" && html`<form class="et-fields" onSubmit=${event => { event.preventDefault(); apply(draft, "Özellikler güncellendi"); setDraft({}); }}>
            ${fields.map(([key,label,inputType,min,max,step]) => html`<label key=${key}>${label}<input aria-label=${label} type=${inputType} min=${min} max=${max} step=${step} required
              value=${draft[key] ?? (inputType === "color" ? (/^#[a-f\d]{6}$/i.test(current[key]) ? current[key] : "#ffffff") : Math.min(max, Math.max(min, current[key] ?? min)))}
              onChange=${event => {
                if (!event.target.validity.valid) return;
                const value = inputType === "number" ? Number(event.target.value) : event.target.value;
                setDraft(previous => ({ ...previous, [key]: value }));
                tools.preview(key,value);
              }}/></label>`)}
            ${target.leaf && html`<label class="et-wide">Metin<input type="text" maxLength=${500} value=${draft.text ?? current.text ?? ""} onChange=${event => {
              const text=event.target.value;
              setDraft(previous => ({ ...previous, text }));
            }}/></label>`}
            <button type="submit" class="et-primary et-wide" disabled=${!Object.keys(draft).length}>Özellikleri uygula</button>
          </form>`}
        </div>
        ${requestOpen && html`<form class="et-fields" onSubmit=${event => { event.preventDefault(); if (onRequest(target,request.trim()) !== false) close(); }}>
          <label class="et-wide">Seçili öğe için istek<textarea rows="2" maxLength=${600} value=${request} onChange=${event => setRequest(event.target.value)} placeholder="Örneğin, kenarlara ışık ekle"/></label>
          <button type="submit" class="et-primary et-wide" disabled=${!request.trim()}>İsteği hazırla</button>
        </form>`}
      </div>
      <footer class="et-foot">
        ${onDetails && html`<button type="button" onClick=${() => { if (onDetails(target) !== false) tools.dismiss(); }}><${Icon} n="sliders" s=${15}/> Özellikler</button>`}
        ${onImage && image && html`<button type="button" onClick=${() => { onImage({ url:image,name:target.label }); tools.dismiss(); }}><${Icon} n="image" s=${15}/> Görseli düzenle</button>`}
        ${onRequest && html`<button type="button" aria-expanded=${requestOpen} onClick=${() => {
          setRequestOpen(!requestOpen);
          if (!requestOpen) requestAnimationFrame(() => windowRef.current?.querySelector("textarea")?.focus());
        }}><${Icon} n="sparkles" s=${15}/> İstek yaz</button>`}
        <span class="et-status" role="status" aria-live="polite">${notice}</span>
      </footer>
    </section>`;
  }
  return { Panel, useTarget };
};
