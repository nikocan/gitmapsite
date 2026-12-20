/* Gitmapp v7.3.0 — Telefonlara Kurulabilir PWA + QR, 7/24 Bulut Rutinleri,
 * Ajan Merkezi Koordinasyonu (#ajanlar), Çift Yönlü Beceri Öğrenme ve Onaylı Web Yayını.
 */
(function (root) {
  "use strict";

  function svgToDataUrl(svgText) {
    if (!svgText) return "";
    const bytes = new TextEncoder().encode(String(svgText));
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return "data:image/svg+xml;base64," + btoa(bin);
  }

  function urlBase64ToUint8Array(base64String) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = atob(base64);
    const out = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) out[i] = rawData.charCodeAt(i);
    return out;
  }

  root.GitmappAgentCloudMobile = function ({ React, html, Icon, api, toast, go }) {
    const { useState, useEffect } = React;

    function CloudMobileStudio({ agent, auth, onReloadAgent }) {
      const [cloud, setCloud] = useState(null);
      const [bundle, setBundle] = useState(null);
      const [liveConn, setLiveConn] = useState(null);
      const [busy, setBusy] = useState("");
      const [showGuide, setShowGuide] = useState(false);

      const [rtKind, setRtKind] = useState("sabah_brifingi");
      const [rtSchedule, setRtSchedule] = useState("gunluk");
      const [rtTime, setRtTime] = useState("09:00");
      const [selectedCatalogSkill, setSelectedCatalogSkill] = useState("");
      const [pushState, setPushState] = useState(() => root.GMD?.notifyState?.() || "default");
      const [pSkillName, setPSkillName] = useState("");
      const [pSkillPrompt, setPSkillPrompt] = useState("");
      const [pSkillOut, setPSkillOut] = useState("");

      const refreshAll = async () => {
        if (!auth?.user || !agent?.id) return;
        try {
          const [cRes, mRes, lRes] = await Promise.all([
            api("GET", `/api/dot-factory/agents/${agent.id}/cloud`),
            api("GET", `/api/dot-factory/agents/${agent.id}/mobile-bundle`),
            api("GET", `/api/dot-factory/agents/${agent.id}/connectors/live`).catch(() => null),
          ]);
          setCloud(cRes);
          setBundle(mRes);
          setLiveConn(lRes?.live || null);
          if (cRes?.availableCatalogSkills?.length && !selectedCatalogSkill) {
            setSelectedCatalogSkill(cRes.availableCatalogSkills[0].id);
          }
        } catch (err) {
          toast?.(err.message);
        }
      };

      useEffect(() => {
        refreshAll();
      }, [agent?.id, auth?.user?.id]);

      if (!agent) {
        return html`<div class="acm-card"><b>Bulut & Mobil Denetim</b><p class="acm-sub">Önce bir kişisel ajan oluşturun veya seçin.</p></div>`;
      }

      const qrUrl = svgToDataUrl(bundle?.qrSvg || "");

      const toggleCloud = async () => {
        setBusy("cloud");
        try {
          const res = await api("PATCH", `/api/dot-factory/agents/${agent.id}/cloud`, { cloudActive: !(cloud?.cloudActive !== false) });
          setCloud((p) => ({ ...(p || {}), cloudActive: res.cloudActive, lastHeartbeat: res.lastHeartbeat }));
          toast?.(res.cloudActive ? "7/24 Bulut çalışması etkin" : "Bulut rutinleri duraklatıldı");
          onReloadAgent?.(agent.id);
        } catch (err) { toast?.(err.message); }
        finally { setBusy(""); }
      };

      const runNow = async (kind, routineId) => {
        setBusy("run");
        try {
          await api("POST", `/api/dot-factory/agents/${agent.id}/cloud/run`, { kind, ...(routineId ? { routineId } : {}) });
          toast?.("Bulut taraması tamamlandı ve 3B sahne güncellendi");
          await refreshAll();
          onReloadAgent?.(agent.id);
        } catch (err) { toast?.(err.message); }
        finally { setBusy(""); }
      };

      const addRoutine = async (e) => {
        e.preventDefault();
        setBusy("add-rt");
        try {
          await api("POST", `/api/dot-factory/agents/${agent.id}/routines`, {
            kind: rtKind,
            schedule: rtSchedule,
            atTime: rtTime,
          });
          toast?.("7/24 bulut rutini eklendi");
          await refreshAll();
        } catch (err) { toast?.(err.message); }
        finally { setBusy(""); }
      };

      const toggleRoutine = async (rt) => {
        try {
          await api("PATCH", `/api/dot-factory/routines/${rt.id}`, { enabled: !rt.enabled });
          await refreshAll();
        } catch (err) { toast?.(err.message); }
      };

      const removeRoutine = async (rtId) => {
        try {
          await api("DELETE", `/api/dot-factory/routines/${rtId}`);
          toast?.("Rutin kaldırıldı");
          await refreshAll();
        } catch (err) { toast?.(err.message); }
      };

      const syncHub = async () => {
        setBusy("hub");
        try {
          const r = await api("POST", `/api/dot-factory/agents/${agent.id}/hub-sync`, {});
          toast?.(`Ajan Merkezi ile eşitlendi (v${r.version})`);
          await refreshAll();
          onReloadAgent?.(agent.id);
        } catch (err) { toast?.(err.message); }
        finally { setBusy(""); }
      };

      const installPwa = async () => {
        const evt = root.GMD?.installEvt;
        if (evt && typeof evt.prompt === "function") {
          try {
            await evt.prompt();
            toast?.("Ana ekrana kurulum penceresi açıldı");
            return;
          } catch {}
        }
        setShowGuide((v) => !v);
      };

      const openStandaloneApp = () => {
        const target = bundle?.standaloneAppUrl || bundle?.pwaUrl;
        if (!target) return;
        window.open(target, "_blank", "noopener,noreferrer");
      };

      const copyLink = async () => {
        if (!bundle?.pwaUrl) return;
        try {
          await navigator.clipboard.writeText(bundle.pwaUrl);
          toast?.("Ajan kurulum bağlantısı kopyalandı");
        } catch {
          toast?.(bundle.pwaUrl);
        }
      };

      const requestNotifications = async () => {
        if (!("Notification" in window)) {
          toast?.("Bu tarayıcı push bildirimini desteklemiyor");
          return;
        }
        setBusy("push");
        try {
          const perm = await Notification.requestPermission();
          setPushState(perm);
          if (perm !== "granted") {
            toast?.("Bildirim izni verilmedi");
            return;
          }
          if ("serviceWorker" in navigator && "PushManager" in window) {
            try {
              const [{ publicKey }, reg] = await Promise.all([
                api("GET", "/api/dot-factory/push/key"),
                navigator.serviceWorker.ready,
              ]);
              if (publicKey && reg?.pushManager) {
                let sub = await reg.pushManager.getSubscription();
                if (!sub) {
                  sub = await reg.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array(publicKey),
                  });
                }
                const json = sub?.toJSON?.();
                if (json?.endpoint && json?.keys?.p256dh && json?.keys?.auth) {
                  await api("POST", "/api/dot-factory/push/subscribe", json);
                  toast?.("Mobil Push cihazı VAPID anahtarıyla bağlandı");
                  await refreshAll();
                  return;
                }
              }
            } catch {}
          }
          toast?.("Mobil bildirim izni açıldı");
        } catch (err) { toast?.(err.message); }
        finally { setBusy(""); }
      };

      const autoWireConnectors = async () => {
        setBusy("autowire");
        try {
          const r = await api("POST", `/api/dot-factory/agents/${agent.id}/connectors/auto-wire`, {});
          setLiveConn(r.live || null);
          toast?.(r.summary || "Canlı bağdaştırıcılar otomatik eşlendi");
          await refreshAll();
          onReloadAgent?.(agent.id);
        } catch (err) { toast?.(err.message); }
        finally { setBusy(""); }
      };

      const learnSkill = async () => {
        setBusy("learn");
        try {
          const r = await api("POST", `/api/dot-factory/agents/${agent.id}/skills/learn`, {});
          toast?.(`Yeni beceri öğrenildi: ${r.skill.name}`);
          await refreshAll();
        } catch (err) { toast?.(err.message); }
        finally { setBusy(""); }
      };

      const adoptCatalogSkill = async () => {
        if (!selectedCatalogSkill) return;
        setBusy("adopt");
        try {
          const r = await api("POST", `/api/dot-factory/agents/${agent.id}/skills/adopt`, { skillId: selectedCatalogSkill });
          toast?.(`Gitmapp becerisi eklendi: ${r.skill.name}`);
          await refreshAll();
        } catch (err) { toast?.(err.message); }
        finally { setBusy(""); }
      };

      const contributeSkill = async (sid) => {
        setBusy("contrib-" + sid);
        try {
          await api("POST", `/api/dot-factory/agents/${agent.id}/skills/${sid}/contribute`, {});
          toast?.("Kişisel veriler maskelendi ve Gitmapp havuzuna önerildi!");
          await refreshAll();
        } catch (err) { toast?.(err.message); }
        finally { setBusy(""); }
      };

      const resetLearning = async () => {
        setBusy("reset-learn");
        try {
          await api("DELETE", `/api/dot-factory/agents/${agent.id}/learning`);
          toast?.("Asistan öğrenme hafızası sıfırlandı.");
          onReloadAgent?.(agent.id);
        } catch (err) { toast?.(err.message || "Hafıza sıfırlanamadı."); }
        finally { setBusy(""); }
      };

      const listPersonalSkills = async () => {
        setBusy("pskill-list");
        try {
          const r = await api("POST", `/api/dot-factory/agents/${agent.id}/speak`, { message: "Becerilerim", manualSkill: true, channel: "text" });
          setPSkillOut(r?.reply || "Henüz kişisel metin becerisi yok.");
        } catch (err) { toast?.(err.message || "Liste alınamadı."); }
        finally { setBusy(""); }
      };

      const addPersonalSkill = async (e) => {
        e.preventDefault();
        const nm = pSkillName.trim();
        const pr = pSkillPrompt.trim();
        if (!nm || !pr) { toast?.("Beceri adı ve talimatı gerekli."); return; }
        setBusy("pskill-add");
        try {
          const r = await api("POST", `/api/dot-factory/agents/${agent.id}/speak`, { message: `Beceri ekle ${nm}: ${pr}`, manualSkill: true, channel: "text" });
          setPSkillOut(r?.reply || `${nm} eklendi.`);
          setPSkillName("");
          setPSkillPrompt("");
          toast?.("Şifreli kişisel beceri kaydedildi.");
        } catch (err) { toast?.(err.message || "Beceri eklenemedi."); }
        finally { setBusy(""); }
      };

      const cloudOn = cloud?.cloudActive !== false;

      return html`<section class="acm-grid" aria-label="Bulut, Mobil Kurulum ve Beceri Koordinasyonu">
        <!-- 1) Telefonlara Kurulabilir PWA & QR -->
        <article class="acm-card">
          <div class="acm-head">
            <h3><${Icon} n="phone" s=${18}/> Telefonuna Kur (PWA & QR)</h3>
            <span class=${"acm-pill " + (pushState === "granted" ? "on" : "")}>
              <${Icon} n="bell" s=${12}/> ${pushState === "granted" ? "Bildirimler Açık" : "Push Hazır"}
            </span>
          </div>
          <p class="acm-sub">Kamerayla QR kodu okutarak ya da tek dokunuşla “${agent.name}” ajanını iPhone / Android ana ekranına bağımsız uygulama gibi kur.</p>

          <div class="acm-qr-row">
            <div class="acm-qr-frame">
              ${qrUrl ? html`<img src=${qrUrl} alt="Ajan mobil kurulum QR kodu"/>` : html`<${Icon} n="device" s=${32}/>`}
            </div>
            <div style=${{ flex: "1 1 200px", display: "flex", flexDirection: "column", gap: "10px" }}>
              <div class="acm-actions">
                ${bundle?.packages?.android?.downloadUrl && html`<a
                  class="acm-btn primary"
                  href=${bundle.packages.android.downloadUrl}
                  download=${bundle.packages.android.filename || "kisisel-ajan.apk"}
                ><${Icon} n="download" s=${14}/> Android (.apk) İndir</a>`}
                ${bundle?.packages?.ios?.downloadUrl && html`<a
                  class="acm-btn"
                  href=${bundle.packages.ios.downloadUrl}
                  download=${bundle.packages.ios.filename || "kisisel-ajan.mobileconfig"}
                ><${Icon} n="device" s=${14}/> iPhone / iPad (.mobileconfig)</a>`}
                <button type="button" class="acm-btn" onClick=${openStandaloneApp}><${Icon} n="spark" s=${14}/> Tam Ekran Uygulamayı Aç</button>
                <button type="button" class="acm-btn" onClick=${installPwa}><${Icon} n="phone" s=${14}/> Tarayıcı Kurulumu (PWA)</button>
                ${bundle?.packages?.store?.downloadUrl && html`<a
                  class="acm-btn"
                  href=${bundle.packages.store.downloadUrl}
                  download=${bundle.packages.store.filename || "kisisel-ajan-capacitor.zip"}
                ><${Icon} n="code" s=${14}/> Mağaza Projesi (.zip)</a>`}
                <button type="button" class="acm-btn" onClick=${copyLink}><${Icon} n="copy" s=${14}/> Bağlantıyı Kopyala</button>
                <button type="button" class="acm-btn" onClick=${requestNotifications}><${Icon} n="bell" s=${14}/> Bildirim İzni Aç</button>
              </div>
              ${(bundle?.standaloneAppUrl || bundle?.pwaUrl) && html`<small class="acm-sub" style=${{ wordBreak: "break-all" }}>Bağlantı: ${bundle.standaloneAppUrl || bundle.pwaUrl}</small>`}
            </div>
          </div>

          ${showGuide && bundle?.installSteps && html`<div class="acm-steps" role="region" aria-label="Mobil kurulum adımları">
            <b>Ana Ekrana Ekleme Adımları</b>
            <div><b>iPhone (Safari):</b> ${(bundle.installSteps.ios || []).join(" → ")}</div>
            <div><b>Android (Chrome):</b> ${(bundle.installSteps.android || []).join(" → ")}</div>
            <div><b>Masaüstü:</b> ${(bundle.installSteps.desktop || []).join(" → ")}</div>
          </div>`}
        </article>

        <!-- 2) 7/24 Bulut & Ajan Merkezi Koordinasyonu -->
        <article class="acm-card">
          <div class="acm-head">
            <h3><${Icon} n="server" s=${18}/> 7/24 Gitmapp Bulut & Ajan Merkezi</h3>
            <button type="button" class=${"acm-btn " + (cloudOn ? "ok" : "")} disabled=${busy === "cloud"} onClick=${toggleCloud}>
              <${Icon} n=${cloudOn ? "play" : "pause"} s=${14}/> ${cloudOn ? "7/24 Bulut Aktif" : "Duraklatıldı"}
            </button>
          </div>
          <p class="acm-sub">Uygulama kapalıyken bile Gitmapp bulutu zamanlı taramaları yürütür, 3B A2UI özetleri hazırlar ve Ajan Merkezi (#ajanlar) ile koordine olur.</p>

          <div class="acm-row">
            <div class="acm-row-main">
              <b><${Icon} n="bot" s=${14}/> Ajan Merkezi Koordinasyonu</b>
              <small>${cloud?.hubSync?.synced ? `Eşitlendi · #ajanlar v${cloud.hubSync.version} (${cloud.hubSync.service})` : "Henüz Ajan Merkezi ile eşitlenmedi"}</small>
            </div>
            <div class="acm-actions">
              <button type="button" class="acm-btn primary" disabled=${busy === "hub"} onClick=${syncHub}><${Icon} n="refresh" s=${14}/> Ajan Merkezi ile Eşitle (#ajanlar)</button>
              <button type="button" class="acm-btn" onClick=${() => go?.("ajanlar")}><${Icon} n="external" s=${14}/> Ajanlar’ı Aç</button>
            </div>
          </div>

          <form class="acm-form-row" onSubmit=${addRoutine}>
            <select class="fs-select" aria-label="Bulut rutini türü" value=${rtKind} onChange=${(e) => setRtKind(e.target.value)}>
              ${(cloud?.routineKinds || [{ id: "sabah_brifingi", title: "Sabah Brifingi & Özet" }]).map((rk) => html`<option key=${rk.id} value=${rk.id}>${rk.title}</option>`)}
            </select>
            <select class="fs-select" aria-label="Çalışma sıklığı" value=${rtSchedule} onChange=${(e) => setRtSchedule(e.target.value)}>
              <option value="gunluk">Her Gün</option>
              <option value="haftalik">Haftalık</option>
              <option value="manuel">Yalnız Elle</option>
            </select>
            <input type="time" class="fs-input" aria-label="Rutin çalışma saati" value=${rtTime} onInput=${(e) => setRtTime(e.target.value)}/>
            <button type="submit" class="acm-btn primary" disabled=${busy === "add-rt"}><${Icon} n="plus" s=${14}/> Rutin Ekle</button>
          </form>

          <div class="acm-actions">
            <button type="button" class="acm-btn" disabled=${busy === "run"} onClick=${() => runNow(rtKind)}><${Icon} n="play" s=${14}/> Şimdi Bulutta Çalıştır</button>
            ${cloud?.lastHeartbeat && html`<span class="acm-pill on"><${Icon} n="clock" s=${12}/> Son Kalp Atışı: ${cloud.lastHeartbeat}</span>`}
          </div>

          <div class="acm-list" aria-label="Zamanlı bulut rutinleri">
            ${(cloud?.routines || []).map((rt) => html`<div key=${rt.id} class="acm-row">
              <div class="acm-row-main">
                <b>${rt.title}</b>
                <small>${rt.schedule === "manuel" ? "Manuel" : `${rt.schedule} · ${rt.atTime || "09:00"}`} ${rt.nextRun ? `· Sıradaki: ${rt.nextRun.slice(0, 16).replace("T", " ")}` : ""}</small>
              </div>
              <div class="acm-actions">
                <button type="button" class=${"acm-btn " + (rt.enabled ? "ok" : "")} onClick=${() => toggleRoutine(rt)}>${rt.enabled ? "Açık" : "Kapalı"}</button>
                <button type="button" class="acm-btn" aria-label=${rt.title + " rutinini şimdi çalıştır"} onClick=${() => runNow(rt.kind, rt.id)}><${Icon} n="play" s=${13}/></button>
                <button type="button" class="acm-btn danger" aria-label=${rt.title + " rutinini sil"} onClick=${() => removeRoutine(rt.id)}><${Icon} n="trash" s=${13}/></button>
              </div>
            </div>`)}
            ${(cloud?.runs || []).slice(0, 3).map((rn) => html`<div key=${rn.id} class="acm-row">
              <div class="acm-row-main">
                <b>Son Çalışma · ${rn.kind} (${rn.trigger})</b>
                <small>${rn.summary}</small>
              </div>
              <span class="acm-pill on">${rn.status}</span>
            </div>`)}
          </div>
        </article>

        <!-- 3) Çift Yönlü Beceri Öğrenme -->
        <article class="acm-card">
          <div class="acm-head">
            <h3><${Icon} n="brain" s=${18}/> Çift Yönlü Beceri Öğrenme</h3>
            <span class="acm-pill">${cloud?.skills?.length || 0} beceri</span>
          </div>
          <p class="acm-sub">Ajanın kendi iş akışından öğrendiği kalıpları kişisel verilerden (e-posta, telefon, tutar) arındırarak Gitmapp’e önerebilir veya Gitmapp becerilerini tek tıkla ajanına yükleyebilirsin.</p>

          <div class="acm-actions">
            <button type="button" class="acm-btn primary" disabled=${busy === "learn"} onClick=${learnSkill}><${Icon} n="sparkles" s=${14}/> İş Akışımdan Beceri Öğren</button>
          </div>

          <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <select class="fs-select" style=${{ flex: "1 1 220px" }} aria-label="Gitmapp beceri kataloğu" value=${selectedCatalogSkill} onChange=${(e) => setSelectedCatalogSkill(e.target.value)}>
              ${(cloud?.availableCatalogSkills || []).map((cs) => html`<option key=${cs.id} value=${cs.id}>${cs.name}</option>`)}
            </select>
            <button type="button" class="acm-btn" disabled=${busy === "adopt" || !selectedCatalogSkill} onClick=${adoptCatalogSkill}><${Icon} n="plus" s=${14}/> Beceriyi Ekle</button>
          </div>

          <div class="acm-list" aria-label="Öğrenilmiş ve eklenmiş beceriler">
            ${(cloud?.skills || []).map((sk) => html`<div key=${sk.id} class="acm-row">
              <div class="acm-row-main">
                <b>${sk.name}</b>
                <small>${sk.summary}</small>
              </div>
              <div class="acm-actions">
                ${sk.contributed ? html`<span class=${"acm-pill " + (sk.contributionStatus === "yayinda" ? "on" : "warn")}>
                  ${sk.contributionStatus === "yayinda" ? "Yayında ✓" : "Aday İncelemede"}
                </span>` : sk.source === "learned" ? html`<button type="button" class="acm-btn ok" disabled=${busy === "contrib-" + sk.id} onClick=${() => contributeSkill(sk.id)}>
                  <${Icon} n="globe" s=${13}/> Anonimleştirip Gitmapp'e Öner
                </button>` : html`<span class="acm-pill">Katalog</span>`}
              </div>
            </div>`)}
          </div>
        </article>

        <!-- 4) Onaylı Yayındaki Web Sayfaları -->
        <article class="acm-card">
          <div class="acm-head">
            <h3><${Icon} n="rocket" s=${18}/> Onaylı Yayındaki Web Sayfaları</h3>
            <span class="acm-pill on">${cloud?.publishedPages?.length || 0} canlı</span>
          </div>
          <p class="acm-sub">Ajanından “müşterilerim için teklif web sayfası yap” dediğinde hazırlanan taslaklar yalnız senin “Onayla ve Yayınla” kararınla burada canlıya çıkar.</p>

          <div class="acm-list" aria-label="Onaylı yayınlanan web sayfaları">
            ${(cloud?.publishedPages || []).length === 0 ? html`<p class="acm-sub">Henüz onaylanıp yayınlanmış bir web sayfası yok.</p>`
              : (cloud.publishedPages || []).map((pg) => html`<div key=${pg.id} class="acm-row">
                <div class="acm-row-main">
                  <b>${pg.title}</b>
                  <small>${pg.liveUrl}${Number(pg.submissionCount) > 0 ? ` · ${pg.submissionCount} form kaydı` : ""}</small>
                </div>
                <a class="acm-btn primary" href=${pg.liveUrl} target="_blank" rel="noopener noreferrer"><${Icon} n="external" s=${14}/> Canlı Aç</a>
              </div>`)}
          </div>
        </article>

        <!-- 4b) Öğrenen Asistan Hafızası & Kişisel Şifreli Metin Becerileri -->
        <article class="acm-card is-wide" aria-label="Öğrenen Asistan Hafızası ve Kişisel Beceriler">
          <div class="acm-head">
            <h3><${Icon} n="shield" s=${18}/> Öğrenen Hafıza &amp; Şifreli Metin Becerileri</h3>
            <span class="acm-pill">${agent?.learning?.milestones?.length || 0} rozet</span>
          </div>
          <div class="acm-row">
            <div class="acm-row-main">
              <b>Öğrenen Asistan Profili</b>
              <small>${agent?.learning?.domainLabel ? `Alan: ${agent.learning.domainLabel}` : "Henüz alan etiketi yok"}${agent?.learning?.interestTags?.length ? ` · İlgi: ${agent.learning.interestTags.slice(0, 4).join(", ")}` : ""} · ${Number(agent?.learning?.builtCount || 0)} kurulu modül</small>
            </div>
            <button type="button" class="acm-btn danger" disabled=${busy === "reset-learn"} onClick=${resetLearning}><${Icon} n="trash" s=${13}/> Hafızayı Sıfırla</button>
          </div>
          <p class="acm-sub">Kişisel metin becerileri şifreli saklanır ve yalnız kendi OpenRouter hesabınla çalıştırılır (ajan başına en fazla 30 beceri).</p>
          <form class="acm-form-row" onSubmit=${addPersonalSkill}>
            <input type="text" class="fs-input" aria-label="Beceri adı" placeholder="Beceri adı (örn. Özet)" value=${pSkillName} maxLength=${40} onInput=${(e) => setPSkillName(e.target.value)}/>
            <input type="text" class="fs-input" aria-label="Beceri talimatı" placeholder="Talimat (örn. Metni üç maddede özetle)" value=${pSkillPrompt} maxLength=${400} onInput=${(e) => setPSkillPrompt(e.target.value)}/>
            <button type="submit" class="acm-btn primary" disabled=${busy === "pskill-add"}><${Icon} n="plus" s=${14}/> Beceri Kaydet</button>
            <button type="button" class="acm-btn" disabled=${busy === "pskill-list"} onClick=${listPersonalSkills}>Becerilerimi Göster</button>
          </form>
          ${pSkillOut && html`<pre class="acm-sub" style=${{ whiteSpace: "pre-wrap", margin: "6px 0 0", padding: "10px 12px", borderRadius: "10px", background: "var(--surf)" }}>${pSkillOut}</pre>`}
        </article>

        <!-- 5) Otomatik Bağdaştırıcı & Canlı Senkron Merkezi -->
        <article class="acm-card is-wide" aria-label="Otomatik Bağdaştırıcı ve Canlı Senkron Merkezi">
          <div class="acm-head">
            <h3><${Icon} n="plug" s=${18}/> Otomatik Bağdaştırıcı & Canlı Senkron Merkezi</h3>
            <span class=${"acm-pill " + (liveConn?.mailInbox?.connected ? "on" : "warn")}>
              ${liveConn?.mailInbox?.connected ? "Canlı Posta Aktif" : "Dürüst Durum Denetimi"}
            </span>
          </div>
          <p class="acm-sub">Gerçek bağlı hesaplarını dürüstçe denetler (Google Giriş hiçbir zaman Gmail/Drive yerine geçmez), eksik CRM/ERP modüllerini otomatik kurar ve 3B sahne akışına işler.</p>

          <div class="acm-row">
            <div class="acm-row-main">
              <b>Google Kimlik & Posta Kutusu (#baglantilar)</b>
              <small>${liveConn ? `${liveConn.googleIdentity.label} · Posta: ${liveConn.mailInbox.label}` : "Canlı durum okunuyor..."}</small>
            </div>
            <span class=${"acm-pill " + (liveConn?.mailInbox?.connected ? "on" : "warn")}>
              ${liveConn?.mailInbox?.connected ? `${liveConn.mailInbox.accounts} Hesap` : "Posta Bağlanmadı"}
            </span>
          </div>

          <div class="acm-row">
            <div class="acm-row-main">
              <b>CRM, ERP, GitHub, MCP & Mobil Push</b>
              <small>${liveConn ? `CRM: ${liveConn.crmModules} modül · ERP: ${liveConn.erpModules} modül · GitHub: ${liveConn.github.label} · ${liveConn.mcpServers.label} · ${liveConn.pushDevices} Push cihazı` : "Modül ve bağdaştırıcılar hazırlanıyor..."}</small>
            </div>
            <span class="acm-pill on">${liveConn ? `${liveConn.crmModules + liveConn.erpModules} İş Modülü` : "Hazır"}</span>
          </div>

          <div class="acm-actions">
            <button type="button" class="acm-btn primary" disabled=${busy === "autowire"} onClick=${autoWireConnectors}><${Icon} n="sparkles" s=${14}/> Bağdaştırıcıları Otomatik Eşle</button>
            <button type="button" class="acm-btn" onClick=${() => go?.("baglantilar")}><${Icon} n="external" s=${14}/> Bağlantıları Yönet (#baglantilar)</button>
          </div>
        </article>
      </section>`;
    }

    return { CloudMobileStudio };
  };
})(typeof window !== "undefined" ? window : globalThis);
