(function () {
  "use strict";

  const tl = (k) => ((Number(k) || 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
  const OFFLINE_TPL_KEY = "gm_fs_offline_templates_v1";
  const OFFLINE_DEAL_PREFIX = "gm_fs_offline_deal_";
  const LEGACY_OFFLINE_QUEUE_KEY = "gm_fs_offline_queue_v1";
  const offlineQueueKey = (userId) => userId != null ? "gm_fs_offline_queue_v2_" + userId : null;
  const OFFLINE_QUEUE_LIMIT = 250;

  function readOfflineQueue(key) {
    if (!key) return [];
    const entries = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(entries)) throw new Error("Geçersiz çevrimdışı kuyruk");
    return entries;
  }

  function storeOfflineAction(key, item) {
    if (!key) return "Çevrimdışı kayıt için temsilci hesabını aç.";
    try {
      const entries = readOfflineQueue(key);
      if (entries.length >= OFFLINE_QUEUE_LIMIT) return "Çevrimdışı kuyruk dolu. Bağlantı gelince tekrar dene; bu giriş kaydedilmedi.";
      entries.push({ ...item, id: crypto.randomUUID() });
      localStorage.setItem(key, JSON.stringify(entries));
      return entries;
    } catch {
      return "Cihazda çevrimdışı kayıt yapılamadı; bu giriş kaydedilmedi.";
    }
  }

  async function replayOfflineActions(entries, { submit, accept, markForReview, cancelled, recheck }) {
    const blockedDeals = new Set();
    for (const item of entries) {
      if (cancelled()) break;
      if (blockedDeals.has(item.dealId)) continue;
      if (item.needsReview && !recheck) {
        blockedDeals.add(item.dealId);
        continue;
      }
      try {
        await submit(item);
      } catch (error) {
        if (![400, 403, 404, 410, 422].includes(error?.status)) throw error;
        markForReview(item);
        blockedDeals.add(item.dealId);
        continue;
      }
      accept(item);
    }
  }

  function dotRequest(message, generateDemo, customerMode, templateId, extraOpts) {
    return { message, generateDemo, customerMode, templateId,
      fallbackMode: extraOpts.fallbackMode || undefined, source: extraOpts.source || "text" };
  }

  // Customer-facing live voice must never receive internal manager or margin notes.
  function customerVoiceHistory(messages) {
    return (Array.isArray(messages) ? messages : []).filter(item => item?.visibility === "shared")
      .map(item => ({ role: item.senderRole === "dot" ? "assistant" : "user", text: item.text }));
  }

  function saveLocal(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }
  function loadLocal(key, fallback = null) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
  }

  function quickPromptsForDeal(deal) {
    const tpl = String(deal?.templateId || "");
    const sec = String(deal?.sector || "");
    if (tpl === "premium-oto-parca-ai") {
      return [
        "Şasi (VIN) ile uyumlu parça bulma kutusu ekle",
        "45 dk sanayi içi moto-kurye takip şeridi ekle",
        "Usta ve bayi %20 iskonto teklif tablosu ekle",
      ];
    }
    if (tpl.startsWith("sanayi") || /sanayi|imalat|otomotiv|yedek|makine|lojistik/i.test(sec)) {
      return [
        "Barkodlu stok arama çubuğu ekle",
        "Hızlı B2B teklif talep formu ekle",
        "Servis ve garanti takip sekmesi ekle",
      ];
    }
    if (tpl.startsWith("kafe") || tpl.startsWith("restoran") || tpl.startsWith("firin") || tpl.startsWith("mekan") || /restoran|kafe|gida|pastane|otel/i.test(sec)) {
      return [
        "Menüye soğuk kahve ekle",
        "Online masa rezervasyon formu ekle",
        "WhatsApp ile gel-al sipariş butonu ekle",
      ];
    }
    if (/saglik|klinik|dis|eczane|guzellik|egitim/i.test(sec)) {
      return [
        "Online randevu saat seçici ekle",
        "Uzman ekip ve hizmet kartları ekle",
        "Harita ve tek tık yol tarifi ekle",
      ];
    }
    return [
      "Ana renk ve hero tasarımını yenile",
      "Fiyat paketleri ve teklif formu ekle",
      "WhatsApp iletişim ve harita ekle",
    ];
  }

  window.GitmappFieldSales = function ({ React, html, Icon, api, toast }) {
    // Tam ekran saha stüdyosu body'ye taşınır: kabuktaki transform/contain kapsayıcıları
    // position:fixed katmanını hapsedip üst çubuğun stüdyo şeridinin üstüne binmesine yol açmasın.
    const toViewportLayer = (node) => {
      const portal = typeof document !== "undefined" && document.body && window.ReactDOM?.createPortal;
      return portal ? window.ReactDOM.createPortal(node, document.body) : node;
    };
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

    const escHtml = (s) => String(s ?? "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    function buildProposalSummaryText(deal) {
      if (!deal) return "";
      const lines = [
        `${deal.customerName} — Gitmapp Proje Teklifi`,
        `Paket: ${deal.packageTitle || "Özel Çözüm"}`,
        `Genel Toplam: ${tl(deal.totalAmount)} (KDV %${deal.vatRate} dahil · Ara toplam ${tl(deal.netPrice)})`,
        `Ön Ödeme (%${deal.depositPct}): ${tl(deal.depositAmount)} · Kalan Bakiye: ${tl(deal.balanceAmount)}`,
        `Teslim / Revizyon: ${deal.deliveryDate || "Planlanacak"} · ${deal.revisionLimit ?? 2} revizyon hakkı`,
        `Kapsam: ${deal.scopeText || deal.brief || "Görüşmede belirlenen kapsam"}`,
        `Hariçler: ${deal.exclusionsText || "Aynı görüşmede özel CRM/ERP teslimi dahil değildir."}`,
      ];
      if (deal.demoPublicUrl) lines.push(`Canlı Demo (v${deal.demoVersion || 1}): ${deal.demoPublicUrl}`);
      return lines.join("\n");
    }

    function openPrintableProposal(deal) {
      if (!deal) return;
      const htmlDoc = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escHtml(deal.customerName)} — Teklif Özeti</title>
<style>
  body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;max-width:760px;margin:28px auto;padding:0 20px;color:#0f172a;line-height:1.5}
  .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f4c81;padding-bottom:14px;margin-bottom:20px;gap:12px}
  h1{margin:0;font-size:22px;color:#0f4c81}
  .meta{font-size:13px;color:#475569;text-align:right}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:18px}
  .box{border:1px solid #cbd5e1;border-radius:12px;padding:14px;background:#f8fafc}
  .box h2{margin:0 0 8px;font-size:14px;color:#0f4c81;text-transform:uppercase;letter-spacing:.03em}
  table{width:100%;border-collapse:collapse;margin-top:8px}
  td{padding:8px 4px;border-bottom:1px solid #e2e8f0;font-size:14px}
  td:last-child{text-align:right;font-variant-numeric:tabular-nums}
  .total td{font-size:17px;font-weight:800;border-top:2px solid #0f4c81;border-bottom:0;padding-top:12px}
  .foot{margin-top:22px;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:12px}
  @media print{.no-print{display:none}body{margin:0;padding:12px}}
</style></head><body>
  <div class="head">
    <div><h1>${escHtml(deal.customerName)}</h1><div style="font-size:14px;color:#334155">Gitmapp Dijital Proje Teklif Özeti · ${escHtml(deal.packageTitle || "Özel Paket")}</div></div>
    <div class="meta"><div>Tarih: ${escHtml(new Date().toLocaleDateString("tr-TR"))}</div><div>Oturum: ${escHtml(deal.sessionId || deal.id)}</div>${deal.demoVersion ? `<div>Demo Sürümü: v${escHtml(deal.demoVersion)}</div>` : ""}</div>
  </div>
  <div class="grid">
    <div class="box"><h2>Kapsam (Dahil Olanlar)</h2><p style="margin:0;font-size:14px">${escHtml(deal.scopeText || deal.brief || "Görüşmede belirlenen kapsam")}</p></div>
    <div class="box"><h2>Hariçler & Teslim</h2><p style="margin:0 0 8px;font-size:14px">${escHtml(deal.exclusionsText || "Aynı görüşmede özel CRM/ERP teslimi dahil değildir.")}</p><div style="font-size:13px"><b>Teslim:</b> ${escHtml(deal.deliveryDate || "Planlanacak")} · <b>Revizyon:</b> ${escHtml(deal.revisionLimit ?? 2)} hak</div></div>
  </div>
  <div class="box">
    <h2>Fiyat & Ödeme Planı</h2>
    <table>
      <tr><td>Liste Tutarı</td><td>${escHtml(tl(deal.listPrice))}</td></tr>
      ${deal.discountPct > 0 ? `<tr><td>İndirim (%${escHtml(deal.discountPct)})</td><td>− ${escHtml(tl(deal.listPrice - deal.netPrice))}</td></tr>` : ""}
      <tr><td>Ara Toplam (KDV Hariç)</td><td>${escHtml(tl(deal.netPrice))}</td></tr>
      <tr><td>KDV (%${escHtml(deal.vatRate)})</td><td>${escHtml(tl(deal.vatAmount))}</td></tr>
      <tr class="total"><td>Genel Toplam</td><td>${escHtml(tl(deal.totalAmount))}</td></tr>
      <tr><td>Ön Ödeme (%${escHtml(deal.depositPct)})</td><td><b>${escHtml(tl(deal.depositAmount))}</b></td></tr>
      <tr><td>Teslimat Bakiyesi</td><td>${escHtml(tl(deal.balanceAmount))}</td></tr>
    </table>
  </div>
  ${deal.demoPublicUrl ? `<p style="margin-top:14px;font-size:13px"><b>Canlı İnteraktif Demo:</b> ${escHtml(deal.demoPublicUrl)}</p>` : ""}
  <div class="foot">Bu özet müşteri bilgilendirmesi için hazırlanmıştır; şirket içi maliyet ve yönetici notları içermez.</div>
  <div class="no-print" style="margin-top:16px"><button onclick="window.print()" style="padding:10px 18px;border-radius:8px;border:0;background:#0f4c81;color:#fff;font-weight:700;cursor:pointer">Yazdır / PDF Kaydet</button></div>
</body></html>`;
      const frame = document.createElement("iframe");
      frame.setAttribute("aria-hidden", "true");
      frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0";
      document.body.appendChild(frame);
      const doc = frame.contentDocument || frame.contentWindow?.document;
      if (doc) {
        doc.open();
        doc.write(htmlDoc);
        doc.close();
        setTimeout(() => {
          try { frame.contentWindow?.focus(); frame.contentWindow?.print(); } catch {}
          setTimeout(() => { try { frame.remove(); } catch {} }, 1500);
        }, 120);
      } else {
        try { frame.remove(); } catch {}
        window.print();
      }
    }

    // Modern Web Guidance: native <dialog> showModal + closedby="any" + Safari light-dismiss fallback
    function useNativeModalDialog(ref, open, onClose) {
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
        const onClick = (e) => {
          if ("closedBy" in HTMLDialogElement.prototype) return;
          if (e.target !== el) return;
          const r = el.getBoundingClientRect();
          const inside = r.top <= e.clientY && e.clientY <= r.top + r.height && r.left <= e.clientX && e.clientX <= r.left + r.width;
          if (!inside) el.close();
        };
        el.addEventListener("click", onClick);
        return () => {
          el.removeEventListener("close", onNativeClose);
          el.removeEventListener("click", onClick);
        };
      }, [onClose]);
    }

    // Native <dialog> tam ekran demo büyütme
    function PreviewDialog({ open, title, htmlDoc, onClose }) {
      const ref = useRef(null);
      useNativeModalDialog(ref, open, onClose);
      return html`<dialog ref=${ref} class="fs-modal" closedby="any" aria-labelledby="fs-preview-modal-title">
        <div class="fs-sheet-handle" aria-hidden="true"><span></span></div>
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

    // Native <dialog> Müşteri Telefonunda Canlı Demo QR Paylaşımı
    function ShareDemoDialog({ data, onClose }) {
      const ref = useRef(null);
      useNativeModalDialog(ref, Boolean(data), onClose);
      return html`<dialog ref=${ref} class="fs-modal is-qr-dialog" closedby="any" aria-labelledby="fs-share-qr-title">
        <div class="fs-sheet-handle" aria-hidden="true"><span></span></div>
        <div class="fs-modal-head">
          <h1 id="fs-share-qr-title">Müşteri Telefonunda Aç (QR)</h1>
          <form method="dialog">
            <button type="submit" class="fs-btn sm" autofocus aria-label="QR penceresini kapat"><${Icon} n="x" s=${14}/> Kapat</button>
          </form>
        </div>
        ${data && html`<div style=${{ padding: "22px", display: "flex", flexDirection: "column", gap: "14px", alignItems: "center", textAlign: "center" }}>
          <div class="fs-qr-svg" dangerouslySetInnerHTML=${{ __html: data.qrSvg || "" }}></div>
          <div>
            <b style=${{ fontSize: "15px" }}>${data.title}</b>
            <div style=${{ fontSize: "13px", color: "var(--muted)", marginTop: "5px" }}>Müşteri kamerayı okutarak canlı web/uygulama demosunu kendi telefonunda anında deneyebilir (sürüm v${data.demoVersion}).</div>
          </div>
          <div class="fs-actions" style=${{ justifyContent: "center" }}>
            <a class="fs-btn primary sm" href=${data.demoPublicUrl} target="_blank" rel="noopener noreferrer"><${Icon} n="globe" s=${14}/> Yeni Sekmede Aç</a>
            <button type="button" class="fs-btn sm" onClick=${() => {
              navigator.clipboard?.writeText(data.demoPublicUrl).then(() => toast("Canlı demo bağlantısı kopyalandı"));
            }}><${Icon} n="copy" s=${14}/> Bağlantıyı Kopyala</button>
          </div>
        </div>`}
      </dialog>`;
    }

    // Native <dialog> 10 Hazır İş Akışı Galerisi (Kafe/Restoran + Sanayi/B2B)
    function TemplateGalleryDialog({ open, templates, activeId, busy, onSelect, onClose }) {
      const ref = useRef(null);
      useNativeModalDialog(ref, open, onClose);
      const list = Array.isArray(templates) ? templates : [];
      const groups = [
        ["kafe-restoran", "Kafe & Restoran (5 Akış)"],
        ["sanayi", "Sanayi & B2B (5 Akış)"],
      ];
      return html`<dialog ref=${ref} class="fs-modal is-gallery-dialog" closedby="any" aria-labelledby="fs-gallery-title">
        <div class="fs-sheet-handle" aria-hidden="true"><span></span></div>
        <div class="fs-modal-head">
          <div>
            <h1 id="fs-gallery-title">10 Hazır Çevrimdışı İş Akışı Galerisi</h1>
            <small style=${{ color: "var(--muted)" }}>Tüm şablonlar 0 ₺ ek maliyetle mevcut müşteri taslağına uygulanır ve çevrimdışı açılır.</small>
          </div>
          <form method="dialog">
            <button type="submit" class="fs-btn sm" autofocus aria-label="Şablon galerisini kapat"><${Icon} n="x" s=${14}/> Kapat</button>
          </form>
        </div>
        <div class="fs-gallery-body">
          ${groups.map(([cat, heading]) => {
            const items = list.filter((t) => t.category === cat);
            if (!items.length) return null;
            return html`<div key=${cat} class="fs-gallery-section">
              <div class="fs-gallery-heading">${heading}</div>
              <div class="fs-gallery-grid">
                ${items.map((t) => html`<article key=${t.id} class=${"fs-gallery-card" + (activeId === t.id ? " on" : "")}>
                  <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                    <b>${t.title}</b>
                    <span class="fs-badge ok">0 ₺ · ${t.estimatedMinutes || 25} dk</span>
                  </div>
                  <p style=${{ margin: 0, fontSize: "13px", color: "var(--muted)", lineHeight: 1.45 }}>${t.summary || t.defaultScope}</p>
                  <div class="fs-actions" style=${{ marginTop: "auto", justifyContent: "space-between" }}>
                    <span class="fs-badge">${t.targetKind === "app" ? "Uygulama" : "Web Sitesi"}</span>
                    <button type="button" class=${"fs-btn sm " + (activeId === t.id ? "success" : "primary")} disabled=${busy === "dot"} onClick=${() => onSelect(t.id)}>
                      ${activeId === t.id ? "Yeniden Uygula" : "Bu Şablonu Uygula"}
                    </button>
                  </div>
                </article>`)}
              </div>
            </div>`;
          })}
        </div>
      </dialog>`;
    }

    // Native <dialog> Tasarım Stüdyosu Merkezi: Premium Vitrinler, 8 Sektör Katmanı, URL Stil Klonu, Görselden Üret, Keşfet İçe Aktar
    function DesignStudioHubDialog({
      open, tab, onTabChange, me, deal, busy,
      discoverApps, discoverCats, discoverLoading, onSearchDiscover,
      onApplyShowcase, onImportDiscover, onGenerateImage, onGenerateUrl,
      lastUrlRef, onClose,
    }) {
      const ref = useRef(null);
      useNativeModalDialog(ref, open, onClose);
      const tabIds = ["premium", "sektor", "url", "gorsel", "kesfet"];
      const showcases = me?.premiumShowcases || [];
      const playbooks = me?.sectorPlaybooks || [];
      const principles = me?.designPrinciples || [];
      const [selectedSectorId, setSelectedSectorId] = useState(playbooks[0]?.id || "oto-sanayi");
      const [urlInput, setUrlInput] = useState("");
      const [urlNote, setUrlNote] = useState("");
      const [imgDataUrl, setImgDataUrl] = useState("");
      const [imgFileName, setImgFileName] = useState("");
      const [imgNote, setImgNote] = useState("");
      const [imgErr, setImgErr] = useState("");
      const [discQ, setDiscQ] = useState("");
      const [discCat, setDiscCat] = useState("");

      useEffect(() => {
        if (open && tab === "kesfet") onSearchDiscover(discQ, discCat);
      }, [open, tab]);

      const activePlaybook = playbooks.find((s) => s.id === selectedSectorId) || playbooks[0] || null;
      const featuredShowcase = showcases.find((s) => s.featured) || showcases[0] || null;
      const otherShowcases = showcases.filter((s) => s.id !== featuredShowcase?.id);

      const handleTabKeyDown = (e) => {
        const curIdx = tabIds.indexOf(tab);
        if (curIdx < 0) return;
        let nextIdx = -1;
        if (e.key === "ArrowRight") nextIdx = (curIdx + 1) % tabIds.length;
        else if (e.key === "ArrowLeft") nextIdx = (curIdx - 1 + tabIds.length) % tabIds.length;
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = tabIds.length - 1;
        if (nextIdx >= 0) {
          e.preventDefault();
          const nextId = tabIds[nextIdx];
          onTabChange(nextId);
          const btn = ref.current?.querySelector(`#fs-hub-tab-${nextId}`);
          try { btn?.focus(); btn?.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch {}
        }
      };

      const handleImagePick = (e) => {
        const file = e.target.files?.[0];
        setImgErr("");
        if (!file) return;
        if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
          setImgErr("Yalnızca PNG, JPG veya WebP görsel dosyaları desteklenir.");
          return;
        }
        if (file.size > 4 * 1024 * 1024) {
          setImgErr("Görsel boyutu 4 MB sınırını aşıyor. Daha küçük bir görsel seçin.");
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          setImgDataUrl(String(reader.result || ""));
          setImgFileName(file.name || "referans-gorsel.png");
        };
        reader.onerror = () => setImgErr("Görsel okunamadı, lütfen tekrar deneyin.");
        reader.readAsDataURL(file);
      };

      return html`<dialog ref=${ref} class="fs-modal is-hub-dialog" closedby="any" aria-labelledby="fs-hub-title">
        <div class="fs-sheet-handle" aria-hidden="true"><span></span></div>
        <div class="fs-modal-head">
          <div>
            <h1 id="fs-hub-title">Saha Tasarım & Kaynak Stüdyosu</h1>
            <small style=${{ color: "var(--muted)" }}>${deal ? `${deal.customerName} taslağına 1 tıkla premium vitrin, sektör şablonu, Keşfet uygulaması, görsel veya web sitesi stili uygula.` : "Önce bir müşteri görüşmesi açın."}</small>
          </div>
          <form method="dialog">
            <button type="submit" class="fs-btn sm" autofocus aria-label="Tasarım stüdyosunu kapat"><${Icon} n="x" s=${14}/> Kapat</button>
          </form>
        </div>

        <div class="fs-hub-tabs-wrap">
          <div class="fs-tabs" role="tablist" aria-label="Tasarım kaynak sekmeleri" onKeyDown=${handleTabKeyDown}>
            ${[
              ["premium", `Premium Vitrinler (${showcases.length})`],
              ["sektor", `Sektör Katmanları (${playbooks.length})`],
              ["url", "Siteden Stil Klonla (URL)"],
              ["gorsel", "Görselden Üret"],
              ["kesfet", "Keşfet’ten İçeri Al"],
            ].map(([id, label]) => html`<button type="button" key=${id} id=${"fs-hub-tab-" + id} role="tab"
              aria-selected=${tab === id} tabIndex=${tab === id ? 0 : -1}
              class=${"fs-tab" + (tab === id ? " on" : "")}
              onClick=${(ev) => { onTabChange(id); try { ev.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch {} }}>${label}</button>`)}
          </div>
        </div>

        <div class="fs-hub-body">
          ${tab === "premium" && html`<div role="tabpanel" aria-labelledby="fs-hub-tab-premium" class="fs-hub-pane">
            ${featuredShowcase && html`<article class="fs-hub-hero" style=${{ borderColor: featuredShowcase.accentColor }}>
              <div class="fs-hub-hero-head">
                <div>
                  <div class="fs-actions" style=${{ gap: "6px", marginBottom: "6px" }}>
                    <span class="fs-badge warn">${featuredShowcase.badge || "Öne Çıkan"}</span>
                    <span class="fs-badge ok">0 ₺ · Çevrimdışı Hazır</span>
                    <span class="fs-badge">${featuredShowcase.styleFamily}</span>
                  </div>
                  <h2 style=${{ margin: 0, fontSize: "18px" }}>${featuredShowcase.title}</h2>
                  <p style=${{ margin: "6px 0 0", fontSize: "13.5px", color: "var(--muted)", lineHeight: 1.5 }}>${featuredShowcase.summary}</p>
                </div>
                <button type="button" class="fs-btn primary" disabled=${!deal || busy === "dot"} onClick=${() => onApplyShowcase(featuredShowcase.id)}>
                  <${Icon} n="sparkles" s=${15}/> ${busy === "dot" ? "Yükleniyor…" : "Oto Parça AI Demosunu Aç"}
                </button>
              </div>
              <div class="fs-chip-row">
                ${(featuredShowcase.highlights || []).map((h, i) => html`<span key=${i} class="fs-badge info">${h}</span>`)}
              </div>
            </article>`}

            <div class="fs-gallery-grid">
              ${otherShowcases.map((s) => html`<article key=${s.id} class=${"fs-gallery-card" + (deal?.templateId === s.id ? " on" : "")}>
                <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <div style=${{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
                    <span class="fs-swatch" style=${{ background: s.accentColor }} aria-hidden="true"></span>
                    <b>${s.title}</b>
                  </div>
                  <span class="fs-badge ok">0 ₺</span>
                </div>
                <small style=${{ color: "var(--muted)", fontWeight: 600 }}>${s.sectorLabel} · ${s.styleFamily}</small>
                <p style=${{ margin: 0, fontSize: "13px", color: "var(--muted)", lineHeight: 1.45 }}>${s.summary}</p>
                <div class="fs-chip-row">
                  ${(s.highlights || []).slice(0, 3).map((h, i) => html`<span key=${i} class="fs-badge">${h}</span>`)}
                </div>
                <div class="fs-actions" style=${{ marginTop: "auto", justifyContent: "space-between" }}>
                  <span class="fs-badge">${s.estimatedMinutes || 25} dk sunum</span>
                  <button type="button" class="fs-btn primary sm" disabled=${!deal || busy === "dot"} onClick=${() => onApplyShowcase(s.id)}>Örneği Uygula</button>
                </div>
              </article>`)}
            </div>

            ${principles.length > 0 && html`<details class="fs-details">
              <summary><b>GitHub & Ajans Seviyesi Premium Tasarım İlkeleri (${principles.length})</b> — Oti AI bu rehberle üretir</summary>
              <div class="fs-gallery-grid" style=${{ marginTop: "12px" }}>
                ${principles.map((p) => html`<div key=${p.id} class="fs-subcard">
                  <b>${p.title}</b>
                  <p style=${{ margin: 0, fontSize: "12.5px", color: "var(--muted)", lineHeight: 1.45 }}>${p.summary}</p>
                  <small style=${{ color: "#0f4c81", fontWeight: 600 }}>✓ ${p.githubRef}</small>
                </div>`)}
              </div>
            </details>`}
          </div>`}

          ${tab === "sektor" && html`<div role="tabpanel" aria-labelledby="fs-hub-tab-sektor" class="fs-hub-pane">
            <div class="fs-chip-row" role="group" aria-label="Sektör seçin">
              ${playbooks.map((sec) => html`<button type="button" key=${sec.id}
                class=${"fs-tpl-chip" + (activePlaybook?.id === sec.id ? " on" : "")}
                aria-pressed=${activePlaybook?.id === sec.id}
                onClick=${() => setSelectedSectorId(sec.id)}>${sec.id === "oto-sanayi" ? "★ " : ""}${sec.name}</button>`)}
            </div>

            ${activePlaybook && html`<div class="fs-subcard" style=${{ gap: "14px" }}>
              <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
                <div>
                  <div class="fs-actions" style=${{ gap: "6px", marginBottom: "4px" }}>
                    <h2 style=${{ margin: 0, fontSize: "17px" }}>${activePlaybook.name}</h2>
                    ${activePlaybook.badge && html`<span class="fs-badge warn">${activePlaybook.badge}</span>`}
                  </div>
                  <p style=${{ margin: 0, fontSize: "13.5px", color: "var(--muted)" }}>${activePlaybook.summary}</p>
                </div>
                <div class="fs-actions">
                  ${activePlaybook.showcaseId && html`<button type="button" class="fs-btn primary sm" disabled=${!deal || busy === "dot"} onClick=${() => onApplyShowcase(activePlaybook.showcaseId)}>
                    <${Icon} n="sparkles" s=${14}/> Premium Örneği Uygula
                  </button>`}
                </div>
              </div>

              <div>
                <div class="fs-gallery-heading" style=${{ marginBottom: "8px" }}>Uygulama Kullanım Katmanları (${(activePlaybook.layers || []).length} Katman)</div>
                <div class="fs-grid2">
                  ${(activePlaybook.layers || []).map((l) => html`<div key=${l.name} class="fs-panel" style=${{ padding: "12px 14px", gap: "6px" }}>
                    <b>${l.name}</b>
                    <p style=${{ margin: 0, fontSize: "13px", color: "var(--muted)", lineHeight: 1.45 }}>${l.detail}</p>
                  </div>`)}
                </div>
              </div>

              <div class="fs-grid2">
                <div class="fs-panel" style=${{ padding: "12px 14px", gap: "6px" }}>
                  <b>Sahadaki Temel İhtiyaçlar</b>
                  <ul class="fs-obs-list">${(activePlaybook.painPoints || []).map((pt, i) => html`<li key=${i}>${pt}</li>`)}</ul>
                </div>
                <div class="fs-panel" style=${{ padding: "12px 14px", gap: "6px" }}>
                  <b>Görüşmede Sorulacak Altın Sorular</b>
                  <ul class="fs-obs-list">${(activePlaybook.discoveryQuestions || []).map((dq, i) => html`<li key=${i}>${dq}</li>`)}</ul>
                </div>
              </div>
            </div>`}
          </div>`}

          ${tab === "url" && html`<div role="tabpanel" aria-labelledby="fs-hub-tab-url" class="fs-hub-pane">
            <div class="fs-banner info">
              <span>Herhangi bir web sitesinin adresini yazın: Gitmapp sitenin gerçek <b>HEX renk paletini, yazı tiplerini, bölüm yapısını ve işlevlerini</b> güvenli analizle çıkarıp <b>${deal?.customerName || "müşteriniz"}</b> için birebir uyarlar.</span>
            </div>
            <form class="fs-subcard" onSubmit=${async (e) => {
              e.preventDefault();
              if (!urlInput.trim()) return;
              await onGenerateUrl({ url: urlInput.trim(), instruction: urlNote.trim() });
            }}>
              <div class="fs-field">
                <label for="fs-url-ref">Referans Web Sitesi Adresi *</label>
                <input id="fs-url-ref" class="fs-input" required value=${urlInput} onInput=${(e) => setUrlInput(e.target.value)} placeholder="Örn. ornekfirma.com veya https://marka.com.tr"/>
              </div>
              <div class="fs-field">
                <label for="fs-url-note">Müşteriye Özel Uyarlama Notu (İsteğe bağlı)</label>
                <textarea id="fs-url-note" class="fs-textarea" value=${urlNote} onInput=${(e) => setUrlNote(e.target.value)} placeholder="Örn. Aynı renk ve ferah düzeni koru, bizim oto yedek parça kataloğumuzu ve WhatsApp teklif butonunu yerleştir…"></textarea>
              </div>
              <div class="fs-actions" style=${{ justifyContent: "space-between" }}>
                <small style=${{ color: "var(--muted)" }}>SSRF korumalıdır; yerel ağ adresleri engellenir, telifli metin kopyalanmaz.</small>
                <button type="submit" class="fs-btn primary" disabled=${!deal || busy === "dot" || !urlInput.trim()}>
                  <${Icon} n="globe" s=${15}/> ${busy === "dot" ? "Site Analiz Ediliyor…" : "Siteyi Analiz Et ve Uyarla"}
                </button>
              </div>
            </form>

            ${lastUrlRef && html`<div class="fs-subcard">
              <b>Son Analiz Edilen Site: ${lastUrlRef.title || lastUrlRef.url}</b>
              <small style=${{ color: "var(--muted)" }}>${lastUrlRef.url}</small>
              ${lastUrlRef.palette?.length > 0 && html`<div class="fs-chip-row">
                <small style=${{ fontWeight: 700 }}>Çıkarılan Renkler:</small>
                ${lastUrlRef.palette.map((hex) => html`<span key=${hex} class="fs-badge"><span class="fs-swatch" style=${{ background: hex }} aria-hidden="true"></span>${hex}</span>`)}
              </div>`}
              ${lastUrlRef.fonts?.length > 0 && html`<div class="fs-chip-row">
                <small style=${{ fontWeight: 700 }}>Yazı Tipleri:</small>
                ${lastUrlRef.fonts.map((f) => html`<span key=${f} class="fs-badge info">${f}</span>`)}
              </div>`}
              ${lastUrlRef.sections?.length > 0 && html`<div class="fs-chip-row">
                <small style=${{ fontWeight: 700 }}>Bölümler:</small>
                ${lastUrlRef.sections.slice(0, 6).map((s, i) => html`<span key=${i} class="fs-badge">${s}</span>`)}
              </div>`}
            </div>`}
          </div>`}

          ${tab === "gorsel" && html`<div role="tabpanel" aria-labelledby="fs-hub-tab-gorsel" class="fs-hub-pane">
            <div class="fs-banner info">
              <span>Müşterinin beğendiği bir uygulama ekran görüntüsü, basılı katalog veya mağaza vitrin fotoğrafını yükleyin; Oti aynı renk, düzen ve görsel dille çalışan canlı uygulama üretsin.</span>
            </div>
            <form class="fs-subcard" onSubmit=${async (e) => {
              e.preventDefault();
              if (!imgDataUrl) return;
              const ok = await onGenerateImage({ imageDataUrl: imgDataUrl, fileName: imgFileName, instruction: imgNote.trim() });
              if (ok) { setImgNote(""); }
            }}>
              <label class="fs-dropzone">
                <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Referans görsel dosyası seçin" onChange=${handleImagePick}/>
                ${imgDataUrl
                  ? html`<div class="fs-dropzone-preview">
                      <img src=${imgDataUrl} alt="Yüklenen referans görsel önizlemesi"/>
                      <div><b>${imgFileName}</b><br/><small style=${{ color: "var(--muted)" }}>Değiştirmek için dokunun · PNG/JPG/WebP (en fazla 4 MB)</small></div>
                    </div>`
                  : html`<div><b>Referans Görsel Seçin veya Fotoğraf Çekin</b><br/><small style=${{ color: "var(--muted)" }}>PNG, JPG veya WebP · En fazla 4 MB</small></div>`}
              </label>
              ${imgErr && html`<div class="fs-banner err" role="alert">${imgErr}</div>`}
              <div class="fs-field">
                <label for="fs-img-note">Görsel Üzerinden Uyarlama Notu (İsteğe bağlı)</label>
                <textarea id="fs-img-note" class="fs-textarea" value=${imgNote} onInput=${(e) => setImgNote(e.target.value)} placeholder="Örn. Bu ekran görüntüsündeki koyu lacivert tonları ve kart düzenini koru, arama kutusu ve teklif sepeti ekle…"></textarea>
              </div>
              <div class="fs-actions" style=${{ justifyContent: "flex-end" }}>
                <button type="submit" class="fs-btn primary" disabled=${!deal || busy === "dot" || !imgDataUrl}>
                  <${Icon} n="sparkles" s=${15}/> ${busy === "dot" ? "Görsel Analiz Ediliyor…" : "Görselden Canlı Uygulama Üret"}
                </button>
              </div>
            </form>
          </div>`}

          ${tab === "kesfet" && html`<div role="tabpanel" aria-labelledby="fs-hub-tab-kesfet" class="fs-hub-pane">
            <div class="fs-today-toolbar">
              <input class="fs-input" style=${{ maxWidth: "340px" }} aria-label="Keşfet uygulamalarında ara" value=${discQ}
                onInput=${(e) => { setDiscQ(e.target.value); onSearchDiscover(e.target.value, discCat); }}
                placeholder="Keşfet uygulamasında ara (ör. oto, kafe, randevu)…"/>
              <div class="fs-chip-row">
                <button type="button" class=${"fs-tpl-chip" + (!discCat ? " on" : "")} onClick=${() => { setDiscCat(""); onSearchDiscover(discQ, ""); }}>Tümü</button>
                ${(discoverCats || []).slice(0, 8).map((c) => html`<button type="button" key=${c}
                  class=${"fs-tpl-chip" + (discCat === c ? " on" : "")}
                  onClick=${() => { setDiscCat(c); onSearchDiscover(discQ, c); }}>${c}</button>`)}
              </div>
            </div>

            ${discoverLoading ? html`<div class="fs-banner info">Keşfet uygulamaları yükleniyor…</div>`
              : (discoverApps || []).length ? html`<div class="fs-gallery-grid">
                ${discoverApps.map((app) => html`<article key=${app.id} class="fs-gallery-card">
                  <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                    <div style=${{ display: "inline-flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                      <span class="fs-swatch" style=${{ background: app.color }} aria-hidden="true"></span>
                      <b style=${{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>${app.emoji} ${app.title}</b>
                    </div>
                    <span class=${"fs-badge " + (app.isOwn ? "info" : "ok")}>${app.isOwn ? "Benim" : "Keşfet"}</span>
                  </div>
                  <p style=${{ margin: 0, fontSize: "13px", color: "var(--muted)", lineHeight: 1.45 }}>${app.description || "Gitmapp Keşfet üzerinde yayınlanan etkileşimli uygulama."}</p>
                  <div class="fs-actions" style=${{ marginTop: "auto", justifyContent: "space-between" }}>
                    <span class="fs-badge">${app.category} · ${app.downloads || 0} indirme</span>
                    <button type="button" class="fs-btn primary sm" disabled=${!deal || busy === "dot"} onClick=${() => onImportDiscover(app.id)}>
                      Taslağa İçeri Al (0 ₺)
                    </button>
                  </div>
                </article>`)}
              </div>`
              : html`<div class="fs-banner">
                <span>Aramaya uyan herkese açık Keşfet uygulaması bulunamadı. Yukarıdaki <b>Premium Vitrinler (6)</b> sekmesinden hemen ajans kalitesinde örnek seçebilirsin.</span>
                <button type="button" class="fs-btn sm primary" onClick=${() => onTabChange("premium")}>Premium Vitrinlere Git</button>
              </div>`}
          </div>`}
        </div>
      </dialog>`;
    }

    // Native <dialog> Yeni Müşteri Görüşmesi Modalı (Başlangıç demosu otomatik)
    function NewDealDialog({ open, me, busy, onCreate, onClose }) {
      const ref = useRef(null);
      useNativeModalDialog(ref, open, onClose);
      const templates = me?.templates || [];
      const showcases = me?.premiumShowcases || [];
      const [sector, setSector] = useState(me?.sectors?.[0]?.id || "restoran");
      const [templateId, setTemplateId] = useState(templates[0]?.id || "kafe-qr-menu");

      const handleSectorChange = (nextSec) => {
        setSector(nextSec);
        if (/sanayi|imalat|otomotiv|makine|lojistik|yedek/i.test(nextSec)) {
          const oto = showcases.find((s) => s.id === "premium-oto-parca-ai") || templates.find((t) => t.category === "sanayi");
          if (oto) setTemplateId(oto.id);
        } else {
          const match = templates.find((t) => t.category === "kafe-restoran");
          if (match) setTemplateId(match.id);
        }
      };

      return html`<dialog ref=${ref} class="fs-modal is-form-dialog" closedby="any" aria-labelledby="fs-new-deal-title">
        <div class="fs-sheet-handle" aria-hidden="true"><span></span></div>
        <div class="fs-modal-head">
          <div>
            <h1 id="fs-new-deal-title">Yeni Müşteri Görüşmesi Başlat</h1>
            <small style=${{ color: "var(--muted)" }}>İşletme bilgilerini girin; ilk etkileşimli demo hemen tuvalde açılsın.</small>
          </div>
          <form method="dialog">
            <button type="submit" class="fs-btn sm" aria-label="Yeni müşteri penceresini kapat"><${Icon} n="x" s=${14}/> Kapat</button>
          </form>
        </div>
        <form class="fs-dialog-form" onSubmit=${onCreate}>
          <div class="fs-grid3">
            <div class="fs-field"><label for="fs-cname">İşletme / Marka Adı *</label><input id="fs-cname" class="fs-input" name="customerName" required placeholder="Örn. Ada Kahve veya Oto Parça B2B"/></div>
            <div class="fs-field"><label for="fs-contact">Yetkili Ad Soyad</label><input id="fs-contact" class="fs-input" name="contactName" placeholder="Örn. Ece Demir"/></div>
            <div class="fs-field"><label for="fs-phone">Telefon</label><input id="fs-phone" class="fs-input" name="phone" placeholder="05XX XXX XX XX"/></div>
            <div class="fs-field"><label for="fs-email">E-posta</label><input id="fs-email" class="fs-input" type="email" name="email" placeholder="info@isletme.com"/></div>
            <div class="fs-field"><label for="fs-sec">Sektör</label><select id="fs-sec" class="fs-select" name="sector" value=${sector} onChange=${(e) => handleSectorChange(e.target.value)}>${(me?.sectors || []).map((s) => html`<option key=${s.id} value=${s.id}>${s.ad}</option>`)}</select></div>
            <div class="fs-field"><label for="fs-tpl">Başlangıç Şablonu / Premium Vitrin</label><select id="fs-tpl" class="fs-select" name="templateId" value=${templateId} onChange=${(e) => setTemplateId(e.target.value)}>
              ${showcases.length > 0 && html`<optgroup label="Premium Vitrinler (${showcases.length})">${showcases.map((s) => html`<option key=${s.id} value=${s.id}>★ ${s.title}</option>`)}</optgroup>`}
              <optgroup label="10 Hazır İş Akışı">${templates.map((t) => html`<option key=${t.id} value=${t.id}>${t.categoryLabel} · ${t.title}</option>`)}</optgroup>
            </select></div>
            <div class="fs-field"><label for="fs-kind">Hedef Çözüm</label><select id="fs-kind" class="fs-select" name="targetKind">${Object.entries(me?.targetKinds || {}).map(([k, v]) => html`<option key=${k} value=${k}>${v}</option>`)}</select></div>
            <div class="fs-field"><label for="fs-pack">Başlangıç Paketi</label><select id="fs-pack" class="fs-select" name="packageId">${(me?.packs || []).map((p) => html`<option key=${p.id} value=${p.id}>${p.title} · ${tl(p.price)} + KDV</option>`)}</select></div>
            <div class="fs-field"><label for="fs-color">Marka Rengi</label><input id="fs-color" class="fs-input" type="color" name="brandColors" defaultValue="#0f4c81"/></div>
          </div>
          <div class="fs-field"><label for="fs-brief">Müşteri İstekleri</label><textarea id="fs-brief" class="fs-textarea" name="brief" placeholder="Örn. Dijital QR menü veya yapay zekâ destekli oto yedek parça arama portalı…"></textarea></div>
          <label class="fs-check-row">
            <input type="checkbox" name="autoDemo" value="1" defaultChecked=${true}/>
            <span><b>Başlangıç demosunu hemen oluştur (0 ₺)</b> — Görüşme açılır açılmaz boş tuval yerine hazır demo görünsün.</span>
          </label>
          <div class="fs-actions" style=${{ justifyContent: "flex-end" }}>
            <button type="button" class="fs-btn" onClick=${onClose}>Vazgeç</button>
            <button type="submit" class="fs-btn primary" disabled=${busy === "new"}><${Icon} n="sparkles" s=${15}/> Görüşmeyi Başlat ve Canlı Stüdyoya Geç</button>
          </div>
        </form>
      </dialog>`;
    }

    // ==================== 1) SAHA TEMSİLCİSİ ÖZEL TAM-EKRAN STÜDYOSU (#saha) ====================
    function FieldSalesWorkspace({ auth, openAuth, go, onBack }) {
      const [me, setMe] = useState(null);
      const [deals, setDeals] = useState([]);
      const [deal, setDeal] = useState(null);
      const [todayData, setTodayData] = useState(null);
      const [prospectData, setProspectData] = useState(null);
      const [offlineTemplates, setOfflineTemplates] = useState(() => loadLocal(OFFLINE_TPL_KEY, []));
      const queueKey = offlineQueueKey(auth?.user?.id);
      const [offlineQueue, setOfflineQueue] = useState(() => {
        try { return readOfflineQueue(queueKey); } catch { return []; }
      });
      useEffect(() => {
        try { setOfflineQueue(readOfflineQueue(queueKey)); } catch { setOfflineQueue([]); }
      }, [queueKey]);
      const [hasLegacyQueue] = useState(() => Boolean(loadLocal(LEGACY_OFFLINE_QUEUE_KEY, [])?.length));
      const syncRunRef = useRef(null);
      const recheckOfflineRef = useRef(false);
      const [offlineRetry, setOfflineRetry] = useState(0);
      const [offlineSyncing, setOfflineSyncing] = useState(false);
      const [offlineSyncFailed, setOfflineSyncFailed] = useState(false);
      const acknowledgedRef = useRef(new Set());
      const [offlinePreview, setOfflinePreview] = useState(null);

      // workspaceView: bugun | bulucu | gorusme | ekip-merkez
      const [workspaceView, setWorkspaceView] = useState("gorusme");
      // step: 1 Görüşme Kartı | 2 Canlı Stüdyo & Demo | 3 Teklif & Takip | 4 Teslimat | 5 Fatura & Bakiye
      const [step, setStep] = useState(2);
      const [customerMode, setCustomerMode] = useState(false);
      const [customerTab, setCustomerTab] = useState("demo"); // demo | quote
      const [dockOpen, setDockOpen] = useState(true);
      const [mobileStudioPane, setMobileStudioPane] = useState("chat"); // chat | preview
      const [moreMenuOpen, setMoreMenuOpen] = useState(false);
      const moreMenuRef = useRef(null);
      const [plusMenuOpen, setPlusMenuOpen] = useState(false);
      const plusMenuRef = useRef(null);
      const [tplDrawerOpen, setTplDrawerOpen] = useState(false);
      const [hubOpen, setHubOpen] = useState(false);
      const [hubTab, setHubTab] = useState("premium");
      const [discoverApps, setDiscoverApps] = useState([]);
      const [discoverCats, setDiscoverCats] = useState([]);
      const [discoverLoading, setDiscoverLoading] = useState(false);
      const [lastUrlRef, setLastUrlRef] = useState(null);
      const [device, setDevice] = useState("desktop");
      const [newOpen, setNewOpen] = useState(false);
      const [addProspectOpen, setAddProspectOpen] = useState(false);
      const [expandPreview, setExpandPreview] = useState(false);
      const [shareQrData, setShareQrData] = useState(null);

      // Görüşme durumu: idle | processing | ready | disconnected | failed
      const [sessionStatus, setSessionStatus] = useState("idle");
      const [sessionErr, setSessionErr] = useState("");
      const [progressStage, setProgressStage] = useState("");
      const [simOffline, setSimOffline] = useState(false);
      const [isOnline, setIsOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine !== false);
      const [dotInput, setDotInput] = useState("");
      const [manualNoteInput, setManualNoteInput] = useState("");
      const [busy, setBusy] = useState("");
      const [err, setErr] = useState("");
      const [shownQr, setActiveQr] = useState(null);
      const [syncState, setSyncState] = useState("Hazır");
      const [budgetPrompt, setBudgetPrompt] = useState(false);
      const [exceptionReason, setExceptionReason] = useState("");

      // OpenAI Realtime canlı ses, mevcut saha görüşmesi kapsamında.
      const [listening, setListening] = useState(false);
      const [liveVoiceMode, setLiveVoiceMode] = useState("idle"); // idle | connecting | live | dictation
      const [liveVoiceMuted, setLiveVoiceMuted] = useState(false);
      const [liveLevel, setLiveLevel] = useState(0);
      const [liveTranscript, setLiveTranscript] = useState("");
      const liveSessionRef = useRef(null);
      const speechRecRef = useRef(null);
      const feedEndRef = useRef(null);
      const dealRef = useRef(null);
      dealRef.current = deal;

      // Bugün & Bulucu filtreleri
      const [todaySearch, setTodaySearch] = useState("");
      const [todayStage, setTodayStage] = useState("all");
      const [regionFilter, setRegionFilter] = useState("");
      const [catFilter, setCatFilter] = useState("");
      const [prospectSearch, setProspectSearch] = useState("");
      const [geoCoords, setGeoCoords] = useState(null);
      const [geoStatus, setGeoStatus] = useState("Konum kapalı · manuel bölge seçimi etkin");

      const lastEventRef = useRef(0);
      const effectiveOffline = simOffline || !isOnline;

      // Yeni mesaj eklendiğinde sohbet akışını yumuşakça en alta kaydır
      useEffect(() => {
        try { feedEndRef.current?.scrollIntoView({ block: "end", behavior: "auto" }); } catch {}
      }, [deal?.id, deal?.messages?.length]);

      // Üretim sırasında aşamalı ilerleme mesajları
      useEffect(() => {
        if (busy !== "dot") { setProgressStage(""); return; }
        const stages = [
          "Müşteri isteği analiz ediliyor…",
          "Canlı web/uygulama arayüzü ve etkileşimler kodlanıyor…",
          "Önizleme aynı taslak üzerinde güncelleniyor…",
        ];
        let idx = 0;
        setProgressStage(stages[0]);
        const id = setInterval(() => {
          idx = Math.min(stages.length - 1, idx + 1);
          setProgressStage(stages[idx]);
        }, 2800);
        return () => clearInterval(id);
      }, [busy]);

      useEffect(() => {
        const onOn = () => { setIsOnline(true); setSyncState("Bağlantı geri geldi"); };
        const onOff = () => { setIsOnline(false); setSessionStatus("disconnected"); setSyncState("Bağlantı kesildi · Çevrimdışı demo hazır"); };
        window.addEventListener("online", onOn);
        window.addEventListener("offline", onOff);
        return () => { window.removeEventListener("online", onOn); window.removeEventListener("offline", onOff); };
      }, []);

      const mergeDeal = (incoming) => {
        if (!incoming) return;
        setDeal((prev) => {
          const merged = incoming.demoHtmlUnchanged && prev && prev.id === incoming.id
            ? { ...incoming, demoHtml: prev.demoHtml }
            : incoming;
          cacheOfflineDeal(merged);
          return merged;
        });
      };

      const cacheOfflineDeal = (d) => {
        if (d?.id && d?.demoHtml) saveLocal(OFFLINE_DEAL_PREFIX + d.id, { id: d.id, title: d.demoTitle, version: d.demoVersion, html: d.demoHtml, savedAt: new Date().toISOString() });
      };

      const enqueueOffline = (item) => {
        const result = storeOfflineAction(queueKey, item);
        if (!Array.isArray(result)) { toast(result); return false; }
        setOfflineQueue(result);
        return true;
      };

      useEffect(() => {
        if (effectiveOffline) { setOfflineSyncing(false); return; }
        let storedLen = offlineQueue.length;
        if (!storedLen && queueKey) {
          try { storedLen = readOfflineQueue(queueKey).length; } catch {}
        }
        if (!me || !queueKey || !storedLen) return;
        let cancelled = false;
        const previousRun = syncRunRef.current;
        const run = async () => {
          await previousRun;
          if (cancelled) return;
          let flushed = 0;
          let pending;
          const recheck = recheckOfflineRef.current;
          recheckOfflineRef.current = false;
          setOfflineSyncing(true);
          setOfflineSyncFailed(false);
          const saveQueue = (entries) => {
            localStorage.setItem(queueKey, JSON.stringify(entries));
            pending = entries;
            if (!cancelled) setOfflineQueue(entries);
          };
          try {
            pending = readOfflineQueue(queueKey);
            await replayOfflineActions(pending, {
              recheck,
              cancelled: () => cancelled,
              submit: async (item) => {
                if (acknowledgedRef.current.has(item.id)) return;
                const path = `/api/field/deals/${encodeURIComponent(item.dealId)}`;
                let result;
                if (item.kind === "note") {
                  result = await api("POST", path + "/notes", { text: item.text, visibility: "shared", offlineActionId: item.id });
                } else if (item.kind === "dot" && item.request) {
                  result = await api("POST", path + "/dot", { ...item.request, offlineActionId: item.id });
                } else {
                  throw Object.assign(new Error("Kayıt okunamadı"), { status: 422 });
                }
                acknowledgedRef.current.add(item.id);
                if (!cancelled && dealRef.current?.id === item.dealId) {
                  mergeDeal(result.deal);
                  if (item.kind === "dot") setOfflinePreview((current) => current?.id === item.dealId ? null : current);
                }
              },
              accept: (item) => {
                saveQueue(readOfflineQueue(queueKey).filter((saved) => saved.id !== item.id));
                acknowledgedRef.current.delete(item.id);
                flushed++;
              },
              markForReview: (item) => {
                saveQueue(readOfflineQueue(queueKey).map((saved) => saved.id === item.id
                  ? { ...saved, needsReview: true } : saved));
              },
            });
          } catch {
            if (!cancelled) setOfflineSyncFailed(true);
          } finally {
            if (!cancelled) setOfflineSyncing(false);
          }
          if (!cancelled && flushed > 0) toast(`Çevrimdışı kuyruktan ${flushed} kayıt sunucuya eşitlendi${pending?.length ? `; ${pending.length} kayıt bekliyor` : ""}`);
        };
        syncRunRef.current = run();
        return () => { cancelled = true; };
      }, [me, queueKey, effectiveOffline, offlineRetry]);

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
            mergeDeal(det.deal);
            setSessionStatus(det.deal.demoHtml ? "ready" : "idle");
            const openPay = det.deal.payments?.find((p) => ["pending", "notified"].includes(p.status));
            setActiveQr(openPay?.qrSvg ? openPay : null);
          }
          api("GET", "/api/field/templates").then((res) => {
            const combined = [
              ...(Array.isArray(res.templates) ? res.templates : []),
              ...(Array.isArray(res.premiumShowcases) ? res.premiumShowcases : []),
            ];
            if (combined.length) {
              setOfflineTemplates(combined);
              saveLocal(OFFLINE_TPL_KEY, combined);
            }
          }).catch(() => {});
        } catch (e) {
          setErr(e.message || "Saha oturumu yüklenemedi.");
        }
      };

      const hasFieldAccess = Boolean(auth?.user && (auth.user.admin || auth.user.fieldRep));
      useEffect(() => {
        if (hasFieldAccess) loadAll();
      }, [auth?.user?.id, hasFieldAccess]);

      useEffect(() => {
        if (me && workspaceView === "bulucu" && !prospectData) loadProspects();
        if (me && workspaceView === "bugun") loadToday();
      }, [me, workspaceView]);

      // Canlı Merkez ↔ iPad 5 sn hafif senkron döngüsü (knownDemoVersion ile bant genişliği tasarrufu)
      useEffect(() => {
        if (!me || effectiveOffline) return;
        let stop = false;
        const tick = async () => {
          try {
            const cur = dealRef.current;
            const q = `?sinceEvent=${lastEventRef.current}`
              + (cur?.id ? `&deal=${encodeURIComponent(cur.id)}&knownDemoVersion=${cur.demoVersion || 0}` : "");
            const res = await api("GET", "/api/field/sync" + q);
            if (stop) return;
            if (res.latestEventId > lastEventRef.current) lastEventRef.current = res.latestEventId;
            if (res.deal) {
              mergeDeal(res.deal);
              if (sessionStatus === "disconnected") setSessionStatus(res.deal.hasDemo ? "ready" : "idle");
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

      const stopAllVoice = () => {
        const session = liveSessionRef.current;
        liveSessionRef.current = null;
        try { session?.close(); } catch {}
        const rec = speechRecRef.current;
        speechRecRef.current = null;
        try { rec?.stop?.(); } catch {}
        setListening(false);
        setLiveVoiceMode("idle");
        setLiveVoiceMuted(false);
        setLiveLevel(0);
        try { window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { busy: false, source: "field-sales" } })); } catch {}
      };

      useEffect(() => {
        const onStopAll = (ev) => {
          if (ev?.detail?.source === "field-sales") return;
          stopAllVoice();
        };
        const onHidden = () => { if (document.hidden) stopAllVoice(); };
        window.addEventListener("pagehide", stopAllVoice);
        document.addEventListener("visibilitychange", onHidden);
        window.addEventListener("gm:voice-stop-all", onStopAll);
        return () => {
          window.removeEventListener("pagehide", stopAllVoice);
          document.removeEventListener("visibilitychange", onHidden);
          window.removeEventListener("gm:voice-stop-all", onStopAll);
          stopAllVoice();
        };
      }, []);

      const selectDeal = async (id, openStep = 2) => {
        if (!id) return;
        stopAllVoice();
        setBusy("load");
        setOfflinePreview(null);
        setBudgetPrompt(false);
        try {
          const det = await api("GET", "/api/field/deals/" + id);
          mergeDeal(det.deal);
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
        const formEl = e.currentTarget;
        const f = Object.fromEntries(new FormData(formEl));
        f.autoDemo = Boolean(f.autoDemo);
        setBusy("new");
        try {
          const r = await api("POST", "/api/field/deals", f);
          mergeDeal(r.deal);
          setActiveQr(null);
          setDeals((prev) => [r.deal, ...prev]);
          formEl.reset();
          setNewOpen(false);
          setWorkspaceView("gorusme");
          setStep(2);
          setSessionStatus(r.deal.demoHtml ? "ready" : "idle");
          toast(r.deal.demoHtml
            ? `${r.deal.customerName} açıldı · başlangıç demosu v${r.deal.demoVersion} hazır`
            : "Yeni müşteri görüşmesi açıldı — hemen canlı demo üretebilirsiniz");
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const addCustomProspect = async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        setBusy("add-prospect");
        try {
          await api("POST", "/api/field/prospects", {
            ...f,
            ...(geoCoords ? { lat: geoCoords.lat, lng: geoCoords.lng } : {}),
          });
          setAddProspectOpen(false);
          e.currentTarget.reset();
          toast("Sahadan yeni aday işletme eklendi");
          loadProspects();
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const claimProspectAndStart = async (prospectId, templateId) => {
        setBusy("claim-" + prospectId);
        try {
          const r = await api("POST", `/api/field/prospects/${prospectId}/claim`, { startDeal: true, templateId });
          if (r.deal) {
            mergeDeal(r.deal);
            setDeals((prev) => [r.deal, ...prev.filter((x) => x.id !== r.deal.id)]);
            setWorkspaceView("gorusme");
            setStep(2);
            setSessionStatus(r.deal.demoHtml ? "ready" : "idle");
          }
          toast("Ziyaret üstlenildi ve canlı görüşme açıldı");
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
          mergeDeal(r.deal);
          setDeals((prev) => prev.map((x) => x.id === r.deal.id ? { ...x, ...r.deal } : x));
          if (msg) toast(msg);
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const setVoiceConsent = async (status) => {
        if (!deal) return;
        if (status !== "granted") stopAllVoice();
        setBusy("consent");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/voice-consent`, {
            status,
            note: status === "granted" ? "Müşteri uygulama içi sesli görüşmeyi onayladı." : "Müşteri ses istemedi; elle not modu açık.",
          });
          mergeDeal(r.deal);
          toast(status === "granted" ? "Sesli görüşme onayı kaydedildi — canlı konuşma açık" : "Ses izni kapalı — elle not modu aktif");
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const addManualNote = async (e) => {
        e.preventDefault();
        if (!deal || !manualNoteInput.trim()) return;
        const text = manualNoteInput.trim();
        if (effectiveOffline) {
          if (offlinePreview && offlinePreview.id !== deal.id) {
            toast("Bu görüşme çevrimdışı önizleme olarak açık; not eklemek için bağlantıyı bekle.");
            return;
          }
          if (text.length < 2) { toast("Görüşme notu en az 2 karakter olmalı."); return; }
          if (!enqueueOffline({ kind: "note", dealId: deal.id, text })) return;
          setManualNoteInput("");
          toast("Çevrimdışı kuyruğa kaydedildi; bağlantı gelince sunucuya eşitlenecek");
          return;
        }
        setBusy("note");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/notes`, { text, visibility: "shared" });
          mergeDeal(r.deal);
          setManualNoteInput("");
          toast("Elle görüşme notu kaydedildi");
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const applyReadyTemplate = async (templateId, compact = false) => {
        const curDeal = dealRef.current;
        const cached = offlineTemplates.find((t) => t.id === templateId);
        if (effectiveOffline || !curDeal) {
          if (cached?.offlineHtml) {
            setOfflinePreview({ id: curDeal?.id || "offline", title: cached.title + " (Çevrimdışı Hazır Demo)", version: "Çevrimdışı", html: cached.offlineHtml });
            setSessionStatus("disconnected");
            setTplDrawerOpen(false);
            setHubOpen(false);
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
          const r = await api("POST", `/api/field/deals/${curDeal.id}/demo`, { templateId, compact, note: compact ? "Kapsam küçültülerek hazır şablona dönüldü" : "" });
          if (dealRef.current?.id !== curDeal.id) return r;
          mergeDeal(r.deal);
          setDeals((prev) => prev.map((x) => x.id === r.deal.id ? { ...x, demoVersion: r.deal.demoVersion, stage: r.deal.stage, stageLabel: r.deal.stageLabel } : x));
          setOfflinePreview(null);
          setSessionStatus("ready");
          setBudgetPrompt(false);
          setTplDrawerOpen(false);
          setHubOpen(false);
          if (typeof window !== "undefined" && window.innerWidth <= 820) setMobileStudioPane("preview");
          toast(`Canlı demo v${r.deal.demoVersion} aynı taslakta açıldı`);
        } catch (ex) {
          if (cached?.offlineHtml) {
            setOfflinePreview({ id: curDeal.id, title: cached.title + " (Çevrimdışı Yedek)", version: "Çevrimdışı", html: cached.offlineHtml });
            setSessionStatus("disconnected");
            setTplDrawerOpen(false);
            setHubOpen(false);
            if (typeof window !== "undefined" && window.innerWidth <= 820) setMobileStudioPane("preview");
            toast("Bağlantı yok · Çevrimdışı hazır demo gösteriliyor");
          } else {
            setSessionStatus("failed");
            setSessionErr(ex.message || "Demo uygulanamadı");
            toast(ex.message);
          }
        }
        finally { setBusy(""); }
      };

      const openHub = (targetTab = "premium") => {
        setHubTab(targetTab);
        setHubOpen(true);
      };

      const loadDiscover = async (qStr = "", catStr = "") => {
        setDiscoverLoading(true);
        try {
          const qs = new URLSearchParams();
          if (qStr) qs.set("q", qStr);
          if (catStr) qs.set("category", catStr);
          const r = await api("GET", "/api/field/discover" + (qs.toString() ? "?" + qs.toString() : ""));
          setDiscoverApps(r.apps || []);
          setDiscoverCats(r.categories || []);
        } catch (ex) {
          toast(ex.message || "Keşfet uygulamaları yüklenemedi");
        } finally {
          setDiscoverLoading(false);
        }
      };

      const importDiscoverApp = async (appId) => {
        const curDeal = dealRef.current;
        if (!curDeal || !appId) return;
        setBusy("dot");
        setSessionStatus("processing");
        setSessionErr("");
        try {
          const r = await api("POST", `/api/field/deals/${curDeal.id}/import-discover`, { appId });
          if (dealRef.current?.id !== curDeal.id) return;
          mergeDeal(r.deal);
          setDeals((prev) => prev.map((x) => x.id === r.deal.id ? { ...x, demoVersion: r.deal.demoVersion, stage: r.deal.stage, stageLabel: r.deal.stageLabel } : x));
          setOfflinePreview(null);
          setSessionStatus("ready");
          setHubOpen(false);
          toast(`Keşfet’ten “${r.importedApp?.title || "Uygulama"}” v${r.demoVersion} olarak içeri alındı (0 ₺)`);
        } catch (ex) {
          setSessionStatus("failed");
          setSessionErr(ex.message || "Keşfet uygulaması içeri alınamadı");
          toast(ex.message);
        } finally {
          setBusy("");
        }
      };

      const generateFromImage = async ({ imageDataUrl, fileName, instruction }) => {
        const curDeal = dealRef.current;
        if (!curDeal || !imageDataUrl) return false;
        setBusy("dot");
        setSessionStatus("processing");
        setSessionErr("");
        try {
          const r = await api("POST", `/api/field/deals/${curDeal.id}/from-image`, { imageDataUrl, fileName, instruction });
          if (dealRef.current?.id !== curDeal.id) return false;
          mergeDeal(r.deal);
          setDeals((prev) => prev.map((x) => x.id === r.deal.id ? { ...x, demoVersion: r.deal.demoVersion, stage: r.deal.stage, stageLabel: r.deal.stageLabel } : x));
          setOfflinePreview(null);
          setSessionStatus("ready");
          if (r.budgetReached) setBudgetPrompt(true);
          setHubOpen(false);
          toast(`Görselden canlı uygulama v${r.demoVersion} üretildi`);
          return true;
        } catch (ex) {
          setSessionStatus("failed");
          setSessionErr(ex.message || "Görselden üretim başarısız oldu");
          toast(ex.message);
          return false;
        } finally {
          setBusy("");
        }
      };

      const generateFromUrl = async ({ url, instruction }) => {
        const curDeal = dealRef.current;
        if (!curDeal || !url) return false;
        setBusy("dot");
        setSessionStatus("processing");
        setSessionErr("");
        try {
          const r = await api("POST", `/api/field/deals/${curDeal.id}/from-url`, { url, instruction });
          if (dealRef.current?.id !== curDeal.id) return false;
          mergeDeal(r.deal);
          setDeals((prev) => prev.map((x) => x.id === r.deal.id ? { ...x, demoVersion: r.deal.demoVersion, stage: r.deal.stage, stageLabel: r.deal.stageLabel } : x));
          setLastUrlRef(r.reference || null);
          setOfflinePreview(null);
          setSessionStatus("ready");
          if (r.budgetReached) setBudgetPrompt(true);
          setHubOpen(false);
          toast(`${r.reference?.url || url} stiliyle v${r.demoVersion} oluşturuldu`);
          return true;
        } catch (ex) {
          setSessionStatus("failed");
          setSessionErr(ex.message || "Web sitesi analiz edilemedi");
          toast(ex.message);
          return false;
        } finally {
          setBusy("");
        }
      };

      const sendDot = async (generateDemo = true, presetText = null, extraOpts = {}) => {
        const curDeal = dealRef.current;
        const message = (presetText ?? dotInput).trim();
        if (!curDeal || !message) return null;
        const request = dotRequest(message, generateDemo, customerMode, extraOpts.templateId || curDeal.templateId, extraOpts);
        if (effectiveOffline) {
          if (offlinePreview && offlinePreview.id !== curDeal.id) {
            toast("Bu görüşme çevrimdışı önizleme olarak açık; değişiklik için bağlantıyı bekle.");
            return null;
          }
          if (message.length < 2) { toast("Oti için en az 2 karakter yaz."); return null; }
          if (!enqueueOffline({ kind: "dot", dealId: curDeal.id, request })) return null;
          setSessionStatus("disconnected");
          const fallbackTpl = offlineTemplates.find((t) => t.id === curDeal.templateId) || offlineTemplates[0];
          if (fallbackTpl?.offlineHtml) {
            setOfflinePreview({ id: curDeal.id, title: fallbackTpl.title + " (Çevrimdışı Mod)", version: "Çevrimdışı", html: fallbackTpl.offlineHtml });
          }
          if (presetText === null) setDotInput("");
          toast("Bağlantı kesildi · İstek kuyruğa alındı, çevrimdışı demo açık");
          return null;
        }
        setBusy("dot");
        setSessionStatus("processing");
        setSessionErr("");
        try {
          const r = await api("POST", `/api/field/deals/${curDeal.id}/dot`, request);
          if (dealRef.current?.id !== curDeal.id) return r;
          mergeDeal(r.deal);
          setDeals((prev) => prev.map((x) => x.id === r.deal.id ? { ...x, demoVersion: r.deal.demoVersion, stage: r.deal.stage, stageLabel: r.deal.stageLabel } : x));
          setOfflinePreview(null);
          setSessionStatus("ready");
          if (r.budgetReached) setBudgetPrompt(true);
          else if (extraOpts.fallbackMode) setBudgetPrompt(false);
          if (presetText === null) setDotInput("");
          if (r.budgetFallback) toast("Demo limiti doldu · Hazır şablona dönüldü (0 ₺ ek maliyet)");
          else if (r.demoUpdated) {
            if (typeof window !== "undefined" && window.innerWidth <= 820) setMobileStudioPane("preview");
            toast(`Canlı önizleme v${r.demoVersion} güncellendi (${r.modelUsed})`);
          }
          return r;
        } catch (ex) {
          setSessionStatus("failed");
          setSessionErr(ex.message || "İşlem başarısız oldu");
          toast(ex.message);
          return null;
        }
        finally { setBusy(""); }
      };

      const restoreRevision = async (rev) => {
        if (!deal || !rev?.id) return;
        setBusy("dot");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/revisions/${rev.id}/restore`, {});
          mergeDeal(r.deal);
          setOfflinePreview(null);
          toast(`v${rev.version} sürümü geri yüklendi (yeni sürüm v${r.demoVersion})`);
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const openShareDemoQr = async () => {
        if (!deal) return;
        setBusy("share");
        try {
          if (typeof window !== "undefined" && window.innerWidth <= 820) setMobileStudioPane("preview");
          const r = await api("POST", `/api/field/deals/${deal.id}/demo-share`, {});
          setShareQrData(r);
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const requestDemoException = async (e) => {
        e.preventDefault();
        if (!deal || !exceptionReason.trim()) return;
        setBusy("exc");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/demo-exception`, { reason: exceptionReason.trim(), requestedExtraKurus: 2000 });
          mergeDeal(r.deal);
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
          mergeDeal(r.deal);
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
          mergeDeal(r.deal);
          if (msg) toast(msg);
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const SpeechRecCtor = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

      const toggleVoiceDictation = () => {
        const current = dealRef.current;
        if (!current) return;
        if (speechRecRef.current) { stopAllVoice(); return; }
        if (current.voiceConsent !== "granted") { toast("Sesli dikte için önce müşterinin açık ses onayını kaydet."); return; }
        if (!SpeechRecCtor) { toast("Bu tarayıcıda sesli dikte desteklenmiyor; yazarak devam edebilirsin."); return; }
        stopAllVoice();
        const rec = new SpeechRecCtor();
        rec.lang = "tr-TR";
        rec.interimResults = true;
        rec.continuous = false;
        rec.onstart = () => {
          if (speechRecRef.current !== rec) return;
          setLiveVoiceMode("dictation");
          setListening(true);
          setLiveTranscript("Dikte dinleniyor… Müşterinin isteğini söyleyin.");
        };
        rec.onresult = (ev) => {
          if (speechRecRef.current !== rec) return;
          let finalTxt = "";
          let interimTxt = "";
          for (let i = 0; i < ev.results.length; i++) {
            const res = ev.results[i];
            if (res.isFinal) finalTxt += res[0].transcript + " ";
            else interimTxt += res[0].transcript;
          }
          const combined = (finalTxt + interimTxt).trim();
          if (combined) {
            setLiveTranscript("Dikte: " + combined);
            if (finalTxt.trim()) setDotInput((prev) => (prev ? prev + " " : "") + finalTxt.trim());
          }
        };
        rec.onerror = () => { if (speechRecRef.current === rec) stopAllVoice(); };
        rec.onend = () => { if (speechRecRef.current === rec) stopAllVoice(); };
        speechRecRef.current = rec;
        try { rec.start(); } catch { stopAllVoice(); toast("Mikrofon başlatılamadı."); }
      };

      const toggleLiveVoice = async () => {
        const current = dealRef.current;
        if (!current) return;
        if (liveSessionRef.current || speechRecRef.current) { stopAllVoice(); return; }
        if (current.voiceConsent !== "granted") { toast("Canlı sesli görüşme için müşterinin açık ses onayını kaydet."); return; }
        if (effectiveOffline || !me?.openaiRealtimeReady || !window.GitmappOpenAIRealtime) {
          if (!effectiveOffline && SpeechRecCtor) { toggleVoiceDictation(); return; }
          toast("OpenAI ses bağlantısı hazır değil. Yazarak devam edebilirsin.");
          return;
        }
        setLiveVoiceMode("connecting"); setLiveTranscript("OpenAI ses bağlantısı hazırlanıyor…");
        window.dispatchEvent(new CustomEvent("gm:voice-stop-all", { detail: { source: "field-sales" } }));
        window.dispatchEvent(new CustomEvent("gm:dot-voice-busy", { detail: { busy: true, source: "field-sales" } }));
        const voiceSessionId = crypto.randomUUID(), renewalId = crypto.randomUUID();
        const session = window.GitmappOpenAIRealtime.createSession({
          connect: ({ sdp, signal }) => api("POST", `/api/field/deals/${current.id}/voice`, { sdp, voiceSessionId, renewalId, provider: "gitmapp" }, signal),
          history: customerVoiceHistory(current.messages),
          toolResponse: { tools: [], tool_choice: "none" },
          onState: state => { if (liveSessionRef.current !== session) return; setLiveVoiceMode(state === "connecting" ? "connecting" : "live"); setListening(state !== "connecting"); },
          onInputTranscriptFinal: text => { if (liveSessionRef.current === session) setLiveTranscript("Müşteri / Temsilci: " + text); },
          onOutputTranscript: text => { if (liveSessionRef.current === session) setLiveTranscript("Oti: " + text); },
          onOutputTranscriptFinal: text => { if (liveSessionRef.current === session) setLiveTranscript("Oti: " + text); },
          onToolCall: async call => {
            if (liveSessionRef.current !== session || dealRef.current?.id !== current.id || dealRef.current.voiceConsent !== "granted") return { error: "Görüşme veya ses izni değişti." };
            if (call.name !== "saha_taslak_guncelle") return { error: "Bu araç bu görüşmede kullanılamıyor." };
            const instruction = String(call.args?.instruction || "").trim();
            if (!instruction) return { error: "Değişiklik isteği boş." };
            setLiveTranscript("Uygulanıyor: " + instruction);
            const result = await sendDot(true, instruction, { source: "voice" });
            return result?.demoUpdated ? { ok: true, demoVersion: result.demoVersion, reply: result.reply } : { error: result?.reply || "Taslak güncellenemedi." };
          },
          onError: error => { if (liveSessionRef.current === session) toast(error?.message || "OpenAI ses bağlantısı kapandı."); },
          onClose: () => { if (liveSessionRef.current === session) stopAllVoice(); }
        });
        liveSessionRef.current = session;
        try { await session.ready; if (liveSessionRef.current === session) setLiveTranscript("Oti sizi ve müşteriyi dinliyor."); }
        catch { if (liveSessionRef.current === session) stopAllVoice(); }
      };

      const recordQuoteAcceptance = async () => {
        if (!deal?.quoteReview) return;
        setBusy("quote");
        try {
          const r = await api("POST", `/api/field/deals/${deal.id}/quote-accept`, { key: deal.quoteReview.key });
          mergeDeal(r.deal);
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
          mergeDeal(r.deal);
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
          mergeDeal(r.deal);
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
          mergeDeal(r.deal);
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
          mergeDeal(r.deal);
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
          setStep(2);
          await setVoiceConsent("denied");
          toast("Prova 1 aktif: Ses izni reddedildi, elle not veya yazı ile devam edin");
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
          toast("Prova 3 aktif: Demo bütçe sınırı seçenekleri açıldı");
        }
      };

      // Daha fazla menüsünü dış tıklama ve Escape ile kapat
      useEffect(() => {
        if (!moreMenuOpen) return;
        const onDocDown = (e) => {
          if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) setMoreMenuOpen(false);
        };
        const onKey = (e) => {
          if (e.key === "Escape") setMoreMenuOpen(false);
        };
        document.addEventListener("pointerdown", onDocDown);
        window.addEventListener("keydown", onKey);
        return () => {
          document.removeEventListener("pointerdown", onDocDown);
          window.removeEventListener("keydown", onKey);
        };
      }, [moreMenuOpen]);

      // İstem + menüsünü dış tıklama ve Escape ile kapat
      useEffect(() => {
        if (!plusMenuOpen) return;
        const onDocDown = (e) => {
          if (plusMenuRef.current && !plusMenuRef.current.contains(e.target)) setPlusMenuOpen(false);
        };
        const onKey = (e) => { if (e.key === "Escape") setPlusMenuOpen(false); };
        document.addEventListener("pointerdown", onDocDown);
        window.addEventListener("keydown", onKey);
        return () => {
          document.removeEventListener("pointerdown", onDocDown);
          window.removeEventListener("keydown", onKey);
        };
      }, [plusMenuOpen]);

      const SAHA_TABS = [
        ["bugun", "Bugün"],
        ["bulucu", "Bulucu"],
        ["studyo", "Stüdyo"],
        ["kart", "Görüşme"],
        ["teklif", "Teklif"],
        ["teslim", "Teslim"],
      ];
      const activateSahaTab = (key) => {
        if (key === "bugun") { setWorkspaceView("bugun"); return; }
        if (key === "bulucu") { setWorkspaceView("bulucu"); return; }
        if (key === "studyo") { setWorkspaceView("gorusme"); setStep(2); return; }
        if (key === "kart") { setWorkspaceView("gorusme"); setStep(1); return; }
        if (key === "teklif") { setWorkspaceView("gorusme"); setStep(3); return; }
        if (key === "teslim") { setWorkspaceView("gorusme"); setStep(step === 5 ? 5 : 4); }
      };
      const curSahaMode = workspaceView !== "gorusme" ? workspaceView : (step === 2 ? "studyo" : step === 1 ? "kart" : step === 3 ? "teklif" : "teslim");

      const handleBack = () => {
        if (expandPreview) { setExpandPreview(false); return true; }
        if (shareQrData) { setShareQrData(null); return true; }
        if (tplDrawerOpen) { setTplDrawerOpen(false); return true; }
        if (hubOpen) { setHubOpen(false); return true; }
        if (newOpen) { setNewOpen(false); return true; }
        if (moreMenuOpen) { setMoreMenuOpen(false); return true; }
        if (plusMenuOpen) { setPlusMenuOpen(false); return true; }
        if (customerMode) {
          setCustomerMode(false);
          toast("Temsilci moduna dönüldü");
          return true;
        }
        if (workspaceView === "ekip-merkez") {
          setWorkspaceView("bugun");
          return true;
        }
        const prev = typeof onBack === "function" ? onBack() : null;
        if (!prev) go(me?.rep?.isAdmin ? "yonetim" : "ana");
        return true;
      };

      const gestureStateRef = useRef({});
      gestureStateRef.current = {
        handleBack,
        customerMode,
        customerTab,
        workspaceView,
        curSahaMode,
        step,
        dockOpen,
        mobileStudioPane,
        hasDemo: Boolean(offlinePreview?.html || deal?.demoHtml),
        activateSahaTab,
      };

      useEffect(() => {
        const G = window.GitmappGestures;
        const stepTab = (dir) => {
          const st = gestureStateRef.current;
          if (st.customerMode) {
            const next = st.customerTab === "demo" ? "quote" : "demo";
            return [next, next === "demo" ? "Canlı Uygulama" : "Teklif & QR Ödeme"];
          }
          const idx = SAHA_TABS.findIndex(([k]) => k === st.curSahaMode);
          const nextIdx = idx < 0 ? 0 : (idx + dir + SAHA_TABS.length) % SAHA_TABS.length;
          return SAHA_TABS[nextIdx];
        };
        G?.setContext?.({
          id: "field-sales",
          backLabel: () => gestureStateRef.current.customerMode ? "Temsilci" : gestureStateRef.current.workspaceView === "ekip-merkez" ? "Bugün" : "Geri",
          onBack: () => gestureStateRef.current.handleBack?.(),
          peekTab: (dir) => stepTab(dir)[1],
          switchTab: (dir) => {
            const st = gestureStateRef.current;
            const [key, label] = stepTab(dir);
            if (st.customerMode) { setCustomerTab(key); return label; }
            if (key === st.curSahaMode) return null;
            st.activateSahaTab(key);
            return label;
          },
          rightLabel: () => {
            const st = gestureStateRef.current;
            if (st.curSahaMode === "studyo" && typeof window !== "undefined" && window.innerWidth <= 820) {
              return st.mobileStudioPane === "chat" ? "Önizleme" : "Oti Paneli";
            }
            return st.dockOpen ? "Müşteri Sunumu" : "Oti Paneli";
          },
          isRightOpen: () => false,
          onRightEdge: () => {
            const st = gestureStateRef.current;
            if (st.curSahaMode === "studyo" && typeof window !== "undefined" && window.innerWidth <= 820) {
              setMobileStudioPane((p) => {
                const next = p === "chat" ? "preview" : "chat";
                if (next === "chat") setDockOpen(true);
                return next;
              });
              return;
            }
            if (st.curSahaMode === "studyo" && !st.dockOpen) { setDockOpen(true); return; }
            setCustomerTab("demo");
            setCustomerMode(true);
          },
        });
        const onPinch = (ev) => {
          if (ev?.detail?.kind === "field-preview" && ev?.detail?.expandTrigger && gestureStateRef.current.hasDemo) {
            setExpandPreview(true);
          }
        };
        window.addEventListener("gm:canvas-pinch", onPinch);
        return () => {
          window.removeEventListener("gm:canvas-pinch", onPinch);
          G?.clearContext?.("field-sales");
        };
      }, [workspaceView === "ekip-merkez"]);

      const backBtn = (label = "Geri", aria = "Önceki ekrana dön") => html`<button type="button" class="fs-btn xs fs-back-btn" aria-label=${aria} title=${aria} onClick=${handleBack}><${Icon} n="chevLeft" s=${16}/><span>${label}</span></button>`;

      if (!auth?.user) {
        return html`<section class="fs-wrap"><div class="fs-panel" style=${{ maxWidth: "520px", margin: "40px auto", textAlign: "center" }}>
          <div class="fs-actions" style=${{ justifyContent: "flex-start" }}>${backBtn("Geri", "Önceki ekrana dön")}</div>
          <h2>Saha Temsilcisi Özel Ekranı</h2>
          <p style=${{ color: "var(--muted)" }}>iPad ve geniş ekranlı saha çalışma alanına girmek için Merkez tarafından tanımlanan temsilci hesabınızla giriş yapın.</p>
          <button type="button" class="fs-btn primary" onClick=${() => openAuth("Saha oturumu için giriş yapın.")}>Giriş Yap</button>
        </div></section>`;
      }

      if (!hasFieldAccess) {
        return html`<section class="fs-wrap"><div class="fs-panel" style=${{ maxWidth: "560px", margin: "40px auto", textAlign: "center" }}>
          <div class="fs-actions" style=${{ justifyContent: "flex-start" }}>${backBtn("Geri", "Önceki ekrana dön")}</div>
          <h2>Saha Temsilcisi Yetkisi Gerekli</h2>
          <p style=${{ color: "var(--muted)" }}>Saha Satış Stüdyosu yalnızca Merkez tarafından yetkilendirilmiş saha temsilcileri ve yöneticiler içindir.</p>
          <div class="fs-actions" style=${{ justifyContent: "center" }}>
            <button type="button" class="fs-btn primary" onClick=${() => go("studio")}>Stüdyoya Dön</button>
          </div>
        </div></section>`;
      }

      if (err) {
        return html`<section class="fs-wrap"><div class="fs-panel" style=${{ maxWidth: "580px", margin: "40px auto" }}>
          <div class="fs-actions" style=${{ justifyContent: "flex-start" }}>${backBtn("Geri", "Önceki ekrana dön")}</div>
          <h2>Saha Yetkisi Gerekiyor</h2>
          <p role="alert" style=${{ color: "var(--muted)" }}>${err}</p>
          <div class="fs-actions">
            <button type="button" class="fs-btn primary" onClick=${() => loadAll()}>Yeniden Dene</button>
            ${auth.user?.admin && html`<button type="button" class="fs-btn" onClick=${() => go("saha-merkez")}>Merkez Komuta Ekranına Geç</button>`}
          </div>
        </div></section>`;
      }

      if (!me) return html`<section class="fs-wrap"><div class="fs-actions" style=${{ marginBottom: "8px" }}>${backBtn("Geri", "Önceki ekrana dön")}</div><p role="status">Saha Stüdyosu hazırlanıyor…</p></section>`;

      if (workspaceView === "ekip-merkez" && me.rep.isTeamManager) {
        return html`<section class="fs-wrap">
          <div class="fs-actions">
            <button type="button" class="fs-btn sm fs-back-btn" onClick=${() => setWorkspaceView("bugun")}><${Icon} n="chevLeft" s=${16}/> Özel Saha Stüdyosuna Dön</button>
          </div>
          <${AdminFieldCenter} go=${go} onBack=${() => setWorkspaceView("bugun")} teamScopeOnly=${!me.rep.isAdmin} />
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
      const quickPrompts = quickPromptsForDeal(deal);

      const statusBadgeInfo = (() => {
        if (effectiveOffline || sessionStatus === "disconnected") return { cls: "warn", dot: "fs-dot-warn", label: `Çevrimdışı${offlineQueue.length ? ` · ${offlineQueue.length} bekleyen` : ""}` };
        if (busy === "dot" || sessionStatus === "processing") return { cls: "info", dot: "fs-dot-busy", label: "Üretiliyor…" };
        if (sessionStatus === "failed") return { cls: "danger", dot: "fs-dot-err", label: "İşlem başarısız" };
        if (displayedDemoHtml) return { cls: "ok", dot: "fs-dot-live", label: `Hazır · v${deal?.demoVersion || 1}` };
        return { cls: "", dot: "fs-dot-off", label: "Demo bekleniyor" };
      })();

      // ==================== MÜŞTERİ SUNUM MODU (%100 FERAH & TEMİZ) ====================
      if (customerMode) {
        return toViewportLayer(html`<section class="fs-wrap is-customer" aria-label="Müşteri Canlı Sunum Ekranı">
          <header class="fs-studio-bar">
            <div class="fs-studio-bar-left">
              <button type="button" class="fs-btn xs fs-back-btn" aria-label="Temsilci moduna dön" onClick=${() => setCustomerMode(false)}><${Icon} n="chevLeft" s=${16}/><span>Geri</span></button>
              <span class="fs-brand-mark" aria-hidden="true"><${Icon} n="sparkles" s=${18}/></span>
              <div class="fs-brand">
                <div>
                  <h1>${deal?.customerName || "Gitmapp Canlı Sunum"}</h1>
                  <small>Canlı İnteraktif Önizleme · Sürüm v${deal?.demoVersion || 1}</small>
                </div>
              </div>
            </div>
            <div class="fs-studio-bar-right">
              <div class="fs-studio-nav" role="tablist" aria-label="Müşteri görünümü">
                <button type="button" role="tab" aria-selected=${customerTab === "demo"} class=${"fs-nav-pill" + (customerTab === "demo" ? " on" : "")} onClick=${() => setCustomerTab("demo")}>Canlı Uygulama</button>
                <button type="button" role="tab" aria-selected=${customerTab === "quote"} class=${"fs-nav-pill" + (customerTab === "quote" ? " on" : "")} onClick=${() => setCustomerTab("quote")}>Teklif & QR Ödeme</button>
              </div>
              ${customerTab === "demo" && html`<div class="fs-seg" role="group" aria-label="Cihaz önizleme boyutu">
                ${[["desktop", "Masaüstü"], ["tablet", "iPad"], ["mobile", "Telefon"]].map(([k, l]) => html`<button type="button" key=${k}
                  class=${"fs-seg-btn" + (device === k ? " on" : "")} aria-pressed=${device === k} onClick=${() => setDevice(k)}>${l}</button>`)}
              </div>`}
              ${displayedDemoHtml && html`<button type="button" class="fs-btn xs" disabled=${busy === "share"} onClick=${openShareDemoQr}>Telefonunda Aç (QR)</button>`}
              <button type="button" class="fs-btn sm primary" onClick=${() => setCustomerMode(false)}><${Icon} n="lock" s=${14}/> Temsilci Moduna Dön</button>
            </div>
          </header>

          ${customerTab === "demo" ? html`<div class="fs-canvas-stage" style=${{ flex: 1 }}>
            <div class=${"fs-canvas-viewport dev-" + device}>
              ${displayedDemoHtml
                ? html`<iframe title="Müşteri canlı demo önizlemesi" sandbox="allow-scripts allow-forms" srcDoc=${displayedDemoHtml}></iframe>`
                : html`<div style=${{ margin: "auto", textAlign: "center", padding: "32px" }}><h2>Önizleme Hazırlanıyor</h2></div>`}
            </div>
          </div>` : html`<div class="fs-scroll-body">
            ${deal && html`<div class="fs-panel" style=${{ maxWidth: "1000px", margin: "0 auto", width: "100%" }}>
              <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                <div>
                  <h2 style=${{ margin: 0 }}>${deal.customerName} · Teklif Özeti</h2>
                  <small style=${{ color: "var(--muted)" }}>${deal.packageTitle || "Özel Çözüm"} · Demo v${deal.demoVersion || 1}</small>
                </div>
                <div class="fs-actions">
                  <button type="button" class="fs-btn sm" onClick=${() => openPrintableProposal(deal)}>Teklifi Yazdır / PDF</button>
                  <button type="button" class="fs-btn sm" onClick=${() => {
                    navigator.clipboard?.writeText(buildProposalSummaryText(deal)).then(() => toast("Teklif özeti kopyalandı"));
                  }}><${Icon} n="copy" s=${14}/> Özeti Kopyala</button>
                </div>
              </div>
              <div class="fs-grid2">
                <div class="fs-subcard">
                  <b>Kapsam</b>
                  <div>${deal.scopeText || deal.brief || "—"}</div>
                  <b style=${{ marginTop: "8px" }}>Hariçler</b>
                  <div style=${{ color: "var(--muted)" }}>${deal.exclusionsText || "Aynı görüşmede özel CRM/ERP teslimi dahil değildir."}</div>
                </div>
                <div class="fs-subcard">
                  <div class="fs-summary-rows">
                    <div><span>Teslim / Revizyon</span><b>${deal.deliveryDate || "Planlanacak"} · ${deal.revisionLimit ?? 2} revizyon</b></div>
                    <div><span>Ara Toplam</span><span>${tl(deal.netPrice)}</span></div>
                    <div><span>KDV (%${deal.vatRate})</span><span>${tl(deal.vatAmount)}</span></div>
                    <div class="total"><span>Genel Toplam</span><span>${tl(deal.totalAmount)}</span></div>
                    <div><span>Ön Ödeme (%${deal.depositPct})</span><b>${tl(deal.depositAmount)}</b></div>
                  </div>
                </div>
              </div>
              ${activeQr && html`<${QrBlock} payment=${activeQr} havale=${deal.havale}/>`}
            </div>`}
          </div>`}

          <${ShareDemoDialog} data=${shareQrData} onClose=${() => setShareQrData(null)}/>
        </section>`);
      }

      // ==================== TEMSİLCİ ÖZEL TAM-EKRAN SAHA STÜDYOSU ====================
      const activeMode = workspaceView !== "gorusme" ? workspaceView : (step === 2 ? "studyo" : step === 1 ? "kart" : step === 3 ? "teklif" : "teslim");
      const todaySource = todayData?.openDeals || deals;
      const todayNeedle = todaySearch.trim().toLowerCase();
      const filteredTodayDeals = todaySource.filter((d) => {
        if (todayStage === "demo" && !["kesif", "demo"].includes(d.stage)) return false;
        if (todayStage === "teklif" && !["teklif", "on_odeme"].includes(d.stage)) return false;
        if (todayStage === "takip" && d.stage !== "takip" && !d.followupOverdue) return false;
        if (todayStage === "tamamlandi" && d.stage !== "tamamlandi") return false;
        if (todayNeedle) {
          const hay = `${d.customerName || ""} ${d.sessionId || ""} ${d.stageLabel || ""} ${d.nextDecision || ""}`.toLowerCase();
          if (!hay.includes(todayNeedle)) return false;
        }
        return true;
      });

      return toViewportLayer(html`<section class="fs-wrap is-dedicated" aria-label="Saha Satış Özel Stüdyosu">
        <header class="fs-studio-bar">
          <div class="fs-studio-bar-left">
            <button type="button" class="fs-btn xs fs-back-btn" aria-label="Önceki ekrana dön" title="Önceki ekrana dön (Geri)" onClick=${handleBack}>
              <${Icon} n="chevLeft" s=${16}/><span>Geri</span>
            </button>
            <select class="fs-deal-picker" aria-label="Aktif müşteri oturumu seç" value=${deal?.id || ""} onChange=${(e) => selectDeal(e.target.value, 2)}>
              ${deals.length ? deals.map((d) => html`<option key=${d.id} value=${d.id}>${d.customerName} · v${d.demoVersion || 0}</option>`)
                : html`<option value="">Müşteri yok</option>`}
            </select>
            <button type="button" class="fs-btn primary xs" aria-label="Yeni müşteri görüşmesi başlat" onClick=${() => setNewOpen(true)}>
              <${Icon} n="plus" s=${14}/><span>Yeni</span>
            </button>
          </div>

          <nav class="fs-studio-nav" role="tablist" aria-label="Saha çalışma görünümleri">
            ${[
              ["bugun", `Bugün (${todaySource.length})`],
              ["bulucu", "Bulucu"],
              ["studyo", "Stüdyo"],
              ["kart", "Görüşme"],
              ["teklif", "Teklif"],
              ["teslim", "Teslim"],
            ].map(([k, l]) => html`<button type="button" role="tab" key=${k} aria-selected=${activeMode === k}
              class=${"fs-nav-pill" + (activeMode === k ? " on" : "")} onClick=${() => activateSahaTab(k)}>${l}</button>`)}
          </nav>

          <div class="fs-studio-bar-right">
            <span class="fs-sync-pill" role="status" title=${`${statusBadgeInfo.label} · ${syncState}`}>
              <span class=${statusBadgeInfo.dot} aria-hidden="true"></span>
              <span class="fs-sync-pill-txt">${statusBadgeInfo.label}</span>
            </span>
            <div class="fs-bar-secondary">
              <button type="button" class=${"fs-icon-btn" + (simOffline ? " is-on" : "")} aria-pressed=${simOffline}
                aria-label=${simOffline ? "Çevrimiçine Dön" : "Çevrimdışı"} title=${simOffline ? "Çevrimiçine dön" : "Çevrimdışı moda geç"} onClick=${() => {
                setSimOffline((v) => {
                  const next = !v;
                  if (next) { setSessionStatus("disconnected"); toast("Çevrimdışı mod açık · Hazır şablonlar önbellekten açılır"); }
                  else { setSessionStatus(deal?.demoHtml ? "ready" : "idle"); setOfflinePreview(null); toast("Çevrimiçi senkron yeniden açıldı"); }
                  return next;
                });
              }}><${Icon} n="globe" s=${16}/></button>
              ${me.rep.isAdmin && html`<button type="button" class="fs-btn xs" onClick=${() => go("saha-merkez")}><${Icon} n="shield" s=${14}/> Merkez</button>`}
              ${!me.rep.isAdmin && me.rep.isTeamManager && html`<button type="button" class="fs-btn xs" onClick=${() => setWorkspaceView("ekip-merkez")}><${Icon} n="shield" s=${14}/> Ekip</button>`}
              <button type="button" class="fs-btn xs customer-lock" onClick=${() => { setCustomerTab("demo"); setCustomerMode(true); }}>
                <${Icon} n="eye" s=${14}/> Müşteri Sunumu
              </button>
            </div>
            <div class="fs-bar-more-wrap" ref=${moreMenuRef}>
              <button type="button" class="fs-btn xs fs-bar-more-btn" aria-haspopup="menu" aria-expanded=${moreMenuOpen}
                aria-label="Saha seçenekleri ve çıkış menüsü" title="Diğer seçenekler"
                onClick=${() => setMoreMenuOpen((v) => !v)}>
                <${Icon} n="more" s=${16}/>
              </button>
              ${moreMenuOpen && html`<div class="fs-bar-more-menu" role="menu" aria-label="Saha menüsü">
                <div class="fs-bar-more-meta">
                  <b>${me.rep.name || me.rep.code}</b>
                  <span class="fs-badge">${me.rep.code}</span>
                </div>
                <button type="button" role="menuitem" class="fs-bar-more-item" onClick=${() => { setMoreMenuOpen(false); setCustomerTab("demo"); setCustomerMode(true); }}>
                  <${Icon} n="eye" s=${15}/><span>Müşteri Sunumu</span>
                </button>
                <button type="button" role="menuitem" class="fs-bar-more-item" onClick=${() => {
                  setMoreMenuOpen(false);
                  setSimOffline((v) => {
                    const next = !v;
                    if (next) { setSessionStatus("disconnected"); toast("Çevrimdışı mod açık · Hazır şablonlar önbellekten açılır"); }
                    else { setSessionStatus(deal?.demoHtml ? "ready" : "idle"); setOfflinePreview(null); toast("Çevrimiçi senkron yeniden açıldı"); }
                    return next;
                  });
                }}>
                  <${Icon} n="globe" s=${15}/><span>${simOffline ? "Çevrimiçine Dön" : "Çevrimdışı Moda Geç"}</span>
                </button>
                ${me.rep.isAdmin && html`<button type="button" role="menuitem" class="fs-bar-more-item" onClick=${() => { setMoreMenuOpen(false); go("saha-merkez"); }}>
                  <${Icon} n="shield" s=${15}/><span>Saha Kontrol Merkezi</span>
                </button>`}
                ${!me.rep.isAdmin && me.rep.isTeamManager && html`<button type="button" role="menuitem" class="fs-bar-more-item" onClick=${() => { setMoreMenuOpen(false); setWorkspaceView("ekip-merkez"); }}>
                  <${Icon} n="shield" s=${15}/><span>Ekip Merkezi</span>
                </button>`}
                <div class="fs-bar-more-sep" role="separator"></div>
                <button type="button" role="menuitem" class="fs-bar-more-item is-exit" onClick=${() => { setMoreMenuOpen(false); go(me.rep.isAdmin ? "yonetim" : "ana"); }}>
                  <${Icon} n="logout" s=${15}/><span>Gitmapp Ana Alana Dön</span>
                </button>
              </div>`}
            </div>
          </div>
        </header>

        ${offlineQueue.length > 0 && (!effectiveOffline || offlineQueue.some((item) => item.needsReview)) && html`<div class="fs-banner warn">
          <span role="status">${offlineQueue.length} çevrimdışı kayıt cihazda bekliyor.${
            offlineQueue.some((item) => item.needsReview)
              ? " Bir veya daha fazla kayıt sunucu tarafından reddedildi. İlgili görüşme kontrol edilmeli."
              : offlineSyncFailed ? " Eşitleme tamamlanamadı. Bağlantını kontrol et." : ""
          }</span>
          ${!effectiveOffline && !offlineSyncing && html`<button type="button" class="fs-btn xs" onClick=${() => {
            recheckOfflineRef.current = true;
            setOfflineRetry((attempt) => attempt + 1);
          }}>Bekleyenleri Yeniden Dene</button>`}
        </div>`}
        ${hasLegacyQueue && html`<p class="fs-banner warn" role="status">Bu cihazdaki eski çevrimdışı kayıtlar korundu. Hesap ve 0 ₺ seçimi doğrulanamadığı için otomatik gönderilmeyecek.</p>`}

        ${activeAssistList.length > 0 && html`<div class="fs-banner warn" style=${{ flex: "none" }} role="status">
          ${activeAssistList.map((a) => html`<div key=${a.id} style=${{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", width: "100%", justifyContent: "space-between" }}>
            <div>
              <b>${a.kind === "screen_share" ? "Canlı Ekran Paylaşımı" : "Canlı Dinleme"}</b>
              ${" · "}${a.status === "active"
                ? `AKTİF · Katılan: ${a.joinedByName || a.requestedByName} (${a.joinedAt || a.created})`
                : `Onay bekleniyor · İsteyen: ${a.requestedByName}`}
            </div>
            <div class="fs-actions">
              ${a.status === "requested" && html`<button type="button" class="fs-btn success xs" disabled=${busy === "assist"} onClick=${() => updateAssist({ assistId: a.id, kind: a.kind, action: "consent", repConsented: true, customerConsented: true }, "Temsilci ve müşteri izni kaydedildi")}>Temsilci + Müşteri İznini Onayla</button>`}
              <button type="button" class="fs-btn danger xs" disabled=${busy === "assist"} onClick=${() => updateAssist({ assistId: a.id, kind: a.kind, action: a.status === "active" ? "end" : "decline" }, "Oturum kapatıldı")}>${a.status === "active" ? "Oturumu Kapat" : "Reddet"}</button>
            </div>
          </div>`)}
        </div>`}

        <!-- ==================== SEKME 1: BUGÜN ==================== -->
        ${workspaceView === "bugun" && (() => {
          const teklifCount = todaySource.filter((d) => ["teklif", "on_odeme"].includes(d.stage)).length;
          const dueCount = todayData?.followupsDue?.length || 0;
          const claimCount = todayData?.activeClaims?.length || 0;
          return html`<div class="fs-scroll-body">
          <section class="fs-panel fs-page-wide" aria-label="Bugünkü saha programı">
            <div class="fs-banner info">
              <div><b>İlk hedef:</b> 30–60 dakikada çalışan canlı demo ve net teklif. Özel CRM/ERP veya mağaza uygulamasını aynı görüşmede teslim sözü verme.</div>
              <button type="button" class="fs-btn primary sm" onClick=${() => setNewOpen(true)}><${Icon} n="plus" s=${14}/> Yeni görüşme</button>
            </div>

            <div class="fs-today-kpis" role="group" aria-label="Bugünkü özet sayaçlar">
              <button type="button" class=${"fs-today-kpi" + (todayStage === "all" ? " on" : "")} aria-pressed=${todayStage === "all"} onClick=${() => setTodayStage("all")}>
                <small>Açık Görüşme</small><strong>${todaySource.length}</strong>
              </button>
              <button type="button" class=${"fs-today-kpi" + (todayStage === "teklif" ? " on" : "")} aria-pressed=${todayStage === "teklif"} onClick=${() => setTodayStage(todayStage === "teklif" ? "all" : "teklif")}>
                <small>Teklif / Ön Ödeme</small><strong>${teklifCount}</strong>
              </button>
              <button type="button" class=${"fs-today-kpi" + (todayStage === "takip" ? " on" : "")} aria-pressed=${todayStage === "takip"} onClick=${() => setTodayStage(todayStage === "takip" ? "all" : "takip")}>
                <small>Geciken Takip</small><strong>${dueCount}</strong>
              </button>
              <button type="button" class="fs-today-kpi" onClick=${() => setWorkspaceView("bulucu")}>
                <small>Üstlenilen Ziyaret</small><strong>${claimCount}</strong>
              </button>
            </div>

            <div class="fs-today-toolbar">
              <div class="fs-today-search">
                <span class="fs-today-search-ic" aria-hidden="true"><${Icon} n="search" s=${15}/></span>
                <input class="fs-input" aria-label="Müşteri veya oturum ara" value=${todaySearch} onInput=${(e) => setTodaySearch(e.target.value)} placeholder="Müşteri adı, oturum veya sonraki adım ara…"/>
                ${todaySearch && html`<button type="button" class="fs-today-clear" aria-label="Aramayı temizle" onClick=${() => setTodaySearch("")}><${Icon} n="x" s=${14}/></button>`}
              </div>
              <div class="fs-chip-row" role="group" aria-label="Aşama filtresi">
                ${[
                  ["all", `Tümü (${todaySource.length})`],
                  ["demo", "Keşif / Demo"],
                  ["teklif", "Teklif / Ön Ödeme"],
                  ["takip", "Takip"],
                  ["tamamlandi", "Tamamlandı"],
                ].map(([k, l]) => html`<button type="button" key=${k} class=${"fs-tpl-chip" + (todayStage === k ? " on" : "")} aria-pressed=${todayStage === k} onClick=${() => setTodayStage(k)}>${l}</button>`)}
              </div>
            </div>

            <div class="fs-grid3">
              <div class="fs-subcard">
                <b>Bana Atanan & Açık Görüşmeler (${filteredTodayDeals.length})</b>
                ${filteredTodayDeals.length ? filteredTodayDeals.map((d) => html`<div key=${d.id} class="fs-deal-card">
                  <b><span>${d.customerName}</span><span class="fs-badge info">${d.stageLabel}</span></b>
                  <small>Oturum: ${d.sessionId} · Demo v${d.demoVersion || 0} · ${d.nextDecision}</small>
                  <div class="fs-actions" style=${{ marginTop: "4px" }}>
                    <button type="button" class="fs-btn primary xs" onClick=${() => selectDeal(d.id, 2)}>Stüdyoda Aç</button>
                    <button type="button" class="fs-btn xs" onClick=${() => selectDeal(d.id, 1)}>Görüşme</button>
                    <button type="button" class="fs-btn xs" onClick=${() => selectDeal(d.id, 3)}>Teklif</button>
                  </div>
                </div>`) : html`<div class="fs-empty-state">
                  <span>Aramaya veya seçili aşamaya uyan açık görüşme yok.</span>
                  <div class="fs-actions">
                    ${(todaySearch || todayStage !== "all") && html`<button type="button" class="fs-btn xs" onClick=${() => { setTodaySearch(""); setTodayStage("all"); }}>Filtreyi Temizle</button>`}
                    <button type="button" class="fs-btn primary xs" onClick=${() => setNewOpen(true)}><${Icon} n="plus" s=${13}/> Yeni Görüşme</button>
                  </div>
                </div>`}
              </div>
              <div class="fs-subcard">
                <b>Takip Tarihi Gelen Teklifler (${dueCount})</b>
                ${todayData?.followupsDue?.length ? todayData.followupsDue.map((d) => html`<button type="button" key=${d.id} class="fs-deal-card" onClick=${() => selectDeal(d.id, 3)}>
                  <b><span>${d.customerName}</span><span class=${"fs-badge " + (d.followupOverdue ? "danger" : "warn")}>${d.followupAt || "Takip"}</span></b>
                  <small>${d.followupNextStep || "Önceki not ve demo ile devam et"}</small>
                </button>`) : html`<div class="fs-empty-state">
                  <span>Geciken takip bulunmuyor.</span>
                </div>`}
              </div>
              <div class="fs-subcard">
                <b>Üstlenilen Ziyaretler (Çakışma Koruması)</b>
                ${todayData?.activeClaims?.length ? todayData.activeClaims.map((c) => html`<div key=${c.prospectId} class="fs-banner">
                  <div><b>${c.businessName}</b><br/><small style=${{ color: "var(--muted)" }}>${c.repCode} · ${c.repName} (${c.teamId})</small></div>
                  <span class=${"fs-badge " + (c.isMine ? "ok" : "warn")}>${c.isMine ? "Sende" : "Üstlenildi"}</span>
                </div>`) : html`<div class="fs-empty-state">
                  <span>Henüz üstlenilen ziyaret yok.</span>
                  <button type="button" class="fs-btn xs" onClick=${() => setWorkspaceView("bulucu")}><${Icon} n="mapPin" s=${13}/> Müşteri Bulucuyu Aç</button>
                </div>`}
              </div>
            </div>

            <details class="fs-details">
              <summary><b>Eğitim Provaları</b> · 3 Uygulamalı Saha Senaryosu (Ses izni yok, internet kesildi, bütçe doldu)</summary>
              <div class="fs-grid3" style=${{ marginTop: "12px" }}>
                ${(todayData?.trainingDrills || []).map((dr) => html`<div key=${dr.id} class="fs-panel" style=${{ padding: "14px" }}>
                  <b>${dr.title}</b>
                  <small style=${{ color: "var(--muted)" }}>${dr.summary}</small>
                  <button type="button" class="fs-btn sm" onClick=${() => runTrainingDrill(dr.id)}>Provayı Başlat</button>
                </div>`)}
              </div>
            </details>
          </section>
        </div>`;
        })()}

        <!-- ==================== SEKME 2: SİHİRLİ MÜŞTERİ BULUCU ==================== -->
        ${workspaceView === "bulucu" && html`<div class="fs-scroll-body">
          <section class="fs-panel" aria-label="Sihirli Müşteri Bulucu">
            <div class="fs-banner info">
              <div>
                <b>Sihirli Müşteri Bulucu</b>
                <div style=${{ fontSize: "12.5px", color: "var(--muted)" }}>${prospectData?.policyNote || "Konum yalnız siz istediğinizde kullanılır. Otomatik arama veya mesaj gönderilmez."}</div>
              </div>
              <div class="fs-actions">
                <span class="fs-badge">${geoStatus}</span>
                <button type="button" class="fs-btn sm" onClick=${requestLocation}>Konumumu Kullan</button>
                <button type="button" class="fs-btn primary sm" onClick=${() => setAddProspectOpen(!addProspectOpen)}><${Icon} n="plus" s=${14}/> Sahadan İşletme Ekle</button>
              </div>
            </div>

            ${addProspectOpen && html`<form class="fs-subcard" onSubmit=${addCustomProspect}>
              <b>Sahada Gördüğün İşletmeyi Aday Havuzuna Ekle</b>
              <div class="fs-grid3">
                <div class="fs-field"><label for="cp-name">İşletme Adı *</label><input id="cp-name" class="fs-input" name="businessName" required placeholder="Örn. Moda Diş Kliniği"/></div>
                <div class="fs-field"><label for="cp-dist">Semt / İlçe *</label><input id="cp-dist" class="fs-input" name="district" required placeholder="Örn. Kadıköy / Moda"/></div>
                <div class="fs-field"><label for="cp-cat">Kategori</label><select id="cp-cat" class="fs-select" name="category"><option value="kafe-restoran">Kafe / Restoran / Hizmet</option><option value="sanayi">Sanayi & B2B</option></select></div>
                <div class="fs-field"><label for="cp-obs">Doğrulanabilir Gözlem</label><input id="cp-obs" class="fs-input" name="observation" placeholder="Örn. Masada basılı eski menü var, QR yok"/></div>
                <div class="fs-field"><label for="cp-need">Tahmini İhtiyaç (Görüşmede Doğrula)</label><input id="cp-need" class="fs-input" name="estimatedNeed" placeholder="Örn. QR menü ve gel-al sipariş"/></div>
                <div class="fs-field"><label for="cp-addr">Adres (Harita için)</label><input id="cp-addr" class="fs-input" name="address" placeholder="Cadde / Mahalle"/></div>
              </div>
              <div class="fs-actions">
                <button type="submit" class="fs-btn primary sm" disabled=${busy === "add-prospect"}>Adayı Kaydet</button>
                <button type="button" class="fs-btn sm" onClick=${() => setAddProspectOpen(false)}>Vazgeç</button>
              </div>
            </form>`}

            <div class="fs-filter-bar">
              <div class="fs-field">
                <label for="pf-reg">Manuel Bölge Seçimi</label>
                <select id="pf-reg" class="fs-select" value=${regionFilter} onChange=${(e) => { setRegionFilter(e.target.value); loadProspects(geoCoords, e.target.value, catFilter, prospectSearch); }}>
                  ${(prospectData?.regions || [{ id: "", label: "Tüm bölgeler" }]).map((r) => html`<option key=${r.id} value=${r.id}>${r.label}</option>`)}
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
                  <small style=${{ fontWeight: 700, color: "var(--muted)" }}>En İyi 2–3 Çözüm</small>
                  <div class="fs-actions" style=${{ marginTop: "4px" }}>
                    ${p.recommendedDemos.map((dm) => html`<span key=${dm.id} class="fs-badge">${dm.title} (${dm.estimatedMinutes} dk)</span>`)}
                  </div>
                </div>
                <div class="fs-actions" style=${{ marginTop: "auto" }}>
                  ${p.mapsUrl && html`<a class="fs-btn xs" href=${p.mapsUrl} target="_blank" rel="noopener noreferrer">Haritada Aç</a>`}
                  ${p.claimedBy && !p.claimedBy.isMine
                    ? html`<button type="button" class="fs-btn xs" disabled>Başka Temsilci (${p.claimedBy.repName})</button>`
                    : p.claimedBy?.dealId
                      ? html`<button type="button" class="fs-btn primary xs" onClick=${() => selectDeal(p.claimedBy.dealId, 2)}>Açık Görüşmeyi Aç</button>`
                      : html`<button type="button" class="fs-btn primary xs" disabled=${busy === "claim-" + p.id} onClick=${() => claimProspectAndStart(p.id, p.recommendedTemplates[0])}>Ziyareti Üstlen ve Başlat</button>`}
                </div>
              </article>`)}
            </div>
          </section>
        </div>`}

        <!-- ==================== SEKME 3: FERAH CANLI STÜDYO & GÖRÜŞME ==================== -->
        ${workspaceView === "gorusme" && (!deal ? html`<div class="fs-scroll-body">
          <div class="fs-panel" style=${{ textAlign: "center", padding: "44px 32px", maxWidth: "620px", margin: "28px auto" }}>
            <h2 style=${{ margin: 0 }}>Aktif Müşteri Görüşmesi Başlatın</h2>
            <p style=${{ color: "var(--muted)", margin: 0 }}>Müşterinin yanında konuşarak saniyeler içinde çalışan web sitesi veya uygulama demosu üretin ve net teklif sunun.</p>
            <div class="fs-actions" style=${{ justifyContent: "center" }}>
              <button type="button" class="fs-btn primary" onClick=${() => setNewOpen(true)}><${Icon} n="plus" s=${15}/> İlk Müşteri Görüşmesini Başlat</button>
              <button type="button" class="fs-btn" onClick=${() => setWorkspaceView("bulucu")}>Sihirli Müşteri Bulucuyu Aç</button>
            </div>
          </div>
        </div>` : step === 2 ? html`
          <!-- FERAH GENİŞ CANLI STÜDYO (SOL DARALTILABİLİR SES/SOHBET + SAĞDA DEV CANLI TUVAL) -->
          <div class="fs-mobile-studio-switch" role="tablist" aria-label="Mobil stüdyo görünümü">
            <button type="button" role="tab" aria-selected=${mobileStudioPane === "chat"}
              class=${mobileStudioPane === "chat" ? "on" : ""}
              onClick=${() => { setMobileStudioPane("chat"); setDockOpen(true); }}>
              <${Icon} n="mic" s=${15}/><span>Oti & Sohbet</span>
            </button>
            <button type="button" role="tab" aria-selected=${mobileStudioPane === "preview"}
              class=${mobileStudioPane === "preview" ? "on" : ""}
              onClick=${() => setMobileStudioPane("preview")}>
              <${Icon} n="eye" s=${15}/><span>Canlı Önizleme${deal?.demoVersion ? ` (v${deal.demoVersion})` : ""}</span>
            </button>
          </div>
          <section class=${"fs-live-studio" + (dockOpen ? "" : " dock-collapsed")} data-mobile-pane=${mobileStudioPane} aria-label="Canlı Sesli Oti ve İnteraktif Uygulama Tuvali">
            ${dockOpen ? html`<aside class="fs-voice-dock" aria-label="Canlı konuşma ve tasarım kontrolü">
              <!-- Müşteri kimliği + demo hakkı: tek bakışta kim, hangi sürüm, ne kadar hak kaldı -->
              <header class="fs-dock-head">
                <span class="fs-dock-ava" aria-hidden="true">${String(deal.customerName || "?").trim().charAt(0).toLocaleUpperCase("tr-TR")}</span>
                <div class="fs-dock-id">
                  <b title=${deal.customerName}>${deal.customerName}</b>
                  <small>${deal.stageLabel || "Demo"} · v${deal.demoVersion || 0} · ${me.aiLiveBuilderReady ? "Canlı AI" : "Yerel motor"}</small>
                </div>
                <button type="button" class="fs-icon-btn" aria-label="Oti panelini daralt" title="Paneli daralt" onClick=${() => setDockOpen(false)}>
                  <${Icon} n="chevLeft" s=${16}/>
                </button>
              </header>
              <div class="fs-dock-meter" title=${`Demo limiti ${deal.demoOpsCount}/${deal.demoOpsLimit}`}>
                <div class="fs-dock-meter-row">
                  <span>Demo hakkı <b>${deal.demoOpsCount}/${deal.demoOpsLimit}</b></span>
                  <span>${tl(deal.demoSpentKurus)} / ${tl(deal.demoBudgetKurus)}</span>
                </div>
                <div class="fs-budget-bar"><div class=${"fs-budget-fill " + (budgetPct >= 100 ? "full" : budgetPct >= 75 ? "warn" : "")} style=${{ width: budgetPct + "%" }}></div></div>
              </div>

              <!-- Sesli tasarım: izin yoksa tek satır izin sorusu, izin varsa tek mikrofon düğmesi -->
              <div class=${"fs-voice-card" + (liveVoiceMode === "live" || liveVoiceMode === "dictation" ? " is-live" : "") + (deal.voiceConsent === "granted" ? " is-granted" : "")}>
                ${deal.voiceConsent !== "granted" ? html`
                  <div class="fs-voice-row">
                    <span class="fs-voice-ico" aria-hidden="true"><${Icon} n="mic" s=${15}/></span>
                    <div class="fs-voice-txt">
                      <b>Sesli tasarım</b>
                      <small>${deal.voiceConsent === "denied" ? "Yazılı not modundasın" : "Başlamadan müşteriden ses izni al"}</small>
                    </div>
                  </div>
                  <div class="fs-voice-acts">
                    <button type="button" class="fs-btn success xs" disabled=${busy === "consent"} onClick=${() => setVoiceConsent("granted")}>İzin alındı</button>
                    <button type="button" class=${"fs-btn xs" + (deal.voiceConsent === "denied" ? " on" : "")} disabled=${busy === "consent" || deal.voiceConsent === "denied"} onClick=${() => setVoiceConsent("denied")}>Yazıyla devam</button>
                  </div>` : html`
                  <div class="fs-voice-row">
                    <button type="button" class=${"fs-mic-btn" + (liveVoiceMode !== "idle" ? " is-on" : "")} aria-pressed=${liveVoiceMode !== "idle"} onClick=${toggleLiveVoice}
                      aria-label=${liveVoiceMode === "live" ? "Canlı görüşmeyi bitir" : liveVoiceMode === "dictation" ? "Dikteyi durdur" : (me.openaiRealtimeReady ? "Oti ile canlı konuş" : "Mikrofonla dikte et")}>
                      <${Icon} n=${liveVoiceMode !== "idle" ? "stop" : "mic"} s=${17}/>
                    </button>
                    <div class="fs-voice-txt">
                      <b>${liveVoiceMode === "connecting" ? "Bağlanıyor…" : liveVoiceMode === "live" ? "Oti dinliyor" : liveVoiceMode === "dictation" ? "Dikte açık" : (me.openaiRealtimeReady ? "Oti ile konuş" : "Mikrofonla dikte et")}</b>
                      <small>${liveVoiceMode === "idle" ? "Ses izni var · dokun ve anlat" : "Söylediklerin demoya işlenir"}</small>
                    </div>
                    ${liveVoiceMode === "live" && html`<button type="button" class="fs-icon-btn" aria-label=${liveVoiceMuted ? "Sesi aç" : "Sustur"} title=${liveVoiceMuted ? "Sesi aç" : "Sustur"} onClick=${() => {
                      const next = !liveVoiceMuted;
                      setLiveVoiceMuted(next);
                      liveSessionRef.current?.setMuted?.(next);
                    }}><${Icon} n=${liveVoiceMuted ? "volumeX" : "volume"} s=${15}/></button>`}
                    <button type="button" class="fs-icon-btn" aria-label="Ses iznini kapat" title="Ses iznini kapat" onClick=${() => setVoiceConsent("denied")}><${Icon} n="x" s=${15}/></button>
                  </div>`}
                ${liveVoiceMode === "live" && html`<div class="fs-voice-meter" aria-hidden="true"><div class="fs-voice-meter-fill" style=${{ width: Math.max(8, liveLevel) + "%" }}></div></div>`}
                ${liveTranscript && html`<div class="fs-live-transcript" role="status">${liveTranscript}</div>`}
              </div>

              ${(budgetPrompt || budgetExhausted) && html`<div class="fs-banner warn" style=${{ flex: "none", padding: "10px 12px" }}>
                <div style=${{ width: "100%", fontSize: "12.5px" }}>
                  <b>Demo limiti doldu</b> — akışı durdurmadan seç:
                  <div class="fs-actions" style=${{ marginTop: "6px" }}>
                    <button type="button" class="fs-btn xs" disabled=${busy === "dot"} onClick=${() => sendDot(true, dotInput.trim() || "Kapsamı küçült ve temel akışı koru", { fallbackMode: "compact" })}>Kapsamı Küçült (0 ₺)</button>
                    <button type="button" class="fs-btn xs" disabled=${busy === "dot"} onClick=${() => applyReadyTemplate(deal.templateId, false)}>Hazır Demoya Dön (0 ₺)</button>
                  </div>
                  ${deal.demoExceptionStatus === "pending"
                    ? html`<small style=${{ display: "block", marginTop: "5px" }}>Merkez istisna talebi iletildi.</small>`
                    : html`<form style=${{ display: "flex", gap: "6px", marginTop: "6px" }} onSubmit=${requestDemoException}>
                      <input class="fs-input" style=${{ minHeight: "34px", fontSize: "12.5px" }} aria-label="Pahalı demo istisna gerekçesi" value=${exceptionReason} onInput=${(e) => setExceptionReason(e.target.value)} placeholder="Merkeze istisna gerekçesi…"/>
                      <button type="submit" class="fs-btn xs" disabled=${busy === "exc" || exceptionReason.trim().length < 4}>İlet</button>
                    </form>`}
                </div>
              </div>`}

              ${busy === "dot" && progressStage && html`<div class="fs-progress-pill" role="status"><span class="fs-dot-busy" aria-hidden="true"></span>${progressStage}</div>`}

              ${sessionStatus === "failed" && sessionErr && html`<div class="fs-banner err" style=${{ flex: "none" }} role="alert">
                <span>${sessionErr}</span>
                <button type="button" class="fs-btn xs" onClick=${() => applyReadyTemplate(deal.templateId, false)}>Hazır Demo</button>
              </div>`}

              <!-- Konuşma akışı (otomatik en alta kayar); demo yokken başlangıç kaynakları burada -->
              <div class="fs-dot-feed" role="log" aria-label="Oti canlı konuşma akışı">
                ${!displayedDemoHtml && html`<div class="fs-start-grid" role="group" aria-label="Demoya nereden başlansın?">
                  <small>Demoya nereden başlayalım?</small>
                  ${[
                    ["sparkles", "Hızlı demo", "Müşteriye özel üret", () => sendDot(true, `${deal.customerName} için modern, tıklanabilir ve kapsamlı canlı demo oluştur`)],
                    ["layout", "Hazır şablon", "10 şablondan seç", () => setTplDrawerOpen(true)],
                    ["star", "Premium vitrin", "Ödüllü örnekler", () => openHub("premium")],
                    ["compass", "Sektör", "Sektöre göre katman", () => openHub("sektor")],
                  ].map(([ic, t, s, fn]) => html`<button type="button" key=${t} class="fs-start-tile" disabled=${busy === "dot"} onClick=${fn}>
                    <span aria-hidden="true"><${Icon} n=${ic} s=${16}/></span><b>${t}</b><small>${s}</small>
                  </button>`)}
                </div>`}
                ${visibleMsgs.map((m) => html`<div key=${m.id} class=${"fs-msg fs-role-" + m.senderRole}>
                  <small>${m.senderRole === "dot" ? "Oti" : m.senderRole === "hq" ? "Merkez (Dahili)" : m.senderRole === "customer" ? "Müşteri" : "Saha Temsilcisi"}</small>
                  <div>${m.text}</div>
                </div>`)}
                <div ref=${feedEndRef} aria-hidden="true"></div>
              </div>

              <!-- Sektöre özel tek dokunuş önerileri (satır satır, kesilmeden) -->
              ${quickPrompts.length > 0 && html`<div class="fs-suggest" role="group" aria-label="Önerilen değişiklikler">
                ${quickPrompts.slice(0, 3).map((qp) => html`<button type="button" key=${qp} class="fs-tpl-chip" disabled=${busy === "dot"} onClick=${() => sendDot(true, qp)}>
                  <${Icon} n="sparkles" s=${13}/><span>${qp}</span>
                </button>`)}
              </div>`}

              <!-- Claude tarzı istem: + menüsü (şablon ve tasarım kaynakları), büyüyen metin alanı, Uygula -->
              <form class="fs-composer" onSubmit=${(e) => { e.preventDefault(); sendDot(true); }}>
                <textarea class="fs-composer-input" rows="1" aria-label="Müşterinin istediği web sayfası veya uygulama değişikliğini yaz"
                  value=${dotInput}
                  onInput=${(e) => { setDotInput(e.target.value); const t = e.target; t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 140) + "px"; }}
                  onKeyDown=${(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (dotInput.trim() && busy !== "dot") sendDot(true); } }}
                  placeholder="Müşteri ne istiyor? Yaz veya söyle…"></textarea>
                <div class="fs-composer-foot">
                  <div class="fs-plus-wrap" ref=${plusMenuRef}>
                    <button type="button" class="fs-icon-btn fs-plus-btn" aria-haspopup="menu" aria-expanded=${plusMenuOpen}
                      aria-label="Şablon ve tasarım kaynakları" title="Şablon ve tasarım kaynakları" onClick=${() => setPlusMenuOpen((v) => !v)}>
                      <${Icon} n="plus" s=${17}/>
                    </button>
                    ${plusMenuOpen && html`<div class="fs-plus-menu" role="menu" aria-label="Şablon ve tasarım kaynakları">
                      ${[
                        ["layout", "10 Hazır Şablon", "", () => setTplDrawerOpen(true), false],
                        ["sparkles", "Hızlı Demo", "", () => sendDot(true, `${deal.customerName} için modern, tıklanabilir ve kapsamlı canlı demo oluştur`), busy === "dot"],
                        null,
                        ["car", "Oto Parça AI", deal?.templateId === "premium-oto-parca-ai" ? "Açık" : "", () => applyReadyTemplate("premium-oto-parca-ai", false), busy === "dot"],
                        ["star", "Premium vitrinler", String(me?.premiumShowcases?.length || 6), () => openHub("premium"), false],
                        ["compass", "Sektörler", String(me?.sectorPlaybooks?.length || 8), () => openHub("sektor"), false],
                        ["search", "Keşfet'ten al", "", () => openHub("kesfet"), false],
                        ["image", "Görselden üret", "", () => openHub("gorsel"), false],
                        ["globe", "URL stilinden", "", () => openHub("url"), false],
                      ].map((it, i) => it ? html`<button type="button" role="menuitem" key=${it[1]} class="fs-plus-item fs-source-pill" disabled=${it[4]}
                          onClick=${() => { setPlusMenuOpen(false); it[3](); }}>
                          <${Icon} n=${it[0]} s=${15}/><span>${it[1]}</span>${it[2] && html`<em>${it[2]}</em>`}
                        </button>` : html`<div key=${"sep" + i} class="fs-bar-more-sep" role="separator"></div>`)}
                    </div>`}
                  </div>
                  <span class="fs-composer-hint" aria-hidden="true">Enter uygular · Shift+Enter satır</span>
                  <button type="submit" class="fs-btn primary sm fs-apply-btn" disabled=${busy === "dot" || !dotInput.trim()}>
                    <${Icon} n=${busy === "dot" ? "refresh" : "arrowUp"} s=${15}/><span>${busy === "dot" ? "Üretiliyor…" : "Uygula"}</span>
                  </button>
                </div>
              </form>
            </aside>` : html`<nav class="fs-dock-rail" aria-label="Oti kısayolları">
              <button type="button" class="fs-icon-btn" aria-label="Oti panelini aç" title="Oti panelini aç" onClick=${() => setDockOpen(true)}><${Icon} n="chevRight" s=${17}/></button>
              <span class="fs-rail-sep" aria-hidden="true"></span>
              <button type="button" class=${"fs-icon-btn" + (liveVoiceMode !== "idle" ? " is-on" : "")} aria-label="Sesli tasarım" title="Sesli tasarım"
                onClick=${() => { if (deal.voiceConsent === "granted") toggleLiveVoice(); else setDockOpen(true); }}><${Icon} n="mic" s=${17}/></button>
              <button type="button" class="fs-icon-btn" aria-label="Hazır şablonlar" title="Hazır şablonlar" onClick=${() => setTplDrawerOpen(true)}><${Icon} n="layout" s=${17}/></button>
              <button type="button" class="fs-icon-btn" aria-label="Premium vitrinler" title="Premium vitrinler" onClick=${() => openHub("premium")}><${Icon} n="star" s=${17}/></button>
              <button type="button" class="fs-icon-btn" aria-label="Hızlı demo üret" title="Hızlı demo üret" disabled=${busy === "dot"}
                onClick=${() => sendDot(true, `${deal.customerName} için modern, tıklanabilir ve kapsamlı canlı demo oluştur`)}><${Icon} n="sparkles" s=${17}/></button>
            </nav>`}

            <!-- SAĞDA GENİŞ, TAM YÜKSEKLİKLİ CANLI UYGULAMA / WEB SAYFASI TUVALİ -->
            <div class="fs-canvas-stage">
              <div class="fs-preview-bar">
                <div class="fs-preview-bar-left">
                  <span class=${"fs-live-dot" + (busy === "dot" ? " is-busy" : displayedDemoHtml ? " is-ready" : "")} aria-hidden="true"></span>
                  <b class="fs-preview-title" title=${displayedDemoTitle}>${displayedDemoTitle}</b>
                  ${deal.revisions?.length > 1 ? html`<div class="fs-rev-pills" role="group" aria-label="Sürüm geçmişi">
                    ${deal.revisions.slice(0, 5).map((rev) => html`<button type="button" key=${rev.id}
                      class=${"fs-rev-pill" + (rev.version === deal.demoVersion ? " on" : "")}
                      title=${rev.version === deal.demoVersion ? "Aktif sürüm" : `v${rev.version} sürümüne geri dön: ${rev.prompt || ""}`}
                      disabled=${busy === "dot" || rev.version === deal.demoVersion}
                      onClick=${() => restoreRevision(rev)}>v${rev.version}</button>`)}
                  </div>` : null}
                </div>
                <div class="fs-preview-bar-right">
                  <div class="fs-seg" role="group" aria-label="Cihaz önizleme boyutu">
                    ${[["desktop", "Masaüstü", "monitor"], ["tablet", "iPad", "tablet"], ["mobile", "Telefon", "phone"]].map(([k, l, ic]) => html`<button type="button" key=${k}
                      class=${"fs-seg-btn" + (device === k ? " on" : "")} aria-pressed=${device === k} aria-label=${l} title=${l} onClick=${() => setDevice(k)}><${Icon} n=${ic} s=${15}/></button>`)}
                  </div>
                  ${displayedDemoHtml && html`<button type="button" class="fs-btn xs fs-qr-btn" aria-label="Telefonunda Aç (QR)" title="Müşteri telefonunda aç (QR)" disabled=${busy === "share"} onClick=${openShareDemoQr}><${Icon} n="phone" s=${14}/><span>QR</span></button>`}
                  ${displayedDemoHtml && html`<button type="button" class="fs-icon-btn" aria-label="Büyüt" title="Tam ekran büyüt" onClick=${() => setExpandPreview(true)}><${Icon} n="expand" s=${16}/></button>`}
                  <button type="button" class="fs-btn primary xs fs-offer-btn" onClick=${() => setStep(3)}>Teklif <${Icon} n="arrowRight" s=${14}/></button>
                </div>
              </div>
              <div class=${"fs-canvas-viewport dev-" + device}>
                ${displayedDemoHtml
                  ? html`<iframe title="Müşteri canlı demo önizlemesi" sandbox="allow-scripts allow-forms" srcDoc=${displayedDemoHtml}></iframe>`
                  : html`<div style=${{ margin: "auto", textAlign: "center", padding: "36px", maxWidth: "460px" }}>
                    <h3>Canlı Uygulama Tuvali Hazır</h3>
                    <p style=${{ color: "var(--muted)", fontSize: "14px" }}>Soldan müşterinin isteğini söyleyin veya yazın; Oti saniyeler içinde burada çalışan bir web sayfası veya uygulama oluştursun.</p>
                    <div class="fs-actions" style=${{ justifyContent: "center" }}>
                      <button type="button" class="fs-btn primary" disabled=${busy === "dot"} onClick=${() => sendDot(true, `${deal.customerName} için modern, etkileşimli canlı demo oluştur`)}>İlk Demoyu Şimdi Üret</button>
                      <button type="button" class="fs-btn" onClick=${() => setTplDrawerOpen(true)}>10 Hazır Şablondan Seç</button>
                    </div>
                  </div>`}
              </div>
            </div>
          </section>
        ` : html`
          <!-- GÖRÜŞME KARTI / TEKLİF & QR / TESLİMAT & FATURA (GENİŞ, FERAH KAYDIRILABİLİR ALAN) -->
          <div class="fs-scroll-body">
            ${deal.quoteReview && html`<small class="fs-page-wide" role="status" style=${{ color: "var(--muted)" }}>Deneme fırsatı (${deal.sessionId} · Taslak ${deal.draftId}) · Gerçek tahsilat, alan adı satın alma ve canlı yayın Dev’de kapalıdır.</small>`}

            ${step === 1 && html`<section key=${deal.id} class="fs-panel fs-page-wide" aria-label="Müşteri keşif bilgileri">
              <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                <div style=${{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <h2 style=${{ margin: 0, fontSize: "18px" }}>${deal.customerName}</h2>
                  <span class="fs-badge info">${deal.stageLabel}</span>
                  <span class="fs-badge">${deal.sessionId}</span>
                </div>
                <button type="button" class="fs-btn primary sm" onClick=${() => setStep(2)}>Canlı Stüdyo & Demo Ekranına Geç →</button>
              </div>

              <div class=${"fs-banner " + (deal.voiceConsent === "granted" ? "ok" : deal.voiceConsent === "denied" ? "warn" : "info")}>
                <div>
                  <b>Uygulama İçi Sesli Görüşme İzni:</b>
                  ${deal.voiceConsent === "granted" ? " Açık onay verildi (Oti canlı sesli görüşme etkin)."
                    : deal.voiceConsent === "denied" ? " İzin verilmedi — elle not ve yazılı akış kullanılıyor."
                    : " Henüz kaydedilmedi (onay yoksa yalnız elle not ve yazı kullanılır)."}
                </div>
                <div class="fs-actions">
                  <button type="button" class=${"fs-btn sm " + (deal.voiceConsent === "granted" ? "success" : "")} disabled=${busy === "consent"} onClick=${() => setVoiceConsent("granted")}>Ses Onayı Verildi</button>
                  <button type="button" class=${"fs-btn sm " + (deal.voiceConsent === "denied" ? "danger" : "")} disabled=${busy === "consent"} onClick=${() => setVoiceConsent("denied")}>Ses İzni Yok (Elle Not)</button>
                </div>
              </div>

              <div class="fs-split">
                <div style=${{ display: "flex", flexDirection: "column", gap: "14px" }}>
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
                </div>

                <div class="fs-subcard" style=${{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <b>Elle Görüşme Notları (${visibleMsgs.length})</b>
                  <form style=${{ display: "flex", gap: "8px" }} onSubmit=${addManualNote}>
                    <input class="fs-input" aria-label="Elle görüşme notu" value=${manualNoteInput} onInput=${(e) => setManualNoteInput(e.target.value)} placeholder="Örn. Müşteri soğuk kahve ve gel-al akışını önceliklendirdi…"/>
                    <button type="submit" class="fs-btn primary" disabled=${busy === "note" || !manualNoteInput.trim()}>Notu Kaydet</button>
                  </form>
                  <small style=${{ color: "var(--muted)" }}>Ses izni gerekmez; çevrimdışı modda cihazda güvenle kuyruklanır.</small>
                  <div class="fs-dot-feed" style=${{ maxHeight: "360px", minHeight: "180px" }} aria-label="Kaydedilen görüşme notları">
                    ${visibleMsgs.length ? visibleMsgs.map((m) => html`<div key=${m.id} class=${"fs-msg fs-role-" + m.senderRole}>
                      <small>${m.senderRole === "dot" ? "Oti" : m.senderRole === "hq" ? "Merkez (Dahili)" : m.senderRole === "customer" ? "Müşteri" : "Saha Temsilcisi"}</small>
                      <div>${m.text}</div>
                    </div>`) : html`<p style=${{ color: "var(--muted)", margin: 0, fontSize: "13px" }}>Henüz not eklenmedi.</p>`}
                  </div>
                </div>
              </div>
            </section>`}

            ${step === 3 && html`<section key=${`${deal.id}-${deal.quoteReview?.revision || 0}-${deal.packageId}`} class="fs-panel fs-page-wide" aria-label="Teklif ve Ön Ödeme QR">
              ${(deal.demoVersion || 0) < 1 && html`<div class="fs-banner warn" role="alert">
                <span>Müşteri ücretsiz demoyu görmeden ödeme aşamasına geçilmez. Önce Canlı Stüdyo adımında ücretsiz demoyu gösterin.</span>
                <button type="button" class="fs-btn sm primary" onClick=${() => setStep(2)}>Demoyu Aç</button>
              </div>`}

              <div class="fs-grid2">
                <div style=${{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <b>Kapsam, Teslim ve Paket Yapılandırması</b>
                  <div class="fs-field">
                    <label for="q-pack">Paket Seçimi</label>
                    <select id="q-pack" class="fs-select" value=${deal.packageId} disabled=${quoteLocked || !!busy} onChange=${(e) => updateDeal({ packageId: e.target.value }, "Paket güncellendi")}>
                      ${me.packs.map((p) => html`<option key=${p.id} value=${p.id}>${p.title} — ${tl(p.price)} + KDV</option>`)}
                    </select>
                  </div>
                  <div class="fs-grid2">
                    <div class="fs-field">
                      <label for="q-del">Teslim Tarihi</label>
                      <input id="q-del" class="fs-input" type="date" disabled=${quoteLocked} defaultValue=${deal.deliveryDate} onBlur=${(e) => updateDeal({ deliveryDate: e.target.value }, "Teslim tarihi güncellendi")}/>
                    </div>
                    <div class="fs-field">
                      <label for="q-rev">Revizyon Hakkı</label>
                      <input id="q-rev" class="fs-input" type="number" min="1" max="10" disabled=${quoteLocked} defaultValue=${deal.revisionLimit ?? 2} onBlur=${(e) => updateDeal({ revisionLimit: +e.target.value }, "Revizyon hakkı güncellendi")}/>
                    </div>
                  </div>
                  <div class="fs-grid2">
                    <div class="fs-field">
                      <label for="q-disc">${deal.quoteReview ? "İndirim % · Merkez teklif kararı" : `İndirim % (Tavanınız: %${me.rep.maxDiscountPct})`}</label>
                      <input id="q-disc" class="fs-input" disabled=${quoteLocked} type="number" min="0" max="50" defaultValue=${deal.discountPct} onBlur=${(e) => updateDeal({ discountPct: +e.target.value }, "İndirim güncellendi")}/>
                    </div>
                    <div class="fs-field">
                      <label for="q-dep">Ön Ödeme Oranı %</label>
                      <input id="q-dep" class="fs-input" disabled=${quoteLocked} type="number" min="10" max="100" defaultValue=${deal.depositPct} onBlur=${(e) => updateDeal({ depositPct: +e.target.value }, "Ön ödeme oranı güncellendi")}/>
                    </div>
                  </div>
                  ${deal.discountStatus === "pending" && html`<div class="fs-badge warn">Merkez onayı bekleniyor: %${deal.discountRequestedPct} özel indirim talebi</div>`}

                  <div class="fs-subcard">
                    <b>Kapsam & Hariçler</b>
                    <div style=${{ fontSize: "13.5px" }}><b>Kapsam:</b> ${deal.scopeText || deal.brief || "—"}</div>
                    <div style=${{ fontSize: "13.5px", color: "var(--muted)" }}><b>Hariçler:</b> ${deal.exclusionsText || "Aynı görüşmede özel CRM/ERP teslimi dahil değildir."}</div>
                  </div>
                </div>

                <div class="fs-panel" style=${{ background: "var(--bg)" }}>
                  <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <b>Teklif Özeti${deal.quoteReview ? ` · Sürüm ${deal.quoteReview.revision}` : ""}</b>
                    <div class="fs-actions">
                      <button type="button" class="fs-btn xs" onClick=${() => openPrintableProposal(deal)}>Yazdır / PDF</button>
                      <button type="button" class="fs-btn xs" onClick=${() => {
                        navigator.clipboard?.writeText(buildProposalSummaryText(deal)).then(() => toast("Teklif ve demo özeti kopyalandı"));
                      }}><${Icon} n="copy" s=${13}/> Özeti Kopyala</button>
                    </div>
                  </div>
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
                    ${deal.quoteReview && html`
                      <p role="status" style=${{ margin: 0, width: "100%", fontSize: "13px" }}>${deal.quoteReview.approved ? "Güncel teklif merkezce onaylandı." : deal.quoteReview.accepted ? "Merkez onayı bekleniyor." : "Müşteri teklif kabulünü kaydedin."}</p>
                      ${!deal.quoteReview.accepted && html`<button type="button" class="fs-btn" disabled=${!!busy || (deal.demoVersion || 0) < 1} onClick=${recordQuoteAcceptance}>Müşteri kabulünü kaydet</button>`}
                    `}
                    <button type="button" class="fs-btn primary" disabled=${!!busy || (deal.demoVersion || 0) < 1 || (deal.quoteReview && (!deal.quoteReview.approved || deal.depositPaid >= deal.depositAmount))} onClick=${() => createQr("deposit")}>
                      <${Icon} n="card" s=${15}/> Ön Ödeme QR Kodu Oluştur
                    </button>
                  </div>
                </div>
              </div>

              ${activeQr?.kind === "deposit" && html`<${QrBlock} payment=${activeQr} havale=${deal.havale}/>`}

              ${activeQr?.kind === "deposit" && activeQr.status === "pending" && html`<div class="fs-actions">
                ${activeQr.sandbox
                  ? html`<button type="button" class="fs-btn sm" disabled=${busy === "rep"} onClick=${() => reportPayment(activeQr.id, "qr")}>Deneme ön ödemesini bildir</button>`
                  : html`<button type="button" class="fs-btn sm" disabled=${busy === "rep"} onClick=${() => reportPayment(activeQr.id, "havale")}>FAST / Havale Alındı · Merkeze Bildir</button>
                      <button type="button" class="fs-btn sm" disabled=${busy === "rep"} onClick=${() => reportPayment(activeQr.id, "pos")}>POS / Kart Slip Alındı · Merkeze Bildir</button>`}
              </div>`}

              ${deal.depositPaid === 0 && html`<form key=${deal.id + "-fu"} class="fs-subcard" onSubmit=${submitFollowup}>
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

            ${(step === 4 || step === 5) && html`<div key=${deal.id} class="fs-page-wide" style=${{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div class="fs-actions">
                <button type="button" class=${"fs-btn sm " + (step === 4 ? "primary" : "")} onClick=${() => setStep(4)}>4 · Teslimat & Dijital Onay</button>
                <button type="button" class=${"fs-btn sm " + (step === 5 ? "primary" : "")} onClick=${() => setStep(5)}>5 · Fatura & Bakiye QR</button>
              </div>
              ${step === 4 ? html`<section class="fs-panel" aria-label="Tam Teslimat ve Dijital Onay">
                <b>Tam Teslimat ve Müşteri Dijital Kabulü</b>
                ${deal.liveUrl ? html`<div class="fs-panel" style=${{ background: "var(--bg)" }}>
                  <div><b>Canlı Yayın Adresi Hazır:</b> <a href=${deal.liveUrl} target="_blank" rel="noopener noreferrer">${deal.liveUrl}</a></div>
                </div>` : html`<p style=${{ color: "var(--muted)", margin: 0 }}>${deal.quoteReview
                  ? "Ön ödeme onaylandıktan sonra merkezin paylaşacağı teslim bağlantısı burada görünür."
                  : "Merkez üretimi tamamlayıp canlı adresi iPad’inize gönderdiğinde burada otomatik görünür."}</p>`}
                ${deal.deliverySignedAt ? html`<div class="fs-badge ok">Teslimat Onaylandı ✓ · ${deal.deliverySignedBy} · ${deal.deliverySignedAt}</div>` : html`
                  <form class="fs-grid2" onSubmit=${submitDelivery}>
                    <div class="fs-field"><label for="dl-name">Teslim Alan Yetkili Ad Soyad *</label><input id="dl-name" class="fs-input" name="signedBy" required defaultValue=${deal.contactName}/></div>
                    <div class="fs-field">
                      <label for="dl-code">6 Haneli Dijital Teslim Kodu ${deal.deliveryCode ? `(Kod: ${deal.deliveryCode})` : ""}</label>
                      <input id="dl-code" class="fs-input" name="deliveryCode" required placeholder="6 haneli onay kodu" maxLength="6"/>
                    </div>
                    <div class="fs-actions"><button type="submit" class="fs-btn success" disabled=${busy === "deliver" || !canDeliver}>Teslimatı Dijital Onayla ve Faturalandırmaya Geç</button></div>
                  </form>
                `}
              </section>` : html`<section class="fs-panel" aria-label="Faturalandırma ve Yerinde Bakiye QR">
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
                ${activeQr && activeQr.kind === "balance" && activeQr.status === "pending" && html`<div class="fs-actions">
                  ${activeQr.sandbox
                    ? html`<button type="button" class="fs-btn sm" disabled=${busy === "rep"} onClick=${() => reportPayment(activeQr.id, "qr")}>Deneme bakiyesini bildir</button>`
                    : html`<button type="button" class="fs-btn sm" disabled=${busy === "rep"} onClick=${() => reportPayment(activeQr.id, "havale")}>Bakiye FAST / Havale Bildir</button>
                        <button type="button" class="fs-btn sm" disabled=${busy === "rep"} onClick=${() => reportPayment(activeQr.id, "pos")}>Bakiye POS / Kart Bildir</button>`}
                </div>`}
              </section>`}
            </div>`}
          </div>
        `)}

        <nav class="fs-mobile-bnav" role="tablist" aria-label="Saha mobil gezinme">
          ${[
            ["bugun", "Bugün", "calendar", todaySource.length],
            ["bulucu", "Bulucu", "mapPin", 0],
            ["studyo", "Stüdyo", "sparkles", 0],
            ["kart", "Görüşme", "chat", 0],
            ["teklif", "Teklif", "card", 0],
            ["teslim", "Teslim", "check", 0],
          ].map(([k, l, ic, cnt]) => html`<button type="button" role="tab" key=${k} aria-selected=${activeMode === k}
            class=${activeMode === k ? "on" : ""} onClick=${() => activateSahaTab(k)}>
            <${Icon} n=${ic} s=${18}/>
            <span>${l}</span>
            ${cnt > 0 && html`<span class="fs-mobile-bnav-badge" aria-hidden="true">${cnt}</span>`}
          </button>`)}
        </nav>

        <${PreviewDialog} open=${expandPreview} title=${displayedDemoTitle} htmlDoc=${displayedDemoHtml} onClose=${() => setExpandPreview(false)}/>
        <${ShareDemoDialog} data=${shareQrData} onClose=${() => setShareQrData(null)}/>
        <${TemplateGalleryDialog} open=${tplDrawerOpen} templates=${me.templates || offlineTemplates.filter((t) => !String(t.id || "").startsWith("premium-"))} activeId=${deal?.templateId} busy=${busy} onSelect=${(tid) => applyReadyTemplate(tid, false)} onClose=${() => setTplDrawerOpen(false)}/>
        <${DesignStudioHubDialog}
          open=${hubOpen} tab=${hubTab} onTabChange=${setHubTab} me=${me} deal=${deal} busy=${busy}
          discoverApps=${discoverApps} discoverCats=${discoverCats} discoverLoading=${discoverLoading}
          onSearchDiscover=${loadDiscover}
          onApplyShowcase=${(sid) => applyReadyTemplate(sid, false)}
          onImportDiscover=${importDiscoverApp}
          onGenerateImage=${generateFromImage}
          onGenerateUrl=${generateFromUrl}
          lastUrlRef=${lastUrlRef}
          onClose=${() => setHubOpen(false)}
        />
        <${NewDealDialog} open=${newOpen} me=${me} busy=${busy} onCreate=${createDeal} onClose=${() => setNewOpen(false)}/>
      </section>`);
    }

    // ==================== 2) SAHA KONTROL MERKEZİ (#saha-merkez — Yönetici & Ekip Yöneticisi) ====================
    function AdminFieldCenter({ go, onBack, teamScopeOnly = false }) {
      const apiBase = teamScopeOnly ? "/api/field/team" : "/api/admin/field";
      const [data, setData] = useState(null);
      const [tab, setTab] = useState("firsatlar");
      const centerStateRef = useRef({});
      centerStateRef.current = { tab, teamScopeOnly, onBack };
      useEffect(() => {
        const G = window.GitmappGestures;
        const getTabs = () => [
          ["firsatlar", "Fırsatlar"],
          ["onaylar", "Onaylar"],
          ["ekonomi", "Ekonomi"],
          ["radar", "Radar"],
          ...(!centerStateRef.current.teamScopeOnly ? [["ekip", "Ekip"]] : []),
        ];
        const ctx = {
          id: "field-center",
          peekTab: (dir) => {
            const list = getTabs();
            const idx = list.findIndex(([k]) => k === centerStateRef.current.tab);
            return list[(idx < 0 ? 0 : idx + dir + list.length) % list.length][1];
          },
          switchTab: (dir) => {
            const list = getTabs();
            const idx = list.findIndex(([k]) => k === centerStateRef.current.tab);
            const [key, label] = list[(idx < 0 ? 0 : idx + dir + list.length) % list.length];
            if (key === centerStateRef.current.tab) return null;
            setTab(key);
            return label;
          },
        };
        if (teamScopeOnly) {
          ctx.backLabel = "Saha Stüdyosu";
          ctx.onBack = () => centerStateRef.current.onBack?.();
        }
        G?.setContext?.(ctx);
        return () => G?.clearContext?.("field-center");
      }, [teamScopeOnly]);
      const [detailTab, setDetailTab] = useState("ozet"); // ozet | teklif | surum | destek
      const [selectedDeal, setSelectedDeal] = useState(null);
      const [detailUpdatedAt, setDetailUpdatedAt] = useState(null);
      const [detailStale, setDetailStale] = useState(false);
      const [expandPreview, setExpandPreview] = useState(false);

      const [filterTeam, setFilterTeam] = useState("");
      const [filterRep, setFilterRep] = useState("");
      const [filterStage, setFilterStage] = useState("");
      const [filterDate, setFilterDate] = useState("");
      const [filterQuery, setFilterQuery] = useState("");
      const [kpiFilter, setKpiFilter] = useState(""); // "" | active | demo | deposit | overdue

      const selectedId = useRef(null);
      const selectedVersionRef = useRef(0);
      const detailEpoch = useRef(0);

      const captureDetail = (incoming) => {
        if (!incoming || selectedId.current !== incoming.id) return;
        detailEpoch.current++;
        selectedVersionRef.current = incoming.demoVersion || 0;
        setSelectedDeal((prev) => (incoming.demoHtmlUnchanged && prev && prev.id === incoming.id
          ? { ...incoming, demoHtml: prev.demoHtml }
          : incoming));
        setDetailUpdatedAt(Date.now());
        setDetailStale(false);
      };

      const [costDraft, setCostDraft] = useState(null);
      const [hqMsg, setHqMsg] = useState("");
      const [liveUrl, setLiveUrl] = useState("");
      const [assignRepId, setAssignRepId] = useState("");
      const [newTeamName, setNewTeamName] = useState("");
      const [packDrafts, setPackDrafts] = useState(null);
      const [newPass, setNewPass] = useState(null);
      const [pilotCreds, setPilotCreds] = useState(null);
      const [busy, setBusy] = useState("");

      const buildQuery = () => {
        const qs = new URLSearchParams();
        if (!teamScopeOnly && filterTeam) qs.set("teamId", filterTeam);
        if (filterRep) qs.set("repId", filterRep);
        if (filterStage) qs.set("stage", filterStage);
        if (filterDate) qs.set("dateFrom", filterDate);
        if (filterQuery.trim()) qs.set("q", filterQuery.trim());
        return qs.toString() ? "?" + qs.toString() : "";
      };

      const load = async () => {
        try {
          const r = await api("GET", apiBase + "/overview" + buildQuery());
          setData(r);
          if (r.settings?.packs && !packDrafts) {
            setPackDrafts(r.settings.packs.map((p) => ({
              ...p,
              priceTl: String(Math.round((Number(p.price) || 0) / 100)),
            })));
          }
        } catch (e) { toast(e.message); }
      };

      useEffect(() => {
        load();
        const id = setInterval(load, 8000);
        return () => clearInterval(id);
      }, [filterTeam, filterRep, filterStage, filterDate, filterQuery, apiBase]);

      const inspectDeal = async (id, openDetailTab = "ozet") => {
        const switchingDeal = selectedId.current !== id;
        selectedId.current = id;
        const epoch = ++detailEpoch.current;
        if (switchingDeal) {
          selectedVersionRef.current = 0;
          setSelectedDeal(null);
          setCostDraft(null);
          setLiveUrl("");
          setHqMsg("");
          setAssignRepId("");
        }
        setDetailTab(openDetailTab);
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

      // Hafif canlı detay yenilemesi (?knownDemoVersion ile değişmeyen HTML tekrar indirilmez)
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
            const knownV = selectedVersionRef.current || 0;
            const r = await api("GET", `${apiBase}/deals/${activeDetailId}?knownDemoVersion=${knownV}`);
            if (!stopped && detailEpoch.current === epoch && selectedId.current === activeDetailId) captureDetail(r.deal);
          } catch {
            if (!stopped && selectedId.current === activeDetailId && detailEpoch.current === epoch) setDetailStale(true);
          } finally { pending = false; }
        };
        const timer = setInterval(refreshDetail, 5000);
        return () => { stopped = true; clearInterval(timer); };
      }, [activeDetailId, apiBase]);

      // Kârlılık onay formunu bilinen önerilen maliyetlerle otomatik ön-doldur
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
      const fillSuggestedCosts = (dealObj) => {
        const s = dealObj?.economics?.suggestedCostsKurus;
        if (!s || !dealObj?.quoteReview?.key) return;
        const vals = Object.fromEntries(costRows.map(([k]) => [k, ((Number(s[k]) || 0) / 100).toFixed(2)]));
        setCostDraft({ key: dealObj.quoteReview.key, values: vals });
      };
      useEffect(() => {
        if (selectedDeal?.quoteReview?.accepted && !selectedDeal.quoteReview.approved && selectedDeal.economics?.suggestedCostsKurus) {
          if (costDraft?.key !== selectedQuoteKey) fillSuggestedCosts(selectedDeal);
        }
      }, [selectedQuoteKey, selectedDeal?.quoteReview?.accepted, selectedDeal?.quoteReview?.approved]);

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

      const handoffAndOpenStudio = async () => {
        if (!selectedDeal) return;
        setBusy("handoff");
        try {
          const r = await api("POST", `/api/admin/field/deals/${selectedDeal.id}/handoff-studio`, {});
          captureDetail(r.deal);
          toast("Saha demosu Gitmapp Stüdyo’ya aktarıldı");
          window.dispatchEvent(new CustomEvent("gm:studio", {
            detail: {
              openWorkspace: true,
              appId: r.studioProjectId,
              html: r.deal.demoHtml,
              title: `${r.deal.customerName} · ${r.deal.packageTitle || "Saha Projesi"}`,
              color: r.deal.brandColors || "#0f4c81",
              kind: r.deal.targetKind || "site",
            },
          }));
        } catch (ex) { toast(ex.message); }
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

      const savePacks = async (e) => {
        e.preventDefault();
        if (!packDrafts?.length) return;
        setBusy("packs");
        try {
          const r = await api("PUT", "/api/admin/field/settings", {
            packs: packDrafts.map((p) => ({
              id: p.id,
              title: p.title,
              kind: p.kind,
              priceTl: Number(p.priceTl),
              depositPct: Number(p.depositPct),
              summary: p.summary || "",
            })),
          });
          if (r.settings?.packs) {
            setPackDrafts(r.settings.packs.map((p) => ({ ...p, priceTl: String(Math.round((Number(p.price) || 0) / 100)) })));
          }
          toast("Paket fiyatları güncellendi");
          await load();
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const addTeam = async (e) => {
        e.preventDefault();
        const name = newTeamName.trim();
        if (name.length < 2 || !data) return;
        const id = name.toLowerCase()
          .replace(/[çğşıöü]/g, (c) => ({ ç: "c", ğ: "g", ş: "s", ı: "i", ö: "o", ü: "u" }[c] || c))
          .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32);
        const nextTeams = [...(data.teams || []).filter((t) => t.id !== id), { id: id || ("ekip-" + Date.now()), name }];
        setBusy("team");
        try {
          await api("PUT", "/api/admin/field/settings", { teams: nextTeams });
          setNewTeamName("");
          toast(`Yeni ekip eklendi: ${name}`);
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
          if (selectedDeal?.id === dealId) inspectDeal(dealId, detailTab);
        } catch (ex) { toast(ex.message); }
      };

      const confirmPay = async (pid) => {
        try {
          const r = await api("POST", `/api/admin/field/payments/${pid}/confirm`, {});
          toast("Ödeme onaylandı ve Sipariş/Stüdyo/Komisyon/Portföy senkronlandı");
          await load();
          captureDetail(r.deal);
        } catch (ex) { toast(ex.message); }
      };

      const centerBack = () => {
        const prev = typeof onBack === "function" ? onBack() : null;
        if (!prev) go("yonetim");
      };
      if (!data) return html`<section class="fs-wrap fs-control-wrap"><div class="fs-actions" style=${{ marginBottom: "8px" }}><button type="button" class="fs-btn sm fs-back-btn" aria-label="Önceki ekrana dön" onClick=${centerBack}><${Icon} n="chevLeft" s=${16}/><span>Geri</span></button></div><p role="status">Saha Kontrol Merkezi yükleniyor…</p></section>`;

      const shownDeals = (data.deals || []).filter((d) => {
        if (kpiFilter === "active") return ["kesif", "demo", "teklif"].includes(d.stage);
        if (kpiFilter === "demo") return d.stage === "demo" || d.demoState === "processing";
        if (kpiFilter === "deposit") return d.depositPaid < d.depositAmount && (d.stage === "teklif" || d.pendingPayments > 0);
        if (kpiFilter === "overdue") return Boolean(d.followupOverdue);
        return true;
      });
      const toggleKpi = (key) => {
        if (key === "approvals") { setTab("onaylar"); setKpiFilter(""); return; }
        setTab("firsatlar");
        setKpiFilter((prev) => (prev === key ? "" : key));
      };
      const hasPendingQuote = Boolean(selectedDeal?.quoteReview?.accepted && !selectedDeal?.quoteReview?.approved);
      const hasPendingExc = selectedDeal?.demoExceptionStatus === "pending";

      return html`<section class="fs-wrap fs-control-wrap" aria-label="Saha Kontrol Merkezi">
        <header class="fs-topbar">
          <div class="fs-brand">
            <button type="button" class="fs-btn sm fs-back-btn" aria-label="Önceki ekrana dön" onClick=${centerBack}><${Icon} n="chevLeft" s=${16}/><span>Geri</span></button>
            <span class="fs-brand-mark" aria-hidden="true"><${Icon} n="shield" s=${19}/></span>
            <div>
              <h1>${teamScopeOnly ? "Ekip Saha Kontrol Merkezi" : "Gitmapp Saha Kontrol Merkezi · 10 Oturum"}</h1>
              <small>Eşzamanlı saha oturumları, sürüm geçmişi, izinli destek, tek kârlılık onayı, Stüdyo aktarımı ve edinme ekonomisi</small>
            </div>
          </div>
          <div class="fs-actions">
            ${!teamScopeOnly && data.devMode && html`<button type="button" class="fs-btn sm" disabled=${busy === "seed"} onClick=${seedPilot}>10 Oturumlu Pilot Yükle (Dev)</button>`}
            <button type="button" class="fs-btn sm" onClick=${load}><${Icon} n="refresh" s=${14}/> Yenile</button>
            ${!teamScopeOnly && html`<button type="button" class="fs-btn primary sm" onClick=${() => go("saha")}><${Icon} n="briefcase" s=${14}/> Saha Özel Stüdyosunu Aç</button>`}
          </div>
        </header>

        ${pilotCreds && html`<div class="fs-banner ok" role="status">
          <div><b>Dev Pilot Hesapları Hazır:</b> ${pilotCreds.map((c) => `${c.code} (${c.name} · ${c.email}${c.password ? " · Şifre: " + c.password : ""})`).join(" | ")}</div>
          <button type="button" class="fs-btn sm" onClick=${() => setPilotCreds(null)}>Kapat</button>
        </div>`}

        <div class="fs-kpis" role="group" aria-label="Hızlı durum sayaçları">
          <button type="button" class=${"fs-kpi is-click" + (kpiFilter === "active" ? " on" : "")} aria-pressed=${kpiFilter === "active"} onClick=${() => toggleKpi("active")}><small>Aktif Görüşme</small><strong>${data.totals.activeMeetings}</strong></button>
          <button type="button" class=${"fs-kpi is-click" + (kpiFilter === "demo" ? " on" : "")} aria-pressed=${kpiFilter === "demo"} onClick=${() => toggleKpi("demo")}><small>Demo Hazırlanıyor</small><strong>${data.totals.demoPreparing}</strong></button>
          <button type="button" class=${"fs-kpi is-click" + (tab === "onaylar" ? " on" : "")} aria-pressed=${tab === "onaylar"} onClick=${() => toggleKpi("approvals")}><small>Onay Bekliyor</small><strong>${data.totals.approvalsWaiting}</strong></button>
          <button type="button" class=${"fs-kpi is-click" + (kpiFilter === "deposit" ? " on" : "")} aria-pressed=${kpiFilter === "deposit"} onClick=${() => toggleKpi("deposit")}><small>Ön Ödeme Bekliyor</small><strong>${data.totals.awaitingDeposit}</strong></button>
          <button type="button" class=${"fs-kpi is-click" + (kpiFilter === "overdue" ? " on" : "")} aria-pressed=${kpiFilter === "overdue"} onClick=${() => toggleKpi("overdue")}><small>Takip Gecikti</small><strong>${data.totals.followupsOverdue}</strong></button>
        </div>

        <div class="fs-panel" style=${{ padding: "14px 16px" }}>
          <div class="fs-filter-bar">
            <div class="fs-field">
              <label for="flt-q">Ara</label>
              <input id="flt-q" class="fs-input" value=${filterQuery} onInput=${(e) => setFilterQuery(e.target.value)} placeholder="Müşteri, temsilci veya oturum…"/>
            </div>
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
            ${(filterTeam || filterRep || filterStage || filterDate || filterQuery || kpiFilter) && html`<div class="fs-field">
              <button type="button" class="fs-btn sm" onClick=${() => { setFilterTeam(""); setFilterRep(""); setFilterStage(""); setFilterDate(""); setFilterQuery(""); setKpiFilter(""); }}>Filtreleri Temizle</button>
            </div>`}
          </div>
        </div>

        <nav class="fs-tabs" role="tablist" aria-label="Merkez komuta sekmeleri">
          ${[
            ["firsatlar", `Tüm Fırsatlar & Oturum Kartları (${shownDeals.length})`],
            ["onaylar", `Onay & Tahsilat Kuyruğu (${data.totals.approvalsWaiting})`],
            ["ekonomi", "Ekonomi & Pilot Ölçümleri"],
            ["radar", `Canlı Saha Radarı (${data.reps.length})`],
            ...(!teamScopeOnly ? [["ekip", "Ekip & Ayarlar"]] : []),
          ].map(([k, l]) => html`<button type="button" role="tab" key=${k} aria-selected=${tab === k} class=${"fs-tab" + (tab === k ? " on" : "")} onClick=${() => setTab(k)}>${l}</button>`)}
        </nav>

        ${tab === "firsatlar" && html`<div class="fs-split">
          <div class="fs-panel">
            <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <b>Eşzamanlı Oturum Kartları (${shownDeals.length})</b>
              <small style=${{ color: "var(--muted)" }}>Aynı personelin iki müşterisi ayrı karttır</small>
            </div>
            <div class="fs-session-grid">
              ${shownDeals.length ? shownDeals.map((d) => html`<button type="button" key=${d.id}
                class=${"fs-session-card" + (selectedDeal?.id === d.id ? " on" : "")}
                onClick=${() => inspectDeal(d.id, "ozet")}>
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
                <div style=${{ fontSize: "12.5px", fontWeight: 700, color: "#0f4c81" }}>Sonraki karar: ${d.nextDecision}</div>
              </button>`) : html`<p style=${{ color: "var(--muted)" }}>Filtreye uyan saha oturumu bulunamadı.</p>`}
            </div>
          </div>

          <div class="fs-panel">
            ${!selectedDeal ? html`<div style=${{ padding: "36px 16px", textAlign: "center", color: "var(--muted)" }}>
              <b style=${{ color: "var(--txt)", display: "block", marginBottom: "6px" }}>Oturum Ayrıntısı</b>
              Sürüm geçmişini, kullanılan model gerekçesini, izin durumunu ve kârlılık kararını görmek için soldan bir oturum kartına tıklayın.
            </div>` : html`
              <div style=${{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                <div style=${{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <b style=${{ fontSize: "16px" }}>${selectedDeal.customerName}</b>
                  <span class="fs-badge info">${selectedDeal.stageLabel}</span>
                  <span class="fs-badge">${selectedDeal.sessionId} · ${selectedDeal.draftId}</span>
                </div>
                <small style=${{ color: "var(--muted)" }}>${selectedDeal.repCode} (${selectedDeal.teamId}) · Tahsilat: ${tl(selectedDeal.depositPaid + selectedDeal.balancePaid)} / ${tl(selectedDeal.totalAmount)}</small>
              </div>
              <div class=${"fs-banner " + (detailStale ? "warn" : "ok")} role="status">
                <span>${detailStale ? "Bağlantı kesildi · Son kayıt gösteriliyor" : "Canlı kart açık · Sürüm farkı ile 5 sn’de bir hafif güncellenir"}</span>
                <div class="fs-actions">
                  ${!teamScopeOnly && selectedDeal.demoHtml && html`<button type="button" class="fs-btn primary xs" disabled=${busy === "handoff"} onClick=${handoffAndOpenStudio}><${Icon} n="sparkles" s=${13}/> ${selectedDeal.studioProjectId ? "Stüdyoda Aç" : "Stüdyo Projesine Aktar"}</button>`}
                  <small>${detailUpdatedAt ? new Date(detailUpdatedAt).toLocaleTimeString("tr-TR") : ""}</small>
                </div>
              </div>

              <nav class="fs-tabs" role="tablist" aria-label="Oturum ayrıntı sekmeleri">
                ${[
                  ["ozet", "Önizleme & Özet"],
                  ["teklif", hasPendingQuote ? "Teklif & Kârlılık •" : "Teklif & Kârlılık"],
                  ["surum", `Sürüm & AI (${selectedDeal.revisions?.length || 0})${hasPendingExc ? " •" : ""}`],
                  ["destek", "İzinli Destek & Notlar"],
                ].map(([k, l]) => html`<button type="button" role="tab" key=${k} aria-selected=${detailTab === k} class=${"fs-tab" + (detailTab === k ? " on" : "")} onClick=${() => setDetailTab(k)}>${l}</button>`)}
              </nav>

              ${detailTab === "ozet" && html`<div style=${{ display: "flex", flexDirection: "column", gap: "14px" }}>
                ${selectedDeal.demoHtml ? html`<div class="fs-preview-box" style=${{ minHeight: "360px" }}>
                  <div class="fs-preview-bar">
                    <b>Canlı Demo Birebir Önizleme (v${selectedDeal.demoVersion} · ${selectedDeal.draftId})</b>
                    <div class="fs-actions">
                      ${selectedDeal.demoPublicUrl && html`<a class="fs-btn xs" href=${selectedDeal.demoPublicUrl} target="_blank" rel="noopener noreferrer">Müşteri Bağlantısı</a>`}
                      <button type="button" class="fs-btn xs" onClick=${() => setExpandPreview(true)}>Büyüt</button>
                    </div>
                  </div>
                  <div class="fs-preview-stage dev-desktop" style=${{ minHeight: "320px" }}>
                    <iframe title="Merkez canlı demo önizleme" sandbox="allow-scripts allow-forms" srcDoc=${selectedDeal.demoHtml} style=${{ height: "320px" }}></iframe>
                  </div>
                </div>` : html`<div class="fs-subcard"><small style=${{ color: "var(--muted)" }}>Bu görüşmede henüz canlı demo sürümü oluşturulmadı.</small></div>`}

                <div class="fs-subcard">
                  <b>Müşteri ve Kapsam Özeti</b>
                  <div style=${{ fontSize: "13.5px" }}><b>İhtiyaç / Kapsam:</b> ${selectedDeal.scopeText || selectedDeal.brief || "—"}</div>
                  <div style=${{ fontSize: "13px", color: "var(--muted)" }}><b>Hariçler:</b> ${selectedDeal.exclusionsText || "Aynı görüşmede özel CRM/ERP teslimi dahil değildir."}</div>
                  <div style=${{ fontSize: "12.5px", color: "var(--muted)" }}>Yetkili: ${selectedDeal.contactName || "—"} · Telefon: ${selectedDeal.phone || "—"} · Teslim: ${selectedDeal.deliveryDate || "Planlanacak"}</div>
                </div>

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
                    <button type="submit" class="fs-btn success sm" disabled=${selectedDeal.quoteReview && selectedDeal.depositPaid < selectedDeal.depositAmount}>iPad’e Gönder</button>
                  </form>`}
                </div>
              </div>`}

              ${detailTab === "teklif" && html`<div style=${{ display: "flex", flexDirection: "column", gap: "14px" }}>
                ${selectedDeal.quoteReview ? html`<section class="fs-subcard" aria-label="Teklif kârlılığı ve merkez kararı">
                  <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                    <b>Teklif kârlılığı ve merkez kararı</b>
                    ${selectedDeal.quoteReview.accepted && !selectedDeal.quoteReview.approved && html`<button type="button" class="fs-btn xs" onClick=${() => fillSuggestedCosts(selectedDeal)}>Önerilen Maliyetleri Doldur</button>`}
                  </div>
                  <p style=${{ margin: 0, fontSize: "13.5px" }}>Sürüm ${selectedDeal.quoteReview.revision} · KDV hariç satış fiyatı <b>${tl(selectedDeal.netPrice)}</b>${selectedDeal.discountPct ? ` · %${selectedDeal.discountPct} indirim` : ""} · Yetki: ${selectedDeal.quoteReview.approvalAuthority || "Merkez"}</p>
                  ${selectedDeal.economics && html`<small style=${{ color: "var(--muted)" }}>İç demo AI harcaması: ${tl(selectedDeal.economics.demoAiCostKurus)} · Tahmini komisyon (%${selectedDeal.economics.commissionRatePct} / ${selectedDeal.economics.commissionBase}): ${tl(selectedDeal.economics.commissionEstimate?.commissionKurus || 0)}</small>`}
                  ${selectedDeal.quoteReview.approved
                    ? html`<div class="fs-banner ok">Onaylandı · Maliyet <b>${tl(selectedDeal.quoteReview.totalCost)}</b> · Kâr <b>${tl(selectedDeal.quoteReview.profit)}</b> · Marj <b>%${selectedDeal.quoteReview.margin}</b></div>`
                    : !selectedDeal.quoteReview.accepted ? html`<p style=${{ color: "var(--muted)", margin: 0 }}>Müşteri kabulü henüz kaydedilmedi.</p>`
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
                      <p role="status" style=${{ gridColumn: "1 / -1", margin: 0, fontWeight: 600 }}>${sumCosts === null ? "Tüm maliyet kalemlerini girin." :
                        `Maliyet ${tl(sumCosts)} · Kâr ${tl(selectedDeal.netPrice - sumCosts)} · Marj %${selectedDeal.netPrice > 0 ? Math.round((selectedDeal.netPrice - sumCosts) / selectedDeal.netPrice * 10000) / 100 : 0}`}</p>
                      <div style=${{ gridColumn: "1 / -1" }}><button type="submit" class="fs-btn primary" disabled=${detailStale || !validCosts || busy === "quote-approve"}>Bu teklif sürümünü onayla</button></div>
                    </form>`}
                </section>` : html`<div class="fs-subcard">
                  <b>Teklif Finans Özeti</b>
                  <div class="fs-summary-rows">
                    <div><span>Paket</span><b>${selectedDeal.packageTitle}</b></div>
                    <div><span>Ara Toplam</span><span>${tl(selectedDeal.netPrice)}</span></div>
                    <div><span>KDV (%${selectedDeal.vatRate})</span><span>${tl(selectedDeal.vatAmount)}</span></div>
                    <div class="total"><span>Genel Toplam</span><span>${tl(selectedDeal.totalAmount)}</span></div>
                    <div><span>Ön Ödeme (%${selectedDeal.depositPct})</span><b>${tl(selectedDeal.depositAmount)}</b></div>
                  </div>
                </div>`}
                <div class="fs-subcard">
                  <b>Ödeme Kayıtları (${selectedDeal.payments?.length || 0})</b>
                  ${selectedDeal.payments?.length ? selectedDeal.payments.map((p) => html`<div key=${p.id} class="fs-banner">
                    <div><b>${p.kindLabel}</b> · ${tl(p.amount)} · <small>${p.status}</small></div>
                    ${!teamScopeOnly && ["pending", "notified"].includes(p.status) && html`<button type="button" class="fs-btn success xs" disabled=${p.sandbox && p.status !== "notified"} onClick=${() => confirmPay(p.id)}>Onayla</button>`}
                  </div>`) : html`<small style=${{ color: "var(--muted)" }}>Henüz ödeme kaydı oluşmadı.</small>`}
                </div>
              </div>`}

              ${detailTab === "surum" && html`<div style=${{ display: "flex", flexDirection: "column", gap: "14px" }}>
                ${selectedDeal.demoExceptionStatus === "pending" && html`<div class="fs-banner warn">
                  <div><b>Pahalı Demo İstisna Talebi:</b> ${selectedDeal.demoExceptionReason} (+${tl(selectedDeal.demoExceptionExtraKurus)})</div>
                  <div class="fs-actions">
                    <button type="button" class="fs-btn success sm" onClick=${() => decideException(selectedDeal.id, true)}>Onayla</button>
                    <button type="button" class="fs-btn danger sm" onClick=${() => decideException(selectedDeal.id, false)}>Reddet</button>
                  </div>
                </div>`}
                <div class="fs-subcard">
                  <b>Sürüm Geçmişi ve Oti Model / Maliyet Kaydı (${selectedDeal.revisions?.length || 0})</b>
                  ${selectedDeal.revisions?.length ? selectedDeal.revisions.map((rev) => html`<div key=${rev.id} class="fs-banner">
                    <div>
                      <b>v${rev.version} · ${rev.templateId}</b> <span class="fs-badge info">${rev.modelUsed}</span> <span class="fs-badge">${rev.tier}</span>
                      <div style=${{ fontSize: "13px", marginTop: "4px" }}>${rev.prompt}</div>
                      <small style=${{ color: "var(--muted)" }}>Gerekçe: ${rev.rationale} · Araçlar: ${(rev.tools || []).join(", ")} · Tahmini: ${tl(rev.estCostKurus)} / Gerçek: ${tl(rev.actualCostKurus)}</small>
                    </div>
                    <small style=${{ color: "var(--muted)" }}>${rev.created}</small>
                  </div>`) : html`<small style=${{ color: "var(--muted)" }}>Henüz sürüm kaydı yok.</small>`}
                </div>
              </div>`}

              ${detailTab === "destek" && html`<div style=${{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div class="fs-subcard">
                  <div style=${{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                    <b>Merkez Destek ve İzin Durumu</b>
                    <span class=${"fs-badge " + (selectedDeal.voiceConsent === "granted" ? "ok" : "warn")}>Ses İzni: ${selectedDeal.voiceConsent === "granted" ? "Onaylı" : selectedDeal.voiceConsent === "denied" ? "Reddedildi" : "Bekliyor"}</span>
                  </div>
                  <small style=${{ color: "var(--muted)" }}>Canlı ekran paylaşımı ve canlı ses akışı henüz etkin değil. Temsilciye dahili yönetici notunu aşağıdaki mesaj kutusundan iletebilirsin.</small>
                  ${(selectedDeal.assistSessions || []).slice(0, 4).map((a) => html`<div key=${a.id} class="fs-banner">
                    <div>
                      <b>${a.kind === "screen_share" ? "Ekran Paylaşımı Kaydı" : "Canlı Dinleme Kaydı"}</b> · ${a.status}
                      <br/><small style=${{ color: "var(--muted)" }}>İzinler: Temsilci ${a.repConsented ? "✓" : "—"} · Müşteri ${a.customerConsented ? "✓" : "—"}${a.joinedAt ? ` · Katıldı: ${a.joinedByName} (${a.joinedAt})` : ""}</small>
                    </div>
                  </div>`)}
                </div>

                <form style=${{ display: "flex", gap: "8px" }} onSubmit=${sendHqMessage}>
                  <input class="fs-input" aria-label="Temsilciye dahili merkez mesajı" value=${hqMsg} onInput=${(e) => setHqMsg(e.target.value)} placeholder="Temsilciye dahili yönetici notu gönder (Müşteri Modunda gizli)…"/>
                  <button type="submit" class="fs-btn primary">Gönder</button>
                </form>

                <div class="fs-dot-feed" style=${{ maxHeight: "280px" }} aria-label="Oturum mesaj geçmişi">
                  ${(selectedDeal.messages || []).map((m) => html`<div key=${m.id} class=${"fs-msg fs-role-" + m.senderRole}>
                    <small>${m.senderRole === "dot" ? "Oti" : m.senderRole === "hq" ? "Merkez (Dahili)" : m.senderRole === "customer" ? "Müşteri" : "Saha Temsilcisi"}${m.visibility === "internal" ? " · Gizli" : ""}</small>
                    <div>${m.text}</div>
                  </div>`)}
                </div>
              </div>`}
            `}
          </div>
        </div>`}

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
              ${data.pendingQuotes.map((d) => html`<button type="button" class="fs-deal-card" key=${d.id} onClick=${() => inspectDeal(d.id, "teklif")}>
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
              Komisyon matrahı: <b>${data.settings.commissionBase}</b> (%${data.settings.defaultCommissionPct}).
            </div>
          </div>
        </section>`}

        ${tab === "radar" && html`<div class="fs-panel">
          <b>Canlı Saha Temsilcisi Radarı</b>
          <div class="fs-table-wrap" role="region" tabindex="0" aria-label="Canlı saha temsilcisi tablosu">
            <table class="fs-table">
              <thead><tr><th>Kod & Personel</th><th>Ekip & Rol</th><th>Durum</th><th>Aktif Müşteri</th><th>Demo</th><th>Tahsilat</th>${!teamScopeOnly && html`<th>İşlem</th>`}</tr></thead>
              <tbody>
                ${data.reps.length ? data.reps.map((r) => html`<tr key=${r.userId}>
                  <td><b>${r.code}</b><br/><small style=${{ color: "var(--muted)" }}>${r.name} · ${r.email}</small></td>
                  <td>${r.teamId}<br/><small style=${{ color: "var(--muted)" }}>${r.role === "manager" ? "Ekip Yöneticisi" : "Temsilci"} · ${r.territory || "–"}</small></td>
                  <td><span class=${"fs-badge " + (!r.active ? "warn" : r.status === "cevrimdisi" ? "" : "ok")}>${!r.active ? "Pasif" : r.statusLabel}</span></td>
                  <td>${r.activeDeal ? html`<button type="button" class="fs-btn sm" onClick=${() => inspectDeal(r.activeDeal.id, "ozet")}>${r.activeDeal.customerName}</button>` : "–"}</td>
                  <td>${r.demoCount}</td>
                  <td><b>${tl(r.collected)}</b></td>
                  ${!teamScopeOnly && html`<td><button type="button" class=${"fs-btn sm " + (r.active ? "danger" : "success")} onClick=${() => toggleRep(r)}>${r.active ? "Oturumu Kapat" : "Aktifleştir"}</button></td>`}
                </tr>`) : html`<tr><td colspan="7" style=${{ textAlign: "center", color: "var(--muted)" }}>Henüz saha temsilcisi eklenmedi.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>`}

        ${!teamScopeOnly && tab === "ekip" && html`<div class="fs-grid2">
          <div style=${{ display: "flex", flexDirection: "column", gap: "16px" }}>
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

            ${packDrafts?.length > 0 && html`<form class="fs-panel" onSubmit=${savePacks}>
              <b>Paket Fiyatları Yönetimi (KDV Hariç)</b>
              <div style=${{ display: "flex", flexDirection: "column", gap: "10px" }}>
                ${packDrafts.map((p, idx) => html`<div key=${p.id} class="fs-subcard" style=${{ gap: "8px" }}>
                  <div class="fs-grid3">
                    <div class="fs-field">
                      <label for=${"pk-t-" + idx}>Paket Adı</label>
                      <input id=${"pk-t-" + idx} class="fs-input" value=${p.title} onInput=${(e) => setPackDrafts((prev) => prev.map((x, i) => i === idx ? { ...x, title: e.target.value } : x))}/>
                    </div>
                    <div class="fs-field">
                      <label for=${"pk-p-" + idx}>Fiyat (TL)</label>
                      <input id=${"pk-p-" + idx} class="fs-input" type="number" min="100" max="5000000" value=${p.priceTl} onInput=${(e) => setPackDrafts((prev) => prev.map((x, i) => i === idx ? { ...x, priceTl: e.target.value } : x))}/>
                    </div>
                    <div class="fs-field">
                      <label for=${"pk-d-" + idx}>Ön Ödeme %</label>
                      <input id=${"pk-d-" + idx} class="fs-input" type="number" min="10" max="100" value=${p.depositPct} onInput=${(e) => setPackDrafts((prev) => prev.map((x, i) => i === idx ? { ...x, depositPct: e.target.value } : x))}/>
                    </div>
                  </div>
                </div>`)}
              </div>
              <button type="submit" class="fs-btn primary sm" disabled=${busy === "packs"}>Paket Fiyatlarını Kaydet</button>
            </form>`}
          </div>

          <div style=${{ display: "flex", flexDirection: "column", gap: "16px" }}>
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

            <form class="fs-panel" onSubmit=${addTeam}>
              <b>Bölge / Ekip Yönetimi (${(data.teams || []).length})</b>
              <div class="fs-actions">
                ${(data.teams || []).map((t) => html`<span key=${t.id} class="fs-badge">${t.name}</span>`)}
              </div>
              <div style=${{ display: "flex", gap: "8px" }}>
                <input class="fs-input" aria-label="Yeni saha ekibi adı" value=${newTeamName} onInput=${(e) => setNewTeamName(e.target.value)} placeholder="Örn. İzmir & Ege Ekibi"/>
                <button type="submit" class="fs-btn sm" disabled=${busy === "team" || newTeamName.trim().length < 2}>Ekip Ekle</button>
              </div>
            </form>

            <div class="fs-panel">
              <b>Son Operasyon Denetim Günlüğü</b>
              <div class="fs-deal-list" style=${{ maxHeight: "240px" }}>
                ${data.recentEvents.map((ev) => html`<div key=${ev.id} class="fs-subcard" style=${{ padding: "9px 11px", fontSize: "12.5px" }}>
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
