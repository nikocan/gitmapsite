/* Görsel Atölyesi: kullanıcı görsellerini yerelde düzenler; sağlayıcı işi yalnız onGenerate ile başlar. */
(function (root) {
  "use strict";
  // Maintain the original pixel budget while retaining detail on wide gallery strips.
  const LIMIT = 2560;
  const clamp = (n, min, max) => Math.max(min, Math.min(max, Number(n) || 0));
  function cropBox(width, height, aspect) {
    const ratio = Number(aspect) || width / height;
    let w = width, h = Math.round(width / ratio);
    if (h > height) { h = height; w = Math.round(height * ratio); }
    return { x: Math.round((width - w) / 2), y: Math.round((height - h) / 2), w, h };
  }
  function rectangle(a, b, width, height) {
    const x = clamp(Math.min(a.x, b.x), 0, width - 1), y = clamp(Math.min(a.y, b.y), 0, height - 1);
    return { x: Math.round(x), y: Math.round(y), w: Math.round(clamp(Math.abs(a.x - b.x), 0, width - x)), h: Math.round(clamp(Math.abs(a.y - b.y), 0, height - y)) };
  }
  function loadPicture(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (!/^(data:|blob:)/.test(url)) img.crossOrigin = "anonymous";
      img.onload = () => img.naturalWidth && img.naturalHeight ? resolve(img) : reject(new Error("Görselin boyutu okunamadı."));
      img.onerror = () => reject(new Error("Görsel açılamadı. Dosyayı cihazından yükleyebilirsin."));
      img.src = url;
    });
  }
  function canvas(width, height) {
    const c = document.createElement("canvas"); c.width = width; c.height = height; return c;
  }
  function readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader(); reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Dosya okunamadı.")); reader.readAsDataURL(file);
    });
  }
  root.GM_IMAGE_WORKSPACE = function createImageWorkspace({ React, Icon }) {
    const h = React.createElement;
    const ScreenEditor = root.GM_REFERENCE_SCREEN.editor(React);
    const { useEffect, useRef, useState } = React;
    return function ImageWorkspace({ projectKey, images = [], initialImage, onSave, onGenerate, onDesign, loadRemote, toast, controllerRef, onDirtyChange }) {
      const [screenEdit,setScreenEdit] = useState(false);
      const [designKind, setDesignKind] = useState("app");
      const [frames, setFrames] = useState([]), [position, setPosition] = useState(0);
      const [original, setOriginal] = useState(null), [saved, setSaved] = useState(null), [name, setName] = useState("Görsel");
      const [selection, setSelection] = useState(null), [tool, setTool] = useState("move"), [ratio, setRatio] = useState("free");
      const [compare, setCompare] = useState(false), [split, setSplit] = useState(50), [versions, setVersions] = useState(false);
      const [light, setLight] = useState(100), [contrast, setContrast] = useState(100);
      const [busy, setBusy] = useState(""), [error, setError] = useState(""), [fitted, setFitted] = useState({ w: 480, h: 320 });
      const input = useRef(null), stage = useRef(null), paper = useRef(null), drag = useRef(null), ticket = useRef(0), alive = useRef(true);
      const state = useRef(null), incoming = useRef(null), scope = useRef(projectKey);
      const current = frames[position] || null;
      const adjusted = light !== 100 || contrast !== 100;
      const dirty = !!current && (current.url !== saved?.url || adjusted);
      state.current = { current, original, saved, dirty, busy, name, position, frames, light, contrast };
      const icon = (n) => Icon ? h(Icon, { n, s: 16 }) : null;
      const button = (label, run, opt = {}) => { const { icon: symbol, ...attrs } = opt; return h("button", { type: "button", className: "iw-action", onClick: run, ...attrs }, symbol ? icon(symbol) : null, h("span", null, label)); };
      function canLeave() {
        if (state.current.busy) { toast?.("Görsel işleminin bitmesini bekle."); return false; }
        return !state.current.dirty || confirm("Görsel düzenlemelerini henüz projeye eklemedin. Kaydetmeden ayrılmak istiyor musun?");
      }
      useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);
      useEffect(() => {
        if (!controllerRef) return;
        controllerRef.current = { canLeave, openImage, getState: () => ({ name: state.current.name, dirty: state.current.dirty, busy: !!state.current.busy, width: state.current.current?.w || 0, height: state.current.current?.h || 0 }) };
        return () => { controllerRef.current = null; };
      });
      useEffect(() => { alive.current = true; return () => { alive.current = false; ticket.current++; incoming.current = null; }; }, []);
      useEffect(() => {
        if (scope.current === projectKey) return;
        setScreenEdit(false); scope.current = projectKey; ticket.current++; incoming.current = null;
        // The parent's navigation guard already approved this scope change. Reset
        // the synchronous guard before the initial-image effect runs below.
        state.current = { current: null, original: null, saved: null, dirty: false, busy: "", name: "Görsel", position: 0, frames: [], light: 100, contrast: 100 };
        drag.current = null;
        setFrames([]); setPosition(0); setOriginal(null); setSaved(null); setName("Görsel"); setSelection(null); setLight(100); setContrast(100); setBusy(""); setError(""); setCompare(false); setVersions(false); setTool("move"); setRatio("free");
      }, [projectKey]);
      useEffect(() => {
        if (!initialImage?.url || incoming.current === initialImage.url) return;
        openImage(initialImage);
      }, [initialImage?.url, projectKey]);
      useEffect(() => {
        if (!stage.current || !current) return;
        const fit = () => {
          const box = stage.current.getBoundingClientRect();
          const scale = Math.min(Math.max(1, box.width - 32) / current.w, Math.max(120, box.height - 32) / current.h, 1);
          setFitted({ w: Math.max(1, Math.floor(current.w * scale)), h: Math.max(1, Math.floor(current.h * scale)) });
        };
        const observer = new ResizeObserver(fit); observer.observe(stage.current); fit(); return () => observer.disconnect();
      }, [current?.w, current?.h]);
      useEffect(() => {
        const beforeUnload = e => { if (state.current.dirty) { e.preventDefault(); e.returnValue = ""; } };
        addEventListener("beforeunload", beforeUnload); return () => removeEventListener("beforeunload", beforeUnload);
      }, []);
      function resetControls() { setScreenEdit(false); setSelection(null); setLight(100); setContrast(100); setCompare(false); }
      function commit(next) {
        const keep = state.current.frames.slice(0, state.current.position + 1).slice(-7);
        setFrames([...keep, next]); setPosition(keep.length); resetControls();
      }
      async function openImage(item, prepared) {
        if (!item?.url) return false;
        if (prepared ? prepared.scope !== scope.current || prepared.id !== ticket.current || !alive.current : !canLeave()) return false;
        const id = prepared?.id || ++ticket.current, ownScope = scope.current;
        incoming.current = item.url; state.current.busy = "Görsel açılıyor"; setBusy("Görsel açılıyor"); setError("");
        try {
          let source = item.url;
          if (!/^(data:image\/(?:png|jpeg|webp|gif);base64,|blob:)/i.test(source)) {
            const url = new URL(source, location.href);
            if (!/^https?:$/.test(url.protocol)) throw new Error("Bu görsel adresi desteklenmiyor.");
            if (url.origin !== location.origin && loadRemote) {
              try { source = await loadRemote(url.href); } catch { source = url.href; }
            } else source = url.href;
          }
          if (id !== ticket.current || ownScope !== scope.current || !alive.current) return false;
          const img = await loadPicture(source);
          if (id !== ticket.current || ownScope !== scope.current || !alive.current) return false;
          if (img.naturalWidth * img.naturalHeight > 40000000) throw new Error("Görsel çok büyük. 40 megapikselden küçük bir dosya seç.");
          const scale = Math.min(1, LIMIT / Math.max(img.naturalWidth, img.naturalHeight), 1600 / Math.sqrt(img.naturalWidth * img.naturalHeight));
          const c = canvas(Math.max(1, Math.round(img.naturalWidth * scale)), Math.max(1, Math.round(img.naturalHeight * scale)));
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          let url; try { url = c.toDataURL("image/png"); } catch { throw new Error("Bu görselin sitesi düzenlemeye izin vermiyor. Görseli indirip cihazından yükle."); }
          if (id !== ticket.current || !alive.current) return false;
          const frame = { url, w: c.width, h: c.height, label: "Orijinal" };
          setName(item.name || "Görsel"); setFrames([frame]); setPosition(0); setOriginal(frame); setSaved(frame); resetControls(); setRatio("free");
          return true;
        } catch (err) { if (id === ticket.current && ownScope === scope.current && alive.current) setError(err.message); return false; }
        finally { if (id === ticket.current && ownScope === scope.current && alive.current) { state.current.busy = ""; setBusy(""); } }
      }
      async function upload(file) {
        if (!file) return;
        if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) { setError("PNG, JPG, WebP veya GIF dosyası seç. Hareketli görsellerin ilk karesi düzenlenir."); return; }
        if (file.size > 12000000) { setError("Görsel 12 MB'den küçük olmalı."); return; }
        if (!canLeave()) return;
        const id = ++ticket.current, ownScope = scope.current;
        state.current.busy = "Dosya okunuyor"; setBusy("Dosya okunuyor"); setError("");
        try {
          const url = await readFile(file);
          if (id !== ticket.current || ownScope !== scope.current || !alive.current) return;
          await openImage({ url, name: file.name }, { id, scope: ownScope });
        } catch (err) { if (id === ticket.current && ownScope === scope.current && alive.current) setError(err.message); }
        finally { if (id === ticket.current && ownScope === scope.current && alive.current) { state.current.busy = ""; setBusy(""); } }
      }
      async function edit(label, draw, isolated = current?.isolated) {
        if (!current || busy) return;
        const id = ++ticket.current; setBusy(label); setError("");
        try {
          const img = await loadPicture(current.url), out = draw(img);
          const frame = { url: out.toDataURL("image/png"), w: out.width, h: out.height, label, isolated };
          if (id === ticket.current && alive.current) commit(frame);
        } catch (err) { if (id === ticket.current) setError(err.message || "Düzenleme uygulanamadı."); }
        finally { if (id === ticket.current && alive.current) setBusy(""); }
      }
      const crop = () => selection?.w > 1 && selection?.h > 1 && edit("Kırpıldı", img => {
        const c = canvas(selection.w, selection.h); c.getContext("2d").drawImage(img, selection.x, selection.y, selection.w, selection.h, 0, 0, selection.w, selection.h); return c;
      });
      const erase = () => selection?.w > 1 && selection?.h > 1 && edit("Seçili alan kaldırıldı", img => {
        const c = canvas(current.w, current.h), ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0); ctx.clearRect(selection.x, selection.y, selection.w, selection.h); return c;
      });
      const rotate = () => edit("Döndürüldü", img => {
        const c = canvas(current.h, current.w), ctx = c.getContext("2d"); ctx.translate(c.width / 2, c.height / 2); ctx.rotate(Math.PI / 2); ctx.drawImage(img, -current.w / 2, -current.h / 2); return c;
      });
      const flip = () => edit("Yansıtıldı", img => {
        const c = canvas(current.w, current.h), ctx = c.getContext("2d"); ctx.translate(c.width, 0); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0); return c;
      });
      function adjustedCanvas(img) {
        const c = canvas(current.w, current.h), ctx = c.getContext("2d"); ctx.filter = "brightness(" + light + "%) contrast(" + contrast + "%)"; ctx.drawImage(img, 0, 0); return c;
      }
      const applyLight = () => edit("Işık düzenlendi", adjustedCanvas);
      function historyStep(to) { if (busy) return; setPosition(clamp(to, 0, frames.length - 1)); resetControls(); }
      function setAspect(value) {
        setRatio(value); setCompare(false); setTool("select");
        if (current) setSelection(cropBox(current.w, current.h, value === "free" ? current.w / current.h : Number(value)));
      }
      function selectPanel(index) {
        if (!current || busy) return;
        setTool("select"); setCompare(false); setRatio("free");
        const x = Math.round(current.w * index / 3);
        setSelection({ x, y:0, w:Math.round(current.w * (index + 1) / 3) - x, h:current.h });
      }
      function point(e) {
        const b = paper.current.getBoundingClientRect();
        return { x: clamp((e.clientX - b.left) / b.width * current.w, 0, current.w), y: clamp((e.clientY - b.top) / b.height * current.h, 0, current.h) };
      }
      function pointerDown(e) {
        if (tool !== "select" || compare || busy || e.button !== 0) return;
        e.preventDefault(); paper.current.setPointerCapture?.(e.pointerId); drag.current = point(e); setSelection(null);
      }
      function pointerMove(e) {
        if (!drag.current || !current) return;
        const box = rectangle(drag.current, point(e), current.w, current.h);
        if (ratio !== "free") { const r = Number(ratio); box.h = Math.min(box.h, Math.floor(box.w / r)); box.w = Math.floor(box.h * r); }
        setSelection(box);
      }
      function pointerUp(e) { if (drag.current) pointerMove(e); drag.current = null; if (paper.current?.hasPointerCapture?.(e.pointerId)) paper.current.releasePointerCapture(e.pointerId); }
      async function save() {
        if (!current || busy || !onSave) return;
        const id = ++ticket.current; const ownScope = scope.current; state.current.busy = "Projeye ekleniyor"; setBusy("Projeye ekleniyor"); setError("");
        try {
          const img = await loadPicture(current.url), c = adjustedCanvas(img);
          let url = c.toDataURL("image/webp", 0.94);
          if (url.length > 1800000) throw new Error("Görsel proje için fazla büyük. Daha küçük bir alanı kırpabilir veya PNG olarak indirebilirsin.");
          if (id !== ticket.current || ownScope !== scope.current || !alive.current) return;
          const result = await onSave({ url, thumb: url, name: name.replace(/\.[^.]+$/, "") + " · düzenlendi", src: "atolye", width: c.width, height: c.height, projectKey: ownScope });
          if (result === false) throw new Error("Görsel projeye eklenemedi; düzenlemelerin burada korunuyor.");
          if (id !== ticket.current || ownScope !== scope.current || !alive.current) return;
          const frame = { url: c.toDataURL("image/png"), w: c.width, h: c.height, label: "Projeye eklendi" };
          commit(frame); setSaved(frame); toast?.("Düzenlenen görsel projeye eklendi.");
        } catch (err) { if (id === ticket.current && ownScope === scope.current && alive.current) setError(err.message); }
        finally { if (id === ticket.current && ownScope === scope.current && alive.current) { state.current.busy = ""; setBusy(""); } }
      }
      function enhance() {
        return edit("İyileştirildi", img => {
          const c = adjustedCanvas(img), ctx = c.getContext("2d");
          const pixels = ctx.getImageData(0, 0, c.width, c.height), dst = pixels.data;
          const src = dst.slice(), stride = 4 * c.width;
          // Mild local sharpening with a bounded boost around text and edges.
          for (let y = 1; y < c.height - 1; y++) for (let x = 1; x < c.width - 1; x++) {
            const i = y * stride + x * 4;
            if (!src[i + 3]) continue;
            for (let k = i; k < i + 3; k++) {
              const avg = (src[k - 4] + src[k + 4] + src[k - stride] + src[k + stride]) / 4;
              dst[k] = 128 + (src[k] - 128) * 1.035 + clamp((src[k] - avg) * 0.42, -14, 14);
            }
          }
          ctx.putImageData(pixels, 0, 0);
          return c;
        });
      }
      async function useDesign(action) {
        if (!current || state.current.busy || !onDesign) return;
        const id = ++ticket.current, key = scope.current;
        const active = () => id === ticket.current && key === scope.current && alive.current;
        state.current.busy = "Referans hazırlanıyor"; setBusy(state.current.busy); setError("");
        try {
          const source = adjustedCanvas(await loadPicture(current.url));
          const area = usableSelection ? selection : { x:0, y:0, w:source.width, h:source.height };
          const out = canvas(area.w, area.h);
          out.getContext("2d").drawImage(source, area.x, area.y, area.w, area.h, 0, 0, area.w, area.h);
          const blob = await new Promise(resolve => out.toBlob(resolve, "image/png"));
          if (!active()) return;
          if (!blob) throw new Error("Referans hazırlanamadı. Daha küçük bir alan seç.");
          const file = new File([blob], "Atölye.png", { type:blob.type });
          const isolated = !!current.isolated || (area.h > area.w * 1.6 && area.h < area.w * 2.7);
          const colors = isolated ? root.GM_REFERENCE_SCREEN.measure(out.getContext("2d").getImageData(0,0,area.w,area.h)) : "";
          await onDesign({ file, action, kind:designKind, projectKey:key, colors });
        } catch (err) { if (active()) setError(err.message || "Görsel işlenemedi."); }
        finally { if (active()) { state.current.busy = ""; setBusy(""); } }
      }

      async function download() {
        if (!current || busy) return;
        const id = ++ticket.current, ownScope = scope.current;
        state.current.busy = "PNG hazırlanıyor"; setBusy("PNG hazırlanıyor"); setError("");
        try {
          const img = await loadPicture(current.url), c = adjustedCanvas(img);
          if (id !== ticket.current || ownScope !== scope.current || !alive.current) return;
          const a = document.createElement("a"); a.download = (name.replace(/\.[^.]+$/, "").replace(/[^\p{L}\p{N}_ -]/gu, "").slice(0, 70) || "gitmapp-gorsel") + ".png"; a.href = c.toDataURL("image/png"); a.click();
        } catch (err) { if (id === ticket.current && ownScope === scope.current && alive.current) setError(err.message); } finally { if (id === ticket.current && ownScope === scope.current && alive.current) { state.current.busy = ""; setBusy(""); } }
      }
      const imageList = images.filter(item => item && item.url && item.type !== "video").slice(0, 12);
      const usableSelection = selection && selection.w > 1 && selection.h > 1;
      const filter = "brightness(" + light + "%) contrast(" + contrast + "%)";
      return h("section", { className: "gm-image-workspace", "aria-label": "Görsel Atölyesi" },
        h("input", { ref: input, type: "file", hidden: true, accept: "image/png,image/jpeg,image/webp,image/gif", "aria-label": "Görsel yükle", onChange: e => { const file = e.target.files[0]; e.target.value = ""; upload(file); } }),
        h("header", { className: "iw-heading" }, h("div", null, h("strong", null, "Görsel Atölyesi"), current && h("span", null, current.w + " × " + current.h + " · " + (dirty ? "Kaydedilmemiş düzenleme" : "Hazır"))),
          root.GitmappInfoHelp?.render?.("image"),
          current && button("Yükle", () => input.current.click(), { icon: "upload", disabled: !!busy }), onGenerate && button("Yeni görsel", () => { if (canLeave()) onGenerate(); }, { icon: "sparkles", disabled: !!busy })),
        screenEdit && current && h(ScreenEditor, {
          frame:current, region:usableSelection?selection:{x:0,y:0,w:current.w,h:current.h},
          onCancel:()=>setScreenEdit(false),
          onApply:points=>{
            setScreenEdit(false);
            edit("Perspektif düzeltildi", img=>root.GM_REFERENCE_SCREEN.straighten(adjustedCanvas(img),points),true);
          }
        }),
        error && h("p", { className: "iw-error", role: "alert" }, error),
        imageList.length > 0 && h("div", { className: "iw-assets", "aria-label": "Proje görselleri" }, imageList.map((item, i) => h("button", { key: item.id || i, type: "button", onClick: () => openImage(item), disabled: !!busy, title: item.name || "Görsel", "aria-label": (item.name || "Görsel " + (i + 1)) + " düzenle" }, h("img", { src: item.thumb || item.url, alt: "", loading: "lazy" }), h("span", null, item.name || "Görsel")))),
        current && h("div", { className: "iw-toolbar", role: "toolbar", "aria-label": "Görsel araçları" },
          button("Ekranı düzelt", ()=>setScreenEdit(true), { disabled:!!busy||compare||current.w<10||current.h<10, title:"Eğik ekranın dört köşesini işaretle" }),
          button("İyileştir", enhance, { icon:"sparkles", disabled:!!busy, title:"Keskinlik ve kontrastı iyileştir" }),
          current.w >= 3 * current.h && h("label", { className:"iw-ratio" }, "Üçlü görsel",
            h("select", { value:"", disabled:!!busy, "aria-label":"Üçlü görselden bölüm seç", onChange:e=>{
              if(e.target.value==="all"){setSelection(null);setTool("move");return}
              if(e.target.value!=="")selectPanel(Number(e.target.value));
            }}, h("option",{value:"",disabled:true},"Bölüm seç"),
              ["Sol","Orta","Sağ"].map((label,i)=>h("option",{key:i,value:i},label)),
              h("option",{value:"all"},"Tümü"))),
          button("Alan seç", () => { setTool(tool === "select" ? "move" : "select"); setCompare(false); }, { icon: "pointer", "aria-pressed": tool === "select", disabled: !!busy }),
          h("label", { className: "iw-ratio" }, "Oran", h("select", { "aria-label": "Kırpma oranı", value: ratio, disabled: !!busy, onChange: e => setAspect(e.target.value) }, [["free", "Serbest"], ["1", "1:1"], ["0.75", "3:4"], [String(4 / 3), "4:3"], [String(9 / 16), "9:16"], [String(16 / 9), "16:9"]].map(([value, label]) => h("option", { value, key: value }, label)))),
          button("Kırp", crop, { disabled: !!busy || !usableSelection }), button("Alanı kaldır", erase, { disabled: !!busy || !usableSelection, title: "Seçili alanı saydam yapar" }),
          button("Döndür", rotate, { disabled: !!busy, icon: "refresh" }), button("Yansıt", flip, { disabled: !!busy }),
          button("Geri al", () => historyStep(position - 1), { disabled: !!busy || position < 1, icon: "undo" }), button("Yinele", () => historyStep(position + 1), { disabled: !!busy || position >= frames.length - 1 })),
        h("div", { className: "iw-stage" + (tool === "select" && !compare ? " selecting" : ""), ref: stage, onDragOver: e => e.preventDefault(), onDrop: e => { e.preventDefault(); upload(e.dataTransfer.files[0]); } },
          !current ? h("div", { className: "iw-empty" }, icon("image"), h("h3", null, "Görselini buraya bırak"), button("Görsel seç", () => input.current.click(), { className: "btn", disabled: !!busy }), h("small", null, "PNG, JPG, WebP · En fazla 12 MB")) :
            h("div", { className: "iw-paper", ref: paper, style: { width: fitted.w, height: fitted.h }, onPointerDown: pointerDown, onPointerMove: pointerMove, onPointerUp: pointerUp, onPointerCancel: e => { drag.current = null; if (paper.current?.hasPointerCapture?.(e.pointerId)) paper.current.releasePointerCapture(e.pointerId); }, role: "group", "aria-label": "Görsel düzenleme tuvali" },
              h("img", { src: current.url, alt: name + " — düzenlenen görsel", draggable: false, style: { filter } }),
              compare && original && h("div", { className: "iw-before", style: { clipPath: "inset(0 " + (100 - split) + "% 0 0)" } }, h("img", { src: original.url, alt: "Görselin ilk hâli", draggable: false })),
              compare && h("div", { className: "iw-compare-line", style: { left: split + "%" } }),
              !compare && usableSelection && h("div", { className: "iw-selection", style: { left: selection.x / current.w * 100 + "%", top: selection.y / current.h * 100 + "%", width: selection.w / current.w * 100 + "%", height: selection.h / current.h * 100 + "%" }, "aria-hidden": true }, h("span", null, selection.w + " × " + selection.h))),
          busy && h("div", { className: "iw-busy", role: "status" }, h("span", { className: "work-pulse", "aria-hidden": true }), busy)),
        current && onDesign && h("div", { className:"iw-design", role:"group", "aria-label":"Görselden tasarla" },
          h("label", { className:"iw-ratio" }, usableSelection ? "Seçili alan" : "Tüm görsel",
            h("select", { value:designKind, disabled:!!busy, "aria-label":"Tasarım hedefi", onChange:e=>setDesignKind(e.target.value) },
              h("option", { value:"app" }, "Mobil uygulama"), h("option", { value:"site" }, "Web sitesi"))),
          button("Açıkla", ()=>useDesign("describe"), { disabled:!!busy }),
          button("Planla", ()=>useDesign("plan"), { disabled:!!busy }),
          button("Arayüz oluştur", ()=>useDesign("build"), { className:"btn", disabled:!!busy })),
        current && h("div", { className: "iw-adjustments" },
          h("label", null, "Işık", h("input", { type: "range", min: 30, max: 170, value: light, disabled: !!busy, "aria-label": "Görsel ışığı", onChange: e => setLight(Number(e.target.value)) }), h("output", null, light + "%")),
          h("label", null, "Kontrast", h("input", { type: "range", min: 30, max: 170, value: contrast, disabled: !!busy, "aria-label": "Görsel kontrastı", onChange: e => setContrast(Number(e.target.value)) }), h("output", null, contrast + "%")),
          button("Uygula", applyLight, { disabled: !!busy || !adjusted })),
        current && h("div", { className: "iw-compare" }, button("Önce / Sonra", () => { setCompare(v => !v); setSelection(null); }, { "aria-pressed": compare, disabled: !!busy }),
          compare ? h("label", null, h("span", null, "Önce"), h("input", { type: "range", min: 0, max: 100, value: split, "aria-label": "Önce ve sonra karşılaştırma", onChange: e => setSplit(Number(e.target.value)) }), h("span", null, "Sonra")) : h("small", null, tool === "select" ? "Tuvalde sürükleyerek alan seç. Kaldırılan alan saydam olur." : "Orijinal dosyan değişmez."),
          button("Geçmiş", () => setVersions(v => !v), { "aria-expanded": versions, "aria-controls": "image-workspace-history" })),
        current && versions && h("ol", { className: "iw-history", id: "image-workspace-history" }, frames.map((frame, i) => h("li", { key: i }, button(frame.label, () => historyStep(i), { "aria-current": i === position ? "step" : undefined, disabled: !!busy })))),
        current && h("footer", { className: "iw-footer" }, h("small", null, name), button("PNG indir", download, { disabled: !!busy, icon: "download" }), button("Projeye ekle", save, { className: "btn", disabled: !!busy || !onSave }))
      );
    };
  };
  root.GM_IMAGE_WORKSPACE.geometry = { cropBox, rectangle };
})(globalThis);
