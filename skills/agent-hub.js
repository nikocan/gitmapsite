// Ajan Merkezi sayfası: hizmet başına uzman ajanları oluştur, yetiştir (talimat, araç, beceri, sınav, sürüm), görevlendir ve çalıştır.
// Ana betikteki html, useState, useEffect, useMemo, api, Icon, UiDialog, businessSkills ve GitmappFinder küresellerini çalışma anında kullanır.

const HUB_SCHED = {manuel:"Elle", gunluk:"Her gün", haftalik:"Her hafta"};
const HUB_DAYS = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const HUB_TIER = {hizli:"Hızlı (ekonomik)", dengeli:"Dengeli", guclu:"Güçlü (derin analiz)"};
const HUB_STEP = {tamam:["Tamam","ok"], hata:["Hata","bad"], atlandi:["Atlandı","skip"], bekliyor:["Bekliyor","wait"], "zaman-asimi":["Zaman aşımı","bad"]};
const hubSvc = (meta, id) => meta.services.find(s => s.id === id) || {name:id, icon:"bot", color:"#999"};
const hubTime = s => { if (!s) return "—"; const d = new Date(/Z$|T/.test(s) ? s : s.replace(" ", "T") + "Z"); const m = Math.round((Date.now() - d) / 60000); return m < 1 ? "az önce" : m < 60 ? m + " dk önce" : m < 1440 ? Math.round(m / 60) + " sa önce" : d.toLocaleDateString("tr-TR"); };
const hubConfig = c => ({model:"", maxTokens:3000, dailyRuns:10, dailyCredits:30, ...c});
const hubAssignmentDraft = (x, site = "") => ({site:x?.siteId || site, schedule:x?.schedule || "haftalik", task:x?.task || "", at:x ? x.at || "" : "09:00", timeZone:x?.timeZone || "Europe/Istanbul", weekday:x?.weekday ?? 1, startNow:false});
const hubSchedule = x => [HUB_SCHED[x.schedule] || x.schedule, x.schedule === "haftalik" && x.at && HUB_DAYS[x.weekday ?? 1], x.at, x.at && x.timeZone].filter(Boolean).join(" · ");
const hubNextRun = x => { if (!x.nextRun) return ""; try { return new Date(x.nextRun).toLocaleString("tr-TR", {dateStyle:"short", timeStyle:"short", timeZone:x.timeZone || "Europe/Istanbul"}); } catch { return new Date(x.nextRun).toLocaleString("tr-TR", {timeZone:"Europe/Istanbul"}); } };

function HubAvatar({svc, s = 40}) { return html`<span class="hub-av" style=${{"--c":svc.color, width:s, height:s}}><${Icon} n=${svc.icon} s=${Math.round(s * .48)}/></span>`; }
function HubMeter({value, label}) { const v = value ?? 0; const c = v >= 80 ? "#51cf66" : v >= 60 ? "#ffd43b" : "#ff8787";
  return html`<span class="hub-meter" title=${label}><span class="hub-bar"><i style=${{width:v + "%", background:c}}></i></span><b>${value == null ? "—" : v}</b></span>`; }

function HubCreate({meta, close, onDone, toast}) {
  const [busy, setBusy] = useState("");
  const make = async (body, key) => { setBusy(key); track("hub_action", {category:"olustur:" + (body.template || body.service)}); try { const j = await api("POST", "/api/hub/agents", body); toast(j.agent.name + " oluşturuldu"); onDone(j.agent.id); } catch (e) { toast(e.message); } finally { setBusy(""); } };
  return html`<${UiDialog} label="Yeni ajan" width="840px" close=${close}><div class="skill-detail">
    <div class="eng-head"><div><span class="erp-kicker">Ajan Merkezi · Yeni Uzman</span><h2>Hangi iş için ajan oluşturmak istersin?</h2></div><button type="button" class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x"/></button></div>
    <p>Hazır talimat, araç seti ve kalite sınavlarıyla gelen bir şablon seç; açıldıktan sonra adını, saatli görevini ve sınırlarını kendi şirketine göre düzenle.</p>
    <div class="hub-tpls">${meta.templates.map(t => { const svc = hubSvc(meta, t.service); return html`<button type="button" key=${t.id} class="hub-tpl" disabled=${!!busy} onClick=${() => make({template:t.id}, t.id)}>
      ${typeof CardVisual !== "undefined" && html`<${CardVisual} kind=${t.service} color=${svc.color} tag=${svc.name}/>`}
      <span class="hub-tpl-top"><${HubAvatar} svc=${svc} s=${36}/><span class="hub-tpl-info"><b>${t.name}</b><small>${svc.name}</small></span></span>
      <span class="hub-tpl-desc">${t.tagline}</span>
      <small>Araçlar: ${t.tools.map(x => meta.tools[x].name).join(" · ")}</small>
      <em>${busy === t.id ? "Oluşturuluyor…" : t.evals + " kalite sınavı · " + HUB_TIER[t.tier]}</em></button>`; })}</div>
    <details class="erp-src"><summary>Sıfırdan boş ajan oluştur</summary><div class="adapter-actions">${meta.services.map(s => html`<button type="button" class="chip" key=${s.id} disabled=${!!busy} onClick=${() => make({service:s.id}, "b-" + s.id)}>+ ${s.name}</button>`)}</div></details>
  </div></${UiDialog}>`;
}

function HubRun({id, close, toast, onChange}) {
  const [r, setR] = useState(null), [note, setNote] = useState("");
  const load = () => api("GET", "/api/hub/runs/" + id).then(j => setR(j.run)).catch(e => toast(e.message));
  useEffect(() => { load(); }, [id]);
  useEffect(() => { if (r?.status !== "calisiyor") return; const t = setInterval(load, 1500); return () => clearInterval(t); }, [r?.status]);
  const vote = good => api("POST", "/api/hub/runs/" + id + "/feedback", {good, note}).then(() => { toast(good ? "Olumlu geri bildirim kaydedildi" : "Not kaydedildi · Yetiştir › Geri bildirimden iyileştir ile talimatı güncelleyebilirsin"); load(); onChange?.(); }).catch(e => toast(e.message));
  return html`<${UiDialog} label="Çalıştırma raporu" width="760px" close=${close}><div class="skill-detail">
    <div class="eng-head"><div><span class="erp-kicker">${r ? r.site + " · " + (r.trigger === "zamanlama" ? "zamanlanmış" : "elle") + " · v" + r.version : "Rapor"}</span><h2>${!r ? "Yükleniyor…" : r.status === "calisiyor" ? "Ajan çalışıyor…" : r.status === "hata" ? "Çalıştırma hata verdi" : "Rapor"}</h2></div><button type="button" class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x"/></button></div>
    ${r && html`<ol class="hub-steps">${r.steps.map((s, i) => html`<li key=${i} class=${"st-" + (HUB_STEP[s.status]?.[1] || "wait")}><span>${HUB_STEP[s.status]?.[0] || s.status}</span><b>${s.name}</b><small>${s.summary || ""}</small></li>`)}
        ${r.status === "calisiyor" && html`<li class="st-wait"><span>…</span><b>Devam ediyor</b><small>Sunucu görevleri bağlayıcıdan bekleniyor</small></li>`}</ol>
      ${r.meta && html`<details class="erp-src" open><summary>Teknik bilgiler ve çalışma biçimi</summary><div class="hub-tech">
        <div><span>Üretim motoru</span><b>${window.__gmIsAdmin ? (r.meta.model ? r.meta.model.model : "Antigravity · Neon Orkestra") : "Antigravity · Neon Orkestra"}</b></div>
        ${window.__gmIsAdmin && r.meta.model && html`<div><span>Sağlayıcı · mod</span><b>${r.meta.model.provider || "—"} · ${r.meta.agent.kind === "build" ? "tam analiz" : "ekonomik"}</b></div>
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

function HubTrain({d, meta, reload, toast, models, auth}) {
  const a = d.agent; const [cfg, setCfg] = useState(() => hubConfig(a.config)), [note, setNote] = useState(""), [busy, setBusy] = useState(""), [exam, setExam] = useState(null), [sq, setSq] = useState("");
  const [modelPicker, setModelPicker] = useState(false);
  const choice = modelChoice(models, auth, {provider:"gitmapp",model:cfg.model,autoModel:!cfg.model});
  useEffect(() => setCfg(hubConfig(a.config)), [a.version]);
  const dirty = JSON.stringify(cfg) !== JSON.stringify(hubConfig(a.config));
  const validLimits = [[cfg.maxTokens,512,8000], [cfg.dailyRuns,1,100], [cfg.dailyCredits,1,1000]].every(([v,min,max]) => Number.isInteger(v) && v >= min && v <= max);
  const numeric = (key, value) => setCfg({...cfg, [key]:value === "" ? "" : Number(value)});
  const run = async (key, fn, ok) => { setBusy(key); track("hub_action", {category:"yetistir:" + key}); try { const j = await fn(); if (ok) toast(typeof ok === "function" ? ok(j) : ok); await reload(); return j; } catch (e) { toast(e.message); } finally { setBusy(""); } };
  const setEval = (i, k, v) => setCfg({...cfg, evals:cfg.evals.map((e, j) => j === i ? {...e, [k]:v} : e)});
  const skillIx = useMemo(() => GitmappFinder.createIndex(businessSkills.map(s => ({id:s.id, n:s.n, d:s.d, kw:s.kw || "", group:s.group || ""})), {n:3, kw:2.4, group:1.4, d:1.2}), []);
  const found = sq.trim() ? skillIx.search(sq, {limit:8}).map(r => r.doc).filter(s => !cfg.skills.includes(s.id)) : [];
  const skillName = id => businessSkills.find(s => s.id === id)?.n || id;
  const last = exam || d.versions.find(v => v.version === a.version)?.report;
  return html`<div class="hub-train">
    <section class="box cs-card"><div class="hub-row-h"><h3><${Icon} n="target" s=${17}/> Yapılandırma ve değerlendirme</h3>
      <span class="hub-score-l">Sınav puanı <${HubMeter} value=${a.eval} label="Sınav"/></span><span class="hub-score-l">Yapılandırma <${HubMeter} value=${a.lint} label="Yapılandırma"/></span></div>
      <p class="sub">Talimat, araç ve beceri ayarları senaryolarla değerlendirilir. Buradaki iyileştirme ajanın talimatını günceller; temel çalışma motorunu yeniden eğitmez.</p>
      ${d.lintIssues.length > 0 && html`<ul class="hub-issues">${d.lintIssues.map((x, i) => html`<li key=${i}><b>−${x.pts}</b> ${x.msg}</li>`)}</ul>`}
      <div class="adapter-actions"><button type="button" class="btn s" disabled=${!!busy || dirty} title=${dirty ? "Önce kaydet" : ""} onClick=${() => run("ex", () => api("POST", "/api/hub/agents/" + a.id + "/eval").then(j => (setExam(j), j)), j => "Sınav puanı " + j.score + (j.ai ? "" : " (yalnız yapılandırma; senaryo sınavı için yapay zekâ gerekli)"))}>${busy === "ex" ? "Sınav yapılıyor…" : "Sınavı çalıştır"}</button>
        <button type="button" class="btn g s" disabled=${!!busy || dirty || !meta.ai} title=${meta.ai ? "" : "Platform yapay zekâsı gerekli"} onClick=${() => run("im", () => api("POST", "/api/hub/agents/" + a.id + "/improve"), j => j.kept ? "Yeni talimat sınavı geçti: " + j.before + " → " + j.after : "Yeni talimat geride kaldı (" + j.after + " < " + j.before + "), önceki sürüm geri yüklendi")}>${busy === "im" ? "Talimat iyileştiriliyor…" : "Geri bildirimden iyileştir"}</button></div>
      ${last?.cases?.length > 0 && html`<ul class="hub-cases">${last.cases.map((c, i) => html`<li key=${i}><${HubMeter} value=${c.score} label=${c.name}/><b>${c.name}</b><small>${c.miss.length ? "Eksik: " + c.miss.join(", ") : "Tüm beklenen kavramlar var"}${c.bad.length ? " · Yasaklı: " + c.bad.join(", ") : ""}</small></li>`)}</ul>`}</section>

    <section class="box cs-card hub-policy"><h3><${Icon} n="cpu" s=${17}/> Çalışma motoru ve sınırlar</h3>
      ${!!auth?.user?.admin ? html`<div class="hub-lbl"><span>Ajan modeli</span><${ModelChoiceButton} choice=${choice} catalog=${models.data} open=${() => setModelPicker(true)} disabled=${!!busy}/></div>`
        : html`<div class="hub-lbl"><span>Üretim motoru</span><span class="chip">Antigravity · Neon Orkestra (Otomatik)</span></div>`}
      ${!!auth?.user?.admin&&modelPicker&&html`<${ModelPicker} models=${models} auth=${auth} sel=${choice} setSel=${choice=>setCfg(current=>({...current,model:choice.model}))} close=${()=>setModelPicker(false)} platformOnly=${true}/>`}
      <div class="hub-two"><label>Çalışma düzeyi<select class="in" aria-label="Çalışma düzeyi" value=${cfg.tier} onChange=${e => setCfg({...cfg, tier:e.target.value})}>${Object.entries(HUB_TIER).map(([k, l]) => html`<option key=${k} value=${k}>${l}</option>`)}</select></label>
        <label>Yanıt sınırı (token)<input class="in" aria-label="Yanıt token sınırı" type="number" min="512" max="8000" step="1" value=${cfg.maxTokens} onInput=${e => numeric("maxTokens", e.target.value)}/></label></div>
      <div class="hub-two"><label>Günlük çalıştırma sınırı<input class="in" aria-label="Günlük çalıştırma sınırı" type="number" min="1" max="100" step="1" value=${cfg.dailyRuns} onInput=${e => numeric("dailyRuns", e.target.value)}/></label>
        <label>Günlük kredi sınırı<input class="in" aria-label="Günlük kredi sınırı" type="number" min="1" max="1000" step="1" value=${cfg.dailyCredits} onInput=${e => numeric("dailyCredits", e.target.value)}/></label></div>
      ${choice.reason&&html`<p class="cs-note" role="status">${choice.reason}</p>`}
      <p class="sub">Bu ayarlar bu ajanın çalıştırmaları içindir. Model seçilmezse platform varsayılanı kullanılır. Gerçekte kullanılan model, sağlayıcı ve harcama çalıştırma raporunda görünür.</p>
      ${!validLimits && html`<p class="cs-err" role="alert">Yanıt sınırı 512–8000 token, günlük çalıştırma 1–100, günlük kredi 1–1000 arasında tam sayı olmalı.</p>`}</section>

    <section class="box cs-card"><h3><${Icon} n="bookOpen" s=${17}/> Talimat ve öneri yetkisi</h3>
      <textarea class="in hub-ins" aria-label="Ajan talimatı" value=${cfg.instructions} onInput=${e => setCfg({...cfg, instructions:e.target.value})}></textarea>
      <label class="finder-switch"><input type="checkbox" checked=${cfg.allowWrite} onChange=${e => setCfg({...cfg, allowWrite:e.target.checked})}/><span>Raporda değişiklik önerisi (yama) hazırlayabilir</span></label>
      <p class="sub">Bu merkezdeki ajanlar salt okunur çalışır. Bu izin rapora dal adı, yama ve geri alma planı ekler; dosya yazma veya yayınlama yetkisi vermez. Öneriyi uygulamak için Core Agent · Siteler'de ayrı izin ve insan onayı gerekir.</p></section>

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
      <button type="button" class="btn g s" disabled=${!dirty} onClick=${() => setCfg(hubConfig(a.config))}>Vazgeç</button>
      <button type="button" class="btn s" disabled=${!dirty || !!busy || !validLimits} onClick=${() => run("sv", () => api("PUT", "/api/hub/agents/" + a.id, {config:cfg, note}).then(j => (setNote(""), setExam(null), j)), j => "v" + j.version + " kaydedildi · yapılandırma " + j.lint.score)}>${dirty ? "Yeni sürüm olarak kaydet" : "Değişiklik yok"}</button></div>

    <section class="box cs-card hub-wide"><h3><${Icon} n="history" s=${17}/> Sürümler</h3><ul class="hub-vers">${d.versions.map(v => html`<li key=${v.id} class=${v.version === a.version ? "on" : ""}>
      <b>v${v.version}</b><span>${{sablon:"Şablon", elle:"Elle", iyilestirme:"İyileştirme", "geri-alma":"Geri alma"}[v.origin] || v.origin}${v.note ? " · " + v.note : ""}</span>
      <small>Yapılandırma ${v.lint ?? "—"} · Sınav ${v.eval ?? "—"} · ${hubTime(v.created)}</small>
      ${v.version !== a.version && html`<button type="button" class="chip" onClick=${() => run("r" + v.version, () => api("POST", "/api/hub/agents/" + a.id + "/restore", {version:v.version}), "v" + v.version + " geri yüklendi")}>Geri yükle</button>`}</li>`)}</ul></section>
  </div>`;
}

function HubAgent({id, meta, back, toast, go, models, auth}) {
  const [d, setD] = useState(null), [tab, setTab] = useState("genel"), [sites, setSites] = useState([]), [site, setSite] = useState(""), [qn, setQn] = useState(""), [open, setOpen] = useState(""), [asg, setAsg] = useState(() => hubAssignmentDraft(null)), [busy, setBusy] = useState("");
  const load = () => api("GET", "/api/hub/agents/" + id).then(setD).catch(e => toast(e.message));
  useEffect(() => { load(); api("GET", "/api/core/sites").then(j => { setSites(j.sites); if (j.sites[0]) setSite(j.sites[0].id); }).catch(e => toast(e.message)); }, [id]);
  useEffect(() => { if (!d || !sites.length) return; setAsg(x => x.site ? x : hubAssignmentDraft(d.assignments.find(a => a.siteId === sites[0].id), sites[0].id)); }, [d?.agent.id, sites]);
  const running = d?.runs.some(r => r.status === "calisiyor");
  useEffect(() => { if (!running) return; const t = setInterval(load, 2000); return () => clearInterval(t); }, [running]);
  if (!d) return html`<div class="csite"><p class="sub">Yükleniyor…</p></div>`;
  const a = d.agent, svc = hubSvc(meta, a.service);
  const perform = async (key, fn) => { if (busy) return; setBusy(key); try { await fn(); } catch (e) { toast(e.message); } finally { setBusy(""); } };
  const startRun = () => perform("run", async () => { track("hub_action", {category:"calistir:" + a.service}); const j = await api("POST", "/api/hub/agents/" + a.id + "/run", {siteId:site, question:qn}); setOpen(j.run); setQn(""); await load(); });
  const currentAssignment = d.assignments.find(x => x.siteId === asg.site);
  const selectTarget = value => setAsg(hubAssignmentDraft(d.assignments.find(x => x.siteId === value), value));
  const saveAssignment = e => { e.preventDefault(); perform("assign", async () => {
    const timed = asg.schedule !== "manuel";
    if (timed) { try { new Intl.DateTimeFormat("tr-TR", {timeZone:asg.timeZone}).format(); } catch { throw new Error("Saat dilimini Europe/Istanbul gibi geçerli bir adla yaz."); } }
    await api("POST", "/api/hub/agents/" + a.id + "/assign", {siteId:asg.site, schedule:asg.schedule, task:asg.task, startNow:timed && asg.startNow, ...(timed ? {at:asg.at, timeZone:asg.timeZone, weekday:Number(asg.weekday)} : {})});
    track("hub_action", {category:"gorevlendir:" + asg.schedule}); toast(currentAssignment ? "Görev güncellendi" : "Ajan göreve atandı"); setAsg(x => ({...x, startNow:false})); await load();
  }); };
  const noSites = !sites.length;
  return html`<div class="csite hub-agent">
    <div class="cs-site-head"><button type="button" class="btn g s" onClick=${back}><${Icon} n="arrowLeft" s=${15}/> Ajanlar</button>
      <${HubAvatar} svc=${svc} s=${48}/><div class="cs-site-title"><h2>${a.name}</h2><span>${svc.name} · v${a.version} · ${a.tagline || ""}</span></div>
      <div class="cs-badges"><span class=${"cs-badge " + (a.status === "yayinda" ? "ok" : "warn")}>${a.status === "yayinda" ? "Göreve hazır" : "Duraklatıldı"}</span>
        ${running && html`<span class="cs-badge" role="status">${d.runs.filter(r => r.status === "calisiyor").length} iş çalışıyor</span>`}
        <button type="button" class="chip" disabled=${!!busy} title="Yeni çalıştırmaları ve zamanlanmış görevleri duraklatır; başlamış işleri iptal etmez." onClick=${() => perform("status", async () => { await api("POST", "/api/hub/agents/" + a.id + "/status", {status:a.status === "yayinda" ? "durduruldu" : "yayinda"}); await load(); })}>${a.status === "yayinda" ? "Duraklat" : "Göreve al"}</button>
        <button type="button" class="chip" disabled=${!!busy} onClick=${() => confirm(a.name + " ve tüm geçmişi silinsin mi?") && perform("delete", async () => { await api("DELETE", "/api/hub/agents/" + a.id); toast("Ajan silindi"); back(); })}>Sil</button></div></div>
    <p class="sub">Göreve hazır durumu yeni iş başlatılabileceğini gösterir. Duraklatma, yeni ve zamanlanmış çalıştırmaları bekletir; başlamış işi iptal etmez.</p>
    <div class="gm-hub-tab-guide" aria-label="Sekmelerin özeti">
      <div class="gm-hub-tab-guide-item"><b>Genel</b>Ajanı hemen bir site veya sunucuda çalıştırıp özet karnesini gör.</div>
      <div class="gm-hub-tab-guide-item"><b>Yetiştir</b>Talimatını, dil modelini, araçlarını ve kalite sınavlarını düzenle.</div>
      <div class="gm-hub-tab-guide-item"><b>Görevlendirme</b>Günlük veya haftalık saatli kontrol görevleri tanımla.</div>
      <div class="gm-hub-tab-guide-item"><b>Çalıştırmalar</b>Önceki raporları açıp 👍/👎 geri bildirimiyle ajanı iyileştir.</div>
    </div>
    <div class="cs-tabs" role="tablist">${[["genel","Genel","home"],["yetistir","Yetiştir","target"],["gorev","Görevlendirme","calendar"],["gecmis","Çalıştırmalar","history"]].map(([k, l, ic]) => html`<button type="button" role="tab" key=${k} aria-selected=${tab === k} onClick=${() => setTab(k)}><${Icon} n=${ic} s=${15}/>${l}</button>`)}</div>

    ${tab === "genel" && html`<div class="cs-grid">
      <section class="box cs-card"><h3><${Icon} n="play" s=${17}/> Şimdi çalıştır</h3>
        ${noSites ? html`<p class="sub">Önce Core Agent'ta bir site bağla.</p><button type="button" class="btn s" onClick=${() => go("core")}>Core Agent'a git</button>` : html`
        <label class="hub-lbl">Uygulama veya sunucu<select class="in" aria-label="Çalıştırma hedefi" value=${site} onChange=${e => setSite(e.target.value)}>${sites.map(s => html`<option key=${s.id} value=${s.id}>${s.name}${s.agent ? " · sunucu bağlayıcısı" : " · web/depo"}</option>`)}</select></label>
        <label class="hub-lbl">İstek (isteğe bağlı)<input class="in" placeholder="ör. ödeme sayfası neden yavaş?" maxLength="600" value=${qn} onInput=${e => setQn(e.target.value)}/></label>
        <button type="button" class="btn s" disabled=${a.status !== "yayinda" || !!busy || !site} onClick=${startRun}>${busy === "run" ? "Başlatılıyor…" : a.name + " çalışsın"}</button>
        <p class="sub">Salt okunur çalışır: ${a.tools.map(t => meta.tools[t]?.name).join(", ")}${meta.ai ? " ve yapay zekâ analizi." : ". Yapay zekâ yapılandırılmadığı için kural tabanlı özet üretilir."}</p>`}</section>
      <section class="box cs-card hub-operation"><h3><${Icon} n="sliders" s=${17}/> Rol${!!auth?.user?.admin ? ", model" : ""} ve sınırlar</h3>
        <dl class="fl-info"><div><dt>Uzmanlık</dt><dd>${svc.name}</dd></div><div><dt>${!!auth?.user?.admin ? "Dil modeli" : "Üretim motoru"}</dt><dd style=${{overflowWrap:"anywhere"}}>${!!auth?.user?.admin ? (a.model || "Platform varsayılanı") : "Antigravity · Neon Orkestra"}</dd></div>
          <div><dt>Çalışma düzeyi</dt><dd>${HUB_TIER[a.tier] || a.tier}</dd></div><div><dt>Öneri yetkisi</dt><dd>Salt okunur${a.allowWrite ? " · raporda yama hazırlayabilir" : " · bulgu ve öneri"}</dd></div>
          <div><dt>Bugünkü çalıştırma</dt><dd>${a.today?.runs ?? "—"} / ${a.dailyRuns ?? 10}</dd></div><div><dt>Bugünkü kredi</dt><dd>${a.today?.credits ?? "—"} / ${a.dailyCredits ?? 30}${a.today?.reserved ? " · " + a.today.reserved + " ayrılmış" : ""}</dd></div>
          <div><dt>Yanıt sınırı</dt><dd>${a.maxTokens ?? 3000} token</dd></div></dl>
        <button type="button" class="btn g s" onClick=${() => setTab("yetistir")}>${!!auth?.user?.admin ? "Model ve sınırları düzenle" : "Çalışma sınırlarını düzenle"}</button></section>
      <section class="box cs-card"><h3><${Icon} n="chart" s=${17}/> Karne</h3><div class="hub-kpis">
        <div><b>${a.runs}</b><span>çalıştırma</span></div><div><b>${a.up}/${a.down}</b><span>👍 / 👎</span></div><div><b>${a.eval ?? "—"}</b><span>sınav puanı</span></div><div><b>${a.sites}</b><span>görevli site</span></div></div>
        ${a.down > 0 && html`<p class="sub">${a.down} olumsuz geri bildirim var. Yetiştir › Geri bildirimden iyileştir ile bu notlardan yeni talimat hazırlanır ve sınanır.</p>`}</section>
      <section class="box cs-card hub-wide"><h3>Son çalıştırmalar</h3>${d.runs.length ? html`<ul class="cs-hist">${d.runs.slice(0, 5).map(r => html`<li key=${r.id}><button type="button" class="cs-find-t" onClick=${() => setOpen(r.id)}><span class=${"cs-st st-" + (r.status === "calisiyor" ? "wait" : r.status === "hata" ? "bad" : "ok")}>${r.status === "calisiyor" ? "Çalışıyor" : r.status === "hata" ? "Hata" : "Bitti"}</span><b>${r.site}</b><small>${r.score != null ? "puan " + r.score + " · " : ""}${r.feedback === 1 ? "👍 · " : r.feedback === -1 ? "👎 · " : ""}${hubTime(r.created)}</small></button></li>`)}</ul>` : html`<p class="sub">Henüz çalıştırılmadı.</p>`}</section>
    </div>`}
    ${tab === "yetistir" && html`<${HubTrain} d=${d} meta=${meta} reload=${load} toast=${toast} models=${models} auth=${auth}/>`}
    ${tab === "gorev" && html`<div class="cs-grid"><section class="box cs-card hub-wide"><h3><${Icon} n="calendar" s=${17}/> Uygulama ve sunucu görevleri</h3>
      ${d.assignments.length ? html`<ul class="hub-vers hub-assignments">${d.assignments.map(x => html`<li key=${x.id}><b>${x.site}</b><span>${hubSchedule(x)}${x.nextRun ? " · sıradaki " + hubNextRun(x) : ""}${!x.at && x.schedule !== "manuel" ? " · kayıtlı aralık" : ""}</span><small>Son: ${hubTime(x.lastRun)}</small>
        ${x.task && html`<span>${x.task}</span>`}${x.lastError && html`<span class="cs-err" role="status">Son görev: ${x.lastError}</span>`}
        <button type="button" class="chip" disabled=${!!busy} aria-label=${x.site + " görevini düzenle"} onClick=${() => setAsg(hubAssignmentDraft(x))}>Düzenle</button>
        <button type="button" class="chip" disabled=${!!busy} aria-label=${x.site + " görevlendirmesini kaldır"} onClick=${() => perform("remove", async () => { await api("DELETE", "/api/hub/assign/" + x.id); toast("Görevlendirme kaldırıldı"); await load(); })}>Kaldır</button></li>`)}</ul>` : html`<p class="sub">Henüz görevlendirme yok.</p>`}
      ${noSites ? html`<p class="sub">Önce Core Agent · Siteler'de bir uygulama veya sunucu bağla.</p><button type="button" class="btn g s" onClick=${() => go("core")}>Hedef bağla</button>` : html`<form class="hub-assignment" onSubmit=${saveAssignment}>
        <div class="hub-two"><label>Görev hedefi<select class="in" aria-label="Görev hedefi" required value=${asg.site} onChange=${e => selectTarget(e.target.value)}><option value="" disabled>Hedef seç</option>${sites.map(s => html`<option key=${s.id} value=${s.id}>${s.name}${s.agent ? " · sunucu bağlayıcısı" : " · web/depo"}</option>`)}</select></label>
          <label>Sıklık<select class="in" aria-label="Sıklık" value=${asg.schedule} onChange=${e => setAsg({...asg, schedule:e.target.value, startNow:false})}>${Object.entries(HUB_SCHED).map(([k, l]) => html`<option key=${k} value=${k}>${l}</option>`)}</select></label></div>
        <label class="hub-lbl">Görev talimatı<textarea class="in" aria-label="Görev talimatı" rows="3" maxLength="600" placeholder="Ör. sipariş uygulamasının sağlık kontrolünü yap, son hataları incele ve sonuçları raporla." value=${asg.task} onInput=${e => setAsg({...asg, task:e.target.value})}></textarea></label>
        ${asg.schedule !== "manuel" && html`<div class="hub-two"><label>Çalışma saati<input class="in" aria-label="Çalışma saati" type="time" required value=${asg.at} onInput=${e => setAsg({...asg, at:e.target.value})}/></label>
          <label>Saat dilimi<input class="in" aria-label="Saat dilimi" required maxLength="80" placeholder="Europe/Istanbul" value=${asg.timeZone} onInput=${e => setAsg({...asg, timeZone:e.target.value.trim()})}/></label>
          ${asg.schedule === "haftalik" && html`<label>Haftanın günü<select class="in" aria-label="Haftanın günü" value=${asg.weekday} onChange=${e => setAsg({...asg, weekday:Number(e.target.value)})}>${HUB_DAYS.map((day, i) => html`<option key=${day} value=${i}>${day}</option>`)}</select></label>`}</div>
          <label class="finder-switch"><input type="checkbox" checked=${asg.startNow} onChange=${e => setAsg({...asg, startNow:e.target.checked})}/><span>İlk çalıştırmayı kayıttan sonra sıraya al</span></label>`}
        <p class="sub">${currentAssignment ? "Bu hedefteki mevcut görev güncellenecek." : "Her ajan için aynı hedefte tek bir görev planı tutulur."}${asg.schedule === "manuel" ? " Elle seçeneği otomatik çalıştırma başlatmaz." : " Saat, seçtiğin saat dilimine göre uygulanır."}</p>
        <button type="submit" class="btn s" disabled=${!!busy || !asg.site}>${busy === "assign" ? "Kaydediliyor…" : currentAssignment ? "Görevi güncelle" : "Göreve ata"}</button></form>`}
      <p class="sub">Zamanlanmış çalıştırmalar da salt okunurdur ve günlük çalıştırma/kredi sınırlarına uyar. Duraklatılan ajan yeni zamanlanmış iş başlatmaz.</p></section></div>`}
    ${tab === "gecmis" && html`<div class="cs-grid"><section class="box cs-card hub-wide"><h3>Çalıştırmalar</h3>${d.runs.length ? html`<ul class="cs-hist">${d.runs.map(r => html`<li key=${r.id}><button type="button" class="cs-find-t" onClick=${() => setOpen(r.id)}><span class=${"cs-st st-" + (r.status === "calisiyor" ? "wait" : r.status === "hata" ? "bad" : "ok")}>${r.status === "calisiyor" ? "Çalışıyor" : r.status === "hata" ? "Hata" : "Bitti"}</span><b>${r.site} · v${r.version}</b><small>${r.trigger === "zamanlama" ? "zamanlanmış · " : ""}${r.score != null ? "puan " + r.score + " · " : ""}${hubTime(r.created)}</small></button></li>`)}</ul>` : html`<p class="sub">Henüz çalıştırma yok.</p>`}</section></div>`}
    ${open && html`<${HubRun} id=${open} toast=${toast} close=${() => { setOpen(""); load(); }} onChange=${load}/>`}
  </div>`;
}

function AgentHubPage({go, toast, auth, models}) {
  const [meta, setMeta] = useState(null), [list, setList] = useState(null), [err, setErr] = useState(""), [add, setAdd] = useState(false), [svc, setSvc] = useState(""), [runs, setRuns] = useState(null), [view, setView] = useState("ajanlar"), [open, setOpen] = useState("");
  const [sel, setSel] = useState(() => (location.hash.match(/[?&]ajan=(\w+)/) || [])[1] || "");
  const pick = id => { setSel(id); history.replaceState(null, "", "#ajanlar" + (id ? "?ajan=" + id : "")); window.scrollTo(0, 0); };
  const load = () => api("GET", "/api/hub/agents").then(setList).catch(e => setErr(e.message));
  useEffect(() => { api("GET", "/api/hub/meta").then(setMeta).catch(e => setErr(e.message)); if (auth?.user) load(); }, [auth?.user?.id]);
  useEffect(() => { if (view === "calistirmalar") api("GET", "/api/hub/runs").then(j => setRuns(j.runs)).catch(e => toast(e.message)); }, [view]);
  if (!auth?.user) return html`<section class="explore csite hub">
    ${typeof VisualPageHero !== "undefined" ? html`<${VisualPageHero}
      eyebrow="Ajan Merkezi · Uzman Dijital Ekip"
      title="Ajan Operasyon Merkezi"
      description="Güvenlik, performans, ERP, bakım ve SEO gibi alanlarda uzman yapay zekâ ajanları kur; uygulama ve sunucularını düzenli denetleyip raporlasınlar. Başlamak için giriş yap."
      scene="agent-hub"
      actions=${html`<button type="button" class="btn" onClick=${() => go("dot-fabrika")}><${Icon} n="sparkles" s=${15}/> Kişisel Ajan Stüdyosu (3B Sesli & Mobil)</button>`}
      steps=${[
        {title:"Uzman şablonu seç",desc:"Ofis, satış, güvenlik veya performans uzmanlarından birini saniyeler içinde ekle."},
        {title:"Saatli görev ata",desc:"Hangi uygulama veya sunucuyu hangi saatte kontrol edeceğini belirle."},
        {title:"Raporu incele & geliştir",desc:"Salt okunur raporlara 👍/👎 vererek ajanın talimatını otomatik iyileştir."}
      ]}
    />` : html`<div class="cs-hero"><div><h1 class="agent-heading"><${Icon} n="gitmappAgent" s=${32}/>Ajan operasyon merkezi</h1><p>Uzman ajanları, modellerini, çalışma sınırlarını ve uygulama/sunucu görevlerini tek yerden yönet. Kullanmak için giriş yap.</p></div></div>`}
  </section>`;
  if (err) return html`<section class="explore csite hub"><p class="cs-err">${err}</p></section>`;
  if (!meta || !list) return html`<section class="explore csite hub"><p class="sub">Yükleniyor…</p></section>`;
  if (sel) return html`<section class="explore"><${HubAgent} key=${sel} id=${sel} meta=${meta} models=${models} auth=${auth} toast=${toast} go=${go} back=${() => { pick(""); load(); }}/></section>`;
  const agents = list.agents.filter(a => !svc || a.service === svc);
  const readyCount = list.agents.filter(a => a.status === "yayinda").length;
  return html`<section class="explore csite hub">
    ${typeof VisualPageHero !== "undefined" ? html`<${VisualPageHero}
      eyebrow="Ajan Merkezi · Uzman Dijital Ekip"
      title=${html`Ajan Operasyon Merkezi ${window.GitmappInfoHelp?.render?.("ajanlar",{compact:true})}`}
      description="Projelerini, sunucularını ve iş süreçlerini senin yerine izleyen uzman ajanları yönet. Her ajan salt okunur analiz ve öneri üretir; değişiklikler daima senin onayında kalır."
      scene="agent-hub"
      actions=${html`<button type="button" class="btn" onClick=${() => setAdd(true)}><${Icon} n="plus" s=${16}/> Yeni uzman ajan</button>
        <button type="button" class="btn g" onClick=${() => go("dot-fabrika")}><${Icon} n="sparkles" s=${15}/> Kişisel Ajan Stüdyosu</button>`}
      steps=${[
        {title:"Bir ajan kartına dokun",desc:"Aşağıdaki uzmanlardan birini açarak hemen çalıştırabilir ya da talimatını düzenleyebilirsin."},
        {title:"Görev ve saat tanımla",desc:"Görevlendirme sekmesinden günlük/haftalık otomatik kontrol planı kur."},
        {title:"Puanla ve iyileştir",desc:"Kalite puanı 0–100 arası hazırbulunuşluğu gösterir; raporlara 👍/👎 vererek güçlendir."}
      ]}
      legend=${[
        {label:"Salt okunur analiz",text:"Ajan kodunu veya verini izinsiz değiştirmez; yalnız rapor ve yama önerisi sunar.",color:"#34d399"},
        {label:"Değerlendirme (0–100)",text:"Ajanın talimat ve senaryo sınavından aldığı kalite puanı.",color:"#fbbf24"},
        {label:"Günlük sınır",text:"Ajanın gün içinde aşamayacağı maksimum çalışma ve kredi kotası.",color:"#60a5fa"}
      ]}
    />` : null}

    <div class="gm-vkpi-grid" aria-label="Ajan merkezi özeti">
      <div class="gm-vkpi"><div class="gm-vkpi-top"><b>${list.agents.length}</b><span class="gm-vkpi-icon" style=${{"--kpi-c":"#a78bfa"}}><${Icon} n="bot" s=${16}/></span></div><span>Oluşturulan ajan</span><small>Hesabındaki toplam uzman sayısı</small></div>
      <div class="gm-vkpi"><div class="gm-vkpi-top"><b>${readyCount}</b><span class="gm-vkpi-icon" style=${{"--kpi-c":"#34d399"}}><${Icon} n="check" s=${16}/></span></div><span>Göreve hazır</span><small>Yeni iş ve zamanlama alabilenler</small></div>
      <div class="gm-vkpi"><div class="gm-vkpi-top"><b>${list.week.runs}</b><span class="gm-vkpi-icon" style=${{"--kpi-c":"#60a5fa"}}><${Icon} n="zap" s=${16}/></span></div><span>Bu hafta çalışma</span><small>Tamamlanan analiz ve kontroller</small></div>
      <div class="gm-vkpi"><div class="gm-vkpi-top"><b>${list.week.avgScore ?? "—"}</b><span class="gm-vkpi-icon" style=${{"--kpi-c":"#fbbf24"}}><${Icon} n="target" s=${16}/></span></div><span>Ort. site puanı</span><small>Haftalık denetimlerin ortalama skoru</small></div>
    </div>

    <div class="gm-hub-spotlight">
      <div class="gm-hub-spotlight-copy">
        <strong>Kişisel Ajan Stüdyosu (3B Sesli & Mobil)</strong>
        <p>Telefonda kendi uygulaman gibi açılan, sesle konuşabilen ve günlük işlerini takip eden kişisel bir asistan kurmak istiyorsan bu stüdyoyu kullan.</p>
      </div>
      <button type="button" class="btn g" onClick=${() => go("dot-fabrika")}><${Icon} n="sparkles" s=${15}/> Kişisel Ajan Stüdyosunu Aç →</button>
    </div>

    <div class="cs-tabs" role="tablist"><button type="button" role="tab" aria-selected=${view === "ajanlar"} onClick=${() => setView("ajanlar")}><${Icon} n="bot" s=${15}/>Ajanlar (${list.agents.length})</button><button type="button" role="tab" aria-selected=${view === "calistirmalar"} onClick=${() => setView("calistirmalar")}><${Icon} n="history" s=${15}/>Tüm çalıştırmalar</button></div>
    ${view === "ajanlar" ? html`
      ${list.agents.length > 0 && html`<div class="erp-seg hub-svcs" role="group" aria-label="Hizmet filtresi">${[["", "Tümü"], ...meta.services.map(s => [s.id, s.name])].map(([id, l]) => html`<button type="button" key=${id} aria-pressed=${svc === id} class=${svc === id ? "on" : ""} onClick=${() => setSvc(id)}>${l}</button>`)}</div>`}
      ${!list.agents.length ? html`<div class="hub-empty box"><${Icon} n="bot" s=${28}/><div><b>Henüz ajan yok</b><span>${meta.templates.length} hazır şablondan biriyle başla: güvenlik, performans, geliştirme, bakım, olay müdahale, SEO, ERP.</span></div><button type="button" class="btn s" onClick=${() => setAdd(true)}>Şablonları gör</button></div>` : html`
      <div class="hub-grid">${agents.map(a => { const s = hubSvc(meta, a.service); const ready = a.status === "yayinda"; return html`<button type="button" key=${a.id} class="hub-card" style=${{"--c":s.color}} onClick=${() => pick(a.id)}>
        ${typeof CardVisual !== "undefined" && html`<${CardVisual} kind=${a.service} color=${s.color} tag=${s.name}/>`}
        <span class="hub-card-top">
          <${HubAvatar} svc=${s} s=${40}/>
          <span class="hub-card-info"><b>${a.name}</b><small>${s.name} · v${a.version}</small></span>
          <span class=${"hub-card-status" + (ready ? " on" : "")}><i class=${"cs-dot" + (ready ? " on" : "")} aria-hidden="true"></i>${ready ? "Göreve hazır" : "Duraklatıldı"}</span>
        </span>
        <span class="hub-card-d">${a.tagline || "Uzman denetim ve raporlama ajanı."}</span>
        <span class="hub-card-chips">
          <span class="hub-card-chip">${auth?.user?.admin ? (a.model || "Platform varsayılanı") : "Antigravity · Neon Orkestra"}</span>
          <span class="hub-card-chip">${a.allowWrite ? "Yama önerisi açık" : "Salt okunur analiz"}</span>
        </span>
        <span class="hub-card-m">
          <span>Kalite puanı <${HubMeter} value=${a.eval ?? a.lint} label="Kalite puanı"/></span>
          <span>Bugün ${a.today?.runs ?? 0}/${a.dailyRuns ?? 10} · ${a.today?.credits ?? 0}/${a.dailyCredits ?? 30} kr</span>
        </span>
        <span class="hub-card-f"><span>${a.runs} çalıştırma</span><span>👍 ${a.up} · 👎 ${a.down}</span><span>${a.sites} site</span><span class="hub-card-cta">Detayı aç →</span></span>
      </button>`; })}</div>`}`
    : html`<section class="box cs-card">${runs === null ? html`<p class="sub">Yükleniyor…</p>` : !runs.length ? html`<p class="sub">Henüz çalıştırma yok.</p>` : html`<ul class="cs-hist">${runs.map(r => html`<li key=${r.id}><button type="button" class="cs-find-t" onClick=${() => setOpen(r.id)}><span class=${"cs-st st-" + (r.status === "calisiyor" ? "wait" : r.status === "hata" ? "bad" : "ok")}>${r.status === "calisiyor" ? "Çalışıyor" : r.status === "hata" ? "Hata" : "Bitti"}</span><b>${r.agent} → ${r.site}</b><small>${r.trigger === "zamanlama" ? "zamanlanmış · " : ""}${r.score != null ? "puan " + r.score + " · " : ""}${hubTime(r.created)}</small></button></li>`)}</ul>`}</section>`}
    <details class="erp-src"><summary>Ajanlar nasıl yetişir ve güvenliği nasıl sağlanır?</summary><ol>
      <li><b>Şablon:</b> hazır talimat, araç seti ve sınav senaryolarını kendi şirketine göre düzenlersin. Bu ayarlar temel dil modelini yeniden eğitmez.</li>
      <li><b>Sürüm:</b> talimat, araç ya da beceri her değiştiğinde yeni sürüm kaydedilir; eski sürüme tek tıkla dönülür.</li>
      <li><b>Sınav:</b> yapılandırma denetimi (talimat, araç, sınav, dal disiplini) her zaman; senaryo sınavı yapay zekâ ile çalışır ve beklenen/yasaklı kavramlarla puanlanır.</li>
      <li><b>Geri bildirim:</b> her rapora 👍/👎 ve not verilir. “Geri bildirimden iyileştir” notlar ve sınav hatalarından yeni talimat yazar; yeni sürüm sınavda geride kalırsa otomatik geri alınır.</li>
      <li><b>Güvenlik:</b> ajanlar yalnız salt okunur tarama ve sunucu görevleri çalıştırır; değişiklikler Core Agent'ta insan onayıyla dalda yapılır.</li></ol></details>
    ${add && html`<${HubCreate} meta=${meta} toast=${toast} close=${() => setAdd(false)} onDone=${id => { setAdd(false); pick(id); }}/>`}
    ${open && html`<${HubRun} id=${open} toast=${toast} close=${() => setOpen("")}/>`}
  </section>`;
}
