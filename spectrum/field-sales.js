(function () {
  "use strict";

  const tl = (k) => ((Number(k) || 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";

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
            ${payment.sandbox ? "Bu QR deneme ödemesi içindir." : "Müşteri QR kodunu okutarak kart veya FAST/Havale ile ödeme yapabilir."}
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

    // ==================== 1) SAHA TEMSİLCİSİ iPAD STÜDYOSU (#saha) ====================
    function FieldSalesWorkspace({ auth, openAuth, go }) {
      const [me, setMe] = useState(null);
      const [deals, setDeals] = useState([]);
      const [deal, setDeal] = useState(null);
      const [step, setStep] = useState(1);
      const [customerMode, setCustomerMode] = useState(false);
      const [device, setDevice] = useState("desktop");
      const [newOpen, setNewOpen] = useState(false);
      const [dotInput, setDotInput] = useState("");
      const [listening, setListening] = useState(false);
      const [busy, setBusy] = useState("");
      const [err, setErr] = useState("");
      const [shownQr, setActiveQr] = useState(null);
      const [syncState, setSyncState] = useState("Hazır");
      const lastEventRef = useRef(0);

      const loadAll = async (keepId) => {
        try {
          setErr("");
          const [m, list] = await Promise.all([api("GET", "/api/field/me"), api("GET", "/api/field/deals")]);
          setMe(m);
          setDeals(list.deals || []);
          const targetId = keepId || deal?.id || list.deals?.[0]?.id;
          if (targetId) {
            const det = await api("GET", "/api/field/deals/" + targetId);
            setDeal(det.deal);
            const openPay = det.deal.payments?.find((p) => ["pending", "notified"].includes(p.status));
            setActiveQr(openPay?.qrSvg ? openPay : null);
          }
        } catch (e) {
          setErr(e.message || "Saha oturumu yüklenemedi.");
        }
      };

      useEffect(() => {
        if (auth?.user) loadAll();
      }, [auth?.user?.id]);

      // Canlı Merkez ↔ iPad 5 sn senkron döngüsü
      useEffect(() => {
        if (!me) return;
        let stop = false;
        const tick = async () => {
          try {
            const q = `?sinceEvent=${lastEventRef.current}` + (deal?.id ? `&deal=${encodeURIComponent(deal.id)}` : "");
            const res = await api("GET", "/api/field/sync" + q);
            if (stop) return;
            if (res.latestEventId > lastEventRef.current) lastEventRef.current = res.latestEventId;
            if (res.deal) setDeal(res.deal);
            if (res.events?.some((ev) => ev.actor_role === "admin")) {
              toast("Merkezden yeni güncelleme geldi");
            }
            setSyncState("Merkez senkron · " + new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }));
          } catch {
            if (!stop) setSyncState("Yeniden bağlanıyor…");
          }
        };
        const id = setInterval(tick, 5000);
        return () => { stop = true; clearInterval(id); };
      }, [me, deal?.id]);

      const selectDeal = async (id) => {
        setBusy("load");
        try {
          const det = await api("GET", "/api/field/deals/" + id);
          setDeal(det.deal);
          setActiveQr(det.deal.payments?.find((p) => p.qrSvg) || null);
          api("POST", "/api/field/presence", { status: "gorusmede", activeDealId: id }).catch(() => {});
        } catch (e) { toast(e.message); }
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
          setStep(2);
          toast("Yeni müşteri görüşmesi açıldı");
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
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

      const sendDot = async (generateDemo = false, presetText = null) => {
        const message = (presetText ?? dotInput).trim();
        if (!deal || !message) return;
        setBusy("dot");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/dot`, { message, generateDemo, customerMode });
          setDeal(r.deal);
          if (presetText === null) setDotInput("");
          if (r.demoUpdated) toast(`Canlı demo v${r.demoVersion} güncellendi`);
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const recRef = useRef(null);
      useEffect(() => {
        const stopMic = () => {
          const r = recRef.current;
          recRef.current = null;
          if (r) { try { r.abort ? r.abort() : r.stop(); } catch { } }
          setListening(false);
          try { window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { busy: false, source: "field-sales" } })); } catch { }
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
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) { toast("Bu tarayıcıda ses girişi yok; yazarak devam edebilirsin."); return; }
        if (listening && recRef.current) {
          const r = recRef.current;
          recRef.current = null;
          try { r.stop ? r.stop() : r.abort(); } catch { }
          setListening(false);
          try { window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { busy: false, source: "field-sales" } })); } catch { }
          return;
        }
        try {
          window.dispatchEvent(new CustomEvent("gm:voice-stop-all", { detail: { source: "field-sales" } }));
          window.dispatchEvent(new CustomEvent("gm:wake-pause-now"));
          window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { busy: true, source: "field-sales" } }));
        } catch { }
        const rec = new SR();
        rec.lang = "tr-TR";
        rec.interimResults = false;
        recRef.current = rec;
        setListening(true);
        const releaseBusy = () => {
          if (recRef.current === rec) recRef.current = null;
          setListening(false);
          try { window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { busy: false, source: "field-sales" } })); } catch { }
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

      const visibleMsgs = (deal?.messages || []).filter((m) => !customerMode || m.visibility === "shared");
      const activeInvoice = deal?.invoices?.find((i) => i.status !== "void") || null;
      const currentPayment = deal?.payments?.find((p) => p.id === shownQr?.id);
      const activeQr = currentPayment && currentPayment.status !== "void"
        ? { ...shownQr, ...currentPayment } : null;
      const quoteLocked = Boolean(deal?.quoteReview && (deal.depositPaid > 0
        || deal.payments?.some((p) => p.kind === "deposit" && ["pending", "notified"].includes(p.status))));
      const canDeliver = !deal?.quoteReview || Boolean(deal.liveUrl && deal.depositPaid >= deal.depositAmount);

      return html`<section class=${"fs-wrap" + (customerMode ? " is-customer" : "")} aria-label="Saha Satış ve Canlı Dot Stüdyosu">
        <header class="fs-topbar">
          <div class="fs-brand">
            <span class="fs-brand-mark" aria-hidden="true"><${Icon} n="briefcase" s=${19}/></span>
            <div>
              <h1>${customerMode ? (deal?.customerName || "Gitmapp Canlı Sunum") : "Saha Stüdyosu · " + me.rep.code}</h1>
              <small>${customerMode ? "Canlı İnteraktif Demo, Teklif ve Güvenli QR Ödeme" : `${me.rep.name} · ${me.rep.territory || "Genel Bölge"}`}</small>
            </div>
          </div>
          <div class="fs-actions">
            ${!customerMode && html`<span class="fs-sync-pill"><span class="fs-dot-live" aria-hidden="true"></span>${syncState}</span>`}
            ${!customerMode && me.rep.isAdmin && html`<button type="button" class="fs-btn sm" onClick=${() => go("saha-merkez")}><${Icon} n="shield" s=${14}/> Merkez Komuta</button>`}
            ${!customerMode && html`<button type="button" class="fs-btn primary sm" onClick=${() => setNewOpen(!newOpen)}><${Icon} n="plus" s=${15}/> Yeni Müşteri</button>`}
            <button type="button" class=${"fs-btn sm " + (customerMode ? "primary" : "customer-lock")}
              aria-pressed=${customerMode}
              onClick=${() => setCustomerMode((v) => !v)}>
              <${Icon} n=${customerMode ? "lock" : "eye"} s=${15}/>
              ${customerMode ? "Temsilci Moduna Dön" : "Müşteri Sunum Modu"}
            </button>
          </div>
        </header>

        ${!customerMode && newOpen && html`<form class="fs-panel" onSubmit=${createDeal}>
          <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <b>Yeni Müşteri Görüşmesi Başlat</b>
            <button type="button" class="fs-btn sm" aria-label="Formu kapat" onClick=${() => setNewOpen(false)}><${Icon} n="x" s=${14}/></button>
          </div>
          <div class="fs-grid2">
            <div class="fs-field"><label for="fs-cname">İşletme / Marka Adı *</label><input id="fs-cname" class="fs-input" name="customerName" required placeholder="Örn. Anadolu Diş Kliniği"/></div>
            <div class="fs-field"><label for="fs-contact">Yetkili Ad Soyad</label><input id="fs-contact" class="fs-input" name="contactName" placeholder="Örn. Dr. Kemal Aydın"/></div>
            <div class="fs-field"><label for="fs-phone">Telefon</label><input id="fs-phone" class="fs-input" name="phone" placeholder="05XX XXX XX XX"/></div>
            <div class="fs-field"><label for="fs-email">E-posta</label><input id="fs-email" class="fs-input" type="email" name="email" placeholder="info@isletme.com"/></div>
            <div class="fs-field"><label for="fs-sec">Sektör</label><select id="fs-sec" class="fs-select" name="sector">${me.sectors.map((s) => html`<option key=${s.id} value=${s.id}>${s.ad}</option>`)}</select></div>
            <div class="fs-field"><label for="fs-kind">Hedef Çözüm</label><select id="fs-kind" class="fs-select" name="targetKind">${Object.entries(me.targetKinds).map(([k, v]) => html`<option key=${k} value=${k}>${v}</option>`)}</select></div>
            <div class="fs-field"><label for="fs-pack">Başlangıç Paketi</label><select id="fs-pack" class="fs-select" name="packageId">${me.packs.map((p) => html`<option key=${p.id} value=${p.id}>${p.title} · ${tl(p.price)} + KDV</option>`)}</select></div>
            <div class="fs-field"><label for="fs-color">Marka Rengi</label><input id="fs-color" class="fs-input" type="color" name="brandColors" defaultValue="#0f4c81"/></div>
          </div>
          <div class="fs-field"><label for="fs-brief">Müşteri İstekleri & Öne Çıkan Özellikler</label><textarea id="fs-brief" class="fs-textarea" name="brief" placeholder="Örn. Online randevu, fiyat listesi, WhatsApp hattı ve mobil uygulama…"></textarea></div>
          <div class="fs-actions"><button type="submit" class="fs-btn primary" disabled=${busy === "new"}>Görüşmeyi Başlat ve Canlı Dot’a Geç</button></div>
        </form>`}

        <div class="fs-shell">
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
                <small>${item.stageLabel} · ${item.sectorLabel}</small>
              </button>`) : html`<p style=${{ color: "var(--muted)", fontSize: "13px" }}>Henüz müşteri kaydı yok. Yukarıdan “Yeni Müşteri” ile ilk görüşmeyi başlat.</p>`}
            </div>
          </aside>`}

          <div style=${{ display: "flex", flexDirection: "column", gap: "14px" }}>
            ${!deal ? html`<div class="fs-panel" style=${{ textAlign: "center", padding: "36px" }}>
              <h2>Aktif Görüşme Seçin veya Başlatın</h2>
              <p style=${{ color: "var(--muted)" }}>Müşteri yanında iPad üzerinden 5 adımda canlı Dot demosu, ön ödeme QR kodu, dijital teslim ve yerinde fatura + bakiye QR akışını yönetin.</p>
              <div><button type="button" class="fs-btn primary" onClick=${() => setNewOpen(true)}><${Icon} n="plus" s=${15}/> İlk Müşteri Görüşmesini Başlat</button></div>
            </div>` : html`
              ${deal.quoteReview && html`<small role="status">Deneme fırsatı · Gerçek ödeme alınmaz.</small>`}
              <nav class="fs-steps" aria-label="Saha satış adımları">
                ${[
                  [1, "Keşif & İstek"],
                  [2, "Canlı Dot & Demo"],
                  [3, "Teklif & Ön Ödeme QR"],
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
                  <div><b>${deal.customerName}</b> <span class="fs-badge info">${deal.stageLabel}</span></div>
                  <button type="button" class="fs-btn primary sm" onClick=${() => setStep(2)}>Canlı Dot & Demo Ekranına Geç →</button>
                </div>
                <div class="fs-grid2">
                  <div class="fs-field"><label for="ed-contact">Yetkili</label><input id="ed-contact" class="fs-input" defaultValue=${deal.contactName} onBlur=${(e) => updateDeal({ contactName: e.target.value })}/></div>
                  <div class="fs-field"><label for="ed-phone">Telefon</label><input id="ed-phone" class="fs-input" defaultValue=${deal.phone} onBlur=${(e) => updateDeal({ phone: e.target.value })}/></div>
                  <div class="fs-field"><label for="ed-email">E-posta</label><input id="ed-email" class="fs-input" defaultValue=${deal.email} onBlur=${(e) => updateDeal({ email: e.target.value })}/></div>
                  <div class="fs-field"><label for="ed-color">Marka Rengi</label><input id="ed-color" class="fs-input" type="color" disabled=${quoteLocked} value=${deal.brandColors || "#0f4c81"} onChange=${(e) => updateDeal({ brandColors: e.target.value }, "Marka rengi güncellendi")}/></div>
                </div>
                <div class="fs-field"><label for="ed-brief">Müşteri İstek Özeti</label><textarea id="ed-brief" class="fs-textarea" disabled=${quoteLocked} defaultValue=${deal.brief} onBlur=${(e) => updateDeal({ brief: e.target.value }, "İstek kaydedildi")}></textarea></div>
              </section>`}

              ${step === 2 && html`<section class="fs-split" aria-label="Canlı Dot ve İnteraktif Demo">
                <div class="fs-panel">
                  <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <b><${Icon} n="sparkles" s=${15}/> Canlı Dot ${customerMode ? "Sunum Asistanı" : "Saha & Merkez Senkron"}</b>
                    <span class="fs-badge info">v${deal.demoVersion || 0}</span>
                  </div>
                  <div class="fs-dot-feed" role="log" aria-label="Dot canlı konuşma akışı">
                    ${visibleMsgs.map((m) => html`<div key=${m.id} class=${"fs-msg " + m.senderRole}>
                      <small>${m.senderRole === "dot" ? "Dot" : m.senderRole === "hq" ? "Merkez (Dahili)" : m.senderRole === "customer" ? "Müşteri" : "Saha Temsilcisi"}</small>
                      <div>${m.text}</div>
                    </div>`)}
                  </div>
                  <div class="fs-actions">
                    <button type="button" class="fs-btn sm" disabled=${busy === "dot"} onClick=${() => sendDot(true, `${deal.customerName} için kurumsal, mobil uyumlu ve online randevu formlu canlı demo oluştur`)}>Hızlı Demo Üret</button>
                    <button type="button" class="fs-btn sm" disabled=${busy === "dot"} onClick=${() => sendDot(true, "Fiyat paketi ve WhatsApp hızlı iletişim bölümü ekleyerek demoyu güncelle")}>Fiyat + WhatsApp Ekle</button>
                  </div>
                  <form style=${{ display: "flex", gap: "8px" }} onSubmit=${(e) => { e.preventDefault(); sendDot(false); }}>
                    <input class="fs-input" aria-label="Dot’a müşteri isteğini yaz" value=${dotInput} onInput=${(e) => setDotInput(e.target.value)} placeholder="Müşterinin istediğini yaz veya mikrofonla söyle…"/>
                    <button type="button" class=${"fs-btn " + (listening ? "danger" : "")} aria-label="Sesli giriş" onClick=${toggleVoice}><${Icon} n="mic" s=${16}/></button>
                    <button type="submit" class="fs-btn primary" disabled=${busy === "dot" || !dotInput.trim()}>Gönder</button>
                  </form>
                  <button type="button" class="fs-btn success" disabled=${busy === "dot"} onClick=${() => sendDot(true, dotInput.trim() || `${deal.customerName} için son notlara göre canlı demoyu güncelle`)}>
                    <${Icon} n="sparkles" s=${15}/> ${busy === "dot" ? "Dot Tasarlıyor…" : "İsteği Canlı Demoya Uygula"}
                  </button>
                </div>

                <div class="fs-preview-box">
                  <div class="fs-preview-bar">
                    <b>${deal.demoTitle || deal.customerName + " · Canlı Önizleme"}</b>
                    <div class="fs-actions">
                      ${[["desktop", "Masaüstü"], ["tablet", "iPad"], ["mobile", "Telefon"]].map(([k, l]) => html`<button type="button" key=${k}
                        class=${"fs-btn sm " + (device === k ? "primary" : "")} onClick=${() => setDevice(k)}>${l}</button>`)}
                      <button type="button" class="fs-btn primary sm" onClick=${() => setStep(3)}>Teklif & QR’a Geç →</button>
                    </div>
                  </div>
                  <div class=${"fs-preview-stage dev-" + device}>
                    ${deal.demoHtml
                      ? html`<iframe title="Müşteri canlı demo önizlemesi" sandbox="allow-scripts allow-forms" srcDoc=${deal.demoHtml}></iframe>`
                      : html`<div style=${{ margin: "auto", textAlign: "center", padding: "24px", color: "var(--muted, var(--mut))" }}>
                        <b>Henüz demo oluşturulmadı</b>
                        <p style=${{ fontSize: "13.5px" }}>Soldan “Hızlı Demo Üret” düğmesine dokunun veya Dot’a müşterinin isteğini anlatın.</p>
                      </div>`}
                  </div>
                </div>
              </section>`}

              ${step === 3 && html`<section class="fs-panel" aria-label="Teklif ve Ön Ödeme QR">
                <div class="fs-grid2">
                  <div style=${{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    <b>Paket ve Ön Ödeme Yapılandırması</b>
                    <div class="fs-field">
                      <label for="q-pack">Paket Seçimi</label>
                      <select id="q-pack" class="fs-select" value=${deal.packageId} disabled=${customerMode || quoteLocked || !!busy} onChange=${(e) => updateDeal({ packageId: e.target.value }, "Paket güncellendi")}>
                        ${me.packs.map((p) => html`<option key=${p.id} value=${p.id}>${p.title} — ${tl(p.price)} + KDV</option>`)}
                      </select>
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
                  </div>

                  <div class="fs-panel" style=${{ background: "var(--bg)" }}>
                    <b>Teklif Özeti${deal.quoteReview ? ` · Sürüm ${deal.quoteReview.revision}` : ""}</b>
                    ${deal.quoteReview && deal.brief && html`<p>${deal.brief}</p>`}
                    <div class="fs-summary-rows">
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
                        <p role="status">${deal.quoteReview.approved ? "Güncel teklif merkezce onaylandı." : deal.quoteReview.accepted ? "Merkez onayı bekleniyor." : "Müşteri teklif kabulünü kaydedin."}</p>
                        ${!deal.quoteReview.accepted && html`<button type="button" class="fs-btn" disabled=${!!busy} onClick=${recordQuoteAcceptance}>Müşteri kabulünü kaydet</button>`}
                      `}
                      <button type="button" class="fs-btn primary" disabled=${!!busy || (deal.quoteReview && (!deal.quoteReview.approved || deal.depositPaid >= deal.depositAmount))} onClick=${() => createQr("deposit")}>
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
        </div>
      </section>`;
    }

    // ==================== 2) MERKEZ KOMUTA MERKEZİ (#saha-merkez — Admin Only) ====================
    function AdminFieldCenter({ go }) {
      const [data, setData] = useState(null);
      const [tab, setTab] = useState("radar");
      const [selectedDeal, setSelectedDeal] = useState(null);
      const [detailUpdatedAt, setDetailUpdatedAt] = useState(null);
      const [detailStale, setDetailStale] = useState(false);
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
      const [newPass, setNewPass] = useState(null);
      const [busy, setBusy] = useState("");

      const load = async () => {
        try {
          const r = await api("GET", "/api/admin/field/overview");
          setData(r);
        } catch (e) { toast(e.message); }
      };

      useEffect(() => {
        load();
        const id = setInterval(load, 8000);
        return () => clearInterval(id);
      }, []);

      const inspectDeal = async (id) => {
        const switchingDeal = selectedId.current !== id;
        selectedId.current = id;
        const epoch = ++detailEpoch.current;
        if (switchingDeal) {
          setSelectedDeal(null);
          setCostDraft(null);
          setLiveUrl("");
          setHqMsg("");
        }
        try {
          const r = await api("GET", "/api/admin/field/deals/" + id);
          if (selectedId.current !== id || detailEpoch.current !== epoch) return;
          captureDetail(r.deal);
          if (switchingDeal) setLiveUrl(r.deal.liveUrl || "");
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
            const r = await api("GET", "/api/admin/field/deals/" + activeDetailId);
            if (!stopped && detailEpoch.current === epoch) captureDetail(r.deal);
          } catch {
            if (!stopped && selectedId.current === activeDetailId && detailEpoch.current === epoch) setDetailStale(true);
          } finally { pending = false; }
        };
        const timer = setInterval(refreshDetail, 5000);
        return () => { stopped = true; clearInterval(timer); };
      }, [activeDetailId]);

      const costRows = [["ai", "Yapay zekâ"], ["field", "Saha ve yol"], ["development", "Geliştirme"],
        ["depreciation", "Amortisman"], ["hosting", "Hosting ve lisans"], ["processing", "Ödeme gideri"], ["commission", "Komisyon"]];
      const selectedQuoteKey = selectedDeal?.quoteReview?.key;
      const quoteCosts = costDraft?.key === selectedQuoteKey ? costDraft?.values || {} : {};
      const validCosts = costRows.every(([key]) => String(quoteCosts[key] ?? "").trim() !== "" &&
        Number.isFinite(Number(quoteCosts[key])) && Number(quoteCosts[key]) >= 0 && Number(quoteCosts[key]) <= 5000000);
      const costsInCents = validCosts ? Object.fromEntries(costRows.map(([key]) => [key, Math.round(Number(quoteCosts[key]) * 100)])) : null;
      const sumCosts = costsInCents ? Object.values(costsInCents).reduce((sum, v) => sum + v, 0) : null;
      const approveQuote = async (e) => {
        e.preventDefault();
        if (detailStale || !selectedDeal?.quoteReview?.accepted || !costsInCents) return;
        setBusy("quote-approve");
        try {
          const r = await api("POST", `/api/admin/field/deals/${selectedDeal.id}/quote-approve`,
            { key: selectedDeal.quoteReview.key, costs: costsInCents });
          captureDetail(r.deal);
          toast("Tek iç karar kaydedildi");
        } catch (err) { toast(err.message); }
        finally { setBusy(""); }
      };

      const addRep = async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        setBusy("rep");
        try {
          const r = await api("POST", "/api/admin/field/reps", f);
          if (r.generatedPassword) setNewPass({ email: r.rep.email, code: r.rep.code, password: r.generatedPassword });
          e.currentTarget.reset();
          toast(`${r.rep.code} saha temsilcisi oluşturuldu`);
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
          const r = await api("POST", `/api/admin/field/deals/${selectedDeal.id}/message`, { text: hqMsg.trim(), visibility: "internal" });
          captureDetail(r.deal);
          setHqMsg("");
          toast("iPad ekranına Merkez mesajı iletildi");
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
          toast("Ödeme onaylandı ve Sipariş/Portföy senkronlandı");
          await load();
          captureDetail(r.deal);
        } catch (ex) { toast(ex.message); }
      };

      if (!data) return html`<section class="fs-wrap"><p role="status">Saha Merkez Komuta yükleniyor…</p></section>`;

      return html`<section class="fs-wrap" aria-label="Saha Merkez Komuta Merkezi">
        <header class="fs-topbar">
          <div class="fs-brand">
            <span class="fs-brand-mark" aria-hidden="true"><${Icon} n="shield" s=${19}/></span>
            <div>
              <h1>Saha Merkez Komuta · Dot Senkron</h1>
              <small>10 saha temsilcisi, canlı iPad demoları, ön ödeme & bakiye QR tahsilatları ve onay kuyruğu</small>
            </div>
          </div>
          <div class="fs-actions">
            <button type="button" class="fs-btn sm" onClick=${load}><${Icon} n="refresh" s=${14}/> Yenile</button>
            <button type="button" class="fs-btn primary sm" onClick=${() => go("saha")}><${Icon} n="briefcase" s=${14}/> Saha iPad Ekranını Aç</button>
          </div>
        </header>

        <div class="fs-kpis">
          <div class="fs-kpi"><small>Aktif Saha Personeli</small><strong>${data.totals.repsActive} / ${data.totals.repsMax}</strong></div>
          <div class="fs-kpi"><small>Canlı Üretilen Demo</small><strong>${data.totals.demosCreated}</strong></div>
          <div class="fs-kpi"><small>Tahsil Edilen Ön Ödeme</small><strong>${tl(data.totals.depositsCollected)}</strong></div>
          <div class="fs-kpi"><small>Bakiye Tahsilatı</small><strong>${tl(data.totals.balancesCollected)}</strong></div>
          <div class="fs-kpi"><small>Onay Bekleyen İşlem</small><strong>${data.totals.approvalsWaiting}</strong></div>
        </div>

        <nav class="fs-tabs" role="tablist" aria-label="Merkez komuta sekmeleri">
          ${[
            ["radar", `Canlı Saha Radarı (${data.reps.length})`],
            ["firsatlar", `Tüm Fırsatlar & Canlı Demo (${data.deals.length})`],
            ["onaylar", `Onay & Tahsilat Kuyruğu (${data.totals.approvalsWaiting})`],
            ["ekip", "Ekip & Ayarlar"],
          ].map(([k, l]) => html`<button type="button" role="tab" key=${k} aria-selected=${tab === k} class=${"fs-tab" + (tab === k ? " on" : "")} onClick=${() => setTab(k)}>${l}</button>`)}
        </nav>

        ${tab === "radar" && html`<div class="fs-panel">
          <b>Canlı Saha Temsilcisi Radarı</b>
          <div class="fs-table-wrap">
            <table class="fs-table">
              <thead><tr><th>Kod & Personel</th><th>Bölge</th><th>Durum</th><th>Aktif Müşteri</th><th>Demo</th><th>Tahsilat</th><th>İşlem</th></tr></thead>
              <tbody>
                ${data.reps.length ? data.reps.map((r) => html`<tr key=${r.userId}>
                  <td><b>${r.code}</b><br/><small style=${{ color: "var(--muted)" }}>${r.name} · ${r.email}</small></td>
                  <td>${r.territory || "–"}</td>
                  <td><span class=${"fs-badge " + (!r.active ? "warn" : r.status === "cevrimdisi" ? "" : "ok")}>${!r.active ? "Pasif" : r.statusLabel}</span></td>
                  <td>${r.activeDeal ? html`<button type="button" class="fs-btn sm" onClick=${() => inspectDeal(r.activeDeal.id)}>${r.activeDeal.customerName}</button>` : "–"}</td>
                  <td>${r.demoCount}</td>
                  <td><b>${tl(r.collected)}</b></td>
                  <td><button type="button" class=${"fs-btn sm " + (r.active ? "danger" : "success")} onClick=${() => toggleRep(r)}>${r.active ? "Oturumu Kapat" : "Aktifleştir"}</button></td>
                </tr>`) : html`<tr><td colspan="7" style=${{ textAlign: "center", color: "var(--muted)" }}>Henüz saha temsilcisi eklenmedi. “Ekip & Ayarlar” sekmesinden 10 temsilciye kadar hesap açabilirsiniz.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>`}

        ${tab === "firsatlar" && html`<div class="fs-split">
          <div class="fs-panel">
            <b>Tüm Saha Görüşmeleri</b>
            <div class="fs-deal-list">
              ${data.deals.map((d) => html`<button type="button" key=${d.id} class=${"fs-deal-card" + (selectedDeal?.id === d.id ? " on" : "")} onClick=${() => inspectDeal(d.id)}>
                <b><span>${d.customerName}</span><span>${tl(d.totalAmount)}</span></b>
                <small>${d.repCode} · ${d.stageLabel}${d.invoiceNo ? " · " + d.invoiceNo : ""}</small>
              </button>`)}
            </div>
          </div>

          <div class="fs-panel">
            ${!selectedDeal ? html`<p style=${{ color: "var(--muted)" }}>Canlı demoyu, Dot konuşmalarını ve ödeme durumunu birebir izlemek için soldan bir müşteri dosyası seçin.</p>` : html`
              <div style=${{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                <div><b>${selectedDeal.customerName}</b> <span class="fs-badge info">${selectedDeal.stageLabel}</span></div>
                <small>Temsilci: ${selectedDeal.repCode} · Tahsilat: ${tl(selectedDeal.depositPaid + selectedDeal.balancePaid)} / ${tl(selectedDeal.totalAmount)}</small>
                <small>${detailStale ? "Bağlantı kesildi · Son kayıt gösteriliyor" : "İş görünümü · 5 saniyede bir kontrol"}
                  ${detailUpdatedAt ? " · " + new Date(detailUpdatedAt).toLocaleTimeString("tr-TR") : ""}</small>
              </div>
              ${selectedDeal.quoteReview && html`<section class="fs-panel" aria-label="Teklif kârlılığı ve merkez kararı">
                <b>Teklif kârlılığı ve merkez kararı</b>
                <p>Sürüm ${selectedDeal.quoteReview.revision} · KDV hariç ${tl(selectedDeal.netPrice)}${selectedDeal.discountPct ? ` · %${selectedDeal.discountPct} indirim` : ""}</p>
                ${selectedDeal.brief && html`<p>${selectedDeal.brief}</p>`}
                ${selectedDeal.quoteReview.approved
                  ? html`<p>Onaylandı · Maliyet ${tl(selectedDeal.quoteReview.totalCost)} · Kâr ${tl(selectedDeal.quoteReview.profit)} · Marj %${selectedDeal.quoteReview.margin}</p>`
                  : !selectedDeal.quoteReview.accepted ? html`<p>Müşteri kabulü henüz kaydedilmedi.</p>`
                  : html`<form onSubmit=${approveQuote}>
                    ${costRows.map(([key, label]) => html`<label key=${key} class="fs-field">${label} (TL)
                      <input class="fs-input" type="number" min="0" max="5000000" step="0.01" required value=${quoteCosts[key] ?? ""}
                        aria-label=${label + " (TL)"} onInput=${(e) => {
                          const value = e.target.value;
                          setCostDraft({ key: selectedQuoteKey, values: { ...quoteCosts, [key]: value } });
                        }}/>
                    </label>`)}
                    <p role="status">${sumCosts === null ? "Tüm maliyet kalemlerini girin." :
                      `Maliyet ${tl(sumCosts)} · Kâr ${tl(selectedDeal.netPrice - sumCosts)} · Marj %${Math.round((selectedDeal.netPrice - sumCosts) / selectedDeal.netPrice * 10000) / 100}`}</p>
                    <button type="submit" class="fs-btn primary" disabled=${detailStale || !validCosts || busy === "quote-approve"}>Bu teklif sürümünü onayla</button>
                  </form>`}
              </section>`}
              <form style=${{ display: "flex", gap: "8px" }} onSubmit=${pushLive}>
                <input class="fs-input" aria-label="Canlı ürün adresi" value=${liveUrl} onInput=${(e) => setLiveUrl(e.target.value)} placeholder="Tamamlanan canlı adres (https://musteri.com)"/>
                <button type="submit" class="fs-btn success" disabled=${selectedDeal.quoteReview && selectedDeal.depositPaid < selectedDeal.depositAmount}>iPad’e Teslime Hazır Gönder</button>
              </form>
              <form style=${{ display: "flex", gap: "8px" }} onSubmit=${sendHqMessage}>
                <input class="fs-input" aria-label="Temsilciye dahili merkez mesajı" value=${hqMsg} onInput=${(e) => setHqMsg(e.target.value)} placeholder="Temsilciye dahili not gönder (Müşteri Modunda gizli)…"/>
                <button type="submit" class="fs-btn primary">Gönder</button>
              </form>
              ${selectedDeal.demoHtml && html`<div class="fs-preview-box" style=${{ minHeight: "320px" }}>
                <div class="fs-preview-bar"><b>Canlı Demo Birebir Önizleme (v${selectedDeal.demoVersion})</b></div>
                <div class="fs-preview-stage dev-desktop" style=${{ minHeight: "280px" }}><iframe title="Merkez canlı demo önizleme" sandbox="allow-scripts allow-forms" srcDoc=${selectedDeal.demoHtml} style=${{ height: "280px" }}></iframe></div>
              </div>`}
            `}
          </div>
        </div>`}

        ${tab === "onaylar" && html`<div class="fs-grid2">
          <div class="fs-panel">
            <b>Bekleyen Tahsilatlar (QR / FAST / POS)</b>
            ${data.pendingPayments.length ? data.pendingPayments.map((p) => html`<div key=${p.id} class="fs-panel" style=${{ background: "var(--bg)" }}>
              <div style=${{ display: "flex", justifyContent: "space-between" }}><b>${p.customerName} · ${p.kindLabel}</b><b>${tl(p.amount)}</b></div>
              <small style=${{ color: "var(--muted)" }}>${p.sandbox ? "Deneme QR" : p.method.toUpperCase()} · Ref: ${p.reference} · ${p.status === "notified" ? "Bildirim geldi" : "Ödeme bekleniyor"}</small>
              <div class="fs-actions"><button type="button" class="fs-btn success sm" disabled=${p.sandbox && p.status !== "notified"} onClick=${() => confirmPay(p.id)}>${p.sandbox ? "Deneme tahsilatını onayla" : "Tahsilatı Kesin Onayla"}</button></div>
            </div>`) : html`<p style=${{ color: "var(--muted)" }}>Onay bekleyen tahsilat yok.</p>`}
          </div>

          <div class="fs-panel">
            ${data.pendingQuotes?.length ? html`<div class="fs-deal-list">
              <b>Merkez kararı bekleyen teklifler</b>
              ${data.pendingQuotes.map((d) => html`<button type="button" class="fs-deal-card" key=${d.id} onClick=${() => inspectDeal(d.id)}>
                <b>${d.customerName} · Sürüm ${d.revision}</b><small>${tl(d.netPrice)} + KDV</small>
              </button>`)}
            </div>` : null}
            <b>Özel İndirim Onay Talepleri</b>
            ${data.pendingDiscounts.length ? data.pendingDiscounts.map((d) => html`<div key=${d.id} class="fs-panel" style=${{ background: "var(--bg)" }}>
              <b>${d.customerName} (${d.repCode})</b>
              <small>Talep edilen indirim: <b>%${d.discountRequestedPct}</b></small>
              <div class="fs-actions">
                <button type="button" class="fs-btn success sm" onClick=${() => decideDiscount(d.id, true)}>Onayla</button>
                <button type="button" class="fs-btn danger sm" onClick=${() => decideDiscount(d.id, false)}>Reddet</button>
              </div>
            </div>`) : html`<p style=${{ color: "var(--muted)" }}>Onay bekleyen indirim talebi yok.</p>`}
          </div>
        </div>`}

        ${tab === "ekip" && html`<div class="fs-grid2">
          <form class="fs-panel" onSubmit=${addRep}>
            <b>Yeni Saha Temsilcisi Ekle (iPad Oturumu)</b>
            <div class="fs-field"><label for="nr-name">Ad Soyad *</label><input id="nr-name" class="fs-input" name="name" required placeholder="Örn. Ahmet Yılmaz"/></div>
            <div class="fs-field"><label for="nr-email">E-posta *</label><input id="nr-email" class="fs-input" type="email" name="email" required placeholder="ahmet@sirketiniz.com"/></div>
            <div class="fs-grid2">
              <div class="fs-field"><label for="nr-code">Temsilci Kodu</label><input id="nr-code" class="fs-input" name="code" placeholder="SAHA-01"/></div>
              <div class="fs-field"><label for="nr-ter">Bölge</label><input id="nr-ter" class="fs-input" name="territory" placeholder="İstanbul Anadolu"/></div>
              <div class="fs-field"><label for="nr-disc">İndirim Tavanı %</label><input id="nr-disc" class="fs-input" type="number" name="maxDiscountPct" defaultValue="10" min="0" max="50"/></div>
              <div class="fs-field"><label for="nr-com">Prim %</label><input id="nr-com" class="fs-input" type="number" name="commissionPct" defaultValue="10" min="0" max="50"/></div>
            </div>
            <button type="submit" class="fs-btn primary" disabled=${busy === "rep"}>Temsilciyi Oluştur ve Yetkilendir</button>
            ${newPass && html`<div class="fs-panel" style=${{ background: "var(--bg)" }} role="status">
              <b>Tek Seferlik iPad Giriş Bilgisi (${newPass.code})</b>
              <div>E-posta: <code>${newPass.email}</code></div>
              <div>Geçici Şifre: <code>${newPass.password}</code></div>
            </div>`}
          </form>

          <div class="fs-panel">
            <b>Son Operasyon Denetim Günlüğü</b>
            <div class="fs-deal-list">
              ${data.recentEvents.map((ev) => html`<div key=${ev.id} style=${{ padding: "8px 10px", borderRadius: "8px", border: "1px solid var(--line)", fontSize: "12.5px" }}>
                <div>${ev.summary}</div>
                <small style=${{ color: "var(--muted)" }}>${ev.created} · ${ev.actor_role}</small>
              </div>`)}
            </div>
          </div>
        </div>`}
      </section>`;
    }

    return { FieldSalesWorkspace, AdminFieldCenter };
  };
})();
