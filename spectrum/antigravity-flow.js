/* Gitmapp v6.75.0 — Antigravity Canlı Akıl Yürütme Akışı, Bağlı Durum İkonları,
 * Satır İçi Karakter Vurgulu İnceleme (Review/Diff) ve Teslimat Kartları.
 * Harici bağımlılık yok; hem tarayıcıda (window.GitmappAntigravityFlow) hem Node testlerinde çalışır.
 */
(function (root) {
  "use strict";

  const FILE_KIND_META = {
    html: { glyph: "</>", tone: "html", label: "HTML" },
    htm: { glyph: "</>", tone: "html", label: "HTML" },
    css: { glyph: "{}", tone: "css", label: "CSS" },
    js: { glyph: "JS", tone: "js", label: "JS" },
    mjs: { glyph: "JS", tone: "js", label: "JS" },
    ts: { glyph: "TS", tone: "ts", label: "TS" },
    json: { glyph: "{}", tone: "json", label: "JSON" },
    md: { glyph: "MD", tone: "md", label: "MD" },
    svg: { glyph: "◇", tone: "html", label: "SVG" }
  };

  function fileMeta(name) {
    const ext = String(name || "").split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "");
    return FILE_KIND_META[ext] || { glyph: "•", tone: "generic", label: "Dosya" };
  }

  function formatDuration(secs) {
    const s = Math.max(0, Math.floor(Number(secs) || 0));
    if (s < 60) return s + "sn";
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return rem ? `${m}dk ${rem}sn` : `${m}dk`;
  }

  // Satır içi hassas karakter farkı (örn: "v=6.71.0" -> "v=6.74.0" içinde yalnız "71" ve "74" vurgulanır)
  function splitInlineChanges(oldLine, newLine) {
    const a = String(oldLine ?? "");
    const b = String(newLine ?? "");
    if (a === b) {
      return {
        oldParts: [{ text: a, changed: false }],
        newParts: [{ text: b, changed: false }]
      };
    }
    let start = 0;
    const minLen = Math.min(a.length, b.length);
    while (start < minLen && a[start] === b[start]) start++;

    let endA = a.length;
    let endB = b.length;
    while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
      endA--;
      endB--;
    }

    const commonLen = start + (a.length - endA);
    const maxLen = Math.max(a.length, b.length, 1);
    // Ortak kısım çok azsa tüm satırı temiz şekilde tek blok göster
    if (commonLen / maxLen < 0.2) {
      return {
        oldParts: a ? [{ text: a, changed: true }] : [],
        newParts: b ? [{ text: b, changed: true }] : []
      };
    }

    const makeParts = (str, midEnd) => {
      const out = [];
      if (start > 0) out.push({ text: str.slice(0, start), changed: false });
      if (midEnd > start) out.push({ text: str.slice(start, midEnd), changed: true });
      if (midEnd < str.length) out.push({ text: str.slice(midEnd), changed: false });
      return out;
    };
    return {
      oldParts: makeParts(a, endA),
      newParts: makeParts(b, endB)
    };
  }

  // Büyük HTML dosyalarında da akıcı çalışan satır tabanlı diff motoru (LCS + akıllı yedek)
  function diffLines(beforeLines, afterLines) {
    const n = beforeLines.length;
    const m = afterLines.length;
    if (n === 0 && m === 0) return [];
    if (n === 0) return afterLines.map((text, idx) => ({ type: "add", oldNo: null, newNo: idx + 1, text }));
    if (m === 0) return beforeLines.map((text, idx) => ({ type: "del", oldNo: idx + 1, newNo: null, text }));

    // Ortak başlangıç ve bitişi kırp (büyük dosyalarda hızlandırır)
    let pref = 0;
    while (pref < n && pref < m && beforeLines[pref] === afterLines[pref]) pref++;
    let suff = 0;
    while (suff < n - pref && suff < m - pref && beforeLines[n - 1 - suff] === afterLines[m - 1 - suff]) suff++;

    const midA = beforeLines.slice(pref, n - suff);
    const midB = afterLines.slice(pref, m - suff);
    const out = [];

    for (let i = 0; i < pref; i++) {
      out.push({ type: "ctx", oldNo: i + 1, newNo: i + 1, text: beforeLines[i] });
    }

    if (midA.length === 0 && midB.length === 0) {
      // Sadece ortak satırlar
    } else if (midA.length * midB.length <= 450000) {
      // Tam LCS tablosu
      const aLen = midA.length;
      const bLen = midB.length;
      const dp = new Uint32Array((aLen + 1) * (bLen + 1));
      const stride = bLen + 1;
      for (let i = aLen - 1; i >= 0; i--) {
        const row = i * stride;
        const nextRow = (i + 1) * stride;
        for (let j = bLen - 1; j >= 0; j--) {
          if (midA[i] === midB[j]) dp[row + j] = dp[nextRow + j + 1] + 1;
          else dp[row + j] = dp[nextRow + j] >= dp[row + j + 1] ? dp[nextRow + j] : dp[row + j + 1];
        }
      }
      let i = 0;
      let j = 0;
      while (i < aLen && j < bLen) {
        if (midA[i] === midB[j]) {
          out.push({ type: "ctx", oldNo: pref + i + 1, newNo: pref + j + 1, text: midA[i] });
          i++;
          j++;
        } else if (dp[(i + 1) * stride + j] >= dp[i * stride + j + 1]) {
          out.push({ type: "del", oldNo: pref + i + 1, newNo: null, text: midA[i] });
          i++;
        } else {
          out.push({ type: "add", oldNo: null, newNo: pref + j + 1, text: midB[j] });
          j++;
        }
      }
      while (i < aLen) {
        out.push({ type: "del", oldNo: pref + i + 1, newNo: null, text: midA[i] });
        i++;
      }
      while (j < bLen) {
        out.push({ type: "add", oldNo: null, newNo: pref + j + 1, text: midB[j] });
        j++;
      }
    } else {
      // Çok büyük dosyalar için pencere tabanlı hızlı eşleştirme
      const bMap = new Map();
      for (let j = 0; j < midB.length; j++) {
        const list = bMap.get(midB[j]);
        if (list) list.push(j);
        else bMap.set(midB[j], [j]);
      }
      let i = 0;
      let j = 0;
      while (i < midA.length && j < midB.length) {
        if (midA[i] === midB[j]) {
          out.push({ type: "ctx", oldNo: pref + i + 1, newNo: pref + j + 1, text: midA[i] });
          i++;
          j++;
          continue;
        }
        const hits = bMap.get(midA[i]);
        const nextJ = hits ? hits.find((idx) => idx >= j && idx - j <= 40) : -1;
        if (nextJ >= j) {
          while (j < nextJ) {
            out.push({ type: "add", oldNo: null, newNo: pref + j + 1, text: midB[j] });
            j++;
          }
        } else {
          out.push({ type: "del", oldNo: pref + i + 1, newNo: null, text: midA[i] });
          i++;
        }
      }
      while (i < midA.length) {
        out.push({ type: "del", oldNo: pref + i + 1, newNo: null, text: midA[i] });
        i++;
      }
      while (j < midB.length) {
        out.push({ type: "add", oldNo: null, newNo: pref + j + 1, text: midB[j] });
        j++;
      }
    }

    for (let k = 0; k < suff; k++) {
      const oi = n - suff + k;
      const ni = m - suff + k;
      out.push({ type: "ctx", oldNo: oi + 1, newNo: ni + 1, text: beforeLines[oi] });
    }
    return out;
  }

  function computeUnifiedDiff(before, after, opts) {
    const contextLines = opts?.contextLines ?? 3;
    const bStr = String(before || "");
    const aStr = String(after || "");
    if (bStr === aStr) {
      return { empty: true, add: 0, del: 0, totalLines: aStr ? aStr.split("\n").length : 0, rows: [] };
    }
    const beforeLines = bStr ? bStr.split("\n") : [];
    const afterLines = aStr ? aStr.split("\n") : [];
    const raw = diffLines(beforeLines, afterLines);

    let add = 0;
    let del = 0;
    for (const r of raw) {
      if (r.type === "add") add++;
      else if (r.type === "del") del++;
    }

    // Ardışık del + add bloklarını eşleştirip satır içi karakter vurgusu ekle
    for (let idx = 0; idx < raw.length; ) {
      if (raw[idx].type !== "del") {
        idx++;
        continue;
      }
      const delStart = idx;
      while (idx < raw.length && raw[idx].type === "del") idx++;
      const addStart = idx;
      while (idx < raw.length && raw[idx].type === "add") idx++;
      const pairCount = Math.min(addStart - delStart, idx - addStart);
      for (let p = 0; p < pairCount; p++) {
        const dRow = raw[delStart + p];
        const aRow = raw[addStart + p];
        const inline = splitInlineChanges(dRow.text, aRow.text);
        dRow.parts = inline.oldParts;
        aRow.parts = inline.newParts;
      }
    }

    // Değişmeyen uzun aralıkları katlanabilir "fold" bloklarına çevir
    const keep = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      if (raw[i].type !== "ctx") {
        const lo = Math.max(0, i - contextLines);
        const hi = Math.min(raw.length - 1, i + contextLines);
        for (let k = lo; k <= hi; k++) keep[k] = 1;
      }
    }
    // İlk 3 satırı (<!DOCTYPE>, <html>, <head>) her zaman görünür bırak
    for (let k = 0; k < Math.min(3, raw.length); k++) keep[k] = 1;

    const rows = [];
    for (let i = 0; i < raw.length; ) {
      if (keep[i]) {
        rows.push(raw[i]);
        i++;
      } else {
        const start = i;
        while (i < raw.length && !keep[i]) i++;
        const hidden = raw.slice(start, i);
        if (hidden.length <= 2) {
          rows.push(...hidden);
        } else {
          rows.push({
            type: "fold",
            id: `fold-${start}-${i}`,
            hiddenCount: hidden.length,
            oldStart: hidden[0].oldNo,
            newStart: hidden[0].newNo,
            lines: hidden
          });
        }
      }
    }

    return {
      empty: false,
      add,
      del,
      totalLines: afterLines.length,
      rows
    };
  }

  // Tek HTML dosyasını gerçek mantıksal modüllere (index.html, styles.css, app.js ve bölümler) ayırır
  function extractHtmlModules(before, after) {
    const bStr = String(before || "");
    const aStr = String(after || "");
    const splitParts = (src) => {
      const styles = [];
      const scripts = [];
      const lines = src ? src.split("\n") : [];
      let styleStart = null;
      let scriptStart = null;

      src.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (m, inner, offset) => {
        if (styleStart === null) styleStart = src.slice(0, offset).split("\n").length;
        styles.push(inner.trim());
        return "";
      });
      src.replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (m, inner, offset) => {
        if (scriptStart === null) scriptStart = src.slice(0, offset).split("\n").length;
        scripts.push(inner.trim());
        return "";
      });

      const markup = src
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
        .trim();

      return {
        markup,
        css: styles.join("\n").trim(),
        js: scripts.join("\n").trim(),
        styleStart: styleStart || 1,
        scriptStart: scriptStart || Math.max(1, lines.length),
        totalLines: lines.length
      };
    };

    const countDelta = (oldText, newText) => {
      if (oldText === newText) return { add: 0, del: 0 };
      const A = oldText ? oldText.split("\n") : [];
      const B = newText ? newText.split("\n") : [];
      const map = new Map();
      for (const l of A) map.set(l, (map.get(l) || 0) + 1);
      let add = 0;
      for (const l of B) {
        const n = map.get(l);
        if (n) map.set(l, n - 1);
        else add++;
      }
      let del = 0;
      for (const n of map.values()) del += n;
      return { add, del };
    };

    const bp = splitParts(bStr);
    const ap = splitParts(aStr);
    const modules = [];

    const pushMod = (id, name, oldVal, newVal, startLine, detail) => {
      if (!oldVal && !newVal) return;
      const d = countDelta(oldVal, newVal);
      if (d.add === 0 && d.del === 0 && bStr) return;
      const status = !oldVal && newVal ? "A" : oldVal && !newVal ? "D" : "M";
      const meta = fileMeta(name);
      modules.push({
        id,
        name,
        detail,
        glyph: meta.glyph,
        tone: meta.tone,
        add: d.add,
        del: d.del,
        status,
        startLine: startLine || 1
      });
    };

    pushMod("html", "index.html", bp.markup, ap.markup, 1, "Sayfa iskeleti ve bileşenler");
    pushMod("css", "styles.css", bp.css, ap.css, ap.styleStart, "Stil ve tema değişkenleri");
    pushMod("js", "app.js", bp.js, ap.js, ap.scriptStart, "Etkileşim ve durum mantığı");

    // Eğer hiç değişiklik saptanmadıysa ama after varsa ana dosyayı göster
    if (!modules.length && aStr) {
      const meta = fileMeta("index.html");
      modules.push({
        id: "html",
        name: "index.html",
        detail: "Çalışma kopyası",
        glyph: meta.glyph,
        tone: meta.tone,
        add: 0,
        del: 0,
        status: "M",
        startLine: 1
      });
    }

    return modules;
  }

  // Metin içindeki dosya adlarını ("index.html", "magic-prompt.js #L1-120" gibi) ayrıştırır
  function parseFileBadges(text) {
    const src = String(text || "");
    const re = /\b([a-zA-Z0-9_.-]+\.(?:html?|css|mjs|js|ts|json|md|svg))(?:\s*(#L\d+(?:-\d+)?))?\b/g;
    const parts = [];
    let last = 0;
    let match;
    while ((match = re.exec(src))) {
      if (match.index > last) parts.push({ kind: "text", value: src.slice(last, match.index) });
      parts.push({
        kind: "file",
        name: match[1],
        lines: match[2] || "",
        meta: fileMeta(match[1])
      });
      last = match.index + match[0].length;
    }
    if (last < src.length) parts.push({ kind: "text", value: src.slice(last) });
    return parts.length ? parts : [{ kind: "text", value: src }];
  }

  // Gerçek akış olaylarından ve gelen koddan uydurma olmayan canlı akıl yürütme adımları çıkarır
  function deriveLiveTelemetry({ log = {}, live = "", secs = 0, stage = "wait", label = "", html = "" }) {
    const running = !!log.running;
    const elapsed = running
      ? Math.max(0, Math.floor((Date.now() - (log.start || Date.now())) / 1000))
      : Math.max(0, Math.floor(log.secs || secs || 0));

    const steps = [];
    const seen = new Set();
    const pushStep = (id, verb, text, file, range, state) => {
      if (!id || seen.has(id)) return;
      seen.add(id);
      steps.push({ id, verb, text, file: file || null, range: range || "", state: state || "done" });
    };

    // 1. Sunucudan gelen gerçek activity olayları
    if (Array.isArray(log.activities)) {
      for (const ev of log.activities) {
        if (!ev || !ev.text) continue;
        const key = String(ev.id || ev.text);
        const st = ev.status === "running" && running ? "run" : ev.status === "failed" ? "err" : "done";
        const fileMatch = String(ev.text).match(/\b([a-zA-Z0-9_.-]+\.(?:html?|css|mjs|js|json|md))\b/);
        pushStep(
          "act:" + key,
          st === "run" ? "Sürüyor" : ev.tool === "read" || ev.tool === "grep" ? "İncelendi" : "Adım",
          ev.text,
          fileMatch ? fileMatch[1] : null,
          "",
          st
        );
      }
    }

    // 2. Canlı gelen kod akışındaki gerçek yapı sinyalleri
    const code = String(live || "");
    if (code.length > 40) {
      const totalLines = code.split("\n").length;
      const headEnd = code.search(/<\/head>/i);
      const styleStart = code.search(/<style\b/i);
      const styleEnd = code.search(/<\/style>/i);
      const bodyStart = code.search(/<body\b/i);
      const scriptStart = code.search(/<script\b/i);

      if (/<(!doctype|html|head|title)/i.test(code)) {
        const endLine = headEnd > 0 ? code.slice(0, headEnd).split("\n").length : Math.min(totalLines, 24);
        pushStep("stream:head", "Hazırlandı", "Belge başlığı ve temel iskelet", "index.html", `#L1-${endLine}`, headEnd > 0 ? "done" : "run");
      }
      if (styleStart >= 0) {
        const sLine = code.slice(0, styleStart).split("\n").length;
        const eLine = styleEnd > styleStart ? code.slice(0, styleEnd).split("\n").length : totalLines;
        pushStep("stream:css", styleEnd > styleStart ? "Uygulandı" : "Yazılıyor", "Tema tokenları ve responsive stiller", "styles.css", `#L${sLine}-${eLine}`, styleEnd > styleStart ? "done" : "run");
      }
      if (bodyStart >= 0) {
        const bLine = code.slice(0, bodyStart).split("\n").length;
        const bEnd = scriptStart > bodyStart ? code.slice(0, scriptStart).split("\n").length : totalLines;
        pushStep("stream:body", scriptStart > bodyStart ? "Oluşturuldu" : "Yazılıyor", "Arayüz bileşenleri ve ekran yerleşimi", "index.html", `#L${bLine}-${bEnd}`, scriptStart > bodyStart ? "done" : "run");
      }
      if (scriptStart >= 0) {
        const jLine = code.slice(0, scriptStart).split("\n").length;
        const hasClose = /<\/script>/i.test(code.slice(scriptStart));
        pushStep("stream:js", hasClose ? "Tamamlandı" : "Yazılıyor", "Etkileşim, durum ve veri mantığı", "app.js", `#L${jLine}-${totalLines}`, hasClose ? "done" : "run");
      }
    }

    // 3. Kural & doğrulama kontrolleri (yalnız gerçek ölçümlerden)
    const checks = [];
    if (log.verification && Array.isArray(log.verification.checks)) {
      for (const c of log.verification.checks) {
        checks.push({
          id: c.id || c.label,
          label: c.label,
          status: c.status === "passed" ? "passed" : c.status === "failed" ? "failed" : "neutral",
          detail: c.detail || ""
        });
      }
    }
    if (!running && log.out) {
      if (log.res?.jsErr?.length) {
        checks.push({ id: "js-err", label: "Betik denetimi", status: "failed", detail: `${log.res.jsErr.length} uyarı` });
      } else if (html) {
        checks.push({ id: "js-ok", label: "HTML & betik sözdizimi", status: "passed", detail: "temiz" });
      }
      if (html && /@media\s*\(/i.test(html)) {
        checks.push({ id: "resp", label: "Duyarlı (responsive) düzen", status: "passed", detail: "mobil + masaüstü" });
      }
      if (html && /(aria-label|role=)/i.test(html)) {
        checks.push({ id: "a11y", label: "Erişilebilirlik etiketleri", status: "passed", detail: "aria/role" });
      }
      if (log.commit?.sha) {
        checks.push({ id: "git", label: "Dal kaydı (" + (log.commit.branch || "dal") + ")", status: "passed", detail: String(log.commit.sha).slice(0, 7) });
      }
    }

    const activeHeader = running
      ? (label || (stage === "saving" ? "Dala kaydediliyor" : stage === "processing" ? "Önizleme doğrulanıyor" : stage === "output" ? "Kod üretiliyor" : "Bağlam inceleniyor"))
      : (log.stopped ? "Durduruldu" : log.error ? "Tamamlanamadı" : `${formatDuration(elapsed)} çalıştı`);

    return {
      running,
      elapsed,
      durationLabel: formatDuration(elapsed),
      activeHeader,
      steps: steps.slice(-8),
      checks: checks.slice(0, 6)
    };
  }

  function createFlowComponents({ React, html, Icon }) {
    const { useState, useMemo, useRef } = React;

    // Antigravity 2x2 canlı çalışma matrisi (sol menü, üst çubuk ve Working satırı)
    function MatrixDots({ size = "md", label = "" }) {
      return html`<span class=${"ag-matrix-dots s-" + size} aria-hidden=${label ? undefined : "true"} role=${label ? "img" : undefined} aria-label=${label || undefined}><i></i><i></i><i></i><i></i></span>`;
    }

    // Dosya türü ikonlu safir/altın/mavi rozet (</> index.html, {} styles.css, JS app.js)
    function FileBadge({ name, lines = "", onClick }) {
      const meta = fileMeta(name);
      const Tag = onClick ? "button" : "span";
      return html`<${Tag} type=${onClick ? "button" : undefined} class=${"ag-file-badge tone-" + meta.tone + (onClick ? " clickable" : "")} onClick=${onClick}>
        <i class="ag-fb-glyph" aria-hidden="true">${meta.glyph}</i>
        <span class="ag-fb-name">${name}</span>
        ${lines && html`<span class="ag-fb-lines">${lines}</span>`}
      <//>`;
    }

    // Antigravity canlı akıl yürütme akışı (çalışırken açık + "Çalışıyor" shimmer, bitince "16sn çalıştı >" satırına katlanır)
    function AntigravityReasoningFlow({ log, live, secs, stage, label, htmlSource, isOpen, onToggle, flowId, statusText, state, children }) {
      const [liveExpanded, setLiveExpanded] = useState(true);
      const telemetry = useMemo(
        () => deriveLiveTelemetry({ log, live, secs, stage, label, html: htmlSource }),
        [log, live, secs, stage, label, htmlSource]
      );

      if (telemetry.running) {
        return html`<div class="ag-flow-live" data-work-state="running">
          <button type="button" class="ag-flow-head" aria-expanded=${liveExpanded} onClick=${() => setLiveExpanded((v) => !v)}>
            <span class="ag-flow-title">${telemetry.activeHeader}</span>
            <time class="ag-flow-time">${telemetry.durationLabel}</time>
            <${Icon} n=${liveExpanded ? "chevDown" : "chevRight"} s=${14}/>
          </button>
          ${liveExpanded && telemetry.steps.length > 0 && html`<ul class="ag-flow-steps" aria-label="Canlı çalışma adımları">
            ${telemetry.steps.map((step) => html`<li key=${step.id} class=${"ag-flow-step st-" + step.state}>
              <span class="ag-flow-verb">${step.verb}</span>
              ${step.file ? html`<${FileBadge} name=${step.file} lines=${step.range}/>` : null}
              <span class="ag-flow-desc">${step.text}</span>
            </li>`)}
          </ul>`}
          <div class="ag-working-line" role="status" aria-live="polite">
            <${MatrixDots} size="sm"/>
            <span class="ag-working-shimmer">Çalışıyor</span>
            ${live && html`<span class="ag-working-kb">${(new Blob([live]).size / 1024).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} KB</span>`}
            <button type="button" class="ag-flow-detail-link" aria-expanded=${isOpen} aria-controls=${flowId} onClick=${onToggle}>
              ${isOpen ? "Ayrıntıyı gizle" : "Ayrıntılar"}
            </button>
          </div>
          ${children}
        </div>`;
      }

      // Tamamlandığında tek sakin Antigravity satırına katlanır ("16sn çalıştı >") + doğrulama şeridi
      const iconName = log.stopped ? "stop" : state === "failed" || log.outcome === "needs_attention" ? "alert" : log.asked ? "help" : "check";
      return html`<div class="ag-flow-done" data-work-state=${state}>
        <button type="button" class="cc-rbtn cc-sum ag-worked-toggle" aria-expanded=${isOpen} aria-controls=${flowId} onClick=${onToggle}>
          <span class=${"ag-worked-ic st-" + state}><${Icon} n=${iconName} s=${13}/></span>
          <span class="ag-worked-label">${telemetry.durationLabel} çalıştı</span>
          ${statusText && html`<span class="ag-worked-sep" aria-hidden="true">·</span><span class="ag-worked-status">${statusText}</span>`}
          <${Icon} n=${isOpen ? "chevDown" : "chevRight"} s=${14}/>
        </button>
        ${telemetry.checks.length > 0 && html`<div class="ag-verify-strip" aria-label="Doğrulama sonuçları">
          ${telemetry.checks.map((c) => html`<span key=${c.id} class=${"ag-verify-pill st-" + c.status} title=${c.detail || c.label}>
            <${Icon} n=${c.status === "failed" ? "alert" : "check"} s=${12}/>
            <span>${c.label}</span>
            ${c.detail && html`<em>${c.detail}</em>`}
          </span>`)}
        </div>`}
        ${children}
      </div>`;
    }

    // Antigravity teslimat kartı + "N bölüm değişti +801 -213 > [İncele]" çubuğu
    function AntigravityOutcomeBar({ out, log, title, branch, beforeHtml, afterHtml, isLatest, onPreview, onDesign, onCode, onReview, onSave }) {
      const modules = useMemo(
        () => (afterHtml ? extractHtmlModules(beforeHtml || "", afterHtml) : []),
        [beforeHtml, afterHtml]
      );
      const add = Number.isFinite(out?.add) ? out.add : modules.reduce((s, m) => s + m.add, 0);
      const del = Number.isFinite(out?.del) ? out.del : modules.reduce((s, m) => s + m.del, 0);
      const changedCount = Math.max(1, modules.length);
      const commit = log?.commit;
      const cardTitle = commit?.branch
        ? `${title || "Çalışma"} · ${commit.branch}`
        : (title || (out?.first ? "Uygulama hazır" : "Çalışma güncellendi"));
      const cardDesc = [
        out?.first ? "İlk çalışan sürüm üretildi ve önizlemeye alındı" : "Değişiklikler doğrulandı ve canlı önizleme güncellendi",
        out?.kb ? `${out.kb} KB` : null,
        commit?.sha ? `commit ${String(commit.sha).slice(0, 7)}` : branch ? `dal: ${branch}` : null
      ].filter(Boolean).join(" · ");

      return html`<div class="ag-outcome-wrap studio-result" aria-label="Çalışma sonucu">
        <div class="ag-outcome-card">
          <div class="ag-outcome-head">
            <span class="ag-outcome-ic" aria-hidden="true"><${Icon} n=${commit?.branch || branch ? "branch" : "sparkles"} s=${15}/></span>
            <b class="ag-outcome-title">${cardTitle}</b>
          </div>
          <p class="ag-outcome-desc">${cardDesc}</p>
          ${isLatest && html`<div class="ag-outcome-acts studio-result-actions" role="group" aria-label="Çıktıyı aç">
            <button type="button" class="ag-outcome-open" onClick=${onPreview}>Aç · Önizle</button>
            <button type="button" class="ag-outcome-sec" onClick=${onDesign}>Tasarım</button>
            <button type="button" class="ag-outcome-sec" onClick=${onCode}>Kod</button>
            ${onSave && html`<button type="button" class="ag-outcome-sec" onClick=${onSave}>Kaydet</button>`}
          </div>`}
        </div>
        ${isLatest && html`<div class="ag-diff-bar" role="region" aria-label="Değişiklik özeti">
          <button type="button" class="ag-diff-summary-btn" onClick=${onReview}>
            <span class="ag-diff-count">${changedCount} ${changedCount === 1 ? "dosya" : "bölüm"} değişti</span>
            <span class="ag-stat-add">+${add}</span>
            <span class="ag-stat-del">-${del}</span>
            <${Icon} n="chevRight" s=${13}/>
          </button>
          <button type="button" class="ag-diff-review-btn" onClick=${onReview}>
            <${Icon} n="studioDiff" s=${14}/>
            <span>İncele</span>
          </button>
        </div>`}
      </div>`;
    }

    // IMG_1298 düzeyinde satır numaralı, katlanabilir, satır içi karakter vurgulu Review / Diff görünümü
    function AntigravityReviewView({ before, after, title, branch, compact = false, onCommit, onCopy, onPreview, saving = false }) {
      const [expandedFolds, setExpandedFolds] = useState({});
      const [activeMod, setActiveMod] = useState("all");
      const [query, setQuery] = useState("");
      const codeScrollRef = useRef(null);

      const diff = useMemo(() => computeUnifiedDiff(before || "", after || "", { contextLines: compact ? 2 : 3 }), [before, after, compact]);
      const modules = useMemo(() => extractHtmlModules(before || "", after || ""), [before, after]);

      if (diff.empty) {
        return html`<div class="ag-review-empty">
          <${Icon} n="checkCircle" s=${22}/>
          <b>Değişiklik yok</b>
          <p>Çalışma kopyası önceki sürümle birebir aynı.</p>
        </div>`;
      }

      const jumpToModule = (mod) => {
        setActiveMod(mod.id);
        const host = codeScrollRef.current;
        if (!host) return;
        const target = host.querySelector(`[data-new-line="${mod.startLine}"]`) ||
          [...host.querySelectorAll("[data-new-line]")].find((el) => Number(el.dataset.newLine) >= mod.startLine);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
      };

      const renderLine = (row, idx) => {
        if (query && !row.text.toLowerCase().includes(query.toLowerCase())) return null;
        return html`<div key=${row.type + "-" + (row.oldNo || "") + "-" + (row.newNo || "") + "-" + idx}
          class=${"ag-diff-row t-" + row.type}
          data-new-line=${row.newNo || undefined}>
          <span class="ag-diff-ln old" aria-hidden="true">${row.oldNo ?? ""}</span>
          <span class="ag-diff-ln new" aria-hidden="true">${row.newNo ?? ""}</span>
          <span class="ag-diff-sign" aria-hidden="true">${row.type === "add" ? "+" : row.type === "del" ? "−" : " "}</span>
          <code class="ag-diff-code">${row.parts
            ? row.parts.map((p, k) => p.changed
              ? html`<mark key=${k} class=${row.type === "add" ? "ag-diff-add-mark" : "ag-diff-del-mark"}>${p.text}</mark>`
              : html`<span key=${k}>${p.text}</span>`)
            : row.text}</code>
        </div>`;
      };

      return html`<section class=${"ag-review-root" + (compact ? " compact" : "")} aria-label="Değişiklik inceleme">
        <header class="ag-review-top">
          <div class="ag-review-title-wrap">
            <strong class="ag-review-heading">İncele</strong>
            <span class="ag-review-pill">${branch ? branch : "Kaydedilmemiş"}</span>
            <span class="ag-review-totals">
              <span class="ag-stat-add">+${diff.add}</span>
              <span class="ag-stat-del">-${diff.del}</span>
            </span>
          </div>
          <div class="ag-review-acts">
            <label class="ag-review-search">
              <${Icon} n="search" s=${13}/>
              <input type="search" aria-label="Değişikliklerde ara" placeholder="Satır ara…" value=${query} onInput=${(e) => setQuery(e.target.value)}/>
            </label>
            ${onCopy && html`<button type="button" class="ag-review-ib" aria-label="Güncel kodu kopyala" title="Güncel kodu kopyala" onClick=${onCopy}><${Icon} n="copy" s=${14}/></button>`}
            ${onPreview && html`<button type="button" class="ag-review-ib" aria-label="Önizlemeye dön" title="Önizlemeye dön" onClick=${onPreview}><${Icon} n="studioPreview" s=${14}/></button>`}
            ${onCommit && html`<button type="button" class="ag-review-commit" disabled=${saving} onClick=${onCommit}>
              ${saving ? "Kaydediliyor…" : (branch ? "Commit" : "Kaydet")}
            </button>`}
          </div>
        </header>

        <div class="ag-review-body">
          <div class="ag-review-code" ref=${codeScrollRef} role="region" aria-label="Satır içi kod farkları" tabindex="0">
            <div class="ag-review-filebar">
              <${FileBadge} name=${"index.html"}/>
              <span class="ag-review-proj">${title || "Çalışma kopyası"}</span>
              <span class="ag-review-file-stats"><em class="ag-stat-add">+${diff.add}</em> <em class="ag-stat-del">-${diff.del}</em></span>
            </div>
            <div class="ag-diff-lines">
              ${diff.rows.map((row, idx) => {
                if (row.type === "fold") {
                  if (expandedFolds[row.id] || query) {
                    return row.lines.map((sub, si) => renderLine(sub, idx * 1000 + si));
                  }
                  return html`<button key=${row.id} type="button" class="ag-diff-fold" onClick=${() => setExpandedFolds((prev) => ({ ...prev, [row.id]: true }))}>
                    <span>+${row.hiddenCount} satır daha</span>
                    <em>Göster</em>
                  </button>`;
                }
                return renderLine(row, idx);
              })}
            </div>
          </div>

          <aside class="ag-review-side" aria-label="Değişen bölümler">
            <div class="ag-review-side-head">
              <span>Değişiklikler</span>
              <b>${modules.length}</b>
            </div>
            <ul class="ag-review-mod-list">
              ${modules.map((mod) => html`<li key=${mod.id}>
                <button type="button" class=${"ag-review-mod" + (activeMod === mod.id ? " on" : "")} onClick=${() => jumpToModule(mod)}>
                  <i class=${"ag-fb-glyph tone-" + mod.tone} aria-hidden="true">${mod.glyph}</i>
                  <span class="ag-review-mod-meta">
                    <b>${mod.name}</b>
                    <small>${mod.detail}</small>
                  </span>
                  <span class="ag-review-mod-stat">
                    ${mod.add > 0 && html`<em class="ag-stat-add">+${mod.add}</em>`}
                    ${mod.del > 0 && html`<em class="ag-stat-del">-${mod.del}</em>`}
                    <strong class=${"ag-mod-flag st-" + mod.status} title=${mod.status === "A" ? "Yeni" : mod.status === "D" ? "Silindi" : "Değişti"}>${mod.status}</strong>
                  </span>
                </button>
              </li>`)}
            </ul>
          </aside>
        </div>
      </section>`;
    }

    return {
      MatrixDots,
      FileBadge,
      AntigravityReasoningFlow,
      AntigravityOutcomeBar,
      AntigravityReviewView
    };
  }

  root.GitmappAntigravityFlow = Object.assign(createFlowComponents, {
    fileMeta,
    formatDuration,
    splitInlineChanges,
    computeUnifiedDiff,
    extractHtmlModules,
    parseFileBadges,
    deriveLiveTelemetry
  });
})(typeof window !== "undefined" ? window : globalThis);
