// Yönetişim arayüzü (Core Agent site sayfası): açık yönetimi ve SLA, değişiklik talepleri, denetim kaydı ve kurallar.
// Ana betikteki html, useState, useEffect, api, Icon ve copyText küresellerini çalışma anında kullanır.

const GOV_SEV = {kritik:["Kritik","#ff6b6b"], yuksek:["Yüksek","#ffa94d"], orta:["Orta","#ffd43b"], dusuk:["Düşük","#74c0fc"]};
const GOV_ST = {acik:"st-bad", "yeniden-acildi":"st-bad", duzeltiliyor:"st-wait", dogrulama:"st-wait", kapandi:"st-ok", kabul:"st-skip", yanlis:"st-skip"};
const GOV_CST = {"onay-bekliyor":"st-wait", onaylandi:"st-ok", reddedildi:"st-bad", uygulaniyor:"st-wait", uygulandi:"st-ok", basarisiz:"st-bad", "geri-alindi":"st-bad", kapandi:"st-ok", iptal:"st-skip"};
const GOV_ACT = {"bulgu.yeni":"Yeni bulgu", "bulgu.kapandi":"Bulgu kapandı", "bulgu.dogrulama":"Doğrulama bekliyor", "bulgu.yeniden-acildi":"Bulgu yeniden açıldı", "bulgu.kabul":"Risk kabul edildi", "bulgu.yanlis":"Yanlış pozitif", "bulgu.ac":"Bulgu yeniden açıldı (elle)", "bulgu.duzeltiliyor":"Düzeltmeye alındı", "bulgu.kabul-suresi-doldu":"Risk kabulü süresi doldu",
  "degisiklik.talep":"Değişiklik talebi", "degisiklik.onay":"Değişiklik onaylandı", "degisiklik.ret":"Değişiklik reddedildi", "degisiklik.onay-sonradan":"Acil değişiklik sonradan onaylandı", "degisiklik.ret-sonradan":"Acil değişiklik sonradan reddedildi", "degisiklik.uygula":"Değişiklik uygulandı", "degisiklik.uygulandi":"Değişiklik tamamlandı", "degisiklik.basarisiz":"Değişiklik başarısız", "degisiklik.geri-alindi":"Değişiklik geri alındı", "degisiklik.kapandi":"Gözden geçirildi, kapandı", "degisiklik.iptal":"Değişiklik iptal",
  "gorev.kuyruk":"Görev kuyruğa alındı", "gorev.sonuc":"Görev sonucu", "tarama":"Tarama", "tarama.derin":"Derin tarama", "tarama.seo":"SEO denetimi", "sahiplik.dogrulandi":"Sahiplik doğrulandı", "baglayici.token":"Bağlayıcı token'ı oluşturuldu", "baglayici.iptal":"Bağlayıcı erişimi iptal", politika:"Kurallar değişti"};
const govDate = s => s ? new Date(s).toLocaleString("tr-TR", {dateStyle:"medium", timeStyle:"short"}) : "—";
const govDays = s => Math.ceil((Date.parse(s) - Date.now()) / 864e5);

function GovFindings({siteId, toast}) {
  const [d, setD] = useState(null), [filter, setFilter] = useState("acik"), [form, setForm] = useState(null);
  const load = () => api("GET", "/api/gov/sites/" + siteId + "/findings").then(setD).catch(e => toast(e.message));
  useEffect(() => { load(); }, [siteId]);
  if (!d) return html`<p class="sub">Yükleniyor…</p>`;
  const m = d.metrics; const open = ["acik", "yeniden-acildi", "duzeltiliyor", "dogrulama"];
  const list = d.findings.filter(f => filter === "acik" ? open.includes(f.status) : filter === "kapandi" ? f.status === "kapandi" : filter === "istisna" ? ["kabul", "yanlis"].includes(f.status) : true);
  const act = (f, action, extra = {}) => (track("core_action", {category:"bulgu:" + action}), api("POST", "/api/gov/findings/" + f.id, {action, ...extra}).then(() => { toast("Kaydedildi · denetim kaydına yazıldı"); setForm(null); load(); }).catch(e => toast(e.message)));
  return html`<div class="cs-grid">
    <section class="box cs-card hub-wide"><div class="hub-row-h"><h3><${Icon} n="target" s=${17}/> Açık yönetimi</h3><span class="sub">Kapatma süreleri: ${Object.entries(GOV_SEV).map(([k, [l]]) => l + " " + d.policy.sla[k] + " gün").join(" · ")}</span></div>
      <div class="hub-kpis rep-kpis"><div><b>${m.openTotal}</b><span>açık</span></div><div><b class=${m.overdue ? "gov-red" : ""}>${m.overdue}</b><span>süresi geçen</span></div><div><b>${m.closed}</b><span>kapanan</span></div>
        <div><b>${m.slaPct == null ? "—" : "%" + m.slaPct}</b><span>süresinde kapanma</span></div><div><b>${m.mttrDays == null ? "—" : m.mttrDays + " g"}</b><span>ort. kapatma süresi</span></div><div><b>${m.accepted.length}</b><span>kabul edilen risk</span></div></div>
      <p class="sub">Tarama bir bulguyu iki kez üst üste görmezse bulgu kapanır; yeniden görürse açılır. Derin tarama bulguları yalnız derin taramayla kapanır.</p></section>
    <section class="box cs-card hub-wide">
      <div class="erp-seg" role="group" aria-label="Filtre">${[["acik","Açık"],["kapandi","Kapanan"],["istisna","Kabul / yanlış pozitif"],["tum","Tümü"]].map(([k, l]) => html`<button type="button" key=${k} aria-pressed=${filter === k} class=${filter === k ? "on" : ""} onClick=${() => setFilter(k)}>${l}</button>`)}</div>
      ${!list.length ? html`<p class="sub">${d.findings.length ? "Bu filtrede bulgu yok." : "Henüz bulgu yok. Güvenlik taraması ya da SEO denetimi çalıştır."}</p>` : html`<ul class="cs-find">${list.map(f => html`<li key=${f.id} class=${"sev-" + f.sev}>
        <span class="cs-sev">${GOV_SEV[f.sev]?.[0]}</span>
        <div><div class="gov-ftop"><b>${f.title}</b><span class=${"cs-st " + GOV_ST[f.status]}>${f.statusTr}</span>${f.overdue ? html`<span class="cs-st st-bad">SLA aşıldı</span>` : ""}</div>
          <small>${f.kind === "seo" ? "SEO · " : ""}İlk görülme ${govDate(f.firstSeen)}${open.includes(f.status) ? " · son tarih " + govDate(f.dueAt) + " (" + (govDays(f.dueAt) >= 0 ? govDays(f.dueAt) + " gün kaldı" : -govDays(f.dueAt) + " gün geçti") + ")" : ""}${f.resolvedAt ? " · kapandı " + govDate(f.resolvedAt) : ""}${f.owner ? " · sorumlu " + f.owner : ""}</small>
          ${f.reason && html`<small>Gerekçe: ${f.reason}${f.acceptUntil ? " · " + govDate(f.acceptUntil) + " tarihine kadar" : ""}</small>`}
          <p class="cs-fix"><b>Düzeltme:</b> ${f.fix}</p>
          ${form?.id === f.id ? html`<div class="gov-form">
              <textarea class="in" aria-label="Gerekçe" rows="2" placeholder=${form.action === "kabul" ? "İş gerekçesi ve telafi edici önlem (en az 15 karakter; kritikte 40)" : "Neden yanlış pozitif?"} value=${form.reason} onInput=${e => setForm({...form, reason:e.target.value})}></textarea>
              ${form.action === "kabul" && html`<label class="hub-lbl">Kabul bitiş tarihi (en fazla 1 yıl)<input class="in" type="date" value=${form.until} onInput=${e => setForm({...form, until:e.target.value})}/></label>`}
              <div class="adapter-actions"><button type="button" class="btn s" onClick=${() => act(f, form.action, {reason:form.reason, until:form.until})}>Kaydet</button><button type="button" class="btn g s" onClick=${() => setForm(null)}>Vazgeç</button></div></div>`
          : html`<div class="adapter-actions">
              ${["acik", "yeniden-acildi"].includes(f.status) && html`<button type="button" class="chip" onClick=${() => act(f, "duzeltiliyor")}>Düzeltmeye al</button>`}
              ${open.includes(f.status) && html`<button type="button" class="chip" onClick=${() => setForm({id:f.id, action:"kabul", reason:"", until:new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10)})}>Riski kabul et</button><button type="button" class="chip" onClick=${() => setForm({id:f.id, action:"yanlis", reason:""})}>Yanlış pozitif</button>`}
              ${["kabul", "yanlis", "kapandi"].includes(f.status) && html`<button type="button" class="chip" onClick=${() => act(f, "ac")}>Yeniden aç</button>`}</div>`}
        </div></li>`)}</ul>`}</section></div>`;
}

const GOV_TASKS = ["branch", "write_file", "commit", "push", "pull", "run"];
function GovChanges({siteId, toast, tasksMeta, devBranches}) {
  const [d, setD] = useState(null), [open, setOpen] = useState(false), [sel, setSel] = useState("");
  const blank = {title:"", type:"normal", risk:"orta", reason:"", plan:"", rollback:"", approverId:"", windowStart:"", windowEnd:"", tasks:[{type:"branch", args:{name:""}}]};
  const [f, setF] = useState(blank), [review, setReview] = useState({text:"", outcome:"basarili"}), [rb, setRb] = useState("");
  const load = () => api("GET", "/api/gov/sites/" + siteId + "/changes").then(setD).catch(e => toast(e.message));
  useEffect(() => { load(); }, [siteId]);
  const running = d?.changes.some(c => c.status === "uygulaniyor");
  useEffect(() => { if (!running) return; const t = setInterval(load, 2000); return () => clearInterval(t); }, [running]);
  if (!d) return html`<p class="sub">Yükleniyor…</p>`;
  const setTask = (i, patch) => setF({...f, tasks:f.tasks.map((t, j) => j === i ? {...t, ...patch, args:{...t.args, ...(patch.args || {})}} : t)});
  const submit = () => (track("core_action", {category:"degisiklik:" + f.type}), api("POST", "/api/gov/sites/" + siteId + "/changes", {...f, windowStart:f.windowStart || undefined, windowEnd:f.windowEnd || undefined}).then(j => { toast(j.change.status === "onay-bekliyor" ? j.change.id + " onaylayıcıya e-postayla gönderildi" : j.change.id + " oluşturuldu"); setOpen(false); setF(blank); load(); }).catch(e => toast(e.message)));
  const call = (path, body, msg) => api("POST", "/api/gov/changes/" + path, body).then(() => { toast(msg); load(); }).catch(e => toast(e.message));
  const c = d.changes.find(x => x.id === sel);
  return html`<div class="cs-grid">
    <section class="box cs-card hub-wide"><div class="hub-row-h"><h3><${Icon} n="branch" s=${17}/> Değişiklik talepleri</h3><button type="button" class="btn s" onClick=${() => setOpen(!open)}>${open ? "Vazgeç" : "+ Yeni talep"}</button></div>
      <p class="sub"><b>Standart:</b> yalnız geliştirme dalında kalan düşük riskli işler, önceden onaylı. <b>Normal:</b> canlıyı etkileyen işler (push, pull, komut); talep edenden farklı bir yetkili e-postayla onaylar. <b>Acil:</b> hemen uygulanır, onay sonradan alınır ve raporda işaretlenir.
        ${d.policy.requireCr ? html` <b class="gov-red">Bu sitede değişiklik talebi zorunlu.</b>` : ""}</p>
      ${open && html`<div class="gov-cr">
        <div class="hub-two"><label class="hub-lbl">Başlık<input class="in" value=${f.title} onInput=${e => setF({...f, title:e.target.value})} placeholder="ör. Güvenlik başlıklarını ekle"/></label>
          <label class="hub-lbl">Tür<select class="in" value=${f.type} onChange=${e => setF({...f, type:e.target.value, risk:e.target.value === "standart" ? "dusuk" : f.risk})}><option value="standart">Standart</option><option value="normal">Normal</option><option value="acil">Acil</option></select></label>
          <label class="hub-lbl">Risk<select class="in" value=${f.risk} onChange=${e => setF({...f, risk:e.target.value})}><option value="dusuk">Düşük</option><option value="orta">Orta</option><option value="yuksek">Yüksek</option></select></label></div>
        <label class="hub-lbl">Gerekçe (neden?)<textarea class="in" rows="2" value=${f.reason} onInput=${e => setF({...f, reason:e.target.value})} placeholder="ör. Güvenlik taramasında CSP eksik (orta, SLA 90 gün)"></textarea></label>
        <div class="gov-tasks"><b>İşlemler</b>${f.tasks.map((t, i) => html`<div class="gov-task" key=${i}>
          <select class="in" aria-label="İşlem" value=${t.type} onChange=${e => setTask(i, {type:e.target.value})}>${GOV_TASKS.map(k => html`<option key=${k} value=${k}>${tasksMeta[k]?.name || k}</option>`)}</select>
          ${["write_file", "commit", "push"].includes(t.type) && html`<input class="in" aria-label="Dal" placeholder="Dal (ör. core/csp)" list="gov-branches" value=${t.args.branch || ""} onInput=${e => setTask(i, {args:{branch:e.target.value}})}/>`}
          ${t.type === "branch" && html`<input class="in" aria-label="Yeni dal adı" placeholder="Yeni dal (ör. core/csp)" value=${t.args.name || ""} onInput=${e => setTask(i, {args:{name:e.target.value}})}/>`}
          ${t.type === "run" && html`<input class="in" aria-label="Komut adı" placeholder="Tanımlı komut adı (ör. restart)" value=${t.args.name || ""} onInput=${e => setTask(i, {args:{name:e.target.value}})}/>`}
          ${t.type === "write_file" && html`<input class="in" aria-label="Dosya yolu" placeholder="Dosya yolu" value=${t.args.path || ""} onInput=${e => setTask(i, {args:{path:e.target.value}})}/><textarea class="in gov-content" aria-label="Dosya içeriği" rows="3" placeholder="Yeni içerik" value=${t.args.content || ""} onInput=${e => setTask(i, {args:{content:e.target.value}})}></textarea>`}
          ${t.type === "commit" && html`<input class="in" aria-label="Commit mesajı" placeholder="Commit mesajı" value=${t.args.message || ""} onInput=${e => setTask(i, {args:{message:e.target.value}})}/>`}
          <button type="button" class="ib sm" aria-label="İşlemi kaldır" onClick=${() => setF({...f, tasks:f.tasks.filter((_, j) => j !== i)})}><${Icon} n="x" s=${13}/></button></div>`)}
          <datalist id="gov-branches">${devBranches.map(b => html`<option key=${b} value=${b}/>`)}</datalist>
          <button type="button" class="chip" onClick=${() => setF({...f, tasks:[...f.tasks, {type:"write_file", args:{}}]})}>+ İşlem ekle</button></div>
        <label class="hub-lbl">Uygulama planı<textarea class="in" rows="2" value=${f.plan} onInput=${e => setF({...f, plan:e.target.value})} placeholder="Adımlar, kim uygulayacak, nasıl doğrulanacak"></textarea></label>
        <label class="hub-lbl">Geri alma planı (zorunlu, somut)<textarea class="in" rows="2" value=${f.rollback} onInput=${e => setF({...f, rollback:e.target.value})} placeholder="ör. Sorun olursa önceki commit'e dönülür: git checkout abc123, systemctl restart uygulama (10 dk, BT ekibi)"></textarea></label>
        ${f.type !== "standart" && html`<label class="hub-lbl">Onaylayıcı<select class="in" value=${f.approverId} onChange=${e => setF({...f, approverId:e.target.value})}><option value="">${d.approvers.length ? "Seç" : "Onaylı yetkili yok (Raporlar › Yetkililer)"}</option>${d.approvers.map(a => html`<option key=${a.id} value=${a.id}>${a.name || a.email} · ${a.role}</option>`)}</select></label>`}
        <div class="hub-two"><label class="hub-lbl">Pencere başlangıcı (isteğe bağlı)<input class="in" type="datetime-local" value=${f.windowStart} onInput=${e => setF({...f, windowStart:e.target.value})}/></label><label class="hub-lbl">Pencere bitişi<input class="in" type="datetime-local" value=${f.windowEnd} onInput=${e => setF({...f, windowEnd:e.target.value})}/></label></div>
        <button type="button" class="btn s" onClick=${submit}>${f.type === "normal" ? "Talebi oluştur ve onaya gönder" : "Talebi oluştur"}</button></div>`}
      ${!d.changes.length ? html`<p class="sub">Henüz değişiklik talebi yok.</p>` : html`<ul class="cs-hist">${d.changes.map(x => html`<li key=${x.id}>
        <button type="button" class="cs-find-t" aria-expanded=${sel === x.id} onClick=${() => setSel(sel === x.id ? "" : x.id)}><span class=${"cs-st " + GOV_CST[x.status]}>${x.statusTr}</span><b><code>${x.id}</code> ${x.title}</b><small>${x.typeTr} · risk ${x.risk}${x.postApprovalPending ? " · sonradan onay bekleniyor" : ""}</small></button>
        ${sel === x.id && html`<div class="gov-detail">
          <div class="cs-kv"><div><b>Gerekçe</b><span>${x.reason || "—"}</span></div><div><b>İşlemler</b><span>${x.tasks.map(t => (tasksMeta[t.type]?.name || t.type) + (t.args.branch ? " · " + t.args.branch : "") + (t.args.name ? " · " + t.args.name : "") + (t.args.path ? " · " + t.args.path : "")).join(" → ")}</span></div>
            <div><b>Geri alma</b><span>${x.rollback}</span></div><div><b>Onay</b><span>${x.type === "standart" ? "Önceden onaylı (standart)" : (x.approver || "—") + (x.decision ? " · " + (x.decision === "onay" ? "onayladı" : "reddetti") + " " + govDate(x.decidedAt) + (x.decisionNote ? " · “" + x.decisionNote + "”" : "") : " · karar bekleniyor")}</span></div>
            ${x.windowStart && html`<div><b>Pencere</b><span>${govDate(x.windowStart)} – ${govDate(x.windowEnd)}</span></div>`}${x.review && html`<div><b>Gözden geçirme</b><span>${x.review}</span></div>`}</div>
          <div class="adapter-actions">
            ${x.status === "onaylandi" && html`<button type="button" class="btn s" onClick=${() => confirm(x.id + " sunucuda uygulansın mı?") && call(x.id + "/apply", {}, x.id + " uygulanıyor")}>Uygula</button>`}
            ${["onay-bekliyor", "onaylandi"].includes(x.status) && html`<button type="button" class="btn g s" onClick=${() => call(x.id + "/cancel", {}, "İptal edildi")}>İptal et</button>`}</div>
          ${["uygulandi", "basarisiz", "uygulaniyor"].includes(x.status) && html`<div class="gov-form"><textarea class="in" rows="2" aria-label="Geri alma notu" placeholder="Geri alma yapıldıysa ne yapıldığını yaz" value=${rb} onInput=${e => setRb(e.target.value)}></textarea><button type="button" class="btn g s" onClick=${() => call(x.id + "/rollback", {note:rb}, "Geri alma kaydedildi")}>Geri alındı olarak işaretle</button></div>`}
          ${["uygulandi", "basarisiz", "geri-alindi"].includes(x.status) && html`<div class="gov-form"><textarea class="in" rows="2" aria-label="Gözden geçirme" placeholder="Uygulama sonrası gözden geçirme: hedefe ulaşıldı mı, sorun oldu mu, ne öğrenildi? (en az 20 karakter)" value=${review.text} onInput=${e => setReview({...review, text:e.target.value})}></textarea>
            <select class="in" aria-label="Sonuç" value=${review.outcome} onChange=${e => setReview({...review, outcome:e.target.value})}><option value="basarili">Başarılı</option><option value="sorunlu">Sorunlu</option><option value="geri-alindi">Geri alındı</option></select>
            <button type="button" class="btn s" onClick=${() => call(x.id + "/review", {review:review.text, outcome:review.outcome}, "Değişiklik kapandı")}>Gözden geçir ve kapat</button></div>`}
        </div>`}</li>`)}</ul>`}</section></div>`;
}

function GovAudit({siteId, toast}) {
  const [d, setD] = useState(null), [busy, setBusy] = useState(false);
  const load = () => { setBusy(true); return api("GET", "/api/gov/sites/" + siteId + "/audit").then(setD).catch(e => toast(e.message)).finally(() => setBusy(false)); };
  useEffect(() => { load(); }, [siteId]);
  if (!d) return html`<p class="sub">Yükleniyor…</p>`;
  const v = d.verify;
  return html`<div class="cs-grid"><section class="box cs-card hub-wide">
    <div class="hub-row-h"><h3><${Icon} n="lock" s=${17}/> Değiştirilemez denetim kaydı</h3><button type="button" class="btn g s" disabled=${busy} onClick=${() => load().then(() => toast(v.ok ? "Zincir doğrulandı" : "Zincir kırık!"))}>${busy ? "Doğrulanıyor…" : "Zinciri doğrula"}</button></div>
    <p class=${"cs-note " + (v.ok ? "" : "gov-alarm")}><${Icon} n=${v.ok ? "check" : "alert"} s=${15}/><span>${v.ok ? html`<b>Zincir sağlam.</b> ${v.count} kayıt; her biri bir öncekinin SHA-256 özetini içeriyor. Zincir başı: <code>${(v.head || "—").slice(0, 24)}…</code> <button type="button" class="chip" onClick=${() => copyText(v.head || "", toast, "Zincir başı kopyalandı")}>Kopyala</button>`
      : html`<b>Zincir kırık:</b> ${v.brokenAt} numaralı kayıt (${govDate(v.at)}) değiştirilmiş ya da silinmiş olabilir. Bu durumu hemen inceleyin.`}</span></p>
    <p class="sub">Zincir başı, yetkililere giden her raporda yazılıdır. Sonradan aynı özetin zincirde bulunması geçmişin değiştirilmediğini kanıtlar.</p>
    <ul class="gov-audit">${d.entries.map(e => html`<li key=${e.id}><span class="gov-au-at">${govDate(e.at)}</span><b>${GOV_ACT[e.action] || e.action}</b>
      <small>${e.actor?.name || "—"}${e.detail.change ? " · " + e.detail.change : ""}${e.detail.type ? " · " + e.detail.type : ""}${e.detail.title ? " · " + e.detail.title : ""}${e.detail.score != null ? " · puan " + e.detail.score : ""}${e.detail.reason ? " · “" + e.detail.reason + "”" : ""}${e.detail.args?.contentBytes != null ? " · " + e.detail.args.contentBytes + " bayt, sha256 " + e.detail.args.contentSha256.slice(0, 12) : ""}${e.detail.ok === false ? " · hata" : ""}</small>
      <code title=${e.hash}>${e.hash.slice(0, 10)}</code></li>`)}</ul></section></div>`;
}

function GovPolicy({siteId, toast}) {
  const [p, setP] = useState(null), [busy, setBusy] = useState(false);
  useEffect(() => { api("GET", "/api/gov/sites/" + siteId + "/policy").then(setP).catch(e => toast(e.message)); }, [siteId]);
  if (!p) return null;
  const save = () => { setBusy(true); api("PUT", "/api/gov/sites/" + siteId + "/policy", {sla:p.sla, requireCr:p.requireCr}).then(j => { setP({...p, ...j}); toast("Kurallar kaydedildi"); }).catch(e => toast(e.message)).finally(() => setBusy(false)); };
  return html`<section class="box cs-card"><h3><${Icon} n="scale" s=${17}/> Yönetişim kuralları</h3>
    <p class="sub">Bulgu önem derecesine göre kapatma süresi (gün). Varsayılanlar sektör şablonlarına göre: kritik 7, yüksek 30, orta 90, düşük 180.</p>
    <div class="gov-sla">${Object.entries(GOV_SEV).map(([k, [l, c]]) => html`<label key=${k} class="hub-lbl"><span style=${{color:c}}>${l}</span><input class="in" type="number" min="1" max="365" value=${p.sla[k]} onInput=${e => setP({...p, sla:{...p.sla, [k]:+e.target.value}})}/></label>`)}</div>
    <label class="finder-switch"><input type="checkbox" checked=${p.requireCr} onChange=${e => setP({...p, requireCr:e.target.checked})}/><span>Sunucudaki her değişiklik bir değişiklik talebiyle yapılsın (elle yazma görevleri kapanır)</span></label>
    <button type="button" class="btn s" disabled=${busy} onClick=${save}>Kaydet</button></section>`;
}
