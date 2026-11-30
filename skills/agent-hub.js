// Ajan Merkezi sayfası: hizmet başına uzman ajanları oluştur, yetiştir (talimat, araç, beceri, sınav, sürüm), görevlendir ve çalıştır.
// Ana betikteki html, useState, useEffect, useMemo, api, Icon, UiDialog, businessSkills ve GitmappFinder küresellerini çalışma anında kullanır.

const HUB_SCHED = {manuel:"Elle", gunluk:"Her gün", haftalik:"Her hafta"};
const HUB_TIER = {hizli:"Hızlı (ekonomik)", dengeli:"Dengeli", guclu:"Güçlü (derin analiz)"};
const HUB_STEP = {tamam:["Tamam","ok"], hata:["Hata","bad"], atlandi:["Atlandı","skip"], bekliyor:["Bekliyor","wait"], "zaman-asimi":["Zaman aşımı","bad"]};
const hubSvc = (meta, id) => meta.services.find(s => s.id === id) || {name:id, icon:"bot", color:"#999"};
const hubTime = s => { if (!s) return "—"; const d = new Date(/Z$|T/.test(s) ? s : s.replace(" ", "T") + "Z"); const m = Math.round((Date.now() - d) / 60000); return m < 1 ? "az önce" : m < 60 ? m + " dk önce" : m < 1440 ? Math.round(m / 60) + " sa önce" : d.toLocaleDateString("tr-TR"); };

function HubAvatar({svc, s = 40}) { return html`<span class="hub-av" style=${{"--c":svc.color, width:s, height:s}}><${Icon} n=${svc.icon} s=${Math.round(s * .48)}/></span>`; }
function HubMeter({value, label}) { const v = value ?? 0; const c = v >= 80 ? "#51cf66" : v >= 60 ? "#ffd43b" : "#ff8787";
  return html`<span class="hub-meter" title=${label}><span class="hub-bar"><i style=${{width:v + "%", background:c}}></i></span><b>${value == null ? "—" : v}</b></span>`; }

function HubCreate({meta, close, onDone, toast}) {
  const [busy, setBusy] = useState("");
  const make = async (body, key) => { setBusy(key); track("hub_action", {category:"olustur:" + (body.template || body.service)}); try { const j = await api("POST", "/api/hub/agents", body); toast(j.agent.name + " oluşturuldu"); onDone(j.agent.id); } catch (e) { toast(e.message); } finally { setBusy(""); } };
  return html`<${UiDialog} label="Yeni ajan" width="820px" close=${close}><div class="skill-detail">
    <div class="eng-head"><div><span class="erp-kicker">Ajan Merkezi</span><h2>Hangi hizmet için ajan?</h2></div><button type="button" class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x"/></button></div>
    <p>Eğitilmiş bir şablondan başla; talimatını, araçlarını ve sınavlarını sonra kendi şirketine göre yetiştir.</p>
    <div class="hub-tpls">${meta.templates.map(t => { const svc = hubSvc(meta, t.service); return html`<button type="button" key=${t.id} class="hub-tpl" disabled=${!!busy} onClick=${() => make({template:t.id}, t.id)}>
      <span class="hub-tpl-top"><${HubAvatar} svc=${svc} s=${36}/><span><b>${t.name}</b><small>${svc.name}</small></span></span><span>${t.tagline}</span>
      <small>${t.tools.map(x => meta.tools[x].name).join(" · ")}</small><em>${busy === t.id ? "Oluşturuluyor…" : t.evals + " sınav · " + HUB_TIER[t.tier]}</em></button>`; })}</div>
    <details class="erp-src"><summary>Boş ajan oluştur</summary><div class="adapter-actions">${meta.services.map(s => html`<button type="button" class="chip" key=${s.id} disabled=${!!busy} onClick=${() => make({service:s.id}, "b-" + s.id)}>+ ${s.name}</button>`)}</div></details>
  </div></${UiDialog}>`;
}

function HubRun({id, close, toast, onChange}) {
  const [r, setR] = useState(null), [note, setNote] = useState("");
  const load = () => api("GET", "/api/hub/runs/" + id).then(j => setR(j.run)).catch(e => toast(e.message));
  useEffect(() => { load(); }, [id]);
  useEffect(() => { if (r?.status !== "calisiyor") return; const t = setInterval(load, 1500); return () => clearInterval(t); }, [r?.status]);
  const vote = good => api("POST", "/api/hub/runs/" + id + "/feedback", {good, note}).then(() => { toast(good ? "Teşekkürler · ajan bunu iyi örnek olarak sayacak" : "Not kaydedildi · Yetiştir › İyileştir ile ajan bu notlardan öğrenir"); load(); onChange?.(); }).catch(e => toast(e.message));
  return html`<${UiDialog} label="Çalıştırma raporu" width="760px" close=${close}><div class="skill-detail">
    <div class="eng-head"><div><span class="erp-kicker">${r ? r.site + " · " + (r.trigger === "zamanlama" ? "zamanlanmış" : "elle") + " · v" + r.version : "Rapor"}</span><h2>${!r ? "Yükleniyor…" : r.status === "calisiyor" ? "Ajan çalışıyor…" : r.status === "hata" ? "Çalıştırma hata verdi" : "Rapor"}</h2></div><button type="button" class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x"/></button></div>
    ${r && html`<ol class="hub-steps">${r.steps.map((s, i) => html`<li key=${i} class=${"st-" + (HUB_STEP[s.status]?.[1] || "wait")}><span>${HUB_STEP[s.status]?.[0] || s.status}</span><b>${s.name}</b><small>${s.summary || ""}</small></li>`)}
        ${r.status === "calisiyor" && html`<li class="st-wait"><span>…</span><b>Devam ediyor</b><small>Sunucu görevleri bağlayıcıdan bekleniyor</small></li>`}</ol>
      ${r.meta && html`<details class="erp-src" open><summary>Teknik bilgiler ve çalışma biçimi</summary><div class="hub-tech">
        <div><span>Dil modeli</span><b>${r.meta.model ? r.meta.model.model : "Kullanılmadı (kural tabanlı)"}</b></div>
        ${r.meta.model && html`<div><span>Sağlayıcı · mod</span><b>${r.meta.model.provider || "—"} · ${r.meta.agent.kind === "build" ? "tam analiz" : "ekonomik"}</b></div>
          <div><span>Token (girdi / çıktı / toplam)</span><b>${repNum(r.meta.model.tokens?.prompt)} / ${repNum(r.meta.model.tokens?.completion)} / ${repNum(r.meta.model.tokens?.total)}</b></div>
          <div><span>Model süresi · kredi</span><b>${repMs(r.meta.model.ms)} · ${repNum(r.meta.model.credits)}</b></div>
          <div><span>Modele gönderilen veri</span><b>${r.meta.evidenceKb} KB · ${(r.meta.sent || []).join(", ")}</b></div>`}
        <div><span>Çalışma modu</span><b>Salt okunur${r.meta.agent.allowWrite ? " · yama önerir" : ""} · ${r.meta.mode.trigger === "zamanlama" ? "zamanlanmış" : "elle"}</b></div>
        <div><span>Toplam süre</span><b>${repMs(r.meta.durationMs)}</b></div>
        <div><span>Ajan sürümü · düzey</span><b>v${r.meta.agent.version} · ${HUB_TIER[r.meta.agent.tier] || r.meta.agent.tier}</b></div>
        ${r.meta.connector && html`<div><span>Bağlayıcı</span><b>${r.meta.connector.host || "?"} · v${r.meta.connector.version || "?"} · yazma ${r.meta.connector.policy?.allow_write ? "açık" : "kapalı"}</b></div>`}
      </div></details>`}
      ${r.report && html`<div class="cs-md">${r.report}</div>`}
      ${r.status !== "calisiyor" && html`<div class="adapter-actions"><button type="button" class="btn g s" onClick=${() => api("POST", "/api/reports/run/" + id).then(j => { toast("Rapor hazır · Raporlar ve çıktılar sayfasına eklendi"); window.open(j.report.url, "_blank", "noopener"); }).catch(e => toast(e.message))}><${Icon} n="file" s=${14}/> Rapor oluştur</button></div>`}
      ${r.status !== "calisiyor" && html`<div class="hub-fb"><input class="in" aria-label="Geri bildirim notu" placeholder="Not (ör. düzeltme örneği eksikti)" value=${note} onInput=${e => setNote(e.target.value)}/>
        <button type="button" class=${"btn s" + (r.feedback === 1 ? "" : " g")} onClick=${() => vote(true)}>👍 İşe yaradı</button><button type="button" class=${"btn s" + (r.feedback === -1 ? "" : " g")} onClick=${() => vote(false)}>👎 Geliştirilmeli</button></div>`}`}
  </div></${UiDialog}>`;
}

function HubTrain({d, meta, reload, toast}) {
  const a = d.agent; const [cfg, setCfg] = useState(a.config), [note, setNote] = useState(""), [busy, setBusy] = useState(""), [exam, setExam] = useState(null), [sq, setSq] = useState("");
  useEffect(() => setCfg(a.config), [a.version]);
  const dirty = JSON.stringify(cfg) !== JSON.stringify(a.config);
  const run = async (key, fn, ok) => { setBusy(key); track("hub_action", {category:"yetistir:" + key}); try { const j = await fn(); if (ok) toast(typeof ok === "function" ? ok(j) : ok); await reload(); return j; } catch (e) { toast(e.message); } finally { setBusy(""); } };
  const setEval = (i, k, v) => setCfg({...cfg, evals:cfg.evals.map((e, j) => j === i ? {...e, [k]:v} : e)});
  const skillIx = useMemo(() => GitmappFinder.createIndex(businessSkills.map(s => ({id:s.id, n:s.n, d:s.d, kw:s.kw || "", group:s.group || ""})), {n:3, kw:2.4, group:1.4, d:1.2}), []);
  const found = sq.trim() ? skillIx.search(sq, {limit:8}).map(r => r.doc).filter(s => !cfg.skills.includes(s.id)) : [];
  const skillName = id => businessSkills.find(s => s.id === id)?.n || id;
  const last = exam || d.versions.find(v => v.version === a.version)?.report;
  return html`<div class="hub-train">
    <section class="box cs-card"><div class="hub-row-h"><h3><${Icon} n="target" s=${17}/> Yetiştirme durumu</h3>
      <span class="hub-score-l">Sınav puanı <${HubMeter} value=${a.eval} label="Sınav"/></span><span class="hub-score-l">Yapılandırma <${HubMeter} value=${a.lint} label="Yapılandırma"/></span></div>
      ${d.lintIssues.length > 0 && html`<ul class="hub-issues">${d.lintIssues.map((x, i) => html`<li key=${i}><b>−${x.pts}</b> ${x.msg}</li>`)}</ul>`}
      <div class="adapter-actions"><button type="button" class="btn s" disabled=${!!busy || dirty} title=${dirty ? "Önce kaydet" : ""} onClick=${() => run("ex", () => api("POST", "/api/hub/agents/" + a.id + "/eval").then(j => (setExam(j), j)), j => "Sınav puanı " + j.score + (j.ai ? "" : " (yalnız yapılandırma; senaryo sınavı için yapay zekâ gerekli)"))}>${busy === "ex" ? "Sınav yapılıyor…" : "Sınavı çalıştır"}</button>
        <button type="button" class="btn g s" disabled=${!!busy || dirty || !meta.ai} title=${meta.ai ? "" : "Platform yapay zekâsı gerekli"} onClick=${() => run("im", () => api("POST", "/api/hub/agents/" + a.id + "/improve"), j => j.kept ? "Yeni talimat sınavı geçti: " + j.before + " → " + j.after : "Yeni talimat geride kaldı (" + j.after + " < " + j.before + "), önceki sürüm geri yüklendi")}>${busy === "im" ? "Ajan öğreniyor…" : "Geri bildirimden iyileştir"}</button></div>
      ${last?.cases?.length > 0 && html`<ul class="hub-cases">${last.cases.map((c, i) => html`<li key=${i}><${HubMeter} value=${c.score} label=${c.name}/><b>${c.name}</b><small>${c.miss.length ? "Eksik: " + c.miss.join(", ") : "Tüm beklenen kavramlar var"}${c.bad.length ? " · Yasaklı: " + c.bad.join(", ") : ""}</small></li>`)}</ul>`}</section>

    <section class="box cs-card"><h3><${Icon} n="bookOpen" s=${17}/> Talimat</h3>
      <textarea class="in hub-ins" aria-label="Ajan talimatı" value=${cfg.instructions} onInput=${e => setCfg({...cfg, instructions:e.target.value})}></textarea>
      <div class="hub-two"><label>Düzey<select class="in" value=${cfg.tier} onChange=${e => setCfg({...cfg, tier:e.target.value})}>${Object.entries(HUB_TIER).map(([k, l]) => html`<option key=${k} value=${k}>${l}</option>`)}</select></label>
        <label class="finder-switch"><input type="checkbox" checked=${cfg.allowWrite} onChange=${e => setCfg({...cfg, allowWrite:e.target.checked})}/><span>Dalda değişiklik önerisi (yama) yazabilir</span></label></div>
      <p class="sub">Ajan çalıştırmaları her zaman salt okunurdur. Bu seçenek yalnız rapora dal adı, yama ve geri alma planı yazmasına izin verir; uygulama Core Agent'ta insan onayıyla yapılır.</p></section>

    <section class="box cs-card"><h3><${Icon} n="wrench" s=${17}/> Araçlar</h3><div class="hub-tools">${Object.entries(meta.tools).map(([k, t]) => html`<label key=${k} class=${"hub-tool" + (cfg.tools.includes(k) ? " on" : "")}>
      <input type="checkbox" aria-label=${t.name} checked=${cfg.tools.includes(k)} onChange=${e => setCfg({...cfg, tools:e.target.checked ? [...cfg.tools, k] : cfg.tools.filter(x => x !== k)})}/><span><b>${t.name}</b><small>${t.desc}${t.needs === "agent" ? " · bağlayıcı gerekir" : t.needs === "verified" ? "" : ""}</small></span></label>`)}</div></section>

    <section class="box cs-card"><h3><${Icon} n="brain" s=${17}/> Beceriler</h3><p class="sub">ERP modülleri ve iş süreçlerinden ajanın uzmanlığına eklenecek bilgiler. Arama beceri bulma motorunu kullanır.</p>
      <div class="adapter-actions">${cfg.skills.map(id => html`<button type="button" class="chip on" key=${id} onClick=${() => setCfg({...cfg, skills:cfg.skills.filter(x => x !== id)})}>✓ ${skillName(id)} ×</button>`)}${!cfg.skills.length && html`<span class="sub">Beceri yok.</span>`}</div>
      <label class="skm-q"><${Icon} n="search" s=${15}/><input aria-label="Beceri ara" placeholder="Beceri ara: bordro, e-fatura, stok…" value=${sq} onInput=${e => setSq(e.target.value)}/></label>
      ${found.length > 0 && html`<div class="adapter-actions">${found.map(s => html`<button type="button" class="chip" key=${s.id} onClick=${() => { setCfg({...cfg, skills:[...cfg.skills, s.id].slice(0, 12)}); setSq(""); }}>+ ${s.n}</button>`)}</div>`}</section>

    <section class="box cs-card hub-wide"><div class="hub-row-h"><h3><${Icon} n="check" s=${17}/> Sınav senaryoları</h3><button type="button" class="btn g s" onClick=${() => setCfg({...cfg, evals:[...cfg.evals, {name:"Yeni senaryo", scenario:"", must:[], never:[]}]})}>+ Senaryo</button></div>
      <p class="sub">Ajana bir kanıt verilir; yanıtında “beklenen” kavramlardan her biri (| ile alternatif) geçmeli, “yasaklı” ifadeler geçmemeli.</p>
      ${cfg.evals.map((e, i) => html`<div class="hub-eval" key=${i}>
        <div class="hub-two"><input class="in" aria-label="Senaryo adı" value=${e.name} onInput=${x => setEval(i, "name", x.target.value)}/><button type="button" class="btn g s" onClick=${() => setCfg({...cfg, evals:cfg.evals.filter((_, j) => j !== i)})}>Sil</button></div>
        <textarea class="in" aria-label="Senaryo kanıtı" rows="2" placeholder="Kanıt: ör. Tarama: /.env herkese açık…" value=${e.scenario} onInput=${x => setEval(i, "scenario", x.target.value)}></textarea>
        <div class="hub-two"><input class="in" aria-label="Beklenen kavramlar" placeholder="Beklenen (virgülle): iptal|yenile, nginx" value=${e.must.join(", ")} onInput=${x => setEval(i, "must", x.target.value.split(",").map(y => y.trim()).filter(Boolean))}/>
          <input class="in" aria-label="Yasaklı ifadeler" placeholder="Yasaklı (virgülle)" value=${e.never.join(", ")} onInput=${x => setEval(i, "never", x.target.value.split(",").map(y => y.trim()).filter(Boolean))}/></div></div>`)}</section>

    <div class="hub-save" role="region" aria-label="Kaydet"><input class="in" aria-label="Sürüm notu" placeholder="Sürüm notu (isteğe bağlı)" value=${note} onInput=${e => setNote(e.target.value)}/>
      <button type="button" class="btn g s" disabled=${!dirty} onClick=${() => setCfg(a.config)}>Vazgeç</button>
      <button type="button" class="btn s" disabled=${!dirty || !!busy} onClick=${() => run("sv", () => api("PUT", "/api/hub/agents/" + a.id, {config:cfg, note}).then(j => (setNote(""), setExam(null), j)), j => "v" + j.version + " kaydedildi · yapılandırma " + j.lint.score)}>${dirty ? "Yeni sürüm olarak kaydet" : "Değişiklik yok"}</button></div>

    <section class="box cs-card hub-wide"><h3><${Icon} n="history" s=${17}/> Sürümler</h3><ul class="hub-vers">${d.versions.map(v => html`<li key=${v.id} class=${v.version === a.version ? "on" : ""}>
      <b>v${v.version}</b><span>${{sablon:"Şablon", elle:"Elle", iyilestirme:"İyileştirme", "geri-alma":"Geri alma"}[v.origin] || v.origin}${v.note ? " · " + v.note : ""}</span>
      <small>Yapılandırma ${v.lint ?? "—"} · Sınav ${v.eval ?? "—"} · ${hubTime(v.created)}</small>
      ${v.version !== a.version && html`<button type="button" class="chip" onClick=${() => run("r" + v.version, () => api("POST", "/api/hub/agents/" + a.id + "/restore", {version:v.version}), "v" + v.version + " geri yüklendi")}>Geri yükle</button>`}</li>`)}</ul></section>
  </div>`;
}

function HubAgent({id, meta, back, toast, go}) {
  const [d, setD] = useState(null), [tab, setTab] = useState("genel"), [sites, setSites] = useState([]), [site, setSite] = useState(""), [qn, setQn] = useState(""), [open, setOpen] = useState(""), [asg, setAsg] = useState({site:"", schedule:"haftalik", startNow:false});
  const load = () => api("GET", "/api/hub/agents/" + id).then(setD).catch(e => toast(e.message));
  useEffect(() => { load(); api("GET", "/api/core/sites").then(j => { setSites(j.sites); if (j.sites[0]) { setSite(j.sites[0].id); setAsg(x => ({...x, site:j.sites[0].id})); } }).catch(() => {}); }, [id]);
  const running = d?.runs.some(r => r.status === "calisiyor");
  useEffect(() => { if (!running) return; const t = setInterval(load, 2000); return () => clearInterval(t); }, [running]);
  if (!d) return html`<div class="csite"><p class="sub">Yükleniyor…</p></div>`;
  const a = d.agent, svc = hubSvc(meta, a.service);
  const startRun = () => (track("hub_action", {category:"calistir:" + a.service}), api("POST", "/api/hub/agents/" + a.id + "/run", {siteId:site, question:qn}).then(j => { setOpen(j.run); setQn(""); load(); }).catch(e => toast(e.message)));
  const noSites = !sites.length;
  return html`<div class="csite hub-agent">
    <div class="cs-site-head"><button type="button" class="btn g s" onClick=${back}><${Icon} n="arrowLeft" s=${15}/> Ajanlar</button>
      <${HubAvatar} svc=${svc} s=${48}/><div class="cs-site-title"><h2>${a.name}</h2><span>${svc.name} · v${a.version} · ${a.tagline || ""}</span></div>
      <div class="cs-badges"><span class=${"cs-badge " + (a.status === "yayinda" ? "ok" : "warn")}>${a.status === "yayinda" ? "Görevde" : "Durduruldu"}</span>
        <button type="button" class="chip" onClick=${() => api("POST", "/api/hub/agents/" + a.id + "/status", {status:a.status === "yayinda" ? "durduruldu" : "yayinda"}).then(load)}>${a.status === "yayinda" ? "Durdur" : "Göreve al"}</button>
        <button type="button" class="chip" onClick=${() => confirm(a.name + " ve tüm geçmişi silinsin mi?") && api("DELETE", "/api/hub/agents/" + a.id).then(() => { toast("Ajan silindi"); back(); })}>Sil</button></div></div>
    <div class="cs-tabs" role="tablist">${[["genel","Genel","home"],["yetistir","Yetiştir","target"],["gorev","Görevlendirme","calendar"],["gecmis","Çalıştırmalar","history"]].map(([k, l, ic]) => html`<button type="button" role="tab" key=${k} aria-selected=${tab === k} onClick=${() => setTab(k)}><${Icon} n=${ic} s=${15}/>${l}</button>`)}</div>

    ${tab === "genel" && html`<div class="cs-grid">
      <section class="box cs-card"><h3><${Icon} n="play" s=${17}/> Şimdi çalıştır</h3>
        ${noSites ? html`<p class="sub">Önce Core Agent'ta bir site bağla.</p><button type="button" class="btn s" onClick=${() => go("core")}>Core Agent'a git</button>` : html`
        <label class="hub-lbl">Site<select class="in" value=${site} onChange=${e => setSite(e.target.value)}>${sites.map(s => html`<option key=${s.id} value=${s.id}>${s.name}${s.agent ? "" : " (bağlayıcısız)"}</option>`)}</select></label>
        <label class="hub-lbl">İstek (isteğe bağlı)<input class="in" placeholder="ör. ödeme sayfası neden yavaş?" value=${qn} onInput=${e => setQn(e.target.value)}/></label>
        <button type="button" class="btn s" disabled=${a.status !== "yayinda"} onClick=${startRun}>${a.name} çalışsın</button>
        <p class="sub">Salt okunur çalışır: ${a.tools.map(t => meta.tools[t]?.name).join(", ")}${meta.ai ? " ve yapay zekâ analizi." : ". Yapay zekâ yapılandırılmadığı için kural tabanlı özet üretilir."}</p>`}</section>
      <section class="box cs-card"><h3><${Icon} n="chart" s=${17}/> Karne</h3><div class="hub-kpis">
        <div><b>${a.runs}</b><span>çalıştırma</span></div><div><b>${a.up}/${a.down}</b><span>👍 / 👎</span></div><div><b>${a.eval ?? "—"}</b><span>sınav puanı</span></div><div><b>${a.sites}</b><span>görevli site</span></div></div>
        ${a.down > 0 && html`<p class="sub">${a.down} olumsuz geri bildirim var. Yetiştir › Geri bildirimden iyileştir ile ajan bu notlardan öğrenir.</p>`}</section>
      <section class="box cs-card hub-wide"><h3>Son çalıştırmalar</h3>${d.runs.length ? html`<ul class="cs-hist">${d.runs.slice(0, 5).map(r => html`<li key=${r.id}><button type="button" class="cs-find-t" onClick=${() => setOpen(r.id)}><span class=${"cs-st st-" + (r.status === "calisiyor" ? "wait" : r.status === "hata" ? "bad" : "ok")}>${r.status === "calisiyor" ? "Çalışıyor" : r.status === "hata" ? "Hata" : "Bitti"}</span><b>${r.site}</b><small>${r.score != null ? "puan " + r.score + " · " : ""}${r.feedback === 1 ? "👍 · " : r.feedback === -1 ? "👎 · " : ""}${hubTime(r.created)}</small></button></li>`)}</ul>` : html`<p class="sub">Henüz çalıştırılmadı.</p>`}</section>
    </div>`}
    ${tab === "yetistir" && html`<${HubTrain} d=${d} meta=${meta} reload=${load} toast=${toast}/>`}
    ${tab === "gorev" && html`<div class="cs-grid"><section class="box cs-card hub-wide"><h3><${Icon} n="calendar" s=${17}/> Görevli olduğu siteler</h3>
      ${d.assignments.length ? html`<ul class="hub-vers">${d.assignments.map(x => html`<li key=${x.id}><b>${x.site}</b><span>${HUB_SCHED[x.schedule]}${x.nextRun ? " · sıradaki " + new Date(x.nextRun).toLocaleString("tr-TR", {dateStyle:"short", timeStyle:"short"}) : ""}</span><small>Son: ${hubTime(x.lastRun)}</small>
        <button type="button" class="chip" onClick=${() => api("DELETE", "/api/hub/assign/" + x.id).then(() => { toast("Görevlendirme kaldırıldı"); load(); })}>Kaldır</button></li>`)}</ul>` : html`<p class="sub">Henüz görevlendirme yok.</p>`}
      ${noSites ? html`<p class="sub">Önce Core Agent'ta bir site bağla.</p>` : html`<div class="cs-row"><select class="in" aria-label="Görev sitesi" value=${asg.site} onChange=${e => setAsg({...asg, site:e.target.value})}>${sites.map(s => html`<option key=${s.id} value=${s.id}>${s.name}</option>`)}</select>
        <select class="in" aria-label="Sıklık" value=${asg.schedule} onChange=${e => setAsg({...asg, schedule:e.target.value})}>${Object.entries(HUB_SCHED).map(([k, l]) => html`<option key=${k} value=${k}>${l}</option>`)}</select>
        <label class="finder-switch"><input type="checkbox" checked=${asg.startNow} onChange=${e => setAsg({...asg, startNow:e.target.checked})}/><span>İlk çalıştırma hemen</span></label>
        <button type="button" class="btn s" onClick=${() => api("POST", "/api/hub/agents/" + a.id + "/assign", {siteId:asg.site, schedule:asg.schedule, startNow:asg.startNow}).then(() => { toast("Ajan göreve atandı"); load(); }).catch(e => toast(e.message))}>Göreve ata</button></div>`}
      <p class="sub">Zamanlanmış çalıştırmalar da salt okunurdur ve senin kredinden düşer. Durdurulan ajan zamanlamada çalışmaz.</p></section></div>`}
    ${tab === "gecmis" && html`<div class="cs-grid"><section class="box cs-card hub-wide"><h3>Çalıştırmalar</h3>${d.runs.length ? html`<ul class="cs-hist">${d.runs.map(r => html`<li key=${r.id}><button type="button" class="cs-find-t" onClick=${() => setOpen(r.id)}><span class=${"cs-st st-" + (r.status === "calisiyor" ? "wait" : r.status === "hata" ? "bad" : "ok")}>${r.status === "calisiyor" ? "Çalışıyor" : r.status === "hata" ? "Hata" : "Bitti"}</span><b>${r.site} · v${r.version}</b><small>${r.trigger === "zamanlama" ? "zamanlanmış · " : ""}${r.score != null ? "puan " + r.score + " · " : ""}${hubTime(r.created)}</small></button></li>`)}</ul>` : html`<p class="sub">Henüz çalıştırma yok.</p>`}</section></div>`}
    ${open && html`<${HubRun} id=${open} toast=${toast} close=${() => { setOpen(""); load(); }} onChange=${load}/>`}
  </div>`;
}

function AgentHubPage({go, toast, auth}) {
  const [meta, setMeta] = useState(null), [list, setList] = useState(null), [err, setErr] = useState(""), [add, setAdd] = useState(false), [svc, setSvc] = useState(""), [runs, setRuns] = useState(null), [view, setView] = useState("ajanlar"), [open, setOpen] = useState("");
  const [sel, setSel] = useState(() => (location.hash.match(/[?&]ajan=(\w+)/) || [])[1] || "");
  const pick = id => { setSel(id); history.replaceState(null, "", "#ajanlar" + (id ? "?ajan=" + id : "")); window.scrollTo(0, 0); };
  const load = () => api("GET", "/api/hub/agents").then(setList).catch(e => setErr(e.message));
  useEffect(() => { api("GET", "/api/hub/meta").then(setMeta).catch(e => setErr(e.message)); if (auth?.user) load(); }, [auth?.user?.id]);
  useEffect(() => { if (view === "calistirmalar") api("GET", "/api/hub/runs").then(j => setRuns(j.runs)).catch(e => toast(e.message)); }, [view]);
  if (!auth?.user) return html`<section class="explore csite"><div class="cs-hero"><div><h1>Ajan Merkezi</h1><p>Her hizmet için uzman ajanlar oluştur, yetiştir ve şirketlerin sitelerine görevlendir. Kullanmak için giriş yap.</p></div></div></section>`;
  if (err) return html`<section class="explore csite"><p class="cs-err">${err}</p></section>`;
  if (!meta || !list) return html`<section class="explore csite"><p class="sub">Yükleniyor…</p></section>`;
  if (sel) return html`<section class="explore"><${HubAgent} key=${sel} id=${sel} meta=${meta} toast=${toast} go=${go} back=${() => { pick(""); load(); }}/></section>`;
  const agents = list.agents.filter(a => !svc || a.service === svc);
  return html`<section class="explore csite hub">
    <div class="cs-hero"><div><span class="erp-kicker">Ajan Merkezi</span><h1>Her hizmet için uzman bir ajan</h1>
      <p>Güvenlik, performans, geliştirme, bakım, olay müdahale, SEO ve ERP ajanlarını tek merkezden yönet. Talimatlarını, araçlarını ve becerilerini yetiştir; sınavla ölç, sürümle, sitelere görevlendir.</p></div>
      <div class="hub-hero-r"><div class="hub-kpis"><div><b>${list.agents.length}</b><span>ajan</span></div><div><b>${list.week.runs}</b><span>bu hafta çalıştı</span></div><div><b>${list.week.avgScore ?? "—"}</b><span>ort. site puanı</span></div></div>
        <button type="button" class="btn" onClick=${() => setAdd(true)}><${Icon} n="plus" s=${16}/> Yeni ajan</button></div></div>
    <div class="cs-tabs" role="tablist"><button type="button" role="tab" aria-selected=${view === "ajanlar"} onClick=${() => setView("ajanlar")}><${Icon} n="bot" s=${15}/>Ajanlar</button><button type="button" role="tab" aria-selected=${view === "calistirmalar"} onClick=${() => setView("calistirmalar")}><${Icon} n="history" s=${15}/>Tüm çalıştırmalar</button></div>
    ${view === "ajanlar" ? html`
      ${list.agents.length > 0 && html`<div class="erp-seg hub-svcs" role="group" aria-label="Hizmet">${[["", "Tümü"], ...meta.services.map(s => [s.id, s.name])].map(([id, l]) => html`<button type="button" key=${id} aria-pressed=${svc === id} class=${svc === id ? "on" : ""} onClick=${() => setSvc(id)}>${l}</button>`)}</div>`}
      ${!list.agents.length ? html`<div class="hub-empty box"><${Icon} n="bot" s=${28}/><div><b>Henüz ajan yok</b><span>7 eğitilmiş şablondan biriyle başla: güvenlik, performans, geliştirme, bakım, olay müdahale, SEO, ERP.</span></div><button type="button" class="btn s" onClick=${() => setAdd(true)}>Şablonları gör</button></div>` : html`
      <div class="hub-grid">${agents.map(a => { const s = hubSvc(meta, a.service); return html`<button type="button" key=${a.id} class="hub-card" style=${{"--c":s.color}} onClick=${() => pick(a.id)}>
        <span class="hub-card-top"><${HubAvatar} svc=${s} s=${42}/><span><b>${a.name}</b><small>${s.name} · v${a.version}</small></span><i class=${"cs-dot" + (a.status === "yayinda" ? " on" : "")} title=${a.status === "yayinda" ? "Görevde" : "Durduruldu"}></i></span>
        <span class="hub-card-d">${a.tagline || "—"}</span>
        <span class="hub-card-m"><span>Yetiştirme <${HubMeter} value=${a.eval ?? a.lint} label="Yetiştirme"/></span></span>
        <span class="hub-card-f"><span>${a.runs} çalıştırma</span><span>👍 ${a.up} · 👎 ${a.down}</span><span>${a.sites} site</span><span>${hubTime(a.lastRun)}</span></span></button>`; })}</div>`}`
    : html`<section class="box cs-card">${runs === null ? html`<p class="sub">Yükleniyor…</p>` : !runs.length ? html`<p class="sub">Henüz çalıştırma yok.</p>` : html`<ul class="cs-hist">${runs.map(r => html`<li key=${r.id}><button type="button" class="cs-find-t" onClick=${() => setOpen(r.id)}><span class=${"cs-st st-" + (r.status === "calisiyor" ? "wait" : r.status === "hata" ? "bad" : "ok")}>${r.status === "calisiyor" ? "Çalışıyor" : r.status === "hata" ? "Hata" : "Bitti"}</span><b>${r.agent} → ${r.site}</b><small>${r.trigger === "zamanlama" ? "zamanlanmış · " : ""}${r.score != null ? "puan " + r.score + " · " : ""}${hubTime(r.created)}</small></button></li>`)}</ul>`}</section>`}
    <details class="erp-src"><summary>Ajanlar nasıl yetişir?</summary><ol>
      <li><b>Şablon:</b> her ajan, hizmetine göre yazılmış talimat, araç seti ve sınav senaryolarıyla başlar.</li>
      <li><b>Sürüm:</b> talimat, araç ya da beceri her değiştiğinde yeni sürüm kaydedilir; eski sürüme tek tıkla dönülür.</li>
      <li><b>Sınav:</b> yapılandırma denetimi (talimat, araç, sınav, dal disiplini) her zaman; senaryo sınavı yapay zekâ ile çalışır ve beklenen/yasaklı kavramlarla puanlanır.</li>
      <li><b>Geri bildirim:</b> her rapora 👍/👎 ve not verilir. “Geri bildirimden iyileştir” notlar ve sınav hatalarından yeni talimat yazar; yeni sürüm sınavda geride kalırsa otomatik geri alınır.</li>
      <li><b>Güvenlik:</b> ajanlar yalnız salt okunur tarama ve sunucu görevleri çalıştırır; değişiklikler Core Agent'ta insan onayıyla dalda yapılır.</li></ol></details>
    ${add && html`<${HubCreate} meta=${meta} toast=${toast} close=${() => setAdd(false)} onDone=${id => { setAdd(false); pick(id); }}/>`}
    ${open && html`<${HubRun} id=${open} toast=${toast} close=${() => setOpen("")}/>`}
  </section>`;
}
