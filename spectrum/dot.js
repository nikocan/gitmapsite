(function () {
  const adminEndpoint = "/api/admin/dot";
  const labels = {
    acik: "Hazırlanıyor", calisiyor: "Çalışıyor", soru: "Yanıt bekliyor", hazir: "PR incelemeye hazır",
    test: "Test kontrolleri bekleniyor", sorun: "İş tamamlanamadı", durduruldu: "Durduruldu",
    yayinlaniyor: "Yayın sürüyor", birlestirildi: "Birleştirildi", yayinda: "Yayında",
    yayin_hatasi: "Yayın tamamlanamadı", kapali: "Oturum kapalı"
  };
  const active = state => ["calisiyor", "soru"].includes(state);
  const VOICE_PROVIDERS = { gemini: "Oti sesi", openai: "Yedek ses" }; // v9.61 — kullanıcıya sağlayıcı/model adı gösterilmez
  const voicePreferenceOf = () => "gemini";
  function voiceFailure(error) {
    const code = String(error?.code || ""), scope = error?.scope, status = Number(error?.status) || 0;
    const message = String(error?.message || "Ses bağlantısı açılamadı. Yeniden deneyebilir veya yazabilirsin.");
    const microphone = code.startsWith("microphone_") || ["NotAllowedError", "PermissionDeniedError", "NotFoundError", "NotReadableError", "SecurityError", "MicError", "MicrophoneError", "MicrophoneTimeoutError"].includes(error?.name) ||
      /mikrofon (?:izni bekleniyor|bulunamadı|açılamadı|bağlantısı kesildi)/i.test(message);
    if (microphone) return { kind: "microphone", message, canFallback: false };
    if (scope === "voice" || status === 429 && scope !== "provider") return {
      kind: code === "voice_rate_limited" ? "rate" : code === "voice_daily_limit" || !code && status === 429 ? "quota" : "session",
      message, canFallback: false, voiceQuota: error?.voiceQuota, retryAfter: error?.retryAfter
    };
    if ([401, 403].includes(status) && scope !== "provider") return { kind: "auth", message, canFallback: false };
    return { kind: "connection", message, canFallback: true };
  }
  const query = (project, studio, conversation, provider) => "?project=" + encodeURIComponent(project || "") + (studio ? "&studio=" + encodeURIComponent(studio) : "") + (conversation ? "&conversation=" + encodeURIComponent(conversation) : "") + (provider ? "&provider=" + encodeURIComponent(provider) : "");
  const openDot = (project, trigger) => dispatchEvent(new CustomEvent("gm:dot-open", { detail: { project, trigger } }));
  const greetOnOpen = () => {
    const audio = window.GitmappDotAudio;
    audio?.unlock?.();
    audio?.cue?.("wake");
    return Promise.resolve();
  };
  const VAGUE_STUDIO_PROMPT_RE = /^(?:(?:merhaba|selam|tamam|evet|hayır|hayir|peki|olur|hadi|lütfen|lutfen|bir|yeni|boş|bos|sıfırdan|sifirdan|çalışma|calisma|proje|uygulama|web|site|sitesi|oyun|tasarım|tasarim|stüdyo|studyo|başlat|baslat|başlayalım|baslayalim|başlayabilir|baslayabilir|yap|yapalım|yapalim|yapabilir|yapabiliriz|miyiz|mıyız|muyuz|müyüz|olabilir|mi|mı|mu|mü|aç|ac|açalım|acalim|açabilir|acabilir|oluştur|olustur|oluşturabilir|olusturabilir|kur|kuralım|kuralim|kurabilir|şey|sey|fikrim|var|istiyorum|isterim|hazırla|hazirla|başla|basla|bunu|şunu|sunu|hemen|şimdi|simdi|de|da|ve|veya|ile|için|icin)\b[\s,.!?…'’"-]*)+$/iu;
  const EXPLORATORY_QUESTION_RE = /(?:yapabilir\s*miyiz|kurabilir\s*miyiz|açabilir\s*miyiz|acabilir\s*miyiz|oluşturabilir\s*miyiz|olusturabilir\s*miyiz|başlayabilir\s*miyiz|baslayabilir\s*miyiz|yapalım\s*mı|yapalim\s*mi|ne\s+yapalım|ne\s+yapalim|ne\s+yapabiliriz|olur\s*mu|mümkün\s*mü|mumkun\s*mu)/iu;
  function assessVoiceStudioPrompt(rawText) {
    const clean = String(rawText || "").replace(/\s+/g, " ").trim();
    const reason = "Kullanıcı henüz ne yapılacağını somut olarak netleştirmedi. Araç çağırmadan önce kullanıcıya nasıl bir uygulama, web sitesi veya oyun istediğini ve 2-3 temel özelliğini kısaca sor.";
    if (clean.length < 18) return { ok: false, reason };
    const words = clean.split(/[\s,.!?…;:'’"()-]+/).filter(w => w.length >= 2);
    if (words.length < 3) return { ok: false, reason };
    if (VAGUE_STUDIO_PROMPT_RE.test(clean)) return { ok: false, reason };
    if (/\?$/.test(clean) && EXPLORATORY_QUESTION_RE.test(clean) && clean.length < 60) return { ok: false, reason };
    return { ok: true, text: clean };
  }
  if (typeof window !== "undefined") {
    window.GitmappDotGuards = { ...(window.GitmappDotGuards || {}), assessVoiceStudioPrompt };
  }
  const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" });
  const KIND_LABELS = { app: "Uygulama", site: "Web Sitesi", game: "Oyun" };
  const PLATFORM_LABELS = { mobil: "Mobil", web: "Web", masaustu: "Masaüstü" };
  const GOAL_CARDS = [
    { kind: "app", title: "Uygulama", sub: "Mobil & SaaS", starter: "Emlakçılar için portföy, müşteri takibi ve randevu planlama mobil uygulaması oluştur" },
    { kind: "site", title: "Web Sitesi", sub: "Vitrin & Marka", starter: "Modern mimarlık ve tasarım stüdyosu için kurumsal web sitesi oluştur" },
    { kind: "game", title: "Oyun", sub: "Etkileşimli", starter: "Akıcı skor tablosu ve seviye sistemli tarayıcı mini oyunu oluştur" }
  ];
  const DEFAULT_DESIGN_VARIANTS = [
    { id: "safir-kinetik", name: "Safir Kinetik", vibe: "Parlak derin cam ve yumuşak geçişler", accent: "#38bdf8", bg: "#0b101b", surface: "#131b2b", text: "#eef3ff", radius: 16 },
    { id: "editoryal", name: "Editoryal", vibe: "Yüksek kontrast ve temiz okuma", accent: "#2563eb", bg: "#f8fafc", surface: "#ffffff", text: "#0f172a", radius: 14 },
    { id: "sicak-atolye", name: "Sıcak Atölye", vibe: "Doğal kum ve adaçayı vurgusu", accent: "#0d9488", bg: "#f5f4ef", surface: "#ffffff", text: "#182420", radius: 16 }
  ];
  const RECOMMENDED_SKILL_CHIPS = [
    { id: "tasarim-dna", title: "Tasarım DNA", hint: "Düzenli aralık, yüksek kontrast ve temiz kart hiyerarşisi uygula." },
    { id: "interaktif-onizleme", title: "Etkileşimli Akış", hint: "Tüm sekmeler, filtreler ve CTA düğmeleri canlı tepki versin." },
    { id: "mobil-duyarli", title: "Mobil Uyum", hint: "Dar ekranlarda tek sütun akış ve >=44px dokunma hedefleri sağla." }
  ];
  const buildGuestReply = raw => {
    const text = String(raw || "").trim();
    const low = text.toLowerCase();
    const kind = /oyun|game|skor|arcade/i.test(low) ? "game" : /site|landing|kurumsal|vitrin|sayfa/i.test(low) ? "site" : "app";
    const isSearch = /(?:^|\s)(?:ara|araştır|örnek bul|rakipleri bul)(?:\s|$)|https?:\/\//i.test(low);
    const title = text.slice(0, 42).replace(/[.!?]+$/, "") || "Yeni Fikir";
    const bp = {
      title: title.charAt(0).toUpperCase() + title.slice(1),
      kind,
      platform: kind === "app" ? "mobil" : "web",
      summary: "Başlangıç için önerilen bölümler",
      modules: kind === "game" ? ["Oyun Alanı", "Skor & Seviye", "Liderlik"] : kind === "site" ? ["Hero Vitrini", "Özellikler", "İletişim & Form"] : ["Ana Akış", "Yönetim Kartları", "Hızlı İşlem"],
      variants: DEFAULT_DESIGN_VARIANTS,
      skills: RECOMMENDED_SKILL_CHIPS.map(s => s.id),
      prompt: text.length >= 8 ? text : `${text} için modern ve etkileşimli bir ${KIND_LABELS[kind].toLowerCase()} oluştur`
    };
    return {
      id: "guest-reply-" + Date.now().toString(36),
      role: "assistant",
      channel: "text",
      at: Date.now(),
      final: true,
      text: isSearch
        ? "Web araştırmasını açıyorum."
        : "Taslağı düzenleyebilir veya bu istekle geliştirmeye başlayabilirsin.",
      blueprint: bp,
      ...(isSearch ? { webSearch: { query: text, autoPreview: true } } : {}),
      suggestions: []
    };
  };
  const closeVoice = connection => {
    if (!connection || connection.closed) return;
    connection.flush?.(); connection.closed = true;
    clearTimeout(connection.timeout); clearTimeout(connection.disconnected);
    connection.abort.abort();
    for (const track of connection.stream?.getTracks() || []) { track.onended = null; try { track.stop(); } catch { } }
    if (connection.channel) { connection.channel.onopen = connection.channel.onclose = connection.channel.onmessage = connection.channel.onerror = null; try { connection.channel.close(); } catch { } }
    if (connection.peer) { connection.peer.ontrack = connection.peer.onconnectionstatechange = null; try { connection.peer.close(); } catch { } }
  };

  window.GitmappDot = function ({ multiVoice = false, React, html, Icon, api, Questions, device, onEvent, apiBase = "", getToken, templates = [], onNavigate }) {
    const { useEffect, useMemo, useRef, useState } = React;
    const { SourceCard: WebSourceCard } = window.GitmappSourceCards.create({ React, html, Icon });
    const { Orb, CallIcon } = window.GitmappDotAurora({ React, html });
    const Editorial = window.GitmappEditorial ? window.GitmappEditorial.create({ React, html, Icon }) : null;
    const OtiBuild = window.GitmappOtiBuild || null;
    const stageMod = window.GitmappDotStage ? window.GitmappDotStage({ React, html, Icon, api, templates, onNavigate }) : null;
    const DotFloatingNotice = stageMod?.DotFloatingNotice;
    const DotStage = stageMod?.DotStage;

    function formatFriendlyRepoName(raw, { activeProject = null, studio = null, projectOptions = [] } = {}) {
      const value = String(raw || "").trim();
      if (!value) return "";
      const match = value.match(/^app:([A-Za-z0-9_-]+)$/);
      if (!match) return value;
      const appId = match[1];
      const hit = Array.isArray(projectOptions)
        ? projectOptions.find(item => item && (item.id === appId || item.appId === appId))
        : null;
      return hit?.title || (activeProject && (activeProject.id === appId || activeProject.appId === appId) ? activeProject.title : "") || studio?.title || activeProject?.title || "Aktif proje";
    }

    function sanitizeAppIdsInText(text, ctx = {}) {
      const raw = String(text || "");
      if (!raw.includes("app:")) return raw;
      return raw.replace(/\bapp:([A-Za-z0-9_-]{6,})\b/g, (full) => formatFriendlyRepoName(full, ctx) || "Aktif proje");
    }

    const OTI_META_STEP_RE = /^(?:Çalışılan depo:|Göreve uygun beceriler|Kontrol ve uygulama kılavuzları|Cinematic Experience$)/i;

    function extractSiteBadge(text) {
      const s = String(text || "");
      const m = s.match(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,24})/i) || s.match(/\b((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|io|app|dev|ai|tr|co|edu|gov)(?:\.[a-z]{2})?)\b/i);
      if (!m) return null;
      const host = m[1].replace(/^www\./i, "").toLowerCase();
      if (!host || /\.(?:js|ts|css|html|json|md|svg|png|jpg|webp|mjs)$/i.test(host)) return null;
      return { host, faviconUrl: "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(host) + "&sz=32" };
    }

    function ActivityList({steps,expanded=false,projectCtx=null}) {
      const rows=(steps||[]).filter(step=>step&&typeof step.text==="string"&&step.text.trim());
      if(!rows.length)return null;
      const names={running:"Sürüyor",completed:"Tamamlandı",waiting:"Bekliyor",cancelled:"Durduruldu",failed:"Hata",closed:"Bitti"};
      const row=(step,i)=>{
        const safeText = sanitizeAppIdsInText(window.GM_CONVERSATION_TOOLS?.withoutCredentials?.(step.text)||step.text, projectCtx||undefined).slice(0,260)||"İşlem";
        const isRun = step.status === "running";
        const site = extractSiteBadge(step.url || safeText);
        const animKind = step.tool === "search" ? "is-searching" : /düşün|plan/i.test(safeText) ? "is-thinking" : "is-working";
        return html`<li key=${step.id||i} data-status=${step.status}>
          <span class=${"gm-step-anim-ic" + (isRun ? " " + animKind : "")} aria-hidden="true"><${Icon} n=${step.status==="failed"?"alert":({github:"github",repository:"github",search:"globe",read:"file",edit:"edit",design:"palette",connector:"link",validation:"shield",save:"branch"}[step.tool]||"code")} s=${17}/></span>
          ${site && html`<span class="ag-web-site-badge" title=${site.host}><img src=${site.faviconUrl} alt="" width="14" height="14" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError=${e=>{e.currentTarget.style.display="none"}}/><span>${site.host}</span></span>`}
          <span class=${isRun ? "gm-shimmer-text" : undefined}><span class="gm-dot-sr">${names[step.status]||"İşlem"} </span>${safeText}</span>
        </li>`;
      };
      const metaRows = [];
      const mainRows = [];
      for (const step of rows) {
        if (step.tool === "expertise" || OTI_META_STEP_RE.test(step.text.trim())) metaRows.push(step);
        else mainRows.push(step);
      }
      const count=expanded?4:1;
      return html`<div class="oti-activity">
        ${mainRows.length>count&&html`<details><summary>${mainRows.length-count} önceki adım</summary><ol>${mainRows.slice(0,-count).map(row)}</ol></details>`}
        ${mainRows.length>0&&html`<ol>${mainRows.slice(-count).map(row)}</ol>`}
        ${metaRows.length>0&&html`<details class="oti-activity-meta"><summary>Teknik bağlam (${metaRows.length})</summary><ol>${metaRows.map(row)}</ol></details>`}
      </div>`;
    }
    function DotMark({ size = 24 }) { return html`<${Orb} size=${size} compact=${true}/>`; }

    function DotGoalIcon({ kind, size = 17 }) {
      if (kind === "site") {
        return html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" aria-hidden="true" focusable="false">
          <rect x="3" y="4.5" width="18" height="15" rx="3.2" stroke="currentColor" stroke-width="1.65"/>
          <path d="M3 9.2h18" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="6.2" cy="6.85" r=".9" fill="currentColor"/>
          <circle cx="9.1" cy="6.85" r=".9" fill="currentColor"/>
          <path d="M7.5 13.5h9M7.5 16.3h5.2" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"/>
        </svg>`;
      }
      if (kind === "game") {
        return html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" aria-hidden="true" focusable="false">
          <path d="M6.8 8.5h10.4a4.2 4.2 0 0 1 4.1 4.95l-.65 3.6a2.4 2.4 0 0 1-4.18 1.13L14.9 16.5H9.1l-1.57 1.68a2.4 2.4 0 0 1-4.18-1.13l-.65-3.6A4.2 4.2 0 0 1 6.8 8.5Z" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/>
          <path d="M8.5 11.2v3.2M6.9 12.8h3.2" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/>
          <circle cx="15.8" cy="12" r=".95" fill="currentColor"/>
          <circle cx="17.8" cy="13.7" r=".95" fill="currentColor"/>
        </svg>`;
      }
      return html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" aria-hidden="true" focusable="false">
        <rect x="6" y="2.8" width="12" height="18.4" rx="3" stroke="currentColor" stroke-width="1.65"/>
        <path d="M10.2 5.6h3.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        <rect x="8.6" y="8.4" width="6.8" height="4.4" rx="1.2" stroke="currentColor" stroke-width="1.4"/>
        <path d="M8.8 15.8h6.4" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"/>
      </svg>`;
    }

    function renderInlineText(line) {
      const parts = String(line || "").split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
      return parts.map((part, idx) => {
        if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
          return html`<strong key=${idx}>${part.slice(2, -2)}</strong>`;
        }
        if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
          return html`<code key=${idx} class="gm-dot-code">${part.slice(1, -1)}</code>`;
        }
        return part;
      });
    }

    function DotMessageBody({ text }) {
      const lines = String(text || "").split(/\r?\n/);
      const blocks = [];
      let list = null;
      let para = [];
      const flushPara = () => {
        if (!para.length) return;
        blocks.push({ type: "p", text: para.join("\n") });
        para = [];
      };
      const flushList = () => {
        if (!list) return;
        blocks.push(list);
        list = null;
      };
      for (const line of lines) {
        const trimmed = line.trim();
        const ulMatch = trimmed.match(/^(?:[-*•])\s+(.+)$/);
        const olMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
        if (ulMatch) {
          flushPara();
          if (!list || list.type !== "ul") { flushList(); list = { type: "ul", items: [] }; }
          list.items.push(ulMatch[1]);
        } else if (olMatch) {
          flushPara();
          if (!list || list.type !== "ol") { flushList(); list = { type: "ol", items: [] }; }
          list.items.push(olMatch[1]);
        } else if (!trimmed) {
          flushPara();
          flushList();
        } else {
          flushList();
          para.push(line);
        }
      }
      flushPara();
      flushList();
      if (!blocks.length) return html`<p>${text}</p>`;
      return html`<div class="gm-dot-rich">${blocks.map((block, idx) => {
        if (block.type === "ul") return html`<ul key=${idx}>${block.items.map((item, j) => html`<li key=${j}>${renderInlineText(item)}</li>`)}</ul>`;
        if (block.type === "ol") return html`<ol key=${idx}>${block.items.map((item, j) => html`<li key=${j}>${renderInlineText(item)}</li>`)}</ol>`;
        return html`<p key=${idx}>${renderInlineText(block.text)}</p>`;
      })}</div>`;
    }

    function DotButton({ project, compact = false }) {
      return html`<button type="button" class=${compact ? "composer-mic gm-dot-launch" : "btn ghost gm-dot-launch"}
        aria-label="Oti’yi aç" title="Oti" onClick=${e => openDot(project, e.currentTarget)}>
        <${Orb} size=${28} compact=${true}/>
      </button>`;
    }

    function DotHost({ renderConnection = null, user = null, isAdmin = undefined, workspaceMode = "musteri", activeView = "ana", chatOpen = false, ttsAvailable = false, onSwitchMode = null, myApps = [], multiRepoState = null, openDevs = null, openAuth = null, studio, openCall, onToggleTopMenu = null, onToggleRightPanel = null, onSwitchAppearance = null, onOpenMagicPanel = null, wakeState = null, onToggleWake = null, onLiveStateChange = null }) {
      const adminMode = !!((isAdmin !== undefined ? isAdmin : user?.admin) && user?.id);
      const endpoint = !user?.id ? "" : adminMode ? adminEndpoint : "/api/dot";
      const [open, setOpen] = useState(false);
      const [minimized, setMinimized] = useState(false);
      const [launchOpts, setLaunchOpts] = useState(null);
      const [projects, setProjects] = useState(null);
      const [project, setProject] = useState("");
      const [studioSession, setStudioSession] = useState(null);
      const [liveScreen, setLiveScreen] = useState(null);
      const [reminder, setReminder] = useState("");
      const [error, setError] = useState("");
      const [notices, setNotices] = useState([]);
      const [stage, setStage] = useState({ open: false, view: "ozet", focusId: "", command: null });
      const [voiceStatus, setVoiceStatus] = useState("closed");
      const [talkNotice, setTalkNotice] = useState(null);
      const trigger = useRef(null);
      const stageContextRef = useRef(null);
      const voiceBridge = useRef({ announceNotice: null, sendContext: null, startVoice: null });
      const seenNotices = useRef(new Set());

      React.useLayoutEffect(() => {
        const release = e => {
          if (e.detail !== "dot") setMinimized(true);
          if (e.detail !== "stage") setStage(s => s.open ? { ...s, open:false } : s);
        };
        addEventListener("gm:foreground", release);
        return () => removeEventListener("gm:foreground", release);
      }, []);
      React.useLayoutEffect(() => {
        if (open && !minimized) window.GitmappNight?.front("dot");
      }, [open, minimized]);
      const dismiss = () => {
        setOpen(false);
        setMinimized(false);
        trigger.current?.focus();
      };

      const pushNotice = item => {
        if (!item?.id || seenNotices.current.has(item.id)) return;
        seenNotices.current.add(item.id);
        setNotices(prev => [item, ...prev.filter(n => n.id !== item.id)].slice(0, 12));
        if (voiceBridge.current.announceNotice) {
          voiceBridge.current.announceNotice(item);
        }
      };

      const openStage = (view = "ozet", opts = {}) => {
        if (!adminMode) return;
        window.GitmappNight?.front("stage");
        setMinimized(true);
        setStage({
          open: true,
          view: view || "ozet",
          focusId: opts.focusId || "",
          command: opts.action || opts.draftPrefill || opts.topic ? {
            nonce: Date.now() + Math.random(),
            view: view || "ozet",
            action: opts.action || "",
            topic: opts.topic || "",
            draftPrefill: opts.draftPrefill || null
          } : null
        });
      };

      const dismissNotice = async (notice, status = "dismissed") => {
        if (!notice?.id) return;
        setNotices(prev => prev.filter(n => n.id !== notice.id));
        if (!adminMode) return;
        try { await api("POST", adminEndpoint + "/notices/" + encodeURIComponent(notice.id) + "/ack", { status }); } catch { }
      };

      const handleNoticeAction = async (notice, actionId) => {
        if (!notice || !adminMode) return;
        if (actionId === "save_note") {
          try {
            await api("POST", adminEndpoint + "/notes", {
              title: notice.title,
              body: notice.summary + (notice.detail ? "\n\n" + notice.detail : ""),
              tags: [notice.kind || "bildirim"],
              refKind: notice.refKind || "notice",
              refId: notice.refId || notice.id
            });
          } catch { }
          await dismissNotice(notice, "acted");
          openStage("notlar", { action: "yenile" });
          return;
        }
        if (actionId === "reply_mail" && notice.refId) {
          await dismissNotice(notice, "acted");
          try {
            const msg = (await api("GET", adminEndpoint + "/mail/messages/" + encodeURIComponent(notice.refId))).message;
            openStage("mail", {
              focusId: msg.id,
              draftPrefill: {
                to: msg.from,
                subject: /^re:/i.test(msg.subject) ? msg.subject : "Re: " + msg.subject,
                body: "",
                replyToId: msg.id
              }
            });
          } catch {
            openStage("mail");
          }
          return;
        }
        if (actionId === "remind") {
          await dismissNotice(notice, "acted");
          setTalkNotice({ ...notice, preset: "Bu bildirimi bana ne zaman hatırlatmanı istersin? (" + notice.title + ")" });
          setMinimized(false);
          setOpen(true);
          return;
        }
        await dismissNotice(notice, "read");
        if (notice.kind === "mail" || actionId === "open_mail") openStage("mail", { focusId: notice.refId || "" });
        else if (notice.kind === "reminder" || actionId === "open_reminders") openStage("notlar");
        else openStage("ozet");
      };

      const handleNoticeTalk = notice => {
        setTalkNotice(notice);
        setMinimized(false);
        setOpen(true);
        if (voiceBridge.current.announceNotice && voiceStatus !== "closed") {
          voiceBridge.current.announceNotice(notice);
        }
      };

      useEffect(() => {
        const reveal = event => {
          const d = event?.detail || {};
          if (d.persona === "git" && !adminMode) {
            dispatchEvent(new CustomEvent("gm:toast", {
              detail: "Yönetim modu araçları yalnız yönetici hesabında açılır."
            }));
            return;
          }
          const explicitPanel = Boolean(
            d.openPanel === true ||
            d.connection ||
            d.tab ||
            d.canvas ||
            d.command ||
            d.query ||
            d.fleetAgentId ||
            d.panel === "chat" ||
            d.layout === "chat" ||
            d.layout === "split" ||
            (d.autoVoice === false && !d.inlineCall)
          );
          const stayInline = Boolean(d.inlineCall === true);
          const liveState = window.__gmDotLiveState;
          const voiceBusy = !!(liveState?.ringing || liveState?.ready || liveState?.speechActive || ["connecting", "ready", "listening", "speaking"].includes(liveState?.status));
          if (d.toggle && stayInline && voiceBusy) {
            dispatchEvent(new CustomEvent("gm:live-action", { detail: { action: "stop" } }));
            return;
          }
          if (d.toggle && open && !minimized && !explicitPanel) {
            setMinimized(true);
            return;
          }
          if (d.project !== undefined) setProject(adminMode ? (d.project || "") : "");
          else if (!open) setProject("");
          setStudioSession(studio.current());
          setLiveScreen(studio.describe ? studio.describe() : null);
          trigger.current = d.trigger || document.activeElement;
          const greeting = multiVoice && !open && !d.command ? greetOnOpen() : Promise.resolve();
          const nextAutoVoice = stayInline ? (d.autoVoice !== false) : (d.autoVoice && !(open && liveState?.speechActive) && !(open && liveState?.ready));
          setLaunchOpts({
            ...d,
            inlineCall: stayInline,
            autoVoice: nextAutoVoice && !(stayInline && voiceBusy),
            enterCallStage: stayInline ? false : !!d.enterCallStage,
            dock: d.dock ?? false,
            greeting
          });
          setMinimized(stayInline ? true : false);
          setOpen(true);
          window.GitmappDotAudio?.unlock?.();
          onEvent?.("open");
        };
        const onAltShortcut = event => {
          if (!event.altKey || event.ctrlKey || event.metaKey) return;
          const k = String(event.key || "").toLowerCase();
          if (k === "d") {
            event.preventDefault();
            reveal({ detail: { inlineCall: true, autoVoice: true, toggle: true } });
          } else if (k === "g") {
            event.preventDefault();
            if (!adminMode) {
              dispatchEvent(new CustomEvent("gm:toast", {
                detail: "Yönetim modu araçları yalnız yönetici hesabında açılır."
              }));
              return;
            }
            reveal({ detail: { persona: "git", openPanel: true } });
          } else if (k === "v") {
            event.preventDefault();
            reveal({ detail: { inlineCall: true, autoVoice: true, toggle: true } });
          }
        };
        const openStageEv = event => openStage(event.detail?.view || "ozet", event.detail || {});
        const fromNotification = () => {
          const hash = location.hash.slice(1);
          const params = new URLSearchParams(hash.split("?")[1] || "");
          const mailReturn = params.get("dotMail");
          if (mailReturn && adminMode) {
            params.delete("dotMail");
            history.replaceState(null, "", "#" + hash.split("?")[0] + (params.size ? "?" + params : ""));
            openStage("mail", { action: "yenile" });
          }
          const task=params.get("otiTask");
          if(task && /^[a-f0-9-]{32,36}$/.test(task)){
            setReminder("task:"+task);setMinimized(false);setOpen(true);
            params.delete("otiTask");
            history.replaceState(null,"","#"+hash.split("?")[0]+(params.size?"?"+params:""));
            return;
          }
          const id = params.get("dot");
          if (!id || !/^[A-Za-z0-9_-]{8,128}$/.test(id)) return;
          trigger.current = null;
          setReminder(id);
          setMinimized(false);
          setOpen(true);
          params.delete("dot");
          history.replaceState(null, "", "#" + hash.split("?")[0] + (params.size ? "?" + params : ""));
        };
        addEventListener("gm:dot-open", reveal);
        addEventListener("gm:dot-stage", openStageEv);
        const pushClick=e=>{
          if(e.data?.type!=="oti-open" || !/^#ana\?(otiTask|dot)=[a-zA-Z0-9_-]{8,128}$/.test(e.data.hash))return;
          const params=new URLSearchParams(e.data.hash.split("?")[1]);
          setReminder(params.has("otiTask")?"task:"+params.get("otiTask"):params.get("dot"));
          setMinimized(false);setOpen(true);
        };
        navigator.serviceWorker?.addEventListener?.("message",pushClick);
        addEventListener("hashchange", fromNotification);
        addEventListener("keydown", onAltShortcut);
        fromNotification();
        return () => {
          removeEventListener("gm:dot-open", reveal);
          removeEventListener("gm:dot-stage", openStageEv);
          navigator.serviceWorker?.removeEventListener?.("message",pushClick);
          removeEventListener("hashchange", fromNotification);
          removeEventListener("keydown", onAltShortcut);
        };
      }, [adminMode, open, minimized]);

      // Proaktif 3B bildirim akışı (yalnız yönetici modunda SSE + okunmamış yükleme)
      useEffect(() => {
        if (!adminMode) { setNotices([]); return; }
        const ctrl = new AbortController();
        let retryTimer = null;
        api("GET", adminEndpoint + "/notices", undefined, ctrl.signal).then(res => {
          if (ctrl.signal.aborted) return;
          const list = res?.notices || [];
          for (const item of list) seenNotices.current.add(item.id);
          if (list.length) setNotices(list.slice(0, 6));
        }).catch(() => {});

        const connectStream = async () => {
          if (ctrl.signal.aborted) return;
          try {
            const tok = typeof getToken === "function" ? getToken() : "";
            const response = await fetch((apiBase || "") + adminEndpoint + "/events", {
              headers: { Accept: "text/event-stream", ...(tok ? { Authorization: "Bearer " + tok } : {}) },
              signal: ctrl.signal
            });
            if (!response.ok || !response.body) throw new Error("SSE");
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buf = "", evName = "";
            while (!ctrl.signal.aborted) {
              const { value, done } = await reader.read();
              if (done) break;
              buf += decoder.decode(value, { stream: true });
              let sep;
              while ((sep = buf.indexOf("\n\n")) >= 0) {
                const block = buf.slice(0, sep);
                buf = buf.slice(sep + 2);
                evName = "";
                let dataStr = "";
                for (const line of block.split(/\r?\n/)) {
                  if (line.startsWith("event:")) evName = line.slice(6).trim();
                  else if (line.startsWith("data:")) dataStr += line.slice(5).trim();
                }
                if (evName === "notice" && dataStr) {
                  try { pushNotice(JSON.parse(dataStr)); } catch { }
                } else if (evName === "notice_ack" && dataStr) {
                  try {
                    const ack = JSON.parse(dataStr);
                    if (ack?.id) setNotices(prev => prev.filter(n => n.id !== ack.id));
                  } catch { }
                }
              }
            }
          } catch { /* yeniden dene */ }
          if (!ctrl.signal.aborted) retryTimer = setTimeout(connectStream, 12000);
        };
        connectStream();
        return () => {
          clearTimeout(retryTimer);
          ctrl.abort();
        };
      }, [user?.id, adminMode]);

      useEffect(() => {
        if (!open) return;
        const syncLive = () => {
          const cur = studio.current();
          const desc = studio.describe ? studio.describe() : null;
          setStudioSession(prev => prev?.id === cur?.id && prev?.title === cur?.title && prev?.busy === cur?.busy && prev?.hasDocument === cur?.hasDocument ? prev : cur);
          setLiveScreen(prev => JSON.stringify(prev) === JSON.stringify(desc) ? prev : desc);
        };
        syncLive();
        const timer = setInterval(syncLive, 1200);
        addEventListener("hashchange", syncLive);
        return () => {
          clearInterval(timer);
          removeEventListener("hashchange", syncLive);
        };
      }, [open, studio]);
      useEffect(() => {
        if (!open || !adminMode) { setProjects([]); return; }
        let ctrl = null;
        const loadProjects = () => {
          ctrl?.abort();
          const request = new AbortController();
          ctrl = request;
          api("GET", "/api/agent/projects", undefined, request.signal).then(result => {
            if (request.signal.aborted) return;
            setProjects(result.projects);
            setProject(id => result.projects.some(p => p.id === id) ? id : "");
            setError("");
          }).catch(error => { if (!request.signal.aborted) setError(error.message); });
        };
        loadProjects();
        addEventListener("gm:agent-projects-refresh", loadProjects);
        return () => {
          removeEventListener("gm:agent-projects-refresh", loadProjects);
          ctrl?.abort();
        };
      }, [open, adminMode]);
      const removeProject = async item => {
        if (!adminMode || !item?.id) return false;
        await api("DELETE", "/api/agent/projects/" + encodeURIComponent(item.id));
        setProjects(prev => (prev || []).filter(p => p.id !== item.id));
        setProject(cur => (cur === item.id ? "" : cur));
        dispatchEvent(new CustomEvent("gm:agent-projects-refresh"));
        return true;
      };
      // v6.116.0 — Oti Koruyucu: panel kapalıyken de Stüdyo işlerini izler. Hata olunca kendisi yeniden dener, gerekirse
      // modeli Neon Orkestratör'e (otomatik) çevirir; kredi/anahtar/yetki gibi insan kararı isteyen durumda Oti'u açıp sorar.
      const guardian = useRef({ state: {}, timer: null });
      const [guardCard, setGuardCard] = useState(null);
      const studioLive = useRef(studio); studioLive.current = studio;
      useEffect(() => {
        const G = window.GitmappDotGuardian;
        const studio = { current: () => studioLive.current.current(), describe: () => studioLive.current.describe?.(), retry: id => studioLive.current.retry?.(id), switchModel: () => studioLive.current.switchModel?.() };
        if (!G) return;
        const say = (title, summary, priority = "important") => pushNotice({ id: "guardian-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: "guardian", priority, title, summary });
        const onRun = event => {
          const { session, run } = event.detail || {};
          if (!G.enabled() || !run || !session || studio.current()?.id !== session) return;
          let policy = "auto"; try { policy = localStorage.getItem("gmDotPolicy") || "auto"; } catch { }
          const choice = window.__gmStudio?.modelChoice || {};
          const d = G.decide(run, guardian.current.state, { auto: policy === "auto" || policy === "turbo", provider: window.__gmStudio?.provider || "gitmapp", autoModel: !!choice.autoModel, isAdmin: !!(user?.admin || user?.unlimitedCredits || adminMode) });
          guardian.current.state = d.state;
          if (d.type === "none") return;
          onEvent?.("guardian_" + d.type);
          if (d.type === "recovered") { say("Oti Koruyucu işi kurtardı", d.note, "normal"); return; }
          if (d.type === "exhausted") { void escalate(run, d.note); return; }
          if (d.type === "ask") {
            say("Onayın gerekiyor", d.note, "urgent");
            setStudioSession(studio.current()); setLiveScreen(studio.describe() || null); setMinimized(false); setOpen(true);
            return;
          }
          say("Oti Koruyucu devrede", d.note);
          clearTimeout(guardian.current.timer);
          guardian.current.timer = setTimeout(async () => {
            if (studio.current()?.id !== session) return;
            if (d.type === "switch_retry" && !studio.switchModel?.()) guardian.current.state = { ...guardian.current.state, switched: true };
            await new Promise(r => setTimeout(r, 120));
            const result = await studio.retry?.(session).catch(() => null);
            if (!result || result.ok === false) onEvent?.("guardian_retry_failed");
          }, 1500);
        };
        addEventListener("gm:studio-run", onRun);
        return () => { removeEventListener("gm:studio-run", onRun); clearTimeout(guardian.current.timer); };
      }, [user?.id, adminMode]);
      // v6.117.0 — Denemeler tükenince Oti sıradaki adımı kendisi başlatır: Kod Ajanı'na devir, adımlara bölme ya da kontrol.
      // Auto kipte 10 sn geri sayım (Vazgeç ile durur); Onaylı kipte yalnız düğme. Birleştirme/yayın burada yok.
      const escalate = async (run, note) => {
        const G = window.GitmappDotGuardian, live = studioLive.current;
        const ctx = live.escalationContext?.() || {};
        let project = null;
        if (ctx.repo && adminMode) {
          try { project = (await api("GET", "/api/agent/projects")).projects?.find(p => p.repo === ctx.repo) || null; } catch { }
        }
        let policy = "auto"; try { policy = localStorage.getItem("gmDotPolicy") || "auto"; } catch { }
        const step = G.escalation({ run, request: ctx.request, hasDocument: ctx.hasDocument, project, auto: policy === "auto" || policy === "turbo" });
        onEvent?.("guardian_escalate_" + (step?.kind || "none"));
        if (!step) {
          pushNotice({ id: "guardian-" + Date.now().toString(36), kind: "guardian", priority: "urgent", title: "Oti yardım için hazır", summary: note + " İsteği küçültmeyi ya da başka bir yol seçmeyi birlikte konuşalım." });
          setMinimized(false);
          setOpen(true);
          return;
        }
        setGuardCard({ ...step, id: Date.now().toString(36), session: live.current()?.id || null, project, reason: note, left: step.countdown, state: "waiting" });
      };
      const runGuardStep = async card => {
        const live = studioLive.current;
        setGuardCard(c => c && c.id === card.id ? { ...c, state: "running", left: 0 } : c);
        onEvent?.("guardian_step_" + card.kind);
        try {
          if (card.kind === "handoff" && adminMode) {
            const id = "guard-" + card.id + Math.random().toString(36).slice(2, 8);
            await api("POST", adminEndpoint + "/work", { project: card.project.id, id, text: card.text });
            setProject(card.project.id); setMinimized(false); setOpen(true);
          } else if (card.kind === "split") {
            if (live.current()?.id !== card.session) throw new Error("Stüdyo oturumu değişti.");
            const r = await live.split?.(card.text);
            if (!r || r.ok === false) throw new Error(r?.error || "Adımlara bölme başlatılamadı.");
          } else if (card.kind === "review") {
            await live.configure?.("kontrol_et");
          }
          setGuardCard(c => c && c.id === card.id ? { ...c, state: "done" } : c);
          setTimeout(() => setGuardCard(c => c && c.id === card.id ? null : c), 6000);
        } catch (error) {
          setGuardCard(c => c && c.id === card.id ? { ...c, state: "failed", error: error?.message || "Başlatılamadı." } : c);
        }
      };
      useEffect(() => {
        if (!guardCard || guardCard.state !== "waiting" || !guardCard.countdown) return;
        if (guardCard.left <= 0) { void runGuardStep(guardCard); return; }
        const t = setTimeout(() => setGuardCard(c => c && c.id === guardCard.id && c.state === "waiting" ? { ...c, left: c.left - 1 } : c), 1000);
        return () => clearTimeout(t);
      }, [guardCard?.id, guardCard?.left, guardCard?.state]);
      const guardianCard = guardCard && html`<div class="gm-dot-float-wrap is-bottom" role="region" aria-label="Oti Koruyucu sonraki adım">
        <article class="gm-dot-float is-important gm-guard-card" aria-live="polite">
          <div class="gm-dot-float-top">
            <span class="gm-dot-float-pill"><${Icon} n="sparkles" s=${13}/> Koruyucu</span>
            <span class="gm-dot-float-title">${guardCard.state === "done" ? "Başlatıldı" : guardCard.state === "failed" ? "Başlatılamadı" : guardCard.state === "running" ? "Başlatılıyor…" : guardCard.label}</span>
            <button type="button" class="btn g s" aria-label="Kartı kapat" onClick=${() => setGuardCard(null)}><${Icon} n="x" s=${15}/></button>
          </div>
          <p class="gm-dot-float-summary">${guardCard.reason}</p>
          <p class="gm-dot-float-summary">${guardCard.state === "failed" ? guardCard.error : guardCard.state === "done" ? (guardCard.kind === "handoff" ? "Kod Ajanı kendi dalında çalışıyor; ilerlemeyi ve PR'ı Oti panelinde görürsün. Birleştirme ve yayın yalnız senin onayınla." : guardCard.kind === "split" ? "Ajan modu adım listesini hazırlıyor; listeyi onaylayınca sırayla uygulanır." : "Kontrol başladı; sonucu Stüdyo'da göreceksin.") : guardCard.note}</p>
          ${guardCard.state === "waiting" && html`<div class="gm-dot-float-actions">
            <button type="button" class="btn s" onClick=${() => runGuardStep(guardCard)}>${guardCard.label}${guardCard.countdown ? " (" + guardCard.left + ")" : ""}</button>
            <button type="button" class="btn g s" onClick=${() => { onEvent?.("guardian_step_cancel"); setGuardCard(null); }}>Vazgeç</button>
          </div>`}
          ${guardCard.state === "failed" && html`<div class="gm-dot-float-actions">
            <button type="button" class="btn s" onClick=${() => { setGuardCard(null); setMinimized(false); setOpen(true); }}><${Icon} n="headphones" s=${14}/> Oti ile konuş</button>
          </div>`}
        </article>
      </div>`;
      const activeNotice = notices[0] || null;
      const stageApi = adminMode ? {
        openStage,
        stageContextRef,
        activeNotice,
        dismissNotice,
        voiceBridge,
        onVoiceStatus: setVoiceStatus,
        talkNotice,
        clearTalkNotice: () => setTalkNotice(null),
        templateCount: Array.isArray(templates) ? templates.length : 0
      } : null;

      return html`
        ${adminMode && !stage.open && DotFloatingNotice && activeNotice && html`<${DotFloatingNotice}
          notice=${activeNotice}
          voiceOpen=${voiceStatus !== "closed"}
          onDismiss=${dismissNotice}
          onAction=${handleNoticeAction}
          onTalk=${handleNoticeTalk}
        />`}
        ${guardianCard}
        ${adminMode && DotStage && html`<${DotStage}
          open=${stage.open}
          initialView=${stage.view}
          focusId=${stage.focusId}
          command=${stage.command}
          voiceStatus=${voiceStatus}
          onClose=${() => setStage(s => ({ ...s, open: false }))}
          onOpenDot=${() => { setMinimized(false); setOpen(true); }}
          onNoticeCreated=${n => pushNotice(n)}
          onContextChange=${ctx => {
            stageContextRef.current = ctx;
            voiceBridge.current.sendContext?.(ctx);
          }}
        />`}
        ${open && html`<${DotPanel} renderConnection=${renderConnection} key=${(user?.id || "guest") + ":" + (adminMode ? "admin" : "user")} endpoint=${endpoint} user=${user} isAdmin=${adminMode} workspaceMode=${workspaceMode} activeView=${activeView} chatOpen=${chatOpen} ttsAvailable=${ttsAvailable} onSwitchMode=${onSwitchMode} myApps=${myApps} multiRepoState=${multiRepoState} openDevs=${openDevs} openAuth=${openAuth}
          launchOpts=${launchOpts} clearLaunchOpts=${() => setLaunchOpts(null)} minimized=${minimized} setMinimized=${setMinimized}
          project=${project} projects=${projects} onRemoveProject=${adminMode ? removeProject : null}
          studio=${project ? null : studioSession} liveScreen=${liveScreen} studioBridge=${studio} setProject=${setProject} reminder=${reminder} clearReminder=${() => setReminder("")} close=${dismiss} hostError=${error}
          stageApi=${stageApi} templates=${templates} openCall=${() => { setMinimized(true); openCall(); }}
          onToggleTopMenu=${onToggleTopMenu} onToggleRightPanel=${onToggleRightPanel} onSwitchAppearance=${onSwitchAppearance} onOpenMagicPanel=${onOpenMagicPanel}
          wakeState=${wakeState} onToggleWake=${onToggleWake} onLiveStateChange=${onLiveStateChange}/>`}
      `;
    }

    function DotPanel({ renderConnection = null, endpoint = adminEndpoint, user = null, isAdmin = true, workspaceMode = "musteri", activeView = "ana", chatOpen = false, ttsAvailable = false, onSwitchMode = null, myApps = [], multiRepoState: mrProp = null, openDevs = null, openAuth = null, launchOpts = null, clearLaunchOpts = null, minimized = false, setMinimized = null, project, projects, onRemoveProject = null, setProject, reminder, clearReminder, close, hostError, studio, liveScreen, studioBridge, openCall, stageApi, templates = [], onToggleTopMenu = null, onToggleRightPanel = null, onSwitchAppearance = null, onOpenMagicPanel = null, wakeState = null, onToggleWake = null, onLiveStateChange = null }) {
      const mrState = mrProp || window.GitmappMultiRepo?.store?.getState?.() || { repos: [], activeRepo: "", routing: null, analyzing: false };
      const DotRepoRoutingPill = useMemo(() => window.GitmappMultiRepo?.components?.(React, html, p => React.createElement(Icon, p))?.RepoRoutingPill || null, []);
      const notesEndpoint = isAdmin ? "/api/admin/dot/notes" : endpoint ? endpoint + "/notes" : "";
      const isGit = !!isAdmin;
      const assistantName = "Oti";
      const voiceReconnectRef = useRef(0);
      const [snapshot, setSnapshot] = useState(null), [messages, setMessages] = useState([]);
      const liveOpenDevs = snapshot?.openDevelopments || openDevs || null;
      const [conversationScope, setConversationScope] = useState(() => window.__gmConversation?.scope || "");
      const [conversationRevision, setConversationRevision] = useState(0);
      const [status, setStatus] = useState("closed"), [muted, setMuted] = useState(false);
      const [callElapsed, setCallElapsed] = useState(0);
      const [slashOpen, setSlashOpen] = useState(false);
      const [slashIdx, setSlashIdx] = useState(0);
      const [mentionOpen, setMentionOpen] = useState(false);
      const [mentionIdx, setMentionIdx] = useState(0);
      const [voiceEvents, setVoiceEvents] = useState([]);
      const prevCallActiveRef = useRef(false);
      const callStartAtRef = useRef(0);
      const [thinkingElapsed, setThinkingElapsed] = useState(0);
      const [liveFocusOpen, setLiveFocusOpen] = useState(false);
      const [draft, setDraft] = useState(""), [pending, setPending] = useState(null);
      const [dotImages, setDotImages] = useState([]);
      const dotFileRef = useRef(null);
      const addDotImages = async (fileList) => {
        const files = [...(fileList || [])].filter(f => f && (String(f.type || "").startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(f.name || ""))).slice(0, 3 - dotImages.length);
        if (!files.length) return;
        const next = [];
        for (const f of files) {
          try {
            const data = window.GitmappMultiRepo?.fileToCompactDataUrl ? await window.GitmappMultiRepo.fileToCompactDataUrl(f) : "";
            if (data) next.push({ id: crypto.randomUUID(), name: f.name || "ekran.png", data });
          } catch { }
        }
        if (!next.length) return;
        setDotImages(prev => [...prev, ...next].slice(0, 3));
        if (window.GitmappMultiRepo?.store) {
          window.GitmappMultiRepo.store.analyzeAndRoute({ text: draft, images: next.map(i => i.data), channel: "text", api, user, autoSwitch: true }).catch(() => {});
        }
      };
      const lookKey = "gm.oti.look." + (user?.id || "guest");
      const looks = ["Dinamik", "Okyanus", "Zümrüt", "Mor", "Mercan", "Kehribar", "Sade"];
      const [look, setLook] = useState(() => {
        try {
          const saved = localStorage.getItem(lookKey);
          if (!saved || saved === "Sistem") return looks[0];
          return looks.includes(saved) ? saved : looks[0];
        }
        catch { return looks[0]; }
      });
      const [rail,setRail] = useState(()=>window.matchMedia?.("(min-width: 1000px)")?.matches ?? false);
      const [railScrolled,setRailScrolled] = useState(false);
      const [previewTall,setPreviewTall] = useState(false);
      React.useLayoutEffect(()=>{
        const media=window.matchMedia?.("(max-width: 999px)");
        if(!media)return;
        const resize=()=>setRail(!media.matches);
        media.addEventListener("change",resize);
        return ()=>media.removeEventListener("change",resize);
      },[]);
      React.useLayoutEffect(()=>{
        const node=panel.current;
        if(!node||!rail||minimized||!window.matchMedia?.("(max-width: 999px)")?.matches)return;
        const rest=[...node.children].filter(item=>!item.matches(".oti-rail,.oti-shade")&&!item.inert);
        rest.forEach(item=>item.inert=true);
        node.querySelector(".oti-brand button")?.focus({preventScroll:true});
        return ()=>rest.forEach(item=>item.inert=false);
      },[rail,minimized]);
      const [filter,setFilter] = useState("");
      const [away,setAway] = useState(false);
      const [intent,setIntent] = useState("");
      const [art,setArt] = useState(null);
      const imageTicket = useRef(0);
      const [flowOpen,setFlowOpenRaw] = useState(false);
      const [paneLayout,setPaneLayoutState] = useState(() => {
        try {
          const saved = sessionStorage.getItem("gmOtiPaneLayout");
          if (["chat","split","studio3"].includes(saved)) {
            sessionStorage.removeItem("gmOtiPaneLayout");
            return saved;
          }
          return "chat";
        } catch { return "chat"; }
      });
      const [expandedPane,setExpandedPane] = useState(null);
      const [composerRoute,setComposerRoute] = useState("auto");
      const [mobilePaneTab,setMobilePaneTab] = useState("chat");
      const [designDevice,setDesignDevice] = useState("desktop");
      const [designDraftStyle,setDesignDraftStyle] = useState("glass");
      const [designDraftKind,setDesignDraftKind] = useState("site");
      const [designDraftTitle,setDesignDraftTitle] = useState("");
      const [designDraftPrompt,setDesignDraftPrompt] = useState("");
      const [designQuickOpen,setDesignQuickOpen] = useState(false);
      const [showDevInDesign,setShowDevInDesign] = useState(false);
      const [paneWidths,setPaneWidths] = useState(() => ({ chat: 34, dev: 32 }));
      const [studioTick,setStudioTick] = useState(0);
      const setPaneLayout = (nextOrFn) => {
        setPaneLayoutState(prev => {
          const next = typeof nextOrFn === "function" ? nextOrFn(prev) : nextOrFn;
          const valid = ["chat","split","studio3"].includes(next) ? next : "chat";
          setFlowOpenRaw(valid !== "chat");
          setExpandedPane(null);
          if (valid === "studio3") { setMobilePaneTab("design"); setRail(false); }
          else if (valid === "split") setMobilePaneTab("dev");
          else setMobilePaneTab("chat");
          return valid;
        });
      };
      const setFlowOpen = (nextOrFn) => {
        setFlowOpenRaw(prev => {
          const next = typeof nextOrFn === "function" ? nextOrFn(prev) : !!nextOrFn;
          setPaneLayoutState(cur => next ? (cur === "studio3" ? "studio3" : "split") : "chat");
          if (!next) { setExpandedPane(null); setMobilePaneTab("chat"); }
          return next;
        });
      };
      useEffect(() => {
        if (paneLayout !== "chat" && !flowOpen) setFlowOpenRaw(true);
        if (paneLayout === "studio3") setRail(false);
      }, []);
      const [capturedContext, setCapturedContext] = useState(null);
      useEffect(() => {
        const bump = () => setStudioTick(t => t + 1);
        const onDotOpen = (ev) => {
          const reqLayout = ev?.detail?.layout;
          if (["chat","split","studio3"].includes(reqLayout)) {
            setPaneLayout(reqLayout);
            try { sessionStorage.removeItem("gmOtiPaneLayout"); } catch {}
          }
        };
        const onWebCapture = (ev) => {
          const items = Array.isArray(ev?.detail?.items) ? ev.detail.items.filter(Boolean) : [];
          if (!items.length) return;
          setMinimized(false);
          setRail(false);
          setCapturedContext({ items, prompt: String(ev?.detail?.prompt || "") });
          const nextDraft = String(ev?.detail?.prompt || "").trim();
          if (nextDraft) setDraft(nextDraft);
          requestAnimationFrame(() => composer.current?.focus({ preventScroll: true }));
        };
        addEventListener("gm:studio", bump);
        addEventListener("gm:studio-progress", bump);
        addEventListener("gm:dot-open", onDotOpen);
        addEventListener("gm:oti-web-capture", onWebCapture);
        return () => {
          removeEventListener("gm:studio", bump);
          removeEventListener("gm:studio-progress", bump);
          removeEventListener("gm:dot-open", onDotOpen);
          removeEventListener("gm:oti-web-capture", onWebCapture);
        };
      }, []);
      const startPaneResize = (which) => (ev) => {
        if (ev.button > 0) return;
        const container = ev.currentTarget.closest(".gm-dot-workspace");
        if (!container) return;
        ev.preventDefault();
        const rect = container.getBoundingClientRect();
        const startX = ev.clientX;
        const startChat = paneWidths.chat;
        const startDev = paneWidths.dev;
        const onMove = (m) => {
          const deltaPct = ((m.clientX - startX) / Math.max(320, rect.width)) * 100;
          setPaneWidths(() => {
            if (which === "chat") {
              const nextChat = Math.max(22, Math.min(paneLayout === "studio3" ? 50 : 68, startChat + deltaPct));
              return { chat: Math.round(nextChat * 10) / 10, dev: startDev };
            }
            const nextDev = Math.max(20, Math.min(54, startDev + deltaPct));
            return { chat: startChat, dev: Math.round(nextDev * 10) / 10 };
          });
        };
        const onUp = () => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onUp);
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
      };
      const [flowTab,setFlowTab] = useState("steps");
      const [gitBusy,setGitBusy] = useState(false);
      const [progress,setProgress] = useState(null);
      useEffect(() => {
        if(!studio?.id || project){ setProgress(null); return; }
        const refresh = () => {
          const flow = studioBridge.flow?.(studio.id);
          setProgress(flow ? {session:studio.id,...flow} : null);
        };
        refresh();
        addEventListener("gm:studio-progress",refresh);
        return () => removeEventListener("gm:studio-progress",refresh);
      },[studio?.id,project,studioBridge]);
      const [proposal, setProposal] = useState(null), [remindersOpen, renderReminders] = useState(!!reminder);
      const [templatesOpen, renderTemplates] = useState(false), [tplKind, setTplKind] = useState("all"), [tplQuery, setTplQuery] = useState(""), [tplCollection, setTplCollection] = useState(""), [previewTemplate, setPreviewTemplate] = useState(null);
      const [selectedGoal, setSelectedGoal] = useState(null);
      const [manual, setManual] = useState(false), [title, setTitle] = useState(""), [when, setWhen] = useState("");
      const [notice, setNotice] = useState(""), [error, setError] = useState(""), [unlockAudio, setUnlockAudio] = useState(false);
      const [pushSetup, setPushSetup] = useState(null);
      const [voiceFailed, setVoiceFailed] = useState(false);
      const [docked, setDocked] = useState(() => { if (!multiVoice) return false; try { const saved = localStorage.getItem("gmDotDocked"); return saved !== null ? saved === "1" : false; } catch { return false; } });
      const normalizePolicy = v => (["approved", "auto", "turbo"].includes(String(v || "").toLowerCase()) ? String(v).toLowerCase() : "auto");
      const [policy, setPolicy] = useState(() => { try { return normalizePolicy(localStorage.getItem("gmDotPolicy") || localStorage.getItem("gm:executionPolicy") || "auto"); } catch { return "auto"; } });
      useEffect(() => {
        const onExecPol = e => {
          const next = normalizePolicy(e?.detail?.policy || e?.detail);
          setPolicy(next);
          try { localStorage.setItem("gmDotPolicy", next); } catch {}
        };
        addEventListener("gm:execution-policy", onExecPol);
        return () => removeEventListener("gm:execution-policy", onExecPol);
      }, []);
      const [guard, setGuard] = useState(() => window.GitmappDotGuardian?.enabled() ?? false);
      const [proactiveVoice, setProactiveVoice] = useState(() => { try { return localStorage.getItem("gmDotProactiveVoice") === "1"; } catch { return false; } });
      const toggleProactiveVoice = () => {
        const next = !proactiveVoice;
        setProactiveVoice(next);
        try { localStorage.setItem("gmDotProactiveVoice", next ? "1" : "0"); } catch {}
        setNotice(next ? "Arka plan sesli duyuruları açıldı." : "Arka plan sessiz kipi açık: Oti yalnız sen sorunca konuşur.");
      };
      const [diagOpen, setDiagOpen] = useState(false);
      const [diagData, setDiagData] = useState(null);
      const [diagBusy, setDiagBusy] = useState(false);
      const [localActivity, setLocalActivity] = useState(() => window.__gmActivityLog?.list?.(30) || []);
      const loadDiag = async () => {
        setLocalActivity(window.__gmActivityLog?.list?.(30) || []);
        if (!endpoint) return;
        setDiagBusy(true);
        try {
          const d = await api("GET", "/api/me/activity-diagnostics", undefined, lifetime.current?.signal);
          setDiagData(d || null);
        } catch {}
        setDiagBusy(false);
      };
      useEffect(() => {
        const onAct = () => setLocalActivity(window.__gmActivityLog?.list?.(30) || []);
        addEventListener("gm:activity-log", onAct);
        return () => removeEventListener("gm:activity-log", onAct);
      }, []);
      useEffect(() => { if (diagOpen) void loadDiag(); }, [diagOpen]);
      const proactiveVoiceRef = useRef(proactiveVoice); proactiveVoiceRef.current = proactiveVoice;
      const minimizedRef = useRef(minimized); minimizedRef.current = minimized;
      const mutedRef = useRef(muted); mutedRef.current = muted;
      const statusRef = useRef(status); statusRef.current = status;
      const [sysCtx, setSysCtx] = useState(null);
      const [audioState, setAudioState] = useState(() => window.GitmappDotAudio?.getState?.() || { muted: false, speaking: false, thinking: false, listening: false });
      const [speechActive, setSpeechActive] = useState(false);
      const [browserPhase, setBrowserPhase] = useState("closed");
      const [voicePaused, setVoicePaused] = useState(false);
      const [liveMode, setLiveMode] = useState(multiVoice);
      const [callRinging, setCallRinging] = useState(false);
      const callGreetedRef = useRef("");
      const voicePreference = "openai";
      const [activeVoiceProvider, setActiveVoiceProvider] = useState("");
      const [activeVoiceModel, setActiveVoiceModel] = useState("");
      const [connectingVoiceProvider, setConnectingVoiceProvider] = useState("");
      const [voiceFallback, setVoiceFallback] = useState(null);
      const voiceSwitchSeqRef = useRef(0);
      const voiceSwitchTimerRef = useRef(null);
      const [voiceIssue, setVoiceIssue] = useState(null);
      const [online, setOnline] = useState(() => navigator.onLine !== false);
      const [navigating, setNavigating] = useState(false);
      const [liveLevel, setLiveLevel] = useState(0);
      const [activeFleetAgent, setActiveFleetAgent] = useState(() => window.__gmSelectedFleetAgent?.id || "");
      const [activeFleetAgentName, setActiveFleetAgentName] = useState(() => window.__gmSelectedFleetAgent?.name || "");
      const activeFleetAgentRef = useRef(activeFleetAgent);
      activeFleetAgentRef.current = activeFleetAgent;
      useEffect(() => {
        const onFleetSel = e => {
          const fid = String(e?.detail?.agentId || "").trim();
          const fname = String(e?.detail?.agentName || fid).trim();
          activeFleetAgentRef.current = fid;
          setActiveFleetAgent(fid);
          setActiveFleetAgentName(fid ? fname : "");
        };
        addEventListener("gm:admin-fleet-select", onFleetSel);
        return () => removeEventListener("gm:admin-fleet-select", onFleetSel);
      }, []);
      useEffect(() => {
        const activeVoice = !!(callGate.current.active || liveSessionRef.current || voice.current || browserConversationRef.current?.active || speechActive || status !== "closed");
        const busy = !!(activeVoice || audioState.speaking);
        try { window.__gmLiveVoiceActive = activeVoice; } catch { }
        const isRingingLive = !!(callRinging || status === "connecting" || connectingVoiceProvider);
        const livePayload = {
          open: true,
          minimized: !!minimized,
          status: status === "closed" && browserPhase !== "closed" ? browserPhase : status,
          ringing: isRingingLive,
          speechActive: !!speechActive,
          muted: !!muted,
          speakerMuted: !!audioState.muted,
          paused: !!voicePaused,
          elapsed: callElapsed,
          ready: ["ready", "listening", "speaking"].includes(status) || !!(browserConversationRef.current?.active && ["listening", "thinking"].includes(browserPhase)),
          fleetAgentId: activeFleetAgent || "",
          voiceProvider: activeVoiceProvider,
          voiceModel: activeVoiceModel,
          voiceFallback: voiceFallback ? { from: voiceFallback.from, to: voiceFallback.to } : null,
          level: Math.max(liveLevel, audioState.level || 0),
          auroraState: window.GitmappDotAuroraState.resolveState({
            offline: !online, error: voiceFailed || status === "blocked" || browserPhase === "error",
            paused: voicePaused || muted, navigating, speaking: status === "speaking" || audioState.speaking,
            status: status === "closed" ? browserPhase : status,
            working: !!liveScreen?.busy || active(snapshot?.work?.status),
            thinking: pending === "chat", listening: speechActive || ["ready", "listening"].includes(status)
          })
        };
        livePayload.phaseLabel = window.GitmappDotAuroraState.labels[livePayload.auroraState] || "Hazırım";
        window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { busy, source: "dotPanel" } }));
        try {
          window.__gmDotLiveState = livePayload;
          window.dispatchEvent(new CustomEvent("gm:dot-live-state", { detail: livePayload }));
        } catch { }
        try {
          onLiveStateChange?.(livePayload);
        } catch { }
      }, [isGit, isAdmin, speechActive, status, callRinging, connectingVoiceProvider, audioState.speaking, audioState.muted, audioState.level, liveLevel, minimized, muted, callElapsed, activeFleetAgent, online, browserPhase, voicePaused, navigating, pending, liveScreen?.busy, snapshot?.work?.status, voiceFailed, activeVoiceProvider, activeVoiceModel, voiceFallback]);
      useEffect(() => () => {
        if (voiceSwitchTimerRef.current) { clearTimeout(voiceSwitchTimerRef.current); voiceSwitchTimerRef.current = null; }
        try { window.__gmLiveVoiceActive = false; } catch { }
        const closedPayload = { open: false, minimized: false, status: "closed", ringing: false, speechActive: false, muted: false, ready: false, fleetAgentId: "", voiceFallback: null };
        window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { busy: false, source: "dotPanel" } }));
        try {
          window.__gmDotLiveState = closedPayload;
          window.dispatchEvent(new CustomEvent("gm:dot-live-state", { detail: closedPayload }));
        } catch { }
        try { onLiveStateChange?.(closedPayload); } catch { }
      }, [isGit]);
      const [typingPaused, setTypingPaused] = useState(false);
      const [canvasOpen, renderCanvas] = useState(false);
      const setCanvasOpen = visible => {
        renderCanvas(visible);
        setMobilePane(visible ? "canvas" : "chat");
        if (visible) {
          setMenu(null); renderTemplates(false); renderReminders(false); renderVerify(false);
          setMinimized?.(false);
        }
      };
      const [canvasTab, setCanvasTab] = useState("design");
      const [mobilePane, setMobilePane] = useState("chat");
      const emptyBrief = { title:"", kind:"app", platform:"web", prompt:"", modules:[] };
      const [activeBlueprint, setActiveBlueprint] = useState(emptyBrief);
      const [webState, setWebState] = useState({ query: "", url: "", loading: false, results: [], selectedUrl: "", previewHtml: "", liveMeta: null, note: "", error: "" });
      const [branchState, setBranchState] = useState({ appId: "", source: "auto", loading: false, data: null, selected: [], mergePreview: null, prTitle: "", prBody: "", prCreating: false, merging: false, confirmMerge: false, error: "", success: "" });
      const [notesState, setNotesState] = useState({ loading: false, items: [], title: "", body: "", saving: false, error: "" });
      const [verifyOpen, renderVerify] = useState(false);
      const showSheet = which => {
        setMenu(null); setCanvasOpen(false);
        renderTemplates(which === "templates"); renderReminders(which === "reminders");
        renderVerify(which === "verify"); setMinimized?.(false);
      };
      const setTemplatesOpen = flag => { if (!flag) setPreviewTemplate(null); return flag ? showSheet("templates") : renderTemplates(false); };
      const setRemindersOpen = flag => flag ? showSheet("reminders") : renderReminders(false);
      const setVerifyOpen = flag => flag ? showSheet("verify") : renderVerify(false);
      React.useLayoutEffect(() => {
        if (minimized) {
          setMenu(null); renderTemplates(false); renderReminders(false); renderVerify(false);
          renderCanvas(false); setMobilePane("chat");
        }
      }, [minimized]);
      const [verifyUrl, setVerifyUrl] = useState("");
      const [dragOffset, setDragOffset] = useState(null);
      const [dragging, setDragging] = useState(false);
      const [orbPos, setOrbPos] = useState(null);
      const orbDragRef = useRef(null);
      const speechRecRef = useRef(null);
      const browserConversationRef = useRef(null);
      const sendTextRef = useRef(null);
      const chatTurnRef = useRef(null);
      const callGate = useRef(null);
      if (!callGate.current) callGate.current = window.GitmappDotSession.createGate();
      const liveConnectingRef = useRef(null);
      const liveRequestAbortRef = useRef(null);
      const voiceIntentRef = useRef(null);
      const pausedVoiceIntentRef = useRef(null);
      const dragCleanup = useRef(null);
      const navigationTimer = useRef(null);
      const liveSessionRef = useRef(null);
      const resumptionHandleRef = useRef("");
      const pendingAutoVoiceRef = useRef(false);
      const liveStateRef = useRef({ key: "", sentKey: "", payload: null });
      const projectInitRef = useRef(false);
      const liveActionHandlersRef = useRef({});
      useEffect(() => {
        const onStopAll = e => {
          if (e?.detail?.source === "dotPanel") return;
          liveActionHandlersRef.current.stopVoice?.();
          try { speechRecRef.current?.abort?.(); } catch { }
          setSpeechActive(false);
        };
        const onLiveAction = e => {
          const act = e?.detail?.action;
          const h = liveActionHandlersRef.current;
          if (act === "toggle-mute") h.toggleMute?.();
          else if (act === "toggle-speaker") h.toggleSpeaker?.();
          else if (act === "toggle-pause") h.togglePause?.();
          else if (act === "expand-panel") {
            if (!isAdmin && typeof window !== "undefined" && window.GitmappOtiDock) {
              setMinimized?.(true);
              dispatchEvent(new CustomEvent("gm:oti-dock", { detail: { open: true } }));
            } else {
              setMinimized?.(false); setLiveMode(true);
            }
          }
          else if (act === "minimize-panel") setMinimized?.(true);
          else if (act === "stop") h.stopVoice?.();
          else if (act === "start") h.handleMicClick?.();
        };
        addEventListener("gm:voice-stop-all", onStopAll);
        addEventListener("gm:live-action", onLiveAction);
        return () => {
          removeEventListener("gm:voice-stop-all", onStopAll);
          removeEventListener("gm:live-action", onLiveAction);
        };
      }, []);
      useEffect(() => {
        const rootEl = document.documentElement;
        const dockActive = docked && !minimized;
        if (dockActive) rootEl.dataset.gmDotDocked = "1";
        else delete rootEl.dataset.gmDotDocked;
        try { window.dispatchEvent(new CustomEvent("gm:right-panel-state", { detail: { open: dockActive, source: "dot" } })); } catch {}
        return () => {
          delete rootEl.dataset.gmDotDocked;
          try { window.dispatchEvent(new CustomEvent("gm:right-panel-state", { detail: { open: false, source: "dot" } })); } catch {}
        };
      }, [docked, minimized]);
      useEffect(() => {
        const unsub = window.GitmappDotAudio?.onChange?.(s => setAudioState(s));
        return () => {
          unsub?.();
          window.GitmappDotAudio?.stopThinking?.();
          callGate.current.end();
          pausedVoiceIntentRef.current = null;
          chatTurnRef.current?.abort.abort();
          chatTurnRef.current = null;
          browserConversationRef.current?.stop();
          dragCleanup.current?.();
          clearTimeout(navigationTimer.current);
          if (voice.current) { closeVoice(voice.current); voice.current = null; }
          try { liveSessionRef.current?.close?.(); } catch {}
          liveSessionRef.current = null;
          try { speechRecRef.current?.abort?.(); } catch {}
          speechRecRef.current = null;
        };
      }, []);
      useEffect(() => {
        if (pending === "chat" || status === "connecting") window.GitmappDotAudio?.startThinking?.();
        else window.GitmappDotAudio?.stopThinking?.();
      }, [pending, status]);
      useEffect(() => {
        if (!draft.trim() || pending === "chat" || status !== "closed" || speechActive) { setTypingPaused(false); return; }
        setTypingPaused(false);
        const t = setTimeout(() => { setTypingPaused(true); }, 1800);
        return () => clearTimeout(t);
      }, [draft, pending, status, speechActive]);
      const [liveCheck, setLiveCheck] = useState(null);
      const voice = useRef(null), audio = useRef(null), log = useRef(null), panel = useRef(null);

      useEffect(() => {
        const syncOnline = () => {
          const connected = navigator.onLine !== false;
          setOnline(connected);
          if (!connected) { stopVoice(); setNotice("Çevrimdışısın. Bağlantı gelince Başlat ile devam edebilirsin."); }
        };
        const navigate = () => {
          if (policyRef.current !== "auto" && policyRef.current !== "turbo") return;
          setNavigating(true); setMinimized?.(true);
          clearTimeout(navigationTimer.current);
          navigationTimer.current = setTimeout(() => setNavigating(false), 1400);
        };
        addEventListener("online", syncOnline); addEventListener("offline", syncOnline);
        addEventListener("hashchange", navigate); addEventListener("gm:dot-navigation", navigate);
        return () => {
          removeEventListener("online", syncOnline); removeEventListener("offline", syncOnline);
          removeEventListener("hashchange", navigate); removeEventListener("gm:dot-navigation", navigate);
          clearTimeout(navigationTimer.current);
        };
      }, []);
      // One focused conversation. Minimize returns control to the existing editor.
      const canvasModal = !minimized;
      React.useLayoutEffect(() => {
        const dialog = panel.current;
        if (!canvasModal || !dialog) return;
        const shell = dialog.closest(".work-shell");
        if (!shell) return;
        const previousFocus = document.activeElement;
        const locked = [...shell.querySelectorAll(":scope > :is(main,.desktop-nav-rail,.side,.bnav,.sheet,.upd-bar)")]
          .filter(element => !element.contains(dialog))
          .map(element => [element, element.inert]);
        let released = false;
        const focusable = () => [...dialog.querySelectorAll("button,a[href],input,select,textarea,iframe,[tabindex]")]
          .filter(element => !element.disabled && element.tabIndex >= 0 && element.getClientRects().length &&
            !element.closest("[hidden],[inert]") && getComputedStyle(element).visibility !== "hidden");
        const keepFocus = event => {
          if (!released && !dialog.contains(event.target)) dialog.focus({ preventScroll: true });
        };
        const loopFocus = event => {
          if (released || event.key !== "Tab") return;
          const items = focusable(), first = items[0], last = items.at(-1);
          const current = document.activeElement;
          if (!first || !dialog.contains(current) || current === dialog ||
              (event.shiftKey ? current === first : current === last)) {
            event.preventDefault();
            (event.shiftKey ? last || dialog : first || dialog).focus({ preventScroll: true });
          }
        };
        const release = restoreFocus => {
          if (released) return;
          released = true;
          document.removeEventListener("focusin", keepFocus, true);
          document.removeEventListener("keydown", loopFocus, true);
          removeEventListener("gm:foreground", handoff);
          locked.forEach(([element, wasInert]) => { element.inert = wasInert; });
          if (restoreFocus && previousFocus?.isConnected && !previousFocus.closest("[inert]")) {
            previousFocus.focus?.({ preventScroll: true });
          }
        };
        const handoff = event => {
          // Release before the next foreground surface records its own inert snapshot.
          if (event.detail !== "dot") release(false);
        };
        locked.forEach(([element]) => { element.inert = true; });
        document.addEventListener("focusin", keepFocus, true);
        document.addEventListener("keydown", loopFocus, true);
        addEventListener("gm:foreground", handoff);
        dialog.focus({ preventScroll: true });
        return () => release(true);
      }, [canvasModal]);
      const lifetime = useRef(null), work = useRef(null), working = useRef(false), latestMessages = useRef([]);
      const inputTimes = useRef(new Map());
      const logSize = useRef(""), followLog = useRef(true), stateRequest = useRef(0), reminderTarget = useRef(reminder);
      const sentStudioProposals = useRef(new Set());
      const proposalRef = useRef(null), policyRef = useRef(policy), recovery = useRef({ attempts: 0, timer: null });
      const voiceRetainScopeRef = useRef(0);
      const [countdown, setCountdown] = useState(0);
      const [menu, setMenu] = useState(null);
      const [confirmDeleteId, setConfirmDeleteId] = useState("");
      const [removingProjectId, setRemovingProjectId] = useState("");
      const composer = useRef(null), ctxBtnRef = useRef(null), ctxListRef = useRef(null);
      useEffect(() => {
        if (!menu && !designQuickOpen && !slashOpen) return;
        const onDown = event => {
          if (menu && !event.target.closest?.(".gm-dot-menu-wrap, .gm-dot-ctx-wrap")) setMenu(null);
          if (designQuickOpen && !event.target.closest?.(".oti-design-quick-wrap, #oti-design-quick-pop")) setDesignQuickOpen(false);
          if (slashOpen && !event.target.closest?.(".oti-slash-menu, .oti-slash-trigger, .gm-dot-composer textarea")) setSlashOpen(false);
        };
        document.addEventListener("pointerdown", onDown);
        return () => document.removeEventListener("pointerdown", onDown);
      }, [menu, designQuickOpen, slashOpen]);
      useEffect(() => {
        if (audio.current) audio.current.muted = !!audioState.muted;
        liveSessionRef.current?.setOutputMuted?.(!!audioState.muted);
      }, [audioState.muted]);
      useEffect(() => {
        if (menu !== "context") { setConfirmDeleteId(""); return; }
        requestAnimationFrame(() => {
          const selected = ctxListRef.current?.querySelector('[aria-selected="true"]');
          selected?.focus({ preventScroll: true });
        });
      }, [menu]);
      useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(""), 8000);
        return () => clearTimeout(timer);
      }, [notice]);
      proposalRef.current = proposal;
      policyRef.current = policy;
      const studioRef = useRef(studio); studioRef.current = studio;
      const liveScreenRef = useRef(liveScreen); liveScreenRef.current = liveScreen;
      const lastVoiceScreenKey = useRef("");
      if (reminder) reminderTarget.current = reminder;
      const ready = ["ready", "listening", "speaking"].includes(status);
      const voiceAvailable = !!navigator.mediaDevices?.getUserMedia && typeof RTCPeerConnection === "function";
      const geminiVoiceAvailable = !!navigator.mediaDevices?.getUserMedia && typeof WebSocket === "function" &&
        typeof (window.AudioContext || window.webkitAudioContext) === "function" && !!window.GitmappGeminiLive?.createSession;
      const geminiVoiceEnabled = !!(snapshot?.voiceProviders?.geminiLive && geminiVoiceAvailable);
      const openaiVoiceEnabled = !!((snapshot?.voiceProviders?.openaiRealtime ?? (snapshot?.voice && !snapshot?.voiceProviders?.geminiLive)) && voiceAvailable);
      const anyVoiceEnabled = geminiVoiceEnabled || openaiVoiceEnabled;
      const speechRecAvailable = false;
      const availableVoiceProviders = { gemini: geminiVoiceEnabled, openai: openaiVoiceEnabled };
      const voiceQuota = snapshot?.voiceQuota;
      const quotaKnown = Number.isFinite(voiceQuota?.remaining) || typeof voiceQuota?.blocked === "boolean";
      const quotaResetPassed = Number.isFinite(Date.parse(voiceQuota?.resetAt)) && Date.parse(voiceQuota.resetAt) <= Date.now();
      const cloudVoiceBlocked = !voiceQuota?.unlimited && !quotaResetPassed && (quotaKnown
        ? Number.isFinite(voiceQuota.remaining) ? voiceQuota.remaining <= 0 : voiceQuota.blocked
        : voiceIssue?.kind === "quota");
      const canResumeVoice = !!(voicePaused && pausedVoiceIntentRef.current && (!getToken || pausedVoiceIntentRef.current.ownerToken === getToken()));
      useEffect(() => {
        if (voiceIssue?.kind !== "quota" || !(voiceQuota?.remaining > 0 || quotaResetPassed)) return;
        setVoiceIssue(null);
        setError(current => current === voiceIssue.message ? "" : current);
        setVoiceFailed(false);
      }, [voiceQuota?.remaining, quotaResetPassed, voiceIssue]);
      const pushAvailable = !!endpoint && device.notifySupported() && "PushManager" in window;
      const sharedConversation = window.__gmConversation;
      const sharedContext = sharedConversation?.scope === conversationScope ? sharedConversation.getContext?.() || {} : {};
      const context = { project, studio: studio?.id, studioTitle: studio?.title, conversation: conversationScope, provider: sharedContext.provider || "gitmapp" };
      const contextRef = useRef(context); contextRef.current = context;
      const sharedMessages = bridge => (bridge?.getMessages?.() || []).filter(item => ["user", "assistant"].includes(item?.role)).map((item, index) => {
        const rawText = String(item.content ?? item.text ?? "").trim();
        const fallbackText = item.role === "assistant"
          ? (item.log?.res?.summary || (item.log?.running ? (item.log.kind === "plan" ? "Plan hazırlanıyor…" : "Stüdyo çalışıyor…") : ""))
          : "";
        return {
          ...item, id: item.id || item.voiceTurnId || "shared-" + index, text: rawText || String(fallbackText || ""), at: item.at || item.timestamp || index,
          channel: item.channel || "text", final: item.final !== false
        };
      }).filter(item => item.text || (item.role === "assistant" && Array.isArray(item.acts) && item.acts.length));
      const toggleDocked = () => setDocked(prev => { const next = !prev; try { localStorage.setItem("gmDotDocked", next ? "1" : "0"); } catch {} if (next) setDragOffset(null); return next; });
      const isAutoPolicy = policy === "auto" || policy === "turbo";
      const POLICY_META = {
        approved: { label: "Onaylı", hint: "Önce onay ister", icon: "shield" },
        auto: { label: "Otomatik", hint: "Akıllı akış", icon: "zap" },
        turbo: { label: "Turbo", hint: "Uçtan uca", icon: "shield" }
      };
      const togglePolicy = () => setPolicy(prev => {
        const order = ["auto", "turbo", "approved"];
        const next = order[(order.indexOf(normalizePolicy(prev)) + 1) % order.length];
        try {
          localStorage.setItem("gmDotPolicy", next);
          localStorage.setItem("gm:executionPolicy", JSON.stringify(next));
          window.dispatchEvent(new CustomEvent("gm:execution-policy", { detail: { policy: next } }));
        } catch {}
        return next;
      });
      const request = (method, path, body, signal = lifetime.current?.signal) => {
        if (!endpoint) return Promise.reject(new Error("Bu işlem için giriş yapman gerekiyor."));
        return api(method, endpoint + path, body, signal);
      };
      // Only authenticated server records get decision buttons. Model output stays read-only.
      const [inbox, setInbox] = useState([]);
      const [inboxOpen, setInboxOpen] = useState(false);
      const [inboxIssue, setInboxIssue] = useState("");
      const [checking, setChecking] = useState(false);
      const [receipt, setReceipt] = useState("");
      const [deciding, setDeciding] = useState("");
      const [service, setService] = useState("");
      const [output, setOutput] = useState(null);
      const queueRef = useRef([]), queueVersion = useRef(0), decisionLock = useRef(false);
      const keyOf = row => row.source + ":" + row.id;
      const focusChat = () => {
        followLog.current = true;
        setMenu(null);
        setLiveMode(false);
        setCanvasOpen(false);
        setMinimized?.(false);
        requestAnimationFrame(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; });
      };
      const refreshQueue = async (show = false) => {
        if (show) { focusChat(); setService(""); setInboxOpen(true); setChecking(!!endpoint); }
        if (!endpoint) return { error: "Onaylarını görmek için giriş yap." };
        const version = ++queueVersion.current;
        try {
          const data = await request("GET", "/approvals");
          if (version !== queueVersion.current) return { state: "yenileniyor" };
          if (!Array.isArray(data?.items)) throw Error();
          const rows = data.items.filter(r => r?.id && (r.source === "personal" ||
            (isAdmin && (r.source === "permission" || (r.source === "order" && r.agentId)))));
          const newCard = rows.some(r => !queueRef.current.some(old => keyOf(old) === keyOf(r)));
          queueRef.current = rows;
          setInbox(rows);
          setInboxIssue("");
          if (newCard) setInboxOpen(true);
          return { state: rows.length ? "insan_onayi_gerekli" : "yok", count: rows.length,
            message: rows.length ? "Karar için sohbetteki ilgili kartı kullan. Henüz işlem yapılmadı." : "Sunucuda bekleyen onay bulunamadı. Yeni işlem başlatılmadı." };
        } catch {
          const error = "Onaylar doğrulanamadı. Yeniden dene.";
          if (version === queueVersion.current) setInboxIssue(error);
          return { error };
        } finally {
          if (version === queueVersion.current) setChecking(false);
        }
      };
      useEffect(() => {
        if (!endpoint || minimized) return;
        const refresh = () => { if (!document.hidden && !decisionLock.current) void refreshQueue(); };
        refresh();
        addEventListener("focus", refresh);
        addEventListener("gm:admin-fleet-refresh", refresh);
        const timer = setInterval(refresh, 45000);
        return () => {
          queueVersion.current++;
          removeEventListener("focus", refresh);
          removeEventListener("gm:admin-fleet-refresh", refresh);
          clearInterval(timer);
        };
      }, [endpoint, minimized]);
      const decide = async (row, approve) => {
        if (decisionLock.current || !queueRef.current.includes(row)) return;
        const id = encodeURIComponent(row.id);
        const path = row.source === "personal" ? "/api/dot-factory/approvals/" + id + "/decide"
          : !isAdmin ? "" : row.source === "permission" ? "/api/admin/fleet/requests/" + id + "/decide"
          : "/api/admin/fleet/agents/" + encodeURIComponent(row.agentId) + "/orders/" + id + "/decide";
        if (!path) return;
        decisionLock.current = true;
        queueVersion.current++;
        setDeciding(keyOf(row));
        setReceipt("");
        try {
          const res = await api("POST", path, { approve }, lifetime.current?.signal);
          const result = row.source === "order" ? res?.order : row.source === "permission"
            ? res?.perms?.requests?.find(r => String(r.id) === String(row.id)) : res;
          const labels = { tamam:"Tamamlandı", onaylandi_kuyrukta:"Onaylandı, sırada", onaylandi:"Onaylandı",
            approved:"Onay kaydedildi", reddedildi:"Reddedildi", rejected:"Reddedildi", hata:"İşlem başarısız" };
          const status = labels[result?.status] || "Sonuç doğrulanamadı. Durumu yenile.";
          setReceipt([row.target, row.title, status, result?.result_text || result?.result || result?.published?.liveUrl].filter(Boolean).join(" · "));
          window.dispatchEvent(new CustomEvent("gm:admin-fleet-refresh"));
        } catch (err) {
          setReceipt(err?.message || "Karar doğrulanamadı. Güncel durumu kontrol et.");
        } finally {
          const state = await refreshQueue();
          if (state.state === "yok") setInboxOpen(false);
          decisionLock.current = false;
          setDeciding("");
        }
      };
      const showService = (id = "list") => { focusChat(); setInboxOpen(false); setService(id); };
      const inlineView = view => {
        if (view === "baglantilar" || view === "github-ayar" || view === "ayar") {
          showService(view === "github-ayar" ? "github" : "list");
          return { state:"sohbette", message:"Bağlantı kartı sohbette açıldı." };
        }
        if (endpoint && ["yonetim", "yonetim-komuta", "filo", "dot-fabrika", "saha-merkez"].includes(view)) return refreshQueue(true);
        return null;
      };
      const showOrder = async (row, agentId) => {
        if (row?.status !== "onay_bekliyor" || !row.id) return;
        const result = await refreshQueue(true);
        if (!queueRef.current.some(r => r.source === "order" && r.id === row.id && r.agentId === agentId)) {
          return { error: result.error || "Bu işlem artık onay beklemiyor." };
        }
        return { id: row.id, status: row.status, message: "Kart sohbette. Son karar için düğmeyi kullan." };
      };
      const mergeMessages = items => {
        const previous = latestMessages.current;
        const combined = new Map(previous.map(message => [message.id, message]));
        for (const message of items) {
          const current = combined.get(message.id);
          if (current && (current.final && !message.final || current.text === message.text && current.final === message.final && current.log === message.log && current.research === message.research && current.activities === message.activities)) continue;
          combined.set(message.id, { ...current, ...message });
        }
        const next = [...combined.values()].sort((a, b) => a.at - b.at).slice(-65);
        if (next.length === previous.length && next.every((item, index) => item === previous[index])) return;
        latestMessages.current = next;
        setMessages(next);
      };
      const setWork = (result, fromState = false) => {
        if (!fromState) stateRequest.current++;
        const previous = work.current;
        work.current = result;
        if (project && result?.runId && previous?.runId !== result.runId) {
          dispatchEvent(new CustomEvent("gm:dot-work", { detail: { project, id: result.runId, title: result.title } }));
        }
        setSnapshot(old => old ? { ...old, work: result } : old);
        if (previous?.runId && previous.runId === result?.runId && previous.status !== result.status && active(previous.status) &&
          (!active(result.status) || result.status === "soru") && labels[result.status]) {
          announce("Kod Ajanı: " + labels[result.status]);
        }
      };
      const load = async signal => {
        if (!endpoint) {
          const guestSnap = {
            messages: latestMessages.current,
            work: null,
            voice: false,
            tts: true,
            myApps: Array.isArray(myApps) ? myApps : [],
            openDevelopments: openDevs || null,
            recommendedSkills: RECOMMENDED_SKILL_CHIPS,
            reminders: []
          };
          setSnapshot(guestSnap);
          const shared=window.__gmConversation;
          if(!project && shared?.scope===contextRef.current.conversation)mergeMessages(sharedMessages(shared));
          return guestSnap;
        }
        const generation = ++stateRequest.current;
        const target = reminderTarget.current ? "&reminder=" + encodeURIComponent(reminderTarget.current) : "";
        const targetContext = contextRef.current;
        const data = await request("GET", "/state" + query(targetContext.project, targetContext.studio, targetContext.conversation, targetContext.provider) + target, undefined, signal);
        if (signal?.aborted || generation !== stateRequest.current) return;
        setSnapshot(data);
        setWork(data.work, true);
        const bridge = window.__gmConversation;
        const canonical = !targetContext.project && bridge?.scope && bridge.scope === targetContext.conversation ? sharedMessages(bridge) : [];
        mergeMessages([...(data.messages || []).map(message => ({ ...message, final: true })), ...canonical]);
        return data;
      };
      const retainVoiceAcrossTransition = (ms = 10000) => {
        if (voiceIntentRef.current || voice.current || liveSessionRef.current) {
          voiceRetainScopeRef.current = Math.max(voiceRetainScopeRef.current, Date.now() + ms);
        }
      };
      const rebindVoiceScopeIfRetained = (nextScope, nextProvider) => {
        const intent = voiceIntentRef.current;
        if (!intent) return false;
        if (getToken && intent.ownerToken !== getToken()) return false;
        const resolvedProvider = nextProvider || "gitmapp";
        if (resolvedProvider !== (intent.context?.provider || "gitmapp")) return false;
        const retained = Date.now() <= voiceRetainScopeRef.current || !intent.scope;
        if (!retained) return false;
        const cleanScope = nextScope || "";
        const changed = intent.scope !== cleanScope;
        intent.scope = cleanScope;
        intent.context = { ...intent.context, conversation: cleanScope };
        intent.bridge = window.__gmConversation;
        if (changed) {
          const ctxMsg = "[Sistem ekran güncellemesi — yanıt vermeden bağlam olarak tut] yeni oturum";
          const live = liveSessionRef.current;
          if (live) live.sendContext?.(ctxMsg);
          const conn = voice.current;
          if (conn && conn.channel?.readyState === "open") {
            send(conn, {
              type: "conversation.item.create",
              item: { type: "message", role: "user", content: [{ type: "input_text", text: ctxMsg }] }
            });
          }
        }
        return true;
      };
      useEffect(() => {
        if (!projectInitRef.current) { projectInitRef.current = true; return; }
        const keepVoice = rebindVoiceScopeIfRetained(conversationScope, context.provider);
        setProposal(null);setSelectedGoal(null);webRequest.current++;
        setWebState(s=>({...s,query:"",searched:"",results:[],images:[],image:null,loading:false,previewHtml:"",selectedUrl:"",liveMeta:null,error:""}));
        if (!keepVoice) {
          stopVoice();
          latestMessages.current = []; setMessages([]);
        }
        stateRequest.current++;
        imageTicket.current++; setArt(null); setIntent(""); setAway(false); followLog.current=true;
        setActiveBlueprint(emptyBrief);
        setService(""); setOutput(null); setReceipt("");
        if (!keepVoice) void load(lifetime.current?.signal).catch(()=>{});
      }, [project, conversationScope, context.provider]);
      useEffect(() => {
        const changed = () => {
          const bridge = window.__gmConversation;
          const nextScope = bridge?.scope || "";
          const nextProvider = bridge?.getContext?.().provider || "gitmapp";
          if (rebindVoiceScopeIfRetained(nextScope, nextProvider)) {
            contextRef.current = { ...contextRef.current, conversation: nextScope, provider: nextProvider };
            setConversationScope(nextScope); setConversationRevision(value => value + 1);
            return;
          }
          stopVoice(); stateRequest.current++;
          contextRef.current = { ...contextRef.current, conversation: nextScope, provider: nextProvider };
          latestMessages.current = []; setMessages([]);
          setConversationScope(nextScope); setConversationRevision(value => value + 1);
          void load(lifetime.current?.signal);
        };
        const updated = event => {
          const bridge = window.__gmConversation;
          if (contextRef.current.project || !bridge?.scope || bridge.scope !== contextRef.current.conversation || event.detail?.scope !== bridge.scope) return;
          mergeMessages(sharedMessages(bridge)); setConversationRevision(value => value + 1);
        };
        const onRetainVoice = () => retainVoiceAcrossTransition(15000);
        addEventListener("gm:conversation-changed", changed);
        addEventListener("gm:conversation-updated", updated);
        addEventListener("gm:voice-retain", onRetainVoice);
        return () => { removeEventListener("gm:conversation-changed", changed); removeEventListener("gm:conversation-updated", updated); removeEventListener("gm:voice-retain", onRetainVoice); };
      }, []);
      useEffect(() => {
        const controller = new AbortController();
        lifetime.current = controller;
        if (!minimized) panel.current?.focus();
        let timer;
        const lost="Oti bağlantıyı yeniliyor. Son mesajlar gecikebilir.";
        const poll = async () => {
          try {
            await load(controller.signal);
            if(!controller.signal.aborted)setError(current=>current===lost?"":current);
          }
          catch (error) { if (!controller.signal.aborted) setError(current=>current || (error.status && error.status<500 ? error.message : lost)); }
          if (!controller.signal.aborted && endpoint) timer = setTimeout(poll, active(work.current?.status) || work.current?.queued ? 2000 : 8000);
        };
        poll();
        const onPageHide = () => { stopVoice(); speechRecRef.current?.abort?.(); window.GitmappDotAudio?.stopSpeaking?.(); };
        const onVisible = () => {
          if (!document.hidden && endpoint && !controller.signal.aborted) load(controller.signal).catch(() => {});
        };
        addEventListener("pagehide", onPageHide);
        document.addEventListener("visibilitychange", onVisible);
        return () => {
          clearTimeout(timer);
          // Finalize only text already received from the current Live session.
          // Its bounded history write must survive this panel's abort below.
          liveSessionRef.current?.flushTranscripts?.();
          controller.abort();
          chatTurnRef.current?.abort.abort();
          chatTurnRef.current = null;
          callGate.current.end();
          pausedVoiceIntentRef.current = null;
          pendingAutoVoiceRef.current = false;
          browserConversationRef.current?.stop();
          dragCleanup.current?.();
          const connection = voice.current;
          voice.current = null;
          closeVoice(connection);
          try { liveSessionRef.current?.close?.(); } catch {}
          liveSessionRef.current = null;
          speechRecRef.current?.abort?.();
          window.GitmappDotAudio?.stopSpeaking?.();
          removeEventListener("pagehide", onPageHide);
          document.removeEventListener("visibilitychange", onVisible);
        };
      }, []);
      useEffect(() => {
        if (!remindersOpen || !pushAvailable || pushSetup || !endpoint) return;
        const controller = new AbortController();
        const prepare = async () => {
          const registration = await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(new Error("Bildirim servisi henüz hazır değil. Tekrar dene.")),8000))]);
          if (controller.signal.aborted) return;
          const subscription = await registration.pushManager.getSubscription();
          const endpointQuery = subscription ? "?endpoint=" + encodeURIComponent(subscription.endpoint) : "";
          const { publicKey, subscribed } = await request("GET", "/push" + endpointQuery, undefined, controller.signal);
          const key = Uint8Array.from(atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")), unit => unit.charCodeAt(0));
          if (!controller.signal.aborted) setPushSetup({ registration, key, subscription, subscribed });
        };
        prepare().catch(error => {
          if (!controller.signal.aborted) setPushSetup({ error: error.message || "Bildirim ayarları alınamadı." });
        });
        return () => controller.abort();
      }, [remindersOpen, pushAvailable, pushSetup, endpoint]);
      useEffect(() => {
        if (reminder) load().catch(() => {});
      }, [reminder]);
      useEffect(() => {
        if (!reminder) return;
        setRemindersOpen(true);
        if(reminder.startsWith("task:")){
          setRail(false);setFocusTask(reminder.slice(5));clearReminder();return;
        }
        const scheduled = snapshot?.reminders?.find(item => item.id === reminder);
        if (scheduled) {
          if (scheduled.project && scheduled.project !== project && projects?.some(item => item.id === scheduled.project)) {
            setProject(scheduled.project);
            return;
          }
          const item = document.getElementById("dot-reminder-" + reminder);
          item?.scrollIntoView({ block: "nearest" });
          item?.focus({ preventScroll: true });
          clearReminder();
        }
      }, [reminder, snapshot, projects]);
      useEffect(() => {
        const element = log.current;
        if (element && followLog.current) element.scrollTop = element.scrollHeight;
      }, [messages, pending, flowOpen, minimized, progress, proposal, inboxOpen, inbox, service, output, receipt, art, conversationRevision]);
      // Keep the newest reply in view when the flow panel or keyboard resizes the chat.
      // Preserve the reading position when the user has scrolled up.
      useEffect(() => {
        const element = log.current;
        if (!element || typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(() => {
          logSize.current = element.clientWidth + ":" + element.clientHeight;
          if (followLog.current) element.scrollTop = element.scrollHeight;
        });
        observer.observe(element);
        return () => observer.disconnect();
      }, [minimized, flowOpen]);
      const studioRunHandler = useRef(null);
      useEffect(() => {
        if (!studio) return;
        const listener = event => studioRunHandler.current?.(event.detail || {});
        addEventListener("gm:studio-run", listener);
        return () => {
          removeEventListener("gm:studio-run", listener);
          clearTimeout(recovery.current.timer);
        };
      }, [studio?.id]);
      const approveRef = useRef(null);
      useEffect(() => {
        const pendingItem = proposalRef.current;
        if (!studio || !pendingItem || ["reminder", "mail_draft", "note", "publish"].includes(pendingItem.kind) || pendingItem.edited || (policy !== "auto" && policy !== "turbo")) { setCountdown(0); return; }
        let left = 5;
        setCountdown(left);
        const timer = setInterval(() => {
          left--;
          if (left > 0) { setCountdown(left); return; }
          clearInterval(timer);
          setCountdown(0);
          if (proposalRef.current?.id === pendingItem.id && !proposalRef.current.edited) approveRef.current?.(proposalRef.current);
        }, 1000);
        return () => clearInterval(timer);
      }, [proposal?.id, proposal?.edited, policy, studio?.id]);

      function send(connection, event) {
        if (connection?.channel?.readyState !== "open" || voice.current !== connection || !currentVoiceIntent(connection.intent, connection.ticket)) return false;
        try { connection.channel.send(JSON.stringify(event)); } catch { return false; }
        if (event.type === "response.create") connection.responding = true;
        return true;
      }
      function respond(connection) {
        if (connection.responding || connection.listening || connection.pendingTools) connection.pendingResponse = true;
        else {
          connection.pendingResponse = false;
          send(connection, { type: "response.create" });
        }
      }
      function announce(text) {
        if (!text || !proactiveVoiceRef.current || minimizedRef.current || mutedRef.current || !["ready", "listening", "speaking"].includes(statusRef.current)) return;
        if (liveSessionRef.current?.announce) {
          liveSessionRef.current.announce("Şu durum bilgisini kısa ve doğal Türkçeyle ilet: " + text);
          return;
        }
        const connection = voice.current;
        if (connection?.channel?.readyState !== "open") return;
        connection.announcement = text;
        flushAnnouncement(connection);
      }
      function flushAnnouncement(connection) {
        if (!connection.announcement || connection.responding || connection.listening || connection.playing || connection.pendingTools) return;
        if (send(connection, { type: "response.create", response: {
          tools: [], tool_choice: "none",
          instructions: "Oti olarak şu durum bilgisini kısa ve doğal Türkçeyle kullanıcıya ilet: " + connection.announcement
        } })) connection.announcement = null;
      }
      function announceNotice(item) {
        if (!item || !proactiveVoiceRef.current || minimizedRef.current || mutedRef.current || !["ready", "listening", "speaking"].includes(statusRef.current)) return;
        const noteText = `[Bildirim · id=${item.id} · tur=${item.kind} · oncelik=${item.priority}] Başlık: ${item.title}. Özet: ${item.summary}`;
        if (liveSessionRef.current?.announce) {
          liveSessionRef.current.sendContext?.(noteText);
          liveSessionRef.current.announce(`Ekrana yeni bir bildirim geldi: ${item.title}. ${item.summary}. Kısa özet ver ve ne yapmak istediğini sor.`);
          return;
        }
        const connection = voice.current;
        if (connection?.channel?.readyState !== "open") return;
        send(connection, { type: "conversation.item.create", item: {
          type: "message", role: "user", content: [{
            type: "input_text",
            text: noteText
          }]
        } });
        connection.announcement = `Ekrana yeni bir bildirim geldi: ${item.title}. ${item.summary}. Kullanıcıya kısa özet verip ne yapmak istediğini sor: yanıt taslağı yazayım mı, hatırlatayım mı yoksa notlarına mı kaydedeyim?`;
        flushAnnouncement(connection);
      }
      function sendScreenContext(ctx) {
        if (!ctx || minimizedRef.current || mutedRef.current || !["ready", "listening", "speaking"].includes(statusRef.current)) return;
        const msg = `[Ekran bağlamı güncellendi] Görünüm: ${ctx.view}${ctx.title ? " · Başlık: " + ctx.title : ""}${ctx.selectedId ? " · Seçili öğe: " + ctx.selectedId : ""}${ctx.slideIndex != null ? " · Slayt #" + (ctx.slideIndex + 1) + (ctx.slideTitle ? " (" + ctx.slideTitle + ")" : "") : ""}`;
        if (liveSessionRef.current?.sendContext) {
          liveSessionRef.current.sendContext(msg);
          return;
        }
        const connection = voice.current;
        if (connection?.channel?.readyState !== "open") return;
        send(connection, { type: "conversation.item.create", item: {
          type: "message", role: "user", content: [{
            type: "input_text",
            text: msg
          }]
        } });
      }
      useEffect(() => {
        stageApi?.onVoiceStatus?.(status);
        if (stageApi?.voiceBridge) {
          stageApi.voiceBridge.current = { announceNotice, sendContext: sendScreenContext };
        }
        return () => {
          if (stageApi?.voiceBridge) stageApi.voiceBridge.current = { announceNotice: null, sendContext: null };
        };
      }, [status]);
      useEffect(() => {
        const item = stageApi?.talkNotice;
        if (!item) return;
        if (item.preset) setDraft(item.preset);
        else setNotice("Aktif bildirim: " + item.title + " — sesle veya yazarak ne yapmak istediğini söyle.");
        if (proactiveVoiceRef.current && (liveSessionRef.current || voice.current?.channel?.readyState === "open")) announceNotice(item);
        stageApi.clearTalkNotice?.();
      }, [stageApi?.talkNotice?.id, snapshot?.voice, snapshot?.voiceProviders?.geminiLive, snapshot?.voiceProviders?.openaiRealtime]);
      function stopVoice(message = "", paused = false) {
        const wasCallRunning = !!(voice.current || liveSessionRef.current || callGate.current.active || ["ready", "connecting", "listening", "speaking"].includes(statusRef.current));
        const intent = voiceIntentRef.current;
        pausedVoiceIntentRef.current = paused && intent && (!getToken || intent.ownerToken === getToken())
          ? intent : null;
        callGate.current.end();
        voiceIntentRef.current = null;
        liveRequestAbortRef.current?.abort();
        liveRequestAbortRef.current = null;
        const turn = chatTurnRef.current;
        if (turn) {
          chatTurnRef.current = null;
          turn.abort.abort();
          if (working.current === turn.work) { working.current = false; setPending(null); }
        }
        pendingAutoVoiceRef.current = false;
        liveConnectingRef.current = null;
        browserConversationRef.current?.stop(paused ? "paused" : "closed");
        browserConversationRef.current = null;
        speechRecRef.current?.abort?.();
        setSpeechActive(false);
        setVoicePaused(paused);
        setBrowserPhase(paused ? "paused" : "closed");
        if (!message) setVoiceFailed(false);
        window.GitmappDotAudio?.stopRinging?.();
        window.GitmappDotAudio?.stopSpeaking?.();
        window.GitmappDotAudio?.stopThinking?.();
        setCallRinging(false);
        const connection = voice.current;
        voice.current = null;
        closeVoice(connection);
        const liveSession = liveSessionRef.current;
        liveSession?.flushTranscripts?.();
        liveSessionRef.current = null;
        setLiveLevel(0);
        try { liveSession?.close?.(); } catch { }
        if (audio.current) audio.current.srcObject = null;
        setStatus("closed");
        setActiveVoiceProvider("");
        setActiveVoiceModel("");
        setConnectingVoiceProvider("");
        if (voiceSwitchTimerRef.current) { clearTimeout(voiceSwitchTimerRef.current); voiceSwitchTimerRef.current = null; }
        setVoiceFallback(null);
        setNotice("");
        setMuted(false);
        setUnlockAudio(false);
        if (message) {
          setVoiceFailed(true);
          setError(message);
          if (minimized) dispatchEvent(new CustomEvent("gm:toast", { detail: message }));
        } else if (wasCallRunning) {
          window.GitmappDotAudio?.cue?.(paused ? "pause" : "call-end");
        }
      }
      const updateVoiceQuota = value => { if (value) setSnapshot(previous => previous ? { ...previous, voiceQuota: value } : previous); };
      const currentVoiceIntent = (intent, ticket) => {
        if (!intent || voiceIntentRef.current !== intent || !callGate.current.valid(ticket) || lifetime.current?.signal.aborted) return false;
        if (getToken && intent.ownerToken !== getToken()) { stopVoice(); return false; }
        const nextScope = window.__gmConversation?.scope || "";
        const nextProvider = window.__gmConversation?.getContext?.().provider || "gitmapp";
        if (intent.scope !== nextScope || intent.context.provider !== nextProvider) {
          if (rebindVoiceScopeIfRetained(nextScope, nextProvider)) return true;
          stopVoice(); return false;
        }
        return true;
      };
      function startVoiceProvider(provider) {
        const intent = voiceIntentRef.current;
        if (!currentVoiceIntent(intent, callGate.current.token)) return;
        intent.attempted.add(provider);
        setConnectingVoiceProvider(provider);
        setActiveVoiceProvider("");
        setActiveVoiceModel("");
        if (provider === "gemini") void startGeminiVoice();
        else void startVoice();
      }
      function failVoiceAttempt(provider, failure, ticket) {
        const intent = voiceIntentRef.current;
        if (!currentVoiceIntent(intent, ticket) || failure?.name === "AbortError") return;
        const issue = voiceFailure(failure);
        updateVoiceQuota(failure?.voiceQuota);
        const nextProvider = issue.canFallback
          ? (intent.providers || []).find(p => !intent.attempted.has(p))
          : null;
        if (nextProvider) {
          intent.fallbackFrom = provider;
          voiceSwitchSeqRef.current += 1;
          const nextSeq = voiceSwitchSeqRef.current;
          setVoiceFallback({ from: provider, to: nextProvider, seq: nextSeq, fresh: true });
          if (voiceSwitchTimerRef.current) clearTimeout(voiceSwitchTimerRef.current);
          voiceSwitchTimerRef.current = setTimeout(() => {
            voiceSwitchTimerRef.current = null;
            setVoiceFallback(prev => prev && prev.seq === nextSeq ? { ...prev, fresh: false } : prev);
          }, 4500);
          window.GitmappDotAudio?.cue?.("provider-switch");
          setNotice(`${VOICE_PROVIDERS[provider]} bağlanamadı, ${VOICE_PROVIDERS[nextProvider]} deneniyor…`);
          startVoiceProvider(nextProvider);
          return;
        }
        onEvent?.("voice_error");
        stopVoice(issue.message);
        setVoiceIssue(issue);
      }
      const continueFromTool = () => {
        setCanvasOpen(false);
        requestAnimationFrame(() => composer.current?.focus({ preventScroll: true }));
      };
      const continueByText = () => {
        stopVoice(); setVoiceIssue(null); setError(""); setCanvasOpen(false);
        setLiveMode(false);
        requestAnimationFrame(() => composer.current?.focus({ preventScroll: true }));
      };
      const saveMessage = async (message, { finishOnClose = false, isCurrent = null, owner = voice.current?.intent } = {}) => {
        if (owner && getToken && owner.ownerToken !== getToken()) return;
        const savedContext = owner?.context || contextRef.current;
        const bridge = owner?.bridge || window.__gmConversation;
        if (!owner || owner.scope === (window.__gmConversation?.scope || "")) mergeMessages([message]);
        if (message.final && bridge?.scope && bridge.scope === savedContext.conversation) bridge.appendVoiceTurn?.({ role: message.role, content: message.text, id: message.id, at: message.at, channel: message.channel, model: owner?.model || "", scope: bridge.scope });
        if (message.final && (message.role === "user" || message.role === "assistant") && String(message.text || "").trim()) {
          try { window.dispatchEvent(new CustomEvent("gm:dot-voice-turn", { detail: { id: message.id, role: message.role, content: String(message.text).trim(), at: message.at || Date.now() } })); } catch {}
        }
        if (!endpoint) return;
        const controller = finishOnClose ? new AbortController() : null;
        const deadline = controller ? setTimeout(() => controller.abort(), 8000) : null;
        try { await request("POST", "/messages", { ...message, ...savedContext }, controller?.signal || lifetime.current?.signal); }
        catch (error) {
          if (!lifetime.current?.signal.aborted && (!owner || voiceIntentRef.current === owner) && (!isCurrent || isCurrent())) setError("Sohbet geçmişi kaydedilemedi. " + error.message);
        } finally { if (deadline !== null) clearTimeout(deadline); }
      };
      const persistTranscript = (connection, role, id, text) => {
        const intent = connection.intent, key = role + ":" + id, clean = String(text || "").trim().slice(0, 4000);
        if (!clean || intent.saved.has(key) || getToken && intent.ownerToken !== getToken()) return;
        intent.saved.add(key);
        const previous = latestMessages.current.find(item => item.id === id);
        const at = previous?.at || inputTimes.current.get(id) || Date.now();
        inputTimes.current.delete(id);
        void saveMessage({ id, role, channel: "voice", text: clean, at, final: true }, { owner: intent, finishOnClose: true });
      };
      useEffect(() => {
        const studioLive = window.__gmStudio || {};
        const payload = {
          view: activeView || liveScreen?.view || "ana",
          workspaceMode: isAdmin ? workspaceMode : "musteri",
          studioOpen: !!liveScreen?.studioOpen,
          title: liveScreen?.title || studioLive.baslik || "",
          hasDocument: !!(liveScreen?.hasDocument || studioLive.acikUygulama),
          busy: !!(liveScreen?.busy || studioLive.calisiyor),
          outputTab: studioLive.outputTab || "",
          repo: liveScreen?.repo || studioLive.repo || "",
          branch: liveScreen?.branch || studioLive.proje?.dal || "",
          project: project || "",
          chatOpen: !!chatOpen,
          role: isAdmin ? "admin" : "user",
          lastError: liveScreen?.lastError || ""
        };
        const key = JSON.stringify(payload);
        liveStateRef.current.payload = payload;
        liveStateRef.current.key = key;
        const activeVoice = !minimized && !muted && ["ready", "listening", "speaking"].includes(status);
        const conn = activeVoice ? voice.current : null;
        const hasRtc = !!(conn && conn.channel?.readyState === "open");
        const live = activeVoice ? liveSessionRef.current : null;
        if (live && key !== liveStateRef.current.sentKey &&
            live.sendContext?.("[Sistem ekran güncellemesi — yanıt vermeden bağlam olarak tut] " + key)) {
          liveStateRef.current.sentKey = key;
        }
        if (hasRtc && key !== lastVoiceScreenKey.current) {
          lastVoiceScreenKey.current = key;
          send(conn, {
            type: "conversation.item.create",
            item: {
              type: "message",
              role: "user",
              content: [{ type: "input_text", text: "[Sistem ekran güncellemesi — yanıt vermeden bağlam olarak tut] " + key }]
            }
          });
        }
      }, [liveScreen, status, minimized, muted, activeView, studio?.id, project, chatOpen, isAdmin, workspaceMode]);

      const runStudioTaskNow = (text, kind = "app", forceNew = false, template = "") => {
        const clean = String(text || "").trim();
        if (clean.length < 4 && !template) { setError("Görevi biraz daha net yaz."); return { error: "Görev çok kısa." }; }
        if (clean.startsWith("/")) { setError("Stüdyo isteğini düz metinle yaz."); return { error: "Düz metin kullan." }; }
        setError("");
        const cur = studioBridge.current();
        if (forceNew && window.__gmConversation?.busy) return { error: "Bu sohbette bir işlem sürüyor. Yeni görevi mevcut akışa ekle veya tamamlanmasını bekle." };
        const signal = lifetime.current?.signal;
        if (forceNew || !cur) {
          if (typeof studioBridge.startNew === "function") {
            retainVoiceAcrossTransition();
            const started = studioBridge.startNew({ prompt: clean, kind, template });
            if (!started?.ok || started.error) { const error=started?.error || "Stüdyo isteği alınamadı.";setError(error);return {error}; }
            setMinimized?.(true);
            setNotice(started.message || "İsteği Stüdyo’ya ilettim.");
            return { state: "gonderildi", mode: "new_project", message: started.message || "İsteği Stüdyo’ya ilettim." };
          }
        }
        retainVoiceAcrossTransition();
        setMinimized?.(true);
        setNotice("İstek Stüdyo akışına gönderildi.");
        studioBridge.run(cur?.id || null, clean, { kind }).then(result => {
          if (signal?.aborted) return;
          if (!result || result.ok===false || result.error) {
            const message=result?.error||result?.message||"Stüdyo işlemi tamamlanamadı. Akışı kontrol et.";
            setNotice("");setError(message);announce(message);return;
          }
          setNotice(result.message || "Stüdyo isteği alındı.");
          const update = { queued: "Stüdyo isteği sıraya eklendi.", waiting_connection: "Stüdyo bağlantı bekliyor.",
            waiting_approval: "Stüdyo akışında onay bekleniyor." };
          announce(update[result.status] || result.message || "Stüdyo isteği alındı.");
        }).catch(err => { if (!signal?.aborted) setError(err.message); });
        return { state: "gonderildi", mode: cur ? "active_studio" : "new_project", message: "Görev Stüdyo’da başlatıldı." };
      };

      const executePendingProposal = async () => {
        const p = proposalRef.current;
        if (!p || queueRef.current.length) return refreshQueue(true);
        if (p.kind === "reminder") {
          await approveReminder();
          return { state: "kaydedildi", message: "Hatırlatma kaydedildi." };
        }
        if (p.kind === "note") {
          await approveNote();
          return { state: "kaydedildi", message: "Not kaydedildi." };
        }
        if (p.kind === "mail_draft") {
          return { state: "onay_gerekli", message: "E-posta gönderimi güvenlik gereği ekrandaki 'Onayla ve Gönder' düğmesiyle onaylanır." };
        }
        if (p.kind === "publish") {
          window.dispatchEvent(new CustomEvent("gm:open-publish-drawer", { detail: { domain: p.domain || "" } }));
          setProposal(null);
          return { state: "onay_gerekli", message: "Canlıya yayın güvenlik gereği Yayın çekmecesindeki onay düğmesiyle tamamlanır." };
        }
        if (p.kind === "new_project" || !project) {
          const text = String(p.text || "").trim();
          setProposal(null);
          if (draft.trim() === text) setDraft("");
          return runStudioTaskNow(text, p.targetKind || "app", p.kind === "new_project", p.template || "");
        }
        await approve();
        return { state: "baslatildi", message: "Görev Kod Ajanı’na gönderildi." };
      };

      const triggerMobilePackageDownload = (bundle) => {
        if (!bundle || typeof document === "undefined") return false;
        try {
          const isIos = typeof navigator !== "undefined" && /iPhone|iPad|iPod/i.test(navigator.userAgent || "");
          const pkg = (isIos ? bundle?.packages?.ios : bundle?.packages?.android)
            || bundle?.packages?.android
            || bundle?.packages?.ios;
          if (!pkg?.downloadUrl) return false;
          const a = document.createElement("a");
          a.href = pkg.downloadUrl;
          if (pkg.filename) a.download = pkg.filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          return true;
        } catch {
          return false;
        }
      };

      const resolvePersonalAgentId = async (explicitId) => {
        const cleanId = typeof explicitId === "string" ? explicitId.trim() : "";
        if (cleanId) return cleanId;
        const st = await api("GET", "/api/dot-factory/state");
        return st?.agents?.[0]?.id || "";
      };

      const runPersonalAgentAutopilot = async (opts = {}) => {
        const goal = typeof opts.goal === "string" ? opts.goal.trim().slice(0, 500) : "";
        if (goal.length < 2) return { error: "Kişisel ajanın ne iş yapacağını kısaca tarif et." };
        try {
          const res = await api("POST", "/api/dot-factory/autopilot", {
            goal,
            name: typeof opts.name === "string" ? opts.name.trim().slice(0, 80) : "",
            role: typeof opts.role === "string" ? opts.role.trim().slice(0, 80) : "",
            templateId: typeof opts.templateId === "string" ? opts.templateId.trim() : "",
            surfaceTheme: typeof opts.surfaceTheme === "string" ? opts.surfaceTheme.trim() : ""
          });
          const agent = res?.agent || null;
          const bundle = res?.mobileBundle || null;
          let downloaded = false;
          if (opts.autoDownload && bundle) {
            downloaded = triggerMobilePackageDownload(bundle);
          }
          if (agent?.id) {
            window.dispatchEvent(new CustomEvent("gm:personal-agent-ready", {
              detail: { agent, mobileBundle: bundle, tab: "telefon" }
            }));
          }
          setNotice(`${agent?.name || "Kişisel ajan"} 7/24 bulut ve telefon uygulamasıyla hazır.`);
          return {
            state: "hazir",
            agentId: agent?.id || "",
            ad: agent?.name || "",
            arayuzSablonu: agent?.mobileUi?.templateId || bundle?.mobileUi?.templateId || "orb-ses",
            bulut: "7/24 aktif",
            pwaUrl: bundle?.pwaUrl || "",
            standaloneAppUrl: bundle?.standaloneAppUrl || bundle?.pwaUrl || "",
            androidApkUrl: bundle?.packages?.android?.downloadUrl || "",
            iosProfileUrl: bundle?.packages?.ios?.downloadUrl || "",
            adimlar: res?.stepsSummary || [],
            indirildi: downloaded
          };
        } catch (err) {
          return { error: err?.message || "Kişisel ajan kurulumu için önce hesabına giriş yap." };
        }
      };

      const evolvePersonalAgentUi = async (opts = {}) => {
        try {
          const agentId = await resolvePersonalAgentId(opts.agentId);
          if (!agentId) return { error: "Önce bir kişisel ajan oluşturmalısın." };
          const res = await api("PATCH", `/api/dot-factory/agents/${encodeURIComponent(agentId)}/mobile-ui`, {
            command: typeof opts.command === "string" ? opts.command.trim() : "",
            templateId: typeof opts.templateId === "string" ? opts.templateId.trim() : "",
            surfaceTheme: typeof opts.surfaceTheme === "string" ? opts.surfaceTheme.trim() : ""
          });
          window.dispatchEvent(new CustomEvent("gm:personal-agent-ready", {
            detail: { agent: res?.agent || { id: agentId }, tab: "telefon" }
          }));
          setNotice(res?.note || "Kişisel ajan telefon arayüzü güncellendi.");
          return {
            state: "guncellendi",
            agentId,
            arayuzSablonu: res?.mobileUi?.templateId || "",
            tema: res?.mobileUi?.surfaceTheme || "",
            not: res?.note || "Telefon arayüzü güncellendi."
          };
        } catch (err) {
          return { error: err?.message || "Telefon arayüzü güncellenemedi." };
        }
      };

      const packagePersonalAgentPhone = async (opts = {}) => {
        try {
          const agentId = await resolvePersonalAgentId(opts.agentId);
          if (!agentId) return { error: "Paketlenecek bir kişisel ajan bulunamadı." };
          const bundle = await api("GET", `/api/dot-factory/agents/${encodeURIComponent(agentId)}/mobile-bundle`);
          const shouldDownload = opts.autoDownload !== false;
          const downloaded = shouldDownload && bundle
            ? triggerMobilePackageDownload(bundle)
            : false;
          window.dispatchEvent(new CustomEvent("gm:personal-agent-ready", {
            detail: { agent: { id: agentId }, mobileBundle: bundle, tab: "telefon" }
          }));
          setNotice(downloaded
            ? "Telefona kurulabilir uygulama paketi (.apk / .mobileconfig) indirildi."
            : "Android APK, iPhone Profili ve QR kurulum bağlantısı hazır.");
          return {
            state: "paketlendi",
            agentId,
            pwaUrl: bundle?.pwaUrl || "",
            standaloneAppUrl: bundle?.standaloneAppUrl || bundle?.pwaUrl || "",
            androidApkUrl: bundle?.packages?.android?.downloadUrl || "",
            iosProfileUrl: bundle?.packages?.ios?.downloadUrl || "",
            manifestUrl: bundle?.manifestUrl || "",
            indirildi: downloaded,
            kurulumAdimlari: bundle?.installSteps || []
          };
        } catch (err) {
          return { error: err?.message || "Telefon paketi oluşturulamadı." };
        }
      };

      const matchFleet = (list, query) => {
        if (!query) return null;
        const exact = list.find(a => a.id.toLowerCase() === query);
        if (exact) return exact;
        const hits = list.filter(a => [a.name,a.assistantName].some(s=>s?.toLowerCase().includes(query)));
        return hits.length === 1 ? hits[0] : null;
      };
      async function callTool(item) {
        let args;
        try { args = JSON.parse(item.arguments || "{}"); } catch { return { error: "İstek okunamadı. Tekrar sor." }; }
        const isAuto = policyRef.current === "auto" || policyRef.current === "turbo";
        if (item.name === "baglantilari_goster") {
          const provider = ["github","google","hostinger","canva","openai"].includes(args.provider) ? args.provider : "list";
          showService(provider);
          return { state: "sohbette", message:"Bağlantı kartını açtım. Yetkilendirmeyi kullanıcı tamamlar." };
        }
        if (item.name === "onaylari_goster") return refreshQueue(true);
        if (item.name === "ekran_durumu") {
          const desc = studioBridge.describe ? studioBridge.describe() : { view: "ana", studioOpen: !!studioRef.current };
          const statePayload = liveStateRef.current?.payload || {};
          return {
            screen: desc,
            workspaceMode: isAdmin ? workspaceMode : "musteri",
            role: isAdmin ? "admin" : "user",
            view: statePayload.view || desc?.view || activeView || "ana",
            project: project || "",
            studio: studioRef.current ? { id: studioRef.current.id, title: studioRef.current.title, busy: !!studioRef.current.busy, hasDocument: !!studioRef.current.hasDocument } : null,
            policy: policyRef.current,
            pendingApprovals: queueRef.current.length,
            pendingProposal: proposalRef.current ? { kind: proposalRef.current.kind || "work", text: proposalRef.current.text || proposalRef.current.title } : null,
            codeWork: work.current ? { status: work.current.status, title: work.current.title, step: work.current.step, error: work.current.error || null } : null
          };
        }
        if (item.name === "yeni_proje_baslat") {
          const text = typeof args?.text === "string" ? args.text.trim().slice(0, 4000) : "";
          const check = assessVoiceStudioPrompt(text);
          if (!check.ok) return { state: "netlestir", error: check.reason };
          const kind = ["app", "site", "game"].includes(args?.kind) ? args.kind : "app";
          const template = typeof args?.template === "string" ? args.template.trim() : "";
          const inLiveVoice = !!(voice.current || liveSessionRef.current);
          if (isAuto && !inLiveVoice) {
            return runStudioTaskNow(check.text, kind, true, template);
          }
          setProposal({ id: crypto.randomUUID(), kind: "new_project", targetKind: kind, template, text: check.text });
          return {
            state: "onay_bekliyor",
            message: inLiveVoice
              ? "Yeni proje önerisi ekranda hazır. Kullanıcıya 1 cümleyle özetleyip 'Başlatayım mı?' diye sor; kullanıcı 'evet / başlat' dediğinde onayla_ve_baslat aracını çağır veya ekrandaki düğmeye bassın."
              : "Yeni proje önerisi ekranda hazır. Onay verirsen hemen Stüdyo’da başlatacağım."
          };
        }
        if (item.name === "studyo_oner") {
          const text = typeof args?.text === "string" ? args.text.trim().slice(0, 4000) : "";
          const check = assessVoiceStudioPrompt(text);
          if (!check.ok) return { state: "netlestir", error: check.reason };
          const inLiveVoice = !!(voice.current || liveSessionRef.current);
          if (isAuto && !inLiveVoice) {
            return runStudioTaskNow(check.text, "app", !studioBridge.current());
          }
          setProposal({ id: crypto.randomUUID(), kind: studioBridge.current() ? "work" : "new_project", targetKind: "app", text: check.text });
          return {
            state: "onay_bekliyor",
            message: inLiveVoice
              ? "Stüdyo görevi ekranda onay bekliyor. Kullanıcıya kısaca özetleyip onay iste; kullanıcı onaylayınca onayla_ve_baslat aracını çağır veya düğmeye bassın."
              : "Görev ekranda onay bekliyor. 'Onay verdim' diyebilir veya düğmeye basabilirsin."
          };
        }
        if (item.name === "studyo_ayar") {
          const act = String(args?.action || "");
          if (typeof studioBridge.configure === "function") {
            const res = await studioBridge.configure(act);
            if (res?.message) setNotice(res.message);
            return res || { state: "tamam", action: act };
          }
          return { error: "Bu Stüdyo kontrolü desteklenmiyor." };
        }
        if (item.name === "onayla_ve_baslat") {
          return await executePendingProposal();
        }
        if (item.name === "dal_durumu") {
          const desc = studioBridge.describe ? studioBridge.describe() : {};
          const appId = String(args?.appId || desc.appId || branchState.appId || branchState.data?.app?.id || "").trim();
          setCanvasTab("branches");
          setCanvasOpen(true);
          if (!appId) {
            return { state: "yok", message: "Aktif kayıtlı proje yok; proje kaydedilince çalışma dalı ve çekme isteği otomatik açılır." };
          }
          const d = await api("GET", "/api/dot/apps/" + encodeURIComponent(appId) + "/branches");
          setBranchState(s => ({ ...s, appId, data: d, busy: "", error: "" }));
          return {
            state: "ok",
            appId,
            source: d.source,
            defaultBranch: d.defaultBranch,
            currentBranch: desc.branch || d.defaultBranch,
            branches: (d.branches || []).map(b => ({ name: b.name, pr: b.pr ? { number: b.pr.number, state: b.pr.state } : null })),
            pulls: d.pulls || []
          };
        }
        if (item.name === "dal_ac") {
          const branch = typeof (args?.branch || args?.name) === "string" ? String(args.branch || args.name).trim() : "";
          const base = typeof (args?.base || args?.from) === "string" ? String(args.base || args.from).trim() : "";
          if (typeof studioBridge.createBranch !== "function") {
            return { error: "Dal oluşturma yalnız Stüdyo’da kullanılabilir." };
          }
          retainVoiceAcrossTransition();
          const res = await studioBridge.createBranch(branch, base);
          if (!res) return { error: "Yeni dal şu anda açılamadı." };
          setMinimized?.(true);
          const nextAppId = studioBridge.describe?.()?.appId || branchState.appId;
          if (nextAppId) void loadBranches(nextAppId);
          return { state: "acildi", branch: res.branch || branch, source: res.source || "gitmapp", message: "Yeni çalışma dalı açıldı: " + (res.branch || branch) };
        }
        if (item.name === "dal_degistir") {
          const branch = typeof (args?.branch || args?.name) === "string" ? String(args.branch || args.name).trim() : "";
          if (!branch) return { error: "Geçilecek dal adını belirt." };
          if (typeof studioBridge.switchBranch !== "function") {
            return { error: "Dal değiştirme yalnız Stüdyo’da kullanılabilir." };
          }
          retainVoiceAcrossTransition();
          const res = await studioBridge.switchBranch(branch);
          if (!res) return { error: "Dal değiştirilemedi." };
          setMinimized?.(true);
          const nextAppId = studioBridge.describe?.()?.appId || branchState.appId;
          if (nextAppId) void loadBranches(nextAppId);
          return { state: "degistirildi", branch: res.branch || branch, message: (res.branch || branch) + " dalına geçildi." };
        }
        if (item.name === "pr_ac") {
          const desc = studioBridge.describe ? studioBridge.describe() : {};
          const appId = String(args?.appId || desc.appId || branchState.appId || "").trim();
          const head = String(args?.head || args?.branch || desc.branch || "").trim();
          const base = String(args?.base || "main").trim() || "main";
          if (!appId || !head || head === base) {
            if (typeof studioBridge.openPr === "function" && desc.branch && desc.branch !== "main") {
              const r = await studioBridge.openPr();
              if (r?.number) return { state: r.updated ? "guncellendi" : "acildi", number: r.number, url: r.url || null, message: `PR #${r.number} hazır.` };
            }
            return { error: "Önce ana dal dışında bir çalışma dalında değişiklik yap." };
          }
          const src = branchState.data?.source || (desc.repo ? "github" : "gitmapp");
          const pr = await api("POST", "/api/apps/" + encodeURIComponent(appId) + "/git/pulls?source=" + encodeURIComponent(src), {
            repo: desc.repo || branchState.data?.app?.githubRepo || undefined,
            head,
            base,
            title: String(args?.title || desc.title || head).trim().slice(0, 200),
            body: String(args?.body || "Oti üzerinden açılan çekme isteği.").slice(0, 8000)
          });
          void loadBranches(appId);
          return { state: pr.updated ? "guncellendi" : "acildi", number: pr.number, url: pr.url || null, head, base, message: `PR #${pr.number} (${head} → ${base}) ${pr.updated ? "güncellendi" : "açıldı"}. Birleştirme onayı kullanıcıdadır.` };
        }
        if (item.name === "commit_hazirla") {
          const desc = studioBridge.describe ? studioBridge.describe() : {};
          const appId = String(args?.appId || desc.appId || branchState.appId || "").trim();
          const branch = String(args?.branch || desc.branch || "main").trim() || "main";
          const message = String(args?.message || "Geliştirme kaydı").trim().slice(0, 200);
          setProposal({ id: crypto.randomUUID(), kind: "commit", message, branch, appId });
          return { state: "onay_bekliyor", message: "Commit onay kartı açıldı; kullanıcı onayladığında kaydedilir." };
        }
        if (item.name === "pr_birlestir") {
          const desc = studioBridge.describe ? studioBridge.describe() : {};
          const appId = String(args?.appId || desc.appId || branchState.appId || "").trim();
          const number = Number.isSafeInteger(Number(args?.number)) && Number(args?.number) > 0 ? Number(args.number) : (desc.pr?.number || null);
          const branch = String(args?.branch || desc.branch || "").trim();
          const into = String(args?.into || "main").trim() || "main";
          setProposal({ id: crypto.randomUUID(), kind: "merge_pr", number, branch, into, appId });
          return { state: "onay_bekliyor", message: "PR birleştirme onay kartı açıldı; temiz önizleme sonrası kullanıcı onayıyla birleştirilir." };
        }
        if (item.name === "push_ve_yayinla") {
          const desc = studioBridge.describe ? studioBridge.describe() : {};
          const appId = String(args?.appId || desc.appId || branchState.appId || "").trim();
          const branch = String(args?.branch || desc.branch || "").trim();
          const domain = String(args?.domain || "").trim();
          const target = ["github", "live", "both"].includes(args?.target) ? args.target : (domain ? "live" : "github");
          setProposal({ id: crypto.randomUUID(), kind: "push_publish", target, branch, domain, appId });
          return { state: "onay_bekliyor", message: "Push ve yayın onay kartı açıldı; son onay sende." };
        }
        if (item.name === "ekran_ac") {
          const view = String(args?.view || "").trim();
          const label = String(args?.label || view + " açılıyor");
          const adminOnlyViews = new Set(["yonetim", "yonetim-komuta", "core", "filo", "portfoy", "siparisler", "kullanicilar", "yonetim-projeler", "odemeler", "eposta", "yapay-zeka", "maliyetler", "radar", "kesfet", "uretim-ajani", "beceri-avcisi", "ux", "github-ayar", "saha-merkez", "ayar", "plan", "musteri-avi", "yetenek", "kategori", "liste", "kuyruk"]);
          if (!isAdmin && adminOnlyViews.has(view)) {
            return { error: "Bu ekran yalnız yönetici modunda açılır." };
          }
          const inline = inlineView(view);
          if (inline) return inline;
          if (isAdmin && adminOnlyViews.has(view) && workspaceMode !== "admin") {
            try { onSwitchMode?.("admin"); } catch { }
          }
          if (view && window.GitmappDotBridge) {
            retainVoiceAcrossTransition();
            const shown = await window.GitmappDotBridge.runActions([{ type: "navigate", view, label }]);
            if (shown === false) return { error:"İstenen ekran öne alınamadı.", view };
            return { state: "acildi", view };
          }
          if (view) {
            retainVoiceAcrossTransition();
            location.hash = "#" + view;
            return { state: "acildi", view };
          }
          return { error: "Geçerli bir ekran adı belirt." };
        }
        if (item.name === "gorunum_ayarla") {
          const applied = {};
          if (args?.rightPanel === false) {
            setCanvasOpen(false); setTemplatesOpen(false); setRemindersOpen(false); setVerifyOpen(false); setMenu(null);
          }
          if (["light", "dark", "system"].includes(args?.theme)) {
            if (typeof onSwitchAppearance === "function") onSwitchAppearance(args.theme);
            else window.GitmappAppearance?.setPreference?.(args.theme);
            applied.theme = args.theme;
          }
          if (typeof args?.topMenu === "boolean") {
            onToggleTopMenu?.(args.topMenu);
            applied.topMenu = args.topMenu;
          }
          if (typeof args?.rightPanel === "boolean" && !(args.topMenu && args.rightPanel)) {
            onToggleRightPanel?.(args.rightPanel);
            applied.rightPanel = args.rightPanel;
          }
          if (multiVoice && typeof args?.docked === "boolean") {
            setDocked(args.docked);
            try { localStorage.setItem("gmDotDocked", args.docked ? "1" : "0"); } catch { }
            applied.docked = args.docked;
          }
          return { state: "guncellendi", ...applied };
        }
        if (item.name === "web_ara") {
          const q = String(args?.query || "").trim();
          const mode = ["all", "web", "images", "github"].includes(args?.mode) ? args.mode : "web";
          if (!q) return { error: "Aranacak bir konu, sahip/depo veya https:// adresi belirt." };
          window.dispatchEvent(new CustomEvent("gm:open-web-capture", { detail: { mode, query: q } }));
          if (mode === "web" || mode === "images") void runWebSearch(q);
          return { state: "araniyor", query: q, mode };
        }
        if (item.name === "github_arastir") {
          const repo = String(args?.repo || "").trim();
          const q = String(args?.query || "").trim();
          const filePath = String(args?.path || "").trim();
          if (!repo && !q) return { error: "Aranacak GitHub konusu veya sahip/depo belirt." };
          window.dispatchEvent(new CustomEvent("gm:open-web-capture", { detail: { mode: "github", repo, query: q, path: filePath } }));
          return { state: "araniyor", mode: "github", ...(repo ? { repo } : {}), ...(q ? { query: q } : {}) };
        }
        if (item.name === "gorsel_ara") {
          const q = String(args?.query || "").trim();
          if (!q) return { error: "Aranacak görsel konusunu belirt." };
          window.dispatchEvent(new CustomEvent("gm:open-web-capture", { detail: { mode: "images", query: q } }));
          void runWebSearch(q);
          return { state: "araniyor", mode: "images", query: q };
        }
        if (item.name === "yakala_ve_aktar") {
          const store = window.GitmappCaptureStore;
          const title = String(args?.title || "").trim();
          if (!title) return { error: "Yakalanacak öğe başlığı gerekli." };
          const savedItem = await store?.add?.({
            kind: args?.kind || (args?.repo ? "github_repo" : "web_result"),
            title,
            url: String(args?.url || "").trim(),
            repo: String(args?.repo || "").trim(),
            summary: String(args?.summary || "").trim(),
            sourceSurface: "oti"
          }, !!user?.id);
          if (args?.sendToStudio) {
            const prompt = store?.buildPrompt?.([savedItem || { title, summary: args?.summary || "" }], "app") || title;
            void runStudioTaskNow(prompt, "app", !studioBridge.current());
            return { state: "studyo_baslatildi", title };
          }
          window.dispatchEvent(new CustomEvent("gm:open-web-capture", { detail: { mode: "tray" } }));
          return { state: "yakalandi", title, count: store?.list?.().length || 1 };
        }
        if (item.name === "yakalananlari_oku") {
          const items = window.GitmappCaptureStore?.summary?.() || [];
          return { count: items.length, items };
        }
        if (item.name === "kod_oner" && project && isAdmin) {
          const text = typeof args?.text === "string" ? args.text.trim().slice(0, 4000) : "";
          if (text.length < 8) return { error: "Görevi daha ayrıntılı netleştir." };
          setProposal({ id: crypto.randomUUID(), kind: "work", text });
          return { state: "onay_bekliyor", message: "Kod Ajanı görevi onay bekliyor. 'Onay verdim' diyebilir veya düğmeye basabilirsin." };
        }
        if (item.name === "kod_durumu" && project) {
          const result = await request("GET", "/work" + query(project));
          setWork(result);
          return { state: labels[result.status] || "Henüz iş yok", step: result.step || "", error: result.error || null,
            queued: result.queued?.status === "queued",
            questions: (result.questions || []).map(question => question.question).slice(0, 3) };
        }
        if (item.name === "studyo_durumu") {
          const curStudio = studioRef.current;
          const live = curStudio ? studioBridge.live?.(curStudio.id) : null;
          const desc = studioBridge.describe ? studioBridge.describe() : null;
          return { state: studioBridge.status(curStudio?.id), busy: !!live?.busy, lastRun: live?.lastRun || null, recent: live?.recent || [], screen: desc };
        }
        if (item.name === "studyo_yeniden_dene") {
          const curStudio = studioRef.current;
          if (!curStudio) return { error: "Açık bir Stüdyo oturumu yok." };
          const live = studioBridge.live?.(curStudio.id);
          if (live?.busy) return { state: "Stüdyo zaten çalışıyor" };
          if (!retryAllowed(live?.lastRun)) return { error: live?.lastRun?.status === "error" ? "Bu hata yeniden denemeyle çözülmez: " + (live.lastRun.error || "") : "Yeniden denenecek başarısız bir iş yok." };
          void retryStudio("Sesli istekle");
          return { state: "yeniden_deneniyor" };
        }
        if (item.name === "oneriyi_onayla") {
          const pendingItem = proposalRef.current;
          if (!pendingItem || queueRef.current.length) return refreshQueue(true);
          if (pendingItem.kind === "mail_draft") return { state: "insan_onayi_gerekli", message: "E-posta gönderimi için ekrandaki 'Onayla ve Gönder' düğmesine dokunmalısın." };
          approveCurrent(pendingItem);
          return { state: "onaylandi", kind: pendingItem.kind || "work" };
        }
        if (item.name === "hatirlatma_ekle") {
          const result = await request("POST", "/reminders", { ...context, id: item.call_id, title: args?.title, at: args?.at });
          setRemindersOpen(true);
          load().catch(() => {});
          return { state: "kaydedildi", title: result.title, at: date.format(result.due) };
        }
        if (item.name === "mail_kutusu_getir") {
          const folder = String(args?.klasor || "ozet");
          const qStr = args?.arama ? "&q=" + encodeURIComponent(args.arama) : "";
          const data = await request("GET", "/mail/inbox?folder=" + encodeURIComponent(folder) + qStr);
          stageApi?.openStage("mail", { action: "yenile" });
          return {
            brifing: data.briefing,
            ozet: data.summary,
            postalar: (data.messages || []).slice(0, 8).map(m => ({ id: m.id, gonderen: m.from, konu: m.subject, kategori: m.category, ozet: m.summary || m.snippet, okunmadi: m.unread }))
          };
        }
        if (item.name === "mail_oku") {
          const data = await request("GET", "/mail/messages/" + encodeURIComponent(String(args?.id || "")));
          stageApi?.openStage("mail", { focusId: data.message.id });
          return { id: data.message.id, gonderen: data.message.from, konu: data.message.subject, kategori: data.message.category, ozet: data.message.summary, icerik: String(data.message.body || "").slice(0, 1800) };
        }
        if (item.name === "mail_yanit_taslagi") {
          const created = await request("POST", "/mail/drafts", {
            to: args?.alici, subject: args?.konu, body: args?.icerik, replyToId: args?.yanitlanan_id || ""
          });
          setProposal({ kind: "mail_draft", id: created.draft.id, to: created.draft.to, subject: created.draft.subject, body: created.draft.body });
          stageApi?.openStage("mail", { draftPrefill: created.draft });
          return { state: "onay_bekliyor", id: created.draft.id, message: "E-posta taslağı ekranda onay bekliyor." };
        }
        if (item.name === "not_kaydet") {
          const created = await request("POST", "/notes", { title: args?.baslik, body: args?.icerik, tags: args?.etiketler || "" });
          stageApi?.openStage("notlar", { action: "yenile" });
          return { state: "kaydedildi", id: created.note.id, baslik: created.note.title };
        }
        if (item.name === "notlari_getir") {
          const qs = args?.arama ? "?q=" + encodeURIComponent(args.arama) : "";
          const data = await request("GET", "/notes" + qs);
          const list = data?.notes || data?.items || [];
          stageApi?.openStage("notlar");
          return { toplam: list.length, notlar: list.slice(0, 8).map(n => ({ id: n.id, baslik: n.title, icerik: n.body.slice(0, 200), etiketler: n.tags })) };
        }
        if (item.name === "uygulama_envanteri") {
          const scope = String(args?.kapsam || "all");
          const data = await request("GET", "/inventory?scope=" + encodeURIComponent(scope));
          stageApi?.openStage(scope === "mail" ? "mail" : scope === "all" ? "ozet" : "envanter", { action: "yenile" });
          return {
            sayilar: { ...data.counts, sablonKatalogu: (stageApi?.templateCount || 0) + (data.counts?.templateSources || 0) },
            projeler: (data.projects?.items || []).slice(0, 6).map(p => ({ ad: p.title, tur: p.kind, yayinda: p.published })),
            prlar: (data.work?.prs || []).slice(0, 6).map(pr => ({ no: pr.number, baslik: pr.title, durum: pr.status })),
            baglantilar: (data.connectors || []).map(c => ({ ad: c.name, bagli: c.connected }))
          };
        }
        if (item.name === "sahne_goster") {
          const view = String(args?.gorunum || "ozet");
          stageApi?.openStage(view, { focusId: args?.odak_id || "", action: args?.komut || "", topic: args?.baslik || "" });
          return { state: "acildi", gorunum: view, komut: args?.komut || "" };
        }
        if (item.name === "bildirim_islem") {
          const id = String(args?.bildirim_id || stageApi?.activeNotice?.id || "");
          const act = String(args?.islem || "dismissed");
          if (id) await stageApi?.dismissNotice({ id }, act);
          return { state: "tamamlandi", bildirim_id: id, islem: act };
        }
        if (item.name === "uzamsal_pencere_ac") {
          const winId = String(args?.pencere || "").trim();
          if (winId === "mcp") return inlineView("baglantilar");
          if (winId === "factory") return refreshQueue(true);
          const focus = !!args?.odakla;
          if (!["mail", "stage", "factory", "design", "skills", "mcp", "code", "preview"].includes(winId)) {
            return { error: "Geçerli bir 3B pencere adı belirt (mail, stage, factory, design, skills, mcp, code, preview)." };
          }
          if (window.GitmappDotBridge) {
            await window.GitmappDotBridge.runActions([{ type: "open_spatial_window", window: winId, focus, label: winId + " 3B penceresi açılıyor" }]);
          } else {
            window.dispatchEvent(new CustomEvent("gm:dot-spatial-window", { detail: { id: winId, focus } }));
          }
          return { state: "acildi", pencere: winId, odakla: focus };
        }
        if (item.name === "gorsel_uret_nb3") {
          const prompt = typeof args?.prompt === "string" ? args.prompt.trim().slice(0, 1000) : "";
          if (prompt.length < 3) return { error: "Üretilecek görseli en az 3 karakterle tarif et." };
          const nb3 = {
            prompt,
            model: args?.model || "auto",
            aspect: args?.aspect || "16:9",
            style: args?.style || "spatial",
            background: args?.transparent ? "TRANSPARENT" : "AUTO",
            resolution: args?.resolution || "2K",
            task: args?.task || "GENERATE"
          };
          if (window.GitmappDotBridge) {
            await window.GitmappDotBridge.runActions([{ type: "generate_visual", ...nb3, label: "Nano Banana 3 görseli hazırlanıyor" }]);
          } else {
            window.dispatchEvent(new CustomEvent("gm:dot-nb3-generate", { detail: nb3 }));
          }
          return { state: "baslatildi", model: nb3.model, resolution: nb3.resolution, background: nb3.background };
        }
        if (item.name === "uzamsal_duzen") {
          const layout = ["orbit", "wide", "split"].includes(args?.layout) ? args.layout : "wide";
          const winId = typeof args?.pencere === "string" ? args.pencere.trim() : "";
          if (window.GitmappDotBridge) {
            await window.GitmappDotBridge.runActions([{ type: "set_spatial_layout", layout, ...(winId ? { window: winId } : {}), label: "3B sahne düzeni değiştiriliyor" }]);
          } else {
            window.dispatchEvent(new CustomEvent("gm:dot-spatial-layout", { detail: { layout, window: winId } }));
          }
          return { state: "guncellendi", layout, pencere: winId || null };
        }
        if (item.name === "depo_sec") {
          const rawTarget = String(args?.repo || "").trim();
          const mrCur = window.GitmappMultiRepo?.store?.getState?.() || mrState;
          const match = (mrCur?.repos || []).find(r => r.repo.toLowerCase() === rawTarget.toLowerCase() || (r.title && r.title.toLowerCase() === rawTarget.toLowerCase()) || r.repo.toLowerCase().endsWith("/" + rawTarget.toLowerCase()));
          const targetRepo = match?.repo || rawTarget;
          if (!targetRepo) return { error: "Geçerli bir depo adı belirt." };
          await window.GitmappMultiRepo?.store?.setActiveRepo?.(targetRepo, { branch: match?.branch || "main", api, user });
          if (match?.appId) setProject?.(match.appId);
          return { state: "degistirildi", repo: targetRepo, reason: args?.reason || "", message: `Aktif çalışılan depo ${targetRepo} olarak değiştirildi.` };
        }
        if (item.name === "sla_tara") {
          const res = await request("POST", "/ops-scan", {});
          if (res?.summary) setNotice(res.summary);
          if ((res?.alerts || []).length > 0) {
            window.dispatchEvent(new CustomEvent("gm:dot-spatial-window", { detail: { id: "stage", focus: false } }));
          }
          return {
            ozet: res?.summary || "SLA taraması tamamlandı.",
            uyariSayisi: (res?.alerts || []).length,
            yeniBildirim: res?.emittedCount || 0,
            sayilar: res?.counts || {}
          };
        }
        if (item.name === "kisisel_ajan_otopilot_kur") {
          return await runPersonalAgentAutopilot(args || {});
        }
        if (item.name === "kisisel_ajan_arayuz_gelistir") {
          return await evolvePersonalAgentUi(args || {});
        }
        if (item.name === "kisisel_ajan_paketle_ve_indir") {
          return await packagePersonalAgentPhone(args || {});
        }
        if (item.name === "sunucu_ajanlari_listele") {
          if (!isGit) return { error: "Bu araç yalnızca Yönetim modunda kullanılabilir." };
          const overview = await api("GET", "/api/admin/command-center/overview").catch(() => null);
          const list = Array.isArray(overview?.fleetAgents) ? overview.fleetAgents : [];
          return {
            seciliAjan: activeFleetAgentRef.current || null,
            sunucular: list.map(a => ({
              id: a.id,
              ad: a.name,
              asistan: a.assistantName || "",
              cevrimici: !!a.online,
              kopruHazir: !!a.hasBridgeUrl,
              acikBulgu: a.counts?.open || 0
            }))
          };
        }
        if (item.name === "sunucu_ajani_sec") {
          if (!isGit) return { error: "Bu araç yalnızca Yönetim modunda kullanılabilir." };
          const qAgent = String(args?.agentId || "").trim().toLowerCase();
          const overview = await api("GET", "/api/admin/command-center/overview").catch(() => null);
          const list = Array.isArray(overview?.fleetAgents) ? overview.fleetAgents : [];
          const hit = matchFleet(list, qAgent);
          if (!hit) return { error: "Sunucu ajanı bulunamadı.", mevcut: list.map(a => `${a.name} (${a.assistantName || a.id})`) };
          const label = hit.name + (hit.assistantName ? " · " + hit.assistantName : "");
          activeFleetAgentRef.current = hit.id;
          setActiveFleetAgent(hit.id);
          setActiveFleetAgentName(label);
          try { window.__gmSelectedFleetAgent = { id: hit.id, name: label }; } catch {}
          window.dispatchEvent(new CustomEvent("gm:admin-fleet-select", { detail: { agentId: hit.id, agentName: label } }));
          return { state: "secildi", agentId: hit.id, ad: hit.name, asistan: hit.assistantName || "", cevrimici: !!hit.online };
        }
        if (item.name === "sunucu_ajanina_sor") {
          if (!isGit) return { error: "Bu araç yalnızca Yönetim modunda kullanılabilir." };
          let targetId = String(args?.agentId || activeFleetAgentRef.current || "").trim();
          if (!targetId || /ecza|oti/i.test(targetId)) {
            const overview = await api("GET", "/api/admin/command-center/overview").catch(() => null);
            const list = Array.isArray(overview?.fleetAgents) ? overview.fleetAgents : [];
            const qAgent = targetId.toLowerCase();
            const hit = matchFleet(list, qAgent);
            if (!hit) return { error:"Tek bir sunucu seç. Hedef doğrulanamadı." };
            if (hit) targetId = hit.id;
          }
          if (!targetId) return { error: "Önce sunucu seçin veya EczaB2B · Oti köprüsünü kurun." };
          const res = await api("POST", `/api/admin/fleet/agents/${encodeURIComponent(targetId)}/chat`, {
            text: String(args?.message || "").trim(),
            channel: "voice"
          });
          const label = (res?.agent?.name || targetId) + (res?.agent?.assistantName ? " · " + res.agent.assistantName : "");
          activeFleetAgentRef.current = targetId;
          setActiveFleetAgent(targetId);
          setActiveFleetAgentName(label);
          try { window.__gmSelectedFleetAgent = { id: targetId, name: label }; } catch {}
          window.dispatchEvent(new CustomEvent("gm:admin-fleet-select", { detail: { agentId: targetId, agentName: label } }));
          const card = await showOrder(res?.orderProposal, targetId);
          if (res?.output) {
            setOutput(res.output);
            try { window.__gmLastAdminOutput = res.output; } catch {}
            window.dispatchEvent(new CustomEvent("gm:admin-command-output", { detail: res.output }));
          }
          return {
            mod: res?.mode || "telemetri_kuyruk",
            yanit: res?.replyMessage?.text || "Mesaj sunucu ajanına iletildi.",
            ciktiBaslik: res?.output?.title || null,
            onayBekleyenEmir: card || null
          };
        }
        if (item.name === "sunucu_ajanina_emir_ver") {
          if (!isGit) return { error: "Bu araç yalnızca Yönetim modunda kullanılabilir." };
          const targetId = String(args?.agentId || activeFleetAgentRef.current || "").trim();
          if (!targetId) return { error: "Emir verilecek sunucu ajanı seçili değil." };
          const actName = String(args?.action || "custom").trim();
          const safeOps = new Set(["scan", "auto_on", "auto_off"]);
          const res = await api("POST", `/api/admin/fleet/agents/${encodeURIComponent(targetId)}/orders`, {
            op: safeOps.has(actName) ? actName : "",
            title: String(args?.reason || actName).slice(0, 120),
            commandText: String(args?.reason || actName).slice(0, 1000)
          });
          window.dispatchEvent(new CustomEvent("gm:admin-fleet-refresh"));
          const card = await showOrder(res?.order, targetId);
          if (card?.error) return card;
          return {
            durum: res?.order?.status || "olusturuldu",
            onayGerekli: !!card,
            emirId: res?.order?.id || "",
            sonuc: res?.order?.result_text || ""
          };
        }
        if (item.name === "yonetim_cikti_goster") {
          if (!isGit) return { error: "Bu araç yalnızca Yönetim modunda kullanılabilir." };
          const res = await api("POST", "/api/admin/command-center/output", {
            kind: args?.kind || "report",
            fleetAgentId: args?.agentId || activeFleetAgentRef.current || "",
            topic: String(args?.summary || args?.title || "").slice(0, 200)
          });
          const out = {
            ...(res?.output || {}),
            ...(args?.title ? { title: String(args.title).slice(0, 120) } : {}),
            ...(args?.summary ? { subtitle: String(args.summary).slice(0, 220) } : {})
          };
          setOutput(out);
          try { window.__gmLastAdminOutput = out; } catch {}
          window.dispatchEvent(new CustomEvent("gm:admin-command-output", { detail: out }));
          return { state: "gosterildi", kind: out.kind || "report", baslik: out.title || "Çıktı" };
        }
        return { error: "Bu işlem bu oturumda kullanılamıyor." };
      }
      async function onVoiceEvent(connection, message) {
        if (voice.current !== connection || !currentVoiceIntent(connection.intent, connection.ticket)) return;
        let event;
        try { event = JSON.parse(message.data); } catch { return; }
        if (event.type === "error") {
          connection.responding = false;
          if (event.error?.code !== "conversation_already_has_active_response") setError("Oti ses isteğini tamamlayamadı. Tekrar konuşmayı dene.");
        }
        if (event.type === "input_audio_buffer.speech_started") {
          connection.listening = true;
          inputTimes.current.set(event.item_id, Date.now());
          setStatus("listening");
        }
        if (event.type === "input_audio_buffer.speech_stopped") {
          connection.listening = false;
          setStatus("ready");
        }
        if (event.type === "output_audio_buffer.started") {
          connection.playing = true;
          setStatus("speaking");
        }
        if (["output_audio_buffer.stopped", "output_audio_buffer.cleared"].includes(event.type)) {
          connection.playing = false;
          if (!connection.listening) setStatus("ready");
          if (event.type === "output_audio_buffer.stopped") flushAnnouncement(connection);
        }
        if (event.type === "response.created") connection.responding = true;
        if (event.type === "conversation.item.input_audio_transcription.completed" && event.item_id) persistTranscript(connection, "user", event.item_id, event.transcript);
        if (event.type === "conversation.item.input_audio_transcription.failed") inputTimes.current.delete(event.item_id);
        if (event.type === "response.output_audio_transcript.delta" && event.item_id && !connection.intent.saved.has("assistant:" + event.item_id)) {
          const text = ((connection.output.get(event.item_id) || "") + (event.delta || "")).slice(0, 4000);
          connection.output.set(event.item_id, text);
          const previous = latestMessages.current.find(item => item.id === event.item_id);
          mergeMessages([{ id: event.item_id, role: "assistant", channel: "voice", text, at: previous?.at || Date.now(), final: false }]);
        }
        if (event.type === "response.output_audio_transcript.done" && event.item_id) {
          connection.output.delete(event.item_id);
          if (event.transcript?.trim()) persistTranscript(connection, "assistant", event.item_id, event.transcript);
          else { latestMessages.current = latestMessages.current.filter(item => item.id !== event.item_id || item.final); setMessages(latestMessages.current); }
        }
        if (event.type !== "response.done") return;
        connection.responding = false;
        if (event.response?.status === "completed") {
          const tools = (event.response.output || []).filter(item => item.type === "function_call" && item.call_id && !connection.calls.has(item.call_id));
          if (tools.length) {
            connection.pendingTools++;
            try {
              for (const item of tools) {
                if (voice.current !== connection || connection.calls.has(item.call_id)) continue;
                connection.calls.add(item.call_id);
                let result;
                try { result = await callTool(item); } catch (error) { result = { error: error.message }; }
                send(connection, { type: "conversation.item.create",
                  item: { type: "function_call_output", call_id: item.call_id, output: JSON.stringify(result) } });
              }
            } finally { connection.pendingTools--; }
            if (voice.current === connection) respond(connection);
          }
        }
        if (voice.current === connection) {
          if (connection.pendingResponse && !connection.responding && !connection.listening) respond(connection);
          else flushAnnouncement(connection);
        }
      }

      async function startGeminiVoice({ resumptionHandle = "" } = {}) {
        if (voice.current || liveSessionRef.current || liveConnectingRef.current !== null || browserConversationRef.current?.active || !geminiVoiceAvailable) return;
        const ticket = callGate.current.token, intent = voiceIntentRef.current;
        if (!currentVoiceIntent(intent, ticket)) return;
        liveConnectingRef.current = ticket;
        setConnectingVoiceProvider("gemini");
        setActiveVoiceProvider("");
        setActiveVoiceModel("");
        try {
          window.dispatchEvent(new CustomEvent("gm:voice-stop-all", { detail: { source: "dotPanel" } }));
          window.GitmappDotAudio?.stopSpeaking?.();
        } catch { }
        inputTimes.current.clear();
        setError("");
        setStatus("connecting");
        let currentSession = null;
        let reconnectingForGoAway = false;
        const handleTranscriptPreview = (role, text, id) => {
          if (liveSessionRef.current !== currentSession || !currentVoiceIntent(intent, ticket)) return;
          const clean = String(text || "").trim().slice(0, 4000);
          if (!clean || !id || intent.saved.has(role + ":" + id)) return;
          const at = inputTimes.current.get(id) || Date.now();
          if (!inputTimes.current.has(id)) inputTimes.current.set(id, at);
          mergeMessages([{ id, role, channel: "voice", text: clean, at, final: false }]);
        };
        const handleGeminiFailure = failure => {
          if (reconnectingForGoAway) return;
          if (liveSessionRef.current !== currentSession && liveConnectingRef.current !== ticket) return;
          if (liveSessionRef.current === currentSession) liveSessionRef.current = null;
          if (liveConnectingRef.current === ticket) liveConnectingRef.current = null;
          setCallRinging(false);
          window.GitmappDotAudio?.stopRinging?.();
          setLiveLevel(0);
          const errorObj = failure && typeof failure === "object" && "message" in failure
            ? failure
            : new Error(String(failure || "Ses bağlantısı kurulamadı."));
          failVoiceAttempt("gemini", errorObj, ticket);
        };
        try {
          currentSession = window.GitmappGeminiLive.createSession({
            resumptionHandle: resumptionHandle || resumptionHandleRef.current || "",
            muted: !!intent.muted,
            outputMuted: !!window.GitmappDotAudio?.isMuted?.(),
            history: () => (intent.bridge?.scope === intent.scope ? sharedMessages(intent.bridge) : latestMessages.current)
              .filter(message => message.final).slice(-20),
            connect: async ({ signal, resumptionHandle: handle }) => {
              const desc = studioBridge.describe ? studioBridge.describe() : null;
              const shared = intent.bridge?.getContext?.() || {};
              const result = await request("POST", "/live-token", {
                ...intent.context,
                voiceSessionId: intent.id,
                renewalId: crypto.randomUUID(),
                orchestrate: true,
                policy: policyRef.current,
                screen: shared.screen || desc?.view || activeView || "ana",
                liveScreen: shared.liveScreen || desc,
                studioState: shared.studioState || studioBridge.live?.(studioRef.current?.id),
                workspaceRepos: (window.GitmappMultiRepo?.store?.getState?.() || mrState)?.repos || [],
                workspaceProjectId: window.__gmChats?.project?.projectId || "",
                workspaceMode: isAdmin ? workspaceMode : "musteri",
                pendingProposal: !!proposalRef.current,
                lastError: desc?.lastError || "",
                fleetAgentId: isGit ? activeFleetAgentRef.current : undefined,
                recentActivity: window.__gmActivityLog?.list?.(20) || [],
                resumptionHandle: handle || undefined,
                zone: Intl.DateTimeFormat().resolvedOptions().timeZone
              }, signal);
              if (result?.provider !== "gemini-live") throw Object.assign(new Error("Ses bağlantısı beklenmeyen bir yanıt verdi."), { code: "voice_provider_invalid_response", scope: "provider", status: 502 });
              updateVoiceQuota(result.voiceQuota);
              intent.model = result.model;
              if (!intent.bridge?.scope && Array.isArray(result.history)) mergeMessages(result.history.map(message => ({ ...message, final: true })));
              return result;
            },
            onState: nextState => {
              if (liveSessionRef.current !== currentSession || !currentVoiceIntent(intent, ticket)) return;
              if (["connecting", "ready", "listening", "speaking"].includes(nextState)) setStatus(nextState);
            },
            onLevel: level => {
              if (liveSessionRef.current === currentSession && currentVoiceIntent(intent, ticket)) setLiveLevel(level);
            },
            onInputTranscript: (text, id) => handleTranscriptPreview("user", text, id),
            onInputTranscriptFinal: (text, id) => {
              if (currentVoiceIntent(intent, ticket)) persistTranscript({ intent }, "user", id, text);
            },
            onOutputTranscript: (text, id) => handleTranscriptPreview("assistant", text, id),
            onOutputTranscriptFinal: (text, id) => {
              if (currentVoiceIntent(intent, ticket)) persistTranscript({ intent }, "assistant", id, text);
            },
            onToolCall: async item => {
              if (!currentVoiceIntent(intent, ticket)) return { error: "Oturum kapandı." };
              const callId = String(item?.call_id || "");
              if (callId && intent.calls.has(callId)) return { state: "tekrar_atlandi" };
              if (callId) intent.calls.add(callId);
              return await callTool(item);
            },
            onResumptionHandle: handle => {
              if (liveSessionRef.current === currentSession && typeof handle === "string") resumptionHandleRef.current = handle;
            },
            onGoAway: () => {
              if (liveSessionRef.current !== currentSession || !currentVoiceIntent(intent, ticket)) return;
              const savedHandle = resumptionHandleRef.current;
              if (!savedHandle) return;
              reconnectingForGoAway = true;
              const oldSession = currentSession;
              liveSessionRef.current = null;
              if (liveConnectingRef.current === ticket) liveConnectingRef.current = null;
              try { oldSession?.close?.(); } catch { }
              setNotice("Ses bağlantısı kesintisiz yenileniyor…");
              callGate.current.schedule(() => {
                if (!lifetime.current?.signal.aborted && currentVoiceIntent(intent, ticket) && !liveSessionRef.current) {
                  void startGeminiVoice({ resumptionHandle: savedHandle });
                }
              }, 200, ticket);
            },
            onPlaybackBlocked: () => {
              if (liveSessionRef.current === currentSession) setUnlockAudio(true);
            },
            onError: failure => {
              handleGeminiFailure(failure);
            },
            onClose: error => {
              if (error) {
                handleGeminiFailure(error);
                return;
              }
              if (liveSessionRef.current === currentSession) liveSessionRef.current = null;
              if (liveConnectingRef.current === ticket) liveConnectingRef.current = null;
            }
          });
          liveSessionRef.current = currentSession;
          await currentSession.ready;
          if (liveSessionRef.current !== currentSession || !currentVoiceIntent(intent, ticket)) {
            try { currentSession.close(); } catch { }
            return;
          }
          if (liveConnectingRef.current === ticket) liveConnectingRef.current = null;
          setMuted(!!intent.muted);
          setStatus("ready");
          setVoiceFailed(false);
          setActiveVoiceProvider("gemini");
          setActiveVoiceModel(currentSession.model || intent.model || "gemini-4-live");
          setConnectingVoiceProvider("");
          setNotice("");
          setVoiceIssue(null);
          setCallRinging(false);
          window.GitmappDotAudio?.stopRinging?.();
          window.GitmappDotAudio?.cue?.("call-connected");
          const replayHistory = (intent.bridge?.scope === intent.scope ? sharedMessages(intent.bridge) : latestMessages.current).filter(message => message.final).slice(-20);
          if (!resumptionHandle && callGreetedRef.current !== intent.id && !replayHistory.length) {
            callGreetedRef.current = intent.id;
            const greetText = window.GitmappDotAudio?.timeGreeting?.() || "Merhaba, ben Oti. Bugün ne yapıyoruz?";
            currentSession.greet?.("Sesli arama yeni bağlandı. Kullanıcıyı sıcak ve doğal Türkçe ile tam olarak şu şekilde karşıla ve başka hiçbir araç çağırmadan cevabını bekle: " + greetText);
          }
          onEvent?.("connected");
        } catch (error) {
          if (currentSession && liveSessionRef.current === currentSession) {
            try { currentSession.close(); } catch { }
          }
          handleGeminiFailure(error);
        }
      }

      async function startVoice() {
        if (voice.current || liveSessionRef.current || liveConnectingRef.current !== null || browserConversationRef.current?.active || !voiceAvailable) return;
        const ticket = callGate.current.token, intent = voiceIntentRef.current;
        if (!currentVoiceIntent(intent, ticket)) return;
        setConnectingVoiceProvider("openai");
        setActiveVoiceProvider("");
        setActiveVoiceModel("");
        try {
          window.dispatchEvent(new CustomEvent("gm:voice-stop-all", { detail: { source: "dotPanel" } }));
          window.GitmappDotAudio?.stopSpeaking?.();
        } catch { }
        const connection = { abort: new AbortController(), intent, ticket, output: new Map(), calls: intent.calls, responding: false, pendingResponse: false, listening: false, pendingTools: 0 };
        connection.flush = () => {
          for (const [id, text] of connection.output) persistTranscript(connection, "assistant", id, text);
          connection.output.clear();
        };
        voice.current = connection;
        const failConnection = failure => {
          if (voice.current !== connection) return;
          voice.current = null;
          setCallRinging(false);
          window.GitmappDotAudio?.stopRinging?.();
          closeVoice(connection);
          if (audio.current) audio.current.srcObject = null;
          failVoiceAttempt("openai", failure, ticket);
        };
        inputTimes.current.clear();
        setError("");
        setStatus("connecting");
        try {
          connection.timeout = setTimeout(() => failConnection(Object.assign(new Error("Mikrofon zamanında açılamadı. İznini kontrol edip Başlat ile yeniden dene."), { name: "MicrophoneTimeoutError", code: "microphone_timeout" })), 18000);
          const microphone = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
          if (voice.current !== connection || !currentVoiceIntent(intent, ticket)) {
            for (const track of microphone.getTracks()) { try { track.stop(); } catch { } }
            return closeVoice(connection);
          }
          connection.stream = microphone;
          const peer = connection.peer = new RTCPeerConnection();
          peer.ontrack = event => {
            if (voice.current !== connection) return;
            connection.outputStream = event.streams[0] || new MediaStream([event.track]);
            const output = audio.current;
            if (!output) return;
            output.srcObject = connection.outputStream;
            output.muted = !!window.GitmappDotAudio?.isMuted?.();
            output.play().catch(() => { if (voice.current === connection) setUnlockAudio(true); });
          };
          for (const track of connection.stream.getAudioTracks()) {
            track.enabled = false;
            track.onended = () => failConnection(Object.assign(new Error("Mikrofon bağlantısı kesildi. Yeniden başlatabilirsin."), { name: "MicrophoneError" }));
            peer.addTrack(track, connection.stream);
          }
          const channel = connection.channel = peer.createDataChannel("oai-events");
          channel.onmessage = event => { void onVoiceEvent(connection, event); };
          const retryRealtimeVoice = fallbackMessage => {
            if (voice.current !== connection) return;
            if (voiceReconnectRef.current < 1 && currentVoiceIntent(intent, ticket)) {
              voiceReconnectRef.current += 1;
              voice.current = null;
              closeVoice(connection);
              if (audio.current) audio.current.srcObject = null;
              setStatus("connecting");
              setActiveVoiceProvider("");
              setActiveVoiceModel("");
              setConnectingVoiceProvider("openai");
              setNotice("Ses bağlantısı yenileniyor…");
              callGate.current.schedule(() => {
                if (!lifetime.current?.signal.aborted && !voice.current) void startVoice();
              }, 1200, ticket);
              return;
            }
            failConnection(new Error(fallbackMessage));
          };
          channel.onopen = () => {
            if (voice.current !== connection || !currentVoiceIntent(intent, ticket)) return;
            clearTimeout(connection.timeout);
            const replayHistory = (intent.bridge?.scope === intent.scope ? sharedMessages(intent.bridge) : latestMessages.current).filter(message => message.final).slice(-20);
            for (const { role, text } of replayHistory) {
              send(connection, { type: "conversation.item.create", item: {
                type: "message", role, content: [{ type: role === "assistant" ? "output_text" : "input_text", text }]
              } });
            }
            connection.stream.getAudioTracks().forEach(track => { track.enabled = !intent.muted; });
            setMuted(!!intent.muted);
            setStatus("ready");
            setVoiceFailed(false);
            setActiveVoiceProvider("openai");
            setActiveVoiceModel(connection.model || "");
            setConnectingVoiceProvider("");
            setNotice("");
            setVoiceIssue(null);
            setCallRinging(false);
            window.GitmappDotAudio?.stopRinging?.();
            window.GitmappDotAudio?.cue?.("call-connected");
            if (callGreetedRef.current !== intent.id && !replayHistory.length) {
              callGreetedRef.current = intent.id;
              const greetText = window.GitmappDotAudio?.timeGreeting?.() || "Merhaba, ben Oti. Bugün ne yapıyoruz?";
              send(connection, {
                type: "response.create",
                response: {
                  modalities: ["audio", "text"],
                  instructions: "Sesli arama yeni bağlandı. Kullanıcıyı sıcak ve doğal Türkçe ile tam olarak şu şekilde karşıla ve başka hiçbir araç çağırmadan cevabını bekle: " + greetText
                }
              });
            }
            onEvent?.("connected");
          };
          channel.onclose = () => {
            retryRealtimeVoice("Ses bağlantısı kapandı. Yeniden bağlanabilirsin.");
          };
          peer.onconnectionstatechange = () => {
            if (voice.current !== connection) return;
            clearTimeout(connection.disconnected);
            if (peer.connectionState === "failed") retryRealtimeVoice("Ses bağlantısı koptu. Tekrar dene.");
            else if (peer.connectionState === "disconnected") connection.disconnected = setTimeout(() => retryRealtimeVoice("Ses bağlantısı kesildi. Yeniden başlatabilirsin."), 5000);
          };
          clearTimeout(connection.timeout);
          connection.timeout = setTimeout(() => {
            failConnection(new Error("Ses bağlantısı zamanında açılamadı. Tekrar dene."));
          }, 18000);
          const offer = await peer.createOffer();
          await peer.setLocalDescription(offer);
          const desc = studioBridge.describe ? studioBridge.describe() : null;
          if (!currentVoiceIntent(intent, ticket) || voice.current !== connection) return closeVoice(connection);
          const shared = intent.bridge?.getContext?.() || {};
          const result = await request("POST", "/voice", {
            ...intent.context,
            voiceSessionId: intent.id,
            renewalId: crypto.randomUUID(),
            orchestrate: true,
            policy: policyRef.current,
            screen: shared.screen || desc?.view || activeView || "ana",
            liveScreen: shared.liveScreen || desc, studioState: shared.studioState || studioBridge.live?.(studioRef.current?.id),
            workspaceRepos: (window.GitmappMultiRepo?.store?.getState?.() || mrState)?.repos || [],
            workspaceProjectId: window.__gmChats?.project?.projectId || "",
            workspaceMode: isAdmin ? workspaceMode : "musteri", pendingProposal: !!proposalRef.current,
            lastError: desc?.lastError || "", fleetAgentId: isGit ? activeFleetAgentRef.current : undefined,
            recentActivity: window.__gmActivityLog?.list?.(20) || [],
            sdp: peer.localDescription?.sdp || offer.sdp,
            zone: Intl.DateTimeFormat().resolvedOptions().timeZone
          }, connection.abort.signal);
          if (voice.current === connection && currentVoiceIntent(intent, ticket)) {
            if (result.provider !== "openai-realtime") throw new Error("Geçersiz ses sağlayıcısı yanıtı.");
            updateVoiceQuota(result.voiceQuota);
            connection.intent.model = result.model;
            if (!intent.bridge?.scope && Array.isArray(result.history)) mergeMessages(result.history.map(message => ({ ...message, final: true })));
            connection.model = typeof result.model === "string" ? result.model.slice(0, 120) : "";
            await peer.setRemoteDescription({ type: "answer", sdp: result.sdp });
          }
        } catch (error) {
          if (voice.current !== connection) return;
          const message = ["NotAllowedError", "PermissionDeniedError"].includes(error.name)
            ? "Tarayıcıdan mikrofon izni verip tekrar dene."
            : error.name === "NotFoundError" ? "Mikrofon bulunamadı. Mikrofon bağla veya yaz."
            : error.status ? error.message : "Ses bağlantısı açılamadı. Tekrar dene veya yaz.";
          failConnection(Object.assign(new Error(message), { name: error.name, status: error.status, code: error.code,
            scope: error.scope, retryable: error.retryable, voiceQuota: error.voiceQuota, retryAfter: error.retryAfter }));
        }
      }
      const toggleMute = () => {
        const next = !muted;
        if (voiceIntentRef.current) voiceIntentRef.current.muted = next;
        voice.current?.stream?.getAudioTracks().forEach(track => { track.enabled = !next; });
        liveSessionRef.current?.setMuted?.(next);
        setMuted(next);
        window.GitmappDotAudio?.cue?.(next ? "mute" : "unmute");
      };
      async function action(kind, fn) {
        if (working.current) return;
        const actionOwner = {};
        working.current = actionOwner;
        setPending(kind);
        setError("");
        setNotice("");
        try { await fn(); }
        catch (error) { if (working.current === actionOwner && !lifetime.current?.signal.aborted && error?.name !== "AbortError") setError(error.message); }
        finally {
          if (working.current === actionOwner) {
            working.current = false;
            if (!lifetime.current?.signal.aborted) setPending(null);
          }
        }
      }
      const loadNotes = async () => {
        if (!notesEndpoint) {
          let localItems = [];
          try { localItems = JSON.parse(localStorage.getItem("gm.dot.guestNotes") || "[]"); } catch { localItems = []; }
          setNotesState(s => ({ ...s, loading: false, items: Array.isArray(localItems) ? localItems : [], error: "" }));
          return;
        }
        setNotesState(s => ({ ...s, loading: true, error: "" }));
        try {
          const res = await api("GET", notesEndpoint, undefined, lifetime.current?.signal);
          setNotesState(s => ({ ...s, loading: false, items: res?.items || res?.notes || [], error: "" }));
        } catch (err) {
          setNotesState(s => ({ ...s, loading: false, error: err?.message || "Notlar yüklenemedi." }));
        }
      };

      const saveNoteItem = async (noteTitle, noteBody, refKind = "canvas", refId = "") => {
        const titleTxt = String(noteTitle || "").trim();
        const bodyTxt = String(noteBody || "").trim();
        if (!titleTxt && !bodyTxt) return false;
        setNotesState(s => ({ ...s, saving: true, error: "" }));
        try {
          if (!notesEndpoint) {
            const localItem = { id: "gn_" + Date.now().toString(36), title: titleTxt || bodyTxt.slice(0, 60), body: bodyTxt || titleTxt, tags: [refKind], created: Date.now() };
            let prev = [];
            try { prev = JSON.parse(localStorage.getItem("gm.dot.guestNotes") || "[]"); } catch { prev = []; }
            const next = [localItem, ...(Array.isArray(prev) ? prev : [])].slice(0, 40);
            try { localStorage.setItem("gm.dot.guestNotes", JSON.stringify(next)); } catch { }
            setNotesState(s => ({ ...s, saving: false, items: next, title: "", body: "" }));
            setNotice("Not tarayıcıda kaydedildi. Hesabına giriş yaptığında buluta da kaydedilir.");
            return true;
          }
          await api("POST", notesEndpoint, { title: titleTxt || bodyTxt.slice(0, 60), body: bodyTxt || titleTxt, tags: [refKind], refKind, refId });
          setNotesState(s => ({ ...s, saving: false, title: "", body: "" }));
          setNotice("Not kaydedildi.");
          await loadNotes();
          return true;
        } catch (err) {
          setNotesState(s => ({ ...s, saving: false, error: err?.message || "Not kaydedilemedi." }));
          return false;
        }
      };

      const deleteNoteItem = async id => {
        if (!id) return;
        try {
          if (!notesEndpoint) {
            let prev = [];
            try { prev = JSON.parse(localStorage.getItem("gm.dot.guestNotes") || "[]"); } catch { prev = []; }
            const next = (Array.isArray(prev) ? prev : []).filter(n => n.id !== id);
            try { localStorage.setItem("gm.dot.guestNotes", JSON.stringify(next)); } catch { }
            setNotesState(s => ({ ...s, items: next }));
            return;
          }
          await api("DELETE", notesEndpoint + "/" + encodeURIComponent(id));
          await loadNotes();
        } catch (err) {
          setNotesState(s => ({ ...s, error: err?.message || "Not silinemedi." }));
        }
      };

      const screenshotInput = useRef(null);
      const webRequest = useRef(0), webFrame = useRef(null), webTransfer = useRef(null);
      const address = value => window.GitmappStudioWeb?.publicAddress(value) || "";
      const [pickImages, setPickImages] = useState(true);
      const [transferring, setTransferring] = useState(false);
      const resetWeb = { previewHtml:"", selectedUrl:"", liveMeta:null, error:"", blank:false, image:null, images:[], loading:true };
      const cancelTransfer = () => {
        webTransfer.current?.abort();
        webTransfer.current = null;
        setTransferring(false);
      };
      useEffect(() => () => { webRequest.current++; webTransfer.current?.abort(); }, []);
      const previewWebUrl = async targetUrl => {
        const cleanUrl = address(targetUrl);
        if (!cleanUrl) return;
        cancelTransfer();
        const ticket = ++webRequest.current;
        setWebState(s => ({ ...s, ...resetWeb, selectedUrl:cleanUrl }));
        try {
          const exp = await api("POST", "/api/explorer/live", { url:cleanUrl, device:matchMedia("(max-width:600px)").matches ? "mobile" : "desktop" }, lifetime.current?.signal);
          if (ticket !== webRequest.current) return;
          const page = exp?.page ?? exp;
          if (typeof page?.html !== "string" || !page.html.trim()) throw new Error("Site önizlemeye içerik göndermedi.");
          window.GitmappDotAudio?.cue?.("preview");
          setWebState(s => ({ ...s, loading:false, selectedUrl:address(page.finalUrl) || cleanUrl, previewHtml:page.html,
            liveMeta:{ title:page.title, summary:page.description || page.summary } }));
        } catch (err) {
          if (ticket !== webRequest.current) return;
          setWebState(s => ({ ...s, loading:false, error:err.message || "Sayfa önizlenemedi." }));
        }
      };
      const configurePicker = () => webFrame.current?.contentWindow?.postMessage({ gm:"explorer-cmd", cmd:"workshop-mode", on:pickImages }, "*");
      useEffect(() => { configurePicker(); }, [pickImages]);
      useEffect(() => {
        const receive = event => {
          const d = event.data;
          if (!webFrame.current || event.source !== webFrame.current.contentWindow || d?.gm !== "explorer" || !webState.previewHtml) return;
          if (d.type === "nav" && address(d.url)) { void previewWebUrl(d.url); return; }
          if (address(d.url) !== webState.selectedUrl) return;
          if (d.type === "ready") configurePicker();
          if (d.type === "runtime-status" && ["ready","error","blank"].includes(d.status))
            setWebState(s => ({ ...s, blank:d.status !== "ready" }));
          if (d.type === "workshop-image" && pickImages && !webTransfer.current) {
            const url = address(d.imageUrl);
            setWebState(s => ({ ...s, image:url ? { url, title:String(d.label || "Web görseli").slice(0,80) } : null,
              error:url ? "" : "Bu görselin açık adresi yok. Atölye’ye ekran görüntüsü yükleyebilirsin." }));
          }
        };
        addEventListener("message", receive);
        return () => removeEventListener("message", receive);
      }, [webState.previewHtml, webState.selectedUrl, pickImages]);

      async function downloadToWorkshop(localFile = null) {
        const image = webState.image;
        if ((!localFile && !address(image?.url)) || webTransfer.current) return;
        const task = new AbortController();
        webTransfer.current = task;
        setTransferring(true);
        setWebState(s => ({ ...s, error:"" }));
        try {
          let file = localFile;
          if (!file) {
            const result = await api("POST","/api/explorer/reference-image",{ url:image.url },task.signal);
            if (!/^data:image\/(jpeg|png|webp|gif);base64,/.test(result?.data || "")) throw new Error("Görsel alınamadı.");
            const blob = await (await fetch(result.data, { signal:task.signal })).blob();
            if (task.signal.aborted) return;
            file = new File([blob], image.title || "Web görseli", { type:blob.type });
          }
          if (file.size > 12000000 || !/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw new Error("12 MB altında JPG, PNG, GIF veya WebP seç.");
          if (await studioBridge.importWebImage(file, task.signal) && !task.signal.aborted) {
            onEvent?.("web-workshop");
            setMinimized(true);
          }
        } catch (err) {
          if (!task.signal.aborted) setWebState(s => ({ ...s, error:err.message || "Görsel alınamadı. Ekran görüntüsü yükleyebilirsin." }));
        } finally { if (webTransfer.current === task) cancelTransfer(); }
      }

      const runWebSearch = async (rawQuery, explicitUrl = "") => {
        const qTxt = String(rawQuery ?? webState.query ?? "").trim();
        const urlOverride = address(explicitUrl || qTxt);
        if (!qTxt && !urlOverride) return;
        setCanvasTab("web");
        setCanvasOpen(true);
        setMobilePane("canvas");
        cancelTransfer();
        const ticket = ++webRequest.current;
        setWebState(s => ({ ...s, ...resetWeb, query:qTxt || urlOverride, searched:qTxt||urlOverride, results:[] }));
        try {
          const intent = window.GitmappStudioWeb?.detectIntent(qTxt);
          const imageQuery = urlOverride ? /\.(png|jpe?g|webp|gif)(?:[?#]|$)/i.test(urlOverride)
            : intent?.kind === "images" || window.GitmappStudioWeb?.isImageSearchQuery(qTxt);
          if (urlOverride && !imageQuery) return previewWebUrl(urlOverride);
          const res = urlOverride ? {images:[{url:urlOverride,title:"Web görseli"}]}
            : await api("POST", "/api/research/web", { query:qTxt, type:imageQuery ? "images" : "web" }, lifetime.current?.signal);
          if (ticket !== webRequest.current) return;
          const results = window.GitmappStudioWeb.normalizeResearch({ ...res, query:qTxt });
          if (results?.images?.length) {
            setWebState(s => ({ ...s, loading:false, images:results.images, image:results.images[0] }));
            return;
          }
          const sources = results?.sources || [];
          setWebState(s => ({ ...s, results:sources, loading:!!sources.length,
            error:sources.length ? "" : results?.error || "Sonuç bulunamadı. Başka bir arama dene." }));
          if (sources.length) await previewWebUrl(sources[0].url);
        } catch (err) {
          if (ticket === webRequest.current) setWebState(s => ({ ...s, loading:false, error:err.message || "Canlı web araması yapılamadı." }));
        }
      };


      const formatMergeConflicts = (mp, fallbackBranch = "") => {
        const conflictBranch = String(mp?.conflict || fallbackBranch || "").trim();
        const raw = Array.isArray(mp?.conflicts) ? mp.conflicts : [];
        const items = raw.map((c, idx) => {
          if (typeof c === "string") {
            return { id: "c-" + idx, label: c, line: null, ours: "", theirs: "", reason: "" };
          }
          if (c && typeof c === "object") {
            const lineNum = Number(c.line);
            const hasLine = Number.isFinite(lineNum) && lineNum > 0;
            const label = hasLine
              ? `Satır ${lineNum}`
              : String(c.path || c.file || c.branch || c.reason || `Bölge ${idx + 1}`).trim();
            return {
              id: "c-" + idx,
              label,
              line: hasLine ? lineNum : null,
              ours: String(c.ours || "").trim(),
              theirs: String(c.theirs || "").trim(),
              reason: String(c.reason || "").trim()
            };
          }
          return { id: "c-" + idx, label: `Bölge ${idx + 1}`, line: null, ours: "", theirs: "", reason: "" };
        });
        const count = items.length;
        const lineLabels = items.map(i => i.label).filter(Boolean).slice(0, 5).join(", ");
        const summary = count > 0
          ? `${conflictBranch ? `${conflictBranch} dalında ` : ""}${count} bölgede çakışma var${lineLabels ? ` (${lineLabels})` : ""}`
          : `${conflictBranch || "Seçili dal"} ile hedef dal arasında çakışma var`;
        return { conflictBranch, items, count, lineLabels, summary };
      };

      const loadBranches = async (appIdOverride = "", sourceOverride = "", opts = {}) => {
        const appList = snapshot?.myApps?.length ? snapshot.myApps : (Array.isArray(myApps) ? myApps : []);
        const targetId = appIdOverride || branchState.appId || studio?.appId || appList[0]?.id || "";
        const src = sourceOverride || branchState.source || "auto";
        const keepPreview = !!opts?.keepPreview && targetId === branchState.appId;
        const selectBranch = typeof opts?.selectBranch === "string" ? opts.selectBranch.trim() : "";
        if (!endpoint) {
          setBranchState(s => ({ ...s, loading: false, data: null, mergePreview: null, confirmMerge: false, error: "Proje dallarını görmek için giriş yap." }));
          return;
        }
        if (!targetId) {
          setBranchState(s => ({ ...s, loading: false, data: null, mergePreview: null, confirmMerge: false, error: "Henüz kayıtlı uygulama yok. Önce Stüdyo’da bir çalışma oluştur." }));
          return;
        }
        setBranchState(s => ({
          ...s,
          appId: targetId,
          source: src,
          loading: true,
          error: "",
          success: "",
          ...(keepPreview ? {} : { mergePreview: null, confirmMerge: false })
        }));
        try {
          const qs = src !== "auto" ? "?source=" + encodeURIComponent(src) : "";
          const data = await request("GET", "/apps/" + encodeURIComponent(targetId) + "/branches" + qs);
          const available = data?.branches || [];
          const hasSelectBranch = !!selectBranch && available.some(b => b.name === selectBranch);
          const aheadPreselect = available.filter(b => !b.isDefault && (b.ahead || 0) > 0).slice(0, 3).map(b => b.name);
          setBranchState(s => {
            const keptSelected = keepPreview ? s.selected.filter(n => available.some(b => b.name === n)) : [];
            const nextSelected = hasSelectBranch
              ? [selectBranch]
              : keptSelected.length
                ? keptSelected
                : (aheadPreselect.length ? aheadPreselect : s.selected.filter(n => available.some(b => b.name === n)));
            return {
              ...s,
              appId: targetId,
              loading: false,
              data,
              selected: nextSelected,
              prTitle: nextSelected.length ? "Oti önerisi: " + nextSelected.join(" + ") : "",
              prBody: nextSelected.length ? "Oti üzerinden incelenip seçilen çalışma dallarının birleşim isteği." : ""
            };
          });
        } catch (err) {
          setBranchState(s => ({ ...s, loading: false, error: err?.message || "Dallar okunamadı." }));
        }
      };

      const previewBranchesMerge = async (namesOverride = null, intoOverride = null) => {
        const data = branchState.data;
        const appId = branchState.appId || data?.app?.id;
        const sel = Array.isArray(namesOverride) ? namesOverride : branchState.selected;
        if (!appId || !data || !sel.length) return;
        const defaultBranch = data.defaultBranch || "main";
        const targetInto = intoOverride || defaultBranch;
        const isSync = targetInto !== defaultBranch;
        const src = data.source || "gitmapp";
        const repoQs = src === "github" && data.app?.githubRepo ? "&repo=" + encodeURIComponent(data.app.githubRepo) : "";
        setBranchState(s => ({ ...s, busy: "preview", error: "", success: "" }));
        try {
          const mp = await api("GET", "/api/apps/" + encodeURIComponent(appId) + "/git/merge-preview?branches=" + encodeURIComponent(sel.join(",")) + "&into=" + encodeURIComponent(targetInto) + "&source=" + encodeURIComponent(src) + repoQs);
          setBranchState(s => ({ ...s, busy: "", mergePreview: { ...mp, fromBranches: sel, into: targetInto, isSync }, confirmMerge: false }));
          window.GitmappDotAudio?.cue?.("preview");
        } catch (err) {
          setBranchState(s => ({ ...s, busy: "", error: err?.message || "Birleşim önizlemesi alınamadı." }));
        }
      };

      const createBranchPr = async () => {
        const data = branchState.data;
        const appId = branchState.appId || data?.app?.id;
        const sel = branchState.selected;
        if (!appId || !data || !sel.length) return;
        const src = data.source || (data.app?.githubRepo ? "github" : "gitmapp");
        setBranchState(s => ({ ...s, prCreating: true, error: "", success: "" }));
        try {
          let pr;
          if (sel.length === 1 || src === "gitmapp") {
            pr = await api("POST", "/api/apps/" + encodeURIComponent(appId) + "/git/pulls?source=" + encodeURIComponent(src), {
              repo: data.app?.githubRepo || undefined,
              head: sel[0],
              base: data.defaultBranch || "main",
              title: branchState.prTitle || sel[0],
              body: branchState.prBody || "Oti üzerinden açılan çekme isteği."
            });
          } else {
            const heads = { ...(branchState.mergePreview?.heads || {}) };
            for (const b of data.branches || []) {
              if (b?.name && b?.head && !heads[b.name]) heads[b.name] = b.head;
            }
            if (!heads[data.defaultBranch || "main"]) {
              const mainB = (data.branches || []).find(b => b.isDefault);
              if (mainB?.head) heads[data.defaultBranch || "main"] = mainB.head;
            }
            pr = await api("POST", "/api/apps/" + encodeURIComponent(appId) + "/git/together", {
              source: "github",
              repo: data.app?.githubRepo,
              branches: sel.slice(0, 5),
              into: data.defaultBranch || "main",
              heads
            });
          }
          setBranchState(s => ({ ...s, prCreating: false, success: pr?.number ? `PR #${pr.number} ${pr.updated ? "güncellendi" : "açıldı"}` : (pr?.url ? `PR açıldı` : "PR oluşturuldu.") }));
          await loadBranches(appId);
        } catch (err) {
          setBranchState(s => ({ ...s, prCreating: false, error: err?.message || "PR açılamadı. Önce birleşimi önizleyip depo iznini kontrol et." }));
        }
      };

      const confirmBranchMerge = async () => {
        const data = branchState.data;
        const appId = branchState.appId || data?.app?.id;
        const mp = branchState.mergePreview;
        const defaultBranch = data?.defaultBranch || "main";
        const isSync = !!mp?.isSync;
        const targetBranch = isSync ? (mp?.into || branchState.selected[0]) : branchState.selected[0];
        if (!appId || !data || !targetBranch) return;
        if (mp?.ok === false || (mp?.conflicts || []).length > 0) {
          setBranchState(s => ({ ...s, confirmMerge: false, error: "Çakışma çözülmeden birleştirme yapılamaz." }));
          return;
        }
        setBranchState(s => ({ ...s, merging: true, error: "", success: "" }));
        try {
          if (isSync) {
            if (data.source !== "gitmapp") {
              throw new Error("GitHub dalını güncellemek için GitHub üzerinden senkronize et veya Oti’den yardım iste.");
            }
            const mainObj = (data.branches || []).find(b => b.isDefault || b.name === defaultBranch);
            const targetObj = (data.branches || []).find(b => b.name === targetBranch);
            await api("POST", "/api/apps/" + encodeURIComponent(appId) + "/git/merge?source=gitmapp", {
              from: defaultBranch,
              into: targetBranch,
              head: mainObj?.head,
              intoHead: targetObj?.head
            });
            setBranchState(s => ({ ...s, merging: false, confirmMerge: false, mergePreview: null, success: `${targetBranch} dalı ${defaultBranch} ile güncellendi.` }));
            window.dispatchEvent(new Event("gm:open-devs-refresh"));
            await loadBranches(appId);
            void load();
            return;
          }
          if (data.source === "gitmapp") {
            const openPr = (data.pulls || []).find(p => p.head === targetBranch && p.state === "open");
            if (openPr) {
              await api("POST", "/api/apps/" + encodeURIComponent(appId) + "/git/pulls/" + openPr.number + "/merge?source=gitmapp", {});
              setBranchState(s => ({ ...s, merging: false, confirmMerge: false, mergePreview: null, success: `PR #${openPr.number} (${targetBranch} → ${defaultBranch}) onaylı olarak birleştirildi.` }));
            } else {
              const brObj = (data.branches || []).find(b => b.name === targetBranch);
              const mainObj = (data.branches || []).find(b => b.isDefault);
              await api("POST", "/api/apps/" + encodeURIComponent(appId) + "/git/merge?source=gitmapp", {
                from: targetBranch,
                into: defaultBranch,
                head: brObj?.head,
                intoHead: mainObj?.head
              });
              setBranchState(s => ({ ...s, merging: false, confirmMerge: false, mergePreview: null, success: `${targetBranch} onaylı olarak ${defaultBranch} dalına birleştirildi.` }));
            }
            window.dispatchEvent(new Event("gm:open-devs-refresh"));
            await loadBranches(appId);
            void load();
          } else {
            const openPr = (data.pulls || []).find(p => p.head === targetBranch && p.state === "open");
            if (!openPr) throw new Error("GitHub dalları önce PR açılarak birleştirilir.");
            await api("POST", "/api/apps/" + encodeURIComponent(appId) + "/git/pulls/" + openPr.number + "/merge?source=github", { repo: data.app?.githubRepo });
            setBranchState(s => ({ ...s, merging: false, confirmMerge: false, mergePreview: null, success: `PR #${openPr.number} onaylı olarak birleştirildi.` }));
            window.dispatchEvent(new Event("gm:open-devs-refresh"));
            await loadBranches(appId);
            void load();
          }
        } catch (err) {
          setBranchState(s => ({ ...s, merging: false, confirmMerge: false, error: err?.message || "Birleştirme tamamlanamadı." }));
        }
      };

      function startSelectedVoice(preference = voicePreference, opts = {}) {
        const openStage = opts?.openStage !== false;
        window.GitmappDotAudio?.unlock?.();
        try { window.dispatchEvent(new CustomEvent("gm:wake-pause-now")); } catch { }
        if (callGate.current.active || speechActive || status !== "closed") { stopVoice(); return; }
        const choice = geminiVoiceEnabled ? "gemini" : "openai";
        const pausedIntent = voicePaused && pausedVoiceIntentRef.current;
        const resumeIntent = pausedIntent && pausedIntent.scope === (window.__gmConversation?.scope || "") && pausedIntent.context.provider === contextRef.current.provider && (!getToken || pausedIntent.ownerToken === getToken()) ? pausedIntent : null;
        if (cloudVoiceBlocked && !resumeIntent) {
          const message = "Bugünkü bulut sesli görüşme sınırına ulaştın. Yazarak devam edebilirsin.";
          stopVoice(message); setVoiceIssue({ kind: "quota", message, voiceQuota });
          return;
        }
        const providers = [];
        if (geminiVoiceEnabled) providers.push("gemini");
        if (openaiVoiceEnabled) providers.push("openai");
        if (!providers.length) {
          const message = "Oti ses bağlantısı hazır değil. Biraz sonra yeniden dene ya da yazarak devam et.";
          stopVoice(message); setVoiceIssue({ kind: "unavailable", message });
          return;
        }
        setVoicePaused(false); setVoiceFailed(false); setError(""); setVoiceIssue(null); setNotice("");
        if (voiceSwitchTimerRef.current) { clearTimeout(voiceSwitchTimerRef.current); voiceSwitchTimerRef.current = null; }
        setVoiceFallback(null);
        voiceReconnectRef.current = 0;
        resumptionHandleRef.current = "";
        voiceIntentRef.current = { id: resumeIntent?.id || crypto.randomUUID(), ownerToken: getToken?.(), preference: choice, providers, attempted: new Set(),
          scope: contextRef.current.conversation, context: { ...contextRef.current }, bridge: window.__gmConversation,
          calls: resumeIntent?.calls || new Set(), saved: resumeIntent?.saved || new Set(), muted: !!resumeIntent?.muted };
        pausedVoiceIntentRef.current = null;
        callGate.current.begin();
        if (openStage) setLiveMode(true);
        if (!resumeIntent) {
          setCallRinging(true);
          window.GitmappDotAudio?.startRinging?.();
        }
        window.GitmappDotAudio?.cue?.(resumeIntent ? "resume" : "call-start");
        try { window.dispatchEvent(new CustomEvent("gm:voice-stop-all", { detail: { source: "dotPanel" } })); } catch { }
        startVoiceProvider(providers[0]);
      }
      const handleMicClick = () => startSelectedVoice();
      const startDockedVoice = () => startSelectedVoice(voicePreference, { openStage: false });
      const pauseCall = () => stopVoice("", true);
      const toggleCallMic = () => {
        if (!browserConversationRef.current) { toggleMute(); return; }
        if (working.current || window.GitmappDotAudio?.getState?.().speaking) return;
        const next = !muted;
        setMuted(next);
        window.GitmappDotAudio?.cue?.(next ? "mute" : "unmute");
        if (next) browserConversationRef.current.pause();
        else browserConversationRef.current.start();
      };
      const resumeAudio = async () => {
        window.GitmappDotAudio?.unlock?.();
        try {
          const ok = liveSessionRef.current ? await liveSessionRef.current.resumeAudio?.() : await audio.current?.play().then(() => true);
          if (ok) { setUnlockAudio(false); setError(""); }
          else setError("Ses hâlâ kapalı. Görüşmeyi bitirip yeniden başlatabilirsin.");
        } catch { setError("Ses açılamadı. Başlat ile yeniden deneyebilirsin."); }
      };

      const toggleAutoSpeak = () => {
        window.GitmappDotAudio?.unlock?.();
        const nextMuted = !audioState.muted;
        if (nextMuted) {
          window.GitmappDotAudio?.cue?.("mute");
          window.GitmappDotAudio?.setMuted?.(true);
        } else {
          window.GitmappDotAudio?.setMuted?.(false);
          window.GitmappDotAudio?.cue?.("unmute");
        }
        if (audio.current) audio.current.muted = nextMuted;
        setNotice(nextMuted ? "Oti sesi susturuldu." : `${assistantName} sesi açıldı.`);
      };
      liveActionHandlersRef.current = {
        toggleMute: toggleCallMic,
        toggleSpeaker: toggleAutoSpeak,
        togglePause: () => { if (callGate.current.active || speechActive || status !== "closed") pauseCall(); else startDockedVoice(); },
        stopVoice,
        handleMicClick,
        muted
      };

      // A typed request never bypasses the account, project or approval controls.
      const submitImage = text => action("image", async () => {
        if(!user?.id) {openAuth?.("Görsel oluşturmak için giriş yap.");return}
        if(text.length<3)throw new Error("Görseli biraz daha ayrıntılı tarif et.");
        const ticket=++imageTicket.current;
        const target=window.__gmConversation;
        const provider=target?.getContext?.().provider||contextRef.current.provider;
        if(!["gitmapp","openai"].includes(provider))throw new Error("Önce bir hesap seç.");
        followLog.current=true;
        const result=await api("POST","/api/media/openai-image",{prompt:text,provider,model:"auto",aspect:"16:9"},lifetime.current?.signal);
        if(ticket!==imageTicket.current || target!==window.__gmConversation || lifetime.current?.signal.aborted)return;
        const images=(result?.images||[]).map(item=>item.data).filter(url=>/^data:image\/(png|jpeg|webp);base64,/i.test(url));
        if(!images.length)throw new Error("Görsel alınamadı. Tarifin yazı alanında duruyor.");
        setArt({images,index:0,prompt:text,after:latestMessages.current.at(-1)?.id});setIntent("");setDraft(value=>value.trim()===text?"":value);
        if(Number.isFinite(result.remainingCredits))dispatchEvent(new CustomEvent("gm:credits",{detail:{credits:result.remainingCredits,spent:result.credits||0}}));
      });
      const sendTextContent = async (rawText, fromSpeech = false) => {
        const pendingDotImgs = !fromSpeech ? dotImages.slice() : [];
        const text = String(rawText || "").trim() || (pendingDotImgs.length > 0 ? "Ekran görüntüsünü analiz et" : "");
        if (!text && !pendingDotImgs.length) return;
        if (canvasOpen && canvasTab==="web" && webState.image && /^(?:(?:bu|seçili) )?(?:görseli |resmi )?(?:indir|atölyeye (?:al|aktar|gönder))[.!]?$/u.test(text.toLocaleLowerCase("tr-TR"))) {
          if (draft.trim()===text) setDraft("");
          return downloadToWorkshop();
        }
        const replyTicket = callGate.current.token;
        window.GitmappDotAudio?.unlock?.();
        const tools = window.GM_CONVERSATION_TOOLS;
        if (tools?.hasCredentials(text)) {
          setDraft("");
          setNotice("Anahtarı mesaj yerine bağlantı kartındaki güvenli alana gir.");
          showService();
          return;
        }
        if(endpoint && !intent && /^(?:oti[ ,]+)?(?:görevlerim[i]?|görev takibi|bildirimlerim[i]?|hatırlatmalarım[ı]?)(?: aç| göster)?[.!?]*$/iu.test(text)){
          setDraft("");setRail(false);setRemindersOpen(true);return;
        }
        if (!fromSpeech && intent==="image") return submitImage(text);
        if (!fromSpeech && intent==="web") {
          setDraft("");setIntent("");return runWebSearch(text);
        }
        const tool = tools?.localTurn(text)?.reply?.tool;
        const control = window.GitmappStudioControls?.parse(text);
        const local = window.GitmappNight?.command(text);
        const checkQueue = /^(?:oti[, ]+)?(?:tamam[, ]+)?(?:onayl[ıi]yorum|onaylad[ıi]m|onay verdim|reddediyorum|(?:bekleyen )?(?:onaylar|izinler)[ıi]?(?:[ıi]m[ıi]?)?(?: (?:aç|göster|kontrol et))?)[.!?]*$/iu.test(text);
        if (renderConnection && tool?.kind === "service" && tool.id !== "drive") {
          setDraft(""); showService(tool.id); return;
        }
        if (endpoint && checkQueue && (!proposalRef.current || queueRef.current.length)) {
          setDraft(""); await refreshQueue(true); return;
        }
        if (!control?.close && inlineView(control?.view || local)) { setDraft(""); return; }
        const inStudio = document.querySelector(".app[data-screen=studio]:not(.cp-on)");
        if (control && (inStudio || !local || control.kind === "page")) {
          if (draft.trim() === text) setDraft("");
          if (control.kind !== "recap") dispatchEvent(new CustomEvent("gm:dot-navigation"));
          if (control.kind !== "recap" && !minimized) {
            setMinimized?.(true);
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          }
          const reply = await window.GitmappStudioControls.run(control).catch(() => "İşlemi tamamlayamadım.");
          if (control.kind === "recap") {
            const at = Date.now(), channel = fromSpeech ? "voice" : "text";
            mergeMessages([{id:crypto.randomUUID(),role:"user",channel,text,at,final:true},
              {id:crypto.randomUUID(),role:"assistant",channel,text:reply,at:at+1,final:true}]);
          } else {
            setNotice(reply);
            dispatchEvent(new CustomEvent("gm:toast",{detail:reply}));
          }
          return;
        }
        if (local) {
          dispatchEvent(new CustomEvent("gm:dot-navigation"));
          if (draft.trim() === text) setDraft("");
          if (local === "@close") {
            if (canvasOpen || verifyOpen || remindersOpen || templatesOpen || menu) {
              setCanvasOpen(false); setMenu(null); renderTemplates(false); renderReminders(false); renderVerify(false);
              requestAnimationFrame(()=>composer.current?.focus({preventScroll:true}));
            } else setMinimized?.(true);
          } else if (local === "@preview") {
            onOpenMagicPanel?.({tab:"preview"});
          } else if (local.startsWith("@")) openCanvasSection(local.slice(1));
          else if (!await window.GitmappNight.navigate(local)) {
            dispatchEvent(new CustomEvent("gm:toast",{detail:"Ekran açılmadı. Açık işlemini kontrol et."}));
          }
          return;
        }
        followLog.current = true;
        const normalized=text.toLocaleLowerCase("tr-TR");
        const isStatusCheck=/^(?:ne durumday[ıi]z|durum ne|ne oldu|neredeyiz|bitti mi|haz[ıi]r m[ıi]|devam ediyor mu|ne a[şs]amaday[ıi]z|plan ne durumda|şu an ne oluyor|su an ne oluyor)[?\s!.]*$/iu.test(normalized);
        const isBuildQuestion=isStatusCheck || /\?$|^(?:nasıl|nedir|ne(?:\s|$)|neden|niçin|hangi|kim|kaç|var mı)/iu.test(normalized);
        const detectedWebIntent = !fromSpeech ? window.GitmappStudioWeb?.detectIntent?.(text) : null;
        if (detectedWebIntent?.autoOpenPanel) {
          try {
            window.dispatchEvent(new CustomEvent("gm:magic-panel", {
              detail: {
                tab: "web",
                url: detectedWebIntent.url || "",
                query: detectedWebIntent.query || "",
                autoCaptureHint: detectedWebIntent.captureNeeds || null,
                autoOpen: true
              }
            }));
          } catch {}
        }
        const matchesBuildIntent=!isBuildQuestion && /(?:uygulama(?:sı|sını|lar|mızı)?|web\s*sitesi(?:ni)?|web\s*sayfas[ıi](?:nı)?|internet\s*sitesi(?:ni)?|tan[ıi]t[ıi]m\s*sayfas[ıi](?:nı)?|portfolyo(?:yu)?|vitrin\s*sitesi(?:ni)?|site(?:si|yi|mizi)?|oyun(?:u|unu)?|düello(?:yu|su)?|bilgi\s*yar[ıi]şmas[ıi]|quiz|bulmaca|kelime\s*oyunu|haf[ıi]za\s*oyunu|y[ıi]lan\s*oyunu|panel(?:i|ini)?|dashboard|landing\s*page|arayüz(?:ü)?|tasarım(?:ı)?|geliştirmeye\s*başla)\s*(?:[\s\S]{0,60}?\s)?(?:yap|yapalım|geliştir|geliştirelim|oluştur|oluşturalım|başlat|kur|tasarla|kodla|hazırla)(?:$|[\s.!?,;])/iu.test(normalized);
        const matchesDesignIntent=!isBuildQuestion && /(?:tasar[ıi]m|önizleme|renk|tipografi|cam\s*efekt|layout|düzen|stil|tema|görünüm|mobil\s*uyum|kontrast)/iu.test(normalized);
        if (composerRoute === "dev" && !fromSpeech && !isBuildQuestion && !pendingDotImgs.length && text.length >= 4) {
          const inferredKind = OtiBuild?.detectBuildKind?.(text, selectedGoal || "app") || selectedGoal || "app";
          const kindLabel = KIND_LABELS[inferredKind] || "Uygulama";
          const nowAt = Date.now();
          const userMsg = { id: crypto.randomUUID(), text, at: nowAt, role: "user", channel: "text", final: true };
          setPaneLayout(cur => cur === "studio3" ? "studio3" : "split");
          setFlowTab("steps");
          const curSt = studioBridge.current();
          if (project) {
            mergeMessages([userMsg, { id: "oti-exec-" + nowAt.toString(36), role: "assistant", channel: "text", at: nowAt + 1, final: true, text: "Geliştirme isteğini onay kartına hazırladım. Kontrol edip başlatabilirsin." }]);
            setDraft("");
            setProposal({ id: crypto.randomUUID(), kind: "work", targetKind: inferredKind, text, edited: true });
            return;
          }
          if (!curSt) {
            const started = studioBridge.startNew?.({ prompt: text, kind: inferredKind });
            if (started?.ok) {
              mergeMessages([userMsg, { id: "oti-exec-" + nowAt.toString(36), role: "assistant", channel: "text", at: nowAt + 1, final: true, text: `“${kindLabel}” projesi Stüdyo’da başlatıldı. Geliştirme adımlarını sağdaki Akış panelinde canlı izleyebilirsin.` }]);
              setNotice(`${kindLabel} geliştirme Stüdyo’da başladı · adımlar yan panelde akıyor.`);
              setDraft("");
              return;
            }
          } else {
            mergeMessages([userMsg, { id: "oti-exec-" + nowAt.toString(36), role: "assistant", channel: "text", at: nowAt + 1, final: true, text: `“${kindLabel}” güncellemesi mevcut Stüdyo çalışmasına iletildi. Canlı adımlar yan panelde güncelleniyor.` }]);
            studioBridge.run?.(curSt.id, text, { kind: inferredKind }).catch(err => setError(err?.message || "Geliştirme başlatılamadı."));
            setNotice(`${kindLabel} isteği iletildi · canlı akış yan panelde.`);
            setDraft("");
            return;
          }
        }
        if (composerRoute === "design" && !fromSpeech && !isBuildQuestion && !pendingDotImgs.length && text.length >= 4) {
          const inferredKind = OtiBuild?.detectBuildKind?.(text, selectedGoal || "site") || selectedGoal || "site";
          const kindLabel = KIND_LABELS[inferredKind] || "Web Sitesi";
          const nowAt = Date.now();
          const userMsg = { id: crypto.randomUUID(), text, at: nowAt, role: "user", channel: "text", final: true };
          setPaneLayout("studio3");
          setMobilePaneTab("design");
          const curSt = studioBridge.current();
          if (!project && curSt) {
            mergeMessages([userMsg, { id: "oti-design-" + nowAt.toString(36), role: "assistant", channel: "text", at: nowAt + 1, final: true, text: `“${kindLabel}” tasarım güncellemesi uygulanıyor. Yenilenen önizlemeyi sağdaki Tasarım panelinde görebilirsin.` }]);
            studioBridge.run?.(curSt.id, text, { kind: inferredKind }).catch(err => setError(err?.message || "Tasarım güncellemesi başlatılamadı."));
            setNotice("Tasarım güncellemesi çalışıyor · önizleme sağ panelde yenilenir.");
            setDraft("");
            return;
          }
          if (!project && !curSt && typeof studioBridge.startNew === "function") {
            const started = studioBridge.startNew({ prompt: text, kind: inferredKind });
            if (started?.ok) {
              mergeMessages([userMsg, { id: "oti-design-" + nowAt.toString(36), role: "assistant", channel: "text", at: nowAt + 1, final: true, text: `“${kindLabel}” tasarım taslağı oluşturuldu. Geliştirme adımları orta bölmede, canlı önizleme sağda akıyor.` }]);
              setNotice("Tasarım taslağı oluşturuldu · sağ panelde takip edebilirsin.");
              setDraft("");
              return;
            }
          }
        }
        if (composerRoute === "auto" && !fromSpeech) {
          if (matchesDesignIntent && studioBridge.current()?.hasDocument && paneLayout === "chat") {
            setPaneLayout("studio3");
          } else if (matchesBuildIntent && paneLayout === "chat") {
            setPaneLayout("split");
          }
        }
        const buildKind = (matchesBuildIntent || selectedGoal)
          ? (OtiBuild?.detectBuildKind?.(text, selectedGoal || "app") || selectedGoal || (/oyun|3\s*boyutlu|\b3d\b|mario|platform|arcade|yar[ıi]ş|nişanc[ıi]|shooter|düello|yar[ıi]şma|quiz|bulmaca/.test(normalized) ? "game" : /web\s*sitesi|web\s*sayfas[ıi]|internet\s*sitesi|tan[ıi]t[ıi]m\s*sayfas[ıi]|portfolyo|vitrin\s*sitesi|site(?:si|yi)?/.test(normalized) ? "site" : "app"))
          : null;
        if(!fromSpeech && composerRoute !== "chat" && buildKind && !project && !proposal && !window.__gmConversation?.busy && !studioBridge.current()?.hasDocument){
          if(text.length<8){setError("Başlamak için fikrini bir cümleyle anlat.");return}
          mergeMessages([{ id: crypto.randomUUID(), text, at: Date.now(), role: "user", channel: "text", final: true }]);
          setSelectedGoal(null);
          setProposal({id:crypto.randomUUID(),kind:"new_project",targetKind:buildKind,text,edited:true});
          setDraft("");return;
        }
        setSelectedGoal(null);
        setTypingPaused(false);
        const canonical = window.__gmConversation;
        if (!voice.current && !callGate.current.active && !project && !isStatusCheck && !pendingDotImgs.length && canonical?.scope && typeof canonical.sendText === "function") {
          await action("chat", async () => {
            const result = await canonical.sendText(text);
            if(result===false||result?.ok===false){
              if(document.querySelector(".ui-dialog,dialog[open],.model-dialog,.pm-pop")){
                setMinimized?.(true);
                return;
              }
              if(canonical.scope===window.__gmConversation?.scope)setError(result?.message || "İstek başlatılamadı. Taslağını kontrol edip yeniden deneyebilirsin.");
              return;
            }
            if(canonical.scope!==window.__gmConversation?.scope)return;
            if (canonical.scope === window.__gmConversation?.scope) mergeMessages(sharedMessages(canonical));
            if(result?.status==="queued")setNotice("İsteğin bu projenin sırasına eklendi. Sıradaki adım Stüdyo açıkken başlar.");
            setDraft(value => value.trim() === text ? "" : value);
          });
          return;
        }
        await action("chat", async () => {
          const turn = fromSpeech ? { abort: new AbortController(), token: replyTicket, work: working.current } : null;
          if (turn) chatTurnRef.current = turn;
          const turnSignal = turn?.abort.signal || lifetime.current?.signal;
          const staleTurn = () => turnSignal?.aborted || (turn && turn.token !== callGate.current.token);
          const entry = { id: crypto.randomUUID(), text, at: Date.now(), role: "user", channel: fromSpeech ? "voice" : "text", final: true };
          if (!endpoint) {
            if (isStatusCheck) {
              const sTitle = studioRef.current?.title || "Aktif çalışma";
              const sProgress = canonical?.progress?.() || progress;
              const sText = sProgress?.status
                ? `${sTitle} şu an “${sProgress.status}” aşamasında.`
                : studioRef.current?.hasDocument
                  ? `${sTitle} önizlemede hazır. Yeni bir değişiklik yazabilir veya Stüdyo’dan inceleyebilirsin.`
                  : "Henüz çalışan bir işlem yok. Ne yapmak istediğini yazabilirsin.";
              mergeMessages([entry, { id: "guest-status-" + Date.now().toString(36), role: "assistant", channel: "text", at: Date.now(), final: true, text: sText }]);
              setDraft(current => current.trim() === text ? "" : current);
              return;
            }
            const guestReply = buildGuestReply(text);
            mergeMessages([entry, guestReply]);
            if (guestReply.blueprint) {
              setActiveBlueprint(() => ({ ...emptyBrief, ...guestReply.blueprint, variants: guestReply.blueprint.variants || DEFAULT_DESIGN_VARIANTS, variantIdx: 0 }));
              window.GitmappDotAudio?.cue?.("preview");
            }
            if (guestReply.webSearch?.query) {
              void runWebSearch(guestReply.webSearch.query, guestReply.webSearch.url || "");
            }
            setDraft(current => current.trim() === text ? "" : current);
            return;
          }
          const connection = voice.current;
          let sentToVoice = false;
          if (connection) {
            if (connection.channel?.readyState !== "open") throw new Error("Ses bağlantısı hazırlanıyor. Biraz sonra tekrar gönder.");
            await saveMessage(entry, { owner: connection.intent });
            if (!currentVoiceIntent(connection.intent, connection.ticket) || voice.current !== connection) return;
            sentToVoice = send(connection, { type: "conversation.item.create", item: {
              type: "message", role: "user", content: [{ type: "input_text", text }]
            } });
            if (!sentToVoice) throw new Error("Ses bağlantısı kapandı. Mesajını yeniden gönderebilirsin.");
            respond(connection);
          }
          if (!sentToVoice) {
            const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
            const desc = studioBridge.describe ? studioBridge.describe() : null;
            const screen = desc?.view || (location.hash || "#ana").replace(/^#/, "").split(/[/?]/)[0] || "ana";
            const curStudio = studioRef.current;
            const studioState = curStudio ? studioBridge.live?.(curStudio.id) || null : null;
            const mrNow = window.GitmappMultiRepo?.store?.getState?.() || mrState;
            let routedRepo = mrNow?.routing || null;
            if (window.GitmappMultiRepo?.store && mrNow?.autoDetect !== false && (pendingDotImgs.length > 0 || (mrNow?.repos?.length || 0) >= 2)) {
              try {
                routedRepo = await window.GitmappMultiRepo.store.analyzeAndRoute({
                  text,
                  images: pendingDotImgs.map(i => i.data),
                  channel: fromSpeech ? "voice" : "text",
                  api,
                  user,
                  autoSwitch: true
                });
              } catch { }
            }
            const mrLatest = window.GitmappMultiRepo?.store?.getState?.() || mrNow;
            if (pendingDotImgs.length) setDotImages([]);
            const { proposal: suggested, uiActions, failoverNote, blueprint, suggestions: replySuggestions, stage: stageDirective, webSearch, branchAction, repoRouting: replyRouting, focus: replyFocus, steps: replySteps, verification: replyVerification, trace: replyTrace, roadmap: replyRoadmap, ...reply } = await request("POST", "/chat", {
              ...entry, ...context, zone, policy, workspaceMode: isAdmin ? workspaceMode : "musteri", screen, liveScreen: desc, studioState,
              images: pendingDotImgs.map(i => i.data),
              workspaceRepos: mrLatest?.repos || [],
              workspaceProjectId: window.__gmChats?.project?.projectId || "",
              activeRepo: routedRepo?.detectedRepo || mrLatest?.activeRepo || "",
              repoRouting: routedRepo || undefined,
              pendingProposal: !!proposalRef.current, lastError: desc?.lastError || error || "",
              fleetAgentId: isGit ? (activeFleetAgentRef.current || undefined) : undefined,
              recentActivity: window.__gmActivityLog?.list?.(20) || [],
              researchCaptures: window.GitmappCaptureStore?.summary?.() || [],
              stageContext: stageApi?.stageContextRef?.current || undefined,
              activeNotice: stageApi?.activeNotice || undefined
            }, turnSignal);
            if (staleTurn()) return;
            const resolvedRouting = replyRouting || (routedRepo?.detectedRepo ? routedRepo : null);
            mergeMessages([
              pendingDotImgs.length ? { ...entry, imgs: pendingDotImgs.map(i => i.data) } : entry,
              {
                ...reply,
                uiActions,
                failoverNote,
                blueprint,
                suggestions: replySuggestions,
                webSearch,
                branchAction,
                ...(replyFocus ? { focus: replyFocus } : {}),
                ...(Array.isArray(replySteps) && replySteps.length ? { steps: replySteps } : {}),
                ...(replyVerification ? { verification: replyVerification } : {}),
                ...(Array.isArray(replyTrace) && replyTrace.length ? { trace: replyTrace } : {}),
                ...(replyRoadmap && Array.isArray(replyRoadmap.phases) ? { roadmap: replyRoadmap } : {}),
                ...(resolvedRouting ? { repoRouting: resolvedRouting } : {}),
                final: true
              }
            ]);
            if (failoverNote) setNotice(failoverNote);
            if (stageDirective?.view && stageApi) {
              stageApi.openStage(stageDirective.view, { topic: stageDirective.topic || stageDirective.title || "" });
            }
            if (blueprint) {
              setActiveBlueprint(prev => ({
                ...emptyBrief,
                ...blueprint,
                variants: blueprint.variants?.length ? blueprint.variants : DEFAULT_DESIGN_VARIANTS,
                skills: blueprint.skills || [],
                variantIdx: 0
              }));
              window.GitmappDotAudio?.cue?.("preview");
            }
            if (webSearch?.query) {
              if (webSearch.mode && webSearch.mode !== "web") {
                window.dispatchEvent(new CustomEvent("gm:open-web-capture", {
                  detail: { mode: webSearch.mode, query: webSearch.query, url: webSearch.url || "" }
                }));
              } else {
                void runWebSearch(webSearch.query, webSearch.url || "");
              }
            }
            const branchActHandled = new Set();
            if (branchAction) {
              if (branchAction.action === "create_branch" && branchAction.branch && typeof studioBridge.createBranch === "function") {
                branchActHandled.add("create_branch");
                void studioBridge.createBranch(branchAction.branch, branchAction.base || "main").then(() => {
                  const id = branchAction.appId || studioBridge.describe?.()?.appId || "";
                  if (id) void loadBranches(id);
                });
              } else if (branchAction.action === "switch_branch" && branchAction.branch && typeof studioBridge.switchBranch === "function") {
                branchActHandled.add("switch_branch");
                void studioBridge.switchBranch(branchAction.branch);
              } else if (branchAction.action === "open_pr") {
                branchActHandled.add("open_pr");
                setCanvasTab("branches");
                setCanvasOpen(true);
                const id = branchAction.appId || studioBridge.describe?.()?.appId || branchState.appId || "";
                if (typeof studioBridge.openPr === "function") void studioBridge.openPr();
                if (id) void loadBranches(id);
              } else {
                branchActHandled.add("branch_inspect");
                setCanvasTab("branches");
                setCanvasOpen(true);
                void loadBranches(branchAction.appId || "");
              }
            }
            const actions = (Array.isArray(uiActions) ? uiActions : []).filter(act => {
              if (branchActHandled.has(act.type)) return false;
              if (act.type === "navigate" && inlineView(act.view)) return false;
              if (act.type === "open_spatial_window" && ["mcp","factory"].includes(act.window)) {
                void inlineView(act.window === "mcp" ? "baglantilar" : "dot-fabrika");
                return false;
              }
              if (act.type === "show_approvals" || (["approve_proposal","approve_pending"].includes(act.type) &&
                  (!proposalRef.current || queueRef.current.length))) { void refreshQueue(true); return false; }
              return true;
            });
            const pendingBefore = proposalRef.current;
            let handledStart = false;
            if (actions.some(a => a.type === "approve_proposal") && pendingBefore && pendingBefore.kind !== "mail_draft") {
              approveCurrent(pendingBefore);
            }
            if (actions.some(a => a.type === "studio_retry") && curStudio && retryAllowed(studioState?.lastRun) && !studioState?.busy) {
              void retryStudio("Oti kararıyla");
            }
            const screenActions = actions.filter(a => !["approve_proposal", "studio_retry"].includes(a.type));
            if (screenActions.length && window.GitmappDotBridge) {
              window.GitmappDotBridge.runActions(screenActions, null, {
                startNewProject: act => { handledStart = true; return runStudioTaskNow(act.prompt, act.kind || "app", true); },
                studioControl: act => studioBridge.configure?.(act.action),
                approvePending: () => executePendingProposal(),
                openCanvas: act => {
                  const tab = act?.tab || "design";
                  setCanvasTab(tab);
                  setCanvasOpen(true);
                  setMobilePane("canvas");
                  if (tab === "branches") void loadBranches();
                  if (tab === "notes") void loadNotes();
                },
                webSearch: act => {
                  const m = act?.mode || "web";
                  window.dispatchEvent(new CustomEvent("gm:open-web-capture", { detail: { mode: m, query: act?.query || "", url: act?.url || "" } }));
                  if (m === "web" || m === "images") void runWebSearch(act?.query || "", act?.url || "");
                },
                openWebCapture: act => {
                  window.dispatchEvent(new CustomEvent("gm:open-web-capture", {
                    detail: { mode: act?.mode || "all", query: act?.query || "", url: act?.url || "", repo: act?.repo || "", path: act?.path || "" }
                  }));
                },
                captureToStudio: act => {
                  const store = window.GitmappCaptureStore;
                  const caps = store?.list?.() || [];
                  const prompt = act?.prompt || store?.buildPrompt?.(caps, act?.kind || "app") || "";
                  if (prompt) return runStudioTaskNow(prompt, act?.kind || "app", !studioBridge.current());
                },
                branchInspect: act => {
                  setCanvasTab("branches");
                  setCanvasOpen(true);
                  setMobilePane("canvas");
                  void loadBranches(act?.appId || "");
                },
                createBranch: async act => {
                  const res = await studioBridge.createBranch?.(act?.branch || act?.name, act?.base);
                  const id = act?.appId || studioBridge.describe?.()?.appId || branchState.appId || "";
                  if (res && id) void loadBranches(id);
                  return res;
                },
                switchBranch: async act => {
                  const res = await studioBridge.switchBranch?.(act?.branch || act?.name);
                  const id = act?.appId || studioBridge.describe?.()?.appId || branchState.appId || "";
                  if (res && id) void loadBranches(id);
                  return res;
                },
                openPr: async act => {
                  if (typeof studioBridge.openPr === "function") {
                    const pr = await studioBridge.openPr();
                    const id = act?.appId || studioBridge.describe?.()?.appId || branchState.appId || "";
                    if (id) void loadBranches(id);
                    return pr;
                  }
                  setCanvasTab("branches");
                  setCanvasOpen(true);
                  setMobilePane("canvas");
                  void loadBranches(act?.appId || "");
                },
                runOpsScan: async () => {
                  if (!isAdmin) return null;
                  const res = await request("POST", "/ops-scan", {});
                  if (res?.summary) setNotice(res.summary);
                  return res;
                },
                personalAgentAutopilot: act => runPersonalAgentAutopilot(act || {}),
                personalAgentDownload: act => packagePersonalAgentPhone(act || {}),
                adminCommandOutput: act => {
                  if (!isGit || !act) return;
                  if (act.kind === "order") { void refreshQueue(true); return; }
                  setOutput(act);
                  if (act.agentId) {
                    activeFleetAgentRef.current = act.agentId;
                    setActiveFleetAgent(act.agentId);
                    if (act.agentName) setActiveFleetAgentName(act.agentName);
                  }
                },
                fleetAgentSelect: act => {
                  if (!isGit || !act?.agentId) return;
                  activeFleetAgentRef.current = act.agentId;
                  setActiveFleetAgent(act.agentId);
                  setActiveFleetAgentName(act.agentName || act.agentId);
                }
              });
            }
            if (suggested && !(handledStart && suggested.kind === "new_project") && !actions.some(a => a.type === "approve_proposal")) {
              setProposal({ ...suggested, id: entry.id });
            }
          }
          if (staleTurn()) return;
          if (chatTurnRef.current === turn) chatTurnRef.current = null;
          setDraft(current => current.trim() === text ? "" : current);
        });
      };
      sendTextRef.current = sendTextContent;
      const sendText = event => {
        event.preventDefault();
        return sendTextContent(draft);
      };
      const approveStudio = (pendingItem = proposalRef.current) => {
        if (!pendingItem) return;
        setCountdown(0);
        const target = pendingItem;
        recovery.current.attempts = 0;
        const text = target.text.trim();
        if (sentStudioProposals.current.has(target.id)) return;
        sentStudioProposals.current.add(target.id);
        const isNew = target.kind === "new_project" || !studioBridge.current();
        const kind = target.targetKind || "app";
        const template = target.template || "";
        setProposal(null);
        if (draft.trim() === text) setDraft("");
        const submitted=runStudioTaskNow(text, kind, isNew, template);
        if(submitted?.error){setDraft(text);setError(submitted.error)}
        else setMinimized?.(true);
      };
      const retryAllowed = run => run?.status === "error" && run.canRetry !== false && ![401, 402, 403].includes(run.code) &&
        !/kredi|bakiye|anahtar|yetki|giriş yap|oturum/i.test(run.error || "");
      const retryStudio = async reason => {
        const curStudio = studioRef.current;
        if (!curStudio || studioBridge.current()?.id !== curStudio.id || !studioBridge.retry) return false;
        recovery.current.attempts++;
        const note = reason + " son iş yeniden deneniyor (" + recovery.current.attempts + "/2).";
        setNotice(note);
        announce(note);
        const result = await studioBridge.retry(curStudio.id).catch(() => null);
        return result?.ok !== false && !!result;
      };
      approveRef.current = approveStudio;
      studioRunHandler.current = ({ session, run }) => {
        const curStudio = studioRef.current;
        if (!curStudio || !run || session !== curStudio.id) return;
        const say = text => {
          void saveMessage({ id: crypto.randomUUID(), role: "assistant", channel: "text", text, at: Date.now(), final: true });
          announce(text);
        };
        if (run.status === "error") {
          const canRetry = retryAllowed(run);
          // Oti Koruyucu açıksa yeniden denemeyi o yürütür; panel aynı işi ikinci kez başlatmaz.
          const guarded = !!window.GitmappDotGuardian?.enabled();
          const auto = !guarded && canRetry && (policyRef.current === "auto" || policyRef.current === "turbo") && recovery.current.attempts < 2;
          const cleanErr = String(run.error || "neden bildirilmedi").replace(/\.+$/, "");
          const reason = "Stüdyo'daki son iş hata verdi" + (run.code ? " (" + run.code + ")" : "") + ": " + cleanErr + ".";
          say(reason + (guarded && canRetry && (policyRef.current === "auto" || policyRef.current === "turbo") ? " Oti Koruyucu devrede: kendim yeniden deniyorum, gerekirse modeli değiştiriyorum."
            : auto ? " Kendim yeniden deniyorum."
            : !canRetry ? " Bu hata yeniden denemeyle çözülmez; ilgili ayarı (kredi, anahtar veya yetki) kontrol etmen gerekiyor."
            : recovery.current.attempts >= 2 ? " İki deneme de olmadı. İsteği küçültmeyi ya da başka bir model seçmeyi öneririm."
            : " İstersen 'yeniden dene' yaz, hemen başlatayım."));
          if (auto) {
            clearTimeout(recovery.current.timer);
            recovery.current.timer = setTimeout(() => { void retryStudio("Hata algılandı,"); }, 1500);
          }
        } else if (run.status === "ok" && recovery.current.attempts > 0) {
          recovery.current.attempts = 0;
          setNotice("Yeniden deneme başarılı.");
          say("Yeniden deneme başarılı, Stüdyo işi tamamladı. Sonucu önizlemede görebilirsin.");
        } else if (run.status === "ok" && run.kind === "agent") {
          say("Yapılacaklar listesi hazır. Stüdyo'da listeyi kontrol edip “Geliştirmeyi başlat” dediğinde üretim başlar.");
        }
      };
      const approveCurrent = pendingItem => {
        if (!pendingItem) return;
        if (pendingItem.kind === "publish") { setNotice("Yayın hazırlığını sohbet kartından incele."); return; }
        if (pendingItem.kind === "commit" || pendingItem.kind === "merge_pr" || pendingItem.kind === "push_publish") {
          setNotice("Bu Git/yayın işlemi için ekrandaki onay düğmesine dokun.");
          return;
        }
        if (pendingItem.kind === "reminder") approveReminder(pendingItem);
        else if (pendingItem.kind === "note") approveNote();
        else if (pendingItem.kind === "mail_draft") setNotice("E-posta gönderimi için 'Onayla ve Gönder' düğmesine dokun.");
        else if (!project || pendingItem.kind === "new_project") approveStudio(pendingItem);
        else approveWork(pendingItem);
      };
      const approveWork = (pendingItem = proposalRef.current) => action("work", async () => {
        const target = pendingItem;
        if (!target) return;
        const result = await request("POST", "/work", { ...target, project });
        setWork(result);
        if (draft.trim() === target.text) setDraft("");
        setProposal(null);
        setNotice(result.queued ? "Ek istek, mevcut işin ardından aynı dala alınacak." : "İstek Kod Ajanı’na gönderildi.");
      });
      const approve = () => (!project || proposal?.kind === "new_project") ? approveStudio(proposal) : approveWork(proposal);
      const approveReminder = (pendingItem = proposalRef.current) => action("reminder", async () => {
        if (!pendingItem) return;
        const { id, title, at } = pendingItem;
        await request("POST", "/reminders", { ...context, id, title, at });
        setProposal(null);
        setRemindersOpen(true);
        await load();
        setNotice("Hatırlatma kaydedildi.");
      });
      const approveMailDraft = () => action("mail-send", async () => {
        let draftId = proposal.id;
        if (!draftId || !String(draftId).startsWith("mdrf_")) {
          const created = await request("POST", "/mail/drafts", { to: proposal.to, subject: proposal.subject, body: proposal.body });
          draftId = created.draft.id;
        } else {
          await request("PATCH", "/mail/drafts/" + encodeURIComponent(draftId), { to: proposal.to, subject: proposal.subject, body: proposal.body });
        }
        await request("POST", "/mail/drafts/" + encodeURIComponent(draftId) + "/send", {});
        setProposal(null);
        stageApi?.openStage("mail", { action: "yenile" });
        setNotice("E-posta onaylı olarak gönderildi.");
        announce("E-posta gönderildi.");
      });
      const approveNote = () => action("note", async () => {
        const ok = await saveNoteItem(proposal?.title, proposal?.body, "dot", proposal?.id || "");
        if (!ok) return;
        setProposal(null);
        setCanvasTab("notes");
        setCanvasOpen(true);
        if (stageApi) stageApi.openStage("notlar", { action: "yenile" });
      });
      const approveCommit = (pendingItem = proposalRef.current) => action("commit", async () => {
        if (!pendingItem) return;
        const desc = studioBridge.describe ? studioBridge.describe() : {};
        const appList = snapshot?.myApps?.length ? snapshot.myApps : (Array.isArray(myApps) ? myApps : []);
        const appId = String(pendingItem.appId || desc.appId || branchState.appId || appList[0]?.id || "").trim();
        const branch = String(pendingItem.branch || desc.branch || "main").trim() || "main";
        const message = String(pendingItem.message || "").trim().slice(0, 200);
        if (!appId) { setError("Commit için açık veya kayıtlı bir proje seç."); return; }
        if (message.length < 2) { setError("Kısa bir commit açıklaması yaz."); return; }
        setGitBusy(true);
        try {
          let html = studioBridge.commitHtml?.() || window.__gmStudio?.getHtml?.() || "";
          if (!html) {
            const appRes = await api("GET", "/api/apps/" + encodeURIComponent(appId));
            html = String(appRes?.app?.html || "");
          }
          if (!html) { setError("Commit için geçerli proje dosyası bulunamadı."); return; }
          const brData = await request("GET", "/apps/" + encodeURIComponent(appId) + "/branches");
          const src = brData?.source || (desc.repo ? "github" : "gitmapp");
          const brObj = (brData?.branches || []).find(b => b.name === branch) || (brData?.branches || []).find(b => b.isDefault) || brData?.branches?.[0];
          const targetBranch = brObj?.name || branch;
          if (!brObj?.head) { setError("Hedef dalın mevcut commit kimliği okunamadı."); return; }
          await api("POST", "/api/apps/" + encodeURIComponent(appId) + "/git/commits?source=" + encodeURIComponent(src), {
            repo: src === "github" ? (brData?.app?.githubRepo || undefined) : undefined,
            name: targetBranch,
            head: brObj.head,
            message,
            html
          });
          setProposal(null);
          setNotice(`${targetBranch} dalına commit kaydedildi.`);
          window.dispatchEvent(new Event("gm:open-devs-refresh"));
          void loadBranches(appId);
          void load();
        } finally {
          setGitBusy(false);
        }
      });
      const approveMergePr = (pendingItem = proposalRef.current) => action("merge-pr", async () => {
        if (!pendingItem) return;
        const desc = studioBridge.describe ? studioBridge.describe() : {};
        const appList = snapshot?.myApps?.length ? snapshot.myApps : (Array.isArray(myApps) ? myApps : []);
        const appId = String(pendingItem.appId || desc.appId || branchState.appId || liveOpenDevs?.openPulls?.[0]?.appId || appList[0]?.id || "").trim();
        if (!appId) { setError("Birleştirme için hedef proje seçilemedi."); return; }
        setGitBusy(true);
        try {
          const brData = await request("GET", "/apps/" + encodeURIComponent(appId) + "/branches");
          const src = brData?.source || (desc.repo ? "github" : "gitmapp");
          const repoQs = src === "github" && brData?.app?.githubRepo ? "&repo=" + encodeURIComponent(brData.app.githubRepo) : "";
          const pulls = brData?.pulls || [];
          const pull = (pendingItem.number ? pulls.find(p => Number(p.number) === Number(pendingItem.number)) : null)
            || (pendingItem.branch ? pulls.find(p => p.head === pendingItem.branch && p.state === "open") : null)
            || pulls.find(p => p.state === "open");
          const branch = pendingItem.branch || pull?.head || desc.branch || "";
          const into = pendingItem.into || pull?.base || brData?.defaultBranch || "main";
          const prNumber = pendingItem.number || pull?.number || null;
          if (!branch && !prNumber) { setError("Birleştirilecek açık PR veya çalışma dalı bulunamadı."); return; }
          if (branch && branch !== into) {
            const mp = await api("GET", "/api/apps/" + encodeURIComponent(appId) + "/git/merge-preview?branches=" + encodeURIComponent(branch) + "&into=" + encodeURIComponent(into) + "&source=" + encodeURIComponent(src) + repoQs);
            if (mp?.ok === false || (mp?.conflicts || []).length > 0) {
              const info = formatMergeConflicts(mp, branch);
              setBranchState(s => ({
                ...s,
                appId,
                data: brData,
                selected: [branch],
                mergePreview: { ...mp, fromBranches: [branch], into, isSync: false },
                confirmMerge: false,
                error: "",
                success: ""
              }));
              setFlowTab("git");
              setFlowOpen(true);
              setError("Birleşim çakışması tespit edildi: " + info.summary + ". Önce Tam Dal Paneli’nden incele.");
              return;
            }
          }
          if (prNumber) {
            await api("POST", "/api/apps/" + encodeURIComponent(appId) + "/git/pulls/" + encodeURIComponent(prNumber) + "/merge?source=" + encodeURIComponent(src), {
              repo: src === "github" ? (brData?.app?.githubRepo || undefined) : undefined,
              head: branch || undefined
            });
            setNotice(`PR #${prNumber} temiz önizleme sonrası birleştirildi.`);
          } else {
            const brObj = (brData?.branches || []).find(b => b.name === branch);
            const intoObj = (brData?.branches || []).find(b => b.name === into || b.isDefault);
            await api("POST", "/api/apps/" + encodeURIComponent(appId) + "/git/merge?source=" + encodeURIComponent(src), {
              from: branch,
              into,
              head: brObj?.head,
              intoHead: intoObj?.head
            });
            setNotice(`${branch} → ${into} birleştirmesi tamamlandı.`);
          }
          setProposal(null);
          window.dispatchEvent(new Event("gm:open-devs-refresh"));
          void loadBranches(appId);
          void load();
        } finally {
          setGitBusy(false);
        }
      });
      const approvePushPublish = (pendingItem = proposalRef.current) => action("push-publish", async () => {
        if (!pendingItem) return;
        const desc = studioBridge.describe ? studioBridge.describe() : {};
        const appList = snapshot?.myApps?.length ? snapshot.myApps : (Array.isArray(myApps) ? myApps : []);
        const appId = String(pendingItem.appId || desc.appId || branchState.appId || appList[0]?.id || "").trim();
        const target = pendingItem.target || (pendingItem.domain ? "live" : "github");
        setGitBusy(true);
        try {
          if ((target === "github" || target === "both") && appId) {
            await api("POST", "/api/apps/" + encodeURIComponent(appId) + "/github", {});
          }
          if (target === "live" || target === "both" || pendingItem.domain) {
            await window.GitmappDotBridge?.runActions?.([{ type: "open_publish_drawer", label: "Yayınlama paneli açılıyor" }]);
          }
          setProposal(null);
          setNotice(target === "github" ? "Değişiklikler GitHub deposuna gönderildi." : "Canlı yayın hazırlığı açıldı.");
          window.dispatchEvent(new Event("gm:open-devs-refresh"));
          void load();
        } finally {
          setGitBusy(false);
        }
      });
      const launchBlueprint = bp => {
        if (!bp) return;
        setProposal(null);
        setCountdown(0);
        const res = runStudioTaskNow(bp.prompt, bp.kind || "app", true, bp.templateId || "");
        if (res && !res.error) setMinimized?.(true);
      };
      const editBlueprint = bp => {
        if (!bp) return;
        setProposal(null);
        setCountdown(0);
        useSuggestion(bp.prompt || "");
      };
      const launchTemplate = tpl => {
        if (!tpl) return;
        setPreviewTemplate(null);
        setTemplatesOpen(false);
        setMenu(null);
        setProposal(null);
        setCountdown(0);
        if (typeof studioBridge.startNew === "function") {
          const cleanPrompt = tpl.workflow && !tpl.prompt ? "" : (tpl.prompt || tpl.desc || tpl.name);
          const res = studioBridge.startNew({ prompt: cleanPrompt, kind: tpl.kind || "app", template: tpl.id });
          if (res?.error) { setError(res.error); return; }
          setNotice(res?.message || `“${tpl.name}” şablonu Stüdyo’da açıldı.`);
          setMinimized?.(true);
        }
      };
      const [follow,setFollow]=useState(null),[followError,setFollowError]=useState(""),[focusTask,setFocusTask]=useState("");
      const [memo,setMemo]=useState(null),[daily,setDaily]=useState("");
      const [notifTab,setNotifTab]=useState("all");
      const [notifPrefsOpen,setNotifPrefsOpen]=useState(false);
      const followSeq=useRef(0);
      const refreshFollow=async()=>{
        const seq=++followSeq.current;
        try{
          const data=await api("GET","/api/oti/follow",undefined,lifetime.current?.signal);
          if(seq===followSeq.current && Array.isArray(data?.items)){setFollow(data);setFollowError("")}
        }catch(e){if(seq===followSeq.current && e.name!=="AbortError")setFollowError("Bildirimler alınamadı. Tekrar dene.")}
      };
      useEffect(()=>{
        setMemo(null);setFollow(null);setDaily("");setFollowError("");setNotifTab("all");setNotifPrefsOpen(false);
      },[user?.id,endpoint]);
      useEffect(()=>{
        if(!remindersOpen){setNotifPrefsOpen(false);return}
        if(reminder&&!String(reminder).startsWith("task:"))setNotifTab("reminders");
      },[remindersOpen]);
      useEffect(()=>{
        if(!endpoint||!user?.id)return;
        const visible=()=>{if(!document.hidden)refreshFollow()};
        visible();
        const interval=setInterval(visible,remindersOpen?10000:60000);
        document.addEventListener("visibilitychange",visible);
        return ()=>{followSeq.current++;clearInterval(interval);document.removeEventListener("visibilitychange",visible)};
      },[user?.id,endpoint,remindersOpen]);
      useEffect(()=>{
        if(!remindersOpen||!focusTask||!follow)return;
        const row=document.getElementById("oti-task-"+focusTask);
        if(row){row.scrollIntoView({block:"nearest"});row.focus({preventScroll:true});setFocusTask("")}
      },[remindersOpen,focusTask,follow]);
      const isAttentionState=st=>["error","failed","interrupted","needs_attention","waiting","blocked","deploy_failed","gave_up"].includes(String(st||"").toLowerCase());
      const notifTone=(state,source)=>{
        const s=String(state||"").toLowerCase();
        if(s==="running")return {tone:"running",icon:"sparkles",label:"Çalışıyor"};
        if(["done","deployed","merged"].includes(s))return {tone:"done",icon:"checkCircle",label:s==="deployed"?"Yayımlandı":s==="merged"?"Birleştirildi":"Tamamlandı"};
        if(["error","failed","deploy_failed"].includes(s))return {tone:"failed",icon:"alert",label:s==="deploy_failed"?"Yayın başarısız":s==="failed"?"Başarısız":"Tamamlanamadı"};
        if(["interrupted","needs_attention","waiting","waiting_ci","blocked","gave_up"].includes(s)){
          const map={interrupted:"Yarıda kaldı",needs_attention:"Kontrol gerekiyor",waiting:"Yanıt bekliyor",waiting_ci:"Testler bekleniyor",blocked:"İstek engellendi",gave_up:"Yardım gerekiyor"};
          return {tone:"waiting",icon:"clock",label:map[s]||"Kontrol gerekiyor"};
        }
        if(["canceled","cancelled"].includes(s))return {tone:"stopped",icon:"x",label:"Durduruldu"};
        if(source==="digest"||s==="digest")return {tone:"info",icon:"sparkles",label:"Günlük özet"};
        if(source==="reminder"||s==="due")return {tone:"info",icon:"bell",label:"Hatırlatma"};
        return {tone:"info",icon:source==="agent"?"code":"layers",label:"Bilgi"};
      };
      const formatNotifTime=at=>{
        const ms=Number(at||0);
        if(!ms)return "";
        const now=Date.now();
        const diff=now-ms;
        if(diff>=0&&diff<60000)return "Az önce";
        if(diff>=0&&diff<3600000)return `${Math.floor(diff/60000)} dk önce`;
        const d=new Date(ms), today=new Date(now);
        const sameDay=x=>x.getFullYear()===d.getFullYear()&&x.getMonth()===d.getMonth()&&x.getDate()===d.getDate();
        const hm=d.toLocaleTimeString("tr-TR",{hour:"2-digit",minute:"2-digit"});
        if(sameDay(today))return `Bugün ${hm}`;
        const yest=new Date(today.getFullYear(),today.getMonth(),today.getDate()-1);
        if(sameDay(yest))return `Dün ${hm}`;
        return `${d.toLocaleDateString("tr-TR",{day:"numeric",month:"short"})} ${hm}`;
      };
      const notifDayBucket=at=>{
        const d=new Date(Number(at||0)), today=new Date();
        const sameDay=x=>x.getFullYear()===d.getFullYear()&&x.getMonth()===d.getMonth()&&x.getDate()===d.getDate();
        if(sameDay(today))return "today";
        const yest=new Date(today.getFullYear(),today.getMonth(),today.getDate()-1);
        if(sameDay(yest))return "yesterday";
        return "earlier";
      };
      const cleanNotifTitle=item=>{
        const raw=String(item?.title||item?.status||"Bildirim").replace(/\s+/g," ").trim();
        let cleaned=raw
          .replace(/^Ekli görselin renk paletini ve görsel dilini koruyarak\s+/i,"")
          .replace(/\s*Görselden\s+çık(?:ar|arak)?\s*$/i,"")
          .replace(/^Yakalanan\s+[“"]([^”"]+)[”"]\s+ekran görüntüsünü\s+ve\s+çıkarılan\s+tasarım\s+DNA[’']sını\s+referans\s+al\.?\s*/i,"$1 — Tasarım referansı")
          .replace(/\s+referans\s+al\.?$/i,"")
          .trim();
        if(!cleaned)cleaned=raw;
        return cleaned.charAt(0).toUpperCase()+cleaned.slice(1);
      };
      const actionableItems=(follow?.items||[]).filter(item=>!item.seen&&item.source!=="digest"&&!["completed","done","ok"].includes(String(item.state||item.status||"").toLowerCase()));
      const unread=actionableItems.length;
      const unseenCount=(follow?.items||[]).filter(item=>!item.seen).length;
      const seenCount=(follow?.items||[]).filter(item=>item.seen).length;
      const attentionCount=(follow?.items||[]).filter(item=>isAttentionState(item.state)).length;
      const anyUnseen=unseenCount>0;
      const saveFollow=(value,msg)=>action("follow",async()=>{
        if(value.memo && window.GM_CONVERSATION_TOOLS?.hasCredentials(value.memo))throw new Error("Tercih alanına parola veya anahtar yazma.");
        await api("PUT","/api/oti/follow",value,lifetime.current?.signal);
        await refreshFollow();setNotice(msg);
        if("memo" in value)setMemo(null);
        if("daily" in value)setDaily("");
      });
      const readUpdate=async item=>{
        const prev=follow;
        if(prev?.items)setFollow({...prev,items:prev.items.map(x=>x.id===item.id?{...x,seen:1}:x)});
        try{
          await api("POST","/api/oti/follow/"+encodeURIComponent(item.id)+"/seen",{},lifetime.current?.signal);
          void refreshFollow();
        }catch{
          if(prev)setFollow(prev);
          setFollowError("Bildirim okundu olarak işaretlenemedi.");
        }
      };
      const dismissUpdate=async item=>{
        const prev=follow;
        if(prev?.items)setFollow({...prev,items:prev.items.filter(x=>x.id!==item.id)});
        try{
          await api("DELETE","/api/oti/follow/"+encodeURIComponent(item.id),undefined,lifetime.current?.signal);
          void refreshFollow();
        }catch{
          if(prev)setFollow(prev);
          setFollowError("Bildirim kaldırılamadı. Tekrar dene.");
        }
      };
      const clearSeenUpdates=()=>action("follow",async()=>{
        const prev=follow;
        if(prev?.items)setFollow({...prev,items:prev.items.filter(x=>!x.seen)});
        try{
          await api("POST","/api/oti/follow/clear-seen",{},lifetime.current?.signal);
          setNotice("Okunan bildirimler temizlendi.");
          void refreshFollow();
        }catch(e){
          if(prev)setFollow(prev);
          throw e;
        }
      });
      const markAllFollowSeen=()=>action("follow",async()=>{
        const prev=follow;
        if(prev?.items)setFollow({...prev,items:prev.items.map(x=>({...x,seen:1}))});
        try{
          await api("POST","/api/oti/follow/seen-all",{},lifetime.current?.signal);
          setNotice("Tüm bildirimler okundu sayıldı.");
          void refreshFollow();
        }catch(e){
          if(prev)setFollow(prev);
          throw e;
        }
      });
      const showJob=async item=>{
        if(item&&!item.seen&&item.source!=="running"&&item.id){
          setFollow(prev=>prev?.items?{...prev,items:prev.items.map(x=>x.id===item.id?{...x,seen:1}:x)}:prev);
          api("POST","/api/oti/follow/"+encodeURIComponent(item.id)+"/seen",{},lifetime.current?.signal).catch(()=>{});
        }
        setFollowError("");
        const ok=await studioBridge.openJob?.({id:item.id,ref:item.ref||item.id,appId:item.appId||null,title:item.title||"",source:item.source||"studio"});
        if(ok){setNotifPrefsOpen(false);setRemindersOpen(false);setMinimized?.(true)}
        else setFollowError("Bu cihazda bağlı proje bulunamadı. Projelerim bölümünden açabilirsin.");
      };
      const retryNotifItem=item=>{
        if(item&&!item.seen)void readUpdate(item);
        const prompt=String(item?.title||"").trim();
        setNotifPrefsOpen(false);
        setRemindersOpen(false);
        if(prompt&&!/^(stüdyo|kod ajanı|hatırlatma)$/i.test(prompt))useSuggestion(prompt);
      };
      const setSummary=()=>{
        const [h,m]=(daily||"09:00").split(":").map(Number);
        saveFollow({daily:(h*60+m+new Date().getTimezoneOffset()+1440)%1440},"Günlük özet saatin kaydedildi.");
      };
      const subscribe = () => action("push", async () => {
        if (!pushAvailable) throw new Error(device.ios ? "iPhone’da Gitmapp’i ana ekrana ekleyip oradan aç." : "Bu tarayıcı telefon bildirimlerini desteklemiyor.");
        if (pushSetup?.error) {
          setPushSetup(null);
          throw new Error(pushSetup.error);
        }
        if (!pushSetup) return;
        const { key, registration, subscription: current } = pushSetup;
        const currentKey = current && new Uint8Array(current.options.applicationServerKey || []);
        if (current && !key.every((part, index) => part === currentKey[index])) {
          await current.unsubscribe();
          setPushSetup({ ...pushSetup, subscribed: false, subscription: null });
          setNotice("Cihaz kaydı yenilendi. Bildirimleri açmak için tekrar dokun.");
          return;
        }
        let subscription;
        try {
          subscription = current || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        } catch (error) {
          throw new Error(error.name === "NotAllowedError" ? "Telefon bildirimleri için tarayıcıdan izin ver." : "Telefon bildirimi açılamadı. Tekrar dene.");
        }
        await request("POST", "/push", subscription.toJSON());
        setPushSetup({ ...pushSetup, subscription, subscribed: true });
        setNotice("Telefon bildirimleri bu cihazda açık.");
      });
      const unsubscribe = () => action("push", async () => {
        const subscription = pushSetup?.subscription;
        if (!subscription) return;
        await request("DELETE", "/push?endpoint=" + encodeURIComponent(subscription.endpoint));
        await subscription.unsubscribe();
        setPushSetup({ ...pushSetup, subscription: null, subscribed: false });
        setNotice("Oti bildirimleri bu cihazda kapalı.");
      });
      const saveReminder = event => {
        event.preventDefault();
        action("reminder", async () => {
          const at = new Date(when);
          if (!Number.isFinite(at.getTime())) throw new Error("Hatırlatma tarihini ve saatini seç.");
          await request("POST", "/reminders", { ...context, id: crypto.randomUUID(), title, at: at.toISOString().replace(/\.\d{3}Z$/, "Z") });
          setManual(false);
          setTitle("");
          setWhen("");
          await load();
          setNotice("Hatırlatma kaydedildi.");
        });
      };
      const removeReminder = item => action("reminder", async () => {
        await request("DELETE", "/reminders/" + encodeURIComponent(item.id) + query(item.project));
        await load();
      });
      useEffect(() => {
        if (!endpoint) {
          setSysCtx({ capabilities: { skillsCatalogCount: 16, connectors: {} } });
          return;
        }
        const ctl = new AbortController();
        const screen = (location.hash || "#studio").replace(/^#/, "").split(/[/?]/)[0] || "studio";
        request("GET", "/context" + query(project, studio?.id, contextRef.current.conversation, contextRef.current.provider) + "&policy=" + encodeURIComponent(policy) + "&screen=" + encodeURIComponent(screen) + "&workspaceMode=" + encodeURIComponent(isAdmin ? workspaceMode : "musteri"), undefined, ctl.signal)
          .then(res => { if (!ctl.signal.aborted && res?.context) setSysCtx(res.context); })
          .catch(() => {});
        return () => ctl.abort();
      }, [project, studio?.id, policy, endpoint, isAdmin, workspaceMode]);

      useEffect(() => {
        if (!launchOpts) return;
        if (launchOpts.connection) showService(launchOpts.connection);
        if (launchOpts.approvals) void refreshQueue(true);
        if (launchOpts.fleetAgentId !== undefined) {
          const fid = String(launchOpts.fleetAgentId || "").trim();
          activeFleetAgentRef.current = fid;
          setActiveFleetAgent(fid);
          if (fid) setActiveFleetAgentName(String(launchOpts.fleetAgentName || window.__gmSelectedFleetAgent?.name || fid).trim());
        }
        if (multiVoice && launchOpts.dock !== undefined) {
          const nextDock = !!launchOpts.dock;
          setDocked(nextDock);
          try { localStorage.setItem("gmDotDocked", nextDock ? "1" : "0"); } catch {}
        }
        const reqTab = launchOpts.tab || launchOpts.canvas;
        if (reqTab) {
          const targetTab = ["design", "web", "branches", "notes"].includes(reqTab) ? reqTab : "design";
          setCanvasTab(targetTab);
          setCanvasOpen(true);
          setMobilePane("canvas");
          if (targetTab === "branches") void loadBranches(launchOpts.appId || "");
          if (targetTab === "notes") void loadNotes();
        }
        if (launchOpts.command) {
          void sendTextContent(String(launchOpts.command).slice(0, 4000), !!launchOpts.fromVoice);
        } else if (launchOpts.query) {
          if (reqTab === "web") void runWebSearch(launchOpts.query, launchOpts.url || "");
          else setDraft(String(launchOpts.query).slice(0, 4000));
        } else if (launchOpts.autoVoice && status === "closed" && !speechActive) {
          if (launchOpts.inlineCall) setMinimized?.(true);
          else setLiveMode(true);
          if (launchOpts.inlineCall && !anyVoiceEnabled && (!endpoint || snapshot)) {
            setCallRinging(false);
            window.GitmappDotAudio?.stopRinging?.();
            pendingAutoVoiceRef.current = false;
            dispatchEvent(new CustomEvent("gm:toast", {
              detail: endpoint ? "Oti ses bağlantısı şu anda hazır değil." : "Sesli Oti araması için giriş yapman gerekiyor."
            }));
            clearLaunchOpts?.();
            return;
          }
          if ((launchOpts.enterCallStage || launchOpts.autoVoice) && (anyVoiceEnabled || (endpoint && !snapshot))) {
            setCallRinging(true);
            window.GitmappDotAudio?.startRinging?.();
          }
          if (anyVoiceEnabled || !endpoint || snapshot) {
            pendingAutoVoiceRef.current = false;
            Promise.resolve(launchOpts.greeting).finally(() => {
              if (lifetime.current?.signal.aborted) return;
              liveActionHandlersRef.current.handleMicClick?.();
            });
          } else {
            pendingAutoVoiceRef.current = { greeting: launchOpts.greeting, ticket: callGate.current.begin() };
          }
        }
        clearLaunchOpts?.();
      }, [launchOpts]);

      useEffect(() => {
        if (!pendingAutoVoiceRef.current) return;
        if (status !== "closed" || speechActive) {
          pendingAutoVoiceRef.current = false;
          return;
        }
        if (anyVoiceEnabled || snapshot || !endpoint) {
          const waiting = pendingAutoVoiceRef.current;
          pendingAutoVoiceRef.current = false;
          Promise.resolve(waiting.greeting).finally(() => callGate.current.schedule(() => {
            if (lifetime.current?.signal.aborted) return;
            callGate.current.end();
            liveActionHandlersRef.current.handleMicClick?.();
          }, 0, waiting.ticket));
        }
      }, [anyVoiceEnabled, snapshot, endpoint, status, speechActive]);

      const submitLiveVerify = async targetUrl => {
        const clean = String(targetUrl || "").trim();
        if (!clean) return;
        setVerifyOpen(false);
        if (!endpoint) {
          void runWebSearch(clean, clean);
          return;
        }
        await action("verify", async () => {
          const res = await request("POST", "/verify-live", { url: clean });
          setLiveCheck(res);
          setNotice(res.ok ? res.summary : (res.error || res.summary || "Canlı adres doğrulanamadı."));
        });
      };

      const runLiveVerify = () => {
        const lastUrl = sysCtx?.capabilities?.lastHostingerDeploy?.liveUrl;
        if (lastUrl) {
          void submitLiveVerify(lastUrl);
          return;
        }
        setVerifyUrl(prev => prev || "https://");
        setVerifyOpen(true);
      };

      const projectOptions = projects || [];
      const activeProject = projectOptions.find(item => item.id === project) || null;
      const activeCtxLabel = activeProject
        ? (activeProject.title || activeProject.repo || "Proje")
        : studio ? (studio.title || "Açık çalışma") : "Yeni proje";
      const activeCtxRepo = activeProject && activeProject.repo && activeProject.repo !== activeCtxLabel
        ? activeProject.repo : "";
      const activeCtxBadge = activeProject
        ? (activeProject.branch || "main")
        : "Stüdyo";
      const showBrowserVoice = false;
      const current = snapshot?.work;
      const projectName = studio?.title || activeProject?.title || "Proje";
      const activeWorkCount = (liveScreen?.busy ? 1 : 0) + (active(current?.status) ? 1 : 0) + (current?.queued ? 1 : 0) + (pending ? 1 : 0);
      const intensity = activeWorkCount >= 3 ? 3 : activeWorkCount === 2 ? 2 : 1;
      const mood = window.GitmappDotAuroraState.resolveState({
        offline: !online, error: voiceFailed || status === "blocked" || browserPhase === "error",
        paused: voicePaused || muted, navigating, speaking: status === "speaking" || audioState.speaking,
        status: status === "closed" ? browserPhase : status,
        working: !!liveScreen?.busy || active(current?.status), thinking: pending === "chat",
        listening: speechActive || ["ready", "listening"].includes(status)
      });
      const phaseLabel = window.GitmappDotAuroraState.labels[mood] || "Hazırım";
      const orbLevel = Math.max(liveLevel, audioState.level || 0);
      const callActive = callGate.current.active || status !== "closed" || speechActive;
      useEffect(() => {
        if (!callActive) { setCallElapsed(0); return; }
        const startAt = Date.now();
        setCallElapsed(0);
        const timer = setInterval(() => {
          setCallElapsed(Math.max(0, Math.floor((Date.now() - startAt) / 1000)));
        }, 1000);
        return () => clearInterval(timer);
      }, [callActive]);
      useEffect(() => {
        const wasActive = prevCallActiveRef.current;
        if (callActive && !wasActive) {
          const now = Date.now();
          callStartAtRef.current = now;
          setVoiceEvents(prev => [...prev.slice(-11), { id: "ve-s-" + now, kind: "started", at: now, duration: 0 }]);
        } else if (!callActive && wasActive) {
          const now = Date.now();
          const dur = callStartAtRef.current ? Math.max(0, Math.floor((now - callStartAtRef.current) / 1000)) : 0;
          callStartAtRef.current = 0;
          setVoiceEvents(prev => [...prev.slice(-11), { id: "ve-e-" + now, kind: "ended", at: now, duration: dur }]);
        }
        prevCallActiveRef.current = callActive;
      }, [callActive]);
      const isLiveThinking = !!(pending === "chat" || audioState.thinking || studio?.busy || webState.loading);
      useEffect(() => {
        if (!isLiveThinking) { setThinkingElapsed(0); return; }
        const startAt = Date.now();
        setThinkingElapsed(0);
        const timer = setInterval(() => {
          setThinkingElapsed(Math.max(0, Math.floor((Date.now() - startAt) / 1000)));
        }, 1000);
        return () => clearInterval(timer);
      }, [isLiveThinking]);
      const formatCallTime = sec => {
        const s = Math.max(0, Math.floor(Number(sec) || 0));
        return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
      };
      const formatClockTime = ts => {
        try { return new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit" }).format(ts); }
        catch { return ""; }
      };
      const formatRelativeShort = ts => {
        if (window.__gmChrome?.relativeTimeShort) return window.__gmChrome.relativeTimeShort(ts);
        const diff = Date.now() - Number(ts || 0);
        if (!Number.isFinite(diff) || diff < 0) return "";
        if (diff < 60000) return "şimdi";
        if (diff < 3600000) return Math.floor(diff / 60000) + " dk";
        return Math.floor(diff / 3600000) + " sa";
      };
      const OTI_QUICK_COMMANDS = [
        { cmd: "/ara", label: "Web’de araştır", hint: "Güncel kaynakları bul", icon: "globe", run: () => { chooseIntent("web"); } },
        { cmd: "/gorsel", label: "Görsel üret", hint: "Tasarım görseli oluştur", icon: "image", run: () => { chooseIntent("image"); } },
        { cmd: "/gelistir", label: "Geliştirme modu", hint: "Kod ve adım paneli aç", icon: "code", run: () => { setPaneLayout("split"); setComposerRoute("dev"); setFlowTab("steps"); } },
        { cmd: "/tasarla", label: "Tasarım bölmesi", hint: "Canlı önizleme ile düzenle", icon: "palette", run: () => { setPaneLayout("studio3"); setComposerRoute("design"); setMobilePaneTab("design"); } },
        { cmd: "/durum", label: "Durumu özetle", hint: "Aktif işi tek bakışta gör", icon: "sparkles", run: () => { void sendTextContent("Ne durumdayız"); } },
        { cmd: "/kontrol", label: "Canlı siteyi kontrol et", hint: "Erişim ve sağlık taraması", icon: "radar", run: () => { void runLiveVerify(); } },
        { cmd: "/dallar", label: "Dallar ve PR’lar", hint: "Git durumunu yönet", icon: "branch", run: () => { openCanvasSection("branches"); } },
        { cmd: "/not", label: "Notlarım", hint: "Kayıtlı notlara geç", icon: "edit", run: () => { openCanvasSection("notes"); } },
        { cmd: "/ekran", label: "Ekran görüntüsü ekle", hint: "Cihazdan görsel yükle", icon: "upload", run: () => { dotFileRef.current?.click(); } }
      ];
      const slashQuery = draft.startsWith("/") && !draft.includes("\n") && !/\s/.test(draft) ? draft.toLocaleLowerCase("tr-TR") : "";
      const slashVisible = slashOpen || (!!slashQuery && draft.length <= 20);
      const slashMatches = slashQuery
        ? OTI_QUICK_COMMANDS.filter(c => c.cmd.includes(slashQuery) || c.label.toLocaleLowerCase("tr-TR").includes(slashQuery.slice(1)))
        : OTI_QUICK_COMMANDS;
      const runSlashCommand = item => {
        if (!item) return;
        setSlashOpen(false);
        setSlashIdx(0);
        setDraft("");
        item.run();
        requestAnimationFrame(() => composer.current?.focus({ preventScroll: true }));
      };
      const workbenchMod = window.GitmappAntigravityWorkbench || null;
      const activeMention = workbenchMod?.parseActiveMention?.(draft) || (() => {
        const m = String(draft || "").match(/(?:^|\s)@([a-zA-Z0-9çğıöşüÇĞİÖŞÜ_.:/-]{0,36})$/);
        if (!m) return null;
        const q = m[1] || "";
        return { query: q, normQuery: q.toLocaleLowerCase("tr-TR"), start: draft.length - q.length - 1, token: "@" + q };
      })();
      const mentionVisible = !slashVisible && (mentionOpen || !!activeMention);
      const mentionMatches = useMemo(() => {
        if (!mentionVisible) return [];
        const q = String(activeMention?.query || "").toLocaleLowerCase("tr-TR");
        const baseItems = (workbenchMod?.filterMentions ? workbenchMod.filterMentions(activeMention?.query || "", []) : [])
          .slice(0, 6)
          .map(it => ({ tag: it.tag || it.label, label: it.label || it.tag, desc: it.desc || "", icon: it.icon || "sparkles", raw: it }));
        const ctxItems = [];
        if (activeProject?.title || studio?.title) {
          const pName = activeProject?.title || studio?.title;
          ctxItems.push({ tag: "@" + pName.replace(/\s+/g, "-").toLowerCase(), label: pName, desc: "Aktif proje bağlamı", icon: "folder" });
        }
        if (activeProject?.branch) {
          ctxItems.push({ tag: "@" + activeProject.branch, label: activeProject.branch, desc: "Aktif çalışma dalı", icon: "branch" });
        }
        const caps = window.GitmappCaptureStore?.list?.() || [];
        for (const c of caps.slice(0, 2)) {
          if (c?.title) ctxItems.push({ tag: "@kaynak", label: c.title, desc: "Yakalanan kaynak", icon: "globe" });
        }
        const fallback = [
          { tag: "@proje", label: "Aktif proje", desc: "Açık proje durumunu ekle", icon: "folder" },
          { tag: "@dal", label: "Çalışma dalı", desc: "Aktif dal ve PR bilgisini ekle", icon: "branch" },
          { tag: "@tasarim", label: "Tasarım", desc: "Renk, tipografi ve düzen bağlamı", icon: "palette" },
          { tag: "@hata", label: "Son hata", desc: "Canlı hata kaydını incelet", icon: "alert" }
        ];
        const merged = [...ctxItems, ...baseItems, ...(baseItems.length ? [] : fallback)];
        const seen = new Set();
        const unique = merged.filter(it => {
          const k = (it.tag + "|" + it.label).toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        if (!q) return unique.slice(0, 8);
        return unique.filter(it => (it.tag + " " + it.label + " " + it.desc).toLocaleLowerCase("tr-TR").includes(q)).slice(0, 8);
      }, [mentionVisible, activeMention?.query, activeProject?.title, activeProject?.branch, studio?.title]);
      const applyMentionItem = item => {
        if (!item) return;
        let next = "";
        if (activeMention && workbenchMod?.applyMentionSelection && item.raw) {
          next = workbenchMod.applyMentionSelection(draft, activeMention, item.raw);
        } else if (activeMention) {
          next = draft.slice(0, activeMention.start) + item.tag + " ";
        } else {
          next = (draft ? draft.replace(/\s*$/, " ") : "") + item.tag + " ";
        }
        setDraft(next);
        setMentionOpen(false);
        setMentionIdx(0);
        requestAnimationFrame(() => composer.current?.focus({ preventScroll: true }));
      };
      const cycleComposerRoute = () => {
        const order = ["auto", "dev", "design", "chat"];
        const next = order[(order.indexOf(composerRoute) + 1) % order.length];
        setComposerRoute(next);
      };
      const orbProvider = activeVoiceProvider || connectingVoiceProvider || "";
      const orbFallback = !!voiceFallback;
      const orbSwitchSeq = voiceFallback?.seq || 0;
      const activeVoiceLabel = activeVoiceProvider ? VOICE_PROVIDERS[activeVoiceProvider] : "";
      const displayedVoiceIssue = voiceIssue || (liveMode && !callActive && cloudVoiceBlocked && !canResumeVoice ? {
        kind: "quota", message: "Bugünkü bulut sesli görüşme sınırına ulaştın. Yazarak devam edebilirsin."
      } : null);
      const voiceProviderStatus = activeVoiceProvider
        ? (voiceFallback ? "Otomatik yedek · " : "") + activeVoiceLabel + " · " + phaseLabel
        : connectingVoiceProvider
          ? (voiceFallback ? "Otomatik yedek · " : "") + VOICE_PROVIDERS[connectingVoiceProvider] + " bağlanıyor…"
          : canResumeVoice ? "Görüşme duraklatıldı. Devam et ile sürdürebilirsin."
          : geminiVoiceEnabled && openaiVoiceEnabled ? "Sesli görüşme Başlat ile açılır; bağlantı kesilirse yedek ses devreye girer."
          : geminiVoiceEnabled ? "Sesli görüşme Başlat ile açılır."
          : openaiVoiceEnabled ? "Sesli görüşme Başlat ile açılır."
          : "Canlı ses bağlantısı bu hesap veya cihazda kullanılamıyor.";
      const conn = sysCtx?.capabilities?.connectors;
      const lastLive = sysCtx?.capabilities?.lastHostingerDeploy?.liveUrl;
      const stageIdx = lastLive ? 5 : liveScreen?.hasDocument ? 3 : liveScreen?.busy ? 2 : liveScreen?.studioOpen ? 2 : 1;
      const steps = [[1, "Fikir", "Ana sayfaya dön ve fikrini anlat"], [2, "Üretim", "Yazdığını Stüdyo’da üret"], [3, "Önizle", "Canlı önizlemeyi aç"], [4, "Kontrol", "Uygulamayı kontrol et"], [5, "Yayın", "Yayına hazırla"]];
      const runStageAction = stage => {
        if (stage === 1) {
          if ((location.hash || "#ana").startsWith("#ana")) composer.current?.focus();
          else location.hash = "#ana";
        } else if (stage === 2) {
          if (draft.trim().length >= 8) runStudioTaskNow(draft.trim(), "app", !studioBridge.current());
          else if (activeBlueprint?.prompt?.trim().length >= 8) launchBlueprint(activeBlueprint);
          else location.hash = "#studio";
        } else if (stage === 3) {
          if (!studioRef.current && !liveScreen?.hasDocument) {
            setCanvasTab("design");
            setCanvasOpen(true);
            setMobilePane("canvas");
            setNotice("Proje taslağını düzenleyebilirsin.");
            return;
          }
          studioBridge.configure?.("onizleme_ac");
        } else if (stage === 4) {
          if (!studioRef.current && !liveScreen?.hasDocument) {
            setNotice("Kontrol için önce bir tasarım taslağı oluştur veya canlı adres gir.");
            setCanvasTab("web");
            setCanvasOpen(true);
            setMobilePane("canvas");
            return;
          }
          studioBridge.configure?.("kontrol_et");
        } else if (stage === 5) {
          studioBridge.configure?.("yayin_hazirla");
        }
      };
      const codeTaskLabel = project ? "Kod görevi olarak ver" : studio ? "Stüdyo’ya görev olarak ver" : "Yeni proje olarak başlat";
      const giveCodeTask = () => {
        setMenu(null);
        const clean = draft.trim();
        if (clean.length < 8) {
          setNotice("Önce yapmak istediğin görevi birkaç kelimeyle kutuya yaz (en az 8 karakter).");
          requestAnimationFrame(() => composer.current?.focus());
          return;
        }
        if ((policy === "auto" || policy === "turbo") && !project) runStudioTaskNow(clean, "app", !studioBridge.current());
        else setProposal({ id: crypto.randomUUID(), kind: !project && !studioBridge.current() ? "new_project" : "work", targetKind: "app", text: clean });
      };
      const viewport = () => ({ width: window.visualViewport?.width || window.innerWidth, height: window.visualViewport?.height || window.innerHeight,
        offsetLeft: window.visualViewport?.offsetLeft || 0, offsetTop: window.visualViewport?.offsetTop || 0 });
      const movePanel = position => {
        const bounds = panel.current?.getBoundingClientRect();
        if (!bounds || docked) return;
        const pos = window.GitmappDotAuroraState.clampPosition(position, bounds, viewport());
        const nx = Math.round(pos.x), ny = Math.round(pos.y);
        setDragOffset(prev => (prev && prev.x === nx && prev.y === ny ? prev : { x: nx, y: ny }));
      };
      useEffect(() => {
        const fit = () => { if (!docked && panel.current && dragOffset) movePanel(panel.current.getBoundingClientRect()); };
        addEventListener("resize", fit); window.visualViewport?.addEventListener("resize", fit);
        window.visualViewport?.addEventListener("scroll", fit);
        fit();
        return () => { removeEventListener("resize", fit); window.visualViewport?.removeEventListener("resize", fit); window.visualViewport?.removeEventListener("scroll", fit); };
      }, [docked, minimized, canvasOpen, liveMode, !!dragOffset]);
      const onHeadPointerDown = event => {
        if (docked || event.button > 0 || event.target.closest?.("button, a, input, select, textarea, [role='menu']")) return;
        dragCleanup.current?.();
        const bounds = panel.current.getBoundingClientRect(), startX = event.clientX, startY = event.clientY;
        setDragging(true);
        const onMove = ev => {
          if (ev.pointerId !== event.pointerId) return;
          movePanel({ x: bounds.left + ev.clientX - startX, y: bounds.top + ev.clientY - startY });
        };
        const onUp = () => {
          setDragging(false); window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp); window.removeEventListener("pointercancel", onUp);
          dragCleanup.current = null;
        };
        dragCleanup.current = onUp;
        window.addEventListener("pointermove", onMove); window.addEventListener("pointerup", onUp); window.addEventListener("pointercancel", onUp);
      };
      const onHeadKeyDown = event => {
        if (event.target !== event.currentTarget || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
        event.preventDefault(); event.stopPropagation();
        const b = panel.current.getBoundingClientRect(), step = event.shiftKey ? 32 : 12;
        movePanel({ x: b.left + (event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0),
          y: b.top + (event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0) });
      };
      const onOrbPointerDown = event => {
        dragCleanup.current?.();
        const startX = event.clientX;
        const startY = event.clientY;
        const rect=event.currentTarget.getBoundingClientRect();
        const origRight = window.innerWidth - rect.right;
        const origBottom = window.innerHeight - rect.bottom;
        let moved = false;
        const onMove = ev => {
          if (Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) > 5) moved = true;
          if (!moved) return;
          const nextRight = Math.max(10, Math.min(window.innerWidth - 66, origRight - (ev.clientX - startX)));
          const nextBottom = Math.max(12, Math.min(window.innerHeight - 66, origBottom - (ev.clientY - startY)));
          setOrbPos({ right: nextRight, bottom: nextBottom });
        };
        const onUp = () => {
          orbDragRef.current = moved;
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onUp);
          dragCleanup.current = null;
        };
        orbDragRef.current = false;
        dragCleanup.current = onUp;
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
      };
      React.useLayoutEffect(()=>{
        const vp=window.visualViewport, node=panel.current;
        if(!node || !vp || minimized)return;
        let raf=0, lastH=-1, lastT=-1, cleared=false;
        const sync=()=>{
          raf=0;
          if(vp.scale>1.02){
            if(!cleared){cleared=true;lastH=-1;lastT=-1;node.style.removeProperty("--oti-height");node.style.removeProperty("--oti-top")}
            return;
          }
          cleared=false;
          const h=Math.round(vp.height), t=Math.round(vp.offsetTop||0);
          if(h!==lastH){lastH=h;node.style.setProperty("--oti-height",h+"px")}
          if(t!==lastT){lastT=t;node.style.setProperty("--oti-top",t+"px")}
        };
        const sched=()=>{if(!raf)raf=requestAnimationFrame(sync)};
        sync();vp.addEventListener("resize",sched,{passive:true});vp.addEventListener("scroll",sched,{passive:true});
        return ()=>{if(raf)cancelAnimationFrame(raf);vp.removeEventListener("resize",sched);vp.removeEventListener("scroll",sched)};
      },[minimized]);
      const fitComposer = el => {
        if (!el) return;
        if (window.GitmappAutoSizeTextarea) { window.GitmappAutoSizeTextarea(el, 148); return; }
        el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 148) + "px";
      };
      React.useLayoutEffect(() => {
        if (!draft && composer.current) composer.current.style.height = "";
        else fitComposer(composer.current);
      }, [draft,minimized,rail,canvasOpen]);
      const useSuggestion = text => { setDraft(text); requestAnimationFrame(() => { fitComposer(composer.current); composer.current?.focus(); }); };
      const menuItem = (icon, label, onClick, extra = {}) => html`<button type="button" role="menuitem" class="gm-dot-mi" disabled=${extra.disabled}
        onClick=${() => { setMenu(null); onClick(); }}><${Icon} n=${icon} s=${16}/><span>${label}</span>${extra.hint && html`<small>${extra.hint}</small>`}</button>`;
      const suggestions = isGit ? [
        "Yönetim & SLA durumunu özetle",
        "Core Agent ve Filo taraması",
        "Acil e-postaları ve siparişleri kontrol et"
      ] : [
        "Maillerimi özetle",
        project ? "Açık projeyi geliştirelim" : "Emlakçı mobil uygulaması",
        "Yarın 10:00’da bana hatırlat"
      ];
      const gameStarters = (window.GitmappInspiration?.STUDIO_INSPIRATION_CARDS?.game || [])
        .map(g => ({ ...g, name: g.name || g.title, desc: g.desc || g.sub }));
      const baseTemplates = Array.isArray(templates) ? templates : [];
      const allTemplates = [...baseTemplates, ...gameStarters.filter(g => !baseTemplates.some(t => t.id === g.id))];
      const goalTemplates = selectedGoal
        ? allTemplates.filter(t => (t.kind || "app") === selectedGoal).slice(0, 12)
        : [];
      const filteredTemplates = allTemplates.filter(t => {
        if (tplCollection && Editorial?.matchesCollection && !Editorial.matchesCollection(t, tplCollection)) return false;
        if (tplKind !== "all" && (t.kind || "app") !== tplKind) return false;
        const q = tplQuery.trim().toLowerCase();
        if (!q) return true;
        return [t.name, t.sector, t.desc, ...(t.feat || [])].filter(Boolean).join(" ").toLowerCase().includes(q);
      });
      const lastMsg = messages.at(-1);
      const hideRedundantProposal = proposal?.kind === "new_project" && !studio && !project && !proposal.edited && !!lastMsg?.blueprint;

      const selectContextOption = nextProjectId => {
        setMenu(null);
        setProject(nextProjectId);
        requestAnimationFrame(() => ctxBtnRef.current?.focus());
      };
      const onContextTriggerKeyDown = event => {
        if (["ArrowDown", "Enter", " "].includes(event.key) && menu !== "context") {
          event.preventDefault();
          setMenu("context");
        }
      };
      const onContextListKeyDown = event => {
        const items = [...(ctxListRef.current?.querySelectorAll('[role="option"], .gm-dot-ctx-tpl') || [])];
        if (!items.length) return;
        const idx = items.indexOf(document.activeElement);
        if (event.key === "ArrowDown") {
          event.preventDefault();
          items[(idx + 1) % items.length]?.focus();
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          items[(idx - 1 + items.length) % items.length]?.focus();
        } else if (event.key === "Home") {
          event.preventDefault();
          items[0]?.focus();
        } else if (event.key === "End") {
          event.preventDefault();
          items.at(-1)?.focus();
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setMenu(null);
          ctxBtnRef.current?.focus();
        }
      };

      const myAppList = snapshot?.myApps?.length ? snapshot.myApps : (Array.isArray(myApps) ? myApps : []);
      const canAnyMic = anyVoiceEnabled;
      const canStartVoice = canAnyMic && (!cloudVoiceBlocked || canResumeVoice);
      const briefPrompt = [activeBlueprint.title, activeBlueprint.prompt || activeBlueprint.summary,
        activeBlueprint.modules?.length ? "Modüller: " + activeBlueprint.modules.join(", ") : ""]
        .filter(Boolean).join("\n").trim();
      const openCanvasSection = (tab, opts = null) => {
        setCanvasTab(tab);
        setCanvasOpen(true);
        setMobilePane("canvas");
        window.GitmappDotAudio?.cue?.("preview");
        if (tab === "branches") {
          void loadBranches(opts?.appId || "", opts?.source || "", {
            selectBranch: opts?.branch || "",
            keepPreview: !!opts?.keepPreview
          });
        }
        if (tab === "notes") void loadNotes();
      };

      const bridge = !project && sharedConversation?.scope===conversationScope ? sharedConversation : null;
      const live = bridge?.progress?.();
      const flow = !project && studio?.id && progress?.session===studio.id ? progress : null;
      const workingNow=!!(pending||bridge?.busy||activeWorkCount||webState.loading);
      const staleFlow = flow?.status && !/^Çalışıyor$/i.test(flow.status) ? flow.status : null;
      const phase=pending==="image"?"Görsel oluşturuluyor":webState.loading?"Web araştırılıyor":studio?.busy?(flow?.status||"Stüdyo çalışıyor"):(staleFlow||live?.status||phaseLabel);
      const outputAudio = html`<audio key="oti-output" data-oti-output="true" ref=${audio} autoPlay playsInline></audio>`;
      if (minimized) {
        const dockOwned = !isAdmin && typeof window !== "undefined" && !!window.GitmappOtiDock;
        if (dockOwned) return html`<${React.Fragment}>${outputAudio}<//>`;
        const isRingingLive = !!(callRinging || status === "connecting" || connectingVoiceProvider);
        const greetPreview = window.GitmappDotAudio?.timeGreeting?.()?.split(".")[0] || "Bağlantı kuruluyor";
        const badgeCount = unread + (proposal ? 1 : 0) + (workingNow ? 1 : 0);
        const isNarrowMob = typeof window !== "undefined" && !!window.matchMedia?.("(max-width: 820px)")?.matches;
        const showMiniOrb = isRingingLive || callActive || workingNow || badgeCount > 0;
        if (!showMiniOrb) return html`<${React.Fragment}>${outputAudio}<//>`;
        return html`<${React.Fragment}>${outputAudio}<div class="gm-dot-orb-wrap gm-aurora-orb-wrap" data-oti-working=${workingNow} data-oti-live=${callActive ? "true" : "false"} data-oti-ringing=${isRingingLive ? "true" : "false"}>
          ${isRingingLive && html`<div class="gm-dot-mini-call-controls is-ringing" role="status" aria-live="polite" aria-label="Oti’ye bağlanıyor">
            <span class="gm-mini-3d-phone-wrap" aria-hidden="true">
              <span class="gm-mini-3d-ripples"></span>
              <span class="gm-mini-3d-ripples r2"></span>
              <span class="gm-mini-3d-phone"><${CallIcon} kind="phone" size=${15}/></span>
            </span>
            <span class="gm-mini-call-meta">
              <strong class="gm-shimmer-text">Bağlanıyor…</strong>
              <small>${greetPreview}</small>
            </span>
            <button type="button" class="gm-dot-mini-act is-end" aria-label="Aramayı iptal et" title="Aramayı iptal et" onClick=${() => stopVoice()}><${CallIcon} kind="end" size=${15}/></button>
          </div>`}
          ${!isRingingLive && callActive && html`<div class="gm-dot-mini-call-controls is-connected" role="group" aria-label="Aktif Oti görüşme kontrolleri">
            <span class="gm-mini-connected-dot" aria-hidden="true"></span>
            <span class="gm-mini-connected-lbl">Bağlı</span>
            <time class="gm-dot-mini-timer" aria-label="Görüşme süresi">${formatCallTime(callElapsed)}</time>
            <button type="button" class=${"gm-dot-mini-act" + (muted ? " is-muted" : "")} aria-pressed=${muted} aria-label=${muted ? "Mikrofonu aç" : "Mikrofonu sessize al"} title=${muted ? "Mikrofonu aç (M)" : "Mikrofonu sessize al (M)"} onClick=${toggleCallMic}><${CallIcon} kind=${muted ? "mic-off" : "mic"} size=${15}/></button>
            <button type="button" class="gm-dot-mini-act is-end" aria-label="Görüşmeyi bitir" title="Görüşmeyi bitir" onClick=${() => stopVoice()}><${CallIcon} kind="end" size=${15}/></button>
          </div>`}
          <button type="button" class="gm-dot-mini-orb gm-aurora-mini" data-mood=${isRingingLive ? "connecting" : mood} data-voice-provider=${orbProvider || undefined} data-voice-fallback=${voiceFallback ? voiceFallback.from + "->" + voiceFallback.to : undefined} aria-label=${`${assistantName} · ${isRingingLive ? "Bağlanıyor" : phaseLabel}${callActive && !muted ? " · Mikrofon açık" : ""}${voiceFallback ? " · Yedek motor: " + VOICE_PROVIDERS[voiceFallback.to] : ""}`} title=${`${assistantName} · ${isRingingLive ? "Bağlanıyor" : phaseLabel}${voiceFallback ? " · Yedek motor: " + VOICE_PROVIDERS[voiceFallback.to] : ""}`}
            style=${!isNarrowMob && orbPos?{top:"auto",right:"min("+orbPos.right+"px,calc(100% - 64px))",bottom:"min("+orbPos.bottom+"px,calc(var(--app-h) - 64px))"}:undefined}
            onPointerDown=${onOrbPointerDown}
            onClick=${() => { if (orbDragRef.current) { orbDragRef.current = false; return; } if (isRingingLive || callActive) stopVoice(); else handleMicClick(); }}>
            ${voiceFallback && html`<span class="gm-mini-switch-dot" aria-hidden="true"></span>`}
            <${Orb} state=${isRingingLive ? "connecting" : mood} level=${orbLevel} size=${isNarrowMob?40:52} provider=${orbProvider} fallback=${orbFallback} switchSeq=${orbSwitchSeq}/><span class="gm-dot-mini-label">${isRingingLive ? "Bağlanıyor…" : callActive ? formatCallTime(callElapsed) + " · " + phaseLabel : phase}</span>
            ${badgeCount > 0 && html`<span class="gm-dot-mini-badge">${badgeCount}</span>`}
          </button>
        </div><//>`;
      }

      const showFlow = flowOpen && !canvasOpen && !liveMode;
      const artPosition=art?.after?messages.findIndex(item=>item.id===art.after):-1;
      const artCard=art&&html`<figure class="oti-art">
                  <img src=${art.images[art.index]} alt=${art.prompt}/>
                  <figcaption><span>${art.prompt}</span><a href=${art.images[art.index]} download="Oti">Görseli indir</a></figcaption>
                  ${art.images.length>1&&art.images.map((url,index)=>html`<button type="button" key=${index} aria-pressed=${art.index===index} aria-label=${"Görsel "+(index+1)} onClick=${()=>setArt({...art,index})}><img src=${url} alt=""/></button>`)}
                </figure>`;
      const history=(rail?studioBridge.history?.()||[]:[]).filter(item=>!filter||item.name.toLocaleLowerCase("tr-TR").includes(filter.toLocaleLowerCase("tr-TR")));
      const narrow=()=>window.matchMedia?.("(max-width: 999px)")?.matches;
      const fold=()=>{if(narrow())setRail(false)};
      const go=target=>{fold();setMinimized?.(true);studioBridge.go?.(target)};
      const chooseIntent=value=>{fold();setSelectedGoal(null);setIntent(value);setCanvasOpen(false);requestAnimationFrame(()=>composer.current?.focus({preventScroll:true}))};
      const preview=async()=>{
        if(!studio?.hasDocument||studioBridge.current()?.id!==studio.id){setError("Önizleme için açık bir proje gerekli.");return}
        setMinimized?.(true);
        const result=await studioBridge.configure?.("onizleme_ac");
        if(result?.error){setError(result.error);setMinimized?.(false)}
        else if(result)setMinimized?.(true);
      };
      const statusNames = {running:"Sürüyor",completed:"Tamamlandı",failed:"Hata",waiting:"Bekliyor",cancelled:"İptal edildi",closed:"Sona erdi"};
      const showDevPane = (paneLayout === "split" || paneLayout === "studio3") && !canvasOpen && !liveMode;
      const showDesignPane = paneLayout === "studio3" && !canvasOpen && !liveMode;
      const activeLayoutMode = showDesignPane ? "studio3" : showDevPane ? "split" : "chat";
      const livePreviewHtml = (showDevPane || showDesignPane || studioTick >= 0) ? (studioBridge.previewHtml?.() || window.__gmStudio?.getPreviewHtml?.() || "") : "";
      const panelClass = "gm-dot gm-dot-aurora oti-conversation" + (showDevPane ? " with-studio-flow" : "") + (showDesignPane ? " with-design-pane" : "") + (liveMode ? " gm-dot-live-mode" : "") + (docked ? " is-docked" : "") + (canvasOpen ? " is-canvas" : "") + (dragging ? " is-dragging" : "");
      const panelStyle = {
        ...(multiVoice && !docked && dragOffset ? { left: dragOffset.x + "px", top: dragOffset.y + "px", right: "auto", bottom: "auto", transform: "none" } : {}),
        "--oti-chat-pct": paneWidths.chat + "%",
        "--oti-dev-pct": paneWidths.dev + "%"
      };

      const dotChatMode = (ready || speechActive) ? "voice" : /doğrula|test/i.test(phase || "") ? "verify" : /plan/i.test(phase || "") ? "plan" : ((policy === "auto" || policy === "turbo") && (pending || audioState.thinking)) ? "turbo" : (pending || audioState.thinking) ? "build" : "chat";
      return html`<${React.Fragment}>${outputAudio}<aside role="dialog" aria-modal=${canvasModal ? "true" : "false"} data-no-gesture="true" aria-label=${assistantName} class=${panelClass} data-oti-chat="oti" data-look=${look} data-chat-mode=${dotChatMode} data-layout-mode=${activeLayoutMode} data-dev-in-design=${showDevInDesign ? "open" : "collapsed"} data-expanded-pane=${expandedPane || ""} data-mobile-tab=${mobilePaneTab} style=${panelStyle} ref=${panel} tabindex="-1"
        data-rail=${rail} data-working=${workingNow} data-notice=${!!notice||!!receipt} data-history=${messages.length > 0 || !!proposal || !!pending} data-voice=${status} data-voice-provider=${activeVoiceProvider || undefined} data-voice-model=${activeVoiceModel || undefined} data-voice-fallback=${voiceFallback ? voiceFallback.from + "->" + voiceFallback.to : undefined} data-voice-issue=${!!displayedVoiceIssue} data-mood=${mood} data-intensity=${String(intensity)} data-pane=${mobilePane}
        onKeyDown=${event => {
          if (event.key !== "Escape") {
            event.stopPropagation();
            if (callActive && !event.ctrlKey && !event.metaKey && !event.altKey) {
              const tag = String(event.target?.tagName || "").toLowerCase();
              const editable = tag === "input" || tag === "textarea" || tag === "select" || !!event.target?.isContentEditable;
              if (!editable) {
                const k = String(event.key || "").toLowerCase();
                if (k === "m") { event.preventDefault(); toggleCallMic(); }
                else if (k === "s") { event.preventDefault(); toggleAutoSpeak(); }
                else if (k === "p") { event.preventDefault(); pauseCall(); }
              }
            }
            return;
          }
          event.stopPropagation();
          if (slashOpen) { setSlashOpen(false); return; }
          if (mentionOpen) { setMentionOpen(false); return; }
          if (designQuickOpen) { setDesignQuickOpen(false); return; }
          if (expandedPane) { setExpandedPane(null); return; }
          if (rail && narrow()) {setRail(false);return}
          if (menu) { const wasCtx = menu === "context"; setMenu(null); if (wasCtx) ctxBtnRef.current?.focus(); return; }
          if (verifyOpen) { setVerifyOpen(false); return; }
          if (diagOpen) { setDiagOpen(false); return; }
          if (templatesOpen) { setTemplatesOpen(false); return; }
          if (remindersOpen) { setRemindersOpen(false); return; }
          if (canvasOpen) { setCanvasOpen(false); composer.current?.focus({preventScroll:true}); return; }
          setMinimized?.(true);
        }}>
        ${window.__gmChrome?.OtiNightVeil && html`<${window.__gmChrome.OtiNightVeil} active=${true} ambient=${true} otiLive=${true} mood=${mood || (workingNow ? "working" : "idle")} scope="oti" enabled=${typeof GS === "undefined" || GS.otiNightVeil !== false}/>`}
        ${rail && html`<nav class="oti-rail" aria-label="Oti menüsü" data-scrolled=${railScrolled ? "true" : "false"}>
          <div class="oti-brand"><strong>Gitmapp</strong><button type="button" aria-label="Menüyü gizle" onClick=${()=>setRail(false)}><${Icon} n="chevLeft" s=${20}/></button></div>
          <label><${Icon} n="search" s=${18}/><input type="search" aria-label="Sohbet ve proje ara" placeholder="Ara" value=${filter} onInput=${e=>setFilter(e.target.value)}/></label>
          <div class="oti-rail-list" onScroll=${e => { const on = e.currentTarget.scrollTop > 10; if (on !== railScrolled) setRailScrolled(on); }}>
            ${!filter&&html`<button type="button" aria-current="page" onClick=${()=>{setCanvasOpen(false);fold()}}><${DotMark} size=${23}/>Sohbet</button>
              ${[...(endpoint?[["bell","Bildirimler"+(unread?" · "+unread:""),()=>{setRail(false);setRemindersOpen(true)}]]:[]),["radar","Arka Plan Takibi"+(localActivity.some(x=>x.level==="error")?" · !":""),()=>{setRail(false);setDiagOpen(true)}],["layers","Çalışmalarım",()=>go("uygulamalarim")],["globe","Haberler",()=>go("gunluk")],["edit","Notlar",()=>{fold();openCanvasSection("notes")}],["mail","Posta",()=>go("posta")],...(stageApi?[["kanban","Sunumlar",()=>{fold();stageApi.openStage("sunum")}]]:[]),["link","Bağlantılar",()=>{fold();showService()}],["sliders","Özelleştir",()=>{fold();setMenu("colors")}]].map(([icon,name,fn])=>html`<button type="button" key=${name} onClick=${fn}><${Icon} n=${icon} s=${20}/>${name}</button>`)}`}
            ${!filter && ((liveOpenDevs?.summary?.activeCount || 0) > 0 || studio?.busy) && html`<div class="thread-active-group" aria-label="Aktif geliştirmeler">
              <div class="thread-active-group-title">Aktif geliştirmeler</div>
              ${studio?.busy && html`<button type="button" onClick=${() => { fold(); setFlowTab("steps"); setFlowOpen(true); }}><span class="gm-live-icon" aria-hidden="true"></span><span class="gm-live-text is-running">${studio.title || "Stüdyo üretimi sürüyor"}</span></button>`}
              ${(liveOpenDevs?.activeJobs || []).slice(0, 3).map(j => html`<button type="button" key=${"rj:" + j.id} onClick=${() => { fold(); setFlowTab("steps"); setFlowOpen(true); }}><span class="gm-live-icon" aria-hidden="true"></span><span class="gm-live-text is-running">${j.label || "Geliştirme sürüyor"}</span></button>`)}
              ${(liveOpenDevs?.openPulls || []).slice(0, 4).map(pr => html`<button type="button" key=${"rp:" + pr.appId + ":" + pr.number} onClick=${() => { fold(); setFlowTab("git"); setFlowOpen(true); void loadBranches(pr.appId); }}><span class="gm-live-icon is-pr" aria-hidden="true"></span><span class="gm-live-text is-pr">${pr.appTitle || "Proje"} · PR #${pr.number}</span></button>`)}
              ${(liveOpenDevs?.activeBranches || []).slice(0, 4).map(b => html`<button type="button" key=${"rb:" + b.appId + ":" + b.branch} onClick=${() => { fold(); setFlowTab("git"); setFlowOpen(true); void loadBranches(b.appId); }}><span class="gm-live-icon" aria-hidden="true"></span><span class="gm-live-text is-running">${b.appTitle || "Proje"} · ${b.branch}</span></button>`)}
            </div>`}
            <h3>${filter?"Sonuçlar":"Son sohbetler ve projeler"}</h3>
            ${history.length ? history.map(item=>html`<button type="button" key=${item.key} aria-current=${item.active?"true":undefined} onClick=${async()=>{if(await studioBridge.openHistory(item.key)){fold();setFilter("");setMinimized?.(true)}}}>
              <span class=${item.live ? ("gm-live-text is-" + item.live) : undefined}>${item.name}</span>${item.unread && html`<i aria-label="Okunmadı" role="img"></i>`}</button>`) : html`<p>${filter?"Sonuç bulunamadı.":"İlk sohbetin burada görünecek."}</p>`}
          </div>
          <div class="oti-rail-foot">
            <button class="oti-create" type="button" disabled=${!!pending} onClick=${()=>{fold();studioBridge.newChat?.()}}><${Icon} n="plus" s=${19}/>Yeni sohbet</button>
          </div>
        </nav>`}
        ${rail&&html`<button type="button" class="oti-shade" aria-label="Menüyü kapat" onClick=${()=>setRail(false)}></button>`}
        <span class="gm-dot-grabber" hidden aria-hidden="true"></span>
        <header class="gm-dot-head">
          ${!rail&&html`<button type="button" class="gm-dot-ib oti-menu-toggle" aria-label="Oti menüsünü aç" onClick=${()=>setRail(true)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 16h10"/></svg></button>`}
          <span class=${"gm-dot-mark" + (ready || speechActive || audioState.speaking ? " is-live" : pending === "chat" || audioState.thinking ? " is-thinking" : "")} style=${{ "--gm-voice-level": liveLevel }} title="Oti" aria-hidden="true">
            <${Orb} state=${mood} level=${orbLevel} size=${34} compact=${true} provider=${orbProvider} fallback=${orbFallback} switchSeq=${orbSwitchSeq}/>
          </span>
          <div class="gm-dot-heading">
            <div class="gm-dot-title-row"><h2 class="gm-dot-sr">Oti</h2>${window.GitmappInfoHelp?.render?.("oti",{compact:true})}${!liveMode && voiceFallback && html`<span class=${"gm-voice-switch-badge is-compact" + (voiceFallback.fresh ? " is-fresh" : "")} role="status" title=${`${VOICE_PROVIDERS[voiceFallback.from]} bağlanamadı; otomatik olarak ${VOICE_PROVIDERS[voiceFallback.to]} motoruna geçildi`}><${CallIcon} kind="switch" size=${12}/><span>Yedek · ${VOICE_PROVIDERS[voiceFallback.to]}</span></span>`}${isAdmin && html`<span class="gm-dot-engine-badge">${workspaceMode === "admin" ? "Yönetim" : "Yönetici"}</span>`}${isAdmin && activeFleetAgent && html`<span class="gm-dot-engine-badge is-fleet">${activeFleetAgentName || activeFleetAgent}</span>`}</div>
            ${(() => {
              const headerStatus = connectingVoiceProvider ? "Bağlanıyor…" : phase;
              const isUrgent = !!(ready || speechActive || connectingVoiceProvider || pending === "chat" || audioState.thinking || /hata|kesildi/i.test(headerStatus || ""));
              const dupInDev = (showDevPane || showDesignPane) && headerStatus && flow?.status && headerStatus === flow.status;
              if ((!isUrgent && (showDevPane || showDesignPane)) || dupInDev) return null;
              return html`<p role="status" class=${ready || speechActive ? "is-live" : pending === "chat" || audioState.thinking ? "is-thinking gm-shimmer-text" : ""}>${headerStatus}</p>`;
            })()}
          </div>
          <div class="gm-dot-ctx-wrap" hidden=${canvasOpen || liveMode || (!project && !projectOptions.length && !studio?.hasDocument && !current && !liveScreen?.busy && !(mrState?.repos?.length > 0))}>
            <button type="button" ref=${ctxBtnRef} role="combobox" aria-label="Kod projesi" aria-haspopup="listbox"
              aria-expanded=${menu === "context"} aria-controls="gm-dot-ctx-list" class="gm-dot-ctx-btn"
              title=${activeProject ? [activeProject.title, activeProject.repo, activeProject.branch].filter(Boolean).join(" · ") : undefined}
              disabled=${!!pending}
              onClick=${() => setMenu(menu === "context" ? null : "context")}
              onKeyDown=${onContextTriggerKeyDown}>
              <span class="gm-dot-ctx-ico" aria-hidden="true"><${Icon} n=${activeProject ? "code" : (mrState?.activeRepo && !String(mrState.activeRepo).startsWith("app:")) ? "github" : "sparkles"} s=${15}/></span>
              <span class="gm-dot-ctx-title"><span>${formatFriendlyRepoName(mrState?.activeRepo, { activeProject, studio, projectOptions }) || activeCtxLabel}</span>${activeCtxRepo && activeCtxRepo !== (mrState?.activeRepo || activeCtxLabel) && html`<small class="gm-dot-ctx-repo">${formatFriendlyRepoName(activeCtxRepo, { activeProject, studio, projectOptions })}</small>`}</span>
              <span class="gm-dot-ctx-badge">${mrState?.repos?.length > 1 ? mrState.repos.length + " " + (mrState.repos.every(r => r.kind === "github" || (r.repo && !String(r.repo).startsWith("app:"))) ? "depo" : "proje") : activeCtxBadge}</span>
              <span class="gm-dot-ctx-chev" aria-hidden="true"><${Icon} n="chevDown" s=${14}/></span>
            </button>
            ${menu === "context" && html`<div id="gm-dot-ctx-list" ref=${ctxListRef} class="gm-dot-ctx-pop" role="listbox"
              aria-label="Proje ve çalışma alanı seçimi" onKeyDown=${onContextListKeyDown}>
              <div class="gm-dot-ctx-grp" role="presentation">Stüdyo</div>
              <button type="button" role="option" aria-selected=${!project} class="gm-dot-ctx-opt"
                onClick=${() => selectContextOption("")}>
                <span class="gm-dot-ctx-opt-ico" aria-hidden="true"><${Icon} n="sparkles" s=${15}/></span>
                <span class="gm-dot-ctx-opt-body">
                  <span class="gm-dot-ctx-opt-top"><b>${studio ? studio.title : "Yeni proje"}</b><span class="gm-dot-ctx-opt-tag">Stüdyo</span></span>
                  <span class="gm-dot-ctx-opt-sub">${studio ? (studio.hasDocument ? "Açık Stüdyo oturumu" : "Taslak Stüdyo oturumu") : "Sıfırdan uygulama, site veya oyun"}</span>
                </span>
                ${!project && html`<span class="gm-dot-ctx-opt-chk" aria-hidden="true"><${Icon} n="check" s=${15}/></span>`}
              </button>
              <button type="button" class="gm-dot-ctx-tpl" onClick=${() => { setMenu(null); setTemplatesOpen(true); }}>
                <${Icon} n="plus" s=${14}/><span>Şablonla yeni proje başlat</span>
              </button>
              ${mrState?.repos?.length > 0 && html`<hr class="gm-dot-ctx-sep"/>
                <div class="gm-dot-ctx-grp" role="presentation">Seçili Depolar (${mrState.repos.length})</div>
                ${mrState.repos.map(r => html`<button type="button" key=${"mr-" + r.repo} role="option" aria-selected=${r.repo === mrState.activeRepo} class="gm-dot-ctx-opt"
                  onClick=${() => { window.GitmappMultiRepo?.store?.setActiveRepo?.(r.repo, { branch: r.branch, api, user }); setMenu(null); }}>
                  <span class="gm-dot-ctx-opt-ico" aria-hidden="true"><${Icon} n="github" s=${15}/></span>
                  <span class="gm-dot-ctx-opt-body">
                    <span class="gm-dot-ctx-opt-top"><b>${formatFriendlyRepoName(r.repo, { activeProject, studio, projectOptions })}</b>${r.branch && html`<span class="gm-dot-ctx-opt-tag">${r.branch}</span>`}</span>
                    <span class="gm-dot-ctx-opt-sub">${r.repo === mrState.activeRepo ? "Aktif çalışılan depo" : "Aktif yapmak için seç"}</span>
                  </span>
                  ${r.repo === mrState.activeRepo && html`<span class="gm-dot-ctx-opt-chk" aria-hidden="true"><${Icon} n="check" s=${15}/></span>`}
                </button>`)}`}
              ${projectOptions.length > 0 && html`<hr class="gm-dot-ctx-sep"/>
                <div class="gm-dot-ctx-grp" role="presentation">Bağlı Depolar</div>
                ${projectOptions.map(item => {
                  const duplicate = projectOptions.some(other => other.id !== item.id && other.title === item.title && other.repo === item.repo && other.branch === item.branch);
                  const subText = [item.repo, duplicate ? "#" + item.id.slice(-6) : ""].filter(Boolean).join(" · ") || "Bağlı depo";
                  const confirming = confirmDeleteId === item.id;
                  const removing = removingProjectId === item.id;
                  return html`<div key=${item.id} class="gm-dot-ctx-row">
                    <button type="button" role="option" aria-selected=${project === item.id} class="gm-dot-ctx-opt"
                      onClick=${() => selectContextOption(item.id)}>
                      <span class="gm-dot-ctx-opt-ico" aria-hidden="true"><${Icon} n="folder" s=${15}/></span>
                      <span class="gm-dot-ctx-opt-body">
                        <span class="gm-dot-ctx-opt-top"><b>${item.title || item.repo || "Proje"}</b>${item.branch && html`<span class="gm-dot-ctx-opt-tag">${item.branch}</span>`}</span>
                        <span class="gm-dot-ctx-opt-sub">${subText}</span>
                      </span>
                      ${project === item.id && html`<span class="gm-dot-ctx-opt-chk" aria-hidden="true"><${Icon} n="check" s=${15}/></span>`}
                    </button>
                    ${isAdmin && onRemoveProject && (confirming ? html`
                      <button type="button" class="gm-dot-ctx-del is-confirm" disabled=${removing}
                        aria-label=${(item.repo || item.title) + " kaldırmayı onayla"}
                        onClick=${async e => {
                          e.stopPropagation();
                          setRemovingProjectId(item.id);
                          try {
                            await onRemoveProject(item);
                            setConfirmDeleteId("");
                            setNotice((item.repo || item.title) + " kaldırıldı.");
                          } catch (err) {
                            setError(err?.message || "Proje kaldırılamadı.");
                          } finally {
                            setRemovingProjectId("");
                          }
                        }}>${removing ? "…" : "Kaldır"}</button>
                      <button type="button" class="gm-dot-ctx-del" disabled=${removing} aria-label="Kaldırmaktan vazgeç"
                        onClick=${e => { e.stopPropagation(); setConfirmDeleteId(""); }}>İptal</button>
                    ` : html`
                      <button type="button" class="gm-dot-ctx-del" disabled=${removing}
                        aria-label=${(item.repo || item.title || "Proje") + " bağlantısını kaldır"} title="Bağlı depoyu kaldır"
                        onClick=${e => { e.stopPropagation(); setConfirmDeleteId(item.id); }}><${Icon} n="trash" s=${14}/></button>
                    `)}
                  </div>`;
                })}`}
            </div>`}
          </div>
          ${!canvasOpen && !liveMode && html`<div class="oti-layout-switch" role="group" aria-label="Çalışma düzeni">
            <button type="button" class=${"oti-layout-btn"+(activeLayoutMode==="chat"?" is-active":"")} aria-pressed=${activeLayoutMode==="chat"} aria-label="Tek pencere: Sohbet" title="1 Bölme · Sade Sohbet" onClick=${()=>{setPaneLayout("chat");setComposerRoute("chat")}}>
              <${Icon} n="chat" s=${14}/><span>Sohbet</span>
            </button>
            <button type="button" class=${"oti-flow-toggle oti-layout-btn"+(activeLayoutMode==="split"?" is-active":"")} aria-expanded=${showDevPane} aria-pressed=${activeLayoutMode==="split"} aria-controls="oti-studio-flow"
              aria-label=${showDevPane?"Geliştirme panelini gizle":"2 Bölme: Sohbet ve Geliştirme"} title="2 Bölme · Sohbet + Geliştirme" onClick=${()=>{const next=paneLayout==="chat"?"split":"chat";setPaneLayout(next);setComposerRoute(next==="split"?"dev":"auto")}}>
              <${Icon} n="code" s=${14}/><span>Geliştir</span>
            </button>
            <button type="button" class=${"oti-layout-btn"+(activeLayoutMode==="studio3"?" is-active":"")} aria-pressed=${activeLayoutMode==="studio3"} aria-controls="oti-design-pane"
              aria-label="3 Bölme: Sohbet, Geliştirme ve Tasarım" title="3 Bölme · Sohbet + Geliştirme + Tasarım" onClick=${()=>{const next=paneLayout==="studio3"?"split":"studio3";setPaneLayout(next);setComposerRoute(next==="studio3"?"design":"dev")}}>
              <${Icon} n="palette" s=${14}/><span>Tasarım</span>
            </button>
          </div>`}
          <div class="oti-head-right">
            ${(callActive || ready) && html`<button type="button" class=${"gm-dot-ib is-sm gm-dot-mute-btn" + (muted ? " is-muted" : "")} aria-pressed=${muted} aria-label=${muted ? "Mikrofonu aç" : "Mikrofonu sessize al"} title=${muted ? "Mikrofonu aç (M)" : "Mikrofonu sessize al (M)"} onClick=${toggleCallMic}><${CallIcon} kind=${muted ? "mic-off" : "mic"} size=${17}/></button>`}
            ${(callActive || ready) && html`<button type="button" class=${"gm-dot-ib is-sm gm-dot-speaker-btn" + (audioState.muted ? " is-muted" : "")} aria-pressed=${audioState.muted} aria-label=${audioState.muted ? "Oti sesini aç" : "Oti sesini kapat"} title=${audioState.muted ? "Oti sesini aç (S)" : "Oti sesini kapat (S)"} onClick=${toggleAutoSpeak}><${CallIcon} kind=${audioState.muted ? "speaker-off" : "speaker"} size=${17}/></button>`}
            ${!liveMode && !live?.canStop && html`<button type="button" class=${"gm-dot-quick-call" + (callActive ? " is-end" : " is-start")} disabled=${!callActive && (!online || !canStartVoice)} onClick=${handleMicClick} aria-label=${callActive ? "Görüşmeyi bitir" : "Görüşmeyi başlat"} title=${callActive ? "Görüşmeyi bitir" : "Oti’yi sesli ara (Alt+V)"}><${CallIcon} kind=${callActive ? "end" : "start"} size=${17}/><span class="gm-quick-call-lbl">${callActive ? "Bitir" : "Oti’yi Ara"}</span></button>`}
            <button type="button" class="gm-dot-ib is-sm" aria-label=${`${assistantName} panelini simgeye küçült`} title="Simgeye küçült · Görüşme devam eder" onClick=${() => setMinimized?.(true)}><${Icon} n="minus" s=${17}/></button>
            <button type="button" class="gm-dot-ib is-sm oti-head-close" aria-label="Oti’yi kapat" title="Kapat" onClick=${close}><${Icon} n="x" s=${17}/></button>
            <div class="gm-dot-menu-wrap">
            <button type="button" class="gm-dot-ib" aria-label="Diğer seçenekler" aria-haspopup="menu" aria-expanded=${menu === "more"} onClick=${() => setMenu(menu === "more" ? null : "more")}><${Icon} n="more" s=${18}/></button>
            ${menu === "colors" && html`<div class="gm-dot-menu is-top" role="menu" aria-label="Sohbet rengi">
              ${[["system","Sistem","monitor"],["light","Açık","sun"],["dark","Koyu","moon"]].map(([id,label,icon])=>menuItem(icon,label+" tema",()=>onSwitchAppearance?.(id),{hint:window.GitmappAppearance?.getPreference()===id?"Seçili":""}))}
              <hr/>
              ${looks.map(name=>menuItem("palette",name,()=>{ setLook(name); try { localStorage.setItem(lookKey,name); dispatchEvent(new CustomEvent("gm:oti-look-change",{detail:name})); } catch {} },{hint:name===look?"Seçili":""}))}
            </div>`}
            ${menu === "more" && html`<div class="gm-dot-menu is-top" role="menu" aria-label=${`${assistantName} seçenekleri`}>
              ${menuItem("palette", "Sohbet rengi", () => setMenu("colors"), {hint:look})}
              ${menuItem("phone", "Oti’yi kapat", close)}
              ${menuItem("plus", "Yeni sohbet", () => studioBridge.newChat?.(), { disabled: !!pending })}
              ${menuItem("sparkles", "Şablon galerisi", () => setTemplatesOpen(true), { hint: allTemplates.length ? String(allTemplates.length) : "" })}
              ${stageApi && menuItem("kanban", isGit ? "Yönetim Sahnesi" : "3B Sahne ve sunum", () => stageApi.openStage("ozet"))}
              ${menuItem("radar", "Canlı siteyi kontrol et", runLiveVerify, { disabled: !!pending })}
              <hr/>
              ${menuItem((POLICY_META[policy] || POLICY_META.auto).icon, "Çalışma kipi: " + (POLICY_META[policy] || POLICY_META.auto).label, togglePolicy, { hint: (POLICY_META[policy] || POLICY_META.auto).hint })}
              ${menuItem("bell", proactiveVoice ? "Arka plan sessiz kipi: Kapalı" : "Arka plan sessiz kipi", toggleProactiveVoice, { hint: proactiveVoice ? "Kapalı" : "Açık" })}
              ${menuItem("radar", "Arka plan takibi & hatalar", () => setDiagOpen(true), { hint: localActivity.some(x => x.level === "error") ? "!" : "" })}
              ${menuItem("shield", guard ? "Koruyucu: Açık" : "Koruyucu: Kapalı", () => { const next = !guard; window.GitmappDotGuardian?.setEnabled(next); setGuard(next); setNotice(next ? "Koruyucu açık: hatalarda otomatik yeniden denerim." : "Koruyucu kapalı: hatalarda yalnız bilgi veririm."); }, { hint: guard ? "Açık" : "Kapalı" })}
              ${wakeState?.supported && onToggleWake && menuItem("mic", wakeState.enabled ? "Sesli uyandırma: Açık" : "Sesli uyandırma: Kapalı", () => onToggleWake(), { hint: wakeState.enabled ? "Aktif" : "Kapalı" })}
              ${sysCtx && html`<div class="gm-dot-menu-ctx" role="none">
                <small>Bağlam</small>
                <p>${[liveScreen?.viewTitle || "Stüdyo", sysCtx.capabilities.skillsCatalogCount ? sysCtx.capabilities.skillsCatalogCount + "+ beceri" : "", conn?.github ? "GitHub bağlı" : "", conn?.hostinger ? "Hostinger bağlı" : ""].filter(Boolean).join(" · ")}</p>
                ${lastLive && html`<a href=${lastLive} target="_blank" rel="noopener noreferrer" role="menuitem">Canlı siteyi aç ↗</a>`}
              </div>`}
            </div>`}
          </div>
          </div>
        </header>
        <div class="gm-dot-context" hidden=${canvasOpen || (!current && !studio?.hasDocument && !liveScreen?.busy)}>
          <nav class="gm-dot-stages" aria-label="Uçtan uca proje aşamaları">
            ${steps.map(([n, l, hint]) => html`<button type="button" key=${n}
              class=${"gm-dot-step" + (stageIdx === n ? " on" : stageIdx > n ? " done" : "")}
              aria-current=${stageIdx === n ? "step" : undefined}
              aria-label=${n + ". " + l + (stageIdx > n ? " · tamamlandı" : stageIdx === n ? " · şu an" : "")} title=${hint}
              onClick=${() => runStageAction(n)}><i aria-hidden="true"></i><span>${l}</span></button>`)}
          </nav>
        </div>

        ${multiVoice && !canvasOpen && html`<div class="gm-dot-voice-options">
          <p role="status" class="gm-dot-provider-status">${voiceProviderStatus}</p>
          ${voiceQuota?.unlimited ? html`<small>Yönetici · Sınırsız bulut ses erişimi</small>` : Number.isFinite(voiceQuota?.remaining) && html`<small>Bugün ${voiceQuota.remaining} bulut ses hakkı kaldı.${cloudVoiceBlocked && voiceQuota.resetAt && Number.isFinite(Date.parse(voiceQuota.resetAt)) ? " Sınır " + date.format(new Date(voiceQuota.resetAt)) + " yenilenir." : ""}</small>`}
        </div>`}
        ${displayedVoiceIssue && html`<div class="gm-dot-voice-issue" role="alert">
          <${Icon} n="mic" s=${17}/><p>${displayedVoiceIssue.message}</p>
          <button type="button" class="gm-dot-b" onClick=${continueByText}>Yazarak devam et</button>
        </div>`}
        ${liveMode && !canvasOpen && (() => {
          const isRingingView = callRinging || status === "connecting" || !!connectingVoiceProvider;
          const greetPreview = window.GitmappDotAudio?.timeGreeting?.()?.split(".")[0] || "Bağlantı kuruluyor";
          return html`<section class="gm-aurora-hero" data-call-stage=${isRingingView ? "ringing" : callActive ? "connected" : "idle"} aria-label="Sesli görüşme">
          ${isRingingView ? html`<div class="gm-call-3d-stage" aria-live="polite">
            <div class="gm-call-3d-ripples" aria-hidden="true"><i></i><i></i><i></i></div>
            <div class="gm-call-3d-phone">
              <div class="gm-call-3d-notch" aria-hidden="true"></div>
              <div class="gm-call-3d-screen">
                <span class="gm-call-3d-kicker">Sesli Arama</span>
                <${Orb} state="starting" level=${0.55} size=${112} provider=${orbProvider} fallback=${orbFallback} switchSeq=${orbSwitchSeq}/>
                <strong class="gm-call-3d-title gm-shimmer-text">Oti’ye bağlanıyor…</strong>
                <small class="gm-call-3d-sub">${greetPreview}</small>
              </div>
            </div>
          </div>` : html`<${Orb} state=${mood} level=${orbLevel} size=${168} provider=${orbProvider} fallback=${orbFallback} switchSeq=${orbSwitchSeq}/>`}
          <div class="gm-aurora-status-row">
            <h3 class=${"gm-aurora-status" + (isRingingView ? " gm-shimmer-text" : "")} role="status">${isRingingView ? "Bağlanıyor…" : phaseLabel}</h3>
            ${callActive && html`<time class="gm-aurora-timer" aria-label="Görüşme süresi">${formatCallTime(callElapsed)}</time>`}
          </div>
          ${voiceFallback && html`<div class=${"gm-voice-switch-badge" + (voiceFallback.fresh ? " is-fresh" : "")} role="status" title=${`${VOICE_PROVIDERS[voiceFallback.from]} bağlanamadı; otomatik olarak ${VOICE_PROVIDERS[voiceFallback.to]} motoruna geçildi`}>
            <${CallIcon} kind="switch" size=${13}/>
            <span>Yedek motor · ${VOICE_PROVIDERS[voiceFallback.to]}</span>
          </div>`}
          <p class="gm-aurora-caption">${displayedVoiceIssue ? "Aynı sohbete yazarak devam edebilirsin." : !online ? "Bağlantı gelince yeniden başlat." : activeWorkCount ? activeWorkCount + " işlem sürüyor" : isRingingView ? "Bağlandığında Oti seni selamlayacak." : voicePaused ? "Hazır olduğunda kaldığın yerden devam et." : callActive ? "Konuş; birlikte ilerleyelim." : !canAnyMic ? "OpenAI ses bağlantısı şu anda hazır değil." : "Bir dokunuşla konuşmaya başla."}</p>
          <div class="oti-call-quick-actions" role="group" aria-label="Görüşmede hızlı işlemler">
            ${(studio?.hasDocument || project)
              ? [
                  ["Durumu özetle", () => { setLiveMode(false); void sendTextContent("Ne durumdayız"); }],
                  ["Önizlemeyi aç", () => { setLiveMode(false); setPaneLayout("studio3"); setMobilePaneTab("design"); }],
                  ["Tasarıma geç", () => { setLiveMode(false); setPaneLayout("studio3"); setComposerRoute("design"); }],
                  ["Canlıyı kontrol et", () => { setLiveMode(false); void runLiveVerify(); }]
                ].map(([lbl, fn]) => html`<button type="button" key=${lbl} class="oti-call-chip" onClick=${fn}>${lbl}</button>`)
              : [
                  ["Uygulama planla", () => { setLiveMode(false); setSelectedGoal("app"); setComposerRoute("dev"); }],
                  ["Web sitesi tasarla", () => { setLiveMode(false); setPaneLayout("studio3"); setComposerRoute("design"); }],
                  ["Web’de araştır", () => { setLiveMode(false); chooseIntent("web"); }],
                  ["Görsel üret", () => { setLiveMode(false); chooseIntent("image"); }]
                ].map(([lbl, fn]) => html`<button type="button" key=${lbl} class="oti-call-chip" onClick=${fn}>${lbl}</button>`)}
          </div>
          <div class="gm-aurora-controls" role="group" aria-label="Arama kontrolleri">
            ${callActive && html`<button type="button" class=${"gm-aurora-control" + (muted ? " is-muted" : "")} disabled=${status === "connecting" || browserPhase === "starting" || (!!browserConversationRef.current && (pending === "chat" || audioState.speaking))} aria-pressed=${muted} aria-label=${muted ? "Mikrofonu aç" : "Mikrofonu sessize al"} title=${muted ? "Mikrofonu aç (M)" : "Mikrofonu sessize al (M)"} onClick=${toggleCallMic}><${CallIcon} kind=${muted ? "mic-off" : "mic"}/><span>${muted ? "Sessizde" : "Mikrofon"}</span></button>`}
            <button type="button" class=${"gm-aurora-control" + (audioState.muted ? " is-muted" : "")} aria-pressed=${audioState.muted} aria-label=${audioState.muted ? "Oti sesini aç" : "Oti sesini kapat"} title=${audioState.muted ? "Oti sesini aç (S)" : "Oti sesini kapat (S)"} onClick=${toggleAutoSpeak}><${CallIcon} kind=${audioState.muted ? "speaker-off" : "speaker"}/><span>${audioState.muted ? "Ses Kapalı" : "Ses"}</span></button>
            <button type="button" class=${"gm-aurora-control" + (callActive ? "" : " is-start")} disabled=${!callActive && (!canStartVoice || !online)} onClick=${callActive ? pauseCall : handleMicClick} aria-label=${callActive ? "Görüşmeyi duraklat" : voicePaused ? "Görüşmeye devam et" : "Görüşmeyi başlat"} title=${callActive ? "Duraklat (P)" : voicePaused ? "Devam et" : "Oti’yi ara"}><${CallIcon} kind=${callActive ? "pause" : voicePaused ? "resume" : "start"}/><span>${callActive ? "Duraklat" : voicePaused ? "Devam et" : "Oti’yi Ara"}</span></button>
            <button type="button" class="gm-aurora-control is-end" onClick=${callActive || voicePaused ? () => stopVoice() : close} aria-label=${callActive || voicePaused ? "Görüşmeyi bitir" : "Asistanı kapat"}><${CallIcon} kind=${callActive || voicePaused ? "end" : "close"}/><span>${callActive || voicePaused ? "Bitir" : "Kapat"}</span></button>
          </div>
          <button type="button" class="gm-aurora-mode" onClick=${() => setLiveMode(false)}>Sohbeti göster</button>
        </section>`;
        })()}
        ${(showDevPane || showDesignPane) && html`<div class="oti-mobile-pane-tabs" role="tablist" aria-label="Bölme seçimi">
          <button type="button" role="tab" aria-selected=${mobilePaneTab === "chat"} onClick=${() => setMobilePaneTab("chat")}><${Icon} n="chat" s=${14}/><span>Sohbet</span></button>
          <button type="button" role="tab" aria-selected=${mobilePaneTab === "dev"} onClick=${() => setMobilePaneTab("dev")}><${Icon} n="code" s=${14}/><span>Geliştirme</span></button>
          ${showDesignPane && html`<button type="button" role="tab" aria-selected=${mobilePaneTab === "design"} onClick=${() => setMobilePaneTab("design")}><${Icon} n="palette" s=${14}/><span>Tasarım</span></button>`}
        </div>`}
        <div class="gm-dot-workspace">
          ${showDevPane && html`<div class="oti-pane-resizer" data-for="chat" role="separator" aria-orientation="vertical" aria-label="Sohbet ve geliştirme genişliğini ayarla" title="Sürükleyerek genişlet veya daralt" onPointerDown=${startPaneResize("chat")}></div>`}
          ${showDevPane && html`<section class="oti-flow oti-pane-dev" id="oti-studio-flow" aria-label="Stüdyo akışı ve geliştirme" tabindex="0">
            <header class="oti-pane-head">
              <div class="oti-pane-title">
                <span class=${"oti-pane-dot" + (studio?.busy || active(current?.status) || pending === "chat" ? " is-live" : "")} aria-hidden="true"></span>
                <strong>Çalışma akışı</strong>
                ${(() => { const isLive = studio?.busy || active(current?.status) || pending === "chat"; const devSub = flow?.status || (studio?.busy ? "Çalışıyor…" : pending === "chat" ? "Düşünüyor…" : (current?.status ? (labels[current.status] || current.status) : "Hazır")); return devSub && devSub !== phase ? html`<small role="status" class=${isLive ? "gm-shimmer-text" : undefined}>${devSub}</small>` : null; })()}
              </div>
              <div class="oti-pane-actions">
                <button type="button" class="oti-pane-ib" aria-label=${expandedPane === "dev" ? "Geliştirme panelini bölünmüş görünüme döndür" : "Geliştirme panelini genişlet"} title=${expandedPane === "dev" ? "Daralt" : "Genişlet"} onClick=${() => setExpandedPane(p => p === "dev" ? null : "dev")}><${Icon} n=${expandedPane === "dev" ? "minimize" : "expand"} s=${15}/></button>
                <button type="button" class="oti-pane-ib" aria-label="Geliştirme panelini kapat" title="Kapat" onClick=${() => setPaneLayout("chat")}><${Icon} n="x" s=${15}/></button>
              </div>
            </header>
            ${studio?.title && html`<p class="oti-flow-title">${studio.title}</p>`}
            ${(() => {
              const steps = flow?.steps || [];
              const previewHtml = livePreviewHtml;
              const codeLines = previewHtml ? previewHtml.split("\n").length : 0;
              const codeKb = previewHtml ? (previewHtml.length / 1024).toFixed(1) : "0.0";
              const hasActiveStudio = !!studio?.id;
              const activeAppId = studio?.appId || branchState.appId || "";
              const isUnsavedDraft = hasActiveStudio && !activeAppId;
              const branchAppId = branchState.appId || branchState.data?.app?.id || studio?.appId || "";
              const branchAppTitle = branchState.data?.app?.title || studio?.title || "Proje";
              const closedOrMergedPrKeys = new Set(
                (branchState.data?.pulls || [])
                  .filter(p => p.state && p.state !== "open")
                  .map(p => `${branchAppId}:${p.number}`)
              );
              const openPrMap = new Map();
              for (const pr of branchState.data?.pulls || []) {
                if (pr.state && pr.state !== "open") continue;
                const key = `${branchAppId}:${pr.number}`;
                openPrMap.set(key, { ...pr, appId: branchAppId, appTitle: branchAppTitle });
              }
              for (const pr of liveOpenDevs?.openPulls || []) {
                if (isUnsavedDraft || (activeAppId && pr.appId && pr.appId !== activeAppId)) continue;
                const key = `${pr.appId || ""}:${pr.number}`;
                if (closedOrMergedPrKeys.has(key) || openPrMap.has(key)) continue;
                openPrMap.set(key, pr);
              }
              const pulls = isUnsavedDraft ? [] : [...openPrMap.values()];
              const mergedBranchKeys = new Set(
                (branchState.data?.branches || [])
                  .filter(b => !b.isDefault && (b.ahead || 0) === 0 && b.pr?.state === "merged")
                  .map(b => `${branchAppId}:${b.name}`)
              );
              const branchMap = new Map();
              for (const b of liveOpenDevs?.activeBranches || []) {
                if (isUnsavedDraft || (activeAppId && b.appId && b.appId !== activeAppId)) continue;
                const key = `${b.appId || ""}:${b.branch}`;
                if (mergedBranchKeys.has(key)) continue;
                branchMap.set(key, b);
              }
              for (const b of branchState.data?.branches || []) {
                if (b.isDefault) continue;
                const key = `${branchAppId}:${b.name}`;
                if (mergedBranchKeys.has(key) || branchMap.has(key)) continue;
                branchMap.set(key, { appId: branchAppId, appTitle: branchAppTitle, branch: b.name });
              }
              const branches = isUnsavedDraft ? [] : [...branchMap.values()];
              const scopedCommits = isUnsavedDraft ? [] : (liveOpenDevs?.recentCommits || [])
                .filter(c => !activeAppId || !c.appId || c.appId === activeAppId)
                .slice(0, 3);
              const devKind = (proposal?.kind === "new_project" && proposal?.targetKind)
                ? proposal.targetKind
                : (studio?.kind || selectedGoal || "app");
              const execState = OtiBuild?.computeExecutionPhases?.({
                kind: devKind,
                busy: !!studio?.busy,
                hasDocument: !!studio?.hasDocument,
                steps,
                lastRun: studio?.lastRun || null
              });
              const activeIdx = steps.findIndex(s => s.status === "running");
              const fallbackDone = studio?.busy ? Math.min(3, steps.filter(s => s.status === "done" || s.status === "ok").length) : (studio?.hasDocument ? 5 : 0);
              const phases = execState?.phases || ["Anlama", "Plan", "Yapım", "Test", "Hazır"].map((label, idx) => ({
                label,
                state: idx < fallbackDone ? "done" : (studio?.busy && idx === (activeIdx >= 0 ? activeIdx : Math.min(steps.length, 2))) ? "running" : "idle"
              }));
              return html`
                <div class="oti-flow-phases" aria-label="Geliştirme aşamaları">
                  ${phases.map(ph => html`<span key=${ph.label} data-state=${ph.state}>${ph.label}</span>`)}
                </div>
                <div class="oti-flow-tabs" role="tablist" aria-label="Geliştirici sahne sekmeleri">
                  <button type="button" role="tab" aria-selected=${flowTab === "steps"} onClick=${() => setFlowTab("steps")}>Akış</button>
                  <button type="button" role="tab" aria-selected=${flowTab === "code"} onClick=${() => setFlowTab("code")}>Kod</button>
                  <button type="button" role="tab" aria-selected=${flowTab === "git"} onClick=${() => { setFlowTab("git"); if (activeAppId) void loadBranches(activeAppId); }}>Git</button>
                  <button type="button" onClick=${() => dispatchEvent(new CustomEvent("gm:magic-panel", { detail: { tab: "tech", open: true } }))}>Teknik Alan</button>
                </div>
                <div class="oti-pane-body">
                  ${flowTab === "steps" && html`
                    ${steps.length ? html`<ol class="oti-dev-steps">${steps.map(step => {
                      const isRun = step.status === "running";
                      const site = extractSiteBadge(step.url || step.text);
                      const animKind = /araştır|web|tarama/i.test(step.text || "") ? "is-searching" : /düşün|plan/i.test(step.text || "") ? "is-thinking" : "is-working";
                      return html`<li key=${step.id} data-state=${step.status}>
                        <small class="oti-step-head">
                          <span class=${"gm-step-anim-ic" + (isRun ? " " + animKind : "")} aria-hidden="true"><${Icon} n=${step.status === "failed" ? "alert" : step.status === "completed" ? "check" : site ? "globe" : "sparkles"} s=${12}/></span>
                          <span>${statusNames[step.status] || "Adım"}</span>
                          ${site && html`<span class="ag-web-site-badge" title=${site.host}><img src=${site.faviconUrl} alt="" width="13" height="13" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError=${e=>{e.currentTarget.style.display="none"}}/><span>${site.host}</span></span>`}
                        </small>
                        <span class=${isRun ? "gm-shimmer-text" : undefined}>${step.text}</span>
                      </li>`;
                    })}</ol>` :
                      html`<div class="oti-dev-empty">
                        ${(studio?.busy || pending === "chat" || audioState.thinking || webState.loading) ? html`
                          <div class="oti-live-activity-card" role="status" aria-live="polite">
                            <span class=${"gm-step-anim-ic " + (webState.loading ? "is-searching" : pending === "chat" ? "is-thinking" : "is-working")} aria-hidden="true"><${Icon} n=${webState.loading ? "globe" : "sparkles"} s=${16}/></span>
                            <div>
                              <strong class="gm-shimmer-text">${webState.loading ? "Web kaynakları araştırılıyor…" : studio?.busy ? "İsteğin alındı · bağlam ve ekranlar inceleniyor…" : "Düşünüyor…"}</strong>
                              <small>${webState.searched || studio?.title || "Canlı işlem akışı aktif"}</small>
                            </div>
                          </div>` : html`
                          <div class="oti-live-activity-card is-ready">
                            <span class="gm-step-anim-ic" aria-hidden="true"><${Icon} n=${studio?.hasDocument ? "check" : "sparkles"} s=${15}/></span>
                            <div>
                              <strong>${!studio?.id ? "Hazır" : flow?.status || (studio?.hasDocument ? "Önizleme hazır" : "Bekliyor")}</strong>
                              <small>${!studio?.id ? "Bir fikir yaz veya Geliştir modundan başla; her adım burada canlı akar." : messages.at(-1)?.text ? String(messages.at(-1).text).slice(0, 96) : "Yeni bir değişiklik veya kontrol isteği yazabilirsin."}</small>
                            </div>
                          </div>`}
                        <div class="oti-flow-git-actions">
                          <button type="button" onClick=${() => { setComposerRoute("dev"); requestAnimationFrame(() => composer.current?.focus()); }}><${Icon} n="code" s=${14}/>Görev yaz</button>
                          <button type="button" onClick=${() => void sendTextContent("Ne durumdayız")}><${Icon} n="sparkles" s=${14}/>Durumu özetle</button>
                        </div>
                      </div>`}
                    ${studio?.hasDocument && html`<div class="oti-flow-git-actions oti-dev-foot-acts">
                      <button type="button" onClick=${() => setPaneLayout("studio3")}><${Icon} n="palette" s=${14}/>Tasarım bölmesini aç</button>
                      <button type="button" onClick=${() => void showLivePreview()}><${Icon} n="external" s=${14}/>Stüdyo’da aç</button>
                    </div>`}
                  `}
                  ${flowTab === "code" && (previewHtml
                    ? html`<div class="oti-code-viewer">
                        <div class="oti-code-meta">
                          <span>${codeLines} satır · ${codeKb} KB</span>
                          <button type="button" class="gm-dot-b" onClick=${async () => { try { await navigator.clipboard.writeText(previewHtml); setNotice("Kod panoya kopyalandı."); } catch { setError("Kod kopyalanamadı."); } }}><${Icon} n="copy" s=${13}/>Kopyala</button>
                        </div>
                        <pre class="oti-code-pre"><code>${previewHtml.slice(0, 12000)}${previewHtml.length > 12000 ? "\n\n/* … kalan kod Teknik Alan’da görüntülenir */" : ""}</code></pre>
                      </div>`
                    : html`<div class="oti-dev-empty"><p>Üretilen proje kodu hazır olduğunda burada canlı ve okunur biçimde görünür.</p></div>`)}
                  ${flowTab === "preview" && (previewHtml
                    ? html`<div class="oti-side-preview"><iframe sandbox="allow-scripts" title="Canlı geliştirme önizlemesi" srcdoc=${previewHtml}></iframe><button type="button" class="gm-dot-b" onClick=${() => void showLivePreview()}>Stüdyo’da aç</button></div>`
                    : html`<p>Önizleme belgesi hazır olduğunda burada canlı görünür.</p>`)}
                  ${flowTab === "git" && html`<div class="oti-flow-git">
                    ${pulls.length === 0 && branches.length === 0 && scopedCommits.length === 0 && html`<div class="oti-dev-empty">
                      <p>Bu çalışma için henüz açık dal, PR veya commit kaydı yok. Geliştirme başladığında veya GitHub deposu bağlandığında kayıtlar burada listelenir.</p>
                    </div>`}
                    ${pulls.length > 0 && html`<div class="oti-git-group"><small>Açık PR’lar (${pulls.length})</small>${pulls.slice(0, 4).map(pr => html`<div key=${pr.appId + ":" + pr.number} class="oti-flow-git-item"><div><b>${pr.appTitle || "Proje"} · PR #${pr.number}</b><small>${pr.title || "İnceleme bekliyor"}</small></div></div>`)}</div>`}
                    ${branches.length > 0 && html`<div class="oti-git-group"><small>Çalışma dalları (${branches.length})</small>${branches.slice(0, 5).map(b => html`<div key=${b.appId + ":" + b.branch} class="oti-flow-git-item"><div><b>${b.branch}</b><small>${b.appTitle || "Aktif dal"}</small></div></div>`)}</div>`}
                    ${scopedCommits.length > 0 && html`<div class="oti-git-group"><small>Son kayıtlar</small>${scopedCommits.map((c, idx) => html`<div key=${idx} class="oti-flow-git-item"><div><b>${c.message || "Commit"}</b><small>${c.branch || "main"}</small></div></div>`)}</div>`}
                    <div class="oti-flow-git-actions">
                      <button type="button" onClick=${() => openCanvasSection("branches")}><${Icon} n="branch" s=${14}/>Dalları yönet</button>
                      <button type="button" onClick=${() => dispatchEvent(new CustomEvent("gm:magic-panel", { detail: { tab: "tech", open: true } }))}>Teknik Alanı Aç</button>
                    </div>
                  </div>`}
                </div>
              `;
            })()}
          </section>`}
          ${showDesignPane && html`<div class="oti-pane-resizer" data-for="dev" role="separator" aria-orientation="vertical" aria-label="Geliştirme ve tasarım genişliğini ayarla" title="Sürükleyerek genişlet veya daralt" onPointerDown=${startPaneResize("dev")}></div>`}
          ${showDesignPane && html`<section class="oti-pane-design" id="oti-design-pane" aria-label="Tasarım ve canlı önizleme" tabindex="0">
            <header class="oti-pane-head">
              <div class="oti-pane-title">
                <${Icon} n="palette" s=${15}/>
                <strong>Tasarım</strong>
                <small>${studio?.hasDocument ? "Canlı Önizleme" : "Cam Taslak"}</small>
              </div>
              <div class="oti-pane-actions">
                <div class="oti-device-group" role="group" aria-label="Önizleme boyutu">
                  ${[["desktop","monitor","Masaüstü"],["tablet","tablet","Tablet"],["phone","phone","Telefon"]].map(([id,ic,lbl]) => html`<button type="button" key=${id} aria-pressed=${designDevice === id} aria-label=${lbl} title=${lbl} onClick=${() => setDesignDevice(id)}><${Icon} n=${ic} s=${14}/></button>`)}
                </div>
                <button type="button" class=${"oti-pane-ib oti-dev-in-design-btn" + (showDevInDesign ? " is-active" : "")} aria-pressed=${showDevInDesign} aria-label=${showDevInDesign ? "Geliştirme bölmesini gizle" : "Geliştirme bölmesini yanına ekle"} title=${showDevInDesign ? "Geliştirmeyi gizle" : "Geliştirmeyi göster"} onClick=${() => setShowDevInDesign(v => !v)}><${Icon} n="code" s=${15}/></button>
                <div class="oti-design-quick-wrap">
                  <button type="button" class=${"oti-pane-ib" + (designQuickOpen ? " is-active" : "")} aria-expanded=${designQuickOpen} aria-controls="oti-design-quick-pop" aria-label="Hızlı tasarım komutları" title="Hızlı tasarım komutları" onClick=${() => setDesignQuickOpen(v => !v)}><${Icon} n="sparkles" s=${15}/></button>
                </div>
                <button type="button" class="oti-pane-ib" aria-label="Tam tasarım editörünü aç" title="Tam Editör" onClick=${() => { setMinimized?.(true); dispatchEvent(new CustomEvent("gm:studio-power", { detail: { action: "design" } })); }}><${Icon} n="studioEditDesign" s=${15}/></button>
                <button type="button" class="oti-pane-ib" aria-label=${expandedPane === "design" ? "Tasarım panelini bölünmüş görünüme döndür" : "Tasarım panelini genişlet"} title=${expandedPane === "design" ? "Daralt" : "Genişlet"} onClick=${() => setExpandedPane(p => p === "design" ? null : "design")}><${Icon} n=${expandedPane === "design" ? "minimize" : "expand"} s=${15}/></button>
                <button type="button" class="oti-pane-ib" aria-label="Tasarım panelini kapat" title="Kapat" onClick=${() => setPaneLayout("split")}><${Icon} n="x" s=${15}/></button>
              </div>
            </header>
            ${designQuickOpen && html`<div id="oti-design-quick-pop" class="oti-design-quick-pop" role="region" aria-label="Hızlı geliştirme ve tasarım komutları">
              <span class="oti-dq-lbl">Hızlı komutlar</span>
              <div class="oti-dq-list">
                ${[
                  ["Gerçek veri ve backend ekle", "Tüm kayıtları window.GitmappDB.collection(...) CRUD katmanı ve localStorage çevrimdışı yedeğiyle kalıcı yap; ekleme, düzenleme, silme ve kayıt durumu göstergesini tamamla."],
                  ["Eksik işlevleri tamamla", "Bu uygulamadaki statik veya yarım kalan düğmeleri, formları, filtreleri ve hesaplamaları gerçekten çalışır hâle getir; istenmeyen eski marka metinlerini temizle."],
                  ["Tipografiyi iyileştir", "Tipografiyi iyileştir: mevcut çalışan işlevleri ve veri akışını bozmadan daha zarif ve okunaklı hale getir."],
                  ["Renk kontrastını güçlendir", "Renk kontrastını güçlendir: mevcut çalışan işlevleri ve veri akışını bozmadan daha zarif ve okunaklı hale getir."]
                ].map(([chip, cmdPrompt]) => html`<button type="button" key=${chip} class="oti-design-chip" disabled=${!!pending} onClick=${() => {
                  setDesignQuickOpen(false);
                  const curSt = studioBridge.current();
                  if (curSt && !project) {
                    studioBridge.run?.(curSt.id, cmdPrompt, { kind: curSt.kind || "app" }).catch(err => setError(err?.message || "Komut iletilemedi."));
                    setNotice(`“${chip}” uygulanıyor…`);
                  } else {
                    setComposerRoute("dev");
                    setDraft(chip + " — ");
                    requestAnimationFrame(() => composer.current?.focus());
                  }
                }}>${chip}</button>`)}
              </div>
            </div>`}
            <div class="oti-design-canvas" data-device=${designDevice}>
              ${livePreviewHtml ? html`<div class="oti-design-frame-wrap">
                <iframe class="oti-design-iframe" sandbox="allow-scripts allow-forms" title="Oti canlı tasarım önizlemesi" srcdoc=${livePreviewHtml}></iframe>
              </div>` : html`<div class="oti-design-starter">
                <div class="oti-design-starter-head">
                  <span class="oti-design-badge">Zarif Cam Stüdyo</span>
                  <h3>Bir stil seç, Oti tasarlasın ve geliştirsin</h3>
                  <p>Tek bir sohbetten 3 bölmeyi birden yönet: konuş, geliştirme adımlarını izle ve tasarımı canlı gör.</p>
                </div>
                <div class="oti-design-presets" role="group" aria-label="Tasarım stili">
                  ${[
                    ["glass","Zarif Cam","Yarı saydam katmanlar ve yumuşak ışık"],
                    ["minimal","Minimalist","Sade boşluklar ve net tipografi"],
                    ["editorial","Editoryal","Dergi dengesi ve güçlü başlıklar"],
                    ["dark","Koyu Stüdyo","Yüksek kontrastlı modern yüzeyler"],
                    ["playful","Canlı Oyun","Enerjik renkler ve dokunmatik his"]
                  ].map(([id,label,desc]) => html`<button type="button" key=${id} class=${"oti-design-preset"+(designDraftStyle===id?" is-active":"")} aria-pressed=${designDraftStyle===id} onClick=${() => setDesignDraftStyle(id)}>
                    <b>${label}</b><small>${desc}</small>
                  </button>`)}
                </div>
                <div class="oti-exec-kinds" role="group" aria-label="Tasarım ürün türü">
                  ${[["site","Web Sitesi"],["app","Uygulama"],["game","Oyun"]].map(([k,lbl]) => html`<button type="button" key=${k} aria-pressed=${designDraftKind===k} onClick=${() => setDesignDraftKind(k)}>${lbl}</button>`)}
                </div>
                <input class="gm-dot-field" aria-label="Tasarım başlığı" placeholder="Proje veya sayfa adı (ör. Modern Klinik Vitrin)" value=${designDraftTitle} onInput=${e => setDesignDraftTitle(e.target.value)}/>
                <textarea class="gm-dot-field" rows="3" aria-label="Tasarım isteği" placeholder="Nasıl bir görünüm, bölüm ve his istiyorsun?" value=${designDraftPrompt} onInput=${e => setDesignDraftPrompt(e.target.value)}></textarea>
                <button type="button" class="gm-dot-b is-pri oti-design-launch" disabled=${!!pending} onClick=${() => {
                  const styleNames = { glass:"zarif cam (glassmorphism)", minimal:"minimalist sade", editorial:"editoryal dergi", dark:"koyu stüdyo", playful:"canlı ve eğlenceli" };
                  const rawGoal = `${designDraftTitle} ${designDraftPrompt}`.toLocaleLowerCase("tr");
                  const inferredKind = designDraftStyle === "playful" || /oyun|3\s*boyutlu|\b3d\b|mario|platform|arcade|bulmaca/i.test(rawGoal)
                    ? "game"
                    : /web\s*sitesi|vitrin|landing|tan[ıi]t[ıi]m|portfolyo/i.test(rawGoal)
                      ? "site"
                      : "app";
                  const targetKind = designDraftKind || inferredKind;
                  const promptText = [
                    designDraftTitle.trim() ? `Proje: ${designDraftTitle.trim()}.` : "",
                    designDraftPrompt.trim() || "Modern, mobil uyumlu, çalışan CRUD ve kalıcı veri/backend (window.GitmappDB) desteğine sahip bir uygulama geliştir.",
                    `Görsel dil: ${styleNames[designDraftStyle] || "zarif cam"}.`
                  ].filter(Boolean).join(" ");
                  const started = studioBridge.startNew?.({ prompt: promptText, kind: targetKind });
                  if (started?.ok) {
                    setNotice("Tasarım ve geliştirme birlikte başladı · adımlar orta bölmede, önizleme burada.");
                  } else {
                    setComposerRoute("dev");
                    setDraft(promptText);
                    requestAnimationFrame(() => composer.current?.focus());
                  }
                }}><${Icon} n="sparkles" s=${15}/>Oti ile Tasarla & Geliştir</button>
              </div>`}
            </div>
          </section>`}

          <div class="gm-dot-chat-col" hidden=${canvasOpen}>
            ${(showDevPane || showDesignPane) && html`<div class="oti-pane-subbar">
              <span><strong>Sohbet</strong></span>
              <button type="button" class="oti-pane-ib" aria-label=${expandedPane === "chat" ? "Sohbeti bölünmüş görünüme döndür" : "Sohbeti genişlet"} title=${expandedPane === "chat" ? "Daralt" : "Genişlet"} onClick=${() => setExpandedPane(p => p === "chat" ? null : "chat")}><${Icon} n=${expandedPane === "chat" ? "minimize" : "expand"} s=${14}/></button>
            </div>`}
            <div class="gm-dot-body" onMouseDown=${event=>{
              // Keep a focused composer from collapsing between press and release.
              if(event.button===0 && document.activeElement===composer.current && event.target.closest?.("button"))event.preventDefault();
            }}>
              ${(error || hostError) && error !== displayedVoiceIssue?.message && html`<p class="gm-dot-alert" role="alert"><${Icon} n="alert" s=${15}/><span>${error || hostError}</span></p>`}
              ${!user?.id && !liveMode && html`<div class="gm-dot-note"><span>Sesli görüşme ve kayıtlı notlar için giriş yap.</span><button type="button" class="gm-dot-b is-pri" onClick=${() => openAuth?.("Tüm projelerin ve bulut notların için giriş yap.")}>Giriş yap</button></div>`}
              ${verifyOpen && html`<form class="gm-dot-verify-bar" onSubmit=${e => { e.preventDefault(); void submitLiveVerify(verifyUrl); }}>
                <input class="gm-dot-field" aria-label="Doğrulanacak canlı adres" placeholder="https://uygulamam.com" value=${verifyUrl} onInput=${e => setVerifyUrl(e.target.value)}/>
                <button type="submit" class="gm-dot-b is-pri">Kontrol et</button>
                <button type="button" class="gm-dot-ib is-sm" aria-label="Adres doğrulamayı kapat" onClick=${() => setVerifyOpen(false)}><${Icon} n="x" s=${14}/></button>
              </form>`}
              ${notice && html`<div class="gm-dot-toast" role="status"><span>${notice}</span><button type="button" class="gm-dot-ib is-sm" aria-label="Bildirimi kapat" onClick=${() => setNotice("")}><${Icon} n="x" s=${14}/></button></div>`}
              ${(unlockAudio || showBrowserVoice || (liveMode && snapshot && !snapshot.voice && !speechRecAvailable)) && html`<div class="gm-dot-note">
                ${snapshot && !snapshot.voice && !speechRecAvailable && html`<span>Bu cihazda tarayıcı mikrofonu bulunamadı; yanıtları sesli dinleyebilir ve yazarak devam edebilirsin.</span>`}
                ${unlockAudio && html`<button type="button" class="gm-dot-b" onClick=${resumeAudio}>Sesi yeniden aç</button>`}
              </div>`}
              <div class="gm-dot-log" ref=${log} role="log" aria-label=${`${assistantName} sohbeti`} tabindex="0" onScroll=${event => {
                const el = event.currentTarget;
                // A rotation may trigger scroll before the resize observer has adjusted the log.
                if (logSize.current && logSize.current !== el.clientWidth + ":" + el.clientHeight) return;
                followLog.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32; setAway(!followLog.current);
              }}>
                ${!messages.length && !service && !inboxOpen && !output && !receipt && !art && !pending && !proposal && !webState.searched && (flow || studio?.hasDocument) && html`<div class="oti-context-welcome" role="region" aria-label="Aktif çalışma özeti">
                  <div class="oti-context-welcome-head">
                    <span class="oti-context-orb" aria-hidden="true"><${Orb} state=${mood} level=${orbLevel} size=${44} provider=${orbProvider} fallback=${orbFallback} switchSeq=${orbSwitchSeq}/></span>
                    <div>
                      <h3>${studio?.title || "Aktif Stüdyo çalışması"}</h3>
                      <p>${flow?.status || (studio?.hasDocument ? "Önizleme hazır. Değişiklik isteyebilir veya durumu sorabilirsin." : "Stüdyo oturumu açık. İstediğin komutu yazabilirsin.")}</p>
                    </div>
                  </div>
                  <div class="oti-context-actions">
                    ${flow?.status && /plan/i.test(flow.status) && !studio?.busy && html`<button type="button" class="gm-dot-b is-pri" onClick=${() => void sendTextContent("Tamam yap")}>Planı onayla ve başlat</button>`}
                    <button type="button" class="gm-dot-b" onClick=${() => void sendTextContent("Ne durumdayız")}>Durumu özetle</button>
                    <button type="button" class="gm-dot-b" onClick=${() => setMinimized?.(true)}>Stüdyo’ya geç</button>
                  </div>
                </div>`}
                ${!messages.length && !service && !inboxOpen && !output && !receipt && !art && !pending && !proposal && !webState.searched && !flow && !studio?.hasDocument && html`<div class="gm-dot-empty">
                  <div class="gm-dot-empty-head">
                    <span class="gm-dot-empty-mark" aria-hidden="true"><${Orb} state=${mood} level=${orbLevel} size=${78} provider=${orbProvider} fallback=${orbFallback} switchSeq=${orbSwitchSeq}/></span>
                    <div>
                      <h3>${isGit ? "Yönetimde neyi koordine edelim?" : "Ne üzerinde çalışalım?"}</h3>
                      <p class="ag-welcome-sub">${isGit ? "Onay kuyruğu, sunucular ve projeler tek merkezde. Her kritik işlem senin onayında." : "Sesle veya yazarak anlat; planlayayım, Stüdyo’da doğrulayayım ve kontrolünle ilerleyeyim."}</p>
                    </div>
                  </div>
                  <div class="gm-dot-goals" role="group" aria-label="Üretim hedefleri">
                    ${GOAL_CARDS.map(g => html`<button type="button" key=${g.kind}
                      class=${"gm-dot-goal" + (selectedGoal === g.kind ? " is-on" : "")}
                      aria-pressed=${selectedGoal === g.kind}
                      onClick=${() => {setIntent("");setSelectedGoal(selectedGoal === g.kind ? null : g.kind)}}>
                      <span class="gm-dot-goal-ic" aria-hidden="true"><${DotGoalIcon} kind=${g.kind} size=${16}/></span>
                      <b>${g.title}</b>
                      <small>${g.sub}</small>
                    </button>`)}
                  </div>
                  ${!selectedGoal&&html`<div class="oti-shortcuts">
                    <button type="button" onClick=${()=>chooseIntent("web")}><${Icon} n="globe" s=${18}/>Web’de ara</button>
                    <button type="button" onClick=${()=>chooseIntent("image")}><${Icon} n="image" s=${18}/>Görsel üret</button>
                  </div>`}
                  ${selectedGoal && (() => {
                    const goal = GOAL_CARDS.find(g => g.kind === selectedGoal);
                    const playbook = OtiBuild?.KIND_PLAYBOOKS?.[selectedGoal] || null;
                    const hasCarousel = !!window.GitmappInspiration?.InspirationCarousel && ["app", "site", "game"].includes(selectedGoal);
                    return html`<div class="gm-dot-goal-panel" role="region" aria-label=${goal.title + " başlangıç seçenekleri"}>
                      <div class="gm-dot-goal-panel-hd">
                        <b>${goal.title} · Hızlı başlangıç</b>
                        <button type="button" class="gm-dot-goal-all" onClick=${() => { setTplCollection(""); setTplKind(selectedGoal); setTemplatesOpen(true); }}>Tüm şablonlar →</button>
                      </div>
                      ${playbook && html`<div class="oti-exec-playbook" aria-label="Oti bu türü nasıl yürütür">
                        <div class="oti-exec-playbook-hd">
                          ${Editorial && html`<${Editorial.SquircleIcon} item=${{ id: selectedGoal === "game" ? "ins-game-neon-drift" : selectedGoal === "site" ? "forma" : "crm", kind: selectedGoal }} size=${32}/>`}
                          <div>
                            <strong>Oti ${playbook.label} Akışı · ${playbook.badge}</strong>
                            <small>${playbook.summary}</small>
                          </div>
                        </div>
                        <div class="oti-exec-chips">
                          ${playbook.deliverables.map(d => html`<span key=${d}>${d}</span>`)}
                        </div>
                      </div>`}
                      ${hasCarousel
                        ? html`<${window.GitmappInspiration.InspirationCarousel} kind=${selectedGoal} compact=${true} heading=${goal.title + " ilhamları"} onPick=${card => useSuggestion(card.prompt)}/>`
                        : (goalTemplates.length > 0 && html`<div class="gm-dot-goal-tpls">
                          ${goalTemplates.map(t => html`<button type="button" key=${t.id} class="gm-dot-goal-tpl" onClick=${() => launchTemplate(t)}>
                            ${Editorial ? html`<${Editorial.SquircleIcon} item=${t} size=${36}/>` : html`<i class="gm-dot-tpl-swatch" style=${{ background: t.pr || "var(--d-acc)" }} aria-hidden="true"></i>`}
                            <span><b>${t.name}</b><small>${t.sector || t.desc}</small></span>
                            <em>Başlat</em>
                          </button>`)}
                        </div>`)}
                      <div class="gm-dot-inline-row">
                        <button type="button" class="gm-dot-b is-pri" onClick=${() => useSuggestion(goal.starter)}>
                          <${Icon} n="sparkles" s=${14}/> Örnek ${goal.title.toLowerCase()} fikri yaz
                        </button>
                        <button type="button" class="gm-dot-b" onClick=${() => {
                          setActiveBlueprint(() => ({ ...emptyBrief, title: goal.title + " Tasarımı", kind: goal.kind, prompt: goal.starter }));
                          openCanvasSection("design");
                        }}><${Icon} n="eye" s=${14}/> Taslağı düzenle</button>
                      </div>
                    </div>`;
                  })()}
                </div>`}
                ${artPosition<0 && artCard}
                ${messages.map((item, idx) => {
                  const isLast = idx === messages.length - 1;
                  const bp = item.blueprint;
                  const sharedActs = item.role === "assistant" && Array.isArray(item.acts) && item.acts.length > 0 ? item.acts : null;
                  const sharedBuildPrompt = sharedActs
                    ? (sharedActs.find(a => a?.t === "prompt" && a.metin)?.metin
                      || sharedActs.find(a => (a?.t === "yap" || a?.t === "dotBuild") && a.metin)?.metin
                      || messages.slice(0, idx).findLast(m => m.role === "user" && m.text)?.text
                      || "")
                    : "";
                  const sharedBuildKind = sharedActs?.find(a => a?.t === "tur" && ["app","site","game"].includes(a.deger))?.deger || "app";
                  const qSuggestions = isLast && item.role === "assistant" && !pending && Array.isArray(item.suggestions) ? item.suggestions : [];
                  const showTextApprovalCta = isLast && item.role === "assistant" && !pending && !bp && !(sharedActs && sharedBuildPrompt) && !proposal && /ekranda onay bekliyor|son onay sende|onay verdiğinde|onay verdim.*başlat/i.test(item.text || "");
                  const prevAt = idx > 0 ? Number(messages[idx - 1]?.at || 0) : 0;
                  const curAt = Number(item.at || 0);
                  const interleavedVoice = voiceEvents.filter(ev => ev.at > prevAt && (isLast ? true : ev.at <= curAt));
                  const beforeMsgVoice = interleavedVoice.filter(ev => curAt && ev.at <= curAt);
                  const afterMsgVoice = isLast ? interleavedVoice.filter(ev => !curAt || ev.at > curAt) : [];
                  const renderVoiceDivider = ev => html`<div key=${ev.id} class="ag-voice-divider" role="status">
                    <span class="ag-voice-divider-line" aria-hidden="true"></span>
                    <span class="ag-voice-divider-lbl">
                      <${Icon} n="mic" s=${12}/>
                      ${ev.kind === "started"
                        ? `Sesli sohbet başladı · ${formatClockTime(ev.at)}`
                        : `Sesli sohbet bitti${ev.duration > 0 ? " · " + formatCallTime(ev.duration) : ""}`}
                    </span>
                    <span class="ag-voice-divider-line" aria-hidden="true"></span>
                  </div>`;
                  const stepMarks = { done: "✓", in_progress: "◌", pending: "○", blocked: "!" };
                  return html`<${React.Fragment} key=${item.id}>
                  ${beforeMsgVoice.map(renderVoiceDivider)}
                  <div class=${"gm-dot-msg " + item.role} data-channel=${item.channel} data-live=${!item.final && isLast} aria-live=${item.final ? undefined : "off"}>
                    ${item.channel==="voice" && item.role==="assistant" && (item.final
                      ? html`<small class="night-voice gm-dot-sr">Sesli yanıt</small>`
                      : html`<small class="night-voice"><${Orb} size=${16} compact=${true} state="speaking" level=${orbLevel}/> Oti konuşuyor</small>`)}
                    <b class="gm-dot-sr">${item.role === "user" ? "Sen" : assistantName}</b>
                    ${item.role==="assistant" && item.focus && html`<div class="ag-msg-focus"><span class="ag-msg-focus-dot" aria-hidden="true"></span><span>${item.focus}</span></div>`}
                    ${item.role==="assistant" && Array.isArray(item.trace) && item.trace.length>0 && html`<details class="ag-oti-trace">
                      <summary class="ag-oti-trace-sum">
                        <span class="ag-oti-trace-dot" aria-hidden="true"></span>
                        <span>İnceleme adımları (${item.trace.length})</span>
                      </summary>
                      <ul class="ag-oti-trace-list">
                        ${item.trace.map((ev, tIdx) => html`<li key=${tIdx} data-status=${ev.status || "done"}>
                          <span class="ag-oti-trace-lbl">${ev.label}</span>
                          ${ev.target && html`<code class="ag-oti-trace-tgt">${ev.target}</code>`}
                          ${Number.isFinite(ev.ms) && ev.ms > 0 && html`<time class="ag-oti-trace-ms">${ev.ms} ms</time>`}
                        </li>`)}
                      </ul>
                    </details>`}
                    ${item.role==="assistant" && item.activities?.length>0 && html`<${ActivityList} steps=${item.activities.filter(showActivity)} projectCtx=${{ activeProject, studio, projectOptions }}/>`}
                    ${item.role==="assistant" && item.research?.sources?.length>0 && html`<div class="oti-results">${item.research.sources.slice(0,5).map((source,i)=>html`<${WebSourceCard} key=${i} item=${source} compact=${true}/>`)}</div>`}
                    ${item.role === "user" ? html`<p>${item.text}</p>` : html`<${DotMessageBody} text=${item.text}/>`}
                    ${item.role==="assistant" && Array.isArray(item.steps) && item.steps.length>0 && html`<ol class="ag-oti-checklist" aria-label="Uygulama adımları">
                      ${item.steps.map((st, sIdx) => html`<li key=${sIdx} data-status=${st.status || "pending"}><i aria-hidden="true">${stepMarks[st.status] || "○"}</i><span>${st.title}</span></li>`)}
                    </ol>`}
                    ${item.role==="assistant" && item.roadmap && Array.isArray(item.roadmap.phases) && item.roadmap.phases.length>0 && (() => {
                      const rm = item.roadmap;
                      const isLatestRm = !messages.slice(idx + 1).some(m => m.role === "assistant" && m.roadmap?.phases?.length > 0);
                      const rmLabels = { done: "Tamamlandı", in_progress: "Devam ediyor", pending: "Sırada", blocked: "Engelli", skipped: "Atlandı" };
                      return html`<section class="ag-oti-roadmap" aria-label=${rm.title || "Yol haritası"}>
                        <div class="ag-oti-rm-hd">
                          <strong>${rm.title || "Yol haritası"}</strong>
                          <span class="ag-oti-rm-prog">${rm.phases.filter(p => p.status === "done").length}/${rm.phases.length} tamam</span>
                        </div>
                        <ol class="ag-oti-rm-list">
                          ${rm.phases.map((p) => html`<li key=${p.index} data-status=${p.status || "pending"}>
                            <span class="ag-oti-rm-num" aria-hidden="true">${p.status === "done" ? "✓" : p.index}</span>
                            <div class="ag-oti-rm-body">
                              <div class="ag-oti-rm-title">
                                <span>${p.title}</span>
                                <span class="ag-oti-rm-st">${rmLabels[p.status] || "Sırada"}</span>
                                ${p.approvalRequired && html`<span class="ag-oti-rm-gate">Onay gerekir</span>`}
                              </div>
                              ${p.summary && html`<small>${p.summary}</small>`}
                            </div>
                            ${isLatestRm && p.status !== "done" && html`<button type="button" class="ag-oti-rm-go" disabled=${!!pending} onClick=${() => sendTextContent(`${p.index}'den başla`)}>Başlat</button>`}
                          </li>`)}
                        </ol>
                        ${isLatestRm && rm.status !== "done" && html`<div class="ag-oti-rm-acts">
                          <button type="button" class="gm-dot-b is-pri" disabled=${!!pending} onClick=${() => sendTextContent("Sırayla devam et")}>Sıradaki aşamayı başlat</button>
                          <button type="button" class="gm-dot-b" disabled=${!!pending} onClick=${() => sendTextContent("Planı temizle")}>Planı temizle</button>
                        </div>`}
                      </section>`;
                    })()}
                    ${item.role==="assistant" && item.verification && (item.verification.checked?.length > 0 || item.verification.remaining?.length > 0) && html`<div class="ag-oti-verify" role="region" aria-label="Doğrulama özeti">
                      ${item.verification.checked?.length > 0 && html`<div class="ag-oti-verify-row is-ok"><b>Doğrulandı:</b><span>${item.verification.checked.join(" · ")}</span></div>`}
                      ${item.verification.remaining?.length > 0 && html`<div class="ag-oti-verify-row is-rem"><b>Kalan / Onay:</b><span>${item.verification.remaining.join(" · ")}</span></div>`}
                    </div>`}
                    ${bp && html`<section class="gm-dot-blueprint" aria-label=${"Başlangıç planı · " + bp.title}>
                      <div class="gm-dot-bp-top">
                        <h4>${bp.title}</h4>
                        <div class="gm-dot-bp-badges">
                          <span class="gm-dot-bp-badge">${PLATFORM_LABELS[bp.platform] || "Web"}</span>
                          <span class="gm-dot-bp-badge">${KIND_LABELS[bp.kind] || "Uygulama"}</span>
                        </div>
                      </div>
                      ${bp.summary && html`<p class="gm-dot-bp-sum">${bp.summary}</p>`}
                      ${bp.modules?.length > 0 && html`<div class="gm-dot-bp-mods">${bp.modules.map(m => html`<span key=${m} class="gm-dot-bp-mod">${m}</span>`)}</div>`}
                      <div class="gm-dot-bp-acts">
                        <button type="button" class="gm-dot-b is-pri" disabled=${!!pending} onClick=${() => launchBlueprint(bp)}>Geliştirmeye başla</button>
                        <button type="button" class="gm-dot-b" onClick=${() => {
                          setActiveBlueprint(() => ({ ...emptyBrief, ...bp, variants: bp.variants?.length ? bp.variants : DEFAULT_DESIGN_VARIANTS, variantIdx: 0 }));
                          openCanvasSection("design");
                        }}>Taslağı aç</button>
                        <button type="button" class="gm-dot-b" disabled=${!!pending} onClick=${() => editBlueprint(bp)}>Düzenle</button>
                      </div>
                    </section>`}
                    ${!bp && sharedActs && sharedBuildPrompt && html`<section class="gm-dot-blueprint" aria-label="Stüdyo eylemleri">
                      <div class="gm-dot-bp-top">
                        <h4>Stüdyo’da geliştir</h4>
                        <div class="gm-dot-bp-badges">
                          <span class="gm-dot-bp-badge">${KIND_LABELS[sharedBuildKind] || "Uygulama"}</span>
                        </div>
                      </div>
                      <p class="gm-dot-bp-sum">${sharedBuildPrompt.slice(0, 180)}</p>
                      <div class="gm-dot-bp-acts">
                        <button type="button" class="gm-dot-b is-pri" disabled=${!!pending} onClick=${() => {
                          const res = runStudioTaskNow(sharedBuildPrompt, sharedBuildKind, !studioBridge.current()?.hasDocument);
                          if (res && !res.error) setMinimized?.(true);
                        }}>Stüdyo’da başlat</button>
                        <button type="button" class="gm-dot-b" disabled=${!!pending} onClick=${() => useSuggestion(sharedBuildPrompt)}>Düzenle</button>
                      </div>
                    </section>`}
                    ${showTextApprovalCta && html`<div class="gm-dot-actions" role="group" aria-label="Onay işlemleri">
                      <button type="button" class="gm-dot-b is-pri" disabled=${!!pending} onClick=${() => void sendTextContent("Onay verdim, başlat.")}>Onayla ve başlat</button>
                      <button type="button" class="gm-dot-b" disabled=${!!pending} onClick=${() => requestAnimationFrame(() => composer.current?.focus())}>Planı düzenle</button>
                    </div>`}
                    ${(item.uiActions?.length > 0 || item.failoverNote || item.repoRouting?.detectedRepo) && html`<div class="gm-dot-msg-meta">
                      ${item.repoRouting?.detectedRepo && html`<span class="gm-dot-pill" title=${item.repoRouting.reason || "Akıllı depo yönlendirme"}><${Icon} n="github" s=${12}/>${formatFriendlyRepoName(item.repoRouting.detectedRepo, { activeProject, studio, projectOptions })}</span>`}
                      ${(item.uiActions || []).map((a, aIdx) => html`<span key=${aIdx} class="gm-dot-pill"><${Icon} n="compass" s=${12}/>${a.label}</span>`)}
                      ${item.failoverNote && html`<span class="gm-dot-pill">Yedek modelle devam edildi</span>`}
                    </div>`}
                    ${item.final && item.text && html`<div class="gm-dot-msg-foot">
                      <button type="button" class="gm-dot-msg-copy" aria-label=${item.role === "user" ? "Mesajı kopyala" : "Yanıtı kopyala"} title="Kopyala" onClick=${async () => { try { await navigator.clipboard.writeText(item.text); setNotice("Metin kopyalandı."); } catch { setError("Kopyalanamadı."); } }}><${Icon} n="copy" s=${12}/></button>
                      ${curAt > 1000000000 && html`<time class="gm-dot-msg-time">${formatRelativeShort(curAt)}</time>`}
                    </div>`}
                    ${qSuggestions.length > 0 && html`<div class="gm-dot-quick-replies" role="group" aria-label="Hızlı devam seçenekleri">
                      ${qSuggestions.map(s => html`<button type="button" key=${s} class="gm-dot-qchip" onClick=${() => sendTextContent(s)}>${s}</button>`)}
                    </div>`}
                  </div>
                  ${idx===artPosition && artCard}
                  ${afterMsgVoice.map(renderVoiceDivider)}<//>`;
                })}
                ${messages.length === 0 && voiceEvents.map(ev => html`<div key=${ev.id} class="ag-voice-divider" role="status">
                  <span class="ag-voice-divider-line" aria-hidden="true"></span>
                  <span class="ag-voice-divider-lbl">
                    <${Icon} n="mic" s=${12}/>
                    ${ev.kind === "started"
                      ? `Sesli sohbet başladı · ${formatClockTime(ev.at)}`
                      : `Sesli sohbet bitti${ev.duration > 0 ? " · " + formatCallTime(ev.duration) : ""}`}
                  </span>
                  <span class="ag-voice-divider-line" aria-hidden="true"></span>
                </div>`)}
                ${proposal?.kind==="new_project" && !hideRedundantProposal && html`<div class="gm-dot-msg assistant"><p>Yeni bir ${({site:"web sitesi",game:"oyun",app:"uygulama"})[proposal.targetKind]||"proje"} için Stüdyo’yu açacağım. Başlamadan önce isteğini aşağıda düzenleyebilirsin.</p></div>`}
                ${webState.searched && !canvasOpen && html`<section class="oti-run" aria-label="Web araştırması sonucu">
                  <header><${Icon} n="globe" s=${18}/><strong>${webState.searched}</strong></header>
                  ${webState.loading?html`<span role="status">Web’de araştırıyorum…</span>`:webState.error?html`<span role="alert">${webState.error}</span>`:html`<div class="oti-results">${webState.images?.slice(0,5).map(item=>html`<img key=${item.url} src=${item.thumbnail||item.url} referrerPolicy="no-referrer" alt=${item.title||"Arama sonucu"}/>`)}${webState.results?.slice(0,5).map((source,i)=>html`<${WebSourceCard} key=${i} item=${source} compact=${true}/>`)}</div>`}
                  <button type="button" onClick=${()=>openCanvasSection("web")}>Web önizlemesine dön</button>
                </section>`}
                ${live?.steps?.length>0 && html`<${ActivityList} steps=${live.steps} expanded=${true} projectCtx=${{ activeProject, studio, projectOptions }}/>`}
                ${live?.text&&html`<div class="gm-dot-msg assistant" aria-live="off"><${DotMessageBody} text=${live.text}/></div>`}
                ${!showFlow && (flow || studio?.hasDocument) && (() => {
                  const runExec = OtiBuild?.computeExecutionPhases?.({
                    kind: studio?.kind || "app",
                    busy: !!studio?.busy,
                    hasDocument: !!studio?.hasDocument,
                    steps: flow?.steps || [],
                    lastRun: studio?.lastRun || null
                  });
                  const runKind = KIND_LABELS[studio?.kind] || "Uygulama";
                  return html`<section class="oti-run oti-live-stepper" aria-label="Açık çalışma">
                    <header class="oti-live-stepper-hd"><${Icon} n="layers" s=${18}/><strong>${studio?.title||"Stüdyo"}</strong><span class="oti-live-kind-pill">${runKind}</span><small>${flow?.status || runExec?.statusText || ""}</small></header>
                    ${runExec?.phases && html`<ol class="oti-exec-roadmap" aria-label="Çalışma aşamaları">
                      ${runExec.phases.map((ph, i) => html`<li key=${ph.label} data-state=${ph.state}><i>${i + 1}</i>${ph.label}</li>`)}
                    </ol>`}
                    <${ActivityList} steps=${flow?.steps} expanded=${!!studio?.busy} projectCtx=${{ activeProject, studio, projectOptions }}/>
                    <div class="gm-dot-actions">
                      <button type="button" class="gm-dot-b" onClick=${() => { setPaneLayout("split"); setFlowTab("steps"); }}><${Icon} n="code" s=${14}/>Akışı aç</button>
                      ${studio?.hasDocument && html`<button type="button" class="gm-dot-b is-pri" onClick=${preview}><${Icon} n="play" s=${14}/>Önizlemeyi aç</button>`}
                    </div>
                  </section>`;
                })()}
                ${current?.files?.length > 0 && html`<div class="ag-diff-summary" role="region" aria-label="Değişen dosya özeti">
                  <span class="ag-diff-count">${current.files.length} dosya değişti</span>
                  <button type="button" class="ag-diff-btn" onClick=${() => { if (current.pr?.url) window.open(current.pr.url, "_blank", "noopener,noreferrer"); else { setPaneLayout("split"); setFlowTab("code"); } }}><${Icon} n="code" s=${13}/>İncele</button>
                </div>`}
                ${(pending==="image" || ((pending === "chat" || bridge?.busy) && !live?.text && !studio?.busy)) && html`<div class="ag-live-focus-wrap">
                  <button type="button" class="ag-live-focus" aria-expanded=${liveFocusOpen} onClick=${() => setLiveFocusOpen(v => !v)}>
                    <span class="gm-dot-thinking-dot" aria-hidden="true"></span>
                    <span class="ag-live-focus-text gm-shimmer-text">${pending==="image"?"Görsel oluşturuluyor…":live?.status||"Bağlam ve proje durumu inceleniyor…"}</span>
                    ${thinkingElapsed > 0 && html`<time class="ag-live-focus-time">${thinkingElapsed}s</time>`}
                    <span class="ag-live-focus-chev" aria-hidden="true">${liveFocusOpen ? "⌄" : "›"}</span>
                  </button>
                  ${liveFocusOpen && html`<div class="ag-live-focus-detail">
                    <p>${activeProject ? `Aktif proje: ${activeProject.title || activeProject.repo}` : studio?.title ? `Aktif Stüdyo: ${studio.title}` : "Çalışma alanı bağlamı okunuyor"}</p>
                    ${live?.steps?.length > 0 && html`<${ActivityList} steps=${live.steps} expanded=${true} projectCtx=${{ activeProject, studio, projectOptions }}/>`}
                  </div>`}
                </div>`}
                ${output && html`<section class="oti-inline" aria-label="Oti raporu">
                  <header><strong>${output.title || "Rapor"}</strong><button type="button" class="gm-dot-ib" aria-label="Raporu kapat" onClick=${()=>setOutput(null)}><${Icon} n="x" s=${16}/></button></header>
                  <p>${output.subtitle || output.summary}</p>
                  ${output.metrics?.length>0&&html`<div class="oti-metrics">${output.metrics.map((m,i)=>html`<div key=${i}><small>${m.label}</small><b>${m.value}</b></div>`)}</div>`}
                  ${output.markdown && html`<details><summary>Raporun tamamı</summary><${DotMessageBody} text=${output.markdown}/></details>`}
                  ${output.slides?.map((slide,i)=>html`<details class="oti-slide" key=${i}><summary><${Icon} n="layers" s=${18}/> ${i+1} · ${slide.title}</summary><p>${slide.body||slide.subtitle}</p>
                    ${slide.bullets?.map((line,j)=>html`<p key=${j}>${line}</p>`)}</details>`)}
                  ${output.bars?.map((bar,i)=>html`<div key=${i}>${bar.label} · ${bar.value}</div>`)}
                </section>`}
                ${receipt && html`<div class="oti-receipt" role="status">${receipt}</div>`}
                ${service && renderConnection && html`<section class="oti-inline" aria-label="Bağlantılar">
                  <header><strong>Bağlantılar</strong><button type="button" class="gm-dot-ib" aria-label="Bağlantıları kapat" onClick=${()=>setService("")}><${Icon} n="x" s=${16}/></button></header>
                  <div class="oti-options">${Object.entries({github:"GitHub",google:"Google",hostinger:"Hostinger",canva:"Canva",openai:"OpenAI"}).map(([id,name])=>html`<button key=${id} type="button" aria-pressed=${service===id} onClick=${()=>setService(id)}>${name}</button>`)}</div>
                  ${service !== "list" && renderConnection(service)}
                </section>`}
                ${inboxOpen && html`<section class="oti-inline" aria-label="Onaylar ve izinler">
                  <header><strong>Onaylar ve izinler${inbox.length ? " (" + inbox.length + ")" : ""}</strong>
                    <button type="button" class="gm-dot-b" disabled=${!!deciding} onClick=${()=>refreshQueue(true)}>Yenile</button>
                    <button type="button" class="gm-dot-ib" aria-label="Onayları gizle" onClick=${()=>setInboxOpen(false)}><${Icon} n="minus" s=${16}/></button>
                  </header>
                  ${checking ? html`<p role="status">Onaylar kontrol ediliyor…</p>` : inboxIssue ? html`<p role="alert">${inboxIssue}</p>` : !inbox.length && html`<p role="status">Bekleyen onay yok.</p>`}
                  ${inbox.map(row=>html`<article key=${keyOf(row)}>
                    <small>${row.target} · ${row.source==="order"?"Sunucu işlemi":row.source==="permission"?"Yetki isteği":"Kişisel ajan"}${row.created ? " · " + row.created : ""}</small>
                    <strong>${row.title}</strong><p>${row.detail}</p>
                    <div class="oti-options">
                      <button type="button" class="oti-confirm" disabled=${!!deciding || !!inboxIssue || checking} onClick=${()=>decide(row,true)}>${deciding===keyOf(row)?"İşleniyor…":row.action}</button>
                      <button type="button" disabled=${!!deciding || !!inboxIssue || checking} onClick=${()=>decide(row,false)}>Reddet</button>
                    </div>
                  </article>`)}
                </section>`}
              </div>
              ${capturedContext?.items?.length > 0 && html`<section class="gm-dot-work" aria-label="Yakalanan kaynaklar">
                <header><b>${capturedContext.items.length} yakalanan kaynak eklendi</b><button type="button" class="gm-dot-ib is-sm" aria-label="Yakalanan bağlamı kaldır" onClick=${() => setCapturedContext(null)}><${Icon} n="x" s=${14}/></button></header>
                <p>${capturedContext.items.slice(0, 3).map(x => x.title).filter(Boolean).join(" · ")}</p>
                <div class="gm-dot-actions">
                  <button type="button" class="gm-dot-b is-pri" onClick=${() => {
                    const p = window.GitmappCaptureStore?.buildPrompt?.(capturedContext.items, "app") || capturedContext.prompt;
                    setCapturedContext(null);
                    if (p) void runStudioTaskNow(p, "app", !studioBridge.current());
                  }}>Stüdyo’da Başlat</button>
                  <button type="button" class="gm-dot-b" onClick=${() => dispatchEvent(new CustomEvent("gm:open-web-capture", { detail: { mode: "tray" } }))}>Kaynakları Aç</button>
                </div>
              </section>`}
              ${liveCheck && html`<section class=${"gm-dot-work" + (liveCheck.ok ? " is-ok" : " is-warn")} aria-label="Canlı site doğrulaması">
                <header><b>${liveCheck.ok ? "Canlı site doğrulandı" : "Canlı sitede uyarı var"}</b><button type="button" class="gm-dot-ib is-sm" aria-label="Doğrulamayı kapat" onClick=${() => setLiveCheck(null)}><${Icon} n="x" s=${14}/></button></header>
                <p>${liveCheck.summary || liveCheck.error}</p>
                ${liveCheck.url && html`<a href=${liveCheck.url} target="_blank" rel="noopener noreferrer">${liveCheck.url}</a>`}
              </section>`}
              ${current?.status && html`<section class=${"gm-dot-work" + (current.error || current.status === "sorun" || current.status === "yayin_hatasi" ? " is-warn" : "")} aria-label="Kod işi">
                <header><span class="gm-dot-state" data-state=${current.status}></span><b>${labels[current.status] || current.status}</b>${(current.repo || activeProject?.repo) && html`<span class="gm-dot-work-repo">${current.repo || activeProject?.repo}</span>`}${active(current.status) ? html`<button type="button" class="gm-dot-b" disabled=${pending || current.cancelRequested} onClick=${() => action("stop", async () => setWork(await request("POST", "/work/stop", { project, run: current.runId })))}><${Icon} n="stop" s=${13}/> Durdur</button>` : current.status !== "yayinlaniyor" && html`<button type="button" class="gm-dot-ib is-sm" disabled=${!!pending} aria-label="Kod işi kartını kapat" title="Kartı kapat" onClick=${() => action("dismiss", async () => setWork(await request("POST", "/work/dismiss", { project })))}><${Icon} n="x" s=${14}/></button>`}</header>
                <p>${current.title}</p>${current.step && html`<small>${current.step}</small>`}
                ${current.error && html`<div class="gm-dot-work-err" role="alert">Neden: ${current.error}</div>`}
                ${current.pr && html`<a href=${current.pr.url} target="_blank" rel="noopener noreferrer">PR #${current.pr.number} · Değişiklikleri incele</a>`}
                ${current.files.length > 0 && html`<details><summary>Değişen dosyalar (${current.files.length})</summary><ul>${current.files.map(file => html`<li key=${typeof file === "string" ? file : file.path}>${typeof file === "string" ? file : file.path}</li>`)}</ul></details>`}
                ${current.questions?.length > 0 && html`<${Questions} key=${current.runId} qs=${current.questions} busy=${!!pending || current.cancelRequested}
                  onSend=${answers => action("answer", async () => setWork(await request("POST", "/work/answer", { project, run: current.runId, answers })))}/>`}
                ${current.queued && html`<div class="gm-dot-queue"><small>${current.queued.error || "Sıradaki istek"} · ${current.queued.text}</small>
                  <button type="button" class="gm-dot-b" disabled=${pending} onClick=${() => action("queue", async () => {
                    await request("DELETE", "/work/queue/" + current.queued.id + query(project));
                    await load();
                  })}>Kaldır</button></div>`}
              </section>`}
              ${proposal?.kind === "reminder" && html`<section class="gm-dot-work is-ask" aria-label="Hatırlatma önerisi">
                <b>${proposal.title}</b>
                <time datetime=${proposal.at}>${date.format(Date.parse(proposal.at))}</time>
                <div class="gm-dot-actions"><button type="button" class="gm-dot-b is-pri" disabled=${pending} onClick=${() => approveReminder()}>Hatırlatmayı kaydet</button>
                  <button type="button" class="gm-dot-b" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button></div>
              </section>`}
              ${proposal?.kind === "mail_draft" && html`<section class="gm-dot-work is-ask" aria-label="E-posta gönderim onayı">
                <b>E-posta taslağı · onay bekliyor</b>
                <input class="gm-dot-field" aria-label="Onaylanacak alıcı" value=${proposal.to || ""} onInput=${e => setProposal({ ...proposal, to: e.target.value })}/>
                <input class="gm-dot-field" aria-label="Onaylanacak konu" value=${proposal.subject || ""} onInput=${e => setProposal({ ...proposal, subject: e.target.value })}/>
                <textarea class="gm-dot-field" aria-label="Onaylanacak e-posta metni" rows="3" value=${proposal.body || ""} onInput=${e => setProposal({ ...proposal, body: e.target.value })}></textarea>
                <div class="gm-dot-actions">
                  <button type="button" class="gm-dot-b is-pri" disabled=${pending} onClick=${approveMailDraft}>Onayla ve Gönder</button>
                  <button type="button" class="gm-dot-b" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button>
                </div>
              </section>`}
              ${proposal?.kind === "note" && html`<section class="gm-dot-work is-ask" aria-label="Not önerisi">
                <b>Not · ${proposal.title}</b>
                <p>${proposal.body}</p>
                <div class="gm-dot-actions">
                  <button type="button" class="gm-dot-b is-pri" disabled=${pending} onClick=${approveNote}>Notlara kaydet</button>
                  <button type="button" class="gm-dot-b" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button>
                </div>
              </section>`}
              ${proposal?.kind === "publish" && html`<section class="gm-dot-work is-ask" aria-label="Yayın hazırlığı">
                <b>Canlıya yayın · onay bekliyor</b>
                ${proposal.domain && html`<p>Hedef alan adı: <b>${proposal.domain}</b></p>`}
                <div class="gm-dot-actions">
                  <button type="button" class="gm-dot-b is-pri" disabled=${pending} onClick=${() => {
                    window.dispatchEvent(new CustomEvent("gm:open-publish-drawer", { detail: { domain: proposal.domain || "" } }));
                    setProposal(null);
                  }}>Yayınla panelini aç</button>
                  <button type="button" class="gm-dot-b" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button>
                </div>
              </section>`}
              ${proposal?.kind === "commit" && html`<section class="gm-dot-work is-ask" aria-label="Commit onay kartı">
                <b>Commit Hazır · ${proposal.branch || studio?.branch || "main"}</b>
                <input class="gm-dot-field" aria-label="Commit mesajı" value=${proposal.message || ""} onInput=${e => setProposal({ ...proposal, message: e.target.value })}/>
                <div class="gm-dot-actions">
                  <button type="button" class="gm-dot-b is-pri" disabled=${!!pending || gitBusy} onClick=${() => void approveCommit()}>${gitBusy ? "Kaydediliyor…" : "Onayla ve Commit Et"}</button>
                  <button type="button" class="gm-dot-b" disabled=${!!pending || gitBusy} onClick=${() => setProposal(null)}>Vazgeç</button>
                </div>
              </section>`}
              ${proposal?.kind === "merge_pr" && html`<section class="gm-dot-work is-ask" aria-label="PR birleştirme onay kartı">
                <b>${proposal.number ? `PR #${proposal.number}` : "Çalışma Dalı"} Birleştir (${proposal.branch || "dal"} → ${proposal.into || "main"})</b>
                <small class="gm-dot-muted">${proposal.title ? `${proposal.title} · ` : ""}Birleştirme öncesi otomatik çakışma önizlemesi kontrol edilir.</small>
                <div class="gm-dot-actions">
                  <button type="button" class="gm-dot-b is-pri" disabled=${!!pending || gitBusy} onClick=${() => void approveMergePr()}>${gitBusy ? "Kontrol ediliyor…" : "Temizse Onayla ve Birleştir"}</button>
                  <button type="button" class="gm-dot-b" disabled=${!!pending || gitBusy} onClick=${() => setProposal(null)}>Vazgeç</button>
                </div>
              </section>`}
              ${proposal?.kind === "push_publish" && html`<section class="gm-dot-work is-ask" aria-label="Push ve yayın onay kartı">
                <b>${proposal.target === "live" ? "Canlıya Yayın" : proposal.target === "both" ? "GitHub Push + Canlı Yayın" : "GitHub Push"} Onayı</b>
                <small class="gm-dot-muted">${proposal.domain || proposal.branch || "Seçili çalışma"}</small>
                <div class="gm-dot-actions">
                  <button type="button" class="gm-dot-b is-pri" disabled=${!!pending || gitBusy} onClick=${() => void approvePushPublish()}>${gitBusy ? "Uygulanıyor…" : "Onayla ve Uygula"}</button>
                  <button type="button" class="gm-dot-b" disabled=${!!pending || gitBusy} onClick=${() => setProposal(null)}>Vazgeç</button>
                </div>
              </section>`}
              ${proposal && !["reminder", "mail_draft", "note", "publish", "commit", "merge_pr", "push_publish"].includes(proposal.kind) && !hideRedundantProposal && (() => {
                const isNewProp = proposal.kind === "new_project" || !studio && !project;
                const propKind = ["app", "site", "game"].includes(proposal.targetKind) ? proposal.targetKind : "app";
                const propPb = OtiBuild?.KIND_PLAYBOOKS?.[propKind] || null;
                return html`<section class=${"gm-dot-work is-ask" + (isNewProp ? " is-exec-plan" : "")} aria-label="Görev isteğini onayla">
                  <div class="oti-exec-playbook-hd">
                    ${Editorial && isNewProp && html`<${Editorial.SquircleIcon} item=${{ id: propKind === "game" ? "ins-game-neon-drift" : propKind === "site" ? "forma" : "crm", kind: propKind }} size=${36}/>`}
                    <div>
                      <b>${proposal.kind === "new_project" ? `Yeni ${KIND_LABELS[propKind] || "Proje"} · Stüdyo’da Başlat` : `${projectName} · ${!project ? "Stüdyo isteği" : active(current?.status) ? "İşe ek istek" : "Kod isteği"}`}</b>
                      ${isNewProp && html`<small class="oti-exec-mode">${countdown > 0 ? `Auto: ${countdown} sn içinde yürütülür` : "Onaylı başlangıç · Başlat dediğinde yürütülür"}</small>`}
                    </div>
                  </div>
                  ${isNewProp && html`<div class="oti-exec-kinds" role="group" aria-label="Proje türünü değiştir">
                    ${[["app", "Uygulama"], ["site", "Web Sitesi"], ["game", "Oyun"]].map(([k, lbl]) => html`<button type="button" key=${k} aria-pressed=${propKind === k}
                      onClick=${() => setProposal(p => p ? { ...p, targetKind: k, edited: true } : p)}>${lbl}</button>`)}
                  </div>`}
                  ${isNewProp && propPb && html`<ol class="oti-exec-roadmap" aria-label="Oti yürütme adımları">
                    ${propPb.stages.map((st, idx) => html`<li key=${st} data-state=${idx === 0 ? "running" : "idle"}><i>${idx + 1}</i>${st}</li>`)}
                  </ol>`}
                  <textarea class="gm-dot-field" aria-label=${project ? "Onaylanacak kod isteği" : "Onaylanacak görev isteği"} rows="2" maxlength="4000" value=${proposal.text}
                    onInput=${event => setProposal({ ...proposal, text: event.target.value, edited: true })}></textarea>
                  ${countdown > 0 && html`<small role="status">Auto: ${countdown} sn içinde Stüdyo’ya gönderilecek. Düzenlersen ya da Vazgeç dersen beklerim.</small>`}
                  <div class="gm-dot-actions"><button type="button" class="gm-dot-b is-pri" disabled=${pending || proposal.text.trim().length < 8}
                    onClick=${approve}>${proposal.kind === "new_project" || !studio && !project ? "Yeni projeyi başlat" : !project ? "Onayla ve Stüdyo’ya gönder" : active(current?.status) ? "Onayla ve sıraya al" : "Onayla ve gönder"}</button>
                    <button type="button" class="gm-dot-b" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button></div>
                </section>`;
              })()}
            </div>
            <footer class="gm-dot-realtime-footer" data-voice-docked=${(!canvasOpen && (callActive || voicePaused || callRinging || status === "connecting")) ? "true" : "false"}>
              ${away&&html`<button class="oti-down" type="button" aria-label="Son mesaja git" onClick=${()=>{followLog.current=true;setAway(false);log.current.scrollTop=log.current.scrollHeight}}><${Icon} n="arrowUp" s=${18}/></button>`}
              ${intent&&html`<button type="button" class="oti-intent" aria-label="Araç seçimini kaldır" onClick=${()=>setIntent("")}><${Icon} n=${intent==="web"?"globe":"image"} s=${16}/>${intent==="web"?"Web’de ara":"Görsel üret · "+(context.provider==="openai"?"Kişisel hesap":"Gitmapp kredisi")}<${Icon} n="x" s=${15}/></button>`}
              ${slashVisible && html`<div class="oti-slash-menu" role="listbox" aria-label="Oti hızlı komutlar">
                ${slashMatches.length ? slashMatches.map((item, idx) => html`<button type="button" key=${item.cmd} role="option" aria-selected=${idx === (slashIdx % slashMatches.length)}
                  class=${"oti-slash-item" + (idx === (slashIdx % slashMatches.length) ? " is-active" : "")}
                  onMouseEnter=${() => setSlashIdx(idx)}
                  onClick=${() => runSlashCommand(item)}>
                  <span class="oti-slash-ic" aria-hidden="true"><${Icon} n=${item.icon} s=${15}/></span>
                  <span class="oti-slash-copy"><b>${item.label}</b><small>${item.hint}</small></span>
                  <kbd class="oti-slash-cmd">${item.cmd}</kbd>
                </button>`) : html`<p class="oti-slash-empty">Eşleşen hızlı komut yok.</p>`}
              </div>`}
              ${mentionVisible && html`<div class="oti-slash-menu oti-mention-menu" role="listbox" aria-label="Bağlam etiketleri">
                ${mentionMatches.length ? mentionMatches.map((item, idx) => html`<button type="button" key=${item.tag + ":" + idx} role="option" aria-selected=${idx === (mentionIdx % mentionMatches.length)}
                  class=${"oti-slash-item" + (idx === (mentionIdx % mentionMatches.length) ? " is-active" : "")}
                  onMouseEnter=${() => setMentionIdx(idx)}
                  onClick=${() => applyMentionItem(item)}>
                  <span class="oti-slash-ic" aria-hidden="true"><${Icon} n=${item.icon} s=${15}/></span>
                  <span class="oti-slash-copy"><b>${item.label}</b><small>${item.desc}</small></span>
                  <kbd class="oti-slash-cmd">${item.tag}</kbd>
                </button>`) : html`<p class="oti-slash-empty">Eşleşen bağlam etiketi yok.</p>`}
              </div>`}
              ${(() => {
                const showVoiceDock = !canvasOpen && (callActive || voicePaused || callRinging || status === "connecting");
                const LiveDock = window.__gmChrome?.LiveVoiceDock;
                const composerForm = html`<form class="gm-dot-composer" data-route=${composerRoute} data-voice-attached=${showVoiceDock && !!LiveDock ? "true" : "false"} data-long=${draft.includes("\n")||draft.length>34||dotImages.length>0} onSubmit=${sendText}>
                <input ref=${dotFileRef} type="file" accept="image/*" multiple hidden aria-label="Oti sohbetine ekran görüntüsü ekle" onChange=${e => { addDotImages(e.currentTarget.files); e.currentTarget.value = ""; }}/>
                ${(dotImages.length > 0 || mrState?.analyzing) && html`<div class="gm-dot-img-strip">
                  ${dotImages.map(im => html`<span key=${im.id} class="gm-dot-img-thumb"><img src=${im.data} alt=${im.name}/><button type="button" class="gm-dot-img-rm" aria-label=${im.name + " görselini kaldır"} title="Görseli kaldır" onClick=${() => setDotImages(prev => prev.filter(x => x.id !== im.id))}><${Icon} n="x" s=${11}/></button></span>`)}
                  ${DotRepoRoutingPill && html`<${DotRepoRoutingPill} compact=${true} routing=${mrState?.routing} analyzing=${!!mrState?.analyzing} repos=${mrState?.repos||[]} activeRepo=${mrState?.activeRepo||""} onSwitchRepo=${(repo, branch) => window.GitmappMultiRepo?.store?.setActiveRepo?.(repo, { branch, api, user })}/>`}
                </div>`}
                <textarea ref=${composer} rows="1" aria-label="Oti’ye mesaj" placeholder=${intent==="image"?"Görseli tarif et":intent==="web"?"Ne arayalım?":composerRoute==="dev"?"Geliştirmek istediğin özelliği veya düzeltmeyi yaz…":composerRoute==="design"?"Tasarım, renk veya düzen değişikliğini yaz…":"Her şeyi sor, @ ile bahset, / ile komut seç"} maxlength="4000" value=${draft}
                  onPaste=${e => {
                    const imgs = window.GitmappMultiRepo?.extractPastedImages
                      ? window.GitmappMultiRepo.extractPastedImages(e.clipboardData)
                      : [...(e.clipboardData?.files || [])].filter(f => String(f.type || "").startsWith("image/"));
                    if (imgs.length) {
                      e.preventDefault();
                      addDotImages(imgs);
                    }
                  }}
                  onInput=${event => { const val = event.target.value; setDraft(val); setSlashIdx(0); setMentionIdx(0); if (val.startsWith("/") && !val.includes("\n") && !/\s/.test(val)) { setSlashOpen(true); setMentionOpen(false); } else if (slashOpen) setSlashOpen(false); if (!val.startsWith("/") && /(?:^|\s)@[a-zA-Z0-9çğıöşüÇĞİÖŞÜ_.:/-]{0,36}$/.test(val)) setMentionOpen(true); else if (mentionOpen) setMentionOpen(false); fitComposer(event.target); }}
                  onKeyDown=${event => {
                    if (slashVisible && slashMatches.length) {
                      if (event.key === "ArrowDown") { event.preventDefault(); setSlashIdx(i => (i + 1) % slashMatches.length); return; }
                      if (event.key === "ArrowUp") { event.preventDefault(); setSlashIdx(i => (i - 1 + slashMatches.length) % slashMatches.length); return; }
                      if (event.key === "Escape") { event.preventDefault(); setSlashOpen(false); if (draft === "/") setDraft(""); return; }
                      if (event.key === "Enter" && !event.shiftKey && !event.isComposing && !event.nativeEvent?.isComposing) {
                        event.preventDefault();
                        runSlashCommand(slashMatches[slashIdx % slashMatches.length]);
                        return;
                      }
                    }
                    if (mentionVisible && mentionMatches.length) {
                      if (event.key === "ArrowDown") { event.preventDefault(); setMentionIdx(i => (i + 1) % mentionMatches.length); return; }
                      if (event.key === "ArrowUp") { event.preventDefault(); setMentionIdx(i => (i - 1 + mentionMatches.length) % mentionMatches.length); return; }
                      if (event.key === "Escape") { event.preventDefault(); setMentionOpen(false); return; }
                      if (event.key === "Enter" && !event.shiftKey && !event.isComposing && !event.nativeEvent?.isComposing) {
                        event.preventDefault();
                        applyMentionItem(mentionMatches[mentionIdx % mentionMatches.length]);
                        return;
                      }
                    }
                    if (event.key === "Enter" && !event.shiftKey && !event.isComposing && !event.nativeEvent?.isComposing) {
                      event.preventDefault();
                      if ((draft.trim() || dotImages.length > 0) && !pending && !bridge?.busy) event.currentTarget.form.requestSubmit();
                    }
                  }}></textarea>
                <div class="gm-dot-composer-bar">
                  <div class="gm-dot-menu-wrap">
                    <button type="button" class="gm-dot-ib" aria-label="Araçlar" aria-haspopup="menu" aria-expanded=${menu === "tools"} onClick=${() => setMenu(menu === "tools" ? null : "tools")}><${Icon} n="plus" s=${18}/></button>
                    ${menu === "tools" && html`<div class="gm-dot-menu is-up" role="menu" aria-label=${`${assistantName} araçları`}>
                      ${endpoint && menuItem("shield", "Onaylar ve izinler", () => refreshQueue(true), { hint: inbox.length ? String(inbox.length) : "" })}
                      ${renderConnection && menuItem("link", "Bağlantılar", () => showService())}
                      ${menuItem("image", "Ekran görüntüsü / Görsel ekle", () => { setMenu(null); dotFileRef.current?.click(); }, { disabled: !!pending || dotImages.length >= 3 })}
                      ${menuItem("image","Görsel üret",()=>chooseIntent("image"),{disabled:!!pending})}
                      ${menuItem("globe","Web’de araştır",()=>chooseIntent("web"),{disabled:!!pending})}
                      ${menuItem("sparkles", "Şablonlar", () => setTemplatesOpen(true), { hint: allTemplates.length ? String(allTemplates.length) : "" })}
                      ${menuItem("palette", "Proje taslağı", () => openCanvasSection("design"))}
                      ${menuItem("globe", "Web önizlemesi", () => openCanvasSection("web"))}
                      ${menuItem("code", "Dallar ve incelemeler", () => openCanvasSection("branches"))}
                      ${menuItem("edit", "Notlarım", () => openCanvasSection("notes"))}
                      ${menuItem("zap", codeTaskLabel, giveCodeTask, { disabled: !!pending, hint: draft.trim().length < 8 ? "Taslağı yaz" : "" })}
                      ${stageApi && html`<hr/>`}
                      ${stageApi && menuItem("mail", "Mail", () => stageApi.openStage("mail"))}
                      ${stageApi && menuItem("layers", isGit ? "Yönetim Sahnesi" : "3B Sunum Sahnesi", () => stageApi.openStage("sunum"))}
                      ${endpoint && menuItem("bell", "Bildirimler ve hatırlatmalar", () => setRemindersOpen(true), { hint: unread ? String(unread) : (snapshot?.reminders?.length ? String(snapshot.reminders.length) : "") })}
                    </div>`}
                  </div>
                  <button type="button" class="gm-dot-ib oti-attach-quick" aria-label="Ekran görüntüsü veya görsel ekle" title="Ekran görüntüsü veya görsel ekle" disabled=${!!pending || dotImages.length >= 3} onClick=${() => dotFileRef.current?.click()}><${Icon} n="image" s=${17}/></button>
                  <button type="button" class=${"gm-dot-ib oti-slash-trigger" + (slashVisible ? " is-active" : "")} aria-label="Hızlı komutlar" aria-expanded=${slashVisible} title="Hızlı komutlar (/)" onClick=${() => { setSlashIdx(0); setMentionOpen(false); setSlashOpen(v => !v); requestAnimationFrame(() => composer.current?.focus({ preventScroll: true })); }}><span class="oti-slash-glyph" aria-hidden="true">/</span></button>
                  <button type="button" class=${"gm-dot-ib oti-mention-trigger" + (mentionVisible ? " is-active" : "")} aria-label="Bağlam ekle" aria-expanded=${mentionVisible} title="Bağlam etiketle (@)" onClick=${() => { setMentionIdx(0); setSlashOpen(false); setMentionOpen(v => !v); requestAnimationFrame(() => composer.current?.focus({ preventScroll: true })); }}><span class="oti-slash-glyph" aria-hidden="true">@</span></button>
                  ${(showDevPane || showDesignPane) && html`<button type="button" class="oti-route-chip" data-route=${composerRoute} aria-label=${"Mesaj hedefi: " + ({ auto: "Akıllı", dev: "Geliştir", design: "Tasarım", chat: "Sohbet" }[composerRoute] || "Akıllı") + " · değiştirmek için dokun"} title="Mesaj hedefini değiştir" onClick=${cycleComposerRoute}>${{ auto: "Akıllı", dev: "Geliştir", design: "Tasarım", chat: "Sohbet" }[composerRoute] || "Akıllı"}</button>`}
                  <span class="gm-dot-spacer" aria-hidden="true"></span>
                  <button type="button" class="oti-policy-chip" data-policy=${policy} aria-label=${"Çalışma kipi: " + (POLICY_META[policy] || POLICY_META.auto).label + " · değiştirmek için dokun"} title=${(POLICY_META[policy] || POLICY_META.auto).hint} onClick=${togglePolicy}><${Icon} n=${(POLICY_META[policy] || POLICY_META.auto).icon} s=${13}/><span>${(POLICY_META[policy] || POLICY_META.auto).label}</span></button>
                  ${!showVoiceDock && html`<button type="button" class="gm-dot-ib oti-voice-quick" aria-label="Sesli sohbeti başlat" title="Sesli sohbeti başlat" disabled=${!online || !canStartVoice} onClick=${startDockedVoice}><${CallIcon} kind="mic" size=${17}/></button>`}
                  ${live?.canStop ? html`<button type="button" class="oti-stop" data-flow-state="working" aria-label="İşlemi durdur" onClick=${()=>{if(!bridge.stop())setNotice("İşlemin durumu değişti. Akışı kontrol et.")}}><span></span></button>` :
                    html`<button type="submit" class="gm-dot-send" data-flow-state=${pending==="chat"||audioState.thinking?"thinking":studio?.busy?"working":webState.loading?"searching":draft.trim()?"typing":"idle"} aria-label="Gönder" title="Gönder" disabled=${!!pending || bridge?.busy || status === "connecting" || (!draft.trim() && !dotImages.length)}><${Icon} n="arrowUp" s=${20}/></button>`}
                </div>
              </form>`;
                if (!showVoiceDock || !LiveDock) return composerForm;
                return html`<div class="ag-oti-prompt-aura">
                  <${LiveDock}
                    active=${true}
                    dockedAboveComposer=${true}
                    state=${callRinging || status === "connecting" ? "connecting" : mood}
                    level=${orbLevel}
                    elapsed=${callElapsed}
                    speakerName=${assistantName}
                    muted=${muted}
                    speakerMuted=${audioState.muted}
                    paused=${voicePaused}
                    expanded=${liveMode}
                    onToggleMute=${toggleCallMic}
                    onToggleSpeaker=${toggleAutoSpeak}
                    onTogglePause=${callActive ? pauseCall : startDockedVoice}
                    onToggleExpand=${() => setLiveMode(v => !v)}
                    onEnd=${() => stopVoice()}
                  />
                  ${composerForm}
                </div>`;
              })()}
            </footer>
          </div>
          ${canvasOpen && html`<section class="gm-dot-canvas-pane" aria-label="Oti çalışma alanı">
            <header class="gm-dot-canvas-nav">
              <button type="button" class="oti-back" onClick=${continueFromTool}><${Icon} n="chevLeft" s=${16}/> Sohbete dön</button>
              <select class="oti-view" aria-label="Oti aracı" value=${canvasTab} onChange=${e=>openCanvasSection(e.target.value)}>
                <option value="design">Proje taslağı</option>
                <option value="web">Web araştırması</option>
                <option value="branches">Dallar ve değişiklikler</option>
                <option value="notes">Notlar</option>
              </select>
            </header>
            <div class="gm-dot-canvas-scroll">
              ${canvasTab === "design" && html`
                <div class="oti-brief">
                  <input class="gm-dot-field" aria-label="Proje başlığı" placeholder="Proje başlığı" value=${activeBlueprint.title || ""}
                    onInput=${e => setActiveBlueprint(p => ({ ...p, title:e.target.value }))}/>
                  <textarea class="gm-dot-field" aria-label="Proje taslağı" rows="8" placeholder="Ne yapmak istiyorsun? Özellikleri ve tasarımı anlat."
                    value=${activeBlueprint.prompt || ""} onInput=${e=>setActiveBlueprint(p=>({...p,prompt:e.target.value}))}></textarea>
                  ${!!activeBlueprint.modules?.length && html`<div class="gm-dot-bp-mods">
                    ${activeBlueprint.modules.map(m=>html`<button type="button" class="gm-dot-chip-btn" key=${m} aria-label=${"Modülü kaldır: "+m}
                      onClick=${()=>setActiveBlueprint(p=>({...p,modules:p.modules.filter(v=>v!==m)}))}>${m} ×</button>`)}
                  </div>`}
                  <div class="gm-dot-actions">
                    <select class="oti-view" aria-label="Proje türü" value=${activeBlueprint.kind}
                      onChange=${e=>setActiveBlueprint(p=>({...p,kind:e.target.value}))}>
                      <option value="app">Uygulama</option><option value="site">Web sitesi</option><option value="game">Oyun</option>
                    </select>
                    <button type="button" class="gm-dot-b" disabled=${!briefPrompt || !!pending} onClick=${()=>void saveNoteItem(activeBlueprint.title || "Taslak",briefPrompt,"design")}>Notlara kaydet</button>
                    <button type="button" class="gm-dot-b is-pri" disabled=${briefPrompt.length<8 || !!pending}
                      onClick=${()=>launchBlueprint({...activeBlueprint,prompt:briefPrompt})}>Geliştirmeye başla</button>
                  </div>
                </div>
              `}
              ${canvasTab === "web" && html`
                <form class="gm-dot-inline-row" onSubmit=${e => { e.preventDefault(); void runWebSearch(webState.query); }}>
                  <input class="gm-dot-field" aria-label="Web’de canlı ara" placeholder="Web’de ara veya https:// adres yaz…" value=${webState.query}
                    onInput=${e => setWebState(s => ({ ...s, query: e.target.value }))}/>
                  <button type="submit" class="gm-dot-b is-pri" disabled=${webState.loading}>${webState.loading ? "Aranıyor…" : "Ara"}</button>
                </form>
                <input type="file" hidden ref=${screenshotInput} aria-label="Web ekran görüntüsü" accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange=${e=>{const file=e.currentTarget.files[0];e.currentTarget.value="";if(file)void downloadToWorkshop(file)}}/>
                <div class="gm-dot-actions">
                  <button type="button" class="gm-dot-b" disabled=${transferring||webState.loading} onClick=${()=>screenshotInput.current?.click()}>
                    <${Icon} n="upload" s=${14}/> Ekran görüntüsünü Atölye’de aç
                  </button>
                </div>
                ${webState.error && html`<p class="gm-dot-muted" role="alert">${webState.error}</p>`}
                ${webState.results.length > 0 && html`<div class="gm-dot-canvas-group night-results" role="group" aria-label="Arama sonuçları">
                  ${webState.results.slice(0, 5).map((r, rIdx) => html`<${WebSourceCard} key=${r.url || rIdx} item=${r} compact=${true}
                    onOpen=${() => void previewWebUrl(r.url)}>
                      <button type="button" aria-pressed=${webState.selectedUrl === r.url} onClick=${() => void previewWebUrl(r.url)}>${webState.selectedUrl === r.url ? "Önizlemede açık" : "Önizle"}</button>
                  </${WebSourceCard}>`)}
                </div>`}
                ${webState.blank && html`<p class="gm-dot-muted" role="alert">Site önizlemede görüntülenemedi. Yeni sekmede açıp ekran görüntüsünü Atölye’ye yükleyebilirsin.</p>`}
                ${!webState.loading && !webState.previewHtml && webState.selectedUrl && html`<div class="gm-dot-actions">
                  <a href=${webState.selectedUrl} target="_blank" rel="noopener noreferrer">Yeni sekmede aç ↗</a>
                  <button type="button" class="gm-dot-b" onClick=${()=>previewWebUrl(webState.selectedUrl)}>Tekrar dene</button>
                  ${!user?.id && html`<button type="button" class="gm-dot-b" onClick=${()=>openAuth?.("Web önizlemesi için giriş yap.")}>Giriş yap</button>`}
                </div>`}
                ${webState.images?.length > 0 && html`<div class="gm-dot-web-images" role="group" aria-label="Görsel sonuçları">
                  ${webState.images.map(item => html`<button type="button" key=${item.url} aria-pressed=${item.url===webState.image?.url} disabled=${transferring}
                    onClick=${()=>setWebState(s=>({...s,image:item,error:""}))}><img loading="lazy" referrerPolicy="no-referrer" src=${item.thumbnail || item.url} alt=${item.title || "Görsel"}/></button>`)}
                </div>`}
                ${(webState.previewHtml || webState.image) && html`<div class="gm-dot-card">
                  ${webState.previewHtml && html`<div class="gm-dot-card-hd">
                    <button type="button" class="gm-dot-chip-btn" aria-pressed=${pickImages} disabled=${transferring}
                      onClick=${()=>{setPickImages(v=>!v);setWebState(s=>({...s,image:null}))}}>${pickImages ? "Görsel seçimi açık" : "Görsel seç"}</button>
                    <a href=${webState.selectedUrl} target="_blank" rel="noopener noreferrer">Yeni sekmede aç ↗</a>
                  </div>`}
                  ${webState.image && html`<div class="gm-dot-web-pick" aria-live="polite">
                    <div><b>${webState.image.title || "Seçili görsel"}</b>
                    <small>${[new URL(webState.image.url).hostname,webState.image.credit,webState.image.license].filter(Boolean).join(" · ")}</small></div>
                    <button type="button" class="gm-dot-b is-pri" disabled=${transferring} onClick=${()=>downloadToWorkshop()}><${Icon} n="download" s=${15}/> ${transferring?"Alınıyor…":"İndir ve Atölye’de aç"}</button>
                  </div>`}
                  ${webState.previewHtml ? html`<div class="gm-dot-preview-stage">
                    <iframe key=${webState.selectedUrl} ref=${webFrame} onLoad=${configurePicker} class="gm-dot-preview-frame gm-dot-web-frame" sandbox="allow-scripts" referrerPolicy="no-referrer" title="Web arama sayfa önizlemesi" srcDoc=${webState.previewHtml}></iframe>
                  </div>` : html`<img class="gm-dot-web-photo" referrerPolicy="no-referrer" src=${webState.image.url} alt=${webState.image.title || "Seçili görsel"}/>`}
                  ${webState.previewHtml && html`<div>

                  <textarea class="gm-dot-field" aria-label="Web araştırma notu" rows="2" placeholder="Bu siteden beğendiğin tasarım, düzen veya içerik notunu yaz…"
                    value=${webState.note} onInput=${e => setWebState(s => ({ ...s, note: e.target.value }))}></textarea>
                  <div class="gm-dot-actions">
                    <button type="button" class="gm-dot-b" onClick=${() => void saveNoteItem("Web Ref · " + (webState.liveMeta?.title || webState.query || "Kaynak"), `${webState.selectedUrl}\n${webState.liveMeta?.summary || ""}\n\nNot: ${webState.note}`, "web")}><${Icon} n="save" s=${14}/> Notlara Kaydet</button>
                    <button type="button" class="gm-dot-b is-pri" onClick=${() => launchBlueprint({
                      title: webState.liveMeta?.title || webState.query || "Web Referansı",
                      kind: "site",
                      prompt: `Referans web sayfası: ${webState.selectedUrl || webState.query}. ${webState.liveMeta?.summary || ""} ${webState.note ? "Notum: " + webState.note : "Bu sayfadaki görsel kalite ve yapıyı esas alarak özgün bir web projesi geliştir."}`
                    })}><${Icon} n="rocket" s=${14}/> Stüdyo’da Bu Referansla Devam Et</button>
                  </div>
                  </div>`}
                </div>`}
              `}
              ${canvasTab === "branches" && html`
                ${!user?.id ? html`<div class="gm-dot-card">
                  <b>Dallar ve Pull Request Yönetimi</b>
                  <p class="gm-dot-muted">Projelerinin Gitmapp ve GitHub dallarını incelemek, birleşim önizlemesi almak ve PR açmak için giriş yap.</p>
                  <button type="button" class="gm-dot-b is-pri" onClick=${() => openAuth?.("Dallarını görmek için giriş yap.")}>Giriş yap</button>
                </div>` : html`
                  <div class="gm-dot-card">
                    <div class="gm-dot-inline-row">
                      <select class="gm-dot-field" aria-label="Dal incelenecek proje" value=${branchState.appId}
                        onChange=${e => void loadBranches(e.target.value)}>
                        ${!myAppList.length && html`<option value="">Proje bulunamadı</option>`}
                        ${myAppList.map(a => html`<option key=${a.id} value=${a.id}>${a.title}${a.githubRepo ? " (GitHub)" : ""}</option>`)}
                      </select>
                      <button type="button" class="gm-dot-b" disabled=${branchState.loading} onClick=${() => void loadBranches()}><${Icon} n="refresh" s=${14}/> Yenile</button>
                    </div>
                    ${branchState.data?.app?.githubRepo && html`<div class="gm-dot-canvas-group">
                      ${[["auto", "Otomatik"], ["gitmapp", "Gitmapp Dalları"], ["github", "GitHub Depo"]].map(([sk, sl]) => html`<button type="button" key=${sk}
                        class=${"gm-dot-chip-btn" + (branchState.source === sk ? " on" : "")}
                        onClick=${() => void loadBranches(branchState.appId, sk)}>${sl}</button>`)}
                    </div>`}
                  </div>
                  ${branchState.error && html`<p class="gm-dot-muted" role="alert">${branchState.error}</p>`}
                  ${branchState.success && html`<div class="gm-dot-toast" role="status"><span>${branchState.success}</span></div>`}
                  ${branchState.data?.recommendations?.length > 0 && html`<div class="gm-dot-card">
                    <b>Oti Dal & Birleşim Önerileri</b>
                    ${branchState.data.recommendations.map((rec, rIdx) => {
                      const isSyncRec = rec.kind === "sync_branch" && !!rec.branch;
                      const defBranch = branchState.data.defaultBranch || "main";
                      const brs = rec.kind === "no_changes" ? [] : (isSyncRec ? [rec.branch] : (rec.branches || (rec.branch ? [rec.branch] : [])));
                      return html`<div key=${rIdx} class="gm-dot-branch-item">
                        <div class="gm-dot-branch-meta">
                          <b>${rec.label}</b>
                          <small>${rec.summary}</small>
                        </div>
                        ${brs.length > 0 && html`<button type="button" class="gm-dot-b" onClick=${() => {
                          setBranchState(s => ({ ...s, selected: brs, prTitle: rec.label, prBody: rec.summary }));
                          if (isSyncRec) void previewBranchesMerge([defBranch], rec.branch);
                          else void previewBranchesMerge(brs, rec.into || defBranch);
                        }}>${isSyncRec ? "Güncellemeyi Önizle" : "Önizle"}</button>`}
                      </div>`;
                    })}
                  </div>`}
                  ${(branchState.data?.stacked?.length || branchState.data?.relations?.length || branchState.data?.conflicts?.length || branchState.data?.mergeOrder?.length) > 0 && (() => {
                    const orderBranches = (branchState.data?.mergeOrder || []).map(m => m.branch).filter(Boolean).slice(0, 5);
                    return html`<div class="gm-dot-card">
                      <div class="gm-dot-card-hd">
                        <b>PR & Dal İlişkileri</b>
                        ${orderBranches.length >= 2 && html`<button type="button" class="gm-dot-b" disabled=${branchState.busy === "preview"}
                          onClick=${() => { setBranchState(s => ({ ...s, selected: orderBranches, confirmMerge: false })); void previewBranchesMerge(orderBranches); }}>Sırayla Birlikte Önizle</button>`}
                      </div>
                      <div class="gm-dot-rel-list">
                        ${(branchState.data?.conflicts || []).map((c, idx) => html`<div key=${"cf:" + idx} class="gm-dot-rel-item">
                          <div class="gm-dot-rel-item-body">
                            <span class="gm-dot-rel-badge is-conflict">Çakışma</span>
                            <b>${c.a} ↔ ${c.b}</b>
                            <small>${c.reason || "Aynı bölümde olası çakışma"}</small>
                          </div>
                        </div>`)}
                        ${(branchState.data?.stacked || []).map((st, idx) => {
                          const childLbl = st.childPr ? `PR #${st.childPr} (${st.childBranch || st.head})` : (st.childBranch || st.head || "");
                          const baseLbl = st.basePr ? `PR #${st.basePr} (${st.baseBranch || st.base})` : (st.baseBranch || st.base || "");
                          return html`<div key=${"st:" + idx} class="gm-dot-rel-item">
                            <div class="gm-dot-rel-item-body">
                              <span class="gm-dot-rel-badge is-stack">Üst üste dal</span>
                              <b>${childLbl} → ${baseLbl}</b>
                              <small>${st.reason || "Taban daldaki değişikliklerin üstüne kurulu"}</small>
                            </div>
                          </div>`;
                        })}
                        ${(branchState.data?.relations || []).map((rl, idx) => html`<div key=${"rl:" + idx} class="gm-dot-rel-item">
                          <div class="gm-dot-rel-item-body">
                            <span class="gm-dot-rel-badge is-dep">Bağımlılık</span>
                            <b>${rl.user} ← ${rl.provider}</b>
                            <small>${rl.reason || "Sağlayıcı daldaki sembolü kullanıyor"}</small>
                          </div>
                        </div>`)}
                        ${orderBranches.length > 0 && html`<div key="ord" class="gm-dot-rel-item">
                          <div class="gm-dot-rel-item-body">
                            <span class="gm-dot-rel-badge is-order">Önerilen birleştirme sırası</span>
                            <b>${branchState.data.mergeOrder.map(m => m.prNumber ? `PR #${m.prNumber} (${m.branch})` : m.branch).join(" → ")}</b>
                          </div>
                        </div>`}
                      </div>
                    </div>`;
                  })()}
                  ${branchState.data?.branches?.length > 0 && html`<div class="gm-dot-card">
                    <div class="gm-dot-card-hd">
                      <b>Dallar (${branchState.data.source === "github" ? "GitHub" : "Gitmapp"} · Hedef: ${branchState.data.defaultBranch})</b>
                      <button type="button" class="gm-dot-b is-pri" disabled=${!branchState.selected.length || branchState.busy === "preview"}
                        onClick=${() => void previewBranchesMerge()}>Birleşimi Önizle</button>
                    </div>
                    ${branchState.data.branches.map((b, bIdx) => {
                      const checked = branchState.selected.includes(b.name);
                      const isMergedClean = !b.isDefault && (b.ahead || 0) === 0 && b.pr?.state === "merged";
                      const emptyBranch = !b.isDefault && !isMergedClean && (b.ahead || 0) === 0 && (b.behind || 0) === 0;
                      const liveBranch = !b.isDefault && !isMergedClean && ((b.ahead || 0) > 0 || (!!b.pr && b.pr.state === "open"));
                      const brChkId = "gm-dot-br-" + bIdx;
                      const statusParts = [];
                      if ((b.ahead || 0) > 0) statusParts.push(`+${b.ahead} ileride`);
                      if ((b.behind || 0) > 0) statusParts.push(`${b.behind} geride`);
                      const branchStatusText = b.isDefault
                        ? "Hedef ana dal"
                        : isMergedClean
                          ? ((b.behind || 0) > 0 ? "Birleştirildi" : "Birleştirildi · ana dalla güncel")
                          : emptyBranch
                            ? "main ile aynı · henüz yeni değişiklik yok"
                            : (statusParts.length ? statusParts.join(" · ") : "Ana dalla güncel");
                      const prStateText = b.pr?.state === "merged" ? "Birleştirildi" : b.pr?.state === "closed" ? "Kapalı" : "Açık";
                      const prPillClass = "gm-dot-pill is-pr" + (b.pr?.state === "merged" ? " is-merged" : (!b.pr?.state || b.pr?.state === "open") ? " is-open" : "");
                      const isLocalOpenPr = b.pr && !b.pr.url && (!b.pr.state || b.pr.state === "open");
                      return html`<div key=${b.name} class=${"gm-dot-branch-item" + (emptyBranch ? " is-empty" : "")}>
                        ${!b.isDefault && html`<input id=${brChkId} type="checkbox" aria-label=${"Dal seç · " + b.name} checked=${checked} disabled=${emptyBranch || isMergedClean}
                          title=${emptyBranch ? "Bu dal main ile aynı, henüz yeni değişiklik yok" : isMergedClean ? "Bu dal zaten birleştirilmiş" : undefined}
                          onChange=${e => setBranchState(s => ({
                            ...s,
                            selected: e.target.checked ? [...new Set([...s.selected, b.name])].slice(0, 5) : s.selected.filter(x => x !== b.name),
                            mergePreview: null,
                            confirmMerge: false
                          }))}/>`}
                        <label class="gm-dot-branch-meta" for=${!b.isDefault ? brChkId : undefined}>
                          <b class=${liveBranch ? (b.pr ? "gm-live-text is-pr" : "gm-live-text is-running") : undefined}>${b.name}${b.isDefault ? " (Ana dal)" : ""}</b>
                          <small>${branchStatusText}${!emptyBranch && b.lastCommit?.message ? " · " + b.lastCommit.message : ""}</small>
                        </label>
                        ${b.pr && (b.pr.url
                          ? html`<a href=${b.pr.url} target="_blank" rel="noopener noreferrer" onClick=${e => e.stopPropagation()} class=${prPillClass}>PR #${b.pr.number} · ${prStateText}</a>`
                          : isLocalOpenPr
                            ? html`<button type="button" class=${prPillClass} onClick=${() => {
                                setBranchState(s => ({ ...s, selected: [b.name], confirmMerge: false }));
                                void previewBranchesMerge([b.name]);
                              }}>PR #${b.pr.number} · ${prStateText}</button>`
                            : html`<span class=${prPillClass}>PR #${b.pr.number} · ${prStateText}</span>`)}
                      </div>`;
                    })}
                  </div>`}
                  ${branchState.mergePreview && (() => {
                    const mp = branchState.mergePreview;
                    const defBranch = branchState.data.defaultBranch || "main";
                    const fromLabel = (mp.fromBranches?.length ? mp.fromBranches : branchState.selected).join(" + ") || "dal";
                    const intoLabel = mp.into || defBranch;
                    const hasConflict = mp.ok === false || (mp.conflicts?.length || 0) > 0;
                    const conflictInfo = hasConflict ? formatMergeConflicts(mp, branchState.selected[0] || "") : null;
                    const selBranch = !mp.isSync && branchState.selected.length === 1
                      ? (branchState.data?.branches || []).find(x => x.name === branchState.selected[0])
                      : null;
                    const selHasChanges = mp.isSync || (branchState.selected.length === 1 && !!selBranch && ((selBranch.ahead || 0) > 0));
                    const nothingToMerge = !hasConflict && !mp.isSync && !!selBranch && (selBranch.ahead || 0) === 0;
                    const appTitle = branchState.data?.app?.title || studio?.title || "Proje";
                    const conflictPrompt = conflictInfo
                      ? `${appTitle} projesindeki ${conflictInfo.conflictBranch || fromLabel} dalını ${intoLabel} ile birleştirirken çakışma çıktı (${conflictInfo.lineLabels || "aynı satırlar"}). Çakışan değişiklikleri inceleyip güvenli birleşim için düzenle.`
                      : "";
                    return html`<div class="gm-dot-card">
                      <div class="gm-dot-card-hd">
                        <b>Birleşim Önizlemesi (${fromLabel} → ${intoLabel}) ${hasConflict ? "· Çakışma var" : "· Temiz"}</b>
                        ${mp.html && html`<button type="button" class="gm-dot-b" aria-pressed=${previewTall}
                          onClick=${() => setPreviewTall(v => !v)}>${previewTall ? "Normal boy" : "Tam boy"}</button>`}
                      </div>
                      ${hasConflict && html`<div class="gm-dot-conflict-box" role="alert">
                        <small>${conflictInfo.summary}</small>
                        ${conflictInfo.items.length > 0 && html`<div class="gm-dot-conflict-list">
                          ${conflictInfo.items.map(c => html`<details key=${c.id} class="gm-dot-conflict-item">
                            <summary>${c.label}${c.reason ? " · " + c.reason : ""}</summary>
                            ${(c.ours || c.theirs) && html`<div class="gm-dot-conflict-diff">
                              ${c.ours && html`<div><small class="gm-dot-muted">Hedef (${intoLabel})</small><pre>${c.ours}</pre></div>`}
                              ${c.theirs && html`<div><small class="gm-dot-muted">Dal (${conflictInfo.conflictBranch || fromLabel})</small><pre>${c.theirs}</pre></div>`}
                            </div>`}
                          </details>`)}
                        </div>`}
                        <small class="gm-dot-muted">Çakışma çözülmeden birleştirme yapılamaz. Çakışan satırları incele veya Oti ile çöz.</small>
                        <div class="gm-dot-actions">
                          <button type="button" class="gm-dot-b is-pri" onClick=${() => { continueFromTool(); useSuggestion(conflictPrompt); }}>Oti ile çakışmayı çöz</button>
                          <button type="button" class="gm-dot-b" disabled=${branchState.busy === "preview"} onClick=${() => void previewBranchesMerge(mp.fromBranches, mp.into)}>Önizlemeyi Yenile</button>
                        </div>
                      </div>`}
                      ${mp.html && html`<iframe class=${"gm-dot-preview-frame" + (previewTall ? " is-tall" : "")} sandbox="allow-scripts" title="Dal birleşim önizlemesi" srcdoc=${mp.html}></iframe>`}
                      ${!hasConflict && (
                        nothingToMerge
                          ? html`<small class="gm-dot-muted">Birleştirmeden önce bu dalda yeni değişiklik oluşturmalısın.</small>`
                          : (mp.isSync && branchState.data.source === "github")
                            ? html`<small class="gm-dot-muted">GitHub dalını güncellemek için GitHub üzerinden senkronize et veya Oti’den yardım iste.</small>`
                            : !branchState.confirmMerge
                              ? html`<button type="button" class="gm-dot-b is-pri" disabled=${!selHasChanges || branchState.merging}
                                  onClick=${() => setBranchState(s => ({ ...s, confirmMerge: true }))}>${mp.isSync ? "Güncellemeyi İste (İnsan Onayı)" : "Birleştirme İste (İnsan Onayı)"}</button>`
                              : html`<div class="gm-dot-actions">
                                  <button type="button" class="gm-dot-b is-pri" disabled=${!selHasChanges || branchState.merging} onClick=${() => void confirmBranchMerge()}>${mp.isSync ? "Güncellemeyi Onayla" : "Birleşimi Onayla"}</button>
                                  <button type="button" class="gm-dot-b" onClick=${() => setBranchState(s => ({ ...s, confirmMerge: false }))}>Vazgeç</button>
                                </div>`
                      )}
                    </div>`;
                  })()}
                  ${branchState.data?.source === "github" && branchState.selected.length > 0 && html`<div class="gm-dot-card">
                    <b>PR Aç (${branchState.selected.join(" + ")} → ${branchState.data.defaultBranch})</b>
                    <input class="gm-dot-field" aria-label="PR başlığı" placeholder="Pull Request başlığı" value=${branchState.prTitle} onInput=${e => setBranchState(s => ({ ...s, prTitle: e.target.value }))}/>
                    <textarea class="gm-dot-field" aria-label="PR açıklaması" rows="2" placeholder="PR açıklaması" value=${branchState.prBody} onInput=${e => setBranchState(s => ({ ...s, prBody: e.target.value }))}></textarea>
                    <button type="button" class="gm-dot-b is-pri" disabled=${branchState.prCreating} onClick=${() => void createBranchPr()}>${branchState.prCreating ? "Açılıyor…" : "PR Aç"}</button>
                  </div>`}
                `}
              `}
              ${canvasTab === "notes" && html`
                <form class="gm-dot-card" onSubmit=${e => { e.preventDefault(); void saveNoteItem(notesState.title, notesState.body, "dot"); }}>
                  <b class="oti-note-title"><${Icon} n="edit" s=${20}/>Yeni not</b>
                  <input class="gm-dot-field" aria-label="Not başlığı" placeholder="Not başlığı" value=${notesState.title} onInput=${e => setNotesState(s => ({ ...s, title: e.target.value }))}/>
                  <textarea class="gm-dot-field" aria-label="Not içeriği" rows="2" placeholder="Tasarım fikri, link veya yapılacaklar…" value=${notesState.body} onInput=${e => setNotesState(s => ({ ...s, body: e.target.value }))}></textarea>
                  <button type="submit" class="gm-dot-b is-pri" disabled=${notesState.saving}>${notesState.saving ? "Kaydediliyor…" : "Not Ekle"}</button>
                </form>
                ${notesState.error && html`<p class="gm-dot-muted" role="alert">${notesState.error}</p>`}
                ${notesState.items.length ? notesState.items.map(n => html`<article key=${n.id} class="gm-dot-card">
                  <div class="gm-dot-card-hd">
                    <b>${n.title}</b>
                    <div class="gm-dot-actions">
                      <button type="button" class="gm-dot-b" onClick=${() => {continueFromTool();useSuggestion(n.body || n.title)}}>Sohbete ekle</button>
                      <button type="button" class="gm-dot-ib is-sm" aria-label=${"Notu sil · " + n.title} onClick=${() => void deleteNoteItem(n.id)}><${Icon} n="trash" s=${14}/></button>
                    </div>
                  </div>
                  <p class="gm-dot-muted">${n.body}</p>
                </article>`) : html`<p class="gm-dot-muted">Henüz kayıtlı not yok.</p>`}
              `}
            </div>
          </section>`}
        </div>
        ${(remindersOpen || templatesOpen || diagOpen) && html`<div class="gm-dot-scrim" aria-hidden="true" onClick=${() => { setRemindersOpen(false); setTemplatesOpen(false); setDiagOpen(false); }}></div>`}
        ${templatesOpen && html`<section class="gm-dot-sheet is-editorial-gallery" aria-label="Şablonlar">
          ${previewTemplate && Editorial
            ? html`<${Editorial.EditorialDetailSheet}
                item=${previewTemplate}
                backLabel="Şablon Galerisi"
                onClose=${() => setPreviewTemplate(null)}
                onLaunch=${t => { setPreviewTemplate(null); launchTemplate(t); }}
                onCustomize=${t => {
                  setPreviewTemplate(null);
                  setTemplatesOpen(false);
                  setSelectedGoal(t.kind || "app");
                  useSuggestion(`“${t.name || t.title}” şablonunu temel alarak ${t.sector ? t.sector + " için " : ""}kendi markama göre özelleştir: ${t.desc || ""}`);
                }}
              />`
            : html`
              <header><b>Şablon Galerisi</b><span class="gm-dot-pill">${filteredTemplates.length} şablon</span><button type="button" class="gm-dot-ib is-sm" aria-label="Şablonları kapat" onClick=${() => setTemplatesOpen(false)}><${Icon} n="x" s=${16}/></button></header>
              <div class="gm-dot-tpl-search">
                <${Icon} n="search" s=${15}/>
                <input type="search" aria-label="Şablon ara" placeholder="Sektör veya şablon ara…" value=${tplQuery} onInput=${e => setTplQuery(e.target.value)}/>
                ${tplQuery && html`<button type="button" class="gm-dot-ib is-sm" aria-label="Aramayı temizle" onClick=${() => setTplQuery("")}><${Icon} n="x" s=${14}/></button>`}
              </div>
              <div class="gm-dot-tpl-tabs" role="tablist" aria-label="Şablon türleri">
                ${[["all", "Tümü"], ["app", "Uygulama"], ["site", "Web Sitesi"], ["game", "Oyun"]].map(([k, lbl]) => html`<button type="button" key=${k}
                  role="tab" aria-selected=${tplKind === k} class="gm-dot-tpl-tab" onClick=${() => { setTplKind(k); setTplCollection(""); setPreviewTemplate(null); }}>${lbl}</button>`)}
              </div>
              ${tplCollection && Editorial && (() => {
                const colObj = Editorial.COLLECTIONS.find(c => c.id === tplCollection);
                return colObj && html`<div class="gm-es-active-col" role="status">
                  <span>Koleksiyon: <b>${colObj.title}</b> (${filteredTemplates.length})</span>
                  <button type="button" onClick=${() => setTplCollection("")}><${Icon} n="x" s=${12}/> Filtreyi kaldır</button>
                </div>`;
              })()}
              ${!tplQuery.trim() && Editorial && html`<div class="gm-es-showcase-block">
                ${tplKind === "all"
                  ? html`${!tplCollection && html`<${Editorial.EditorialBentoHero} compact=${true} items=${allTemplates} onPickItem=${t => setPreviewTemplate(t)} onPickSpotlight=${() => { setTemplatesOpen(false); continueFromTool(); }}/>`}
                    <${Editorial.EditorialCollectionRail} title="Koleksiyonları keşfet" activeId=${tplCollection} onPickCollection=${col => { setTplKind("all"); setTplCollection(prev => prev === col.id ? "" : col.id); }}/>`
                  : html`<${Editorial.EditorialStoryRail} kindFilter=${tplKind} items=${allTemplates} title=${({ app: "Öne çıkan uygulamalar", site: "Öne çıkan web siteleri", game: "Öne çıkan oyunlar" })[tplKind] || "Öne çıkanlar"} onPickItem=${t => setPreviewTemplate(t)}/>`}
              </div>`}
              ${filteredTemplates.length ? html`<div class="gm-dot-tpl-list">${filteredTemplates.slice(0, 24).map((t, idx) => Editorial
                ? html`<${Editorial.EditorialTemplateCard} key=${t.id} item=${t} eager=${idx < 6} onPreview=${item => setPreviewTemplate(item)} onLaunch=${launchTemplate} className="gm-dot-tpl-card"/>`
                : html`<article key=${t.id} class="gm-dot-tpl-card">
                  <div class="gm-dot-tpl-top">
                    <i class="gm-dot-tpl-swatch" style=${{ background: t.pr || "var(--d-acc)" }} aria-hidden="true"></i>
                    <div class="gm-dot-tpl-meta">
                      <b>${t.name}</b>
                      <small>${[t.sector, KIND_LABELS[t.kind] || "Uygulama"].filter(Boolean).join(" · ")}</small>
                    </div>
                    <button type="button" class="gm-dot-b is-pri" onClick=${() => launchTemplate(t)}>Başlat</button>
                  </div>
                  ${t.desc && html`<p class="gm-dot-tpl-desc">${t.desc}</p>`}
                  ${Array.isArray(t.feat) && t.feat.length > 0 && html`<div class="gm-dot-tpl-feats">${t.feat.slice(0, 3).map(f => html`<span key=${f}>${f}</span>`)}</div>`}
                </article>`)}</div>` : html`<p class="gm-dot-muted">Aramaya uyan şablon bulunamadı.</p>`}
            `}
        </section>`}
        ${remindersOpen && (() => {
          const allItems = Array.isArray(follow?.items) ? follow.items : [];
          const runningItems = Array.isArray(follow?.running) ? follow.running : [];
          const remindersList = Array.isArray(snapshot?.reminders) ? snapshot.reminders : [];
          const filteredItems = notifTab === "unread"
            ? allItems.filter(x => !x.seen)
            : notifTab === "attention"
              ? allItems.filter(x => isAttentionState(x.state))
              : allItems;
          const bucketOrder = [["today", "Bugün"], ["yesterday", "Dün"], ["earlier", "Daha önce"]];
          const grouped = bucketOrder
            .map(([key, label]) => ({ key, label, items: filteredItems.filter(x => notifDayBucket(x.at) === key) }))
            .filter(g => g.items.length > 0);
          const bannerText = followError || error || notice;
          const isBannerError = Boolean(followError || error);
          const showProjectsLink = /projelerim/i.test(String(followError || ""));
          const renderItem = item => {
            const meta = notifTone(item.state, item.source);
            const displayTitle = cleanNotifTitle(item);
            const canOpen = item.source === "studio" || item.source === "agent";
            const canRetry = item.source === "studio" && ["error", "failed", "interrupted", "deploy_failed"].includes(String(item.state || "").toLowerCase());
            const detail = item.error && item.error !== item.status ? item.error : (item.summary && item.summary !== item.status ? item.summary : "");
            return html`<article key=${item.id} id=${"oti-task-" + item.id} tabindex="-1" class="oti-notif-item" data-new=${!item.seen} data-tone=${meta.tone}>
              <span class="oti-notif-ic" aria-hidden="true"><${Icon} n=${meta.icon} s=${16}/></span>
              ${canOpen
                ? html`<button type="button" class="oti-notif-main" title=${item.title || displayTitle} onClick=${() => showJob(item)}>
                    <strong>${displayTitle}</strong>
                    ${detail && html`<p class="oti-notif-detail">${detail}</p>`}
                    <span class="oti-notif-meta"><i class="oti-notif-dot" aria-hidden="true"></i>${item.status || meta.label} · ${formatNotifTime(item.at)}</span>
                  </button>`
                : html`<div class="oti-notif-main" title=${item.title || displayTitle}>
                    <strong>${displayTitle}</strong>
                    ${detail && html`<p class="oti-notif-detail">${detail}</p>`}
                    <span class="oti-notif-meta"><i class="oti-notif-dot" aria-hidden="true"></i>${item.status || meta.label} · ${formatNotifTime(item.at)}</span>
                  </div>`}
              <div class="oti-notif-acts">
                ${canRetry && html`<button type="button" class="oti-notif-pill-btn" onClick=${() => retryNotifItem(item)}>Tekrar dene</button>`}
                ${!item.seen
                  ? html`<button type="button" class="oti-notif-icon-btn" disabled=${pending} title="Okundu işaretle" aria-label="Okundu işaretle" onClick=${() => readUpdate(item)}><${Icon} n="check" s=${15}/></button>`
                  : html`<button type="button" class="oti-notif-icon-btn" disabled=${pending} title="Bildirimi kaldır" aria-label="Bildirimi kaldır" onClick=${() => dismissUpdate(item)}><${Icon} n="x" s=${14}/></button>`}
              </div>
            </article>`;
          };
          return html`<section class="gm-dot-sheet oti-follow" aria-label="Bildirimler">
            <header class="oti-notif-head">
              <div class="oti-notif-title">
                <${Icon} n=${notifPrefsOpen ? "sliders" : "bell"} s=${17}/>
                <b>${notifPrefsOpen ? "Bildirim ayarları" : "Bildirimler"}</b>
                ${!notifPrefsOpen && unseenCount > 0 && html`<span class="oti-notif-badge">${unseenCount} yeni</span>`}
              </div>
              <div class="oti-notif-head-acts">
                ${!notifPrefsOpen && anyUnseen && html`<button type="button" class="oti-notif-icon-btn" disabled=${pending} title="Tümünü okundu say" aria-label="Tümünü okundu say" onClick=${markAllFollowSeen}><${Icon} n="check" s=${16}/></button>`}
                <button type="button" class=${"oti-notif-icon-btn" + (notifPrefsOpen ? " is-active" : "")} title="Bildirim ayarları" aria-label="Bildirim ayarları" aria-pressed=${notifPrefsOpen} onClick=${() => setNotifPrefsOpen(v => !v)}><${Icon} n="sliders" s=${15}/></button>
                <button type="button" class="oti-notif-icon-btn" title="Kapat" aria-label="Bildirimleri kapat" onClick=${() => { setNotifPrefsOpen(false); setRemindersOpen(false); }}><${Icon} n="x" s=${16}/></button>
              </div>
            </header>
            ${!notifPrefsOpen && html`<div class="oti-notif-tabs" role="tablist" aria-label="Bildirim filtreleri">
              ${[
                ["all", "Tümü", runningItems.length + allItems.length],
                ["unread", "Okunmamış", unseenCount],
                ["attention", "Dikkat", attentionCount],
                ["reminders", "Hatırlatmalar", remindersList.length],
              ].map(([id, label, count]) => html`<button
                type="button"
                key=${id}
                role="tab"
                class="oti-notif-tab"
                aria-selected=${notifTab === id}
                onClick=${() => { setNotifTab(id); setFollowError(""); }}>
                <span>${label}</span>
                ${count > 0 && html`<span class="oti-notif-tab-count">${count}</span>`}
              </button>`)}
            </div>`}
            ${bannerText && html`<div class=${"oti-notif-banner" + (isBannerError ? " is-error" : "")} role="status">
              <span class="oti-notif-banner-msg">${bannerText}</span>
              ${showProjectsLink && html`<button type="button" class="oti-notif-banner-btn" onClick=${() => { setRemindersOpen(false); setMinimized?.(true); go("uygulamalarim"); }}>Projelerim'i aç</button>`}
              ${!showProjectsLink && followError && html`<button type="button" class="oti-notif-banner-btn" onClick=${refreshFollow}>Yenile</button>`}
              <button type="button" class="oti-notif-icon-btn" aria-label="Mesajı kapat" onClick=${() => { setFollowError(""); setNotice(""); setError(""); }}><${Icon} n="x" s=${14}/></button>
            </div>`}
            <div class="oti-notif-body">
              ${notifPrefsOpen ? html`
                ${follow && html`<div class="oti-notif-prefs-card">
                  <div class="oti-notif-prefs-row">
                    <div>
                      <strong>Arka planda takip</strong>
                      <small>${follow.enabled ? "Sunucuya ulaşan işler uygulama kapansa da izlenir." : "Yeni bildirimler ve günlük özet duraklatıldı."}</small>
                    </div>
                    <button type="button" class="oti-notif-switch" role="switch" aria-label="Arka planda takip" aria-checked=${follow.enabled} disabled=${pending} onClick=${() => saveFollow({ enabled: !follow.enabled }, follow.enabled ? "Takip duraklatıldı." : "Takip açık.")}></button>
                  </div>
                </div>`}
                <div class="oti-notif-prefs-card">
                  <div class="oti-notif-prefs-row">
                    <div>
                      <strong>Telefon bildirimleri</strong>
                      <small>${!pushAvailable ? (device.ios ? "iPhone’da Gitmapp’i Ana Ekran’a ekleyip simgesinden aç." : "Bu tarayıcıda telefon bildirimi kullanılamıyor.") : pushSetup?.subscribed ? "Bu cihazda anlık bildirimler açık." : "İşler tamamlandığında anlık haber al."}</small>
                    </div>
                    <button type="button" class="oti-notif-pill-btn" disabled=${pending || (pushAvailable && !pushSetup)} onClick=${pushSetup?.subscribed ? unsubscribe : subscribe}>
                      ${pushSetup?.subscribed ? "Kapat" : pushAvailable && !pushSetup ? "Hazırlanıyor…" : "Aç"}
                    </button>
                  </div>
                </div>
                ${follow && html`<div class="oti-notif-prefs-card">
                  <strong>Günlük özet ${follow.daily != null ? "· " + new Date(follow.due).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "· Kapalı"}</strong>
                  <small>Son 24 saatin özeti her gün seçtiğin saatte hazırlanır.</small>
                  <div class="gm-dot-actions">
                    <input type="time" class="gm-dot-field" aria-label="Günlük özet saati" value=${daily || (follow.due ? new Date(follow.due).toTimeString().slice(0, 5) : "09:00")} onInput=${e => setDaily(e.target.value)}/>
                    <button type="button" class="oti-notif-pill-btn" disabled=${pending || !follow.enabled} onClick=${setSummary}>Saati kaydet</button>
                    ${follow.daily != null && html`<button type="button" class="oti-notif-pill-btn" disabled=${pending} onClick=${() => saveFollow({ daily: null }, "Günlük özet kapatıldı.")}>Kapat</button>`}
                  </div>
                </div>
                <div class="oti-notif-prefs-card">
                  <strong>Oti sohbet tercihi</strong>
                  <small>Yazılı ve sesli yanıtlarda kullanılır. Parola veya gizli bilgi yazma.</small>
                  <textarea class="gm-dot-field" aria-label="Sohbet tercihim" rows="2" maxlength="400" value=${memo ?? follow.memo ?? ""} placeholder="Önce sonucu söyle, ardından adımları özetle." onInput=${e => setMemo(e.target.value)}></textarea>
                  <div class="gm-dot-actions">
                    <button type="button" class="oti-notif-pill-btn" disabled=${pending || memo === null} onClick=${() => saveFollow({ memo }, "Tercihin güncellendi.")}>Kaydet</button>
                    ${follow.memo && html`<button type="button" class="oti-notif-pill-btn" disabled=${pending} onClick=${() => saveFollow({ memo: "" }, "Tercihin silindi.")}>Unut</button>`}
                  </div>
                </div>`}
                <div>
                  <button type="button" class="oti-notif-pill-btn" onClick=${() => setNotifPrefsOpen(false)}>Bildirimlere dön</button>
                </div>
              ` : notifTab === "reminders" ? html`
                <div class="oti-notif-prefs-row">
                  <span class="oti-notif-group-title" style=${{ margin: 0 }}>Hatırlatmalar</span>
                  <button type="button" class="oti-notif-pill-btn" aria-expanded=${manual} onClick=${() => setManual(!manual)}>${manual ? "Vazgeç" : "Hatırlatma ekle"}</button>
                </div>
                ${manual && html`<form class="gm-dot-reminder oti-notif-prefs-card" onSubmit=${saveReminder}>
                  <input class="gm-dot-field" aria-label="Hatırlatma metni" placeholder="Ne hatırlatayım?" minlength="2" maxlength="240" required value=${title} onInput=${event => setTitle(event.target.value)}/>
                  <input class="gm-dot-field" type="datetime-local" aria-label="Hatırlatma tarihi ve saati" required value=${when} onInput=${event => setWhen(event.target.value)}/>
                  <button class="gm-dot-b is-pri" disabled=${pending}>Kaydet</button>
                </form>`}
                ${remindersList.length ? html`<ul class="gm-dot-reminders">${remindersList.map(item => html`<li key=${item.id} id=${"dot-reminder-" + item.id} tabindex="-1" class=${item.state === "due" ? "is-due" : ""}>
                  <${Icon} n=${item.state === "due" ? "bell" : "clock"} s=${15}/>
                  <div><b>${item.title}</b><small>${date.format(item.due)}${item.projectTitle ? " · " + item.projectTitle : ""}${item.state === "due" ? " · Zamanı geldi" : ""}</small></div>
                  <button type="button" class="oti-notif-icon-btn" disabled=${pending} aria-label=${"Hatırlatmayı kaldır · " + item.title} onClick=${() => removeReminder(item)}><${Icon} n="trash" s=${15}/></button>
                </li>`)}</ul>` : html`<div class="oti-notif-empty">
                  <${Icon} n="clock" s=${24}/>
                  <strong>Henüz hatırlatma yok</strong>
                  <p>İstediğin zaman bir hatırlatma ekleyebilir veya Oti’den senin için kurmasını isteyebilirsin.</p>
                </div>`}
              ` : html`
                ${notifTab === "all" && runningItems.length > 0 && html`<div class="oti-notif-group">
                  <h3 class="oti-notif-group-title">Devam edenler</h3>
                  ${runningItems.map(item => html`<article class="oti-notif-item" key=${item.id} data-tone="running" data-new="true">
                    <span class="oti-notif-ic" aria-hidden="true"><${Icon} n="sparkles" s=${16}/></span>
                    <button type="button" class="oti-notif-main" title=${item.title || "Stüdyo"} onClick=${() => showJob({ ...item, source: "studio" })}>
                      <strong>${cleanNotifTitle(item)}</strong>
                      <span class="oti-notif-meta"><i class="oti-notif-dot" aria-hidden="true"></i>Çalışıyor · ${formatNotifTime(item.at)}</span>
                    </button>
                    <div class="oti-notif-acts">
                      <button type="button" class="oti-notif-pill-btn is-danger" disabled=${pending} onClick=${() => action("stop", async () => { await api("POST", "/api/ai/jobs/" + encodeURIComponent(item.id) + "/cancel", {}); setNotice("İşin son durumu kontrol ediliyor."); await refreshFollow(); })}>Durdur</button>
                    </div>
                  </article>`)}
                </div>`}
                ${grouped.map(group => html`<div class="oti-notif-group" key=${group.key}>
                  <h3 class="oti-notif-group-title">${group.label}</h3>
                  ${group.items.map(renderItem)}
                </div>`)}
                ${!grouped.length && !(notifTab === "all" && runningItems.length) && html`<div class="oti-notif-empty">
                  <${Icon} n=${notifTab === "unread" ? "checkCircle" : "bell"} s=${24}/>
                  <strong>${notifTab === "unread" ? "Tüm bildirimler okundu" : notifTab === "attention" ? "Dikkat gereken iş yok" : "Henüz bildirim yok"}</strong>
                  <p>${notifTab === "all" ? "Bir çalışma tamamlandığında veya kontrol gerektirdiğinde burada görünecek." : "Diğer bildirimleri görmek için filtreyi değiştirebilirsin."}</p>
                  ${notifTab !== "all" && allItems.length > 0 && html`<button type="button" class="oti-notif-pill-btn" onClick=${() => setNotifTab("all")}>Tümünü göster</button>`}
                </div>`}
              `}
            </div>
            ${!notifPrefsOpen && notifTab !== "reminders" && seenCount > 0 && html`<footer class="oti-notif-foot">
              <span>${allItems.length} bildirim</span>
              <button type="button" class="oti-notif-clear-btn" disabled=${pending} onClick=${clearSeenUpdates}>Okunanları temizle</button>
            </footer>`}
          </section>`;
        })()}
        ${diagOpen && (() => {
          const errs = [];
          const seenErr = new Set();
          for (const x of [...localActivity.filter(a => a.level === "error" || /error|hata/i.test(String(a.kind || ""))), ...(diagData?.errors || [])]) {
            const msg = String(x.message || x.detail || x.label || x.target || "Hata").trim();
            const k = String(x.kind || "hata");
            const src = String(x.source || x.view || x.target || "");
            const key = k + "|" + msg;
            if (!msg || seenErr.has(key)) continue;
            seenErr.add(key);
            errs.push({ id: x.id || key, kind: k, message: msg, source: src, at: x.at || x.ts || null });
          }
          const acts = [
            ...localActivity.filter(a => a.level !== "error").map((a, i) => ({
              id: a.id || ("loc-" + i + "-" + (a.at || a.ts || i)),
              title: a.kind || "etkinlik",
              detail: [a.label || a.target, a.detail, a.view].filter(Boolean).join(" · "),
              at: a.at || a.ts || null
            })),
            ...(diagData?.activities || []).map(a => ({
              id: "srv-" + a.id,
              title: a.type || "etkinlik",
              detail: [a.category, a.repo, a.query].filter(Boolean).join(" · "),
              at: a.created || null
            }))
          ].slice(0, 15);
          const askOtiFixAll = () => {
            setDiagOpen(false);
            const prompt = errs.length
              ? "Gitmapp arka plan takibinde görülen şu son hataları incele ve çözüm öner/uygula:\n" + errs.slice(0, 5).map(e => `- [${e.kind}] ${e.source ? e.source + ": " : ""}${e.message}`).join("\n")
              : "Gitmapp arka planda yaptığım son etkinlikleri özetle ve varsa dikkat etmem gereken hata veya yarım işi belirt.";
            void sendTextContent(prompt);
          };
          return html`<section class="gm-dot-sheet oti-diag" aria-label="Arka Plan Takibi ve Hatalar">
            <header><b>Arka Plan Takibi & Hatalar</b>${window.GitmappInfoHelp?.render?.("oti", { compact: true })}<button type="button" class="gm-dot-ib is-sm" aria-label="Arka plan takibini kapat" onClick=${() => setDiagOpen(false)}><${Icon} n="x" s=${16}/></button></header>
            <div class="gm-dot-actions">
              <button type="button" class="gm-dot-b" disabled=${diagBusy} onClick=${loadDiag}><${Icon} n="radar" s=${14}/> ${diagBusy ? "Yükleniyor…" : "Yenile"}</button>
              <button type="button" class="gm-dot-b is-pri" disabled=${!!pending} onClick=${askOtiFixAll}><${Icon} n="sparkles" s=${14}/> Hataları Oti ile analiz et</button>
              <button type="button" class="gm-dot-b" onClick=${() => { window.__gmActivityLog?.clear?.(); setLocalActivity([]); }}><${Icon} n="trash" s=${14}/> Kayıtları temizle</button>
            </div>
            <h3>Son Hatalar</h3>
            ${errs.length ? html`<div class="gm-dot-rel-list">${errs.slice(0, 12).map(e => html`<article class="gm-dot-rel-item" key=${e.id}>
              <div class="gm-dot-rel-item-body">
                <span class="gm-dot-rel-badge is-conflict">${e.kind}</span>
                <b>${e.message}</b>
                <small>${[e.source, e.at ? date.format(e.at) : ""].filter(Boolean).join(" · ")}</small>
              </div>
              <button type="button" class="gm-dot-b is-sm" disabled=${!!pending} onClick=${() => {
                setDiagOpen(false);
                void sendTextContent(`Şu hatayı incele ve çöz: [${e.kind}] ${e.source ? e.source + " — " : ""}${e.message}`);
              }}>Oti ile çöz</button>
            </article>`)}</div>` : html`<p class="gm-dot-muted">Son çalışmalarda yakalanan hata yok.</p>`}
            <h3>Son Gitmapp Etkinlikleri</h3>
            ${acts.length ? html`<div class="gm-dot-rel-list">${acts.map(a => html`<article class="gm-dot-rel-item" key=${a.id}>
              <div class="gm-dot-rel-item-body">
                <b>${a.title}</b>
                <small>${[a.detail, a.at ? date.format(a.at) : ""].filter(Boolean).join(" · ") || "Etkinlik kaydedildi"}</small>
              </div>
            </article>`)}</div>` : html`<p class="gm-dot-muted">Henüz kaydedilen arka plan etkinliği yok.</p>`}
          </section>`;
        })()}
      </aside><//>`;
    }
    return { DotHost, DotButton };
  };
})();
