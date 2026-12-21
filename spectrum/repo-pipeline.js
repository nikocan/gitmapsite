/* Gitmapp v6.97.0 — Uçtan Uca GitHub Depo Hattı, Gelişmiş Yapılacaklar Panosu, Canlı Akış Anlatıcısı ve Masaüstü Paketleyici */
(function (global) {
  "use strict";

  const TRACK_META = {
    design: { label: "Tasarım", cls: "trk-design" },
    development: { label: "Geliştirme", cls: "trk-development" },
    connector: { label: "Bağlantı", cls: "trk-connector" },
    delivery: { label: "Yayın", cls: "trk-delivery" }
  };

  const PHASE_LABEL = {
    inspect: "Analiz",
    design: "Tasarım",
    develop: "Geliştirme",
    connect: "Bağdaştırıcı",
    verify: "Doğrulama",
    deliver: "Yayın"
  };

  const PURPOSE_LIST = [
    { id: "design", label: "Tasarım Odaklı", shortLabel: "Tasarım", icon: "palette" },
    { id: "development", label: "Geliştirme Odaklı", shortLabel: "Geliştirme", icon: "code" },
    { id: "full_delivery", label: "Tam Teslim", shortLabel: "Tam Teslim", icon: "rocket" }
  ];

  // Sıfır bağımlılıkla standart PKZIP (store) arşivi oluşturur (Electron/Tauri/PWA masaüstü paketini .zip olarak indirmek için)
  const CRC_TABLE = (() => {
    const tbl = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      tbl[n] = c >>> 0;
    }
    return tbl;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function createZipBlob(files) {
    const enc = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    for (const file of files || []) {
      const nameBytes = enc.encode(String(file.path || "dosya.txt"));
      const dataBytes = enc.encode(String(file.content ?? ""));
      const crc = crc32(dataBytes);
      const local = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, dataBytes.length, true);
      lv.setUint32(22, dataBytes.length, true);
      lv.setUint16(26, nameBytes.length, true);
      local.set(nameBytes, 30);
      localParts.push(local, dataBytes);

      const central = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, dataBytes.length, true);
      cv.setUint32(24, dataBytes.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      central.set(nameBytes, 46);
      centralParts.push(central);

      offset += local.length + dataBytes.length;
    }
    const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, centralParts.length, true);
    ev.setUint16(10, centralParts.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    return new Blob([...localParts, ...centralParts, eocd], { type: "application/zip" });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function GitmappRepoPipeline({ React, html, Icon, api, apiStream, toast, withStoreShim }) {
    const { useState, useEffect, useMemo, useRef } = React;

    /* ---------------- 1. Canlı Akış Anlatıcısı (LiveFlowNarrator) ---------------- */
    function LiveFlowNarrator({
      log = null,
      stageLabel = "",
      activeStepText = "",
      purpose = "",
      todoProgress = null
    }) {
      if (!log) return null;
      const repo = log.workspace?.repo || "";
      const branch = log.workspace?.branch || (repo ? "main" : "");
      const running = !!log.running;
      const purposeTag = purpose === "design" ? "Tasarım" : purpose === "development" ? "Geliştirme" : purpose === "full_delivery" ? "Tam Teslim" : "";

      let summaryText = "";
      if (running) {
        const events = log.events || [];
        const detail = activeStepText
          || (events.includes("saving") ? "Değişiklikler seçili dala kaydediliyor."
            : events.includes("scripts") ? "Etkileşimli JavaScript işlevleri yazılıyor."
            : events.includes("styles") ? "Görsel tasarım ve stil kuralları uygulanıyor."
            : events.includes("structure") ? "Ekran yerleşimi ve HTML yapısı oluşturuluyor."
            : events.includes("receiving") ? "Model yanıtı canlı akışta alınıyor."
            : stageLabel || "İşlem hazırlanıyor…");
        summaryText = (log.task ? log.task + " — " : "") + detail;
      } else if (log.stopped) {
        summaryText = "İşlem isteğinle durduruldu; önceki çalışan sürümün korundu.";
      } else if (log.error || log.rejected) {
        summaryText = "İşlem tamamlanamadı; ayrıntılar aşağıda, kaldığın yerden yeniden deneyebilirsin.";
      } else {
        summaryText = (log.task ? log.task + " tamamlandı" : "Adım tamamlandı")
          + (log.commit?.sha ? " · dala kaydedildi (" + log.commit.sha.slice(0, 7) + ")" : log.events?.includes("preview") ? " · canlı önizleme güncellendi" : ".");
      }

      return html`<div class=${"gm-live-narrator" + (running ? "" : " is-done")} role=${running ? "status" : undefined} aria-label="Canlı işlem anlatımı">
        <span class="gm-live-narrator-tag">${running ? "Şu an yapılıyor" : "Sonuç"}${purposeTag ? " · " + purposeTag : ""}</span>
        <span class="gm-live-narrator-text">${summaryText}${todoProgress && running ? ` (Adım ${Math.min(todoProgress.done + 1, todoProgress.total)}/${todoProgress.total})` : ""}</span>
        ${repo && html`<span class="gm-live-narrator-repo"><${Icon} n="github" s=${12}/> ${repo}${branch ? " · " + branch : ""}</span>`}
      </div>`;
    }

    /* ---------------- 2. Gelişmiş Yapılacaklar Panosu (EnhancedTodoBoard) ---------------- */
    function EnhancedTodoBoard({
      todo,
      busy = false,
      pending = false,
      activeRepo = "",
      activeBranch = "",
      liveStageText = "",
      onStart,
      onRunOne,
      onStop,
      onStopNow,
      onCancel,
      onEdit,
      onUpdateTodo,
      onOpenRepoPipeline,
      onOpenPublish,
      onOpenDesktop,
      onOpenConnectors
    }) {
      const [collapsed, setCollapsed] = useState(false);
      const [newTitle, setNewTitle] = useState("");
      const [newTrack, setNewTrack] = useState("development");

      if (!todo || !Array.isArray(todo.items)) return null;

      const items = todo.items;
      const activeItems = items.filter((it) => !it.skipped && it.state !== "skip");
      const doneCount = activeItems.filter((it) => it.state === "done").length;
      const remaining = activeItems.filter((it) => it.state !== "done").length;
      const pct = activeItems.length ? Math.round((doneCount / activeItems.length) * 100) : 0;
      const estimate = remaining * (todo.per || 0);
      const runningItem = items.find((it) => it.state === "run") || null;
      // Sayaç atlanan adımları saymaz; üst çubuktaki "Adım N/M" ile aynı sayıyı gösterir.
      const runningItemIndex = runningItem ? activeItems.indexOf(runningItem) : -1;
      const allDone = !todo.running && activeItems.length > 0 && remaining === 0;
      const purpose = todo.purpose || "full_delivery";
      const repoLabel = todo.repo || activeRepo || "";
      const branchLabel = todo.branch || activeBranch || "";
      const actionLabel = todo.awaiting
        ? "Planı Onayla ve Başlat"
        : items.some((item) => item.state === "err")
          ? "Başarısız Adımdan Devam Et"
          : `Kalan ${remaining} Adımı Sürdür`;

      function patchItems(nextItems) {
        onUpdateTodo?.({ ...todo, items: nextItems });
      }
      function setPurpose(nextPurpose) {
        if (todo.running || busy) return;
        onUpdateTodo?.({ ...todo, purpose: nextPurpose });
      }
      function moveStep(index, dir) {
        const target = index + dir;
        if (target < 0 || target >= items.length || todo.running) return;
        const copy = items.map((x) => ({ ...x }));
        const [moved] = copy.splice(index, 1);
        copy.splice(target, 0, moved);
        patchItems(copy);
      }
      function toggleSkip(index) {
        if (todo.running && items[index].state === "run") return;
        const copy = items.map((item, idx) => {
          if (idx !== index) return item;
          const skip = !(item.skipped || item.state === "skip");
          return { ...item, skipped: skip, state: skip ? "skip" : (item.state === "skip" ? "wait" : item.state) };
        });
        patchItems(copy);
      }
      function removeStep(index) {
        if (todo.running && items[index].state === "run") return;
        patchItems(items.filter((_, idx) => idx !== index));
      }
      function addStep(e) {
        e.preventDefault();
        const title = newTitle.trim().slice(0, 84);
        if (!title) return;
        const phase = newTrack === "design" ? "design" : newTrack === "connector" ? "connect" : newTrack === "delivery" ? "deliver" : "develop";
        const next = {
          id: "step_" + Date.now().toString(36),
          title,
          detail: title,
          track: newTrack,
          phase,
          narration: `${title} uygulanıyor…`,
          state: "wait"
        };
        patchItems([...items, next]);
        setNewTitle("");
      }
      function addPresetStep(preset) {
        if (items.some((x) => x.title === preset.title && x.state !== "done")) {
          toast?.("Bu adım zaten listede var.");
          return;
        }
        patchItems([...items, { ...preset, id: "preset_" + Date.now().toString(36), state: "wait" }]);
        toast?.(`“${preset.title}” yapılacaklara eklendi`);
      }

      const quickPresets = [
        { title: "Supabase veritabanı ve kimlik bağla", detail: "Uygulamaya güvenli Supabase istemci bağlantısı (publishable URL + Anon anahtar) ve yerel yedekleme katmanı ekle.", track: "connector", phase: "connect", connector: "supabase", narration: "Supabase veritabanı ve kimlik bağdaştırıcısı ekleniyor…" },
        { title: "Masaüstü / yerel uygulama desteği ekle", detail: "Çevrimdışı PWA/masaüstü köprüsü ekle ve bilgisayarda kurulu Electron/Tauri paketine hazırla.", track: "delivery", phase: "deliver", connector: "desktop", narration: "Bilgisayarda yerleşik masaüstü uygulama köprüsü hazırlanıyor…" },
        { title: "Tasarım, mobil uyum ve erişilebilirlik cilası", detail: "Kontrast >=4.5:1, mobil kırılımlar, dokunmatik hedefler (>=36px) ve temiz görsel hiyerarşi uygula.", track: "design", phase: "design", narration: "Görsel tasarım ve mobil uyum cilası yapılıyor…" },
        { title: "Canlı yayına hazırlık ve son kontrol", detail: "HTML/JS bütünlüğünü doğrula, sürümü kaydet ve Bulut / Hostinger VPS yayınına hazırla.", track: "delivery", phase: "deliver", connector: "cloud", narration: "Son kontroller yapılıyor ve canlı yayına hazırlanıyor…" }
      ];

      return html`<section class=${"gm-todo-board" + (todo.running ? " is-running" : "") + (allDone ? " is-done" : "")} aria-label="Yapılacaklar ve teslim planı">
        <div class="gm-todo-head">
          <h3 class="gm-todo-title">
            <${Icon} n="list" s=${15}/>
            <span>Yapılacaklar</span>
            <span class="gm-todo-count">${doneCount}/${activeItems.length} · %${pct}</span>
          </h3>
          ${repoLabel && html`
            <button type="button" class="gm-todo-repo-pill" title="Aktif GitHub deposunu ve ayrıntılarını aç" onClick=${() => onOpenRepoPipeline?.("repo")}>
              <${Icon} n="github" s=${12}/>
              <span>${repoLabel}${branchLabel ? " · " + branchLabel : ""}</span>
            </button>
          `}
          <div class="gm-todo-head-actions">
            ${onOpenConnectors && html`<button type="button" class="btn g s" disabled=${todo.running} onClick=${() => onOpenConnectors("delivery")}><${Icon} n="plug" s=${13}/> Bağdaştırıcılar</button>`}
            <button type="button" class="gm-todo-ib" aria-label=${collapsed ? "Yapılacaklar listesini genişlet" : "Yapılacaklar listesini daralt"} aria-expanded=${!collapsed} onClick=${() => setCollapsed((v) => !v)}>
              <${Icon} n=${collapsed ? "chevDown" : "chevUp"} s=${15}/>
            </button>
          </div>
        </div>

        <div class="gm-todo-progress" role="progressbar" aria-label="Yapılacaklar ilerlemesi" aria-valuenow=${pct} aria-valuemin="0" aria-valuemax="100">
          <div class="gm-todo-progress-fill" style=${{ width: pct + "%" }}></div>
        </div>

        ${todo.running && html`
          <div class="gm-todo-live-strip" role="status">
            <span class="gm-todo-live-dot" aria-hidden="true"></span>
            <div class="gm-todo-live-copy">
              <b>Şu an yapılıyor (${runningItemIndex >= 0 ? `Adım ${runningItemIndex + 1}/${activeItems.length}` : "Çalışıyor"}): ${runningItem?.title || "Geliştirme adımı"}</b>
              <small>${liveStageText || runningItem?.narration || runningItem?.detail || "Değişiklikler uygulanıp canlı önizlemeye aktarılıyor…"}</small>
            </div>
            <button type="button" class="btn g s" onClick=${onStop}>Bu adımdan sonra dur</button>
            ${onStopNow && html`<button type="button" class="btn g s" onClick=${onStopNow}>Hemen durdur</button>`}
          </div>
        `}

        ${!collapsed && html`
          <div class="gm-todo-purpose-row" role="group" aria-label="Geliştirme amacı seçimi">
            <span class="gm-todo-purpose-lbl">Amaç:</span>
            ${PURPOSE_LIST.map((p) => html`
              <button
                key=${p.id}
                type="button"
                class="gm-todo-purpose-btn"
                aria-pressed=${purpose === p.id}
                disabled=${todo.running || busy}
                onClick=${() => setPurpose(p.id)}
              >
                <${Icon} n=${p.icon} s=${13}/>
                <span>${p.label}</span>
              </button>
            `)}
          </div>

          ${todo.interrupted && !todo.running && html`
            <p class="gm-todo-detail">İş listesi son bilinen durumundan açıldı. ${pending ? "Önce süren bulut işini kontrol et." : "Hazır olduğunda kaldığın yerden sürdürebilirsin."}</p>
          `}

          <ol class="gm-todo-list">
            ${items.map((item, i) => {
              const stClass = item.skipped || item.state === "skip" ? "skip" : (item.state || "wait");
              const trk = TRACK_META[item.track] || TRACK_META.development;
              const phaseLbl = PHASE_LABEL[item.phase] || "";
              const isRun = stClass === "run";
              return html`<li key=${item.id || i} class=${"gm-todo-item st-" + stClass}>
                <span class="gm-todo-num" aria-hidden="true">
                  ${stClass === "done" ? html`<${Icon} n="check" s=${13}/>`
                    : stClass === "err" ? html`<${Icon} n="alert" s=${13}/>`
                    : stClass === "skip" ? "–"
                    : i + 1}
                </span>
                <div class="gm-todo-main">
                  <div class="gm-todo-main-top">
                    <span class="gm-todo-step-title">${item.title}</span>
                    <span class=${"gm-todo-badge " + trk.cls}>${trk.label}${phaseLbl && phaseLbl !== trk.label ? " · " + phaseLbl : ""}</span>
                    ${item.connector && html`<span class="gm-todo-badge trk-connector">${item.connector}</span>`}
                    ${Number.isFinite(item.durationSec) && html`<span class="gm-todo-badge">${item.durationSec} sn</span>`}
                  </div>
                  ${item.detail && item.detail !== item.title && html`<p class="gm-todo-detail">${item.detail}</p>`}
                  ${isRun && item.narration && html`<p class="gm-todo-criteria"><${Icon} n="sparkles" s=${12}/> ${item.narration}</p>`}
                  ${!isRun && item.resultNote && html`<span class="gm-todo-criteria"><${Icon} n=${stClass === "err" ? "alert" : "check"} s=${11}/> ${item.resultNote}</span>`}
                  ${!isRun && !item.resultNote && item.doneCriteria && html`<span class="gm-todo-criteria"><${Icon} n="check" s=${11}/> Kabul: ${item.doneCriteria}</span>`}
                </div>
                <div class="gm-todo-item-acts">
                  ${!todo.running && !busy && stClass !== "done" && stClass !== "skip" && onRunOne && html`
                    <button type="button" class="gm-todo-ib" aria-label=${`Yalnız ${i + 1}. adımı çalıştır`} title="Yalnız bu adımı çalıştır" onClick=${() => onRunOne(i)}>
                      <${Icon} n="play" s=${13}/>
                    </button>
                  `}
                  ${!todo.running && onEdit && html`
                    <button type="button" class="gm-todo-ib" aria-label=${`${i + 1}. adımı düzenle`} title="Düzenle" disabled=${busy} onClick=${(e) => onEdit(i, e.currentTarget)}>
                      <${Icon} n="edit" s=${13}/>
                    </button>
                  `}
                  ${!todo.running && items.length > 1 && html`
                    <button type="button" class="gm-todo-ib" aria-label=${`${i + 1}. adımı yukarı taşı`} title="Yukarı taşı" disabled=${i === 0 || busy} onClick=${() => moveStep(i, -1)}>
                      <${Icon} n="chevUp" s=${13}/>
                    </button>
                    <button type="button" class="gm-todo-ib" aria-label=${`${i + 1}. adımı aşağı taşı`} title="Aşağı taşı" disabled=${i === items.length - 1 || busy} onClick=${() => moveStep(i, 1)}>
                      <${Icon} n="chevDown" s=${13}/>
                    </button>
                  `}
                  ${!isRun && stClass !== "done" && html`
                    <button type="button" class="gm-todo-ib" aria-label=${stClass === "skip" ? `${i + 1}. adımı yeniden etkinleştir` : `${i + 1}. adımı atla`} title=${stClass === "skip" ? "Adımı etkinleştir" : "Bu adımı atla"} disabled=${busy} onClick=${() => toggleSkip(i)}>
                      <${Icon} n=${stClass === "skip" ? "refresh" : "eye"} s=${13}/>
                    </button>
                  `}
                  ${!isRun && html`
                    <button type="button" class="gm-todo-ib" aria-label=${`${i + 1}. adımı listeden çıkar`} title="Listeden çıkar" disabled=${busy} onClick=${() => removeStep(i)}>
                      <${Icon} n="trash" s=${13}/>
                    </button>
                  `}
                </div>
              </li>`;
            })}
          </ol>

          ${!todo.running && !busy && !pending && html`
            <form class="gm-todo-add-row" onSubmit=${addStep}>
              <input
                class="in"
                aria-label="Yeni yapılacak adım ekle"
                placeholder="Yeni adım ekle (ör. Ödeme formu ekle veya renkleri yenile)…"
                maxLength="84"
                value=${newTitle}
                onInput=${(e) => setNewTitle(e.target.value)}
                disabled=${busy}
              />
              <select class="in" aria-label="Adım türü" value=${newTrack} onChange=${(e) => setNewTrack(e.target.value)} disabled=${busy}>
                <option value="development">Geliştirme</option>
                <option value="design">Tasarım</option>
                <option value="connector">Bağlantı</option>
                <option value="delivery">Yayın</option>
              </select>
              <button type="submit" class="btn g s" disabled=${busy || !newTitle.trim()}><${Icon} n="plus" s=${13}/> Ekle</button>
            </form>

            <div class="gm-todo-quick-chips" role="group" aria-label="Hızlı bağdaştırıcı ve teslim adımları">
              ${quickPresets.map((pr) => html`
                <button key=${pr.title} type="button" class="gm-todo-qchip" disabled=${busy} onClick=${() => addPresetStep(pr)}>
                  <${Icon} n="plus" s=${12}/>
                  <span>${pr.title}</span>
                </button>
              `)}
            </div>
          `}

          <div class="gm-todo-foot">
            <span class="gm-todo-foot-meta">
              ${allDone
                ? "Tüm adımlar tamamlandı · Şimdi canlıya alabilir veya masaüstü uygulamasına çevirebilirsin."
                : estimate > 0
                  ? `Kalan ${remaining} adım · Tahmini ${estimate} kredi`
                  : `Kalan ${remaining} adım`}
            </span>
            <div class="gm-todo-foot-acts">
              ${todo.readyDesktopPkg && html`
                <button type="button" class="btn s" onClick=${() => {
                  const pkg = todo.readyDesktopPkg;
                  if (pkg.files?.length === 1) {
                    downloadBlob(new Blob([pkg.files[0].content], { type: "text/html;charset=utf-8" }), pkg.files[0].path);
                    toast?.(`${pkg.files[0].path} indirildi`);
                  } else if (pkg.files?.length > 1) {
                    const name = `${pkg.slug || "gitmapp-app"}-${pkg.format}.zip`;
                    downloadBlob(createZipBlob(pkg.files), name);
                    toast?.(`${name} indirildi`);
                  }
                }}><${Icon} n="download" s=${13}/> Hazır Masaüstü Paketi (.zip)</button>
              `}
              ${allDone ? html`
                ${onOpenConnectors && html`<button type="button" class="btn g s" onClick=${() => onOpenConnectors("delivery")}><${Icon} n="database" s=${13}/> Supabase Bağla</button>`}
                ${onOpenDesktop && html`<button type="button" class="btn g s" onClick=${() => onOpenDesktop()}><${Icon} n="monitor" s=${13}/> Masaüstüne Çevir</button>`}
                ${onOpenPublish && html`<button type="button" class="btn s" onClick=${() => onOpenPublish()}><${Icon} n="rocket" s=${13}/> Canlıya Al</button>`}
                <button type="button" class="btn g s" onClick=${onCancel}>Listeyi Kapat</button>
              ` : !todo.running && (busy || pending) ? html`
                <span class="gm-todo-foot-wait" role="status"><span class="gm-todo-live-dot" aria-hidden="true"></span> ${pending ? "Bulut işi kayıtlı · sonuç alınınca sürdürebilirsin" : "Süren iş bitince kaldığın adımdan devam edebilirsin"}</span>
              ` : !todo.running && html`
                <button type="button" class="btn s" disabled=${remaining === 0} onClick=${onStart}><${Icon} n="play" s=${13}/> ${actionLabel}</button>
                <button type="button" class="btn g s" onClick=${onCancel}>Vazgeç</button>
              `}
            </div>
          </div>
        `}
      </section>`;
    }

    /* ---------------- 3. Depo, Amaç, Bağdaştırıcı ve Masaüstü Hattı (RepoPipelineWorkbench) ---------------- */
    function RepoPipelineWorkbench({
      initialTab = "repo",
      initialRepo = "",
      activeBranch = "",
      activeHtml = "",
      activeTitle = "",
      activeAppId = null,
      auth = {},
      openAuth,
      onConnectGithub,
      onApplyPlanToStudio,     // ({ html, title, repo, branch, purpose, deliveryTarget, steps, autoStart }) => void
      onUpdateStudioHtml,      // (newHtml, narrationText) => void
      onOpenPublish,           // () => void
      onOpenHostinger,         // () => void
      onOpenCodeAgent,         // (repoFull, branchName) => void
      close
    }) {
      const [tab, setTab] = useState(initialTab || "repo");
      const [ghRepos, setGhRepos] = useState([]);
      const [loadingRepos, setLoadingRepos] = useState(false);
      const [repoQuery, setRepoQuery] = useState("");
      const [repoInput, setRepoInput] = useState(initialRepo || "");
      const [selectedRepo, setSelectedRepo] = useState(initialRepo || "");
      const [analysis, setAnalysis] = useState(null);
      const [analyzing, setAnalyzing] = useState(false);
      const [analyzeErr, setAnalyzeErr] = useState("");
      const [previewRes, setPreviewRes] = useState(null);
      const [previewErr, setPreviewErr] = useState("");
      const [selectedPage, setSelectedPage] = useState("");
      const [previewBusy, setPreviewBusy] = useState("");
      const [previewDevice, setPreviewDevice] = useState("desktop");
      const [convStream, setConvStream] = useState("");
      const [showDeps, setShowDeps] = useState(false);

      const [purpose, setPurpose] = useState("auto");
      const [deliveryTarget, setDeliveryTarget] = useState("web_cloud");
      const [goal, setGoal] = useState("");
      const [steps, setSteps] = useState([]);

      // Supabase & Desktop connector state
      const [supaState, setSupaState] = useState({ configured: false, connected: false, projects: [] });
      const [supaRef, setSupaRef] = useState("");
      const [supaUrl, setSupaUrl] = useState("");
      const [supaKey, setSupaKey] = useState("");
      const [connBusy, setConnBusy] = useState("");
      const [desktopFormat, setDesktopFormat] = useState("electron");
      const [includeSupaInDesktop, setIncludeSupaInDesktop] = useState(true);
      const [desktopPkg, setDesktopPkg] = useState(null);

      // Live narration strip inside workbench
      const [narration, setNarration] = useState(
        initialRepo
          ? `${initialRepo} deposu hazırlanıyor…`
          : "Başlamak için GitHub depolarından birini seç, bir repo adresi yapıştır veya açık projenin bağdaştırıcılarını yapılandır."
      );

      useEffect(() => {
        const onKey = (e) => { if (e.key === "Escape") close(); };
        addEventListener("keydown", onKey);
        return () => removeEventListener("keydown", onKey);
      }, [close]);

      // Load connected GitHub repos
      useEffect(() => {
        if (!auth?.user) return;
        let alive = true;
        setLoadingRepos(true);
        api("GET", "/api/me/github/repos")
          .then((data) => { if (alive && Array.isArray(data?.repos)) setGhRepos(data.repos); })
          .catch(() => {})
          .finally(() => { if (alive) setLoadingRepos(false); });
        return () => { alive = false; };
      }, [auth?.user?.id, auth?.user?.github]);

      // Load Supabase OAuth state & projects
      useEffect(() => {
        if (!auth?.user) return;
        let alive = true;
        api("GET", "/api/dot/supabase")
          .then(async (st) => {
            if (!alive) return;
            if (st?.configured && st?.connected) {
              const p = await api("GET", "/api/dot/supabase/projects").catch(() => ({ projects: [] }));
              if (alive) setSupaState({ configured: true, connected: true, projects: p.projects || [] });
            } else {
              setSupaState({ configured: !!st?.configured, connected: false, projects: [] });
            }
          })
          .catch(() => {});
        return () => { alive = false; };
      }, [auth?.user?.id]);

      // Auto-analyze initial repo or active project on mount
      useEffect(() => {
        if (initialRepo) runAnalyze(initialRepo, "auto", deliveryTarget, "");
        else if (activeHtml || activeAppId) runAnalyze("", "auto", deliveryTarget, "");
      }, []);

      async function runAnalyze(urlOverride, purposeOverride = purpose, targetOverride = deliveryTarget, goalOverride = goal) {
        const targetUrl = (urlOverride !== undefined ? urlOverride : (selectedRepo || repoInput)).trim();
        const prevRepoFull = String(analysis?.repo?.repo?.full || selectedRepo || "").trim().toLowerCase();
        const switchingTarget = Boolean(targetUrl && targetUrl.toLowerCase() !== prevRepoFull);
        setAnalyzing(true);
        setAnalyzeErr("");
        if (switchingTarget) {
          setPreviewRes(null);
          setPreviewErr("");
          setSelectedPage("");
        }
        setNarration(targetUrl
          ? `GitHub deposu (${targetUrl}) inceleniyor: dosya ağacı, bağımlılıklar, güvenlik ve bağdaştırıcılar taranıyor…`
          : "Aktif proje analiz ediliyor ve amaç odaklı plan çıkarılıyor…");
        try {
          const data = await api("POST", "/api/repo-pipeline/analyze", {
            url: targetUrl || undefined,
            appId: !targetUrl ? activeAppId || undefined : undefined,
            html: !targetUrl ? activeHtml || undefined : undefined,
            title: activeTitle || undefined,
            purpose: purposeOverride,
            deliveryTarget: targetOverride,
            goal: goalOverride
          });
          setAnalysis(data);
          setSteps(data.steps || []);
          setSelectedPage(data.repo?.entry || "");
          if (purposeOverride === "auto" && data.purpose?.active) setPurpose(data.purpose.active);
          if (data.deliveryTarget?.id) setDeliveryTarget(data.deliveryTarget.id);
          if (data.repo?.repo?.full) {
            setSelectedRepo(data.repo.repo.full);
            setRepoInput(data.repo.repo.full);
          }
          const lastNote = (data.narration || []).at(-1);
          setNarration(lastNote || "Analiz tamamlandı; geliştirme ve teslim planı hazır.");

          // Otomatik önizleme yükleme (statik/prebuilt veya canlı adresi varsa)
          if (targetUrl && data.repo) {
            const info = data.repo;
            if (info.kind === "static" || info.kind === "prebuilt") {
              loadPreview(targetUrl, "repo", info.entry);
            } else if (info.kind === "build" && (info.pages || info.homepage)) {
              loadPreview(targetUrl, "live", null);
            } else {
              setPreviewRes(null);
              setPreviewErr("");
            }
          }
        } catch (err) {
          setAnalyzeErr(err?.message || "Analiz tamamlanamadı.");
          setNarration("Analiz sırasında sorun oluştu: " + (err?.message || "Tekrar dene."));
        } finally {
          setAnalyzing(false);
        }
      }

      async function loadPreview(url, mode = "repo", entry = null) {
        setPreviewBusy("import");
        setPreviewErr("");
        if (entry) setSelectedPage(entry);
        setNarration(`${url} için canlı önizleme derleniyor (${mode === "live" ? "yayındaki sürüm" : "depo dosyaları"})…`);
        try {
          const res = await api("POST", "/api/github/import", { url, mode, entry: entry || undefined });
          setPreviewRes(res);
          setPreviewErr("");
          setNarration(`Canlı önizleme hazır: ${res.title || url} (${res.report?.css || 0} CSS, ${res.report?.js || 0} JS, ${res.report?.img || 0} görsel birleştirildi).`);
        } catch (err) {
          const msg = err?.message || "Doğrudan önizleme alınamadı.";
          setPreviewRes(null);
          setPreviewErr(msg);
          setNarration("Doğrudan önizleme alınamadı (" + msg + "). Etkileşimli prototip üretebilir veya Kod Ajanı'nda açabilirsin.");
        } finally {
          setPreviewBusy("");
        }
      }

      async function convertPreview(prototype = false) {
        const url = selectedRepo || repoInput.trim();
        if (!url) return;
        setPreviewBusy("convert");
        setPreviewErr("");
        setConvStream("");
        setNarration(prototype
          ? `${url} yapısından etkileşimli prototip üretiliyor…`
          : `${url} kaynak kodları derlemesiz çalışan tek dosya önizlemeye dönüştürülüyor…`);
        let acc = "";
        try {
          const j = await apiStream(prototype ? "/api/github/prototype" : "/api/github/convert", { url, provider: "gitmapp" }, (d) => {
            acc += d;
            setConvStream(acc);
          });
          setPreviewRes({ html: j.html, title: j.title || analysis?.repo?.repo?.name || url, repo: j.repo });
          setPreviewErr("");
          setNarration(`Dönüşüm tamamlandı · ${url} artık canlı önizlemede çalışıyor.`);
        } catch (err) {
          const msg = err?.message || "Dönüşüm tamamlanamadı.";
          setPreviewErr(msg);
          setNarration("Dönüşüm tamamlanamadı: " + msg);
          toast?.(msg);
        } finally {
          setPreviewBusy("");
        }
      }

      async function connectSupabaseOAuth() {
        if (!auth?.user) { openAuth?.("Supabase hesabını bağlamak için giriş yap."); return; }
        setConnBusy("supa-oauth");
        setNarration("Supabase OAuth yetkilendirme bağlantısı hazırlanıyor…");
        try {
          const res = await api("POST", "/api/dot/supabase/authorize", {});
          if (res?.url) location.href = res.url;
        } catch (err) {
          toast?.(err?.message || "Supabase OAuth başlatılamadı");
          setNarration(err?.message || "Supabase OAuth başlatılamadı");
        } finally {
          setConnBusy("");
        }
      }

      async function pickSupabaseProject(ref) {
        setSupaRef(ref);
        if (!ref) return;
        setConnBusy("supa-key");
        setNarration(`Supabase projesi (${ref}) için yayınlanabilir anahtar alınıyor…`);
        try {
          const r = await api("GET", "/api/dot/supabase/projects/" + encodeURIComponent(ref) + "/publishable");
          setSupaUrl(r.url || "");
          setSupaKey(r.key || "");
          setNarration(`Supabase projesi seçildi (${r.url}). Artık tek tıkla uygulamaya bağlayabilirsin.`);
        } catch (err) {
          toast?.(err?.message || "Supabase anahtarı alınamadı");
          setNarration(err?.message || "Supabase anahtarı alınamadı");
        } finally {
          setConnBusy("");
        }
      }

      const normRepo = (v) => String(v || "").trim().toLowerCase();
      const repoMeta = analysis?.repo?.repo || null;
      const targetRepoFull = repoMeta?.full || selectedRepo || "";
      const isDifferentRepo = Boolean(normRepo(targetRepoFull) && normRepo(targetRepoFull) !== normRepo(initialRepo));
      const effectiveHtml = targetRepoFull
        ? (previewRes?.html || (!isDifferentRepo ? activeHtml : ""))
        : (previewRes?.html || activeHtml || "");
      const blockedWithoutPreview = Boolean(targetRepoFull && !effectiveHtml);

      async function injectConnector(connector) {
        if (!auth?.user) { openAuth?.("Bağdaştırıcı eklemek için giriş yap."); return; }
        const htmlToUse = effectiveHtml;
        if (!htmlToUse) {
          toast?.("Seçili depo için önce önizleme veya prototip oluştur.");
          return;
        }
        setConnBusy("inject-" + connector);
        setNarration(`${connector.toUpperCase()} bağdaştırıcısı uygulama koduna güvenli biçimde ekleniyor…`);
        try {
          const res = await api("POST", "/api/repo-pipeline/connector-inject", {
            connector,
            html: htmlToUse,
            title: previewRes?.title || analysis?.repo?.repo?.name || activeTitle || "Gitmapp Uygulaması",
            supabaseUrl: supaUrl,
            supabaseAnonKey: supaKey
          });
          if (previewRes?.html) setPreviewRes((prev) => ({ ...prev, html: res.html }));
          onUpdateStudioHtml?.(res.html, (res.narration || []).join(" "));
          setNarration((res.narration || []).at(-1) || "Bağdaştırıcı eklendi.");
          toast?.("Bağdaştırıcı uygulamaya eklendi ✓");
        } catch (err) {
          toast?.(err?.message || "Bağdaştırıcı eklenemedi");
          setNarration(err?.message || "Bağdaştırıcı eklenemedi");
        } finally {
          setConnBusy("");
        }
      }

      async function generateDesktopPackage() {
        if (!auth?.user) { openAuth?.("Masaüstü paketi üretmek için giriş yap."); return; }
        const htmlToUse = effectiveHtml;
        if (!htmlToUse) {
          toast?.("Seçili depo için önce önizleme veya prototip oluştur.");
          return;
        }
        setConnBusy("desktop");
        setNarration(`Bilgisayarda yerleşik ${desktopFormat.toUpperCase()} masaüstü paketi derleniyor…`);
        try {
          const pkg = await api("POST", "/api/repo-pipeline/desktop-package", {
            html: htmlToUse,
            title: previewRes?.title || analysis?.repo?.repo?.name || activeTitle || "Gitmapp Uygulaması",
            format: desktopFormat,
            repo: selectedRepo || "",
            supabaseUrl: includeSupaInDesktop ? supaUrl : "",
            supabaseAnonKey: includeSupaInDesktop ? supaKey : ""
          });
          setDesktopPkg(pkg);
          setNarration((pkg.narration || []).at(-1) || pkg.summary);
          toast?.(`${pkg.files.length} dosyalık ${pkg.format.toUpperCase()} paketi hazır`);
        } catch (err) {
          toast?.(err?.message || "Masaüstü paketi oluşturulamadı");
          setNarration(err?.message || "Masaüstü paketi oluşturulamadı");
        } finally {
          setConnBusy("");
        }
      }

      function downloadDesktopZip() {
        if (!desktopPkg?.files?.length) return;
        if (desktopPkg.files.length === 1) {
          const f = desktopPkg.files[0];
          downloadBlob(new Blob([f.content], { type: "text/html;charset=utf-8" }), f.path);
          toast?.(`${f.path} indirildi`);
          return;
        }
        const blob = createZipBlob(desktopPkg.files);
        const name = `${desktopPkg.slug || "gitmapp-app"}-${desktopPkg.format}.zip`;
        downloadBlob(blob, name);
        toast?.(`${name} indirildi · klasöre çıkarıp kurabilirsin`);
      }

      function sendToStudio(autoStart = false) {
        if (blockedWithoutPreview) {
          toast?.("Seçili depo henüz önizlenmedi. Önce prototip üret, önizleme oluştur ya da Kod Ajanı'nda aç.");
          return;
        }
        const effPurpose = purpose === "auto" ? (analysis?.purpose?.active || "full_delivery") : purpose;
        const repoInfo = analysis?.repo?.repo;
        const branchName = repoInfo?.ref || activeBranch || "main";
        const title = previewRes?.title || repoInfo?.name || activeTitle || "GitHub Projesi";
        const finalSteps = steps.length ? steps : (analysis?.steps || []);
        onApplyPlanToStudio?.({
          html: effectiveHtml,
          title,
          repo: targetRepoFull,
          branch: branchName,
          purpose: effPurpose,
          deliveryTarget,
          desktopFormat,
          connectorConfig: (supaUrl.trim() && supaKey.trim()) ? { supabaseUrl: supaUrl.trim(), supabaseAnonKey: supaKey.trim() } : null,
          steps: finalSteps,
          goal,
          autoStart: Boolean(autoStart && effectiveHtml),
          isRepoSwitch: isDifferentRepo,
          hasPreview: Boolean(effectiveHtml),
          repoKind: analysis?.repo?.kind || "",
          isMultiFileServerRepo: Boolean(analysis?.workflow?.isMultiFileServerRepo)
        });
        close();
      }

      const filteredRepos = useMemo(() => {
        const q = repoQuery.trim().toLowerCase();
        return ghRepos.filter((r) => !q || String(r.full_name || "").toLowerCase().includes(q) || String(r.description || "").toLowerCase().includes(q));
      }, [ghRepos, repoQuery]);

      const effPurpose = purpose === "auto" ? (analysis?.purpose?.active || "full_delivery") : purpose;

      return html`<div class="gm-rp-back" onClick=${(e) => { if (e.target === e.currentTarget) close(); }}>
        <section class="gm-rp-modal" role="dialog" aria-modal="true" aria-labelledby="gm-rp-title">
          <header class="gm-rp-head">
            <${Icon} n="github" s=${20}/>
            <div class="gm-rp-head-title">
              <h2 id="gm-rp-title">GitHub Depo, Amaç Planlama & Uçtan Uca Teslim Hattı</h2>
              <p>${repoMeta ? `Aktif depo: ${repoMeta.full} · dal: ${repoMeta.ref} · ${analysis?.repo?.framework || repoMeta.lang || "Web"}` : activeTitle ? `Aktif çalışma: ${activeTitle}` : "Depo seç → Önizle → Tasarım/Geliştirme Planla → Bağlantılar ve Yayın"}</p>
            </div>
            <button type="button" class="ib" aria-label="Depo hattını kapat" onClick=${close}><${Icon} n="x" s=${16}/></button>
          </header>

          <nav class="gm-rp-tabs" role="tablist" aria-label="Hattın aşamaları">
            ${[
              ["repo", "github", "1. Depo Seç, Ayrıntı & Önizleme"],
              ["plan", "compass", "2. Amaç (Tasarım / Geliştirme) & Plan"],
              ["delivery", "rocket", "3. Bağdaştırıcılar, Supabase & Masaüstü"]
            ].map(([id, ic, lbl]) => html`
              <button key=${id} type="button" role="tab" class="gm-rp-tab" aria-selected=${tab === id} onClick=${() => setTab(id)}>
                <${Icon} n=${ic} s=${14}/>
                <span>${lbl}</span>
              </button>
            `)}
          </nav>

          <div class="gm-rp-narration" role="status" aria-live="polite">
            <${Icon} n=${analyzing || previewBusy || connBusy ? "sparkles" : "check"} s=${14}/>
            <span><b>Canlı Akış:</b> ${narration}</span>
          </div>

          <div class="gm-rp-body">
            ${tab === "repo" && html`
              <div class="gm-rp-split">
                <div class="gm-rp-panel">
                  <h3><${Icon} n="github" s=${15}/> GitHub Deposu Seç</h3>
                  <form style=${{ display: "flex", gap: "6px" }} onSubmit=${(e) => { e.preventDefault(); if (repoInput.trim()) runAnalyze(repoInput.trim()); }}>
                    <input
                      class="in"
                      style=${{ flex: 1 }}
                      aria-label="GitHub depo adresi veya kullanıcı/depo"
                      placeholder="kullanici/depo veya github.com/..."
                      value=${repoInput}
                      onInput=${(e) => setRepoInput(e.target.value)}
                    />
                    <button type="submit" class="btn s" disabled=${analyzing || !repoInput.trim()}>${analyzing ? "…" : "İncele"}</button>
                  </form>

                  ${auth?.user ? html`
                    <input
                      class="in"
                      type="search"
                      aria-label="Bağlı GitHub depolarında ara"
                      placeholder="Depolarımda ara…"
                      value=${repoQuery}
                      onInput=${(e) => setRepoQuery(e.target.value)}
                    />
                    <div class="gm-rp-repo-list" role="listbox" aria-label="GitHub depoların">
                      ${loadingRepos ? html`<p class="gm-todo-detail">Depolar yükleniyor…</p>`
                        : !auth.user.github ? html`<p class="gm-todo-detail">GitHub hesabın bağlı değil. <button type="button" class="lnk" onClick=${() => onConnectGithub?.()}>GitHub'ı bağla</button></p>`
                        : filteredRepos.length ? filteredRepos.map((r) => html`
                          <button
                            key=${r.full_name}
                            type="button"
                            role="option"
                            aria-selected=${selectedRepo === r.full_name}
                            class=${"gm-rp-repo-row" + (selectedRepo === r.full_name ? " on" : "")}
                            onClick=${() => { setSelectedRepo(r.full_name); setRepoInput(r.full_name); runAnalyze(r.full_name); }}
                          >
                            <${Icon} n="folder" s=${15}/>
                            <div>
                              <b>${r.full_name}</b>
                              <small>${r.private ? "Özel" : "Herkese açık"} · ${r.default_branch}${r.description ? " · " + r.description : ""}</small>
                            </div>
                            ${selectedRepo === r.full_name && html`<${Icon} n="check" s=${14}/>`}
                          </button>
                        `) : html`<p class="gm-todo-detail">Eşleşen depo bulunamadı.</p>`}
                    </div>
                  ` : html`
                    <p class="gm-todo-detail">Kendi özel depolarını görmek için <button type="button" class="lnk" onClick=${() => openAuth?.("GitHub depolarını listelemek için giriş yap.")}>giriş yap</button> veya yukarıya herkese açık bir repo adresi yaz.</p>
                  `}
                  ${analyzeErr && html`<p role="alert" style=${{ color: "var(--err, #ef4444)", fontSize: "12px", margin: 0 }}>${analyzeErr}</p>`}
                </div>

                <div class="gm-rp-panel">
                  <h3><${Icon} n="eye" s=${15}/> Depo Ayrıntıları ve Canlı Önizleme</h3>
                  ${analysis?.repo ? html`
                    <div class="gm-rp-stats">
                      <span class="gm-rp-stat"><b>Depo:</b>${repoMeta.full}</span>
                      <span class="gm-rp-stat"><b>Dal:</b>${repoMeta.ref} (${repoMeta.sha})</span>
                      <span class="gm-rp-stat"><b>Yapı:</b>${analysis.repo.framework || repoMeta.lang || "HTML/JS"}</span>
                      <span class="gm-rp-stat"><b>Dosya:</b>${analysis.fileCounts?.total || 0}</span>
                      ${analysis.capabilities?.hasSupabase && html`<span class="gm-rp-stat"><b>Tespit:</b>Supabase</span>`}
                      ${analysis.capabilities?.hasDocker && html`<span class="gm-rp-stat"><b>Tespit:</b>Docker</span>`}
                      ${analysis.capabilities?.hasPwa && html`<span class="gm-rp-stat"><b>Tespit:</b>PWA</span>`}
                    </div>

                    ${analysis.structure?.length > 0 && html`
                      <div class="gm-rp-stats" aria-label="Klasör dağılımı">
                        ${analysis.structure.map((d) => html`<span key=${d.name} class="gm-rp-stat"><b>${d.name}</b> ${d.count} dosya</span>`)}
                      </div>
                    `}

                    ${(analysis.repo.checks || []).length > 0 && html`
                      <div style=${{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px" }}>
                        ${analysis.repo.checks.slice(0, 6).map((c, idx) => html`
                          <div key=${idx} style=${{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <${Icon} n=${c.st === "ok" ? "check" : c.st === "fail" ? "alert" : "info"} s=${13}/>
                            <span>${c.t}</span>
                          </div>
                        `)}
                      </div>
                    `}

                    ${(analysis.repo.deps || []).length > 0 && html`
                      <div>
                        <button type="button" class="btn g s" onClick=${() => setShowDeps((v) => !v)}>
                          <${Icon} n="package" s=${13}/> ${analysis.repo.deps.length} bağımlılık ${showDeps ? "gizle" : "göster"}
                        </button>
                        ${showDeps && html`<div class="gm-rp-stats" style=${{ marginTop: "6px" }}>${analysis.repo.deps.slice(0, 24).map((d) => html`<span key=${d.n} class="gm-rp-stat">${d.n} ${d.v}</span>`)}</div>`}
                      </div>
                    `}

                    ${(analysis.workflow?.mode === "code_agent" || previewErr) && html`
                      <div class="gm-rp-workflow-box" role="note">
                        ${analysis.workflow?.mode === "code_agent" && html`
                          <div>
                            <b>${analysis.workflow.title}</b>
                            <p class="gm-todo-detail">${analysis.workflow.summary} Stüdyo'da açarsan mevcut açık projen korunur ve seçili depo için ayrı bir tek dosyalık prototip alanı açılır.</p>
                          </div>
                        `}
                        ${previewErr && html`<p class="gm-rp-preview-err" role="alert">${previewErr}</p>`}
                      </div>
                    `}

                    <div style=${{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                      ${analysis.workflow?.mode === "code_agent" && auth?.user?.admin && onOpenCodeAgent && html`
                        <button type="button" class="btn s" onClick=${() => { onOpenCodeAgent(repoMeta.full, repoMeta.ref); close(); }}>
                          <${Icon} n="code" s=${13}/> Kod Ajanı'nda Aç
                        </button>
                      `}
                      ${(analysis.repo.kind === "build" || (previewErr && analysis.repo.kind !== "none")) && html`<button type="button" class="btn g s" disabled=${!!previewBusy} onClick=${() => convertPreview(false)}><${Icon} n="wand" s=${13}/> Tek Dosya Önizlemeye Çevir</button>`}
                      ${(analysis.repo.kind === "none" || previewErr || analysis.workflow?.isMultiFileServerRepo) && html`<button type="button" class="btn g s" disabled=${!!previewBusy} onClick=${() => convertPreview(true)}><${Icon} n="wand" s=${13}/> Etkileşimli Prototip Üret</button>`}
                      ${(analysis.repo.pages || analysis.repo.homepage) && html`<button type="button" class="btn g s" disabled=${!!previewBusy} onClick=${() => loadPreview(repoMeta.full, "live")}><${Icon} n="globe" s=${13}/> Yayındaki Sürümü Önizle</button>`}
                      ${(analysis.repo.pagesList || []).length > 0 && html`
                        <select
                          class="in"
                          aria-label="Depodaki başka bir HTML sayfasını seç"
                          value=${selectedPage || analysis.repo.entry || ""}
                          disabled=${!!previewBusy}
                          onChange=${(e) => { const nextEntry = e.target.value; setSelectedPage(nextEntry); if (nextEntry) loadPreview(repoMeta.full, "repo", nextEntry); }}
                        >
                          ${[analysis.repo.entry, ...(analysis.repo.pagesList || [])].filter(Boolean).map((p) => html`<option key=${p} value=${p}>${p}</option>`)}
                        </select>
                      `}
                      <span style=${{ flex: 1 }}></span>
                      <button type="button" class=${"btn g s" + (previewDevice === "desktop" ? " on" : "")} aria-label="Masaüstü önizleme" onClick=${() => setPreviewDevice("desktop")}><${Icon} n="monitor" s=${13}/></button>
                      <button type="button" class=${"btn g s" + (previewDevice === "mobile" ? " on" : "")} aria-label="Mobil önizleme" onClick=${() => setPreviewDevice("mobile")}><${Icon} n="phone" s=${13}/></button>
                    </div>

                    ${previewRes?.html
                      ? html`<iframe class=${"gm-rp-preview-frame" + (previewDevice === "mobile" ? " is-mobile" : "")} title="Depo canlı önizleme" sandbox="allow-scripts allow-forms allow-modals" srcdoc=${withStoreShim ? withStoreShim(previewRes.html) : previewRes.html}></iframe>`
                      : previewBusy === "convert"
                        ? html`<pre style=${{ maxHeight: "260px", overflow: "auto", fontSize: "11.5px", padding: "10px", borderRadius: "8px", background: "var(--bg)" }}>${convStream.slice(-2400)}</pre>`
                        : html`<p class="gm-todo-detail">${previewBusy ? "Önizleme hazırlanıyor…" : previewErr ? "Doğrudan tek dosya önizleme alınamadı. Yukarıdan 'Etkileşimli Prototip Üret' veya 'Tek Dosya Önizlemeye Çevir' ile bu depo için ayrı bir Stüdyo prototipi üretebilir, çok dosyalı gerçek geliştirme için Kod Ajanı'na geçebilirsin." : "Yukarıdaki düğmelerden bu depo için önizleme veya prototip oluşturabilir, ardından 2. sekmede geliştirme planını gözden geçirebilirsin."}</p>`}
                  ` : html`
                    <p class="gm-todo-detail">Sol listeden bir GitHub deposu seçtiğinde tüm klasör dağılımı, bağımlılıkları, güvenlik/lisans kontrolleri ve canlı önizlemesi burada açılır.</p>
                    ${activeHtml && html`<iframe class="gm-rp-preview-frame" title="Açık proje önizlemesi" sandbox="allow-scripts allow-forms" srcdoc=${withStoreShim ? withStoreShim(activeHtml) : activeHtml}></iframe>`}
                  `}
                </div>
              </div>
            `}

            ${tab === "plan" && html`
              <div class="gm-rp-panel">
                <h3><${Icon} n="compass" s=${15}/> Bu geliştirme Tasarım için mi, Geliştirme için mi, yoksa Tam Teslim için mi?</h3>
                ${analysis?.purpose?.reason && html`<p class="gm-todo-detail"><b>Sistem önerisi:</b> ${analysis.purpose.reason}</p>`}

                <div class="gm-rp-purpose-grid" role="radiogroup" aria-label="Geliştirme amacı">
                  ${(analysis?.purpose?.options || [
                    { id: "design", label: "Tasarım Odaklı", badge: "Görsel & UX", summary: "İşlevleri bozmadan görsel kalite, tipografi ve mobil uyumu yeniler.", howToProceed: ["Kontrast ve kırılımları tarar", "Bileşen cilasını adım adım uygular"] },
                    { id: "development", label: "Geliştirme Odaklı", badge: "Kod & Mimari", summary: "Özellik ekleme, hata giderme, veri akışı ve bağdaştırıcılar.", howToProceed: ["Kod/bağımlılık denetimi yapar", "Özellikleri ve testleri tamamlar"] },
                    { id: "full_delivery", label: "Uçtan Uca Teslim", badge: "Geliştir + Yayınla", summary: "Analiz + tasarım/geliştirme + Supabase + web yayını ve masaüstü paketi.", howToProceed: ["Depoyu önizler ve geliştirir", "Bağdaştırıcıları bağlayıp teslim eder"] }
                  ]).map((opt) => html`
                    <button
                      key=${opt.id}
                      type="button"
                      role="radio"
                      aria-checked=${effPurpose === opt.id}
                      class="gm-rp-purpose-card"
                      onClick=${() => { setPurpose(opt.id); runAnalyze(selectedRepo || "", opt.id, deliveryTarget, goal); }}
                    >
                      <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                        <b>${opt.label}</b>
                        <span class="gm-todo-badge trk-development">${analysis?.purpose?.recommended === opt.id ? "Önerilen" : opt.badge}</span>
                      </div>
                      <small class="gm-todo-detail">${opt.summary}</small>
                      <ul>${(opt.howToProceed || []).map((line, k) => html`<li key=${k}>${line}</li>`)}</ul>
                    </button>
                  `)}
                </div>

                <div style=${{ display: "grid", gridTemplateColumns: "minmax(0,1.4fr) minmax(220px,1fr)", gap: "10px" }}>
                  <label style=${{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px" }}>
                    <b>Ne yapmak istiyorsun? (isteğe bağlı özel hedef)</b>
                    <textarea
                      class="in"
                      rows="2"
                      aria-label="Geliştirme veya tasarım hedefi"
                      placeholder="Örn. Müşteri listesine filtre ekle, Supabase'e bağla ve Mac/Windows masaüstü uygulamasına çevir"
                      value=${goal}
                      onInput=${(e) => setGoal(e.target.value)}
                    ></textarea>
                  </label>
                  <label style=${{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px" }}>
                    <b>Hedef Teslim Ortamı</b>
                    <select class="in" aria-label="Hedef teslim ortamı" value=${deliveryTarget} onChange=${(e) => { setDeliveryTarget(e.target.value); runAnalyze(selectedRepo || "", effPurpose, e.target.value, goal); }}>
                      <option value="web_cloud">Gitmapp Bulut (Anında Web)</option>
                      <option value="vps_domain">Hostinger VPS + Domain & SSL</option>
                      <option value="desktop_app">Bilgisayarda Yerleşik Masaüstü Uygulaması</option>
                      <option value="pwa_local">Kurulumlu PWA & Çevrimdışı Paket</option>
                    </select>
                  </label>
                </div>

                <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <button type="button" class="btn g s" disabled=${analyzing} onClick=${() => runAnalyze(selectedRepo || "", effPurpose, deliveryTarget, goal)}>
                    <${Icon} n="refresh" s=${13}/> Planı Hedefe Göre Yenile
                  </button>
                </div>

                <ol class="gm-todo-list">
                  ${steps.map((s, idx) => {
                    const trk = TRACK_META[s.track] || TRACK_META.development;
                    return html`<li key=${s.id || idx} class="gm-todo-item st-wait">
                      <span class="gm-todo-num">${idx + 1}</span>
                      <div class="gm-todo-main">
                        <div class="gm-todo-main-top">
                          <span class="gm-todo-step-title">${s.title}</span>
                          <span class=${"gm-todo-badge " + trk.cls}>${trk.label}</span>
                          ${s.connector && html`<span class="gm-todo-badge trk-connector">${s.connector}</span>`}
                        </div>
                        <p class="gm-todo-detail">${s.detail}</p>
                        ${s.doneCriteria && html`<span class="gm-todo-criteria"><${Icon} n="check" s=${11}/> Kabul: ${s.doneCriteria}</span>`}
                      </div>
                    </li>`;
                  })}
                </ol>
              </div>
            `}

            ${tab === "delivery" && html`
              <div class="gm-rp-conn-grid">
                ${(analysis?.connectors || []).map((c) => html`
                  <div key=${c.id} class=${"gm-rp-conn-card" + (c.status === "ready" ? " is-ready" : "")}>
                    <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                      <b>${c.name}</b>
                      <span class="gm-todo-badge trk-connector">${c.statusLabel}</span>
                    </div>
                    <p class="gm-todo-detail">${c.detail}</p>
                  </div>
                `)}
              </div>

              <div class="gm-rp-split">
                <div class="gm-rp-panel">
                  <h3><${Icon} n="database" s=${15}/> Supabase Veritabanı & Auth Bağdaştırıcısı</h3>
                  <p class="gm-todo-detail">Geliştirmeden önce veya sonra bağlayabilirsin. Güvenlik kuralı gereği HTML içine yalnızca yayınlanabilir (publishable/anon) anahtar eklenir; gizli service_role anahtarı asla istemciye gömülmez.</p>
                  ${supaState.connected && supaState.projects.length > 0 ? html`
                    <label style=${{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px" }}>
                      <b>Bağlı Supabase Projesi</b>
                      <select class="in" aria-label="Bağlı Supabase projesi seç" value=${supaRef} onChange=${(e) => pickSupabaseProject(e.target.value)}>
                        <option value="">Proje seç…</option>
                        ${supaState.projects.map((p) => html`<option key=${p.ref} value=${p.ref}>${p.name} (${p.ref})</option>`)}
                      </select>
                    </label>
                  ` : supaState.configured ? html`
                    <button type="button" class="btn g s" disabled=${!!connBusy} onClick=${connectSupabaseOAuth}><${Icon} n="plug" s=${13}/> Supabase Hesabını OAuth ile Bağla</button>
                  ` : null}
                  <input class="in" aria-label="Supabase proje URL adresi" placeholder="https://proje-id.supabase.co" value=${supaUrl} onInput=${(e) => setSupaUrl(e.target.value)}/>
                  <input class="in" type="password" autocomplete="off" aria-label="Supabase publishable veya anon anahtarı" placeholder="sb_publishable_... veya anon JWT" value=${supaKey} onInput=${(e) => setSupaKey(e.target.value)}/>
                  <div style=${{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    <button type="button" class="btn s" disabled=${!!connBusy || !supaUrl.trim() || !supaKey.trim()} onClick=${() => injectConnector("supabase")}>
                      <${Icon} n="database" s=${13}/> Uygulamaya Supabase Bağla
                    </button>
                    <button type="button" class="btn g s" disabled=${!!connBusy} onClick=${() => injectConnector("pwa")}>
                      <${Icon} n="phone" s=${13}/> PWA Kurulum Desteği Ekle
                    </button>
                  </div>
                </div>

                <div class="gm-rp-panel">
                  <h3><${Icon} n="monitor" s=${15}/> Bilgisayarda Yerleşik Masaüstü Uygulamasına Çevir</h3>
                  <p class="gm-todo-detail">Web uygulamanı Windows (.exe), macOS (.dmg), Linux (.AppImage), Kurulumlu PWA veya çevrimdışı tek dosya olarak paketle.</p>
                  <div style=${{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    ${[
                      ["electron", "Electron (Win/Mac/Linux)"],
                      ["tauri", "Tauri (Hafif Rust)"],
                      ["pwa", "Kurulumlu PWA"],
                      ["standalone", "Tek Dosya Çevrimdışı"]
                    ].map(([id, lbl]) => html`
                      <button key=${id} type="button" class="gm-todo-purpose-btn" aria-pressed=${desktopFormat === id} onClick=${() => { setDesktopFormat(id); setDesktopPkg(null); }}>
                        ${lbl}
                      </button>
                    `)}
                  </div>
                  <label style=${{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                    <input type="checkbox" aria-label="Supabase bağlantısını masaüstü paketine dahil et" checked=${includeSupaInDesktop} onChange=${(e) => setIncludeSupaInDesktop(e.target.checked)}/>
                    <span>Yukarıdaki Supabase bağlantısını masaüstü paketine dahil et</span>
                  </label>
                  <div style=${{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    <button type="button" class="btn s" disabled=${!!connBusy} onClick=${generateDesktopPackage}>
                      <${Icon} n="package" s=${13}/> ${connBusy === "desktop" ? "Hazırlanıyor…" : "Masaüstü Paketini Hazırla"}
                    </button>
                    ${desktopPkg && html`
                      <button type="button" class="btn s" onClick=${downloadDesktopZip}>
                        <${Icon} n="download" s=${13}/> ${desktopPkg.files.length > 1 ? "ZIP Paketi İndir (.zip)" : "Uygulamayı İndir"}
                      </button>
                    `}
                  </div>
                  ${desktopPkg && html`
                    <div class="gm-rp-files">
                      <p class="gm-todo-detail"><b>${desktopPkg.summary}</b></p>
                      ${desktopPkg.files.map((f) => html`
                        <div key=${f.path} class="gm-rp-file-row">
                          <code>${f.path}</code>
                          <small>${f.description}</small>
                        </div>
                      `)}
                      ${desktopPkg.commands?.length > 0 && html`
                        <div style=${{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", marginTop: "4px" }}>
                          <code style=${{ fontSize: "11.5px" }}>${desktopPkg.commands.join(" && ")}</code>
                          <button type="button" class="btn g s" onClick=${() => { navigator.clipboard?.writeText?.(desktopPkg.commands.join("\n")); toast?.("Kurulum komutları kopyalandı"); }}>Komutları kopyala</button>
                        </div>
                      `}
                    </div>
                  `}
                </div>
              </div>

              <div class="gm-rp-panel">
                <h3><${Icon} n="rocket" s=${15}/> Canlı Web Yayını & Sunucu Dağıtımı</h3>
                <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  ${onOpenPublish && html`<button type="button" class="btn s" onClick=${() => { close(); onOpenPublish(); }}><${Icon} n="globe" s=${13}/> Gitmapp Bulut'ta Yayınla</button>`}
                  ${onOpenHostinger && html`<button type="button" class="btn g s" onClick=${() => { close(); onOpenHostinger(); }}><${Icon} n="server" s=${13}/> Hostinger VPS + Domain & SSL</button>`}
                </div>
              </div>
            `}
          </div>

          <footer class="gm-rp-foot">
            <span class="gm-todo-foot-meta">
              ${repoMeta
                ? (blockedWithoutPreview
                    ? `Aktif depo: ${repoMeta.full} · Önce önizleme/prototip üret veya Kod Ajanı'nda aç`
                    : `Aktif depo: ${repoMeta.full} · ${steps.length} adım`)
                : `${steps.length} adımlık teslim planı hazır`}
            </span>
            <div class="gm-todo-foot-acts">
              <button type="button" class="btn g s" onClick=${close}>Kapat</button>
              ${blockedWithoutPreview && analysis?.workflow?.mode === "code_agent" && auth?.user?.admin && onOpenCodeAgent && html`
                <button type="button" class="btn s" onClick=${() => { onOpenCodeAgent(repoMeta.full, repoMeta.ref); close(); }}>
                  <${Icon} n="code" s=${13}/> Kod Ajanı'nda Aç
                </button>
              `}
              <button
                type="button"
                class="btn g s"
                disabled=${!steps.length || blockedWithoutPreview}
                title=${blockedWithoutPreview ? "Önce seçili depo için önizleme veya prototip oluştur" : undefined}
                onClick=${() => sendToStudio(false)}
              >
                <${Icon} n="list" s=${13}/> Yapılacaklara Aktar
              </button>
              <button
                type="button"
                class="btn s"
                disabled=${!steps.length || blockedWithoutPreview}
                title=${blockedWithoutPreview ? "Önce seçili depo için önizleme veya prototip oluştur" : undefined}
                onClick=${() => sendToStudio(true)}
              >
                <${Icon} n="play" s=${13}/> Stüdyo'da Aç ve Başlat
              </button>
            </div>
          </footer>
        </section>
      </div>`;
    }

    return {
      EnhancedTodoBoard,
      LiveFlowNarrator,
      RepoPipelineWorkbench,
      createZipBlob,
      PURPOSE_LIST,
      TRACK_META,
      PHASE_LABEL
    };
  }

  GitmappRepoPipeline.createZipBlob = createZipBlob;
  global.GitmappRepoPipeline = GitmappRepoPipeline;
})(typeof window !== "undefined" ? window : globalThis);
