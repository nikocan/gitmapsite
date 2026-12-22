/* Gitmapp v9.35.0 · QR Asistan Kartı (Gitmapp hazır uygulaması)
   - Kartlarım: kart oluştur/düzenle, telefonda dikey tam ekran QR göster (ekran açık kalır), bağlantıyı paylaş, yeni kod üret.
   - Sohbetler: QR'ı okutanların asistanla konuşmasını canlı izle, devral ve kendin yaz, yeniden asistana bırak.
   - Görevler: ziyaretçi istekleri ve Gmail'deki iş gerektiren e-postalar asistanların görev listesine düşer.
   - GitmappAppsShelf: Keşfet'te "Gitmapp Uygulamaları" rafı. */
(function (global) {
  "use strict";
  const rel = (ts) => { if (!ts) return ""; const d = Date.now() - ts; if (d < 6e4) return "şimdi"; if (d < 36e5) return Math.floor(d / 6e4) + " dk"; if (d < 864e5) return Math.floor(d / 36e5) + " sa"; return new Date(ts).toLocaleDateString("tr-TR", { day: "numeric", month: "short" }); };
  const PRI = { 3: "Yüksek", 2: "Normal", 1: "Düşük" };
  const SRC = { qr: "QR sohbet", gmail: "Gmail", manual: "Elle" };
  const ACCENTS = ["#4f46e5", "#0ea5e9", "#16a34a", "#e11d48", "#f59e0b", "#7c3aed", "#0f172a"];

  global.GitmappQrAssistant = function ({ React, html, Icon, api, toast, track: trackFn }) {
    const track = (type, o) => { try { trackFn?.(type, o); } catch { } };
    const { useState, useEffect, useRef, useCallback } = React;

    // ---------- Tam ekran QR ----------
    function FullQr({ card, onClose }) {
      const ref = useRef(null);
      useEffect(() => {
        let lock = null; const el = ref.current;
        el?.focus();
        (async () => { try { lock = await navigator.wakeLock?.request("screen"); } catch { } try { await el?.requestFullscreen?.({ navigationUI: "hide" }); } catch { } try { await screen.orientation?.lock?.("portrait"); } catch { } })();
        const k = (e) => { if (e.key === "Escape") onClose(); };
        addEventListener("keydown", k); track("qr_fullscreen", { card: card.id });
        return () => { removeEventListener("keydown", k); try { lock?.release(); } catch { } try { if (document.fullscreenElement) document.exitFullscreen(); } catch { } };
      }, []);
      return html`<div class="qra-full" ref=${ref} tabIndex="-1" role="dialog" aria-modal="true" aria-label=${card.title + " QR kodu, tam ekran"} style=${{ "--qa": card.accent }}>
        <div class="qra-full-top"><span class="qra-full-av" aria-hidden="true">${(card.title[0] || "•").toLocaleUpperCase("tr")}</span><b>${card.title}</b>${card.headline && html`<small>${card.headline}</small>`}</div>
        <div class="qra-full-code" dangerouslySetInnerHTML=${{ __html: card.qrSvg }}></div>
        <p class="qra-full-hint">Kameranla okut · asistanımla yazış ya da konuş</p>
        <button type="button" class="qra-full-close" onClick=${onClose}>Kapat</button>
      </div>`;
    }

    // ---------- Kart düzenleyici ----------
    function CardForm({ initial, agents, onSave, onCancel, busy }) {
      const [f, setF] = useState(() => ({ title: "", headline: "", greeting: "", instructions: "", accent: ACCENTS[0], agentId: "", aiOn: true, voiceOn: true, dailyCap: 20, ...(initial || {}) }));
      const set = (k) => (e) => setF({ ...f, [k]: e?.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e });
      return html`<form class="qra-form" onSubmit=${(e) => { e.preventDefault(); onSave(f); }}>
        <label>Kartta görünen ad<input class="in" required minLength="2" maxLength="60" value=${f.title} onInput=${set("title")} placeholder="Ör. Ayşe Yılmaz"/></label>
        <label>Kısa tanıtım<input class="in" maxLength="160" value=${f.headline} onInput=${set("headline")} placeholder="Ör. İç mimar · Kadıköy"/></label>
        <label>Asistanın ilk cümlesi<input class="in" maxLength="300" value=${f.greeting} onInput=${set("greeting")} placeholder="Boş bırakırsan: Merhaba! Ben … asistanıyım."/></label>
        <label>Asistan neleri bilsin?<textarea class="in" rows="5" maxLength="3000" value=${f.instructions} onInput=${set("instructions")} placeholder="Çalışma saatlerin, hizmetlerin, fiyat aralığın, randevu kuralların… Yalnız buraya yazdığın bilgileri paylaşır."></textarea></label>
        ${agents.length > 0 && html`<label>Bağlı kişisel asistan<select class="in" value=${f.agentId} onChange=${set("agentId")}><option value="">Bağlama</option>${agents.map((a) => html`<option key=${a.id} value=${a.id}>${a.name}</option>`)}</select><small>Bu karttan gelen görevler bu asistanın listesine düşer.</small></label>`}
        <fieldset class="qra-colors"><legend>Kart rengi</legend>${ACCENTS.map((c) => html`<button key=${c} type="button" class=${"qra-color" + (f.accent === c ? " is-on" : "")} style=${{ background: c }} aria-label=${"Renk " + c} aria-pressed=${f.accent === c} onClick=${() => setF({ ...f, accent: c })}></button>`)}</fieldset>
        <label class="qra-check"><input type="checkbox" checked=${f.aiOn} onChange=${set("aiOn")}/> Yapay zekâ yanıtlasın <small>(her yanıt kredinden düşer)</small></label>
        <label class="qra-check"><input type="checkbox" checked=${f.voiceOn} onChange=${set("voiceOn")}/> Sesli konuşma açık</label>
        <label>Günlük kredi sınırı<input class="in" type="number" min="0" max="500" value=${f.dailyCap} onInput=${set("dailyCap")}/><small>Sınır dolunca asistan mesajı sana iletir, kredi harcamaz.</small></label>
        <div class="qra-row"><button class="btn" type="submit" disabled=${busy}>${initial?.id ? "Kaydet" : "Kartı oluştur"}</button>${onCancel && html`<button class="btn g" type="button" onClick=${onCancel}>Vazgeç</button>`}</div>
      </form>`;
    }

    // ---------- Kartlarım ----------
    function Cards({ state, reload, setTab }) {
      const [edit, setEdit] = useState(null), [full, setFull] = useState(null), [busy, setBusy] = useState(false);
      const save = async (f) => {
        setBusy(true);
        try {
          if (f.id) await api("PATCH", "/api/qr-asistan/cards/" + f.id, f); else { await api("POST", "/api/qr-asistan/cards", f); track("qr_card_created", {}); }
          toast(f.id ? "Kart güncellendi ✓" : "QR kartın hazır ✓"); setEdit(null); reload();
        } catch (e) { toast(e.message); } finally { setBusy(false); }
      };
      const share = async (c) => { try { if (navigator.share) await navigator.share({ title: c.title + " · Asistan", url: c.url }); else { await navigator.clipboard.writeText(c.url); toast("Bağlantı kopyalandı ✓"); } } catch { } };
      const rotate = async (c) => { if (!confirm("Yeni QR kodu üretilsin mi? Eski kod ve paylaştığın bağlantı çalışmaz.")) return; try { await api("POST", `/api/qr-asistan/cards/${c.id}/rotate`); toast("Yeni QR kodu hazır ✓"); reload(); } catch (e) { toast(e.message); } };
      const del = async (c) => { if (!confirm(`“${c.title}” kartı ve sohbetleri silinsin mi?`)) return; try { await api("DELETE", "/api/qr-asistan/cards/" + c.id); reload(); } catch (e) { toast(e.message); } };
      const download = (c) => { const b = new Blob([c.qrSvg], { type: "image/svg+xml" }); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "qr-asistan-" + c.slug + ".svg"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
      if (edit) return html`<section class="qra-panel"><h2>${edit.id ? "Kartı düzenle" : "Yeni QR kartı"}</h2><${CardForm} initial=${edit.id ? edit : null} agents=${state.agents} busy=${busy} onSave=${save} onCancel=${() => setEdit(null)}/></section>`;
      if (!state.cards.length) return html`<section class="qra-empty">
        <div class="qra-empty-qr" aria-hidden="true"><${Icon} n="scan" s=${44}/></div>
        <h2>İlk QR kartını oluştur</h2>
        <p>Telefonunda tam ekran QR göster. Okutan kişi senin asistanınla yazışır ya da sesli konuşur; istekleri görevlerine düşer, istersen sohbeti devralırsın.</p>
        <button class="btn" type="button" onClick=${() => setEdit({})}><${Icon} n="plus" s=${15}/> Kart oluştur</button>
      </section>`;
      return html`<div class="qra-cards">
        ${state.cards.map((c) => html`<article key=${c.id} class=${"qra-card" + (c.active ? "" : " is-off")} style=${{ "--qa": c.accent }}>
          <button type="button" class="qra-code" onClick=${() => setFull(c)} aria-label=${c.title + " QR kodunu tam ekran göster"}><span dangerouslySetInnerHTML=${{ __html: c.qrSvg }}></span></button>
          <div class="qra-card-b">
            <h3>${c.title}${!c.active && html` <small>· kapalı</small>`}</h3>
            ${c.headline && html`<p>${c.headline}</p>`}
            <p class="qra-meta">${c.scans} okutma · ${c.openThreads} sohbet${c.unread ? html` · <b>${c.unread} yeni</b>` : ""} · bugün ${c.today.credits} kredi${c.agentName ? " · " + c.agentName : ""}</p>
            <div class="qra-row">
              <button class="btn s" type="button" onClick=${() => setFull(c)}><${Icon} n="expand" s=${14}/> Tam ekran QR</button>
              <button class="btn g s" type="button" onClick=${() => setTab("sohbet")}><${Icon} n="chat" s=${14}/> Sohbetler</button>
              <button class="btn g s" type="button" onClick=${() => share(c)}><${Icon} n="share" s=${14}/> Paylaş</button>
              <a class="btn g s" href=${c.url} target="_blank" rel="noopener"><${Icon} n="external" s=${14}/> Dene</a>
            </div>
            <details class="qra-more"><summary>Diğer</summary><div class="qra-row">
              <button class="btn g s" type="button" onClick=${() => setEdit(c)}><${Icon} n="edit" s=${14}/> Düzenle</button>
              <button class="btn g s" type="button" onClick=${() => download(c)}><${Icon} n="download" s=${14}/> QR indir (SVG)</button>
              <button class="btn g s" type="button" onClick=${() => rotate(c)}><${Icon} n="refresh" s=${14}/> Yeni kod</button>
              <button class="btn g s" type="button" onClick=${async () => { try { await api("PATCH", "/api/qr-asistan/cards/" + c.id, { active: !c.active }); reload(); } catch (e) { toast(e.message); } }}>${c.active ? "Kapat" : "Aç"}</button>
              <button class="btn g s" type="button" onClick=${() => del(c)}><${Icon} n="trash" s=${14}/> Sil</button>
            </div></details>
          </div>
        </article>`)}
        ${state.cards.length < 10 && html`<button type="button" class="qra-add" onClick=${() => setEdit({})}><${Icon} n="plus" s=${18}/> Yeni kart</button>`}
        ${full && html`<${FullQr} card=${full} onClose=${() => setFull(null)}/>`}
      </div>`;
    }

    // ---------- Sohbetler ----------
    function Threads({ state }) {
      const [threads, setThreads] = useState(null), [sel, setSel] = useState(""), [msgs, setMsgs] = useState([]), [thread, setThread] = useState(null), [text, setText] = useState("");
      const lastRef = useRef(0), logRef = useRef(null);
      const loadList = useCallback(async () => { try { setThreads((await api("GET", "/api/qr-asistan/threads")).threads); } catch { setThreads([]); } }, []);
      useEffect(() => { loadList(); const t = setInterval(() => { if (!document.hidden) loadList(); }, 6000); return () => clearInterval(t); }, []);
      useEffect(() => {
        if (!sel) return; lastRef.current = 0; setMsgs([]);
        let on = true;
        const pull = async () => { try { const j = await api("GET", `/api/qr-asistan/threads/${sel}/messages?after=${lastRef.current}`); if (!on) return; setThread(j.thread); if (j.messages.length) { lastRef.current = j.messages[j.messages.length - 1].seq; setMsgs((m) => [...m, ...j.messages]); } } catch { } };
        pull(); const t = setInterval(() => { if (!document.hidden) pull(); }, 3000);
        return () => { on = false; clearInterval(t); };
      }, [sel]);
      useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, [msgs.length]);
      const reply = async (e) => { e.preventDefault(); const t = text.trim(); if (!t) return; setText(""); try { await api("POST", `/api/qr-asistan/threads/${sel}/reply`, { text: t }); setThread({ ...thread, mode: "owner" }); track("qr_owner_reply", {}); } catch (err) { toast(err.message); setText(t); } };
      const mode = async (m) => { try { await api("POST", `/api/qr-asistan/threads/${sel}/mode`, { mode: m }); setThread({ ...thread, mode: m }); } catch (e) { toast(e.message); } };
      const close = async () => { try { await api("POST", `/api/qr-asistan/threads/${sel}/close`); setThread({ ...thread, status: "closed" }); loadList(); } catch (e) { toast(e.message); } };
      const cardOf = (id) => state.cards.find((c) => c.id === id);
      if (threads === null) return html`<p class="qra-muted" role="status">Sohbetler yükleniyor…</p>`;
      if (!threads.length) return html`<section class="qra-empty"><h2>Henüz sohbet yok</h2><p>QR kodunu biri okutup yazdığında burada canlı görürsün. Bu sayfa açıkken ziyaretçiye “çevrimiçi” görünürsün.</p></section>`;
      return html`<div class=${"qra-chat" + (sel ? " has-sel" : "")}>
        <ul class="qra-tlist" aria-label="Sohbetler">${threads.map((t) => html`<li key=${t.id}><button type="button" class=${"qra-titem" + (sel === t.id ? " is-on" : "")} aria-current=${sel === t.id ? "true" : undefined} onClick=${() => setSel(t.id)}>
          <span class="qra-tav" style=${{ background: cardOf(t.cardId)?.accent }} aria-hidden="true">${(t.name[0] || "Z").toLocaleUpperCase("tr")}</span>
          <span class="qra-tb"><b>${t.name}${t.unread ? html` <em class="qra-badge">${t.unread}</em>` : ""}</b><small>${t.last ? (t.last.role === "owner" ? "Sen: " : t.last.role === "assistant" ? "Asistan: " : "") + t.last.text : ""}</small></span>
          <small class="qra-tt">${rel(t.lastAt)}${t.status === "closed" ? " · kapalı" : ""}</small></button></li>`)}</ul>
        ${sel && thread ? html`<section class="qra-conv" aria-label=${thread.name + " ile sohbet"}>
          <header class="qra-conv-h"><button type="button" class="btn g s qra-back" onClick=${() => setSel("")} aria-label="Sohbet listesine dön"><${Icon} n="chevLeft" s=${16}/></button>
            <div><b>${thread.name}</b><small>${thread.contact || cardOf(thread.cardId)?.title || ""} · ${thread.mode === "owner" ? "Sen yanıtlıyorsun" : "Asistan yanıtlıyor"}</small></div>
            ${thread.status === "open" && (thread.mode === "owner"
              ? html`<button class="btn g s" type="button" onClick=${() => mode("ai")}><${Icon} n="bot" s=${14}/> Asistana bırak</button>`
              : html`<button class="btn s" type="button" onClick=${() => mode("owner")}><${Icon} n="user" s=${14}/> Devral</button>`)}
            ${thread.status === "open" && html`<button class="btn g s" type="button" onClick=${close}>Kapat</button>`}
          </header>
          <div class="qra-log" ref=${logRef} aria-live="polite">${msgs.map((m) => html`<div key=${m.seq} class=${"qra-msg is-" + m.role}>${m.role !== "system" && html`<small>${m.role === "assistant" ? "Asistan" : m.role === "owner" ? "Sen" : thread.name}</small>`}${m.text}</div>`)}</div>
          ${thread.status === "open" ? html`<form class="qra-send" onSubmit=${reply}><label class="sr-only" for="qra-reply">Yanıtın</label><input id="qra-reply" class="in" value=${text} maxLength="1000" onInput=${(e) => setText(e.target.value)} placeholder="Kendin yaz — asistan bu sohbette susar"/><button class="btn" type="submit" aria-label="Gönder"><${Icon} n="send" s=${16}/></button></form>` : html`<p class="qra-muted">Sohbet kapatıldı.</p>`}
        </section>` : html`<p class="qra-muted qra-pick">Bir sohbet seç.</p>`}
      </div>`;
    }

    // ---------- Görevler ----------
    function Tasks({ state }) {
      const [d, setD] = useState(null), [status, setStatus] = useState("acik"), [agent, setAgent] = useState(""), [title, setTitle] = useState(""), [scan, setScan] = useState(false), [useAi, setUseAi] = useState(false);
      const load = useCallback(async () => { try { setD(await api("GET", `/api/qr-asistan/tasks?status=${status}${agent ? "&agent=" + encodeURIComponent(agent) : ""}`)); } catch (e) { toast(e.message); } }, [status, agent]);
      useEffect(() => { load(); }, [load]);
      const add = async (e) => { e.preventDefault(); const t = title.trim(); if (t.length < 2) return; try { await api("POST", "/api/qr-asistan/tasks", { title: t, agentId: agent }); setTitle(""); load(); } catch (err) { toast(err.message); } };
      const toggle = async (t) => { try { await api("PATCH", "/api/qr-asistan/tasks/" + t.id, { status: t.status === "tamam" ? "acik" : "tamam" }); load(); } catch (e) { toast(e.message); } };
      const del = async (t) => { try { await api("DELETE", "/api/qr-asistan/tasks/" + t.id); load(); } catch (e) { toast(e.message); } };
      const runScan = async () => {
        setScan(true);
        try { const r = await api("POST", "/api/qr-asistan/tasks/scan-mail", { ai: useAi, agentId: agent }); toast(r.added ? `${r.scanned} e-posta tarandı · ${r.added} yeni görev ✓${r.ai ? " (yapay zekâ, " + r.credits + " kredi)" : ""}` : `${r.scanned} e-posta tarandı · yeni görev yok`); track("assistant_mail_scan", { ai: r.ai, added: r.added }); load(); }
        catch (e) { toast(e.message); } finally { setScan(false); }
      };
      const setAuto = async (on) => { try { await api("PUT", "/api/qr-asistan/tasks/settings", { mailAuto: on, agentId: agent }); load(); toast(on ? "Gmail otomatik taranacak (15 dakikada bir, ücretsiz) ✓" : "Otomatik tarama kapatıldı"); } catch (e) { toast(e.message); } };
      const connectGmail = async () => { try { const r = await api("POST", "/api/me/mail/gmail/authorize", { returnTo: "posta" }); location.href = r.url; } catch (e) { toast(e.message); } };
      if (!d) return html`<p class="qra-muted" role="status">Görevler yükleniyor…</p>`;
      return html`<div class="qra-tasks">
        <section class="qra-mailbox">
          <div><h3><${Icon} n="mail" s=${16}/> Gmail’den görev çıkar</h3>
            <p class="qra-muted">${d.mail.accounts ? `Bağlı posta hesabı: ${d.mail.accounts}. Asistan e-postalarını okur; fatura, toplantı, teklif, onay ve yanıt bekleyenleri göreve çevirir. Reklam ve bültenleri atlar.` : "Gmail’i bağla; asistanın e-postalarını okuyup yapman gerekenleri görev olarak çıkarsın. Okuma izni yeter, senin adına e-posta göndermez."}</p>
            ${d.settings.lastScan > 0 && html`<p class="qra-muted">Son tarama ${rel(d.settings.lastScan)} · ${d.settings.lastCount} yeni görev</p>`}</div>
          ${d.mail.accounts ? html`<div class="qra-row">
            <button class="btn" type="button" disabled=${scan} onClick=${runScan}><${Icon} n="refresh" s=${14}/> ${scan ? "Taranıyor…" : "Şimdi tara"}</button>
            ${d.aiReady && html`<label class="qra-check"><input type="checkbox" checked=${useAi} onChange=${(e) => setUseAi(e.target.checked)}/> Yapay zekâ ile ayrıştır <small>(tarama başına kredi)</small></label>`}
            <label class="qra-check"><input type="checkbox" checked=${d.settings.mailAuto} onChange=${(e) => setAuto(e.target.checked)}/> Otomatik tara</label>
          </div>` : html`<button class="btn" type="button" onClick=${connectGmail}><${Icon} n="mail" s=${14}/> Gmail ile bağlan</button>`}
        </section>
        <div class="qra-row qra-filter">
          <div class="seg" role="group" aria-label="Görev durumu">${[["acik", `Açık (${d.counts.acik || 0})`], ["tamam", `Tamamlanan (${d.counts.tamam || 0})`]].map(([k, l]) => html`<button key=${k} type="button" class=${status === k ? "on" : ""} aria-pressed=${status === k} onClick=${() => setStatus(k)}>${l}</button>`)}</div>
          ${state.agents.length > 0 && html`<label class="sr-only" for="qra-agent">Asistan</label><select id="qra-agent" class="in qra-agent" value=${agent} onChange=${(e) => setAgent(e.target.value)}><option value="">Tüm asistanlar</option>${state.agents.map((a) => html`<option key=${a.id} value=${a.id}>${a.name}</option>`)}</select>`}
        </div>
        ${status === "acik" && html`<form class="qra-send" onSubmit=${add}><label class="sr-only" for="qra-new">Yeni görev</label><input id="qra-new" class="in" value=${title} maxLength="180" onInput=${(e) => setTitle(e.target.value)} placeholder="Görev ekle — ör. Yarın Mehmet’i ara"/><button class="btn" type="submit" aria-label="Görev ekle"><${Icon} n="plus" s=${16}/></button></form>`}
        ${d.tasks.length ? html`<ul class="qra-tasklist">${d.tasks.map((t) => html`<li key=${t.id} class=${"qra-task p" + t.priority + (t.status === "tamam" ? " is-done" : "")}>
          <button type="button" class="qra-tick" aria-label=${t.status === "tamam" ? "Yeniden aç: " + t.title : "Tamamlandı: " + t.title} aria-pressed=${t.status === "tamam"} onClick=${() => toggle(t)}>${t.status === "tamam" && html`<${Icon} n="check" s=${14}/>`}</button>
          <div class="qra-task-b"><b>${t.title}</b>${t.detail && html`<small>${t.detail}</small>`}
            <span class="qra-tags"><span>${SRC[t.source] || t.source}</span>${t.due && html`<span>📅 ${new Date(t.due + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}</span>`}<span>${PRI[t.priority]}</span>${t.agentName && html`<span>${t.agentName}</span>`}</span></div>
          <button type="button" class="btn g s" aria-label=${"Sil: " + t.title} onClick=${() => del(t)}><${Icon} n="trash" s=${14}/></button>
        </li>`)}</ul>` : html`<p class="qra-muted">${status === "acik" ? "Açık görev yok. QR sohbetlerinden ve Gmail’den gelen işler burada görünür." : "Tamamlanan görev yok."}</p>`}
      </div>`;
    }

    function QrAssistantPage({ auth, openAuth }) {
      const [tab, setTab] = useState(() => { const t = new URLSearchParams(location.hash.split("?")[1] || "").get("sekme"); return ["kart", "sohbet", "gorev"].includes(t) ? t : "kart"; });
      const [state, setState] = useState(null), [err, setErr] = useState("");
      const reload = useCallback(async () => { try { setState(await api("GET", "/api/qr-asistan/cards")); setErr(""); } catch (e) { setErr(e.message); } }, []);
      useEffect(() => { if (auth?.user) { reload(); track("qr_assistant_open", {}); } }, [auth?.user?.id]);
      useEffect(() => { if (!auth?.user) return; const t = setInterval(() => { if (!document.hidden) reload(); }, 30000); return () => clearInterval(t); }, [auth?.user?.id]);
      const head = html`<header class="qra-head"><span class="qra-logo" aria-hidden="true"><${Icon} n="scan" s=${22}/></span><div><span class="qra-kicker">Gitmapp uygulaması</span><h1>QR Asistan</h1><p>QR’ını göster; okutan kişi asistanınla yazışsın ya da konuşsun. İstekler ve Gmail’deki işler görevlerine düşsün.</p></div></header>`;
      if (!auth?.user) return html`<div class="qra">${head}<section class="qra-empty"><p>QR kartı oluşturmak için giriş yap.</p><button class="btn" type="button" onClick=${() => openAuth?.("QR Asistan kartı oluşturmak için giriş yap")}>Giriş yap</button></section></div>`;
      if (err && !state) return html`<div class="qra">${head}<section class="qra-empty" role="alert"><h2>QR Asistan açılamadı</h2><p>${err}</p><button class="btn" type="button" onClick=${reload}>Tekrar dene</button></section></div>`;
      if (!state) return html`<div class="qra">${head}<p class="qra-muted" role="status">Yükleniyor…</p></div>`;
      const unread = state.cards.reduce((n, c) => n + (c.unread || 0), 0);
      return html`<div class="qra">${head}
        <div class="seg qra-tabs" role="tablist" aria-label="QR Asistan bölümleri">${[["kart", "scan", "Kartlarım"], ["sohbet", "chat", "Sohbetler" + (unread ? " · " + unread : "")], ["gorev", "check", "Görevler"]].map(([k, ic, l]) => html`<button key=${k} type="button" role="tab" aria-selected=${tab === k} class=${tab === k ? "on" : ""} onClick=${() => setTab(k)}><${Icon} n=${ic} s=${15}/> ${l}</button>`)}</div>
        ${tab === "kart" && html`<${Cards} state=${state} reload=${reload} setTab=${setTab}/>`}
        ${tab === "sohbet" && html`<${Threads} state=${state}/>`}
        ${tab === "gorev" && html`<${Tasks} state=${state}/>`}
      </div>`;
    }

    // Keşfet › Gitmapp Uygulamaları rafı
    function GitmappAppsShelf({ go }) {
      return html`<section class="qra-shelf" aria-labelledby="gm-apps-title">
        <div class="qra-shelf-h"><h2 id="gm-apps-title">Gitmapp Uygulamaları</h2><small>Gitmapp ekibinin yaptığı, hemen kullanıma hazır uygulamalar</small></div>
        <article class="qra-app" data-ready-app="kocari">
          <div class="qra-app-art" aria-hidden="true" style=${{ background: "radial-gradient(circle at 50% 35%,#3b1720,#140b0e)" }}>
            <div class="qra-app-phone" style=${{ overflow: "hidden", padding: "12px 8px", justifyContent: "space-between", background: "#18101a", color: "#f4f0f6" }}>
              <img src="templates/art/kocari/kocari-logo.webp" width="92" height="92" alt="" style=${{ borderRadius: "50%", objectFit: "contain", width: "92px", height: "92px", display: "block" }}/>
              <span style=${{ color: "#ffd12a", fontSize: "11px", fontWeight: "700" }}>$400 · Canlı Demo</span>
            </div>
          </div>
          <div class="qra-app-b">
            <span class="qra-kicker">Hazır Uygulama · Canlı Demo Açık</span>
            <h3>Koçari · Restoran & Mutfak Yönetim Sistemi</h3>
            <p>Salon, POS, canlı mutfak ekranı (KDS), QR masa siparişi, kasa, stok, reçete, fire, raporlar ve AI danışman tek uygulamada. Önce tam demoyu dene, istersen tek seferlik $400 ticari lisansla satın al.</p>
            <ul class="qra-app-f"><li>16 tam modül + 3 özgün tema</li><li>Canlı Mutfak/Bar KDS ve termal fiş</li><li>QR masa menüsü ve Garson Asistan</li><li>Docker + SQL kurulum paketi dahil</li></ul>
            <div class="qra-app-acts">
              <button class="btn" type="button" onClick=${() => { track("gitmapp_app_open", { app: "kocari-demo" }); go("app/kocari?islem=demo"); }}><${Icon} n="play" s=${15}/> Canlı Demoyu Dene</button>
              <button class="btn g" type="button" onClick=${() => { track("gitmapp_app_open", { app: "kocari" }); go("app/kocari"); }}><${Icon} n="sparkles" s=${15}/> $400 · İncele ve Satın Al</button>
            </div>
          </div>
        </article>
        <article class="qra-app">
          <div class="qra-app-art" aria-hidden="true"><div class="qra-app-phone"><img src="pwa/icon-192.png?v=corp3" width="52" height="52" alt="" style=${{ borderRadius: "14px", display: "block" }}/><span>$990 · Tam Sürüm</span></div></div>
          <div class="qra-app-b">
            <span class="qra-kicker">Resmi Sürüm · Güncellemelere Açık</span>
            <h3>Gitmapp Uygulaması</h3>
            <p>Uygulama, web sitesi ve oyun stüdyosunu indirilebilir tanıtım ve kurulum paketiyle al. İndirdikten sonra güncellemelere açık kalır ve Gitmapp içinde doğrudan geliştirilebilir.</p>
            <ul class="qra-app-f"><li>Oti sesli ve yazılı 5 aşamalı yürütme</li><li>Android APK, iOS Profili, PWA ve ZIP</li><li>Canlı /api/app/updates güncelleme kanalı</li><li>Gitmapp Stüdyo içinde geliştirilebilir</li></ul>
            <button class="btn" type="button" onClick=${() => { track("gitmapp_app_open", { app: "gitmapp" }); go("app/gitmapp"); }}><${Icon} n="download" s=${15}/> $990 · İncele ve İndir</button>
          </div>
        </article>
        <article class="qra-app">
          <div class="qra-app-art" aria-hidden="true"><div class="qra-app-phone"><${Icon} n="scan" s=${40}/><span>Okut · konuş</span></div></div>
          <div class="qra-app-b">
            <span class="qra-kicker">Yeni · Ücretsiz kurulum</span>
            <h3>QR Asistan</h3>
            <p>Telefonunda tam ekran QR göster. Okutan kişi senin asistanınla yazışır ya da sesli konuşur; istersen sohbeti devralırsın. Ziyaretçi istekleri ve Gmail’deki işler görev listene düşer.</p>
            <ul class="qra-app-f"><li>Dikey tam ekran QR, ekran açık kalır</li><li>Yazılı ve sesli sohbet, uygulama kurmadan</li><li>Canlı devralma ve geri dönüş isteği</li><li>Gmail’den otomatik görev</li></ul>
            <button class="btn" type="button" onClick=${() => { track("gitmapp_app_open", { app: "qr-asistan" }); go("qr-asistan"); }}><${Icon} n="scan" s=${15}/> QR Asistan’ı aç</button>
          </div>
        </article>
      </section>`;
    }

    return { QrAssistantPage, GitmappAppsShelf };
  };
})(window);
