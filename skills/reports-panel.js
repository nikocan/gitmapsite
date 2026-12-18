// Raporlar ve çıktılar sayfası: dönem ve çalıştırma raporları, yetkililer (çift onay), dil modeli kullanımı ve müdahale kaydı.
// Ana betikteki html, useState, useEffect, useRef, api, Icon, UiDialog ve copyText küresellerini çalışma anında kullanır.

const REP_FREQ_ICON = {her:"zap", kritik:"alert", haftalik:"calendar", aylik:"calendar"};
const repTime = s => { if (!s) return "—"; const d = new Date(/Z$|T/.test(s) ? s : s.replace(" ", "T") + "Z"); return d.toLocaleString("tr-TR", {dateStyle:"medium", timeStyle:"short"}); };
const repNum = n => n == null ? "—" : Number(n).toLocaleString("tr-TR");
const repMs = n => n == null ? "—" : n < 1000 ? n + " ms" : (n / 1000).toFixed(1) + " sn";

function ReportViewer({id, close, toast, recipients}) {
  const [d, setD] = useState(null), [sel, setSel] = useState([]), [busy, setBusy] = useState(false); const frame = useRef(null);
  useEffect(() => { api("GET", "/api/reports/" + id).then(setD).catch(e => toast(e.message)); }, [id]);
  const ok = (recipients || []).filter(x => x.confirmed && (!x.siteId || !d?.report.siteId || x.siteId === d.report.siteId));
  const download = () => { const b = new Blob([JSON.stringify(d.data, null, 2)], {type:"application/json"}); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = d.report.id + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  const send = async () => { setBusy(true); track("report_action", {category:"gonder"}); try { const j = await api("POST", "/api/reports/" + id + "/send", {recipients:sel}); toast(j.sent.length + " yetkiliye gönderildi"); const n = await api("GET", "/api/reports/" + id); setD(n); setSel([]); } catch (e) { toast(e.message); } finally { setBusy(false); } };
  return html`<${UiDialog} label="Rapor" width="1040px" close=${close}><div class="skill-detail rep-viewer">
    <div class="eng-head"><div><span class="erp-kicker">${d ? (d.report.kind === "calistirma" ? "Çalıştırma raporu" : "Dönem raporu") + " · " + d.report.id : "Rapor"}</span><h2>${d?.report.title || "Yükleniyor…"}</h2></div><button type="button" class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x"/></button></div>
    ${d && html`<div class="rep-actions">
        <button type="button" class="btn g s" onClick=${() => frame.current?.contentWindow?.print()}><${Icon} n="print" s=${15}/> Yazdır / PDF</button>
        <button type="button" class="btn g s" onClick=${download}><${Icon} n="download" s=${15}/> JSON indir</button>
        <button type="button" class="btn g s" onClick=${() => copyText(d.report.url, toast, "Paylaşım bağlantısı kopyalandı (90 gün geçerli)")}><${Icon} n="link" s=${15}/> Bağlantıyı kopyala</button></div>
      <iframe ref=${frame} class="rep-frame" title="Rapor önizlemesi" sandbox="allow-modals allow-same-origin" srcdoc=${d.html}></iframe>
      <section class="rep-send"><h3><${Icon} n="send" s=${16}/> Yetkililere gönder</h3>
        ${!ok.length ? html`<p class="sub">Onaylı yetkili yok. “Yetkililer” sekmesinden ekle; kişi e-postadaki bağlantıyla onaylayınca rapor alabilir.</p>` : html`
        <div class="rep-recs">${ok.map(x => html`<label key=${x.id} class=${"hub-tool" + (sel.includes(x.id) ? " on" : "")}><input type="checkbox" checked=${sel.includes(x.id)} onChange=${e => setSel(e.target.checked ? [...sel, x.id] : sel.filter(y => y !== x.id))}/><span><b>${x.name || x.email}</b><small>${x.email}${x.role ? " · " + x.role : ""} · ${x.site}</small></span></label>`)}</div>
        <button type="button" class="btn s" disabled=${!sel.length || busy} onClick=${send}>${busy ? "Gönderiliyor…" : sel.length + " yetkiliye gönder"}</button>`}
        ${d.report.sends.length > 0 && html`<p class="sub">Gönderim geçmişi: ${d.report.sends.map(s => s.email + " (" + repTime(s.created) + ")").join(", ")}</p>`}</section>`}
  </div></${UiDialog}>`;
}

function ReportsPage({go, toast, auth}) {
  const [tab, setTab] = useState(() => (location.hash.match(/[?&]sekme=(\w+)/) || [])[1] || "raporlar");
  const [list, setList] = useState(null), [recs, setRecs] = useState(null), [sites, setSites] = useState([]), [usage, setUsage] = useState(null), [days, setDays] = useState(30), [open, setOpen] = useState(""), [busy, setBusy] = useState(""), [mailOn, setMailOn] = useState(true);
  const [f, setF] = useState({siteId:"", days:30}), [r, setR] = useState({name:"", email:"", role:"BT sorumlusu", siteId:"", freq:"haftalik"}), [meta, setMeta] = useState({freq:{}, roles:[]});
  const pickTab = t => { setTab(t); history.replaceState(null, "", "#raporlar" + (t !== "raporlar" ? "?sekme=" + t : "")); };
  const loadList = () => api("GET", "/api/reports").then(j => { setList(j.reports); setMailOn(j.mail); setMeta({freq:j.freq, roles:j.roles}); }).catch(e => toast(e.message));
  const loadRecs = () => api("GET", "/api/reports/recipients").then(j => setRecs(j.recipients)).catch(e => toast(e.message));
  useEffect(() => { if (!auth?.user) return; loadList(); loadRecs(); api("GET", "/api/core/sites").then(j => setSites(j.sites)).catch(() => {}); }, [auth?.user?.id]);
  useEffect(() => { if (auth?.user && tab === "modeller") api("GET", "/api/reports/usage?days=" + days).then(setUsage).catch(e => toast(e.message)); }, [tab, days, auth?.user?.id]);
  if (!auth?.user) return html`<section class="explore csite">${typeof VisualPageHero !== "undefined" ? html`<${VisualPageHero}
    eyebrow="Raporlar ve Çıktılar · Denetim İzi"
    title="Ajanların yaptığı her iş kayıt altında"
    description="Ajanların sunucularda yaptığı denetimleri, kullandıkları dil modellerini, kredi harcamalarını ve onay kayıtlarını tek yerden raporla. Kullanmak için giriş yap."
    scene="action-center"
    steps=${[
      {title:"Rapor türünü seç",desc:"7/30/90 günlük dönem raporu ya da tek çalıştırma raporu oluştur."},
      {title:"Model ve maliyeti gör",desc:"Hangi ajanın hangi modelle ne kadar token ve kredi kullandığını şeffaf izle."},
      {title:"Paylaş veya dışa aktar",desc:"Raporu yazdır, indir ya da onaylı yetkililere otomatik gönder."}
    ]}
  />` : html`<div class="cs-hero"><div><h1>Raporlar ve çıktılar</h1><p>Ajanların sunucularda yaptığı işleri, kullandıkları dil modellerini ve teknik ayrıntıları raporla; yetkililere gönder. Kullanmak için giriş yap.</p></div></div>`}</section>`;
  const act = async (key, fn, ok) => { setBusy(key); track("report_action", {category:key}); try { const j = await fn(); if (ok) toast(typeof ok === "function" ? ok(j) : ok); return j; } catch (e) { toast(e.message); } finally { setBusy(""); } };
  const isAdm = !!auth?.user?.admin;
  const tabs = [["raporlar","Raporlar","file"], ["yeni","Yeni rapor","plus"], ["yetkililer","Yetkililer","users"], ...(isAdm ? [["modeller","Dil modelleri ve müdahaleler","cpu"]] : [])];
  return html`<section class="explore csite rep">
    ${typeof VisualPageHero !== "undefined" ? html`<${VisualPageHero}
      eyebrow="Raporlar ve Çıktılar · Denetim İzi"
      title="Ajanların yaptığı her iş kayıt altında"
      description=${isAdm ? "Sunucularda çalışan ajanların hangi dil modelini nasıl kullandığını, ne yaptığını ve kimin hangi değişikliği onayladığını raporla; yazdır, indir ya da onaylı yetkililere gönder." : "Sunucularda çalışan ajanların ne yaptığını, doğrulama özetlerini ve onay kayıtlarını incele; yazdır, indir ya da onaylı yetkililere gönder."}
      scene="action-center"
      actions=${html`<button type="button" class="btn" onClick=${() => pickTab("yeni")}><${Icon} n="plus" s=${15}/> Yeni rapor oluştur</button>`}
      steps=${[
        {title:"Hazır raporları incele",desc:"Listeden bir rapora dokunarak bulguları, doğrulama özetini ve onay izini aç."},
        {title:"Dönem raporu üret",desc:"Yeni rapor sekmesinden son 7, 30 veya 90 günün özetini tek tıkla çıkar."},
        {title:"Yetkili listesini yönet",desc:"Onaylı yetkililere kritik bulgularda veya düzenli aralıklarla özet gönder."}
      ]}
    />` : html`<div class="cs-hero"><div><span class="erp-kicker">Raporlar ve çıktılar</span><h1>Ajanların yaptığı her iş kayıt altında</h1></div></div>`}
    <div class="gm-vkpi-grid" aria-label="Rapor özeti">
      <div class="gm-vkpi"><div class="gm-vkpi-top"><b>${list?.length ?? "—"}</b><span class="gm-vkpi-icon" style=${{"--kpi-c":"#60a5fa"}}><${Icon} n="file" s=${16}/></span></div><span>Kayıtlı rapor</span><small>Oluşturulan dönem ve çalıştırma raporları</small></div>
      <div class="gm-vkpi"><div class="gm-vkpi-top"><b>${recs ? recs.filter(x => x.confirmed).length : "—"}</b><span class="gm-vkpi-icon" style=${{"--kpi-c":"#34d399"}}><${Icon} n="users" s=${16}/></span></div><span>Onaylı yetkili</span><small>Rapor paylaşımına yetkili alıcılar</small></div>
      <div class="gm-vkpi"><div class="gm-vkpi-top"><b>${recs ? recs.filter(x => !x.confirmed).length : "—"}</b><span class="gm-vkpi-icon" style=${{"--kpi-c":"#fbbf24"}}><${Icon} n="clock" s=${16}/></span></div><span>Onay bekleyen</span><small>Davetini henüz onaylamamış alıcılar</small></div>
    </div>
    ${!mailOn && html`<p class="cs-note"><${Icon} n="alert" s=${15}/><span>E-posta gönderimi yapılandırılmadı. Raporlar oluşturulur ve bağlantıyla paylaşılabilir; e-postayla göndermek için yöneticinin Yönetim › E-posta ayarını yapması gerekir.</span></p>`}
    <div class="cs-tabs" role="tablist">${tabs.map(([k, l, ic]) => html`<button type="button" role="tab" key=${k} aria-selected=${tab === k} onClick=${() => pickTab(k)}><${Icon} n=${ic} s=${15}/>${l}</button>`)}</div>

    ${tab === "raporlar" && html`<section class="box cs-card">${list === null ? html`<p class="sub">Yükleniyor…</p>` : !list.length ? html`<div class="hub-empty"><${Icon} n="file" s=${26}/><div><b>Henüz rapor yok</b><span>Dönem raporu oluştur ya da Ajan Merkezi'nde bir çalıştırmanın raporunu al.</span></div><button type="button" class="btn s" onClick=${() => pickTab("yeni")}>Rapor oluştur</button></div>` : html`
      <ul class="rep-list">${list.map(x => html`<li key=${x.id}><button type="button" class="rep-item" onClick=${() => setOpen(x.id)}>
        <span class=${"rep-kind " + x.kind}><${Icon} n=${x.kind === "calistirma" ? "bot" : "calendar"} s=${16}/></span>
        <span class="rep-main"><b>${x.title}</b><small>${x.id} · ${repTime(x.created)}${x.totals ? " · " + x.totals.runs + " çalıştırma · " + x.totals.writes + " müdahale · " + x.totals.critical + " kritik/yüksek" : x.status ? " · " + (x.status === "bitti" ? "bitti" : x.status) : ""}</small></span>
        <span class="rep-sent">${x.sends.length ? html`<${Icon} n="send" s=${13}/> ${x.sends.length}` : ""}</span></button>
        <button type="button" class="ib sm" aria-label=${"Sil: " + x.title} onClick=${() => confirm("Rapor ve paylaşım bağlantısı silinsin mi?") && act("d", () => api("DELETE", "/api/reports/" + x.id).then(loadList), "Rapor silindi")}><${Icon} n="trash" s=${14}/></button></li>`)}</ul>`}</section>`}

    ${tab === "yeni" && html`<div class="cs-grid"><section class="box cs-card"><h3><${Icon} n="calendar" s=${17}/> Dönem raporu</h3>
      <p class="sub">Seçilen dönemde sitelerin güvenlik ve SEO puanları, açık bulgular, ajan çalıştırmaları, sunucuya yapılan müdahaleler (denetim izi), kullanılan dil modelleri ve ajanların çalışma biçimi.</p>
      <label class="hub-lbl">Kapsam<select class="in" value=${f.siteId} onChange=${e => setF({...f, siteId:e.target.value})}><option value="">Tüm siteler</option>${sites.map(s => html`<option key=${s.id} value=${s.id}>${s.name}</option>`)}</select></label>
      <label class="hub-lbl">Dönem<select class="in" value=${f.days} onChange=${e => setF({...f, days:+e.target.value})}>${[7, 30, 90].map(n => html`<option key=${n} value=${n}>Son ${n} gün</option>`)}</select></label>
      <button type="button" class="btn s" disabled=${busy === "g"} onClick=${() => act("g", () => api("POST", "/api/reports", f).then(j => { loadList(); setOpen(j.report.id); return j; }), "Rapor hazır")}>${busy === "g" ? "Hazırlanıyor…" : "Raporu oluştur"}</button></section>
      <section class="box cs-card"><h3><${Icon} n="bot" s=${17}/> Çalıştırma raporu</h3><p class="sub">Tek bir ajan çalıştırmasının ayrıntılı raporu: yapılan işler, dil modeli (model, sağlayıcı, token, süre, kredi), modele gönderilen veri, bağlayıcı ve izinler.</p>
        <p class="sub">Ajan Merkezi'nde bir çalıştırmayı açıp <b>Rapor oluştur</b>'a bas. Yetkilinin sıklığı “Her ajan çalıştırmasında” ya da “Yalnız kritik/yüksek bulguda” ise bu rapor kendiliğinden gönderilir.</p>
        <button type="button" class="btn g s" onClick=${() => go("ajanlar")}>Ajan Merkezi'ne git</button></section></div>`}

    ${tab === "yetkililer" && html`<div class="cs-grid">
      <section class="box cs-card"><h3><${Icon} n="users" s=${17}/> Yetkili ekle</h3>
        <form class="cs-form" onSubmit=${e => { e.preventDefault(); act("r", () => api("POST", "/api/reports/recipients", r).then(j => { loadRecs(); setR({...r, name:"", email:""}); return j; }), j => j.confirmSent ? "Onay e-postası gönderildi; kişi onaylayınca raporlar başlar" : "Yetkili eklendi"); }}>
          <div class="hub-two"><label>Ad soyad<input class="in" value=${r.name} onInput=${e => setR({...r, name:e.target.value})} placeholder="ör. Mehmet Yılmaz"/></label><label>E-posta<input class="in" type="email" required value=${r.email} onInput=${e => setR({...r, email:e.target.value})} placeholder="bt@firma.com.tr"/></label></div>
          <div class="hub-two"><label>Rol<select class="in" value=${r.role} onChange=${e => setR({...r, role:e.target.value})}>${meta.roles.map(x => html`<option key=${x}>${x}</option>`)}</select></label>
            <label>Site<select class="in" value=${r.siteId} onChange=${e => setR({...r, siteId:e.target.value})}><option value="">Tüm siteler</option>${sites.map(s => html`<option key=${s.id} value=${s.id}>${s.name}</option>`)}</select></label></div>
          <label>Ne zaman rapor alsın?<select class="in" value=${r.freq} onChange=${e => setR({...r, freq:e.target.value})}>${Object.entries(meta.freq).map(([k, l]) => html`<option key=${k} value=${k}>${l}</option>`)}</select></label>
          <button class="btn s" disabled=${busy === "r"}>Ekle ve onay iste</button></form>
        <p class="sub">Kişiye bir onay e-postası gider; onaylamadan hiçbir rapor gönderilmez. Her raporda abonelikten çıkma bağlantısı bulunur (KVKK ve istenmeyen ileti kuralları).</p></section>
      <section class="box cs-card"><h3>Yetkililer</h3>${recs === null ? html`<p class="sub">Yükleniyor…</p>` : !recs.length ? html`<p class="sub">Henüz yetkili yok.</p>` : html`<ul class="hub-vers">${recs.map(x => html`<li key=${x.id}>
        <b>${x.name || x.email}</b><span>${x.email}${x.role ? " · " + x.role : ""} · ${x.site}<br/><small><${Icon} n=${REP_FREQ_ICON[x.freq] || "calendar"} s=${12}/> ${meta.freq[x.freq]}${x.lastSent ? " · son gönderim " + repTime(x.lastSent) : ""}</small></span>
        <span class=${"cs-badge " + (x.confirmed ? "ok" : "warn")}>${x.confirmed ? "Onaylı" : "Onay bekliyor"}</span>
        ${!x.confirmed && html`<button type="button" class="chip" onClick=${() => act("rs", () => api("POST", "/api/reports/recipients/" + x.id + "/resend"), "Onay e-postası yeniden gönderildi")}>Yeniden gönder</button>`}
        <button type="button" class="chip" onClick=${() => confirm(x.email + " yetkililerden çıkarılsın mı?") && act("rd", () => api("DELETE", "/api/reports/recipients/" + x.id).then(loadRecs), "Yetkili çıkarıldı")}>Çıkar</button></li>`)}</ul>`}</section></div>`}

    ${isAdm && tab === "modeller" && html`<div class="cs-grid">
      <section class="box cs-card hub-wide"><div class="hub-row-h"><h3><${Icon} n="cpu" s=${17}/> Kullanılan dil modelleri</h3><select class="in rep-days" aria-label="Dönem" value=${days} onChange=${e => setDays(+e.target.value)}>${[7, 30, 90].map(n => html`<option key=${n} value=${n}>Son ${n} gün</option>`)}</select></div>
        ${!usage ? html`<p class="sub">Yükleniyor…</p>` : html`<div class="hub-kpis rep-kpis"><div><b>${usage.totals.runs}</b><span>ajan çalıştırması</span></div><div><b>${repNum(usage.totals.tokens)}</b><span>token</span></div><div><b>${repNum(usage.totals.credits)}</b><span>kredi</span></div><div><b>${usage.totals.tasks}</b><span>sunucu görevi</span></div><div><b>${usage.totals.writes}</b><span>değişiklik</span></div></div>
          ${!usage.models.length ? html`<p class="sub">Bu dönemde dil modeli çağrısı yok; ajanlar kural tabanlı rapor üretti.</p>` : html`<div class="rep-table"><table><thead><tr><th>Model</th><th>Sağlayıcı</th><th>Çağrı</th><th>Token</th><th>Kredi</th><th>Ort. süre</th><th>Kullananlar</th></tr></thead><tbody>${usage.models.map(m => html`<tr key=${m.model + m.provider}><td><code>${m.model}</code></td><td>${m.provider || "—"}</td><td>${m.calls}</td><td>${repNum(m.tokens)}</td><td>${repNum(m.credits)}</td><td>${repMs(m.avgMs)}</td><td>${m.agents.join(", ")}</td></tr>`)}</tbody></table></div>`}`}</section>
      ${usage && html`<section class="box cs-card hub-wide"><h3><${Icon} n="bot" s=${17}/> Ajanların çalışma biçimi</h3>${!usage.agents.length ? html`<p class="sub">Bu dönemde çalışan ajan yok.</p>` : html`<div class="rep-table"><table><thead><tr><th>Ajan</th><th>Sürüm</th><th>Düzey / mod</th><th>Araçlar</th><th>Değişiklik</th></tr></thead><tbody>${usage.agents.map(a => html`<tr key=${a.name}><td><b>${a.name}</b></td><td>v${a.version}</td><td>${HUB_TIER[a.tier] || a.tier}</td><td>${a.tools.map(t => GitmappAgents.tools[t]?.name || t).join(", ")}</td><td>${a.allowWrite ? "Dal + yama önerir" : "Yalnız bulgu"}</td></tr>`)}</tbody></table></div>`}
        <p class="sub">Tüm ajanlar salt okunur çalışır. Modele yalnız tarama bulguları ve maskelenmiş görev çıktıları gönderilir; .env ve anahtar değerleri gönderilmez.</p></section>
      <section class="box cs-card hub-wide"><h3><${Icon} n="history" s=${17}/> Son çalıştırmalar</h3>${!usage.runs.length ? html`<p class="sub">Çalıştırma yok.</p>` : html`<div class="rep-table"><table><thead><tr><th>Tarih</th><th>Ajan</th><th>Site</th><th>Model</th><th>Token</th><th>Süre</th><th>Puan</th></tr></thead><tbody>${usage.runs.map(x => html`<tr key=${x.id}><td>${repTime(x.created)}</td><td>${x.agent}</td><td>${x.site}</td><td>${x.model ? html`<code>${x.model}</code>` : html`<span class="sub">Kural tabanlı</span>`}</td><td>${repNum(x.tokens || null)}</td><td>${repMs(x.durationMs)}</td><td>${x.score ?? "—"}</td></tr>`)}</tbody></table></div>`}</section>
      <section class="box cs-card hub-wide"><h3><${Icon} n="edit" s=${17}/> Sunucuya müdahaleler</h3>${!usage.interventions.length ? html`<p class="sub">Bu dönemde sunucuda değişiklik yapılmadı.</p>` : html`<div class="rep-table"><table><thead><tr><th>Tarih</th><th>Site</th><th>İşlem</th><th>Ayrıntı</th><th>Onaylayan</th><th>Sonuç</th></tr></thead><tbody>${usage.interventions.map((x, i) => html`<tr key=${i}><td>${repTime(x.created)}</td><td>${x.site}</td><td><b>${x.name}</b></td><td>${x.detail}</td><td>${x.by}</td><td>${x.ok == null ? "Bekliyor" : x.ok ? "Başarılı" : "Hata: " + (x.error || "")}</td></tr>`)}</tbody></table></div>`}</section>`}
    </div>`}
    ${open && html`<${ReportViewer} id=${open} recipients=${recs} toast=${toast} close=${() => { setOpen(""); loadList(); if (tab === "yeni") pickTab("raporlar"); }}/>`}
  </section>`;
}
