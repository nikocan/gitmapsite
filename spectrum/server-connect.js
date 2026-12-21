/* Gitmapp v9.60.0 — Sunucu Bağla: SSH / Hostinger API ile tek tıkla yayın sunucusu kurulumu (animasyonlu akış) */
window.GitmappServerConnect = function ({ React, html, Icon, api, API, getToken, copyText, toast }) {
  const { useState, useEffect, useRef } = React;

  const STEP_ICONS = { hedef: "search", anahtar: "key", baglanti: "lock", kurulum: "box", dogrulama: "shield", kayit: "check" };
  const STEPS = [
    { step: 1, key: "hedef", title: "Sunucu bulunuyor" },
    { step: 2, key: "anahtar", title: "Gitmapp erişim anahtarı ekleniyor" },
    { step: 3, key: "baglanti", title: "Güvenli bağlantı kuruluyor" },
    { step: 4, key: "kurulum", title: "Docker, Caddy ve yayın ajanı kuruluyor" },
    { step: 5, key: "dogrulama", title: "Yayın ajanı doğrulanıyor" },
    { step: 6, key: "kayit", title: "Bağlantı kaydediliyor" }
  ];
  const KINDS = [
    ["node", "Node.js"], ["nextjs", "Next.js"], ["bun", "Bun"], ["deno", "Deno"], ["python", "Python"],
    ["php", "PHP"], ["go", "Go"], ["static", "Statik site"], ["docker", "Dockerfile"]
  ];
  const freshSteps = () => STEPS.map((s) => ({ ...s, state: "idle", detail: "" }));

  // Gitmapp ⇄ Sunucu bağlantı görseli: boşta nefes alan çizgi, bağlanırken akan paketler, bitince dolan çizgi.
  function ConnectionVisual({ phase, host }) {
    const label = { idle: "Bağlantı bekliyor", running: "Bağlanıyor", done: "Bağlı", error: "Bağlantı kesildi" }[phase] || "";
    return html`
      <div class="sc-visual" data-phase=${phase} role="img" aria-label=${"Gitmapp ve sunucu arasındaki bağlantı: " + label}>
        <div class="sc-node sc-node-gm">
          <span class="sc-node-orb"><${Icon} n="gitmappAgent" s=${26}/></span>
          <span class="sc-node-name">Gitmapp</span>
        </div>
        <div class="sc-link" aria-hidden="true">
          <span class="sc-link-base"></span>
          <span class="sc-link-flow"></span>
          <span class="sc-link-fill"></span>
          <span class="sc-packet"></span><span class="sc-packet"></span><span class="sc-packet"></span>
          <span class="sc-link-badge"><${Icon} n=${phase === "done" ? "lock" : phase === "error" ? "alert" : "key"} s=${12}/></span>
        </div>
        <div class="sc-node sc-node-srv">
          <span class="sc-node-orb"><${Icon} n="server" s=${22}/><i class="sc-node-led"></i></span>
          <span class="sc-node-name">${host || "Sunucun"}</span>
        </div>
      </div>`;
  }

  // Animasyonlu adım listesi; Canlıya Al akışında da kullanılır.
  function StepList({ steps, pct, label = "Kurulum adımları" }) {
    return html`
      <ol class="sc-steps" aria-label=${label}>
        ${steps.map((s, i) => html`
          <li class="sc-step" key=${s.step || s.n || i} data-state=${s.state} style=${{ "--i": i }}>
            <span class="sc-step-icon" aria-hidden="true">
              <span class="sc-step-ring"></span>
              ${s.state === "done"
                ? html`<svg class="sc-check" viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg>`
                : s.state === "error" ? html`<${Icon} n="alert" s=${15}/>`
                : html`<${Icon} n=${s.icon || STEP_ICONS[s.key] || "dot"} s=${15}/>`}
            </span>
            <div class="sc-step-body">
              <div class="sc-step-title">${s.title}<span class="sr-only"> — ${{ idle: "bekliyor", running: "sürüyor", done: "tamamlandı", error: "hata" }[s.state] || ""}</span></div>
              ${s.detail && html`<div class="sc-step-detail">${s.detail}</div>`}
              ${s.state === "running" && typeof pct === "number" && s.key === "kurulum" && html`
                <div class="sc-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${pct} aria-label="Kurulum ilerlemesi">
                  <span style=${{ width: Math.max(4, pct) + "%" }}></span>
                </div>`}
            </div>
          </li>`)}
      </ol>`;
  }

  function Burst() {
    return html`<span class="sc-burst" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => html`<i key=${i} style=${{ "--a": (i * 30) + "deg", "--d": (i % 3) * 60 + "ms" }}></i>`)}</span>`;
  }

  async function streamRun(body, onEvent) {
    const headers = { "Content-Type": "application/json", Accept: "text/event-stream" };
    const tok = getToken ? getToken() : "";
    if (tok) headers.Authorization = "Bearer " + tok;
    const resp = await fetch(API + "/api/server-connect/run", { method: "POST", headers, body: JSON.stringify({ ...body, stream: true }) });
    if (!resp.ok) {
      const t = await resp.text();
      let m = t;
      try { m = JSON.parse(t).error || m; } catch {}
      throw new Error(m || "Kurulum başlatılamadı (HTTP " + resp.status + ")");
    }
    const reader = resp.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const parts = buf.split("\n\n");
      buf = parts.pop() || "";
      for (const chunk of parts) for (const line of chunk.split("\n")) {
        if (!line.startsWith("data:")) continue;
        try { onEvent(JSON.parse(line.slice(5).trim())); } catch {}
      }
    }
  }

  function ServerConnect({ auth, appId, openAuth, onConnected, currentHost }) {
    const notify = toast || (() => {});
    const copy = async (t, msg) => { try { if (copyText) await copyText(t); else await navigator.clipboard.writeText(t); notify(msg); } catch { notify("Kopyalanamadı; metni seçip kopyala."); } };
    const [method, setMethod] = useState("ssh");
    const [key, setKey] = useState(null);
    const [vms, setVms] = useState(null);
    const [vmId, setVmId] = useState(null);
    const [host, setHost] = useState(currentHost || "");
    const [username, setUsername] = useState("root");
    const [port, setPort] = useState("22");
    const [agree, setAgree] = useState(false);
    const [phase, setPhase] = useState("idle");
    const [steps, setSteps] = useState(freshSteps);
    const [pct, setPct] = useState(0);
    const [logs, setLogs] = useState([]);
    const [logOpen, setLogOpen] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);
    const logRef = useRef(null);
    const running = phase === "running";

    useEffect(() => {
      if (!auth?.user) return;
      api("GET", "/api/server-connect/key").then(setKey).catch(() => {});
      api("GET", "/api/server-connect/hostinger/vms").then((j) => {
        setVms(j);
        if (j?.connected && j.vms?.length) { setMethod("hostinger"); setVmId(j.vms[0].id); }
      }).catch(() => setVms({ connected: false, vms: [] }));
    }, [auth?.user?.id]);

    useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, [logs, logOpen]);

    const selectedVm = vms?.vms?.find((v) => v.id === vmId);
    const targetHost = method === "hostinger" ? selectedVm?.ip : host.trim();
    const ready = agree && !running && (method === "hostinger" ? !!vmId : !!host.trim());

    const start = async (e) => {
      e?.preventDefault?.();
      if (!auth?.user) { openAuth?.("Sunucunu bağlamak için giriş yap."); return; }
      if (!ready) return;
      setPhase("running"); setError(null); setResult(null); setPct(0); setLogs([]); setSteps(freshSteps());
      try {
        let failed = null;
        await streamRun(
          method === "hostinger"
            ? { confirm: true, method, vmId, appId }
            : { confirm: true, method, host: host.trim(), username: username.trim() || "root", port: Number(port) || 22, appId },
          (ev) => {
            if (ev.type === "step") setSteps((p) => p.map((s) => s.step === ev.step ? { ...s, state: ev.status, detail: ev.detail || s.detail } : s));
            else if (ev.type === "progress") setPct(ev.pct);
            else if (ev.type === "log" && ev.line) setLogs((p) => [...p.slice(-200), ev.line]);
            else if (ev.type === "done") {
              setResult(ev);
              setPhase("done");
              notify("Sunucun bağlandı: " + ev.host);
              onConnected?.({ vpsIp: ev.vpsIp, agentUrl: ev.agentUrl, detect: ev.detect || [] });
            } else if (ev.type === "error") failed = ev;
          }
        );
        if (failed) { setError(failed); setPhase("error"); }
      } catch (ex) {
        setError({ error: ex?.message || String(ex) });
        setPhase("error");
        setSteps((p) => p.map((s) => s.state === "running" ? { ...s, state: "error", detail: ex?.message } : s));
      }
    };

    const reset = () => { setPhase("idle"); setSteps(freshSteps()); setError(null); setResult(null); setPct(0); };

    const KeyBox = ({ highlight }) => key && html`
      <div class=${"sc-key" + (highlight ? " is-attention" : "")}>
        <div class="sc-key-head">
          <span><${Icon} n="terminal" s=${14}/> Bu komutu sunucunda bir kez çalıştır</span>
          <button type="button" class="sc-ghost" onClick=${() => copy(key.installCommand, "Anahtar komutu kopyalandı")}><${Icon} n="copy" s=${13}/> Kopyala</button>
        </div>
        <code class="sc-key-cmd">${key.installCommand}</code>
        <p class="sc-hint">Komut yalnız Gitmapp'in açık anahtarını ekler; şifren Gitmapp'e gitmez. Hostinger'da hPanel › VPS › Tarayıcı terminali'nden çalıştırabilirsin. Parmak izi: <span class="sc-mono">${key.fingerprint}</span></p>
      </div>`;

    return html`
      <section class=${"sc-card sc-phase-" + phase} aria-label="Sunucu bağla">
        <header class="sc-head">
          <div>
            <h3><${Icon} n="plug" s=${16}/> Sunucunu bağla</h3>
            <p class="sc-hint">Gitmapp sunucuna bağlanır; Docker, otomatik SSL ve yayın ajanını kendisi kurar. Sonra yayınlama tek tıkla çalışır.</p>
          </div>
          ${phase === "done" && html`<span class="sc-pill is-ok"><${Icon} n="check" s=${12}/> Bağlı</span>`}
        </header>

        <${ConnectionVisual} phase=${phase} host=${targetHost}/>

        ${phase !== "done" && html`
          <div class="sc-seg" role="tablist" aria-label="Bağlantı yolu" data-active=${method}>
            <span class="sc-seg-pill" aria-hidden="true"></span>
            <button type="button" role="tab" aria-selected=${method === "hostinger"} disabled=${running} onClick=${() => setMethod("hostinger")}><${Icon} n="globe" s=${14}/> Hostinger VPS</button>
            <button type="button" role="tab" aria-selected=${method === "ssh"} disabled=${running} onClick=${() => setMethod("ssh")}><${Icon} n="terminal" s=${14}/> Başka sunucu</button>
          </div>

          <form class="sc-form" onSubmit=${start} key=${method}>
            ${method === "hostinger" ? html`
              ${vms === null ? html`<div class="sc-skeleton" aria-label="VPS listesi yükleniyor"><i></i><i></i></div>`
              : !vms.connected ? html`
                <div class="sc-empty">
                  <${Icon} n="link" s=${18}/>
                  <div><b>Hostinger hesabın bağlı değil</b><p class="sc-hint">${vms.message || "Bağlantılar › Hostinger bölümünden API anahtarını eklersen VPS'lerin burada görünür ve anahtar otomatik eklenir."}</p></div>
                </div>`
              : !vms.vms.length ? html`<div class="sc-empty"><${Icon} n="server" s=${18}/><div><b>Hesabında VPS bulunamadı</b><p class="sc-hint">“Başka sunucu (SSH)” ile herhangi bir sunucuyu bağlayabilirsin.</p></div></div>`
              : html`
                <div class="sc-vms" role="radiogroup" aria-label="VPS seç">
                  ${vms.vms.map((v, i) => html`
                    <button type="button" key=${v.id} role="radio" aria-checked=${vmId === v.id} class="sc-vm" style=${{ "--i": i }} disabled=${running} onClick=${() => setVmId(v.id)}>
                      <span class="sc-vm-led" data-state=${v.state === "running" ? "on" : "off"} aria-hidden="true"></span>
                      <span class="sc-vm-main"><b>${v.hostname}</b><span class="sc-mono">${v.ip || "IP yok"}</span></span>
                      <span class="sc-vm-state">${v.state === "running" ? "Çalışıyor" : v.state}</span>
                    </button>`)}
                </div>
                <p class="sc-hint"><${Icon} n="key" s=${12}/> Gitmapp anahtarı Hostinger üzerinden bu VPS'e otomatik eklenir.</p>`}
            ` : html`
              <div class="sc-fields">
                <label class="sc-field sc-field-wide"><span>Sunucu IP adresi veya alan adı</span>
                  <input class="sc-in" aria-label="Sunucu IP adresi veya alan adı" inputmode="url" autocomplete="off" placeholder="ör. 203.0.113.10" value=${host} disabled=${running} onInput=${(e) => setHost(e.target.value)}/>
                </label>
                <label class="sc-field"><span>Kullanıcı</span>
                  <input class="sc-in" aria-label="SSH kullanıcı adı" autocomplete="off" value=${username} disabled=${running} onInput=${(e) => setUsername(e.target.value)}/>
                </label>
                <label class="sc-field sc-field-narrow"><span>SSH portu</span>
                  <input class="sc-in" aria-label="SSH portu" inputmode="numeric" value=${port} disabled=${running} onInput=${(e) => setPort(e.target.value.replace(/\D/g, "").slice(0, 5))}/>
                </label>
              </div>
              <${KeyBox} highlight=${error?.code === "key_missing"}/>
            `}

            <label class="sc-agree">
              <input type="checkbox" aria-label="Kurulumu onaylıyorum" checked=${agree} disabled=${running} onChange=${(e) => setAgree(e.target.checked)}/>
              <span>Sunucuma Docker, Caddy (otomatik SSL), Node.js 22 ve Gitmapp yayın ajanının kurulmasını ve 80, 443, 9090 portlarının açılmasını onaylıyorum.</span>
            </label>

            <button type="submit" class="sc-primary" disabled=${!ready}>
              ${running ? html`<span class="sc-spinner" aria-hidden="true"></span> Kuruluyor…` : phase === "error" ? html`<${Icon} n="refresh" s=${15}/> Tekrar dene` : html`<${Icon} n="zap" s=${15}/> Bağlan ve kur`}
            </button>
          </form>
        `}

        ${phase !== "idle" && html`<${StepList} steps=${steps} pct=${pct}/>`}

        ${error && html`
          <div class="sc-alert" role="alert">
            <${Icon} n="alert" s=${16}/>
            <div><b>Bağlantı tamamlanamadı</b><p>${error.error}</p></div>
          </div>`}

        ${phase === "done" && result && html`
          <div class="sc-success" role="status">
            <${Burst}/>
            <div class="sc-success-icon"><svg class="sc-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg></div>
            <div class="sc-success-text">
              <b>${result.host} yayına hazır</b>
              <p class="sc-hint">Ajan bu proje türlerini kendisi tanıyıp kurar:</p>
              <div class="sc-chips">
                ${KINDS.filter(([k]) => !result.detect?.length || result.detect.includes(k)).map(([k, l], i) => html`<span class="sc-chip" key=${k} style=${{ "--i": i }}>${l}</span>`)}
              </div>
            </div>
            <div class="sc-success-actions">
              <button type="button" class="sc-primary" onClick=${() => document.getElementById("pc-vps-form")?.scrollIntoView({ behavior: "smooth", block: "start" })}><${Icon} n="rocket" s=${15}/> Yayınlamaya geç</button>
              <button type="button" class="sc-ghost" onClick=${reset}>Başka sunucu bağla</button>
            </div>
          </div>`}

        ${logs.length > 0 && html`
          <div class="sc-logs">
            <button type="button" class="sc-ghost" aria-expanded=${logOpen} onClick=${() => setLogOpen(!logOpen)}>
              <${Icon} n="terminal" s=${13}/> ${logOpen ? "Kayıtları gizle" : "Kayıtları göster"} <span class="sc-count">${logs.length}</span>
            </button>
            ${logOpen && html`<pre ref=${logRef} class="sc-log" aria-live="polite">${logs.join("\n")}</pre>`}
          </div>`}
      </section>`;
  }

  return { ServerConnect, StepList, ConnectionVisual };
};
