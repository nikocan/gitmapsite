(function () {
  "use strict";

  const tl = (k) => ((Number(k) || 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
  const OFFLINE_TPL_KEY = "gm_fs_offline_templates_v1";
  const OFFLINE_DEAL_PREFIX = "gm_fs_offline_deal_";

  function saveLocal(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }
  function loadLocal(key, fallback = null) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
  }

  window.GitmappFieldSales = function ({ React, html, Icon, api, toast }) {
    const { useState, useEffect, useRef } = React;

    function QrBlock({ payment, havale }) {
      if (!payment) return null;
      return html`<div class="fs-qr-card">
        <div class="fs-qr-svg" dangerouslySetInnerHTML=${{ __html: payment.qrSvg || "" }}></div>
        <div style=${{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <div style=${{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <span class=${"fs-badge " + (payment.status === "paid" ? "ok" : payment.status === "notified" ? "warn" : "info")}>
              ${payment.status === "paid" ? "Ödendi ✓" : payment.status === "notified" ? "Merkez Onayı Bekliyor" : "QR Taramaya Hazır"}
            </span>
            <b>${payment.kindLabel}</b>
          </div>
          <div style=${{ fontSize: "28px", fontWeight: 800, letterSpacing: "-.03em" }}>${tl(payment.amount)}</div>
          <div style=${{ fontSize: "13px", color: "var(--muted)" }}>
            ${payment.sandbox ? "Bu QR deneme ödemesi içindir; gerçek tahsilat yapılmaz." : "Müşteri QR kodunu okutarak kart veya FAST/Havale ile ödeme yapabilir."}
          </div>
          <div class="fs-summary-rows" style=${{ fontSize: "13px" }}>
            <div><span>Referans</span><code>${payment.reference}</code></div>
            ${havale && html`<div><span>IBAN</span><code>${havale.iban}</code></div>`}
            ${havale && html`<div><span>Alıcı</span><b>${havale.name}</b></div>`}
          </div>
          <div class="fs-actions">
            <a class="fs-btn sm" href=${payment.payUrl} target="_blank" rel="noopener noreferrer">
              <${Icon} n="globe" s=${14}/> ${payment.sandbox ? "Deneme Ödeme Sayfasını Aç" : "Müşteri Ödeme Sayfasını Aç"}
            </a>
            <button type="button" class="fs-btn sm" onClick=${() => {
              navigator.clipboard?.writeText(payment.payUrl).then(() => toast("Ödeme bağlantısı kopyalandı"));
            }}><${Icon} n="copy" s=${14}/> Bağlantıyı Kopyala</button>
          </div>
        </div>
      </div>`;
    }

    // Native <dialog> tam ekran demo büyütme (Modern Web Guidance: showModal, Safari light-dismiss fallback)
    function PreviewDialog({ open, title, htmlDoc, onClose }) {
      const ref = useRef(null);
      useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (open && !el.open) {
          try { el.showModal(); } catch { el.setAttribute("open", ""); }
        } else if (!open && el.open) {
          try { el.close(); } catch { el.removeAttribute("open"); }
        }
      }, [open]);

      useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const onNativeClose = () => { el.returnValue = ""; onClose(); };
        el.addEventListener("close", onNativeClose);
        let pressedOutside = false;
        const outside = (e) => {
          const r = el.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        const onDown = (e) => { if (!("closedBy" in HTMLDialogElement.prototype)) pressedOutside = outside(e); };
        const onUp = (e) => { if (!("closedBy" in HTMLDialogElement.prototype) && pressedOutside && outside(e)) el.close(); };
        el.addEventListener("pointerdown", onDown);
        el.addEventListener("pointerup", onUp);
        return () => {
          el.removeEventListener("close", onNativeClose);
          el.removeEventListener("pointerdown", onDown);
          el.removeEventListener("pointerup", onUp);
        };
      }, [onClose]);

      return html`<dialog ref=${ref} class="fs-modal" closedby="any" aria-labelledby="fs-preview-modal-title">
        <div class="fs-modal-head">
          <h1 id="fs-preview-modal-title">${title || "Tam Ekran Demo Önizlemesi"}</h1>
          <form method="dialog">
            <button type="submit" class="fs-btn sm" autofocus aria-label="Tam ekran önizlemeyi kapat"><${Icon} n="x" s=${14}/> Kapat</button>
          </form>
        </div>
        <div class="fs-modal-body">
          ${htmlDoc ? html`<iframe title="Tam ekran müşteri demo önizlemesi" sandbox="allow-scripts allow-forms" srcDoc=${htmlDoc}></iframe>` : null}
        </div>
      </dialog>`;
    }

    // ==================== 1) SAHA TEMSİLCİSİ iPAD STÜDYOSU (#saha) ====================
    function FieldSalesWorkspace({ auth, openAuth, go }) {
      const [me, setMe] = useState(null);
      const [deals, setDeals] = useState([]);
      const [deal, setDeal] = useState(null);
      const [todayData, setTodayData] = useState(null);
      const [prospectData, setProspectData] = useState(null);
      const [offlineTemplates, setOfflineTemplates] = useState(() => loadLocal(OFFLINE_TPL_KEY, []));
      const [offlinePreview, setOfflinePreview] = useState(null);
      const [workspaceView, setWorkspaceView] = useState("gorusme"); // bugun | bulucu | gorusme | ekip-merkez
      const [step, setStep] = useState(1);
      const [customerMode, setCustomerMode] = useState(false);
      const [device, setDevice] = useState("desktop");
      const [newOpen, setNewOpen] = useState(false);
      const [expandPreview, setExpandPreview] = useState(false);

      // Görüşme durumu: idle | processing | ready | disconnected | failed
      const [sessionStatus, setSessionStatus] = useState("idle");
      const [sessionErr, setSessionErr] = useState("");
      const [simOffline, setSimOffline] = useState(false);
      const [isOnline, setIsOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine !== false);
      const [dotInput, setDotInput] = useState("");
      const [manualNoteInput, setManualNoteInput] = useState("");
      const [listening, setListening] = useState(false);
      const [busy, setBusy] = useState("");
      const [err, setErr] = useState("");
      const [shownQr, setActiveQr] = useState(null);
      const [syncState, setSyncState] = useState("Hazır");
      const [budgetPrompt, setBudgetPrompt] = useState(false);
      const [exceptionReason, setExceptionReason] = useState("");

      // Bulucu filtreleri
      const [regionFilter, setRegionFilter] = useState("");
      const [catFilter, setCatFilter] = useState("");
      const [prospectSearch, setProspectSearch] = useState("");
      const [geoCoords, setGeoCoords] = useState(null);
      const [geoStatus, setGeoStatus] = useState("Konum kapalı · manuel bölge seçimi etkin");

      const lastEventRef = useRef(0);
      const effectiveOffline = simOffline || !isOnline;

      useEffect(() => {
        const onOn = () => { setIsOnline(true); setSyncState("Bağlantı geri geldi"); };
        const onOff = () => { setIsOnline(false); setSessionStatus("disconnected"); setSyncState("Bağlantı kesildi · Çevrimdışı demo hazır"); };
        window.addEventListener("online", onOn);
        window.addEventListener("offline", onOff);
        return () => { window.removeEventListener("online", onOn); window.removeEventListener("offline", onOff); };
      }, []);

      const cacheOfflineDeal = (d) => {
        if (d?.id && d?.demoHtml) saveLocal(OFFLINE_DEAL_PREFIX + d.id, { id: d.id, title: d.demoTitle, version: d.demoVersion, html: d.demoHtml, savedAt: new Date().toISOString() });
      };

      const loadToday = async () => {
        try {
          const t = await api("GET", "/api/field/today");
          setTodayData(t);
        } catch {}
      };

      const loadProspects = async (coordsOverride = geoCoords, regionOverride = regionFilter, catOverride = catFilter, qOverride = prospectSearch) => {
        try {
          const qs = new URLSearchParams();
          if (regionOverride) qs.set("region", regionOverride);
          if (catOverride) qs.set("category", catOverride);
          if (qOverride) qs.set("q", qOverride);
          if (coordsOverride) { qs.set("lat", String(coordsOverride.lat)); qs.set("lng", String(coordsOverride.lng)); }
          const r = await api("GET", "/api/field/prospects" + (qs.toString() ? "?" + qs.toString() : ""));
          setProspectData(r);
        } catch (ex) { toast(ex.message); }
      };

      const loadAll = async (keepId) => {
        try {
          setErr("");
          const [m, list, tData] = await Promise.all([
            api("GET", "/api/field/me"),
            api("GET", "/api/field/deals"),
            api("GET", "/api/field/today").catch(() => null),
          ]);
          setMe(m);
          setDeals(list.deals || []);
          if (tData) setTodayData(tData);
          const targetId = keepId || deal?.id || list.deals?.[0]?.id;
          if (targetId) {
            const det = await api("GET", "/api/field/deals/" + targetId);
            setDeal(det.deal);
            cacheOfflineDeal(det.deal);
            setSessionStatus(det.deal.demoHtml ? "ready" : "idle");
            const openPay = det.deal.payments?.find((p) => ["pending", "notified"].includes(p.status));
            setActiveQr(openPay?.qrSvg ? openPay : null);
          }
          // 10 hazır şablonu iPad çevrimdışı önbelleğine kaydet
          api("GET", "/api/field/templates").then((res) => {
            if (Array.isArray(res.templates) && res.templates.length) {
              setOfflineTemplates(res.templates);
              saveLocal(OFFLINE_TPL_KEY, res.templates);
            }
          }).catch(() => {});
        } catch (e) {
          setErr(e.message || "Saha oturumu yüklenemedi.");
        }
      };

      useEffect(() => {
        if (auth?.user) loadAll();
      }, [auth?.user?.id]);

      useEffect(() => {
        if (me && workspaceView === "bulucu" && !prospectData) loadProspects();
        if (me && workspaceView === "bugun") loadToday();
      }, [me, workspaceView]);

      // Canlı Merkez ↔ iPad 5 sn senkron döngüsü
      useEffect(() => {
        if (!me || effectiveOffline) return;
        let stop = false;
        const tick = async () => {
          try {
            const q = `?sinceEvent=${lastEventRef.current}` + (deal?.id ? `&deal=${encodeURIComponent(deal.id)}` : "");
            const res = await api("GET", "/api/field/sync" + q);
            if (stop) return;
            if (res.latestEventId > lastEventRef.current) lastEventRef.current = res.latestEventId;
            if (res.deal) {
              setDeal(res.deal);
              cacheOfflineDeal(res.deal);
              if (sessionStatus === "disconnected") setSessionStatus(res.deal.demoHtml ? "ready" : "idle");
            }
            if (res.events?.some((ev) => ev.actor_role === "admin" || ev.actor_role === "manager")) {
              toast("Merkezden yeni güncelleme geldi");
            }
            setSyncState("Merkez senkron · " + new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }));
          } catch {
            if (!stop) {
              setSessionStatus("disconnected");
              setSyncState("Bağlantı kesildi · Yeniden bağlanıyor…");
            }
          }
        };
        const id = setInterval(tick, 5000);
        return () => { stop = true; clearInterval(id); };
      }, [me, deal?.id, effectiveOffline]);

      const selectDeal = async (id, openStep = null) => {
        setBusy("load");
        setOfflinePreview(null);
        setBudgetPrompt(false);
        try {
          const det = await api("GET", "/api/field/deals/" + id);
          setDeal(det.deal);
          cacheOfflineDeal(det.deal);
          setSessionStatus(det.deal.demoHtml ? "ready" : "idle");
          setActiveQr(det.deal.payments?.find((p) => p.qrSvg) || null);
          setWorkspaceView("gorusme");
          if (openStep) setStep(openStep);
          api("POST", "/api/field/presence", { status: "gorusmede", activeDealId: id }).catch(() => {});
        } catch (e) {
          const cached = loadLocal(OFFLINE_DEAL_PREFIX + id, null);
          if (cached) {
            setOfflinePreview(cached);
            setSessionStatus("disconnected");
            setWorkspaceView("gorusme");
            setStep(2);
            toast("Bağlantı yok · Önbellekteki son demo açıldı");
          } else {
            toast(e.message);
          }
        }
        finally { setBusy(""); }
      };

      const createDeal = async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        setBusy("new");
        try {
          const r = await api("POST", "/api/field/deals", f);
          setDeal(r.deal);
          setActiveQr(null);
          setDeals((prev) => [r.deal, ...prev]);
          setNewOpen(false);
          setWorkspaceView("gorusme");
          setStep(2);
          setSessionStatus("idle");
          toast("Yeni müşteri görüşmesi açıldı");
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const claimProspectAndStart = async (prospectId, templateId) => {
        setBusy("claim-" + prospectId);
        try {
          const r = await api("POST", `/api/field/prospects/${prospectId}/claim`, { startDeal: true, templateId });
          if (r.deal) {
            setDeal(r.deal);
            setDeals((prev) => [r.deal, ...prev.filter((x) => x.id !== r.deal.id)]);
            setWorkspaceView("gorusme");
            setStep(2);
            setSessionStatus(r.deal.demoHtml ? "ready" : "idle");
          }
          toast("Ziyaret üstlenildi ve müşteri görüşmesi açıldı");
          loadProspects();
          loadToday();
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const requestLocation = () => {
        if (!navigator.geolocation) {
          setGeoStatus("Tarayıcı konum desteklemiyor · manuel bölge seçin");
          toast("Bu cihazda konum API'si yok; manuel bölge seçimi kullanın.");
          return;
        }
        setGeoStatus("Konum izni bekleniyor…");
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            setGeoCoords(c);
            setGeoStatus(`Konum etkin (${c.lat.toFixed(3)}, ${c.lng.toFixed(3)})`);
            loadProspects(c, regionFilter, catFilter, prospectSearch);
          },
          () => {
            setGeoStatus("Konum izni reddedildi · manuel bölge seçimi etkin");
            toast("Konum izni verilmedi; manuel bölge filtresi ile devam edebilirsiniz.");
          },
          { timeout: 8000 }
        );
      };

      const updateDeal = async (patch, msg) => {
        if (!deal) return;
        setBusy("save");
        try {
          const r = await api("PATCH", "/api/field/deals/" + deal.id, patch);
          setDeal(r.deal);
          setDeals((prev) => prev.map((x) => x.id === r.deal.id ? { ...x, ...r.deal } : x));
          if (msg) toast(msg);
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const setVoiceConsent = async (status) => {
        if (!deal) return;
        setBusy("consent");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/voice-consent`, {
            status,
            note: status === "granted" ? "Müşteri uygulama içi sesli görüşmeyi onayladı." : "Müşteri ses istemedi; elle not modu açık.",
          });
          setDeal(r.deal);
          toast(status === "granted" ? "Sesli görüşme onayı kaydedildi" : "Ses izni kapalı — elle not modu aktif");
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const addManualNote = async (e) => {
        e.preventDefault();
        if (!deal || !manualNoteInput.trim()) return;
        setBusy("note");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/notes`, { text: manualNoteInput.trim(), visibility: "shared" });
          setDeal(r.deal);
          setManualNoteInput("");
          toast("Elle görüşme notu kaydedildi");
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const applyReadyTemplate = async (templateId, compact = false) => {
        const cached = offlineTemplates.find((t) => t.id === templateId);
        if (effectiveOffline || !deal) {
          if (cached?.offlineHtml) {
            setOfflinePreview({ id: deal?.id || "offline", title: cached.title + " (Çevrimdışı Hazır Demo)", version: "Çevrimdışı", html: cached.offlineHtml });
            setSessionStatus("disconnected");
            toast(`Çevrimdışı hazır demo açıldı: ${cached.title}`);
          } else {
            toast("Çevrimdışı önbellekte şablon bulunamadı");
          }
          return;
        }
        setBusy("dot");
        setSessionStatus("processing");
        setSessionErr("");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/demo`, { templateId, compact, note: compact ? "Kapsam küçültülerek hazır şablona dönüldü" : "Hazır şablon açıldı" });
          setDeal(r.deal);
          cacheOfflineDeal(r.deal);
          setOfflinePreview(null);
          setSessionStatus("ready");
          setBudgetPrompt(false);
          toast(`Hazır demo v${r.deal.demoVersion} aynı taslakta açıldı`);
        } catch (ex) {
          if (cached?.offlineHtml) {
            setOfflinePreview({ id: deal.id, title: cached.title + " (Çevrimdışı Yedek)", version: "Çevrimdışı", html: cached.offlineHtml });
            setSessionStatus("disconnected");
            toast("Bağlantı yok · Çevrimdışı hazır demo gösteriliyor");
          } else {
            setSessionStatus("failed");
            setSessionErr(ex.message || "Demo uygulanamadı");
            toast(ex.message);
          }
        }
        finally { setBusy(""); }
      };

      const sendDot = async (generateDemo = false, presetText = null, extraOpts = {}) => {
        const message = (presetText ?? dotInput).trim();
        if (!deal || !message) return;
        if (effectiveOffline) {
          setSessionStatus("disconnected");
          const fallbackTpl = offlineTemplates.find((t) => t.id === deal.templateId) || offlineTemplates[0];
          if (fallbackTpl?.offlineHtml) {
            setOfflinePreview({ id: deal.id, title: fallbackTpl.title + " (Çevrimdışı Mod)", version: "Çevrimdışı", html: fallbackTpl.offlineHtml });
          }
          toast("Bağlantı kesildi · Hazır çevrimdışı demo açık; bağlantı gelince notu gönderin");
          return;
        }
        setBusy("dot");
        setSessionStatus("processing");
        setSessionErr("");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/dot`, {
            message,
            generateDemo,
            customerMode,
            templateId: extraOpts.templateId || deal.templateId,
            fallbackMode: extraOpts.fallbackMode || undefined,
            source: extraOpts.source || "text",
          });
          setDeal(r.deal);
          cacheOfflineDeal(r.deal);
          setOfflinePreview(null);
          setSessionStatus("ready");
          if (r.budgetReached) setBudgetPrompt(true);
          else if (extraOpts.fallbackMode) setBudgetPrompt(false);
          if (presetText === null) setDotInput("");
          if (r.budgetFallback) toast("Demo limiti doldu · Hazır şablona dönüldü (0 ₺ ek maliyet)");
          else if (r.demoUpdated) toast(`Aynı taslakta demo v${r.demoVersion} güncellendi`);
        } catch (ex) {
          setSessionStatus("failed");
          setSessionErr(ex.message || "İşlem başarısız oldu");
          toast(ex.message);
        }
        finally { setBusy(""); }
      };

      const requestDemoException = async (e) => {
        e.preventDefault();
        if (!deal || !exceptionReason.trim()) return;
        setBusy("exc");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/demo-exception`, { reason: exceptionReason.trim(), requestedExtraKurus: 2000 });
          setDeal(r.deal);
          setExceptionReason("");
          toast("İstisna talebi merkeze iletildi; görüşmeye kesintisiz devam edebilirsiniz");
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const submitFollowup = async (e) => {
        e.preventDefault();
        if (!deal) return;
        const f = Object.fromEntries(new FormData(e.currentTarget));
        setBusy("fu");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/followup`, f);
          setDeal(r.deal);
          setDeals((prev) => prev.map((x) => x.id === r.deal.id ? { ...x, ...r.deal } : x));
          toast("Takip adımı kaydedildi; döndüğünüzde aynı not ve demo açılacak");
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const updateAssist = async (payload, msg) => {
        if (!deal) return;
        setBusy("assist");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/assist`, payload);
          setDeal(r.deal);
          if (msg) toast(msg);
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const recRef = useRef(null);
      useEffect(() => {
        const stopMic = () => {
          const r = recRef.current;
          recRef.current = null;
          if (r) { try { r.abort ? r.abort() : r.stop(); } catch {} }
          setListening(false);
          try { window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { busy: false, source: "field-sales" } })); } catch {}
        };
        const onStopAll = (ev) => {
          if (ev?.detail?.source === "field-sales") return;
          stopMic();
        };
        window.addEventListener("gm:voice-stop-all", onStopAll);
        return () => {
          window.removeEventListener("gm:voice-stop-all", onStopAll);
          stopMic();
        };
      }, []);

      const toggleVoice = () => {
        if (deal && deal.voiceConsent !== "granted") {
          toast("Sesli görüşme için önce müşterinin açık ses onayını işaretleyin; aksi halde elle not kullanın.");
          return;
        }
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) { toast("Bu tarayıcıda ses girişi yok; yazarak veya elle notla devam edebilirsin."); return; }
        if (listening && recRef.current) {
          const r = recRef.current;
          recRef.current = null;
          try { r.stop ? r.stop() : r.abort(); } catch {}
          setListening(false);
          try { window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { busy: false, source: "field-sales" } })); } catch {}
          return;
        }
        try {
          window.dispatchEvent(new CustomEvent("gm:voice-stop-all", { detail: { source: "field-sales" } }));
          window.dispatchEvent(new CustomEvent("gm:wake-pause-now"));
          window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { busy: true, source: "field-sales" } }));
        } catch {}
        const rec = new SR();
        rec.lang = "tr-TR";
        rec.interimResults = false;
        recRef.current = rec;
        setListening(true);
        const releaseBusy = () => {
          if (recRef.current === rec) recRef.current = null;
          setListening(false);
          try { window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { busy: false, source: "field-sales" } })); } catch {}
        };
        rec.onresult = (ev) => {
          if (recRef.current !== rec) return;
          const t = ev.results?.[0]?.[0]?.transcript || "";
          if (t) setDotInput((prev) => (prev ? prev + " " : "") + t);
        };
        rec.onerror = releaseBusy;
        rec.onend = releaseBusy;
        try { rec.start(); } catch { releaseBusy(); }
      };

      const recordQuoteAcceptance = async () => {
        if (!deal?.quoteReview) return;
        setBusy("quote");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/quote-accept`, { key: deal.quoteReview.key });
          setDeal(r.deal);
          toast("Müşteri kabulü kaydedildi");
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const createQr = async (kind) => {
        if (!deal) return;
        setBusy("qr");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/qr`, { kind });
          setActiveQr(r.payment);
          setDeal(r.deal);
          toast(kind === "deposit" ? "Ön ödeme QR kodu hazır" : "Bakiye QR kodu hazır");
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const reportPayment = async (pid, method) => {
        if (!deal) return;
        setBusy("rep");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/payments/${pid}/report`, { method });
          setActiveQr(r.payment);
          setDeal(r.deal);
          toast(r.payment.sandbox ? "Deneme bildirimi merkeze iletildi" : "Tahsilat bildirimi Merkez onayına iletildi");
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const submitDelivery = async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        setBusy("deliver");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/deliver`, f);
          setDeal(r.deal);
          setStep(5);
          toast("Müşteri dijital teslim onayı kaydedildi");
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const submitInvoice = async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        setBusy("inv");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/invoice`, f);
          setDeal(r.deal);
          if (r.balancePayment) setActiveQr(r.balancePayment);
          toast(`Fatura ${r.invoice.invoiceNo} kesildi`);
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      // 3 Uygulamalı Eğitim Provası başlatıcı
      const runTrainingDrill = async (drillId) => {
        if (!deal) { toast("Önce bir görüşme seçin veya yeni görüşme başlatın"); return; }
        setWorkspaceView("gorusme");
        if (drillId === "drill-no-voice") {
          setStep(1);
          await setVoiceConsent("denied");
          toast("Prova 1 aktif: Ses izni reddedildi, elle not ile devam edin");
        } else if (drillId === "drill-offline") {
          setStep(2);
          setSimOffline(true);
          setSessionStatus("disconnected");
          const tpl = offlineTemplates.find((t) => t.id === deal.templateId) || offlineTemplates[0];
          if (tpl?.offlineHtml) setOfflinePreview({ id: deal.id, title: tpl.title + " (Çevrimdışı Prova)", version: "Çevrimdışı", html: tpl.offlineHtml });
          toast("Prova 2 aktif: İnternet kesintisi simüle edildi, çevrimdışı demo açıldı");
        } else if (drillId === "drill-budget") {
          setStep(2);
          setBudgetPrompt(true);
          toast("Prova 3 aktif: Demo bütçe sınırı seçenekleri açıldı (kapsamı küçült veya hazır demoya dön)");
        }
      };

      if (!auth?.user) {
        return html`<section class="fs-wrap"><div class="fs-panel" style=${{ maxWidth: "520px", margin: "40px auto", textAlign: "center" }}>
          <h2>Saha Temsilcisi Oturumu</h2>
          <p style=${{ color: "var(--muted)" }}>iPad saha çalışma alanına girmek için Merkez tarafından tanımlanan temsilci hesabınızla giriş yapın.</p>
          <button type="button" class="fs-btn primary" onClick=${() => openAuth("Saha oturumu için giriş yapın.")}>Giriş Yap</button>
        </div></section>`;
      }

      if (err) {
        return html`<section class="fs-wrap"><div class="fs-panel" style=${{ maxWidth: "580px", margin: "40px auto" }}>
          <h2>Saha Yetkisi Gerekiyor</h2>
          <p role="alert" style=${{ color: "var(--muted)" }}>${err}</p>
          <div class="fs-actions">
            <button type="button" class="fs-btn primary" onClick=${() => loadAll()}>Yeniden Dene</button>
            ${auth.user?.admin && html`<button type="button" class="fs-btn" onClick=${() => go("saha-merkez")}>Merkez Komuta Ekranına Geç</button>`}
          </div>
        </div></section>`;
      }

      if (!me) return html`<section class="fs-wrap"><p role="status">Saha oturumu hazırlanıyor…</p></section>`;

      if (workspaceView === "ekip-merkez" && me.rep.isTeamManager) {
        return html`<section class="fs-wrap">
          <div class="fs-actions">
            <button type="button" class="fs-btn sm" onClick=${() => setWorkspaceView("gorusme")}>← Saha iPad Stüdyosuna Dön</button>
          </div>
          <${AdminFieldCenter} go=${go} teamScopeOnly=${!me.rep.isAdmin} />
        </section>`;
      }

      const visibleMsgs = (deal?.messages || []).filter((m) => !customerMode || m.visibility === "shared");
      const activeInvoice = deal?.invoices?.find((i) => i.status !== "void") || null;
      const currentPayment = deal?.payments?.find((p) => p.id === shownQr?.id);
      const activeQr = currentPayment && currentPayment.status !== "void"
        ? { ...shownQr, ...currentPayment } : null;
      const quoteLocked = Boolean(deal?.quoteReview && (deal.depositPaid > 0
        || deal.payments?.some((p) => p.kind === "deposit" && ["pending", "notified"].includes(p.status))));
      const canDeliver = !deal?.quoteReview || Boolean(deal.liveUrl && deal.depositPaid >= deal.depositAmount);
      const displayedDemoHtml = offlinePreview?.html || deal?.demoHtml || "";
      const displayedDemoTitle = offlinePreview?.title || deal?.demoTitle || (deal ? deal.customerName + " · Canlı Önizleme" : "Demo");
      const budgetPct = deal && deal.demoBudgetKurus > 0 ? Math.min(100, Math.round((deal.demoSpentKurus / deal.demoBudgetKurus) * 100)) : 0;
      const budgetExhausted = Boolean(deal && (deal.demoRemainingKurus <= 0 || deal.demoOpsCount >= deal.demoOpsLimit));
      const activeAssistList = (deal?.assistSessions || []).filter((a) => ["requested", "active"].includes(a.status));

      const statusBadgeInfo = (() => {
        if (effectiveOffline || sessionStatus === "disconnected") return { cls: "warn", dot: "fs-dot-warn", label: "Bağlantı kesildi · Çevrimdışı demo" };
        if (busy === "dot" || sessionStatus === "processing") return { cls: "info", dot: "fs-dot-busy", label: "İşleniyor…" };
        if (sessionStatus === "failed") return { cls: "danger", dot: "fs-dot-err", label: "İşlem başarısız" };
        if (displayedDemoHtml) return { cls: "ok", dot: "fs-dot-live", label: `Önizleme hazır · v${deal?.demoVersion || 1}` };
        return { cls: "", dot: "fs-dot-off", label: "Hazır · Demo bekleniyor" };
      })();

      return html`<section class=${"fs-wrap" + (customerMode ? " is-customer" : "")} aria-label="Saha Satış ve Canlı Dot Stüdyosu">
        <header class="fs-topbar">
          <div class="fs-brand">
            <span class="fs-brand-mark" aria-hidden="true"><${Icon} n="briefcase" s=${19}/></span>
            <div>
              <h1>${customerMode ? (deal?.customerName || "Gitmapp Canlı Sunum") : "Saha Stüdyosu · " + me.rep.code}</h1>
              <small>${customerMode ? "Canlı İnteraktif Demo, Net Kapsam ve Güvenli QR Ödeme" : `${me.rep.name} · ${me.rep.territory || "Genel Bölge"} · Ekip: ${me.rep.teamId}`}</small>
            </div>
          </div>
          <div class="fs-actions">
            ${!customerMode && html`<span class="fs-sync-pill" role="status"><span class=${statusBadgeInfo.dot} aria-hidden="true"></span>${statusBadgeInfo.label}</span>`}
            ${!customerMode && html`<button type="button" class="fs-btn sm" aria-pressed=${simOffline} onClick=${() => {
              setSimOffline((v) => {
                const next = !v;
                if (next) { setSessionStatus("disconnected"); toast("Çevrimdışı mod açık · Hazır şablonlar önbellekten açılır"); }
                else { setSessionStatus(deal?.demoHtml ? "ready" : "idle"); setOfflinePreview(null); toast("Çevrimiçi senkron yeniden açıldı"); }
                return next;
              });
            }}>${simOffline ? "Çevrimiçine Dön" : "Çevrimdışı Prova"}</button>`}
            ${!customerMode && me.rep.isAdmin && html`<button type="button" class="fs-btn sm" onClick=${() => go("saha-merkez")}><${Icon} n="shield" s=${14}/> Merkez Komuta</button>`}
            ${!customerMode && !me.rep.isAdmin && me.rep.isTeamManager && html`<button type="button" class="fs-btn sm" onClick=${() => setWorkspaceView("ekip-merkez")}><${Icon} n="shield" s=${14}/> Ekip Kontrol Merkezi</button>`}
            ${!customerMode && html`<button type="button" class="fs-btn primary sm" onClick=${() => setNewOpen(!newOpen)}><${Icon} n="plus" s=${15}/> Yeni Müşteri</button>`}
            <button type="button" class=${"fs-btn sm " + (customerMode ? "primary" : "customer-lock")}
              aria-pressed=${customerMode}
              onClick=${() => setCustomerMode((v) => !v)}>
              <${Icon} n=${customerMode ? "lock" : "eye"} s=${15}/>
              ${customerMode ? "Temsilci Moduna Dön" : "Müşteri Sunum Modu"}
            </button>
          </div>
        </header>

        ${!customerMode && html`<nav class="fs-tabs" role="tablist" aria-label="Saha çalışma alanları">
          ${[
            ["bugun", `Bugün (${todayData?.openDeals?.length ?? deals.length})`],
            ["bulucu", "Sihirli Müşteri Bulucu"],
            ["gorusme", deal ? `Görüşme · ${deal.customerName}` : "Görüşme & Demo"],
          ].map(([k, l]) => html`<button type="button" role="tab" key=${k} aria-selected=${workspaceView === k}
            class=${"fs-tab" + (workspaceView === k ? " on" : "")}
            onClick=${() => setWorkspaceView(k)}>${l}</button>`)}
        </nav>`}

        ${!customerMode && newOpen && html`<form class="fs-panel" onSubmit=${createDeal}>
          <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <b>Yeni Müşteri Görüşmesi Başlat</b>
            <button type="button" class="fs-btn sm" aria-label="Formu kapat" onClick=${() => setNewOpen(false)}><${Icon} n="x" s=${14}/></button>
          </div>
          <div class="fs-grid2">
            <div class="fs-field"><label for="fs-cname">İşletme / Marka Adı *</label><input id="fs-cname" class="fs-input" name="customerName" required placeholder="Örn. Ada Kahve"/></div>
            <div class="fs-field"><label for="fs-contact">Yetkili Ad Soyad</label><input id="fs-contact" class="fs-input" name="contactName" placeholder="Örn. Ece Demir"/></div>
            <div class="fs-field"><label for="fs-phone">Telefon</label><input id="fs-phone" class="fs-input" name="phone" placeholder="05XX XXX XX XX"/></div>
            <div class="fs-field"><label for="fs-email">E-posta</label><input id="fs-email" class="fs-input" type="email" name="email" placeholder="info@isletme.com"/></div>
            <div class="fs-field"><label for="fs-sec">Sektör</label><select id="fs-sec" class="fs-select" name="sector">${me.sectors.map((s) => html`<option key=${s.id} value=${s.id}>${s.ad}</option>`)}</select></div>
            <div class="fs-field"><label for="fs-tpl">Hazır Demo İş Akışı (10 Şablon)</label><select id="fs-tpl" class="fs-select" name="templateId">${(me.templates || []).map((t) => html`<option key=${t.id} value=${t.id}>${t.categoryLabel} · ${t.title}</option>`)}</select></div>
            <div class="fs-field"><label for="fs-kind">Hedef Çözüm</label><select id="fs-kind" class="fs-select" name="targetKind">${Object.entries(me.targetKinds).map(([k, v]) => html`<option key=${k} value=${k}>${v}</option>`)}</select></div>
            <div class="fs-field"><label for="fs-pack">Başlangıç Paketi</label><select id="fs-pack" class="fs-select" name="packageId">${me.packs.map((p) => html`<option key=${p.id} value=${p.id}>${p.title} · ${tl(p.price)} + KDV</option>`)}</select></div>
            <div class="fs-field"><label for="fs-color">Marka Rengi</label><input id="fs-color" class="fs-input" type="color" name="brandColors" defaultValue="#0f4c81"/></div>
            <div class="fs-field"><label for="fs-deldate">Hedef Teslim Tarihi</label><input id="fs-deldate" class="fs-input" type="date" name="deliveryDate"/></div>
          </div>
          <div class="fs-field"><label for="fs-brief">Müşteri İstekleri & Öne Çıkan Özellikler</label><textarea id="fs-brief" class="fs-textarea" name="brief" placeholder="Örn. Dijital QR menü, soğuk kahve kataloğu ve gel-al akışı…"></textarea></div>
          <div class="fs-actions"><button type="submit" class="fs-btn primary" disabled=${busy === "new"}>Görüşmeyi Başlat ve Canlı Dot’a Geç</button></div>
        </form>`}

        <!-- ==================== SEKME 1: BUGÜN ==================== -->
        ${!customerMode && workspaceView === "bugun" && html`<section class="fs-panel" aria-label="Bugünkü saha programı">
          <div class="fs-banner info">
            <div><b>İlk hedef:</b> 30–60 dakikada çalışan demo ve net teklif. Özel CRM/ERP veya mağaza uygulamasını aynı görüşmede teslim etme sözü verme.</div>
            <button type="button" class="fs-btn primary sm" onClick=${() => setNewOpen(true)}><${Icon} n="plus" s=${14}/> Yeni görüşme</button>
          </div>
          <div class="fs-grid3">
            <div class="fs-subcard">
              <b>Bana Atanan & Açık Görüşmeler (${(todayData?.openDeals || deals).length})</b>
              ${(todayData?.openDeals || deals).length ? (todayData?.openDeals || deals).map((d) => html`<button type="button" key=${d.id} class="fs-deal-card" onClick=${() => selectDeal(d.id, 2)}>
                <b><span>${d.customerName}</span><span class="fs-badge info">${d.stageLabel}</span></b>
                <small>Oturum: ${d.sessionId} · Demo v${d.demoVersion} · ${d.nextDecision}</small>
              </button>`) : html`<p style=${{ color: "var(--muted)", fontSize: "13px", margin: 0 }}>Bugün için açık görüşme yok. Bulucudan aday seç veya Yeni görüşme aç.</p>`}
            </div>

            <div class="fs-subcard">
              <b>Takip Tarihi Gelen Teklifler (${todayData?.followupsDue?.length || 0})</b>
              ${todayData?.followupsDue?.length ? todayData.followupsDue.map((d) => html`<button type="button" key=${d.id} class="fs-deal-card" onClick=${() => selectDeal(d.id, 3)}>
                <b><span>${d.customerName}</span><span class=${"fs-badge " + (d.followupOverdue ? "danger" : "warn")}>${d.followupAt || "Takip"}</span></b>
                <small>${d.followupNextStep || "Önceki not ve demo ile devam et"}</small>
              </button>`) : html`<p style=${{ color: "var(--muted)", fontSize: "13px", margin: 0 }}>Geciken takip bulunmuyor.</p>`}
            </div>

            <div class="fs-subcard">
              <b>Üstlenilen Ziyaretler (Çakışma Koruması)</b>
              ${todayData?.activeClaims?.length ? todayData.activeClaims.map((c) => html`<div key=${c.prospectId} class="fs-banner">
                <div><b>${c.businessName}</b><br/><small style=${{ color: "var(--muted)" }}>${c.repCode} · ${c.repName} (${c.teamId})</small></div>
                <span class=${"fs-badge " + (c.isMine ? "ok" : "warn")}>${c.isMine ? "Sende" : "Üstlenildi"}</span>
              </div>`) : html`<p style=${{ color: "var(--muted)", fontSize: "13px", margin: 0 }}>Henüz üstlenilen ziyaret yok.</p>`}
            </div>
          </div>

          <div class="fs-subcard">
            <b>Eğitim Provaları (3 Uygulamalı Saha Senaryosu)</b>
            <div class="fs-grid3">
              ${(todayData?.trainingDrills || [
                { id: "drill-no-voice", title: "Prova 1 · Müşteri ses istemez", summary: "Ses iznini kapat, elle not ve yazılı Dot ile devam et." },
                { id: "drill-offline", title: "Prova 2 · İnternet kesilir", summary: "Çevrimdışı modda hazır şablon demosunu iPad'de aç." },
                { id: "drill-budget", title: "Prova 3 · Demo bütçesi aşılır", summary: "Kapsamı küçült, hazır demoya dön veya istisna ilet." },
              ]).map((dr) => html`<div key=${dr.id} class="fs-panel" style=${{ padding: "12px" }}>
                <b>${dr.title}</b>
                <small style=${{ color: "var(--muted)" }}>${dr.summary}</small>
                <button type="button" class="fs-btn sm" onClick=${() => runTrainingDrill(dr.id)}>Provayı Başlat</button>
              </div>`)}
            </div>
          </div>
        </section>`}

        <!-- ==================== SEKME 2: SİHİRLİ MÜŞTERİ BULUCU ==================== -->
        ${!customerMode && workspaceView === "bulucu" && html`<section class="fs-panel" aria-label="Sihirli Müşteri Bulucu">
          <div class="fs-banner info">
            <div>
              <b>Sihirli Müşteri Bulucu (Dev Örnek Adaylar)</b>
              <div style=${{ fontSize: "12.5px", color: "var(--muted)" }}>${prospectData?.policyNote || "Konum yalnız siz istediğinizde kullanılır. Tahmini ihtiyaçlar doğrulanmış bilgi değildir; otomatik arama veya mesaj gönderilmez."}</div>
            </div>
            <div class="fs-actions">
              <span class="fs-badge">${geoStatus}</span>
              <button type="button" class="fs-btn primary sm" onClick=${requestLocation}>Konumumu Kullan</button>
            </div>
          </div>

          <div class="fs-filter-bar">
            <div class="fs-field">
              <label for="pf-reg">Manuel Bölge Seçimi</label>
              <select id="pf-reg" class="fs-select" value=${regionFilter} onChange=${(e) => { setRegionFilter(e.target.value); loadProspects(geoCoords, e.target.value, catFilter, prospectSearch); }}>
                ${(prospectData?.regions || [{ id: "", label: "Tüm bölgeler" }, { id: "istanbul-anadolu", label: "İstanbul Anadolu" }, { id: "istanbul-avrupa", label: "İstanbul Avrupa" }]).map((r) => html`<option key=${r.id} value=${r.id}>${r.label}</option>`)}
              </select>
            </div>
            <div class="fs-field">
              <label for="pf-cat">Sektör Kümesi</label>
              <select id="pf-cat" class="fs-select" value=${catFilter} onChange=${(e) => { setCatFilter(e.target.value); loadProspects(geoCoords, regionFilter, e.target.value, prospectSearch); }}>
                <option value="">Tümü (Kafe/Restoran + Sanayi)</option>
                <option value="kafe-restoran">Kafe & Restoran</option>
                <option value="sanayi">Sanayi & B2B</option>
              </select>
            </div>
            <div class="fs-field">
              <label for="pf-q">İşletme / Semt Ara</label>
              <input id="pf-q" class="fs-input" value=${prospectSearch} placeholder="Örn. Ada Kahve, Kadıköy, OSB…" onInput=${(e) => { setProspectSearch(e.target.value); loadProspects(geoCoords, regionFilter, catFilter, e.target.value); }}/>
            </div>
          </div>

          <div class="fs-prospect-grid">
            ${(prospectData?.prospects || []).map((p) => html`<article key=${p.id} class="fs-subcard">
              <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                <div>
                  <b>${p.businessName}</b>
                  <div style=${{ fontSize: "12px", color: "var(--muted)" }}>${p.district} · ${p.distanceKm != null ? `${p.distanceKm} km · ` : ""}Uyum: ${p.rankScore}/100</div>
                </div>
                ${p.claimedBy
                  ? html`<span class=${"fs-badge " + (p.claimedBy.isMine ? "ok" : "warn")}>${p.claimedBy.isMine ? "Ziyaret Sende" : `Üstlenildi (${p.claimedBy.repCode})`}</span>`
                  : html`<span class="fs-badge info">Müsait</span>`}
              </div>
              <div style=${{ fontSize: "12.5px" }}><b>Öneri nedeni:</b> ${p.whyRecommended}</div>
              <div>
                <small style=${{ fontWeight: 700, color: "#047857" }}>Doğrulanabilir Gözlemler</small>
                <ul class="fs-obs-list">${p.verifiableObservations.map((o, i) => html`<li key=${i}>${o}</li>`)}</ul>
              </div>
              <div>
                <small style=${{ fontWeight: 700, color: "#b45309" }}>Tahmini İhtiyaçlar (Görüşmede Doğrula)</small>
                <ul class="fs-obs-list">${p.estimatedNeeds.map((o, i) => html`<li key=${i}>${o}</li>`)}</ul>
              </div>
              <div>
                <small style=${{ fontWeight: 700, color: "var(--muted)" }}>Gösterilecek En İyi 2–3 Çözüm</small>
                <div class="fs-actions" style=${{ marginTop: "4px" }}>
                  ${p.recommendedDemos.map((dm) => html`<span key=${dm.id} class="fs-badge">${dm.title} (${dm.estimatedMinutes} dk)</span>`)}
                </div>
              </div>
              <div class="fs-actions" style=${{ marginTop: "auto" }}>
                ${p.claimedBy && !p.claimedBy.isMine
                  ? html`<button type="button" class="fs-btn sm" disabled>Başka Temsilci Üstlendi (${p.claimedBy.repName})</button>`
                  : p.claimedBy?.dealId
                    ? html`<button type="button" class="fs-btn primary sm" onClick=${() => selectDeal(p.claimedBy.dealId, 2)}>Açık Görüşmeyi Aç</button>`
                    : html`<button type="button" class="fs-btn primary sm" disabled=${busy === "claim-" + p.id} onClick=${() => claimProspectAndStart(p.id, p.recommendedTemplates[0])}>Ziyareti Üstlen ve Görüşme Başlat</button>`}
              </div>
            </article>`)}
          </div>
        </section>`}

        <!-- ==================== SEKME 3: GÖRÜŞME & DEMO ==================== -->
        ${(customerMode || workspaceView === "gorusme") && html`<div class="fs-shell">
          ${!customerMode && html`<aside class="fs-panel" aria-label="Müşteri görüşmeleri">
            <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <b>Görüşmelerim (${deals.length})</b>
              <small style=${{ color: "var(--muted)" }}>Tahsilat: ${tl(me.stats.collectedTotal)}</small>
            </div>
            <div class="fs-deal-list">
              ${deals.length ? deals.map((item) => html`<button type="button" key=${item.id}
                class=${"fs-deal-card" + (deal?.id === item.id ? " on" : "")}
                onClick=${() => selectDeal(item.id)}>
                <b><span>${item.customerName}</span><span>${tl(item.totalAmount)}</span></b>
                <small>${item.stageLabel} · Demo v${item.demoVersion}${item.followupOverdue ? " · Takip gecikti" : ""}</small>
              </button>`) : html`<p style=${{ color: "var(--muted)", fontSize: "13px" }}>Henüz müşteri kaydı yok. “Yeni Müşteri” veya “Sihirli Müşteri Bulucu” ile ilk görüşmeyi başlat.</p>`}
            </div>
          </aside>`}

          <div style=${{ display: "flex", flexDirection: "column", gap: "14px", minWidth: 0 }}>
            ${!deal ? html`<div class="fs-panel" style=${{ textAlign: "center", padding: "32px" }}>
              <h2>Aktif Görüşme Seçin veya Başlatın</h2>
              <p style=${{ color: "var(--muted)" }}>30–60 dakikada çalışan demo ve net teklif sunun. 10 hazır iş akışı demosu iPad’de çevrimdışı açılabilir.</p>
              <div class="fs-actions" style=${{ justifyContent: "center" }}>
                <button type="button" class="fs-btn primary" onClick=${() => setNewOpen(true)}><${Icon} n="plus" s=${15}/> İlk Müşteri Görüşmesini Başlat</button>
                <button type="button" class="fs-btn" onClick=${() => setWorkspaceView("bulucu")}>Sihirli Müşteri Bulucuyu Aç</button>
              </div>
            </div>` : html`
              ${deal.quoteReview && html`<small role="status">Deneme fırsatı (${deal.sessionId} · Taslak ${deal.draftId}) · Gerçek tahsilat, alan adı satın alma ve canlı yayın Dev’de kapalıdır.</small>`}
              ${!customerMode && activeAssistList.length > 0 && html`<div class="fs-banner warn" role="status">
                ${activeAssistList.map((a) => html`<div key=${a.id} style=${{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", width: "100%", justifyContent: "space-between" }}>
                  <div>
                    <b>${a.kind === "screen_share" ? "Canlı Ekran Paylaşımı" : "Canlı Dinleme"}</b>
                    ${" · "}${a.status === "active"
                      ? `AKTİF · Katılan: ${a.joinedByName || a.requestedByName} (${a.joinedAt || a.created})`
                      : `Onay bekleniyor · İsteyen: ${a.requestedByName} (Temsilci izni: ${a.repConsented ? "✓" : "—"}, Müşteri izni: ${a.customerConsented ? "✓" : "—"})`}
                  </div>
                  <div class="fs-actions">
                    ${a.status === "requested" && html`<button type="button" class="fs-btn success sm" disabled=${busy === "assist"} onClick=${() => updateAssist({ assistId: a.id, kind: a.kind, action: "consent", repConsented: true, customerConsented: true }, "Temsilci ve müşteri izni kaydedildi")}>Temsilci + Müşteri İznini Onayla</button>`}
                    <button type="button" class="fs-btn danger sm" disabled=${busy === "assist"} onClick=${() => updateAssist({ assistId: a.id, kind: a.kind, action: a.status === "active" ? "end" : "decline" }, "Oturum kapatıldı")}>${a.status === "active" ? "Oturumu Kapat" : "Reddet"}</button>
                  </div>
                </div>`)}
              </div>`}

              <nav class="fs-steps" aria-label="Saha satış adımları">
                ${[
                  [1, "Görüşme Kartı"],
                  [2, "Canlı Dot & Demo"],
                  [3, "Teklif & Takip"],
                  [4, "Teslimat & Onay"],
                  [5, "Fatura & Bakiye QR"],
                ].map(([n, label]) => html`<button type="button" key=${n}
                  class=${"fs-step" + (step === n ? " on" : "")}
                  aria-current=${step === n ? "step" : undefined}
                  onClick=${() => setStep(n)}>
                  <span class="fs-step-num">${n}</span><span>${label}</span>
                </button>`)}
              </nav>

              ${step === 1 && html`<section class="fs-panel" aria-label="Müşteri keşif bilgileri">
                <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                  <div><b>${deal.customerName}</b> <span class="fs-badge info">${deal.stageLabel}</span> <span class="fs-badge">${deal.sessionId}</span></div>
                  <button type="button" class="fs-btn primary sm" onClick=${() => setStep(2)}>Canlı Dot & Demo Ekranına Geç →</button>
                </div>

                <div class=${"fs-banner " + (deal.voiceConsent === "granted" ? "ok" : deal.voiceConsent === "denied" ? "warn" : "info")}>
                  <div>
                    <b>Uygulama İçi Sesli Görüşme İzni:</b>
                    ${deal.voiceConsent === "granted" ? " Açık onay verildi (Dot sesli girişi etkin)."
                      : deal.voiceConsent === "denied" ? " İzin verilmedi — elle not ve yazılı akış kullanılıyor."
                      : " Henüz kaydedilmedi (onay yoksa yalnız elle not ve yazı kullanılır)."}
                  </div>
                  <div class="fs-actions">
                    <button type="button" class=${"fs-btn sm " + (deal.voiceConsent === "granted" ? "success" : "")} disabled=${busy === "consent"} onClick=${() => setVoiceConsent("granted")}>Ses Onayı Verildi</button>
                    <button type="button" class=${"fs-btn sm " + (deal.voiceConsent === "denied" ? "danger" : "")} disabled=${busy === "consent"} onClick=${() => setVoiceConsent("denied")}>Ses İzni Yok (Elle Not)</button>
                  </div>
                </div>

                <div class="fs-grid2">
                  <div class="fs-field"><label for="ed-contact">Yetkili</label><input id="ed-contact" class="fs-input" defaultValue=${deal.contactName} onBlur=${(e) => updateDeal({ contactName: e.target.value })}/></div>
                  <div class="fs-field"><label for="ed-phone">Telefon</label><input id="ed-phone" class="fs-input" defaultValue=${deal.phone} onBlur=${(e) => updateDeal({ phone: e.target.value })}/></div>
                  <div class="fs-field"><label for="ed-email">E-posta</label><input id="ed-email" class="fs-input" defaultValue=${deal.email} onBlur=${(e) => updateDeal({ email: e.target.value })}/></div>
                  <div class="fs-field"><label for="ed-color">Marka Rengi</label><input id="ed-color" class="fs-input" type="color" disabled=${quoteLocked} value=${deal.brandColors || "#0f4c81"} onChange=${(e) => updateDeal({ brandColors: e.target.value }, "Marka rengi güncellendi")}/></div>
                </div>
                <div class="fs-field"><label for="ed-brief">Müşteri İhtiyaç Özeti</label><textarea id="ed-brief" class="fs-textarea" disabled=${quoteLocked} defaultValue=${deal.brief} onBlur=${(e) => updateDeal({ brief: e.target.value }, "İstek kaydedildi")}></textarea></div>
                <div class="fs-grid2">
                  <div class="fs-field"><label for="ed-scope">Kapsam (Dahil Olanlar)</label><textarea id="ed-scope" class="fs-textarea" disabled=${quoteLocked} defaultValue=${deal.scopeText} onBlur=${(e) => updateDeal({ scopeText: e.target.value }, "Kapsam güncellendi")}></textarea></div>
                  <div class="fs-field"><label for="ed-excl">Hariçler (Aynı Görüşmede Teslim Edilmeyenler)</label><textarea id="ed-excl" class="fs-textarea" disabled=${quoteLocked} defaultValue=${deal.exclusionsText} onBlur=${(e) => updateDeal({ exclusionsText: e.target.value }, "Hariçler güncellendi")}></textarea></div>
                </div>
                <div class="fs-field"><label for="ed-oq">Açık Sorular & Görüşmede Doğrulanacaklar</label><textarea id="ed-oq" class="fs-textarea" defaultValue=${deal.openQuestions} onBlur=${(e) => updateDeal({ openQuestions: e.target.value }, "Açık sorular kaydedildi")}></textarea></div>

                <form class="fs-subcard" onSubmit=${addManualNote}>
                  <b>Elle Görüşme Notu Ekle (Ses İzni Gerekmez)</b>
                  <div style=${{ display: "flex", gap: "8px" }}>
                    <input class="fs-input" aria-label="Elle görüşme notu" value=${manualNoteInput} onInput=${(e) => setManualNoteInput(e.target.value)} placeholder="Örn. Müşteri soğuk kahve ve gel-al akışını önceliklendirdi…"/>
                    <button type="submit" class="fs-btn primary" disabled=${busy === "note" || !manualNoteInput.trim()}>Notu Kaydet</button>
                  </div>
                </form>
              </section>`}

              ${step === 2 && html`<section class="fs-split" aria-label="Canlı Dot ve İnteraktif Demo">
                <div class="fs-panel">
                  <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <b><${Icon} n="sparkles" s=${15}/> Canlı Dot · Taslak ${deal.draftId}</b>
                    <span class=${"fs-badge " + statusBadgeInfo.cls}>${statusBadgeInfo.label}</span>
                  </div>

                  ${!customerMode && html`<div class="fs-subcard" style=${{ padding: "10px" }}>
                    <div style=${{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                      <span>Ücretsiz Demo Bütçesi (${deal.demoOpsCount}/${deal.demoOpsLimit} işlem)</span>
                      <b>${tl(deal.demoSpentKurus)} / ${tl(deal.demoBudgetKurus)} · Kalan ${tl(deal.demoRemainingKurus)}</b>
                    </div>
                    <div class="fs-budget-bar"><div class=${"fs-budget-fill " + (budgetPct >= 100 ? "full" : budgetPct >= 75 ? "warn" : "")} style=${{ width: budgetPct + "%" }}></div></div>
                  </div>`}

                  ${!customerMode && (budgetPrompt || budgetExhausted) && html`<div class="fs-banner warn">
                    <div style=${{ width: "100%" }}>
                      <b>Demo bütçesi sınırına ulaştı</b> — Müşteri akışını kesmeden devam et:
                      <div class="fs-actions" style=${{ marginTop: "6px" }}>
                        <button type="button" class="fs-btn sm" disabled=${busy === "dot"} onClick=${() => sendDot(true, dotInput.trim() || "Kapsamı küçült ve temel akışı koru", { fallbackMode: "compact" })}>Kapsamı Küçült (0 ₺)</button>
                        <button type="button" class="fs-btn sm" disabled=${busy === "dot"} onClick=${() => applyReadyTemplate(deal.templateId, false)}>Hazır Demoya Dön (0 ₺)</button>
                      </div>
                      ${deal.demoExceptionStatus === "pending"
                        ? html`<small style=${{ display: "block", marginTop: "6px" }}>Merkez istisna talebi iletildi (akış kesilmeden bekliyor).</small>`
                        : html`<form style=${{ display: "flex", gap: "6px", marginTop: "8px" }} onSubmit=${requestDemoException}>
                          <input class="fs-input" aria-label="Pahalı demo istisna gerekçesi" value=${exceptionReason} onInput=${(e) => setExceptionReason(e.target.value)} placeholder="Opsiyonel: Merkeze istisna gerekçesi ilet…"/>
                          <button type="submit" class="fs-btn sm" disabled=${busy === "exc" || exceptionReason.trim().length < 4}>İstisna İlet</button>
                        </form>`}
                    </div>
                  </div>`}

                  ${sessionStatus === "failed" && sessionErr && html`<div class="fs-banner err" role="alert">
                    <span>İşlem başarısız: ${sessionErr}</span>
                    <button type="button" class="fs-btn sm" onClick=${() => applyReadyTemplate(deal.templateId, false)}>Hazır Demoya Dön</button>
                  </div>`}

                  <div class="fs-dot-feed" role="log" aria-label="Dot canlı konuşma akışı">
                    ${visibleMsgs.map((m) => html`<div key=${m.id} class=${"fs-msg fs-role-" + m.senderRole}>
                      <small>${m.senderRole === "dot" ? "Dot" : m.senderRole === "hq" ? "Merkez (Dahili)" : m.senderRole === "customer" ? "Müşteri" : "Saha Temsilcisi"}</small>
                      <div>${m.text}</div>
                    </div>`)}
                  </div>

                  <!-- En son çıktı sohbet içinde sabit ve tek dokunuşla büyütülebilir -->
                  ${displayedDemoHtml && html`<div class="fs-pinned-preview">
                    <div>
                      <b>Sabit Son Çıktı · ${displayedDemoTitle}</b>
                      <div style=${{ fontSize: "12px", color: "var(--muted)" }}>Taslak: ${deal.draftId} · Sürüm v${deal.demoVersion || 1} ${offlinePreview ? "· Çevrimdışı önbellek" : "· Merkezle eşzamanlı"}</div>
                    </div>
                    <button type="button" class="fs-btn sm primary" onClick=${() => setExpandPreview(true)}>Tek Dokunuşla Büyüt</button>
                  </div>`}

                  <div>
                    <small style=${{ fontWeight: 700, color: "var(--muted)" }}>Hazır İş Akışı Şablonları (iPad Çevrimdışı Uyumlu · 10 Demo)</small>
                    <div class="fs-tpl-strip" style=${{ marginTop: "6px" }}>
                      ${(me.templates || []).map((t) => html`<button type="button" key=${t.id}
                        class=${"fs-tpl-chip" + (deal.templateId === t.id ? " on" : "")}
                        disabled=${busy === "dot"}
                        onClick=${() => applyReadyTemplate(t.id, false)}>
                        ${t.category === "kafe-restoran" ? "☕" : "⚙"} ${t.title}
                      </button>`)}
                    </div>
                  </div>

                  <div class="fs-actions">
                    <button type="button" class="fs-btn sm" disabled=${busy === "dot"} onClick=${() => sendDot(true, `${deal.customerName} için hazır iş akışı demosunu aç`)}>Hızlı Demo Üret</button>
                    <button type="button" class="fs-btn sm" disabled=${busy === "dot"} onClick=${() => sendDot(true, "Menüye soğuk kahve ekle")}>+ Soğuk Kahve Ekle</button>
                  </div>

                  <form style=${{ display: "flex", gap: "8px" }} onSubmit=${(e) => { e.preventDefault(); sendDot(false); }}>
                    <input class="fs-input" aria-label="Dot’a müşteri isteğini yaz" value=${dotInput} onInput=${(e) => setDotInput(e.target.value)} placeholder=${deal.voiceConsent === "granted" ? "Müşterinin istediğini yaz veya mikrofonla söyle…" : "Ses izni yok — yazarak aynı taslağı güncelle…"}/>
                    <button type="button"
                      class=${"fs-btn " + (listening ? "danger" : "")}
                      disabled=${deal.voiceConsent !== "granted"}
                      title=${deal.voiceConsent === "granted" ? "Sesli giriş" : "Ses izni yok — Görüşme Kartından onay verin"}
                      aria-label="Sesli giriş"
                      onClick=${toggleVoice}><${Icon} n="mic" s=${16}/></button>
                    <button type="submit" class="fs-btn primary" disabled=${busy === "dot" || !dotInput.trim()}>Gönder</button>
                  </form>
                  <button type="button" class="fs-btn success" disabled=${busy === "dot"} onClick=${() => sendDot(true, dotInput.trim() || `${deal.customerName} için son notlara göre aynı taslağı güncelle`)}>
                    <${Icon} n="sparkles" s=${15}/> ${busy === "dot" ? "Dot Tasarlıyor…" : "İsteği Aynı Taslağa Uygula"}
                  </button>
                </div>

                <div class="fs-preview-box">
                  <div class="fs-preview-bar">
                    <b>${displayedDemoTitle}</b>
                    <div class="fs-actions">
                      ${[["desktop", "Masaüstü"], ["tablet", "iPad"], ["mobile", "Telefon"]].map(([k, l]) => html`<button type="button" key=${k}
                        class=${"fs-btn sm " + (device === k ? "primary" : "")} onClick=${() => setDevice(k)}>${l}</button>`)}
                      ${displayedDemoHtml && html`<button type="button" class="fs-btn sm" onClick=${() => setExpandPreview(true)}>Büyüt</button>`}
                      <button type="button" class="fs-btn primary sm" onClick=${() => setStep(3)}>Teklif & QR’a Geç →</button>
                    </div>
                  </div>
                  <div class=${"fs-preview-stage dev-" + device}>
                    ${displayedDemoHtml
                      ? html`<iframe title="Müşteri canlı demo önizlemesi" sandbox="allow-scripts allow-forms" srcDoc=${displayedDemoHtml}></iframe>`
                      : html`<div style=${{ margin: "auto", textAlign: "center", padding: "24px", color: "var(--muted, var(--mut))" }}>
                        <b>Henüz demo oluşturulmadı</b>
                        <p style=${{ fontSize: "13.5px" }}>Yukarıdan 10 hazır şablondan birini seçin veya “Hızlı Demo Üret” düğmesine dokunun.</p>
                      </div>`}
                  </div>
                </div>
              </section>`}

              ${step === 3 && html`<section class="fs-panel" aria-label="Teklif ve Ön Ödeme QR">
                ${(deal.demoVersion || 0) < 1 && html`<div class="fs-banner warn" role="alert">
                  <span>Müşteri ücretsiz demoyu görmeden ödeme aşamasına geçilmez. Önce “Canlı Dot & Demo” adımında ücretsiz demoyu gösterin.</span>
                  <button type="button" class="fs-btn sm primary" onClick=${() => setStep(2)}>Demoyu Aç</button>
                </div>`}

                <div class="fs-grid2">
                  <div style=${{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    <b>Kapsam, Teslim ve Paket Yapılandırması</b>
                    <div class="fs-field">
                      <label for="q-pack">Paket Seçimi</label>
                      <select id="q-pack" class="fs-select" value=${deal.packageId} disabled=${customerMode || quoteLocked || !!busy} onChange=${(e) => updateDeal({ packageId: e.target.value }, "Paket güncellendi")}>
                        ${me.packs.map((p) => html`<option key=${p.id} value=${p.id}>${p.title} — ${tl(p.price)} + KDV</option>`)}
                      </select>
                    </div>
                    <div class="fs-grid2">
                      <div class="fs-field">
                        <label for="q-del">Teslim Tarihi</label>
                        <input id="q-del" class="fs-input" type="date" disabled=${customerMode || quoteLocked} defaultValue=${deal.deliveryDate} onBlur=${(e) => updateDeal({ deliveryDate: e.target.value }, "Teslim tarihi güncellendi")}/>
                      </div>
                      <div class="fs-field">
                        <label for="q-rev">Revizyon Hakkı</label>
                        <input id="q-rev" class="fs-input" type="number" min="1" max="10" disabled=${customerMode || quoteLocked} defaultValue=${deal.revisionLimit ?? 2} onBlur=${(e) => updateDeal({ revisionLimit: +e.target.value }, "Revizyon hakkı güncellendi")}/>
                      </div>
                    </div>
                    ${!customerMode && html`<div class="fs-grid2">
                      <div class="fs-field">
                        <label for="q-disc">${deal.quoteReview ? "İndirim % · Merkez teklif kararı" : `İndirim % (Tavanınız: %${me.rep.maxDiscountPct})`}</label>
                        <input id="q-disc" class="fs-input" disabled=${quoteLocked} type="number" min="0" max="50" defaultValue=${deal.discountPct} onBlur=${(e) => updateDeal({ discountPct: +e.target.value }, "İndirim güncellendi")}/>
                      </div>
                      <div class="fs-field">
                        <label for="q-dep">Ön Ödeme Oranı %</label>
                        <input id="q-dep" class="fs-input" disabled=${quoteLocked} type="number" min="10" max="100" defaultValue=${deal.depositPct} onBlur=${(e) => updateDeal({ depositPct: +e.target.value }, "Ön ödeme oranı güncellendi")}/>
                      </div>
                    </div>`}
                    ${!customerMode && deal.discountStatus === "pending" && html`<div class="fs-badge warn">Merkez onayı bekleniyor: %${deal.discountRequestedPct} özel indirim talebi</div>`}

                    <div class="fs-subcard">
                      <b>Kapsam & Hariçler</b>
                      <div style=${{ fontSize: "13px" }}><b>Kapsam:</b> ${deal.scopeText || deal.brief || "—"}</div>
                      <div style=${{ fontSize: "13px", color: "var(--muted)" }}><b>Hariçler:</b> ${deal.exclusionsText || "Aynı görüşmede özel CRM/ERP teslimi dahil değildir."}</div>
                    </div>
                  </div>

                  <div class="fs-panel" style=${{ background: "var(--bg)" }}>
                    <b>Teklif Özeti${deal.quoteReview ? ` · Sürüm ${deal.quoteReview.revision}` : ""}</b>
                    ${deal.quoteReview && deal.brief && html`<p style=${{ margin: 0, fontSize: "13.5px" }}>${deal.brief}</p>`}
                    <div class="fs-summary-rows">
                      <div><span>Teslim / Revizyon</span><b>${deal.deliveryDate || "Planlanacak"} · ${deal.revisionLimit ?? 2} revizyon</b></div>
                      <div><span>Liste Tutarı</span><span>${tl(deal.listPrice)}</span></div>
                      ${deal.discountPct > 0 && html`<div><span>İndirim (%${deal.discountPct})</span><span>− ${tl(deal.listPrice - deal.netPrice)}</span></div>`}
                      <div><span>Ara Toplam</span><span>${tl(deal.netPrice)}</span></div>
                      <div><span>KDV (%${deal.vatRate})</span><span>${tl(deal.vatAmount)}</span></div>
                      <div class="total"><span>Genel Toplam</span><span>${tl(deal.totalAmount)}</span></div>
                      <div><span>Ön Ödeme (%${deal.depositPct})</span><b>${tl(deal.depositAmount)}</b></div>
                      <div><span>Tahsil Edilen Ön Ödeme</span><b style=${{ color: "#047857" }}>${tl(deal.depositPaid)}</b></div>
                      <div><span>Kalan Teslimat Bakiyesi</span><b>${tl(deal.balanceAmount)}</b></div>
                    </div>
                    <div class="fs-actions" style=${{ marginTop: "6px" }}>
                      ${!customerMode && deal.quoteReview && html`
                        <p role="status" style=${{ margin: 0, width: "100%" }}>${deal.quoteReview.approved ? "Güncel teklif merkezce onaylandı." : deal.quoteReview.accepted ? "Merkez onayı bekleniyor." : "Müşteri teklif kabulünü kaydedin."}</p>
                        ${!deal.quoteReview.accepted && html`<button type="button" class="fs-btn" disabled=${!!busy || (deal.demoVersion || 0) < 1} onClick=${recordQuoteAcceptance}>Müşteri kabulünü kaydet</button>`}
                      `}
                      <button type="button" class="fs-btn primary" disabled=${!!busy || (deal.demoVersion || 0) < 1 || (deal.quoteReview && (!deal.quoteReview.approved || deal.depositPaid >= deal.depositAmount))} onClick=${() => createQr("deposit")}>
                        <${Icon} n="card" s=${15}/> Ön Ödeme QR Kodu Oluştur
                      </button>
                    </div>
                  </div>
                </div>

                ${activeQr?.kind === "deposit" && html`<${QrBlock} payment=${activeQr} havale=${deal.havale}/>`}

                ${!customerMode && activeQr?.kind === "deposit" && activeQr.status === "pending" && html`<div class="fs-actions">
                  ${activeQr.sandbox
                    ? html`<button type="button" class="fs-btn sm" disabled=${busy === "rep"} onClick=${() => reportPayment(activeQr.id, "qr")}>Deneme ön ödemesini bildir</button>`
                    : html`<button type="button" class="fs-btn sm" disabled=${busy === "rep"} onClick=${() => reportPayment(activeQr.id, "havale")}>FAST / Havale Alındı · Merkeze Bildir</button>
                        <button type="button" class="fs-btn sm" disabled=${busy === "rep"} onClick=${() => reportPayment(activeQr.id, "pos")}>POS / Kart Slip Alındı · Merkeze Bildir</button>`}
                </div>`}

                ${!customerMode && deal.depositPaid === 0 && html`<form class="fs-subcard" onSubmit=${submitFollowup}>
                  <b>Satış Olmazsa Takip Planla (Notlar ve Demo Saklanır)</b>
                  <div class="fs-grid3">
                    <div class="fs-field"><label for="fu-date">Takip Tarihi *</label><input id="fu-date" class="fs-input" type="date" name="followupAt" required defaultValue=${deal.followupAt || new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)}/></div>
                    <div class="fs-field"><label for="fu-step">Sonraki Adım *</label><input id="fu-step" class="fs-input" name="nextStep" required defaultValue=${deal.followupNextStep} placeholder="Örn. Ortakla görüşüp tekrar uğra"/></div>
                    <div class="fs-field"><label for="fu-reason">Neden / Durum</label><input id="fu-reason" class="fs-input" name="reason" defaultValue=${deal.followupReason} placeholder="Örn. Bütçe onayı bekleniyor"/></div>
                  </div>
                  <div class="fs-actions">
                    <button type="submit" class="fs-btn sm" name="outcome" value="takip" disabled=${busy === "fu"}>Takip Kaydet</button>
                    <button type="submit" class="fs-btn sm danger" name="outcome" value="kayip" disabled=${busy === "fu"}>Satış Olmadı Olarak İşaretle</button>
                  </div>
                </form>`}
              </section>`}

              ${step === 4 && html`<section class="fs-panel" aria-label="Tam Teslimat ve Dijital Onay">
                <b>Tam Teslimat ve Müşteri Dijital Kabulü</b>
                ${deal.liveUrl ? html`<div class="fs-panel" style=${{ background: "var(--bg)" }}>
                  <div><b>Canlı Yayın Adresi Hazır:</b> <a href=${deal.liveUrl} target="_blank" rel="noopener noreferrer">${deal.liveUrl}</a></div>
                </div>` : html`<p style=${{ color: "var(--muted)", margin: 0 }}>${deal.quoteReview
                  ? "Ön ödeme onaylandıktan sonra merkezin paylaşacağı teslim bağlantısı burada görünür."
                  : "Merkez üretimi tamamlayıp canlı adresi iPad’inize gönderdiğinde burada otomatik görünür. Ön ödeme onaylandıysa mevcut sürümü de teslim edebilirsiniz."}</p>`}
                ${deal.deliverySignedAt ? html`<div class="fs-badge ok">Teslimat Onaylandı ✓ · ${deal.deliverySignedBy} · ${deal.deliverySignedAt}</div>` : html`
                  <form class="fs-grid2" onSubmit=${submitDelivery}>
                    <div class="fs-field"><label for="dl-name">Teslim Alan Yetkili Ad Soyad *</label><input id="dl-name" class="fs-input" name="signedBy" required defaultValue=${deal.contactName}/></div>
                    <div class="fs-field">
                      <label for="dl-code">6 Haneli Dijital Teslim Kodu ${!customerMode && deal.deliveryCode ? `(Kod: ${deal.deliveryCode})` : ""}</label>
                      <input id="dl-code" class="fs-input" name="deliveryCode" required placeholder="6 haneli onay kodu" maxLength="6"/>
                    </div>
                    <div class="fs-actions"><button type="submit" class="fs-btn success" disabled=${busy === "deliver" || !canDeliver}>Teslimatı Dijital Onayla ve Faturalandırmaya Geç</button></div>
                  </form>
                `}
              </section>`}

              ${step === 5 && html`<section class="fs-panel" aria-label="Faturalandırma ve Yerinde Bakiye QR">
                <b>${deal.quoteReview ? "Deneme faturası ve bakiye QR" : "Resmi Faturalandırma ve Yerinde Bakiye QR Ödeme"}</b>
                ${!activeInvoice ? html`<form class="fs-grid2" onSubmit=${submitInvoice}>
                  <div class="fs-field"><label for="inv-title">Fatura Unvanı / Ad Soyad *</label><input id="inv-title" class="fs-input" name="customerTitle" required defaultValue=${deal.customerName}/></div>
                  <div class="fs-field"><label for="inv-tax">VKN (10 hane) veya TCKN (11 hane) *</label><input id="inv-tax" class="fs-input" name="taxNo" required pattern="[0-9]{10,11}" placeholder="1234567890"/></div>
                  <div class="fs-field"><label for="inv-off">Vergi Dairesi</label><input id="inv-off" class="fs-input" name="taxOffice" placeholder="Örn. Kadıköy"/></div>
                  <div class="fs-field"><label for="inv-mail">Fatura E-posta</label><input id="inv-mail" class="fs-input" type="email" name="email" defaultValue=${deal.email}/></div>
                  <div class="fs-field" style=${{ gridColumn: "1 / -1" }}><label for="inv-addr">Fatura Adresi</label><input id="inv-addr" class="fs-input" name="address" placeholder="İlçe / İl tam fatura adresi"/></div>
                  <div class="fs-actions"><button type="submit" class="fs-btn primary" disabled=${busy === "inv" || (deal.quoteReview && !deal.deliverySignedAt)}>${deal.quoteReview ? "Deneme faturası ve QR oluştur" : "Faturayı Kes ve Yerinde Bakiye QR Oluştur"}</button></div>
                </form>` : html`<div class="fs-panel" style=${{ background: "var(--bg)" }}>
                  <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                    <div><b>Fatura No: ${activeInvoice.invoiceNo}</b> · <span class=${"fs-badge " + (activeInvoice.status === "paid" ? "ok" : "info")}>${activeInvoice.status === "paid" ? "Tahsil Edildi ✓" : "Kesildi"}</span></div>
                    <div class="fs-actions">
                      <a class="fs-btn sm primary" href=${activeInvoice.url} target="_blank" rel="noopener noreferrer">Faturayı Yazdır / PDF</a>
                      <a class="fs-btn sm" href=${activeInvoice.jsonUrl} target="_blank" rel="noopener noreferrer">e-Arşiv JSON</a>
                      ${deal.balanceAmount > 0 && html`<button type="button" class="fs-btn sm success" onClick=${() => createQr("balance")}>Bakiye QR Kodu Göster</button>`}
                    </div>
                  </div>
                  <div class="fs-summary-rows">
                    <div><span>Genel Toplam (KDV dahil)</span><b>${tl(activeInvoice.grandTotal)}</b></div>
                    <div><span>Mahsup Edilen Ön Ödeme</span><b>− ${tl(activeInvoice.depositDeducted)}</b></div>
                    <div class="total"><span>Kalan Ödenecek Bakiye</span><span>${tl(deal.balanceAmount)}</span></div>
                  </div>
                </div>`}
                ${activeQr && activeQr.kind === "balance" && html`<${QrBlock} payment=${activeQr} havale=${deal.havale}/>`}
                ${!customerMode && activeQr && activeQr.kind === "balance" && activeQr.status === "pending" && html`<div class="fs-actions">
                  ${activeQr.sandbox
                    ? html`<button type="button" class="fs-btn sm" disabled=${busy === "rep"} onClick=${() => reportPayment(activeQr.id, "qr")}>Deneme bakiyesini bildir</button>`
                    : html`<button type="button" class="fs-btn sm" disabled=${busy === "rep"} onClick=${() => reportPayment(activeQr.id, "havale")}>Bakiye FAST / Havale Bildir</button>
                        <button type="button" class="fs-btn sm" disabled=${busy === "rep"} onClick=${() => reportPayment(activeQr.id, "pos")}>Bakiye POS / Kart Bildir</button>`}
                </div>`}
              </section>`}
            `}
          </div>
        </div>`}

        <${PreviewDialog} open=${expandPreview} title=${displayedDemoTitle} htmlDoc=${displayedDemoHtml} onClose=${() => setExpandPreview(false)}/>
      </section>`;
    }

    // ==================== 2) SAHA KONTROL MERKEZİ (#saha-merkez — Yönetici & Ekip Yöneticisi) ====================
    function AdminFieldCenter({ go, teamScopeOnly = false }) {
      const apiBase = teamScopeOnly ? "/api/field/team" : "/api/admin/field";
      const [data, setData] = useState(null);
      const [tab, setTab] = useState("firsatlar"); // firsatlar (Oturum Kartları) | onaylar | ekonomi | radar | ekip
      const [selectedDeal, setSelectedDeal] = useState(null);
      const [detailUpdatedAt, setDetailUpdatedAt] = useState(null);
      const [detailStale, setDetailStale] = useState(false);
      const [expandPreview, setExpandPreview] = useState(false);

      // Filtreler
      const [filterTeam, setFilterTeam] = useState("");
      const [filterRep, setFilterRep] = useState("");
      const [filterStage, setFilterStage] = useState("");
      const [filterDate, setFilterDate] = useState("");

      const selectedId = useRef(null);
      const detailEpoch = useRef(0);
      const captureDetail = (deal) => {
        if (!deal || selectedId.current !== deal.id) return;
        detailEpoch.current++;
        setSelectedDeal(deal);
        setDetailUpdatedAt(Date.now());
        setDetailStale(false);
      };
      const [costDraft, setCostDraft] = useState(null);
      const [hqMsg, setHqMsg] = useState("");
      const [liveUrl, setLiveUrl] = useState("");
      const [assignRepId, setAssignRepId] = useState("");
      const [newPass, setNewPass] = useState(null);
      const [pilotCreds, setPilotCreds] = useState(null);
      const [busy, setBusy] = useState("");

      const buildQuery = () => {
        const qs = new URLSearchParams();
        if (!teamScopeOnly && filterTeam) qs.set("teamId", filterTeam);
        if (filterRep) qs.set("repId", filterRep);
        if (filterStage) qs.set("stage", filterStage);
        if (filterDate) qs.set("dateFrom", filterDate);
        return qs.toString() ? "?" + qs.toString() : "";
      };

      const load = async () => {
        try {
          const r = await api("GET", apiBase + "/overview" + buildQuery());
          setData(r);
        } catch (e) { toast(e.message); }
      };

      useEffect(() => {
        load();
        const id = setInterval(load, 8000);
        return () => clearInterval(id);
      }, [filterTeam, filterRep, filterStage, filterDate, apiBase]);

      const inspectDeal = async (id) => {
        const switchingDeal = selectedId.current !== id;
        selectedId.current = id;
        const epoch = ++detailEpoch.current;
        if (switchingDeal) {
          setSelectedDeal(null);
          setCostDraft(null);
          setLiveUrl("");
          setHqMsg("");
          setAssignRepId("");
        }
        try {
          const r = await api("GET", apiBase + "/deals/" + id);
          if (selectedId.current !== id || detailEpoch.current !== epoch) return;
          captureDetail(r.deal);
          if (switchingDeal) {
            setLiveUrl(r.deal.liveUrl || "");
            setAssignRepId(r.deal.repId || "");
          }
          setTab("firsatlar");
        } catch (e) {
          if (selectedId.current === id && detailEpoch.current === epoch) {
            selectedId.current = null;
            setSelectedDeal(null);
            toast(e.message);
          }
        }
      };

      const activeDetailId = selectedDeal?.id;
      useEffect(() => {
        if (!activeDetailId) return;
        let stopped = false;
        let pending = false;
        const refreshDetail = async () => {
          if (stopped || pending || selectedId.current !== activeDetailId) return;
          pending = true;
          const epoch = detailEpoch.current;
          try {
            const r = await api("GET", apiBase + "/deals/" + activeDetailId);
            if (!stopped && detailEpoch.current === epoch && selectedId.current === activeDetailId) captureDetail(r.deal);
          } catch {
            if (!stopped && selectedId.current === activeDetailId && detailEpoch.current === epoch) setDetailStale(true);
          } finally { pending = false; }
        };
        const timer = setInterval(refreshDetail, 5000);
        return () => { stopped = true; clearInterval(timer); };
      }, [activeDetailId, apiBase]);

      const costRows = [
        ["ai", "Yapay zekâ"],
        ["field", "Saha ve yol"],
        ["development", "Geliştirme"],
        ["depreciation", "Amortisman"],
        ["hosting", "Hosting ve lisans"],
        ["processing", "Ödeme gideri"],
        ["commission", "Komisyon"],
      ];
      const selectedQuoteKey = selectedDeal?.quoteReview?.key;
      const quoteCosts = costDraft?.key === selectedQuoteKey ? costDraft?.values || {} : {};
      const validCosts = costRows.every(([key]) => String(quoteCosts[key] ?? "").trim() !== "" &&
        Number.isFinite(Number(quoteCosts[key])) && Number(quoteCosts[key]) >= 0 && Number(quoteCosts[key]) <= 5000000);
      const otherCostCents = String(quoteCosts.other ?? "").trim() === "" ? 0
        : (Number.isFinite(Number(quoteCosts.other)) && Number(quoteCosts.other) >= 0 ? Math.round(Number(quoteCosts.other) * 100) : null);
      const costsInCents = (validCosts && otherCostCents !== null)
        ? { ...Object.fromEntries(costRows.map(([key]) => [key, Math.round(Number(quoteCosts[key]) * 100)])), ...(otherCostCents > 0 ? { other: otherCostCents } : {}) }
        : null;
      const sumCosts = costsInCents ? Object.values(costsInCents).reduce((sum, v) => sum + v, 0) : null;

      const approveQuote = async (e) => {
        e.preventDefault();
        if (detailStale || !selectedDeal?.quoteReview?.accepted || !costsInCents) return;
        setBusy("quote-approve");
        try {
          const r = await api("POST", `${apiBase}/deals/${selectedDeal.id}/quote-approve`,
            { key: selectedDeal.quoteReview.key, costs: costsInCents });
          captureDetail(r.deal);
          toast("Tek kârlılık kararı kaydedildi");
          load();
        } catch (err) { toast(err.message); }
        finally { setBusy(""); }
      };

      const addRep = async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        if (f.monthlySalaryTl) f.monthlySalaryKurus = Math.round(Number(f.monthlySalaryTl) * 100);
        setBusy("rep");
        try {
          const r = await api("POST", "/api/admin/field/reps", f);
          if (r.generatedPassword) setNewPass({ email: r.rep.email, code: r.rep.code, password: r.generatedPassword });
          e.currentTarget.reset();
          toast(`${r.rep.code} saha personeli oluşturuldu`);
          await load();
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const saveSettings = async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        setBusy("settings");
        try {
          await api("PUT", "/api/admin/field/settings", {
            defaultCommissionPct: Number(f.defaultCommissionPct),
            commissionBase: f.commissionBase,
            defaultDemoBudgetKurus: Math.round(Number(f.defaultDemoBudgetTl) * 100),
            managerApprovalLimitKurus: Math.round(Number(f.managerApprovalLimitTl) * 100),
            defaultVisitCostKurus: Math.round(Number(f.defaultVisitCostTl) * 100),
          });
          toast("Komisyon ve bütçe ayarları güncellendi");
          await load();
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const seedPilot = async () => {
        setBusy("seed");
        try {
          const r = await api("POST", "/api/admin/field/pilot/seed", {});
          setPilotCreds(r.reps);
          toast(`Pilot yüklendi: 3 temsilci, ${r.dealsCount} oturum ve 10 ayrı iş akışı demosu`);
          await load();
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const toggleRep = async (rep) => {
        try {
          await api("PATCH", "/api/admin/field/reps/" + rep.userId, { active: !rep.active });
          toast(rep.active ? `${rep.code} pasife alındı ve iPad oturumu kapatıldı` : `${rep.code} yeniden etkinleştirildi`);
          await load();
        } catch (ex) { toast(ex.message); }
      };

      const sendHqMessage = async (e) => {
        e.preventDefault();
        if (!selectedDeal || !hqMsg.trim()) return;
        try {
          const r = await api("POST", `${apiBase}/deals/${selectedDeal.id}/message`, { text: hqMsg.trim(), visibility: "internal" });
          captureDetail(r.deal);
          setHqMsg("");
          toast("Temsilciye dahili yönetici notu iletildi (Müşteri ekranında gizli)");
        } catch (ex) { toast(ex.message); }
      };

      const reassignDeal = async () => {
        if (!selectedDeal || !assignRepId) return;
        try {
          const r = await api("POST", `${apiBase}/deals/${selectedDeal.id}/assign`, { repId: assignRepId });
          captureDetail(r.deal);
          toast("Görüşme yeni temsilciye atandı");
          await load();
        } catch (ex) { toast(ex.message); }
      };

      const managerAssist = async (payload, msg) => {
        if (!selectedDeal) return;
        try {
          const r = await api("POST", `${apiBase}/deals/${selectedDeal.id}/assist`, payload);
          captureDetail(r.deal);
          toast(msg);
        } catch (ex) { toast(ex.message); }
      };

      const decideException = async (dealId, approve) => {
        try {
          const r = await api("POST", `${apiBase}/deals/${dealId}/demo-exception`, { approve, approvedExtraKurus: 2000, extraOps: 3 });
          toast(approve ? "Pahalı demo istisnası onaylandı (+20 TL)" : "İstisna reddedildi");
          if (selectedDeal?.id === dealId) captureDetail(r.deal);
          await load();
        } catch (ex) { toast(ex.message); }
      };

      const pushLive = async (e) => {
        e.preventDefault();
        if (!selectedDeal || !liveUrl.trim()) return;
        try {
          const r = await api("POST", `/api/admin/field/deals/${selectedDeal.id}/push-live`, { liveUrl: liveUrl.trim() });
          captureDetail(r.deal);
          toast("Canlı ürün adresi temsilcinin iPad’ine aktarıldı");
          await load();
        } catch (ex) { toast(ex.message); }
      };

      const decideDiscount = async (dealId, approve) => {
        try {
          await api("POST", `/api/admin/field/deals/${dealId}/discount`, { approve });
          toast(approve ? "İndirim onaylandı" : "İndirim reddedildi");
          await load();
          if (selectedDeal?.id === dealId) inspectDeal(dealId);
        } catch (ex) { toast(ex.message); }
      };

      const confirmPay = async (pid) => {
        try {
          const r = await api("POST", `/api/admin/field/payments/${pid}/confirm`, {});
          toast("Ödeme onaylandı ve Sipariş/Komisyon/Portföy senkronlandı");
          await load();
          captureDetail(r.deal);
        } catch (ex) { toast(ex.message); }
      };

      if (!data) return html`<section class="fs-wrap"><p role="status">Saha Kontrol Merkezi yükleniyor…</p></section>`;

      return html`<section class="fs-wrap" aria-label="Saha Kontrol Merkezi">
        <header class="fs-topbar">
          <div class="fs-brand">
            <span class="fs-brand-mark" aria-hidden="true"><${Icon} n="shield" s=${19}/></span>
            <div>
              <h1>${teamScopeOnly ? "Ekip Saha Kontrol Merkezi" : "Gitmapp Saha Kontrol Merkezi · 10 Oturum"}</h1>
              <small>Eşzamanlı saha oturumları, sürüm geçmişi, izinli destek, tek kârlılık onayı ve edinme ekonomisi</small>
            </div>
          </div>
          <div class="fs-actions">
            ${!teamScopeOnly && data.devMode && html`<button type="button" class="fs-btn sm" disabled=${busy === "seed"} onClick=${seedPilot}>10 Oturumlu Pilot Yükle (Dev)</button>`}
            <button type="button" class="fs-btn sm" onClick=${load}><${Icon} n="refresh" s=${14}/> Yenile</button>
            ${!teamScopeOnly && html`<button type="button" class="fs-btn primary sm" onClick=${() => go("saha")}><${Icon} n="briefcase" s=${14}/> Saha iPad Ekranını Aç</button>`}
          </div>
        </header>

        ${pilotCreds && html`<div class="fs-banner ok" role="status">
          <div><b>Dev Pilot Hesapları Hazır:</b> ${pilotCreds.map((c) => `${c.code} (${c.name} · ${c.email}${c.password ? " · Şifre: " + c.password : ""})`).join(" | ")}</div>
          <button type="button" class="fs-btn sm" onClick=${() => setPilotCreds(null)}>Kapat</button>
        </div>`}

        <!-- Üst Operasyon Sayaçları -->
        <div class="fs-kpis">
          <div class="fs-kpi"><small>Aktif Görüşme</small><strong>${data.totals.activeMeetings}</strong></div>
          <div class="fs-kpi"><small>Demo Hazırlanıyor</small><strong>${data.totals.demoPreparing}</strong></div>
          <div class="fs-kpi"><small>Onay Bekliyor</small><strong>${data.totals.approvalsWaiting}</strong></div>
          <div class="fs-kpi"><small>Ön Ödeme Bekliyor</small><strong>${data.totals.awaitingDeposit}</strong></div>
          <div class="fs-kpi"><small>Takip Gecikti</small><strong>${data.totals.followupsOverdue}</strong></div>
        </div>

        <!-- Filtre Şeridi: Personel, Ekip, Aşama, Tarih -->
        <div class="fs-panel" style=${{ padding: "12px" }}>
          <div class="fs-filter-bar">
            ${!teamScopeOnly && html`<div class="fs-field">
              <label for="flt-team">Ekip</label>
              <select id="flt-team" class="fs-select" value=${filterTeam} onChange=${(e) => setFilterTeam(e.target.value)}>
                <option value="">Tüm Ekipler</option>
                ${(data.teams || []).map((t) => html`<option key=${t.id} value=${t.id}>${t.name}</option>`)}
              </select>
            </div>`}
            <div class="fs-field">
              <label for="flt-rep">Personel</label>
              <select id="flt-rep" class="fs-select" value=${filterRep} onChange=${(e) => setFilterRep(e.target.value)}>
                <option value="">Tüm Temsilciler</option>
                ${data.reps.map((r) => html`<option key=${r.userId} value=${r.userId}>${r.code} · ${r.name}</option>`)}
              </select>
            </div>
            <div class="fs-field">
              <label for="flt-stage">Aşama</label>
              <select id="flt-stage" class="fs-select" value=${filterStage} onChange=${(e) => setFilterStage(e.target.value)}>
                <option value="">Tüm Aşamalar</option>
                ${Object.entries(data.stages).map(([k, v]) => html`<option key=${k} value=${k}>${v}</option>`)}
              </select>
            </div>
            <div class="fs-field">
              <label for="flt-date">Tarih (Başlangıç)</label>
              <input id="flt-date" class="fs-input" type="date" value=${filterDate} onChange=${(e) => setFilterDate(e.target.value)}/>
            </div>
          </div>
        </div>

        <nav class="fs-tabs" role="tablist" aria-label="Merkez komuta sekmeleri">
          ${[
            ["firsatlar", `Tüm Fırsatlar & Oturum Kartları (${data.deals.length})`],
            ["onaylar", `Onay & Tahsilat Kuyruğu (${data.totals.approvalsWaiting})`],
            ["ekonomi", "Ekonomi & Pilot Ölçümleri"],
            ["radar", `Canlı Saha Radarı (${data.reps.length})`],
            ...(!teamScopeOnly ? [["ekip", "Ekip & Ayarlar"]] : []),
          ].map(([k, l]) => html`<button type="button" role="tab" key=${k} aria-selected=${tab === k} class=${"fs-tab" + (tab === k ? " on" : "")} onClick=${() => setTab(k)}>${l}</button>`)}
        </nav>

        <!-- ==================== OTURUM KARTLARI & CANLI AYRINTI ==================== -->
        ${tab === "firsatlar" && html`<div class="fs-split">
          <div class="fs-panel">
            <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <b>Eşzamanlı Oturum Kartları (${data.deals.length})</b>
              <small style=${{ color: "var(--muted)" }}>Aynı personelin iki müşterisi ayrı karttır</small>
            </div>
            <div class="fs-session-grid">
              ${data.deals.length ? data.deals.map((d) => html`<button type="button" key=${d.id}
                class=${"fs-session-card" + (selectedDeal?.id === d.id ? " on" : "")}
                onClick=${() => inspectDeal(d.id)}>
                <div style=${{ display: "flex", justifyContent: "space-between", gap: "8px", alignItems: "center" }}>
                  <b>${d.customerName}</b>
                  <span class=${"fs-badge " + (d.followupOverdue ? "danger" : d.stage === "tamamlandi" ? "ok" : "info")}>${d.stageLabel}</span>
                </div>
                <div class="fs-session-meta">
                  <span>${d.repCode} (${d.repName}) · ${d.teamId}</span>
                  <span>${d.targetKindLabel}</span>
                </div>
                <div class="fs-session-meta">
                  <span>Demo: ${d.hasDemo ? `v${d.demoVersion}` : "Yok"}</span>
                  <span>Limit: ${tl(d.demoSpentKurus)} / ${tl(d.demoBudgetKurus)}</span>
                </div>
                <small style=${{ color: "var(--muted)" }}>Son işlem: ${d.lastActionSummary || "Oturum açıldı"} · ${String(d.lastActionAt || "").slice(11, 16)}</small>
                <div style=${{ fontSize: "12px", fontWeight: 700, color: "#0f4c81" }}>Sonraki karar: ${d.nextDecision}</div>
              </button>`) : html`<p style=${{ color: "var(--muted)" }}>Filtreye uyan saha oturumu bulunamadı.</p>`}
            </div>
          </div>

          <div class="fs-panel">
            ${!selectedDeal ? html`<p style=${{ color: "var(--muted)" }}>Sürüm geçmişini, kullanılan model gerekçesini, izin durumunu ve kârlılık kararını görmek için soldan bir oturum kartına tıklayın.</p>` : html`
              <div style=${{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                <div>
                  <b>${selectedDeal.customerName}</b>
                  ${" "}<span class="fs-badge info">${selectedDeal.stageLabel}</span>
                  ${" "}<span class="fs-badge">${selectedDeal.sessionId} · ${selectedDeal.draftId}</span>
                </div>
                <small>${selectedDeal.repCode} (${selectedDeal.teamId}) · Tahsilat: ${tl(selectedDeal.depositPaid + selectedDeal.balancePaid)} / ${tl(selectedDeal.totalAmount)}</small>
              </div>
              <div class=${"fs-banner " + (detailStale ? "warn" : "ok")} role="status">
                <span>${detailStale ? "Bağlantı kesildi · Son kayıt gösteriliyor (otomatik yeniden deniyor)" : "Canlı kart açık · Yeni revizyonlar kapatmadan 5 saniyede bir güncellenir"}</span>
                <small>${detailUpdatedAt ? new Date(detailUpdatedAt).toLocaleTimeString("tr-TR") : ""}</small>
              </div>

              <!-- İzin Durumu & İzinli Canlı Destek (Ekran Devralma Yok!) -->
              <div class="fs-subcard">
                <div style=${{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                  <b>İzin Durumu ve Canlı Destek (Varsayılan Kapalı)</b>
                  <span class=${"fs-badge " + (selectedDeal.voiceConsent === "granted" ? "ok" : "warn")}>Ses İzni: ${selectedDeal.voiceConsent === "granted" ? "Onaylı" : selectedDeal.voiceConsent === "denied" ? "Reddedildi" : "Bekliyor"}</span>
                </div>
                <small style=${{ color: "var(--muted)" }}>Yönetici satışçının ekranını devralmaz. Canlı ekran paylaşımı ve canlı dinleme ayrı, görünür ve temsilci + müşteri iznine bağlıdır.</small>
                <div class="fs-actions">
                  <button type="button" class="fs-btn sm" onClick=${() => managerAssist({ kind: "screen_share", action: "request" }, "Canlı ekran paylaşımı izni istendi")}>Ekran Paylaşımı İste</button>
                  <button type="button" class="fs-btn sm" onClick=${() => managerAssist({ kind: "live_listen", action: "request" }, "Canlı dinleme izni istendi")}>Canlı Dinleme İste</button>
                </div>
                ${(selectedDeal.assistSessions || []).slice(0, 4).map((a) => html`<div key=${a.id} class="fs-banner">
                  <div>
                    <b>${a.kind === "screen_share" ? "Ekran Paylaşımı" : "Canlı Dinleme"}</b> · ${a.status}
                    <br/><small style=${{ color: "var(--muted)" }}>İzinler: Temsilci ${a.repConsented ? "✓" : "—"} · Müşteri ${a.customerConsented ? "✓" : "—"}${a.joinedAt ? ` · Katıldı: ${a.joinedByName} (${a.joinedAt})` : ""}</small>
                  </div>
                  <div class="fs-actions">
                    ${a.repConsented && a.customerConsented && !a.joinedAt && a.status !== "ended" && html`<button type="button" class="fs-btn success sm" onClick=${() => managerAssist({ assistId: a.id, kind: a.kind, action: "join" }, "İzinli oturuma katılındı")}>İzinli Katıl</button>`}
                    ${["requested", "active"].includes(a.status) && html`<button type="button" class="fs-btn danger sm" onClick=${() => managerAssist({ assistId: a.id, kind: a.kind, action: "end" }, "Oturum kapatıldı")}>Kapat</button>`}
                  </div>
                </div>`)}
              </div>

              <!-- Pahalı Demo İstisnası -->
              ${selectedDeal.demoExceptionStatus === "pending" && html`<div class="fs-banner warn">
                <div><b>Pahalı Demo İstisna Talebi:</b> ${selectedDeal.demoExceptionReason} (+${tl(selectedDeal.demoExceptionExtraKurus)})</div>
                <div class="fs-actions">
                  <button type="button" class="fs-btn success sm" onClick=${() => decideException(selectedDeal.id, true)}>Onayla</button>
                  <button type="button" class="fs-btn danger sm" onClick=${() => decideException(selectedDeal.id, false)}>Reddet</button>
                </div>
              </div>`}

              <!-- Tek Kârlılık Kararı (Yalnız Merkez / Yetkili Yönetici) -->
              ${selectedDeal.quoteReview && html`<section class="fs-panel" aria-label="Teklif kârlılığı ve merkez kararı">
                <b>Teklif kârlılığı ve merkez kararı</b>
                <p style=${{ margin: 0 }}>Sürüm ${selectedDeal.quoteReview.revision} · KDV hariç satış fiyatı ${tl(selectedDeal.netPrice)}${selectedDeal.discountPct ? ` · %${selectedDeal.discountPct} indirim` : ""} · Yetki: ${selectedDeal.quoteReview.approvalAuthority || "Merkez"}</p>
                ${selectedDeal.brief && html`<p style=${{ margin: 0, fontSize: "13px", color: "var(--muted)" }}>${selectedDeal.brief}</p>`}
                ${selectedDeal.economics && html`<small style=${{ color: "var(--muted)" }}>İç demo AI harcaması: ${tl(selectedDeal.economics.demoAiCostKurus)} · Tahmini komisyon (%${selectedDeal.economics.commissionRatePct} / ${selectedDeal.economics.commissionBase}): ${tl(selectedDeal.economics.commissionEstimate?.commissionKurus || 0)}</small>`}
                ${selectedDeal.quoteReview.approved
                  ? html`<p>Onaylandı · Maliyet ${tl(selectedDeal.quoteReview.totalCost)} · Kâr ${tl(selectedDeal.quoteReview.profit)} · Marj %${selectedDeal.quoteReview.margin}</p>`
                  : !selectedDeal.quoteReview.accepted ? html`<p>Müşteri kabulü henüz kaydedilmedi.</p>`
                  : html`<form onSubmit=${approveQuote} class="fs-grid2">
                    ${costRows.map(([key, label]) => html`<label key=${key} class="fs-field">${label} (TL)
                      <input class="fs-input" type="number" min="0" max="5000000" step="0.01" required value=${quoteCosts[key] ?? ""}
                        aria-label=${label + " (TL)"} onInput=${(e) => {
                          const value = e.target.value;
                          setCostDraft({ key: selectedQuoteKey, values: { ...quoteCosts, [key]: value } });
                        }}/>
                    </label>`)}
                    <label class="fs-field">Diğer giderler (TL · opsiyonel)
                      <input class="fs-input" type="number" min="0" max="5000000" step="0.01" value=${quoteCosts.other ?? ""}
                        aria-label="Diğer giderler (TL)" onInput=${(e) => {
                          const value = e.target.value;
                          setCostDraft({ key: selectedQuoteKey, values: { ...quoteCosts, other: value } });
                        }}/>
                    </label>
                    <p role="status" style=${{ gridColumn: "1 / -1", margin: 0 }}>${sumCosts === null ? "Tüm maliyet kalemlerini girin." :
                      `Maliyet ${tl(sumCosts)} · Kâr ${tl(selectedDeal.netPrice - sumCosts)} · Marj %${selectedDeal.netPrice > 0 ? Math.round((selectedDeal.netPrice - sumCosts) / selectedDeal.netPrice * 10000) / 100 : 0}`}</p>
                    <div style=${{ gridColumn: "1 / -1" }}><button type="submit" class="fs-btn primary" disabled=${detailStale || !validCosts || busy === "quote-approve"}>Bu teklif sürümünü onayla</button></div>
                  </form>`}
              </section>`}

              <!-- Atama & Dahili Not (Müşteri ekranında GİZLİ) -->
              <div class="fs-grid2">
                <div style=${{ display: "flex", gap: "8px", alignItems: "end" }}>
                  <div class="fs-field" style=${{ flex: 1 }}>
                    <label for="assign-rep">Temsilci Ataması</label>
                    <select id="assign-rep" class="fs-select" value=${assignRepId} onChange=${(e) => setAssignRepId(e.target.value)}>
                      ${data.reps.filter((r) => r.active).map((r) => html`<option key=${r.userId} value=${r.userId}>${r.code} · ${r.name} (${r.teamId})</option>`)}
                    </select>
                  </div>
                  <button type="button" class="fs-btn sm" onClick=${reassignDeal}>Ata</button>
                </div>
                ${!teamScopeOnly && html`<form style=${{ display: "flex", gap: "8px", alignItems: "end" }} onSubmit=${pushLive}>
                  <div class="fs-field" style=${{ flex: 1 }}>
                    <label for="adm-live-url">Canlı ürün adresi</label>
                    <input id="adm-live-url" class="fs-input" aria-label="Canlı ürün adresi" value=${liveUrl} onInput=${(e) => setLiveUrl(e.target.value)} placeholder="https://musteri.com"/>
                  </div>
                  <button type="submit" class="fs-btn success sm" disabled=${selectedDeal.quoteReview && selectedDeal.depositPaid < selectedDeal.depositAmount}>iPad’e Teslime Hazır Gönder</button>
                </form>`}
              </div>

              <form style=${{ display: "flex", gap: "8px" }} onSubmit=${sendHqMessage}>
                <input class="fs-input" aria-label="Temsilciye dahili merkez mesajı" value=${hqMsg} onInput=${(e) => setHqMsg(e.target.value)} placeholder="Temsilciye dahili yönetici notu gönder (Müşteri Modunda gizli)…"/>
                <button type="submit" class="fs-btn primary">Gönder</button>
              </form>

              <!-- Son Sabit Önizleme -->
              ${selectedDeal.demoHtml && html`<div class="fs-preview-box" style=${{ minHeight: "300px" }}>
                <div class="fs-preview-bar">
                  <b>Canlı Demo Birebir Önizleme (v${selectedDeal.demoVersion} · ${selectedDeal.draftId})</b>
                  <button type="button" class="fs-btn sm" onClick=${() => setExpandPreview(true)}>Büyüt</button>
                </div>
                <div class="fs-preview-stage dev-desktop" style=${{ minHeight: "260px" }}>
                  <iframe title="Merkez canlı demo önizleme" sandbox="allow-scripts allow-forms" srcDoc=${selectedDeal.demoHtml} style=${{ height: "260px" }}></iframe>
                </div>
              </div>`}

              <!-- Sürüm Geçmişi, Dot İşleri, Model/Araç & Gerekçesi, Tahmini/Gerçek Maliyet -->
              <div class="fs-subcard">
                <b>Sürüm Geçmişi ve Dot Model / Maliyet Kaydı (${selectedDeal.revisions?.length || 0})</b>
                ${selectedDeal.revisions?.length ? selectedDeal.revisions.map((rev) => html`<div key=${rev.id} class="fs-banner">
                  <div>
                    <b>v${rev.version} · ${rev.templateId}</b> <span class="fs-badge info">${rev.modelUsed}</span> <span class="fs-badge">${rev.tier}</span>
                    <div style=${{ fontSize: "12.5px", marginTop: "3px" }}>${rev.prompt}</div>
                    <small style=${{ color: "var(--muted)" }}>Gerekçe: ${rev.rationale} · Araçlar: ${(rev.tools || []).join(", ")} · Tahmini: ${tl(rev.estCostKurus)} / Gerçek: ${tl(rev.actualCostKurus)}</small>
                  </div>
                  <small style=${{ color: "var(--muted)" }}>${rev.created}</small>
                </div>`) : html`<small style=${{ color: "var(--muted)" }}>Henüz sürüm kaydı yok.</small>`}
              </div>
            `}
          </div>
        </div>`}

        <!-- ==================== ONAY & TAHSİLAT KUYRUĞU ==================== -->
        ${tab === "onaylar" && html`<div class="fs-grid2">
          <div class="fs-panel">
            <b>Bekleyen Tahsilatlar (QR / FAST / POS)</b>
            ${data.pendingPayments.length ? data.pendingPayments.map((p) => html`<div key=${p.id} class="fs-subcard">
              <div style=${{ display: "flex", justifyContent: "space-between" }}><b>${p.customerName} · ${p.kindLabel}</b><b>${tl(p.amount)}</b></div>
              <small style=${{ color: "var(--muted)" }}>${p.sandbox ? "Deneme QR" : p.method.toUpperCase()} · Ref: ${p.reference} · ${p.status === "notified" ? "Bildirim geldi" : "Ödeme bekleniyor"}</small>
              ${!teamScopeOnly && html`<div class="fs-actions"><button type="button" class="fs-btn success sm" disabled=${p.sandbox && p.status !== "notified"} onClick=${() => confirmPay(p.id)}>${p.sandbox ? "Deneme tahsilatını onayla" : "Tahsilatı Kesin Onayla"}</button></div>`}
            </div>`) : html`<p style=${{ color: "var(--muted)" }}>Onay bekleyen tahsilat yok.</p>`}
          </div>

          <div class="fs-panel">
            ${data.pendingQuotes?.length ? html`<div class="fs-deal-list">
              <b>Merkez kararı bekleyen teklifler</b>
              ${data.pendingQuotes.map((d) => html`<button type="button" class="fs-deal-card" key=${d.id} onClick=${() => inspectDeal(d.id)}>
                <b>${d.customerName} · Sürüm ${d.revision}</b><small>${tl(d.netPrice)} + KDV · ${d.teamId}</small>
              </button>`)}
            </div>` : null}

            ${data.pendingExceptions?.length ? html`<div class="fs-deal-list">
              <b>Pahalı Demo Bütçe İstisnaları</b>
              ${data.pendingExceptions.map((d) => html`<div key=${d.id} class="fs-subcard">
                <b>${d.customerName} (${d.repCode})</b>
                <small>${d.demoExceptionReason}</small>
                <div class="fs-actions">
                  <button type="button" class="fs-btn success sm" onClick=${() => decideException(d.id, true)}>Onayla (+20 TL)</button>
                  <button type="button" class="fs-btn danger sm" onClick=${() => decideException(d.id, false)}>Reddet</button>
                </div>
              </div>`)}
            </div>` : null}

            <b>Özel İndirim Onay Talepleri</b>
            ${data.pendingDiscounts.length ? data.pendingDiscounts.map((d) => html`<div key=${d.id} class="fs-subcard">
              <b>${d.customerName} (${d.repCode})</b>
              <small>Talep edilen indirim: <b>%${d.discountRequestedPct}</b></small>
              ${!teamScopeOnly && html`<div class="fs-actions">
                <button type="button" class="fs-btn success sm" onClick=${() => decideDiscount(d.id, true)}>Onayla</button>
                <button type="button" class="fs-btn danger sm" onClick=${() => decideDiscount(d.id, false)}>Reddet</button>
              </div>`}
            </div>`) : html`<p style=${{ color: "var(--muted)" }}>Onay bekleyen indirim talebi yok.</p>`}
          </div>
        </div>`}

        <!-- ==================== EKONOMİ & PİLOT ÖLÇÜMLERİ ==================== -->
        ${tab === "ekonomi" && html`<section class="fs-panel" aria-label="Ekonomi ve pilot ölçümleri">
          <b>Pilot Performans ve Edinme Maliyeti Ölçümleri (Satışa Dönmeyen Ziyaretler Dahil)</b>
          <div class="fs-kpis">
            <div class="fs-kpi"><small>İlk Çalışan Demoya Süre</small><strong>${data.pilotMetrics.avgTimeToFirstDemoMin} dk</strong></div>
            <div class="fs-kpi"><small>Demo Başı Ortalama AI Maliyeti</small><strong>${tl(data.pilotMetrics.avgCostPerDemoKurus)}</strong></div>
            <div class="fs-kpi"><small>Teklife Dönüşüm</small><strong>%${data.pilotMetrics.quoteConversionPct}</strong></div>
            <div class="fs-kpi"><small>Satışa Dönüşüm</small><strong>%${data.pilotMetrics.saleConversionPct}</strong></div>
            <div class="fs-kpi"><small>Satış Başı Toplam Edinme Maliyeti</small><strong>${tl(data.pilotMetrics.totalAcquisitionCostPerSaleKurus)}</strong></div>
            <div class="fs-kpi"><small>Takipsiz Kalan Görüşme</small><strong>${data.pilotMetrics.unfollowedCount}</strong></div>
          </div>
          <div class="fs-banner info">
            <div>
              <b>Kârlılık ve Edinme Formülü:</b> Kâr = Satış fiyatı (KDV hariç) − Toplam maliyet · Marj = Kâr ÷ Satış fiyatı ·
              Satışa dönmeyen ${data.pilotMetrics.nonConvertingCount} ziyaretin gideri (${tl(data.pilotMetrics.nonConvertingVisitCostsKurus)}) edinme maliyetine dahildir.
              Komisyon matrahı yapılandırılabilir: <b>${data.settings.commissionBase}</b> (%${data.settings.defaultCommissionPct}).
            </div>
          </div>
        </section>`}

        <!-- ==================== CANLI SAHA RADARI ==================== -->
        ${tab === "radar" && html`<div class="fs-panel">
          <b>Canlı Saha Temsilcisi Radarı</b>
          <div class="fs-table-wrap">
            <table class="fs-table">
              <thead><tr><th>Kod & Personel</th><th>Ekip & Rol</th><th>Durum</th><th>Aktif Müşteri</th><th>Demo</th><th>Tahsilat</th>${!teamScopeOnly && html`<th>İşlem</th>`}</tr></thead>
              <tbody>
                ${data.reps.length ? data.reps.map((r) => html`<tr key=${r.userId}>
                  <td><b>${r.code}</b><br/><small style=${{ color: "var(--muted)" }}>${r.name} · ${r.email}</small></td>
                  <td>${r.teamId}<br/><small style=${{ color: "var(--muted)" }}>${r.role === "manager" ? "Ekip Yöneticisi" : "Temsilci"} · ${r.territory || "–"}</small></td>
                  <td><span class=${"fs-badge " + (!r.active ? "warn" : r.status === "cevrimdisi" ? "" : "ok")}>${!r.active ? "Pasif" : r.statusLabel}</span></td>
                  <td>${r.activeDeal ? html`<button type="button" class="fs-btn sm" onClick=${() => inspectDeal(r.activeDeal.id)}>${r.activeDeal.customerName}</button>` : "–"}</td>
                  <td>${r.demoCount}</td>
                  <td><b>${tl(r.collected)}</b></td>
                  ${!teamScopeOnly && html`<td><button type="button" class=${"fs-btn sm " + (r.active ? "danger" : "success")} onClick=${() => toggleRep(r)}>${r.active ? "Oturumu Kapat" : "Aktifleştir"}</button></td>`}
                </tr>`) : html`<tr><td colspan="7" style=${{ textAlign: "center", color: "var(--muted)" }}>Henüz saha temsilcisi eklenmedi.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>`}

        <!-- ==================== EKİP & AYARLAR (SÜPER YÖNETİCİ) ==================== -->
        ${!teamScopeOnly && tab === "ekip" && html`<div class="fs-grid2">
          <form class="fs-panel" onSubmit=${addRep}>
            <b>Yeni Saha Personeli veya Ekip Yöneticisi Ekle</b>
            <div class="fs-field"><label for="nr-name">Ad Soyad *</label><input id="nr-name" class="fs-input" name="name" required placeholder="Örn. Merve Demir"/></div>
            <div class="fs-field"><label for="nr-email">E-posta *</label><input id="nr-email" class="fs-input" type="email" name="email" required placeholder="merve@sirketiniz.com"/></div>
            <div class="fs-grid2">
              <div class="fs-field"><label for="nr-code">Personel Kodu</label><input id="nr-code" class="fs-input" name="code" placeholder="SAHA-01"/></div>
              <div class="fs-field"><label for="nr-ter">Bölge</label><input id="nr-ter" class="fs-input" name="territory" placeholder="İstanbul Anadolu"/></div>
              <div class="fs-field"><label for="nr-team">Ekip</label><select id="nr-team" class="fs-select" name="teamId">${(data.teams || []).map((t) => html`<option key=${t.id} value=${t.id}>${t.name}</option>`)}</select></div>
              <div class="fs-field"><label for="nr-role">Rol</label><select id="nr-role" class="fs-select" name="role"><option value="rep">Saha Satış Temsilcisi</option><option value="manager">Ekip Yöneticisi</option></select></div>
              <div class="fs-field"><label for="nr-disc">İndirim Tavanı %</label><input id="nr-disc" class="fs-input" type="number" name="maxDiscountPct" defaultValue="10" min="0" max="50"/></div>
              <div class="fs-field"><label for="nr-com">Komisyon Oranı %</label><input id="nr-com" class="fs-input" type="number" name="commissionPct" defaultValue="10" min="0" max="50"/></div>
            </div>
            <button type="submit" class="fs-btn primary" disabled=${busy === "rep"}>Personeli Oluştur ve Yetkilendir</button>
            ${newPass && html`<div class="fs-subcard" role="status">
              <b>Tek Seferlik iPad Giriş Bilgisi (${newPass.code})</b>
              <div>E-posta: <code>${newPass.email}</code></div>
              <div>Geçici Şifre: <code>${newPass.password}</code></div>
            </div>`}
          </form>

          <div style=${{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <form class="fs-panel" onSubmit=${saveSettings}>
              <b>Komisyon, Demo Limiti ve Yetki Sınırı Ayarları</b>
              <div class="fs-grid2">
                <div class="fs-field"><label for="st-comm">Varsayılan Komisyon %</label><input id="st-comm" class="fs-input" type="number" name="defaultCommissionPct" min="0" max="50" defaultValue=${data.settings.defaultCommissionPct}/></div>
                <div class="fs-field"><label for="st-base">Komisyon Matrahı</label><select id="st-base" class="fs-select" name="commissionBase" defaultValue=${data.settings.commissionBase}>
                  <option value="net_price">KDV Hariç Satış Fiyatı</option>
                  <option value="profit">Net Kâr</option>
                  <option value="gross_total">KDV Dahil Toplam</option>
                </select></div>
                <div class="fs-field"><label for="st-dbud">Ücretsiz Demo Limiti (TL)</label><input id="st-dbud" class="fs-input" type="number" name="defaultDemoBudgetTl" min="2" max="500" defaultValue=${Math.round((data.settings.defaultDemoBudgetKurus || 1500) / 100)}/></div>
                <div class="fs-field"><label for="st-mlim">Ekip Yöneticisi Onay Sınırı (TL)</label><input id="st-mlim" class="fs-input" type="number" name="managerApprovalLimitTl" min="1000" max="5000000" defaultValue=${Math.round((data.settings.managerApprovalLimitKurus || 3000000) / 100)}/></div>
                <div class="fs-field"><label for="st-vc">Varsayılan Ziyaret Gideri (TL)</label><input id="st-vc" class="fs-input" type="number" name="defaultVisitCostTl" min="0" max="500000" defaultValue=${Math.round((data.settings.defaultVisitCostKurus || 35000) / 100)}/></div>
              </div>
              <button type="submit" class="fs-btn primary sm" disabled=${busy === "settings"}>Ayarları Kaydet</button>
            </form>

            <div class="fs-panel">
              <b>Son Operasyon Denetim Günlüğü</b>
              <div class="fs-deal-list" style=${{ maxHeight: "260px" }}>
                ${data.recentEvents.map((ev) => html`<div key=${ev.id} class="fs-subcard" style=${{ padding: "8px 10px", fontSize: "12.5px" }}>
                  <div>${ev.summary}</div>
                  <small style=${{ color: "var(--muted)" }}>${ev.created} · ${ev.actor_role}${ev.session_id ? " · " + ev.session_id : ""}</small>
                </div>`)}
              </div>
            </div>
          </div>
        </div>`}

        <${PreviewDialog} open=${expandPreview} title=${selectedDeal ? `${selectedDeal.customerName} · v${selectedDeal.demoVersion}` : "Demo"} htmlDoc=${selectedDeal?.demoHtml || ""} onClose=${() => setExpandPreview(false)}/>
      </section>`;
    }

    return { FieldSalesWorkspace, AdminFieldCenter };
  };
})();
