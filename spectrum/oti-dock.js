/* Gitmapp v9.63.0 — Oti Yan Asistanı (OtiDock)
   Nerede: sağda (veya solda) açılan, sürüklenebilen, kenara yapışan, boyutu ayarlanan ve küreye küçülen yan sohbet.
   Ne yapar: Stüdyo tek akış olarak "Çalışma" alanında kalır; Oti ise kendi penceresinde konuşur.
     - Açık / çalışan / biten çalışmaları (oturum, proje, dal, durum) bilir ve canlı izler.
     - Konuşulan konu çalışılan projeden farklıysa "Yeni dal" veya "Yeni proje" önerir; seçilirse Stüdyo'da başlatır.
     - Sesli görüşme Oti'nin kendi penceresinde açılır (mevcut canlı ses altyapısı).
   Testler: server/oti-dock.test.mjs (konu ayrımı ve kayıt biçimi). */
(function (global) {
  "use strict";

  const STORE_KEY = "gms_otiDock";
  const MSG_KEY = "gms_otiDockMsgs";
  const MIN_W = 320, MAX_W = 560, DEF_W = 384;

  const STOP = new Set(("ve veya ile için gibi bir bu şu o da de mi mı mu mü ne nasıl ama fakat çok daha en olan olarak " +
    "yap yapalım yapar yapın ekle ekleyelim geliştir geliştirelim oluştur kur düzelt tasarla istiyorum lazım bana bize şimdi " +
    "sonra önce yeni proje uygulama sayfa site app web sistem modül bölüm kısım").split(/\s+/));
  const BUILD_RE = /\b(yap|yapal[ıi]m|ekle|geli[şs]tir|olu[şs]tur|kur|d[üu]zelt|tasarla|in[şs]a|ba[şs]lat|haz[ıi]rla|entegre|ba[ğg]la|yay[ıi]nla)/i;

  function fold(s) {
    return String(s || "").toLocaleLowerCase("tr")
      .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c");
  }
  function stems(text) {
    const out = new Set();
    for (const w of String(text || "").toLocaleLowerCase("tr").split(/[^a-zçğıöşü0-9]+/)) {
      if (w.length < 3 || STOP.has(w)) continue;
      out.add(fold(w).slice(0, 5));
    }
    return out;
  }
  /** Mesajın çalışılan projeyle aynı konuda olup olmadığını tahmin eder. Saf fonksiyon (test edilir). */
  function topicRoute(message, active) {
    const msg = String(message || "").trim();
    const wantsBuild = BUILD_RE.test(msg);
    if (!active || !(active.title || active.prompt)) return { kind: wantsBuild ? "new-project" : "chat", overlap: 0, wantsBuild };
    const a = stems((active.title || "") + " " + (active.prompt || "") + " " + (active.branch || "").replace(/^oti\//, "").replace(/-/g, " "));
    const m = stems(msg);
    let overlap = 0;
    for (const s of m) if (a.has(s)) overlap++;
    if (!wantsBuild) return { kind: "chat", overlap, wantsBuild };
    if (overlap > 0 || m.size === 0) return { kind: "same", overlap, wantsBuild };
    return { kind: "different", overlap, wantsBuild };
  }
  function branchSlug(text) {
    const base = fold(text).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);
    return "oti/" + (base || "calisma");
  }
  function readLS(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }
  function writeLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } }
  function ago(t) {
    if (!t) return "";
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 50) return "şimdi";
    if (s < 3600) return Math.round(s / 60) + " dk";
    if (s < 86400) return Math.round(s / 3600) + " sa";
    return Math.round(s / 86400) + " g";
  }
  const STATUS = {
    running: { label: "Çalışıyor", tone: "run" },
    waiting: { label: "Onay bekliyor", tone: "wait" },
    done: { label: "Bitti", tone: "ok" },
    error: { label: "Sorun var", tone: "err" },
    idle: { label: "Hazır", tone: "idle" }
  };

  function GitmappOtiDock({ React, html, Icon, api, toast }) {
    const { useState, useEffect, useRef, useMemo, useCallback } = React;

    function act(a, timeout = 9000) {
      return new Promise((resolve) => {
        let settled = false;
        const t = setTimeout(() => { if (!settled) { settled = true; resolve(false); } }, timeout);
        dispatchEvent(new CustomEvent("gm:act", { detail: { a, active: () => true, done: (r) => { if (settled) return; settled = true; clearTimeout(t); resolve(r); } } }));
      });
    }
    async function studioReady() {
      if (!global.__gmStudio?.scope) dispatchEvent(new CustomEvent("gm:show-page", { detail: { view: "studio" } }));
      for (let i = 0; i < 50 && !global.__gmStudio?.scope; i++) await new Promise((r) => setTimeout(r, 100));
      return !!global.__gmStudio?.scope;
    }

    function OtiOrb({ size = 30, state = "idle" }) {
      return html`<span class=${"od-orb is-" + state} style=${{ width: size + "px", height: size + "px" }} aria-hidden="true"><i></i><i></i></span>`;
    }

    function OtiDock({ sessions = [], openSession, onCall, liveReady = false, signedIn = false, hidden = false }) {
      const saved = useMemo(() => readLS(STORE_KEY, {}), []);
      // İlk kez gelen masaüstü kullanıcısında Oti yanda açık başlar (keşfedilsin); sonra son tercih hatırlanır
      const [open, setOpen] = useState(saved.open == null ? !!(global.matchMedia?.("(min-width: 1280px)").matches) : !!saved.open);
      const [expanded, setExpanded] = useState(false);
      const [side, setSide] = useState(saved.side === "left" ? "left" : "right");
      const [top, setTop] = useState(Number.isFinite(saved.top) ? saved.top : 72);
      const [width, setWidth] = useState(Math.min(MAX_W, Math.max(MIN_W, saved.width || DEF_W)));
      const [compact, setCompact] = useState(!!saved.compact);
      const [drag, setDrag] = useState(null);
      const [msgs, setMsgs] = useState(() => readLS(MSG_KEY, []));
      const [input, setInput] = useState("");
      const [busy, setBusy] = useState(false);
      const [route, setRoute] = useState(null);
      const [live, setLive] = useState(() => global.__gmDotLiveState || null);
      const [vw, setVw] = useState(() => global.innerWidth || 0);
      const [, bump] = useState(0);
      const prevStatus = useRef({});
      const notedRef = useRef(new Set());
      const voiceTurnIdsRef = useRef(new Set());
      const prevVoiceOnRef = useRef(false);
      const listRef = useRef(null);
      const inputRef = useRef(null);

      function renderInlineMd(str, kp) {
        const parts = [];
        const re = /(\*\*([^*\n]+)\*\*|`([^`\n]+)`)/g;
        let last = 0, m, idx = 0;
        while ((m = re.exec(str))) {
          if (m.index > last) parts.push(str.slice(last, m.index));
          if (m[2] !== undefined) parts.push(html`<strong key=${kp + "b" + idx++}>${m[2]}</strong>`);
          else if (m[3] !== undefined) parts.push(html`<code key=${kp + "c" + idx++}>${m[3]}</code>`);
          last = m.index + m[0].length;
        }
        if (last < str.length) parts.push(str.slice(last));
        return parts.length ? parts : str;
      }
      function renderOtiMessage(text) {
        const lines = String(text || "").replace(/\r\n?/g, "\n").split("\n");
        const blocks = [];
        let list = null, para = [];
        const flushPara = () => {
          if (!para.length) return;
          blocks.push(html`<p key=${"p" + blocks.length} class="od-msg-p">${para.map((ln, i) => html`<${React.Fragment} key=${i}>${i > 0 && html`<br/>`}${renderInlineMd(ln, "p" + blocks.length + "_" + i + "_")}<//>`)}</p>`);
          para = [];
        };
        const flushList = () => {
          if (!list) return;
          const Tag = list.ordered ? "ol" : "ul";
          blocks.push(html`<${Tag} key=${"l" + blocks.length} class="od-msg-list">${list.items.map((it, i) => html`<li key=${i}>${renderInlineMd(it, "l" + blocks.length + "_" + i + "_")}</li>`)}</${Tag}>`);
          list = null;
        };
        for (const raw of lines) {
          const t = raw.trim();
          if (!t) { flushPara(); flushList(); continue; }
          const ul = raw.match(/^\s*[-*•]\s+(.+)$/);
          const ol = raw.match(/^\s*\d+[.)]\s+(.+)$/);
          if (ul) {
            flushPara();
            if (!list || list.ordered) { flushList(); list = { ordered: false, items: [] }; }
            list.items.push(ul[1]);
          } else if (ol) {
            flushPara();
            if (!list || !list.ordered) { flushList(); list = { ordered: true, items: [] }; }
            list.items.push(ol[1]);
          } else {
            flushList();
            para.push(raw);
          }
        }
        flushPara();
        flushList();
        return blocks.length ? blocks : text;
      }

      useEffect(() => { writeLS(STORE_KEY, { open, side, top, width, compact }); }, [open, side, top, width, compact]);
      // Oturum geri yüklenirken üst küreye basıldıysa tıklama kaybolmaz: hazır olunca pencere açılır
      useEffect(() => { if (global.__gmPendingOtiDock) { global.__gmPendingOtiDock = false; setOpen(true); } }, []);
      useEffect(() => { writeLS(MSG_KEY, msgs.slice(-40)); requestAnimationFrame(() => { const l = listRef.current; if (l) l.scrollTop = l.scrollHeight; }); }, [msgs, open, expanded]);
      useEffect(() => {
        const r = () => bump((n) => n + 1);
        const o = (e) => { const d = e.detail || {}; setOpen(d.open == null ? (v) => !v : !!d.open); if (d.expanded != null) setExpanded(!!d.expanded); if (d.prompt) setInput(String(d.prompt)); if (d.open !== false) requestAnimationFrame(() => inputRef.current?.focus()); };
        const k = (e) => { if (e.altKey && (e.key === "o" || e.key === "O")) { e.preventDefault(); setOpen((v) => !v); } };
        const lv = (e) => setLive(e.detail || null);
        const vt = (e) => {
          const d = e?.detail;
          if (!d || !d.content || (d.role !== "user" && d.role !== "assistant")) return;
          const id = String(d.id || (d.role + ":" + (d.at || "") + ":" + d.content.slice(0, 48)));
          if (voiceTurnIdsRef.current.has(id)) return;
          voiceTurnIdsRef.current.add(id);
          setMsgs((m) => {
            if (m.some((x) => x.voiceId === id)) return m;
            return [...m, { role: d.role, content: String(d.content).trim(), at: d.at || Date.now(), voice: true, voiceId: id }];
          });
        };
        const rs = () => setVw(global.innerWidth || 0);
        addEventListener("gm:dot-live-state", lv); addEventListener("gm:dot-voice-turn", vt); addEventListener("resize", rs);
        addEventListener("gm:studio", r); addEventListener("gm:studio-run", r); addEventListener("gm:oti-dock", o); addEventListener("keydown", k);
        return () => { removeEventListener("gm:dot-live-state", lv); removeEventListener("gm:dot-voice-turn", vt); removeEventListener("resize", rs); removeEventListener("gm:studio", r); removeEventListener("gm:studio-run", r); removeEventListener("gm:oti-dock", o); removeEventListener("keydown", k); };
      }, []);

      const work = useMemo(() => (sessions || []).filter((s) => s && s.key && (s.kind === "dev" || s.projectName || s.git))
        .sort((a, b) => (b.status === "running") - (a.status === "running") || (b.at || 0) - (a.at || 0))
        // Her proje tek satır: en önemli (süren, yoksa en yeni) oturum temsil eder
        .filter((s, i, arr) => { const k = String(s.projectId || s.projectName || s.key); return arr.findIndex((x) => String(x.projectId || x.projectName || x.key) === k) === i; })
        .slice(0, 6), [sessions]);
      const studio = global.__gmStudio || {};
      const activeRec = work.find((s) => s.key === studio.scope) || null;
      const active = activeRec || studio.scope ? {
        key: studio.scope || activeRec?.key,
        title: activeRec?.projectName || activeRec?.name || activeRec?.title || "",
        prompt: activeRec?.prompt || studio.sonIstek || "",
        branch: activeRec?.git?.name || "",
        status: activeRec?.status || "idle"
      } : null;
      const runningCount = work.filter((s) => s.status === "running").length;

      // Çalışma durumu değişince Oti kendiliğinden haber verir (takip, tekil)
      useEffect(() => {
        const notes = [];
        for (const s of work) {
          const projId = String(s.projectId || s.projectName || s.key);
          const p = prevStatus.current[projId];
          const stamp = projId + ":" + s.status + ":" + (s.at || "");
          if (p === "running" && s.status === "done" && !notedRef.current.has(stamp)) {
            notedRef.current.add(stamp);
            notes.push({ role: "note", tone: "ok", content: `“${s.projectName || s.name || "Çalışma"}” tamamlandı${s.git?.name ? " · " + s.git.name : ""}.`, key: projId, at: Date.now() });
          }
          if (p === "running" && s.status === "error" && !notedRef.current.has(stamp)) {
            notedRef.current.add(stamp);
            notes.push({ role: "note", tone: "err", content: `“${s.projectName || s.name || "Çalışma"}” bir adımda durdu. Açıp kaldığı yerden sürdürebilirsin.`, key: projId, at: Date.now() });
          }
          prevStatus.current[projId] = s.status;
        }
        if (notes.length) {
          setMsgs((m) => {
            const recent = m.slice(-6);
            const fresh = notes.filter((n) => !recent.some((r) => r.role === "note" && r.content === n.content));
            return fresh.length ? [...m, ...fresh] : m;
          });
        }
      }, [work.map((s) => String(s.projectId || s.projectName || s.key) + ":" + s.status).join("|")]);

      // ---- Sürükle, kenara yapış, yeniden boyutlandır ----
      function startDrag(e) {
        if (e.button !== 0 || e.target.closest("button,input,textarea")) return;
        const rect = e.currentTarget.closest(".od-panel").getBoundingClientRect();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setDrag({ dx: e.clientX - rect.left, dy: e.clientY - rect.top, x: rect.left, y: rect.top, w: rect.width });
      }
      function moveDrag(e) {
        if (!drag) return;
        setDrag((d) => d && { ...d, x: e.clientX - d.dx, y: Math.max(8, Math.min(innerHeight - 120, e.clientY - d.dy)) });
      }
      function endDrag() {
        if (!drag) return;
        const center = drag.x + drag.w / 2;
        setSide(center < innerWidth / 2 ? "left" : "right");
        setTop(Math.round(Math.max(8, Math.min(innerHeight - 240, drag.y))));
        setDrag(null);
      }
      function startResize(e) {
        e.preventDefault();
        const x0 = e.clientX, w0 = width;
        const mv = (ev) => { const d = side === "right" ? x0 - ev.clientX : ev.clientX - x0; setWidth(Math.min(MAX_W, Math.max(MIN_W, w0 + d))); };
        const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); };
        addEventListener("pointermove", mv); addEventListener("pointerup", up);
      }
      function resizeKey(e) {
        const step = e.shiftKey ? 48 : 16;
        if (e.key === "ArrowLeft") setWidth((w) => Math.min(MAX_W, Math.max(MIN_W, w + (side === "right" ? step : -step))));
        if (e.key === "ArrowRight") setWidth((w) => Math.min(MAX_W, Math.max(MIN_W, w + (side === "right" ? -step : step))));
      }

      // ---- Konuşma ----
      async function send(text) {
        const t = String(text ?? input).trim();
        if (!t || busy) return;
        setInput("");
        const userMsg = { role: "user", content: t, at: Date.now() };
        const next = [...msgs, userMsg];
        setMsgs(next);
        const r = topicRoute(t, active);
        if (r.kind === "different" || r.kind === "new-project") setRoute({ prompt: t, kind: r.kind });
        else if (r.kind === "same" && active) setRoute({ prompt: t, kind: "same" });
        else setRoute(null);
        if (!signedIn) { setMsgs((m) => [...m, { role: "assistant", content: "Seninle konuşabilmem ve çalışmalarını izleyebilmem için önce giriş yap.", at: Date.now() }]); return; }
        setBusy(true);
        try {
          const context = {
            yer: "Oti yan sohbet",
            aktifCalisma: active ? { proje: active.title, dal: active.branch, durum: STATUS[active.status]?.label || active.status } : null,
            acikCalismalar: work.map((s) => ({ proje: s.projectName || s.name || "", dal: s.git?.name || "", durum: STATUS[s.status]?.label || s.status, son: ago(s.at) })),
            konuAyrimi: r.kind
          };
          const history = next.filter((m) => m.role === "user" || m.role === "assistant").slice(-12).map((m) => ({ role: m.role, content: m.content }));
          const j = await api("POST", "/api/ai/copilot", { mode: "sohbet", messages: history, context });
          setMsgs((m) => [...m, { role: "assistant", content: String(j?.reply || "").trim() || "Buradayım. Nasıl ilerleyelim?", at: Date.now() }]);
        } catch (err) {
          setMsgs((m) => [...m, { role: "assistant", err: true, content: (err?.message || "Yanıt alınamadı") + " · Tekrar dene ya da biraz sonra yaz.", at: Date.now() }]);
        } finally { setBusy(false); }
      }

      async function startWork(kind, prompt) {
        setRoute(null);
        if (!(await studioReady())) { toast?.("Stüdyo açılamadı. Sayfayı yenileyip tekrar dene."); return; }
        try {
          if (kind === "project") {
            await act({ t: "yeni" });
          } else if (kind === "branch") {
            const name = branchSlug(prompt);
            const ok = await global.__gmStudio?.createBranch?.(name);
            if (ok === false) toast?.("Dal açılamadı; mevcut dalda devam ediliyor.");
          }
          const started = await act({ t: "studioHandoff", prompt, run: true }, 15000);
          const where = kind === "project" ? "yeni projede" : kind === "branch" ? "yeni dalda" : "bu projede";
          setMsgs((m) => [...m, { role: "note", tone: started === false ? "err" : "run", content: started === false ? "İş başlatılamadı. Stüdyo'daki istem kutusuna yerleştirdim; oradan gönderebilirsin." : `Çalışma ${where} başladı. Adımları buradan izliyorum.`, at: Date.now() }]);
        } catch (err) {
          toast?.(err?.message || "İş başlatılamadı");
        }
      }

      // Sağ taraf tek yuva: Oti ile Teknik Alan / Web Yakalama paneli aynı anda açılmaz; önizleme açıkken dar ekranda Oti küreye iner
      const [paneOpen, setPaneOpen] = useState(false);
      const autoClosed = useRef(false);
      const rightOpen = useRef(false);
      const autoReopen = useRef(false);
      const openRef = useRef(open); openRef.current = open;
      useEffect(() => {
        const poll = setInterval(() => setPaneOpen(!!global.document?.querySelector(".spectrum-studio.workspace-open")), 700);
        const onRight = (e) => { const d = e.detail || {}; if (d.source === "dot") return; rightOpen.current = !!d.open; if (d.open && openRef.current) { autoClosed.current = true; setOpen(false); } };
        addEventListener("gm:right-panel-state", onRight);
        return () => { clearInterval(poll); removeEventListener("gm:right-panel-state", onRight); };
      }, []);
      useEffect(() => {
        const roomy = global.innerWidth >= 1680;
        if (paneOpen && !roomy && openRef.current) { autoClosed.current = true; setOpen(false); }
        else if (!paneOpen && autoClosed.current && !rightOpen.current) { autoClosed.current = false; autoReopen.current = true; setOpen(true); }
      }, [paneOpen]);
      useEffect(() => {
        if (!open) return;
        autoClosed.current = false;
        if (autoReopen.current) { autoReopen.current = false; return; }
        if (rightOpen.current) dispatchEvent(new CustomEvent("gm:close-right-panel", { detail: { source: "oti-dock" } }));
      }, [open]);
      // Sağa yapışık açıkken çalışma alanı daralır: Oti önizlemenin ve istem kutusunun üstüne binmez
      useEffect(() => {
        const root = global.document?.documentElement;
        if (!root) return;
        const wide = global.matchMedia?.("(min-width: 1100px)").matches;
        const reserve = open && !expanded && !hidden && wide && side === "right" && !drag && (!paneOpen || global.innerWidth >= 1680);
        if (reserve) { root.dataset.otiDock = "right"; root.style.setProperty("--od-w", width + "px"); }
        else delete root.dataset.otiDock;
        return () => { delete root.dataset.otiDock; };
      }, [open, expanded, hidden, side, width, !!drag, paneOpen, vw]);
      const voiceOn = !!(live && (live.ready || live.ringing));
      useEffect(() => {
        if (!prevVoiceOnRef.current && voiceOn) setOpen(true);
        prevVoiceOnRef.current = voiceOn;
      }, [voiceOn]);
      if (hidden) return null;
      const phone = global.matchMedia?.("(max-width: 640px)").matches;
      const panelStyle = expanded
        ? {}
        : drag
          ? { left: drag.x + "px", top: drag.y + "px", width: width + "px", transition: "none" }
          : phone ? {} : { [side]: "12px", top: top + "px", width: width + "px" };

      const topOrb = global.document?.querySelector?.(".gm-dot-trigger");
      const topOrbVisible = !!(topOrb && topOrb.getClientRects().length && getComputedStyle(topOrb).visibility !== "hidden");
      if (!open && topOrbVisible) return null;
      if (!open) {
        return html`<button type="button" class=${"od-fab is-" + side + (runningCount ? " is-busy" : "")} style=${phone ? {} : { top: Math.min(innerHeight - 80, top + 8) + "px", bottom: "auto" }}
          aria-label=${"Oti yan sohbeti aç" + (runningCount ? " · " + runningCount + " çalışma sürüyor" : "")} title="Oti · Alt+O" onClick=${() => { setOpen(true); requestAnimationFrame(() => inputRef.current?.focus()); }}>
          <${OtiOrb} size=${40} state=${voiceOn || liveReady ? "live" : runningCount ? "busy" : "idle"}/>
          ${runningCount > 0 && html`<b class="od-fab-badge" aria-hidden="true">${runningCount}</b>`}
        </button>`;
      }

      return html`<${React.Fragment}>
        ${expanded && html`<div class="od-backdrop" aria-hidden="true" onClick=${() => setExpanded(false)}></div>`}
        <aside class=${"od-panel is-" + side + (drag ? " is-dragging" : "") + (compact ? " is-compact" : "") + (expanded ? " is-expanded" : "") + (phone ? " is-sheet" : "")} style=${panelStyle} role="complementary" aria-label="Oti yan sohbet"
          onKeyDown=${(e) => { if (e.key === "Escape") { if (expanded) setExpanded(false); else setOpen(false); } }}>
          ${!phone && !expanded && html`<div class="od-resize" role="separator" aria-orientation="vertical" aria-label="Oti genişliği" aria-valuenow=${width} aria-valuemin=${MIN_W} aria-valuemax=${MAX_W} tabindex="0" onPointerDown=${startResize} onKeyDown=${resizeKey}></div>`}
          <header class="od-head" onPointerDown=${phone || expanded ? undefined : startDrag} onPointerMove=${moveDrag} onPointerUp=${endDrag} onPointerCancel=${endDrag}>
            <${OtiOrb} size=${28} state=${voiceOn || liveReady ? "live" : busy || runningCount ? "busy" : "idle"}/>
            <div class="od-title">
              <b>${active?.title || "Sohbet"}</b>
              <small>${active ? [active.branch ? active.branch.replace(/^oti\//, "") : "", STATUS[active.status]?.label || ""].filter(Boolean).join(" · ") || "Bu çalışmada seninleyim" : "Fikrini konuş, işi birlikte takip edelim"}</small>
            </div>
            ${!voiceOn && html`<button type="button" class=${"od-ib od-call" + (liveReady ? " is-live" : "")} aria-label=${liveReady ? "Sesli görüşmeyi Oti penceresinde aç" : "Oti ile sesli konuş"} title="Sesli görüşme" onClick=${() => onCall?.()}><${Icon} n="mic" s=${16}/></button>`}
            <button type="button" class="od-ib" aria-label=${expanded ? "Oti penceresini yan boyuta küçült" : "Oti penceresini büyüt"} aria-pressed=${expanded} title=${expanded ? "Yan görünüme dön" : "Genişlet"} onClick=${() => setExpanded((v) => !v)}><${Icon} n="expand" s=${15}/></button>
            <button type="button" class="od-ib" aria-label=${compact ? "Çalışmaları göster" : "Çalışmaları gizle"} aria-pressed=${compact} title=${compact ? "Çalışmaları göster" : "Sade görünüm"} onClick=${() => setCompact((v) => !v)}><${Icon} n="list" s=${16}/></button>
            <button type="button" class="od-ib" aria-label="Oti'yi küreye küçült" title="Küçült · Esc" onClick=${() => { setExpanded(false); setOpen(false); }}><${Icon} n="minus" s=${16}/></button>
          </header>

          ${voiceOn && html`<section class=${"od-voice is-" + (live.auroraState || "idle")} role="status" aria-label="Sesli görüşme">
            <span class="od-voice-wave" aria-hidden="true" style=${{ "--lv": Math.min(1, Math.max(0.08, Number(live.level) || 0)) }}><i></i><i></i><i></i><i></i><i></i></span>
            <span class="od-voice-copy"><b>${live.ringing ? "Bağlanıyor…" : live.muted ? "Mikrofon kapalı" : (live.phaseLabel || "Dinliyorum")}</b>${Number.isFinite(live.elapsed) && live.elapsed > 0 && html`<small>${String(Math.floor(live.elapsed / 60)).padStart(2, "0")}:${String(Math.floor(live.elapsed % 60)).padStart(2, "0")}</small>`}</span>
            <button type="button" class=${"od-ib" + (live.muted ? " is-off" : "")} aria-pressed=${!!live.muted} aria-label=${live.muted ? "Mikrofonu aç" : "Mikrofonu kapat"} onClick=${() => dispatchEvent(new CustomEvent("gm:live-action", { detail: { action: "toggle-mute" } }))}><${Icon} n="mic" s=${16}/></button>
            <button type="button" class=${"od-ib" + (live.speakerMuted ? " is-off" : "")} aria-pressed=${!!live.speakerMuted} aria-label=${live.speakerMuted ? "Oti sesini aç" : "Oti sesini kapat"} onClick=${() => dispatchEvent(new CustomEvent("gm:live-action", { detail: { action: "toggle-speaker" } }))}><${Icon} n=${live.speakerMuted ? "volumeX" : "volume"} s=${16}/></button>
            <button type="button" class="od-ib od-end" aria-label="Görüşmeyi bitir" onClick=${() => dispatchEvent(new CustomEvent("gm:live-action", { detail: { action: "stop" } }))}><${Icon} n="x" s=${16}/></button>
          </section>`}
          ${!compact && work.length > 0 && html`<section class="od-work" aria-label="Çalışmalar">
            ${work.slice(0, 4).map((s) => {
              const st = STATUS[s.status] || STATUS.idle;
              const on = active?.key === s.key;
              return html`<button key=${s.key} type="button" class=${"od-work-row" + (on ? " is-on" : "")} onClick=${() => openSession?.(s)} aria-current=${on ? "true" : undefined}
                aria-label=${(s.projectName || s.name || "Çalışma") + " · " + st.label + (s.git?.name ? " · dal " + s.git.name : "")}>
                <span class=${"od-dot is-" + st.tone} aria-hidden="true"></span>
                <span class="od-work-name">${s.projectName || s.name || "Çalışma"}</span>
                ${s.git?.name && html`<span class="od-work-branch"><${Icon} n="branch" s=${11}/>${s.git.name.replace(/^oti\//, "")}</span>`}
                <span class="od-work-meta">${st.tone === "run" ? st.label : ago(s.at)}</span>
              </button>`;
            })}
          </section>`}

          <div class="od-list" ref=${listRef} aria-live="polite">
            ${msgs.length === 0 && html`<div class="od-empty">
              <p>Fikrini konuş, ben hangi projede, hangi dalda olduğumuzu ve işin nerede olduğunu takip ederim.</p>
              <div class="od-sugg">
                ${["Şu an hangi çalışmalar sürüyor?", "Bu projede sırada ne var?", "Yeni bir fikrim var, konuşalım"].map((q) => html`<button key=${q} type="button" onClick=${() => send(q)}>${q}</button>`)}
              </div>
            </div>`}
            ${msgs.map((m, i) => m.role === "note"
              ? html`<div key=${i} class=${"od-note is-" + (m.tone || "run")} role="status"><span class=${"od-dot is-" + (m.tone || "run")} aria-hidden="true"></span>${m.content}</div>`
              : html`<div key=${i} class=${"od-msg is-" + m.role + (m.err ? " is-err" : "")}>${m.role === "assistant" && !m.err ? renderOtiMessage(m.content) : m.content}</div>`)}
            ${busy && html`<div class="od-msg is-assistant is-typing" aria-label="Oti yazıyor"><i></i><i></i><i></i></div>`}
          </div>

        ${route && html`<div class="od-route" role="group" aria-label="Bu isteği nerede çalıştıralım?">
          <p>${route.kind === "different" ? html`Bu konu <b>${active?.title || "açık çalışmandan"}</b> farklı görünüyor. Nerede başlayalım?`
            : route.kind === "new-project" ? "Bunu yeni bir çalışma olarak başlatabilirim."
            : html`<b>${active?.title || "Bu proje"}</b> üzerinde çalışmaya hazırım.`}</p>
          <div class="od-route-acts">
            ${route.kind === "different" && html`<button type="button" class="od-btn is-primary" onClick=${() => startWork("branch", route.prompt)}><${Icon} n="branch" s=${14}/> Yeni dalda başlat</button>`}
            ${route.kind !== "same" && html`<button type="button" class=${"od-btn" + (route.kind === "new-project" ? " is-primary" : "")} onClick=${() => startWork("project", route.prompt)}><${Icon} n="folder" s=${14}/> Yeni proje</button>`}
            ${active && html`<button type="button" class=${"od-btn" + (route.kind === "same" ? " is-primary" : "")} onClick=${() => startWork("same", route.prompt)}><${Icon} n="play" s=${14}/> ${route.kind === "same" ? "Geliştirmeye başla" : "Bu projede devam"}</button>`}
            <button type="button" class="od-btn is-ghost" onClick=${() => setRoute(null)}>Sadece konuşalım</button>
          </div>
        </div>`}

        <form class="od-composer" onSubmit=${(e) => { e.preventDefault(); send(); }}>
          <textarea ref=${inputRef} rows="1" value=${input} placeholder="Oti'ye yaz…" aria-label="Oti'ye mesaj"
            onInput=${(e) => { setInput(e.target.value); e.target.style.height = "auto"; e.target.style.height = Math.min(160, e.target.scrollHeight) + "px"; }}
            onKeyDown=${(e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } }}></textarea>
          <button type="submit" class="od-send" aria-label="Gönder" disabled=${busy || !input.trim()}><${Icon} n="arrowUp" s=${16}/></button>
        </form>
      </aside>
      <//>`;
    }

    return { OtiDock, OtiOrb, topicRoute, branchSlug };
  }

  GitmappOtiDock.topicRoute = topicRoute;
  GitmappOtiDock.branchSlug = branchSlug;
  global.GitmappOtiDock = GitmappOtiDock;
  if (typeof module !== "undefined" && module.exports) module.exports = { topicRoute, branchSlug };
})(typeof window !== "undefined" ? window : globalThis);
