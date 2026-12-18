// Core Agent sayfası: şirketlerin canlı uygulama ve sitelerini bağla, tara, analiz et, dallarda geliştir ve yönet.
// Ana betikteki html, useState, useEffect, useMemo, useRef, api, Icon, UiDialog ve copyText küresellerini çalışma anında kullanır.

const CORE_SEV = {kritik:["Kritik","#ff6b6b"], yuksek:["Yüksek","#ffa94d"], orta:["Orta","#ffd43b"], dusuk:["Düşük","#74c0fc"], bilgi:["Bilgi","#adb5bd"]};
const coreTime = s => { if (!s) return "—"; const d = new Date(/Z$|T/.test(s) ? s : s.replace(" ", "T") + "Z"); const m = Math.round((Date.now() - d) / 60000); return m < 1 ? "az önce" : m < 60 ? m + " dk önce" : m < 1440 ? Math.round(m / 60) + " sa önce" : d.toLocaleDateString("tr-TR"); };

function CoreEase({n}) { return html`<span class="cs-ease" title=${"Kolaylık " + (6 - n) + "/5"}>${[1,2,3,4,5].map(i => html`<i key=${i} class=${i <= 6 - n ? "on" : ""}></i>`)}</span>`; }

function CoreScore({score, size = 64}) {
  const c = score >= 85 ? "#51cf66" : score >= 65 ? "#ffd43b" : score >= 40 ? "#ffa94d" : "#ff6b6b";
  return html`<span class="cs-score" style=${{"--c":c, "--p":score + "%", width:size, height:size}} role="img" aria-label=${"Güvenlik puanı " + score + "/100"}><b>${score}</b></span>`;
}

function CoreConnect({meta, close, onDone, toast}) {
  const [method, setMethod] = useState("");
  const [f, setF] = useState({name:"", url:"", appId:"", repo:""});
  const [apps, setApps] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { if (method === "gitmapp" && !apps) api("GET", "/api/apps").then(j => setApps((j.apps || []).filter(a => a.slug))).catch(() => setApps([])); }, [method]);
  const m = meta.methods.find(x => x.id === method);
  const submit = async e => { e.preventDefault(); setBusy(true); setErr("");
    try { const j = await api("POST", "/api/core/sites", {method, ...f}); track("core_action", {category:"baglan:" + method}); toast("Bağlandı: " + j.site.name); onDone(j.site.id); }
    catch (x) { setErr(x.message); } finally { setBusy(false); } };
  return html`<${UiDialog} label="Yeni bağlantı" width="720px" close=${close}><div class="skill-detail cs-connect">
    <div class="eng-head"><div><span class="erp-kicker">Core Agent</span><h2>${m ? m.name : "Nasıl bağlanalım?"}</h2></div><button type="button" class="ib" aria-label="Kapat" onClick=${close}><${Icon} n="x"/></button></div>
    ${!m ? html`<p>En kolay yöntemden başla. Sonradan aynı siteye başka yöntem de ekleyebilirsin.</p>
      <div class="cs-methods">${[...meta.methods].sort((a, b) => a.ease - b.ease).map(x => html`<button type="button" key=${x.id} class="cs-method" onClick=${() => setMethod(x.id)}>
        <span class="cs-method-top"><${Icon} n=${x.icon} s=${20}/><b>${x.name}</b><${CoreEase} n=${x.ease}/></span>
        <em>${x.badge}</em><span>${x.gives}</span><small><b>Gerekenler:</b> ${x.needs}</small></button>`)}</div>`
    : html`<form class="cs-form" onSubmit=${submit}>
      <ol class="cs-steps">${m.steps.map((s, i) => html`<li key=${i}>${s}</li>`)}</ol>
      <p class="sub">${m.needs}</p>
      ${method === "gitmapp" && html`<label>Proje<select class="in" required value=${f.appId} onChange=${e => setF({...f, appId:e.target.value})}><option value="">${apps === null ? "Yükleniyor…" : apps.length ? "Yayındaki projeni seç" : "Yayında projen yok"}</option>${(apps || []).map(a => html`<option key=${a.id} value=${a.id}>${a.title}</option>`)}</select></label>`}
      ${method === "github" && html`<label>Depo (owner/ad)<input class="in" required placeholder="firma/web-sitesi" value=${f.repo} onInput=${e => setF({...f, repo:e.target.value})}/></label>`}
      ${method !== "gitmapp" && html`<label>Web adresi ${method === "github" ? "(isteğe bağlı)" : method === "agent" ? "(isteğe bağlı, tarama için)" : ""}<input class="in" type="text" inputmode="url" required=${method === "url" || method === "panel"} placeholder="https://firma.com.tr" value=${f.url} onInput=${e => setF({...f, url:e.target.value})}/></label>`}
      <label>Ad (isteğe bağlı)<input class="in" placeholder="Örn: Firma web sitesi" value=${f.name} onInput=${e => setF({...f, name:e.target.value})}/></label>
      ${method === "panel" && html`<div class="cs-note"><${Icon} n="info" s=${16}/><span>Panel yöntemi: cPanel'de <b>Güvenlik › Manage API Tokens</b> ile yalnız gerekli yetkilerle bir token, Plesk'te <code>plesk bin secret_key</code> ile REST anahtarı oluştur. Hostinger anahtarını <b>Bağdaştırıcılar</b>'dan bağlayabilirsin. Site burada taranır; Python çalıştırabiliyorsan bağlayıcı daha fazla yetenek verir.</span></div>`}
      ${err && html`<p class="cs-err" role="alert">${err}</p>`}
      <div class="adapter-actions"><button type="button" class="btn g" onClick=${() => { setMethod(""); setErr(""); }}>Geri</button><button class="btn" disabled=${busy}>${busy ? "Bağlanıyor…" : "Bağla"}</button></div>
    </form>`}
  </div></${UiDialog}>`;
}

function CoreResult({t}) {
  if (t.status !== "bitti") return html`<p class="sub">${t.status === "calisiyor" ? "Bağlayıcı çalıştırıyor…" : "Kuyrukta, bağlayıcı bekleniyor…"}</p>`;
  if (!t.ok) return html`<p class="cs-err">${t.error}</p>`;
  const r = t.result || {};
  if (t.type === "inspect") return html`<div class="cs-kv">
    <div><b>Sistem</b><span>${r.os} · Python ${r.python}</span></div>
    ${r.disk && html`<div><b>Disk</b><span>%${r.disk.used_pct} dolu · ${r.disk.free_gb} GB boş</span></div>`}
    ${r.memory && html`<div><b>Bellek</b><span>${r.memory.available_mb} / ${r.memory.total_mb} MB boş · yük ${(r.load || []).map(x => x.toFixed(2)).join(" ")}</span></div>`}
    <div><b>Yığın</b><span>${Object.keys(r.stacks || {}).join(", ") || "Tanınmadı"}</span></div>
    <div><b>Git</b><span>${(r.git || []).map(g => (g.path === "." ? "kök" : g.path) + " · " + g.branch + (g.changed ? " · " + g.changed + " değişiklik" : "")).join(" | ") || "Depo yok"}</span></div>
    <div><b>Araçlar</b><span>${Object.entries(r.tools || {}).filter(([, v]) => v).map(([k]) => k).join(", ")}</span></div>
    <div><b>İzinler</b><span>yazma ${r.policy?.allow_write ? "açık" : "kapalı"} · komut ${r.policy?.allow_run ? "açık" : "kapalı"} · push ${r.policy?.allow_push ? "açık" : "kapalı"}</span></div>
    ${r.commands?.length > 0 && html`<div><b>Komutlar</b><span>${r.commands.join(", ")}</span></div>`}</div>`;
  if (t.type === "secrets") return html`<div>${!r.hits.length ? html`<p class="cs-ok">${r.scanned} dosyada sır bulunmadı.</p>` : html`<ul class="cs-find">${r.hits.map((h, i) => html`<li key=${i} class=${"sev-" + h.sev}><span class="cs-sev">${CORE_SEV[h.sev]?.[0]}</span><div><b>${h.kind}</b><code>${h.file}${h.line ? ":" + h.line : ""}</code><small>${h.snippet}</small></div></li>`)}</ul>`}
    ${r.world_writable?.length > 0 && html`<p class="cs-err">Herkesin yazabildiği ${r.world_writable.length} dosya: ${r.world_writable.slice(0, 5).join(", ")}</p>`}</div>`;
  const text = r.tree || r.content || (r.logs && Object.entries(r.logs).map(([k, v]) => "── " + k + " ──\n" + v).join("\n\n")) ||
    (t.type === "git" && ["branch", "status", "log", "branches", "worktrees"].map(k => "── " + k + " ──\n" + (r[k] || "")).join("\n\n")) || r.diff || r.stdout;
  return html`<div>${r.keys && html`<p class="sub">Sır dosyası: yalnız anahtar adları gönderildi → ${r.keys.join(", ")}</p>`}
    ${text ? html`<pre class="cs-pre">${text}</pre>` : html`<pre class="cs-pre">${JSON.stringify(r, null, 2).slice(0, 20000)}</pre>`}</div>`;
}

function CoreSite({id, meta, back, toast, go}) {
  const [d, setD] = useState(null), [tab, setTab] = useState("genel"), [busy, setBusy] = useState(""), [token, setToken] = useState(null), [err, setErr] = useState("");
  const [vres, setVres] = useState(null), [gh, setGh] = useState(null), [pb, setPb] = useState("guvenlik"), [qn, setQn] = useState("");
  const [file, setFile] = useState({path:"", branch:"", content:"", loaded:false}), [newBr, setNewBr] = useState(""), [msg, setMsg] = useState(""), [open, setOpen] = useState("");
  const load = () => api("GET", "/api/core/sites/" + id).then(setD).catch(e => setErr(e.message));
  useEffect(() => { load(); }, [id]);
  const waiting = d && (d.site.pending > 0 || (token && !d.site.agent?.online));
  useEffect(() => { if (!waiting) return; const t = setInterval(load, 2000); return () => clearInterval(t); }, [waiting]);
  useEffect(() => { if (tab === "dallar" && d?.site.method === "github" && !gh) api("GET", "/api/core/sites/" + id + "/github").then(setGh).catch(e => setGh({error:e.message})); }, [tab, d]);
  if (err) return html`<div class="csite"><button class="btn g s" onClick=${back}><${Icon} n="arrowLeft" s=${15}/> Siteler</button><p class="cs-err">${err}</p></div>`;
  if (!d) return html`<div class="csite"><p class="sub">Yükleniyor…</p></div>`;
  const s = d.site, agent = s.agent, info = agent?.info || {};
  const act = async (key, fn, ok) => { setBusy(key); track("core_action", {category:key.slice(0, 40)}); try { const j = await fn(); if (ok) toast(typeof ok === "function" ? ok(j) : ok); await load(); return j; } catch (e) { toast(e.message); } finally { setBusy(""); } };
  const task = (type, args = {}, label) => act("t-" + type, () => {
    const w = meta.tasks[type]?.write;
    if (w && !confirm((label || meta.tasks[type].name) + "\n\nBu görev sunucuda değişiklik yapar. Bağlayıcıda izin verilmişse uygulanır. Devam edilsin mi?")) throw new Error("Vazgeçildi");
    return api("POST", "/api/core/sites/" + id + "/tasks", {type, args, confirm:w || undefined});
  }, (meta.tasks[type]?.name || type) + " kuyruğa alındı");
  const lastOf = type => d.tasks.find(t => t.type === type && t.status === "bitti" && t.ok);
  const devBranches = lastOf("git")?.result?.dev_branches || [];
  const scan = d.scan, canAgent = s.method !== "gitmapp" && s.method !== "github", hasAgent = canAgent && (s.method === "agent" || !!agent);
  const host = s.url ? new URL(s.url).hostname : "";
  const tabs = [["genel","Genel","home"], ["tarama","Güvenlik taraması","shield"], ["aciklar","Açıklar ve SLA","target"], ...(hasAgent ? [["sunucu","Sunucu","server"]] : []), ...(s.method === "github" || hasAgent ? [["dallar","Dallar","branch"]] : []), ["analiz","Yapay zekâ analizi","sparkles"], ...(s.method !== "gitmapp" && s.method !== "github" ? [["degisiklik","Değişiklikler","swap"]] : []), ["denetim","Denetim kaydı","lock"], ...(hasAgent ? [["gecmis","Görev geçmişi","history"]] : [])];
  const installCmd = token && [
    "curl -fsSL " + token.server + "/api/core/agent.py -o ~/core_agent.py",
    "python3 ~/core_agent.py setup --server " + token.server + " --token " + token.token + " --root /var/www/uygulama",
    "python3 ~/core_agent.py run",
  ];
  return html`<div class="csite cs-site">
    <div class="cs-site-head">
      <button type="button" class="btn g s" onClick=${back}><${Icon} n="arrowLeft" s=${15}/> Siteler</button>
      <div class="cs-site-title"><h2>${s.name}</h2><span>${s.url ? html`<a href=${s.url} target="_blank" rel="noopener noreferrer">${s.url}</a>` : s.repo || ""}</span></div>
      <div class="cs-badges"><span class="cs-badge">${meta.methods.find(m => m.id === s.method)?.name}</span>
        ${s.url && html`<span class=${"cs-badge " + (s.verified ? "ok" : "warn")}>${s.verified ? "Sahiplik doğrulandı" : "Sahiplik doğrulanmadı"}</span>`}
        ${canAgent && html`<span class=${"cs-badge " + (agent?.online ? "ok" : "")}><i class=${"cs-dot" + (agent?.online ? " on" : "")}></i>${agent ? agent.online ? "Bağlayıcı çevrimiçi" : "Bağlayıcı çevrimdışı · " + coreTime(agent.lastSeen) : "Bağlayıcı yok"}</span>`}</div>
    </div>
    <div class="cs-tabs" role="tablist">${tabs.map(([k, l, ic]) => html`<button type="button" role="tab" key=${k} aria-selected=${tab === k} onClick=${() => setTab(k)}><${Icon} n=${ic} s=${15}/>${l}</button>`)}</div>

    ${tab === "genel" && html`<div class="cs-grid">
      ${s.url && !s.verified && html`<section class="box cs-card"><h3><${Icon} n="key" s=${17}/> Alan adı sahipliğini doğrula</h3>
        <p class="sub">Derin güvenlik taraması (açık dosyalar, CORS, yanlış yapılandırma) yalnız sahibi olduğun alan adında çalışır. Üç yoldan birini uygula:</p>
        <ol class="cs-verify">
          <li><b>DNS TXT kaydı</b> · ${host}<code>gitmapp-verify=${s.verifyToken}</code><button type="button" class="chip" onClick=${() => copyText("gitmapp-verify=" + s.verifyToken, toast)}>Kopyala</button></li>
          <li><b>Dosya</b> · /.well-known/gitmapp-verify.txt içeriği<code>${s.verifyToken}</code><button type="button" class="chip" onClick=${() => copyText(s.verifyToken, toast)}>Kopyala</button></li>
          <li><b>Meta etiketi</b> · ana sayfanın head bölümüne<code>${'<meta name="gitmapp-verify" content="' + s.verifyToken + '">'}</code><button type="button" class="chip" onClick=${() => copyText('<meta name="gitmapp-verify" content="' + s.verifyToken + '">', toast)}>Kopyala</button></li></ol>
        <button type="button" class="btn s" disabled=${busy === "v"} onClick=${() => act("v", () => api("POST", "/api/core/sites/" + id + "/verify").then(j => (setVres(j), j)), j => j.verified ? "Sahiplik doğrulandı" : "Henüz doğrulanamadı")}>${busy === "v" ? "Kontrol ediliyor…" : "Doğrula"}</button>
        ${vres && !vres.verified && html`<p class="cs-err">${vres.tried.join(" · ")}</p>`}</section>`}

      ${canAgent && html`<section class="box cs-card"><h3><${Icon} n="terminal" s=${17}/> Core Agent bağlayıcısı</h3>
        <p class="sub">Sunucundaki bağlayıcı, izin verdiğin envanter, dosya ve komut görevlerini çalıştırır. Merkezdeki Kod Ajanı ise bağlı GitHub deposunda geliştirme için kullanılır; iki yolun izinleri ayrıdır.</p>
        ${agent && !token ? html`<p class="sub">${agent.online ? "Çevrimiçi" : "Son görülme " + coreTime(agent.lastSeen)}${info.host ? " · " + info.host : ""}${info.root ? " · " + info.root : ""}</p>
          <div class="adapter-actions"><button type="button" class="btn g s" onClick=${() => confirm("Yeni token oluşturulursa mevcut bağlayıcının bağlantısı kesilir. Devam?") && act("tok", () => api("POST", "/api/core/sites/" + id + "/agent-token").then(j => (setToken(j), j)), "Yeni token oluşturuldu")}>Token'ı yenile</button>
          <button type="button" class="btn g s" onClick=${() => confirm("Bağlayıcının erişimi hemen iptal edilsin mi?") && act("rev", () => api("DELETE", "/api/core/sites/" + id + "/agent"), "Bağlayıcı erişimi iptal edildi")}>Erişimi iptal et</button></div>`
        : token ? html`<p class="sub">Sunucunda (SSH ya da panel terminali) sırayla çalıştır. <b>Token yalnız şimdi gösterilir.</b> <code>/var/www/uygulama</code> yerine uygulamanın klasörünü yaz.</p>
          ${installCmd.map((c, i) => html`<div class="cs-cmd" key=${i}><code>${c}</code><button type="button" class="chip" onClick=${() => copyText(c, toast)}>Kopyala</button></div>`)}
          <details class="erp-src"><summary>İzinler, komutlar ve kalıcı çalıştırma</summary><p>Bağlayıcı varsayılan olarak <b>salt okunur</b>. Dalda düzenleme için <code>--allow-write</code>, dalı göndermek için <code>--allow-push</code>, tanımlı komutlar için <code>--allow-run</code> ekle. <code>core_agent.json</code> içinde <code>"commands": {"restart": "systemctl restart uygulama"}</code>, <code>"logs": {"nginx": "/var/log/nginx/error.log"}</code>, <code>"health": ["http://127.0.0.1:3000/health"]</code> tanımlayabilirsin. Kalıcı çalıştırma: <code>python3 ~/core_agent.py systemd</code> çıktısını systemd servisi olarak kaydet.</p></details>
          <p class=${"cs-wait" + (agent?.online ? " ok" : "")} role="status"><i class=${"cs-dot" + (agent?.online ? " on" : "")}></i>${agent?.online ? "Bağlayıcı bağlandı" : "Bağlayıcının bağlanması bekleniyor…"}</p>
          ${agent?.online && html`<button type="button" class="btn s" onClick=${() => { setToken(null); setTab("sunucu"); }}>Sunucuya geç</button>`}`
        : html`<p class="sub">Sunucuna tek bir Python dosyası kurulur; Gitmapp'e yalnız dışarıya HTTPS ile bağlanır. Port açmak, SSH anahtarı ya da şifre paylaşmak gerekmez.</p>
          <button type="button" class="btn s" disabled=${busy === "tok"} onClick=${() => act("tok", () => api("POST", "/api/core/sites/" + id + "/agent-token").then(j => (setToken(j), j)))}>Kurulum komutlarını oluştur</button>`}</section>`}

      ${s.method === "gitmapp" && html`<section class="box cs-card"><h3><${Icon} n="apps" s=${17}/> Gitmapp projesi</h3><p class="sub">Bu uygulama Gitmapp'te barınıyor. Kod değişikliklerini Stüdyo'da dallar ve sürümlerle yap; Core Agent canlı adresi tarar ve analiz eder.</p><button type="button" class="btn s" onClick=${() => go("uygulamalarim")}>Projelerde aç</button></section>`}

      <${GovPolicy} siteId=${id} toast=${toast}/>
      <section class="box cs-card cs-wide"><h3><${Icon} n="layers" s=${17}/> Görev kitapları</h3><p class="sub">Hazır denetim akışları, gerekli salt okunur görevleri ve taramayı başlatır. Sonuçları Yapay zekâ analizi sekmesinde değerlendirebilirsin.</p>
        <div class="cs-pbs">${meta.playbooks.map(p => html`<div class="cs-pb" key=${p.id}><span class="erp-kicker">${p.cat}</span><b>${p.name}</b><span>${p.desc}</span>
          <small>${[...p.tasks.map(t => meta.tasks[t].name), ...(p.scan ? [p.deep ? "Derin tarama" : "Tarama"] : [])].join(" · ")}</small>
          <button type="button" class="btn g s" disabled=${!!busy} onClick=${() => act("pb-" + p.id, () => api("POST", "/api/core/sites/" + id + "/playbook", {id:p.id}), j => p.name + " başladı · " + j.tasks.length + " görev" + (j.scan ? " · puan " + j.scan.score : ""))}>${busy === "pb-" + p.id ? "Çalışıyor…" : "Çalıştır"}</button></div>`)}</div></section>
    </div>`}

    ${tab === "tarama" && html`<div class="cs-scan">
      <div class="box cs-scan-top">${scan ? html`<${CoreScore} score=${scan.score}/>` : html`<${Icon} n="shield" s=${40}/>`}
        <div><h3>${scan ? (scan.deep ? "Derin tarama" : "Temel tarama") + " · " + coreTime(scan.at) : "Henüz tarama yok"}</h3>
          <p class="sub">${scan ? scan.findings.length + " bulgu · yanıt " + scan.meta.ms + " ms" + (scan.meta.tlsDays != null ? " · sertifika " + scan.meta.tlsDays + " gün" : "") + (scan.meta.server ? " · " + scan.meta.server : "") : "Güvenlik başlıkları, TLS, çerezler, eski kütüphaneler ve karışık içerik denetlenir."}</p></div>
        <div class="adapter-actions"><button type="button" class="btn s" disabled=${!!busy || !s.url} onClick=${() => act("scan", () => api("POST", "/api/core/sites/" + id + "/scan", {}), j => "Tarama bitti · puan " + j.score)}>${busy === "scan" ? "Taranıyor…" : "Temel tarama"}</button>
          <button type="button" class="btn g s" disabled=${!!busy || !s.verified} title=${s.verified ? "" : "Önce sahipliği doğrula"} onClick=${() => act("scan", () => api("POST", "/api/core/sites/" + id + "/scan", {deep:true}), j => "Derin tarama bitti · puan " + j.score)}>Derin tarama</button></div></div>
      ${!s.verified && s.url && html`<p class="cs-note"><${Icon} n="lock" s=${15}/><span>Derin tarama yalnız sahipliği doğrulanmış alan adında çalışır (Genel sekmesi). Başkasının sitesini izinsiz taramak yasal sorun doğurur.</span></p>`}
      ${scan && html`<div class="cs-sevbar">${Object.entries(CORE_SEV).map(([k, [l, c]]) => { const n = scan.findings.filter(f => f.sev === k).length; return html`<span key=${k} style=${{"--c":c}}><b>${n}</b> ${l}</span>`; })}</div>
        <ul class="cs-find">${scan.findings.map(f => html`<li key=${f.id} class=${"sev-" + f.sev}><span class="cs-sev">${CORE_SEV[f.sev][0]}</span>
          <div><button type="button" class="cs-find-t" aria-expanded=${open === f.id} onClick=${() => setOpen(open === f.id ? "" : f.id)}><b>${f.title}</b><${Icon} n=${open === f.id ? "chevUp" : "chevDown"} s=${15}/></button>
          ${f.detail && html`<small>${f.detail}</small>`}${open === f.id && html`<p class="cs-fix"><b>Düzeltme:</b> ${f.fix}</p>`}</div></li>`)}</ul>`}
    </div>`}

    ${tab === "sunucu" && html`<div class="cs-grid">
      ${!agent ? html`<section class="box cs-card cs-wide"><p>Önce Genel sekmesinden bağlayıcıyı kur.</p></section>` : html`
      <section class="box cs-card cs-wide"><h3>Salt okunur görevler</h3><div class="cs-taskbtns">${Object.entries(meta.tasks).filter(([, v]) => !v.write && !["read_file"].includes(v)).filter(([k]) => k !== "read_file").map(([k, v]) => html`<button type="button" key=${k} class="cs-taskbtn" disabled=${busy === "t-" + k} onClick=${() => task(k)}><${Icon} n=${v.icon} s=${18}/><b>${v.name}</b><span>${v.desc}</span></button>`)}</div></section>
      <section class="box cs-card cs-wide"><h3>Dosya</h3>
        <div class="cs-row"><select class="in" aria-label="Dal" value=${file.branch} onChange=${e => setFile({...file, branch:e.target.value})}><option value="">Canlı klasör (salt okunur)</option>${devBranches.map(b => html`<option key=${b} value=${b}>${b}</option>`)}</select>
          <input class="in" aria-label="Dosya yolu" placeholder="ör. index.php ya da src/app.js" value=${file.path} onInput=${e => setFile({...file, path:e.target.value})}/>
          <button type="button" class="btn g s" disabled=${!file.path} onClick=${() => task("read_file", {path:file.path, ...(file.branch ? {branch:file.branch} : {})})}>Oku</button></div>
        ${(() => { const r = d.tasks.find(t => t.type === "read_file" && t.status === "bitti"); return r && html`<div class="cs-out"><small>${r.args.path}${r.args.branch ? " · " + r.args.branch : " · canlı"}</small><${CoreResult} t=${r}/>
          ${r.ok && r.result.content != null && file.branch && html`<button type="button" class="chip" onClick=${() => setFile({...file, path:r.args.path, content:r.result.content, loaded:true})}>Bu dalda düzenle</button>`}</div>`; })()}
        ${file.loaded && html`<textarea class="in cs-editor" aria-label="Dosya içeriği" value=${file.content} onInput=${e => setFile({...file, content:e.target.value})}></textarea>
          <div class="adapter-actions"><button type="button" class="btn s" onClick=${() => task("write_file", {path:file.path, branch:file.branch, content:file.content}, file.path + " dosyasını " + file.branch + " dalına yaz")}>Dala kaydet</button><button type="button" class="btn g s" onClick=${() => setFile({...file, loaded:false})}>Vazgeç</button></div>`}
        <p class="sub">Düzenleme yalnız geliştirme dalında yapılır; canlı klasör değişmez. Dal açmak için Dallar sekmesi.</p></section>
      ${(info.commands || []).length > 0 && html`<section class="box cs-card"><h3>Tanımlı komutlar</h3><div class="adapter-actions">${info.commands.map(c => html`<button type="button" class="btn g s" key=${c} onClick=${() => task("run", {name:c}, "“" + c + "” komutunu çalıştır")}><${Icon} n="terminal" s=${14}/> ${c}</button>`)}</div></section>`}
      ${d.tasks.filter(t => t.type !== "read_file").slice(0, 1).map(t => html`<section class="box cs-card cs-wide" key=${t.id}><h3>${meta.tasks[t.type]?.name} <small class="sub">${coreTime(t.created)}</small></h3><${CoreResult} t=${t}/></section>`)}`}
    </div>`}

    ${tab === "dallar" && html`<div class="cs-grid">
      ${s.method === "github" && html`<section class="box cs-card cs-wide"><h3><${Icon} n="github" s=${17}/> ${s.repo}</h3>
        ${!gh ? html`<p class="sub">Yükleniyor…</p>` : gh.error ? html`<p class="cs-err">${gh.error}</p>` : html`
          <div class="cs-row"><input class="in" aria-label="Yeni dal adı" placeholder="ör. core/guvenlik-basliklari" value=${newBr} onInput=${e => setNewBr(e.target.value)}/>
            <button type="button" class="btn s" disabled=${!newBr} onClick=${() => act("gb", () => api("POST", "/api/core/sites/" + id + "/github/branch", {name:newBr}).then(j => { setGh(null); setNewBr(""); window.open(j.compare, "_blank", "noopener"); return j; }), j => j.branch + " dalı açıldı")}>Dal aç (${gh.default}'dan)</button></div>
          <div class="cs-cols"><div><h4>Dallar</h4><ul class="cs-list">${gh.branches.map(b => html`<li key=${b.name}><code>${b.sha}</code> ${b.name}${b.name === gh.default ? html` <em>ana</em>` : ""}${b.protected ? html` <em>korumalı</em>` : ""}</li>`)}</ul></div>
            <div><h4>Son commit'ler</h4><ul class="cs-list">${gh.commits.map(c => html`<li key=${c.sha}><code>${c.sha}</code> ${c.msg} <small>${c.author}</small></li>`)}</ul></div></div>`}</section>`}
      ${hasAgent && html`<section class="box cs-card cs-wide"><h3><${Icon} n="branch" s=${17}/> Sunucudaki geliştirme dalları</h3>
        <p class="sub">Dal, canlı klasörün dışında ayrı bir çalışma ağacında açılır (git worktree). Akış: dal aç → Sunucu › Dosya'dan düzenle → commit → push → GitHub'da PR → yayına alma.</p>
        <div class="cs-row"><input class="in" aria-label="Dal adı" placeholder="ör. core/hata-duzeltme" value=${newBr} onInput=${e => setNewBr(e.target.value)}/><button type="button" class="btn s" disabled=${!newBr || !agent} onClick=${() => { task("branch", {name:newBr}, newBr + " dalını aç"); setNewBr(""); }}>Dal aç</button>
          <button type="button" class="btn g s" disabled=${!agent} onClick=${() => task("git")}>Git durumunu yenile</button></div>
        ${devBranches.length > 0 && html`<ul class="cs-list">${devBranches.map(name => { return html`<li key=${name}><${Icon} n="branch" s=${14}/> ${name}
          <span class="cs-inline"><input class="in" aria-label=${"Commit mesajı " + name} placeholder="Commit mesajı" value=${msg} onInput=${e => setMsg(e.target.value)}/>
          <button type="button" class="chip" onClick=${() => task("commit", {branch:name, message:msg || "Core Agent değişikliği"}, name + " dalına commit")}>Commit</button>
          <button type="button" class="chip" onClick=${() => task("push", {branch:name}, name + " dalını origin'e gönder")}>Push</button></span></li>`; })}</ul>`}
        ${lastOf("git") && html`<${CoreResult} t=${lastOf("git")}/>`}</section>`}
    </div>`}

    ${tab === "aciklar" && html`<${GovFindings} siteId=${id} toast=${toast}/>`}
    ${tab === "degisiklik" && html`<${GovChanges} siteId=${id} toast=${toast} tasksMeta=${meta.tasks} devBranches=${devBranches}/>`}
    ${tab === "denetim" && html`<${GovAudit} siteId=${id} toast=${toast}/>`}
    ${tab === "analiz" && html`<div class="cs-grid"><section class="box cs-card cs-wide"><h3><${Icon} n="sparkles" s=${17}/> Yapay zekâ analizi</h3>
      <p class="sub">Son tarama ve görev sonuçlarını kanıt olarak kullanır; bulguları önceliklendirir, düzeltme adımlarını ve sıradaki görevleri yazar.</p>
      <div class="cs-row"><select class="in" aria-label="Görev kitabı" value=${pb} onChange=${e => setPb(e.target.value)}>${meta.playbooks.map(p => html`<option key=${p.id} value=${p.id}>${p.name}</option>`)}</select>
        <input class="in" aria-label="Soru" placeholder="İsteğe bağlı soru: ör. ödeme sayfası neden yavaş?" value=${qn} onInput=${e => setQn(e.target.value)}/>
        <button type="button" class="btn s" disabled=${busy === "ai"} onClick=${() => act("ai", () => api("POST", "/api/core/sites/" + id + "/analyze", {playbook:pb, question:qn}), "Analiz hazır")}>${busy === "ai" ? "Analiz ediliyor…" : "Analiz et"}</button></div>
      ${d.analysis && html`<div class="cs-ai"><small class="sub">${meta.playbooks.find(p => p.id === d.analysis.playbook)?.name} · ${coreTime(d.analysis.at)}</small><div class="cs-md">${d.analysis.text}</div></div>`}</section></div>`}

    ${tab === "gecmis" && html`<div class="cs-grid"><section class="box cs-card cs-wide"><h3>Görev geçmişi</h3>${!d.tasks.length ? html`<p class="sub">Henüz görev yok.</p>` : html`<ul class="cs-hist">${d.tasks.map(t => html`<li key=${t.id}>
      <button type="button" class="cs-find-t" aria-expanded=${open === t.id} onClick=${() => setOpen(open === t.id ? "" : t.id)}><span class=${"cs-st st-" + (t.status !== "bitti" ? "wait" : t.ok ? "ok" : "bad")}>${t.status !== "bitti" ? "Bekliyor" : t.ok ? "Tamam" : "Hata"}</span><b>${meta.tasks[t.type]?.name || t.type}</b><small>${t.args.path || t.args.branch || t.args.name || ""} · ${coreTime(t.created)}</small></button>
      ${open === t.id && html`<${CoreResult} t=${t}/>`}</li>`)}</ul>`}</section></div>`}
  </div>`;
}

function CoreAgentPage({go, toast, auth}) {
  const [meta, setMeta] = useState(null), [sites, setSites] = useState(null), [err, setErr] = useState(""), [add, setAdd] = useState(false);
  const [sel, setSel] = useState(() => (location.hash.match(/[?&]site=(\w+)/) || [])[1] || "");
  const pick = id => { setSel(id); history.replaceState(null, "", "#core" + (id ? "?site=" + id : "")); window.scrollTo(0, 0); };
  const loadSites = () => api("GET", "/api/core/sites").then(j => setSites(j.sites)).catch(e => setErr(e.message));
  useEffect(() => { api("GET", "/api/core/meta").then(setMeta).catch(e => setErr(e.message)); if (auth?.user) loadSites(); }, [auth?.user?.id]);
  if (!auth?.user) return html`<section class="explore csite">${typeof VisualPageHero !== "undefined" ? html`<${VisualPageHero}
    eyebrow="Core Agent · Canlı Siteler"
    title="Canlı uygulamanı bağla, tara, geliştir"
    description="Gitmapp’teki veya kendi sunucundaki uygulama ve siteleri tek merkezden denetle; güvenlik açıklarını gör ve izin verdiğin değişiklikleri ayrı dalda uygula. Başlamak için giriş yap."
    scene="agent-hub"
    steps=${[
      {title:"Siteni veya sunucunu bağla",desc:"Alan adı, GitHub deposu veya salt okunur sunucu bağlayıcısı ile hedefi ekle."},
      {title:"Güvenlik ve kalite taraması al",desc:"Sahiplik doğrulandıktan sonra otomatik güvenlik, hız ve yapı denetimi çalışır."},
      {title:"Ayrı dalda güvenle geliştir",desc:"Önerilen yamalar canlıya dokunmadan ayrı dalda hazırlanır ve senin onayını bekler."}
    ]}
  />` : html`<div class="cs-hero"><h1>Core Agent · Siteler</h1><p>Uygulama ve sitelerini bağla, tara ve analiz et. Sunucu bağlayıcısıyla, izin verdiğin değişiklikleri ayrı dalda uygula. Kullanmak için giriş yap.</p></div>`}</section>`;
  if (err) return html`<section class="explore csite"><p class="cs-err">${err}</p></section>`;
  if (!meta || !sites) return html`<section class="explore csite"><p class="sub">Yükleniyor…</p></section>`;
  if (sel) return html`<section class="explore"><${CoreSite} key=${sel} id=${sel} meta=${meta} toast=${toast} go=${go} back=${() => { pick(""); loadSites(); }}/></section>`;
  return html`<section class="explore csite">
    ${typeof VisualPageHero !== "undefined" ? html`<${VisualPageHero}
      eyebrow="Core Agent · Canlı Siteler & Sunucular"
      title="Canlı uygulamanı bağla, tara, geliştir"
      description="Gitmapp’teki ya da kiralık sunucudaki uygulama ve siteleri tek yerden yönet: güvenlik açıklarını bul, sunucuyu analiz et, değişiklikleri canlıya dokunmadan ayrı dalda yap."
      scene="agent-hub"
      actions=${html`<button type="button" class="btn" onClick=${() => setAdd(true)}><${Icon} n="plus" s=${16}/> Yeni bağlantı</button>`}
      steps=${[
        {title:"Hedef ekle",desc:"Web sitesi, GitHub deposu veya sunucu bağlayıcısı seçerek yeni bağlantı oluştur."},
        {title:"Taramayı incele",desc:"Site kartına dokununca güvenlik puanı, bulgular ve önerilen yamalar açılır."},
        {title:"Onaylı dalda uygula",desc:"Kritik işlemler ana dala dokunmaz; her değişiklik insan onayıyla ilerler."}
      ]}
      legend=${[
        {label:"Doğrulandı",text:"Alan adı sahipliği doğrulandığı için derin tarama aktif.",color:"#34d399"},
        {label:"Salt okunur bağlayıcı",text:"Sunucu sahibi açmadıkça yazma veya komut çalıştırmaz.",color:"#60a5fa"}
      ]}
    />` : html`<div class="cs-hero"><div><span class="erp-kicker">Core Agent · Siteler</span><h1>Canlı uygulamanı bağla, tara, geliştir</h1><p>Gitmapp'teki ya da kiralık sunucudaki uygulama ve siteleri tek yerden yönet.</p></div><button type="button" class="btn" onClick=${() => setAdd(true)}><${Icon} n="plus" s=${16}/> Yeni bağlantı</button></div>`}
    ${!sites.length ? html`<div class="cs-methods cs-intro">${[...meta.methods].sort((a, b) => a.ease - b.ease).map(x => html`<button type="button" key=${x.id} class="cs-method" onClick=${() => setAdd(true)}>
        <span class="cs-method-top"><${Icon} n=${x.icon} s=${20}/><b>${x.name}</b><${CoreEase} n=${x.ease}/></span><em>${x.badge}</em><span>${x.gives}</span></button>`)}</div>`
    : html`<div class="cs-sites">${sites.map(s => html`<button type="button" key=${s.id} class="cs-sitecard" onClick=${() => pick(s.id)}>
        <span class="cs-sitecard-top">${s.lastScan ? html`<${CoreScore} score=${s.lastScan.score} size=${46}/>` : html`<span class="cs-noscore"><${Icon} n="shield" s=${20}/></span>`}
          <span><b>${s.name}</b><small>${s.url || s.repo || ""}</small></span></span>
        <span class="cs-badges"><span class="cs-badge">${meta.methods.find(m => m.id === s.method)?.name}</span>
          ${s.url && html`<span class=${"cs-badge " + (s.verified ? "ok" : "warn")}>${s.verified ? "Doğrulandı" : "Doğrulanmadı"}</span>`}
          ${s.agent && html`<span class=${"cs-badge " + (s.agent.online ? "ok" : "")}><i class=${"cs-dot" + (s.agent.online ? " on" : "")}></i>${s.agent.online ? "Çevrimiçi" : "Çevrimdışı"}</span>`}</span>
        ${s.lastScan?.counts && html`<span class="cs-mini">${Object.entries(CORE_SEV).filter(([k]) => s.lastScan.counts[k]).map(([k, [l, c]]) => html`<i key=${k} style=${{"--c":c}}>${s.lastScan.counts[k]} ${l.toLocaleLowerCase("tr")}</i>`)}</span>`}
      </button>`)}</div>`}
    <details class="erp-src"><summary>Güvenlik ve sorumluluk</summary><ol>
      <li>Derin tarama yalnız sahipliği DNS, dosya ya da meta etiketiyle doğrulanmış alan adlarında çalışır.</li>
      <li>Bağlayıcı yalnız dışarıya HTTPS bağlantısı açar; token Gitmapp'te yalnız özet (SHA-256) olarak saklanır ve tek tıkla iptal edilir.</li>
      <li>Bağlayıcı varsayılan olarak salt okunurdur; yazma, push ve komut izinlerini yalnız sunucu sahibi kendi yapılandırmasında açar. Gitmapp serbest kabuk komutu gönderemez.</li>
      <li>.env ve anahtar dosyalarının değerleri hiçbir zaman gönderilmez; çıktılardaki sırlar maskelenir.</li>
      <li>Değişiklikler canlı klasörün dışında ayrı dalda yapılır; ana dala commit ve push engellidir.</li></ol></details>
    ${add && html`<${CoreConnect} meta=${meta} toast=${toast} close=${() => setAdd(false)} onDone=${id => { setAdd(false); pick(id); }}/>`}
  </section>`;
}
