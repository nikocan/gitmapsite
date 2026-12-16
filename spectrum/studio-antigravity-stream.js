// Gitmapp v9.5.0 — Antigravity Stüdyo Akışı, Teknik Kapanış Raporu, Bağlamsal Hayalet İstem ve Satır İçi Editörlük.
// Dış bağımlılık yok; React + htm ile tarayıcıda doğrudan ve Node VM birim testlerinde çalışır.
(function (global) {
  "use strict";

  const STAGE_DEFS = Object.freeze([
    { id: "anlama", title: "Anlama ve Kapsam", icon: "compass" },
    { id: "plan", title: "Planlama ve Tasarım", icon: "layers" },
    { id: "gelistirme", title: "Geliştirme ve Düzenlemeler", icon: "code" },
    { id: "dogrulama", title: "Doğrulama ve Kontroller", icon: "shield" },
    { id: "dal", title: "Dal, Commit ve PR", icon: "branch" }
  ]);

  function fmtSecs(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    if (!s) return "<1 sn";
    if (s < 60) return s + " sn";
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return rem ? `${m} dk ${rem} sn` : `${m} dk`;
  }

  function trimCopy(text, max = 160) {
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return "";
    return clean.length > max ? clean.slice(0, max - 1).trimEnd() + "…" : clean;
  }

  function shortSha(sha) {
    const s = String(sha || "").trim();
    return /^[a-f0-9]{7,40}$/i.test(s) ? s.slice(0, 7) : "";
  }

  function sanitizeVisibleText(text) {
    // PR #448 kuralı: ham LLM model adlarını kullanıcı akışında sızdırma
    return String(text || "")
      .replace(/\b(?:gpt-[\d.]+(?:-sol|-mini|-nano)?|claude-[a-z0-9.-]+|gemini-[\d.]+-[a-z0-9.-]+|openai\/[a-z0-9.-]+)\b/gi, "Gitmapp motoru")
      .trim();
  }

  function inferActiveStageIndex(log) {
    if (!log) return 0;
    const events = Array.isArray(log.events) ? log.events : [];
    const seen = (k) => events.includes(k);
    const acts = Array.isArray(log.activities) ? log.activities : [];
    const active = acts.reduce((acc, a) => (a && a.status === "running" ? a : acc), null);
    const phase = String(log.phase || "").toLowerCase();

    if (log.commit?.pending || seen("saving") || active?.tool === "git") return 4;
    if (
      /verify|audit|review|check|test|doğrula/.test(phase) ||
      active?.tool === "validation" ||
      log.verification?.status === "running"
    ) {
      return 3;
    }
    if (
      log.res?.tail ||
      seen("receiving") ||
      seen("structure") ||
      seen("styles") ||
      seen("scripts") ||
      seen("processing") ||
      seen("preview") ||
      active?.tool === "generation" ||
      /stream|code|patch|build|edit|yaz/.test(phase)
    ) {
      return 2;
    }
    if (
      log.req?.plan ||
      log.kind === "plan" ||
      log.kind === "agent" ||
      /plan/.test(phase) ||
      active?.id?.endsWith("orchestrator-plan") ||
      log.todoProgress
    ) {
      return 1;
    }
    return 0;
  }

  function activityStageIndex(act) {
    const id = String(act?.id || "").toLowerCase();
    const tool = String(act?.tool || "").toLowerCase();
    const text = String(act?.text || "").toLowerCase();
    if (tool === "git" || tool === "save" || tool === "github" || /dal|commit|pr\s*#|kayded/.test(text)) return 4;
    if (tool === "validation" || tool === "checks" || tool === "check" || id.includes("repair") || /kontrol|doğrula|denet/.test(text)) return 3;
    if (tool === "generation" || tool === "edit" || tool === "write" || tool === "code" || /kod|stil|bölüm|önizleme|yama/.test(text)) return 2;
    if (id.includes("plan") || tool === "design" || /plan|tasarım|düzen/.test(text)) return 1;
    return 0;
  }

  function buildStageDetails(idx, log, opts = {}) {
    const details = [];
    const req = log?.req || {};
    const res = log?.res || {};
    const ws = log?.workspace || {};
    const brInfo = opts.brInfo || null;
    const currentQa = opts.currentQa || null;

    if (idx === 0) {
      if (log?.task || req.text) details.push({ label: "İstek", value: trimCopy(log.task || req.text, 140) });
      if (log?.scope?.page || log?.scope?.section) {
        details.push({
          label: "Odak",
          value: [log.scope.page, log.scope.section].filter(Boolean).join(" › "),
          code: true
        });
      }
      if (ws.repo || ws.title) {
        details.push({ label: "Ortam", value: ws.repo ? `GitHub · ${ws.repo}` : ws.title, code: !!ws.repo });
      }
      if (req.skills?.length) {
        details.push({ label: "Beceri", value: `${req.skills.length} alan becerisi bağlandı` });
      }
    } else if (idx === 1) {
      if (req.plan) details.push({ label: "Plan", value: trimCopy(req.plan, 180) });
      if (req.design || res.skillFocus?.module) {
        details.push({ label: "Tasarım", value: [req.design, res.skillFocus?.module].filter(Boolean).join(" · ") });
      }
      if (log?.todoProgress) {
        details.push({ label: "Adım", value: `${log.todoProgress.done}/${log.todoProgress.total} tamamlandı`, code: true });
      }
      if (!details.length) {
        details.push({ label: "Akış", value: log?.kind === "update" ? "Mevcut yapı korunarak güncelleme planlandı" : "Ekran ve bileşen hiyerarşisi belirlendi" });
      }
    } else if (idx === 2) {
      const out = log?.out;
      if (out) {
        const diffCopy = out.first ? `İlk oluşturma · ${out.kb} KB` : `+${out.add || 0} / −${out.del || 0} satır · ${out.kb} KB`;
        details.push({ label: "Değişiklik", value: diffCopy, code: true });
      } else if (log?.kb) {
        details.push({ label: "Çıktı", value: `${log.kb} KB`, code: true });
      }
      if (Number.isInteger(res.patched) && res.patched > 0) {
        details.push({ label: "Yama", value: `${res.patched} hedefli yama uygulandı` });
      }
      if (Number.isInteger(res.fixed) && res.fixed > 0) {
        details.push({ label: "Otomatik onarım", value: `${res.fixed} söz dizimi düzeltmesi` });
      }
      const evs = Array.isArray(log?.events) ? log.events.filter((e) => ["structure", "styles", "scripts", "preview"].includes(e)) : [];
      if (evs.length && !out) {
        const names = { structure: "İskelet", styles: "Stil", scripts: "Etkileşim", preview: "Önizleme" };
        details.push({ label: "Katman", value: evs.map((k) => names[k] || k).join(" → ") });
      }
    } else if (idx === 3) {
      const v = log?.verification;
      if (v?.checks?.length) {
        for (const ch of v.checks.slice(0, 4)) {
          const stText = ch.status === "passed" ? "geçti" : ch.status === "failed" ? "sorun bulundu" : "bekliyor";
          details.push({ label: ch.label || ch.id, value: stText, status: ch.status });
        }
      } else if (v?.note) {
        details.push({ label: "Kontrol", value: trimCopy(v.note, 140), status: v.status });
      }
      if (log?.previewAudit) {
        details.push({
          label: "Önizleme ölçümü",
          value: `${log.previewAudit.w}×${log.previewAudit.h}px · ${log.previewAudit.before} → ${log.previewAudit.after} bulgu`,
          status: log.previewAudit.after === 0 ? "passed" : "not_run"
        });
      }
      if (currentQa?.settled) {
        const probs = (currentQa.errors?.length || 0) + (currentQa.issues?.length || 0);
        details.push({
          label: "Canlı denetim",
          value: probs ? `${probs} bulgu (${currentQa.w}×${currentQa.h}px)` : `Sorun yok (${currentQa.w}×${currentQa.h}px)`,
          status: probs ? "failed" : "passed"
        });
      }
      if (!details.length && !log?.running) {
        details.push({ label: "Durum", value: "Sözdizimi ve belge bütünlüğü doğrulandı", status: "passed" });
      }
    } else if (idx === 4) {
      const c = log?.commit;
      const pr = brInfo?.pr;
      const branch = c?.branch || ws.branch || "";
      if (branch) details.push({ label: "Dal", value: branch, code: true });
      if (shortSha(c?.sha)) details.push({ label: "Commit", value: shortSha(c.sha), code: true });
      if (c?.msg) details.push({ label: "Mesaj", value: trimCopy(c.msg, 120) });
      if (c?.reviewBranch) details.push({ label: "İnceleme dalı", value: c.reviewBranch, code: true });
      if (c?.err && !c?.skip) details.push({ label: "Uyarı", value: trimCopy(c.err, 120), status: "failed" });
      if (pr?.number) {
        const stLabel = pr.state === "merged" ? "Birleştirildi" : pr.state === "open" ? "Açık" : "Kapalı";
        details.push({ label: "Pull Request", value: `PR #${pr.number} · ${stLabel}`, code: true, href: pr.url || "" });
      }
    }

    return details.map((d) => ({
      ...d,
      label: sanitizeVisibleText(d.label),
      value: sanitizeVisibleText(d.value)
    }));
  }

  function stageSummaryLine(idx, status, log, opts, details) {
    if (status === "active") {
      return sanitizeVisibleText(opts.progressText || {
        0: "İstek ve kapsam çözümleniyor…",
        1: "Bölümler ve görsel hiyerarşi planlanıyor…",
        2: log?.kind === "update" ? "Hedeflenen düzenlemeler koda işleniyor…" : "Arayüz ve etkileşim kodu yazılıyor…",
        3: "Yapı, sözdizimi ve görünüm doğrulanıyor…",
        4: "Değişiklikler dala ve PR'a kaydediliyor…"
      }[idx]);
    }
    if (status === "failed") return details.find((d) => d.status === "failed")?.value || "Bu aşamada dikkat gerektiren durum oluştu";
    if (status === "stopped") return "Kullanıcı isteğiyle durduruldu";
    if (status === "waiting") return "Yanıt veya bağlantı kontrolü bekleniyor";
    if (details.length) return `${details[0].label}: ${details[0].value}`;
    return {
      0: "İstek ve çalışma ortamı hazırlandı",
      1: "Plan ve tasarım kararları oluşturuldu",
      2: "Kod ve önizleme güncellendi",
      3: "Kontroller tamamlandı",
      4: "Dal kaydı güncellendi"
    }[idx];
  }

  /**
   * Antigravity tarzı sıralı çalışma aşamaları üretir.
   * ÖNEMLİ: "Yayına al" kesinlikle bu çalışma aşamalarının içinde değildir; kapanış raporunun en sonundadır.
   */
  function buildStudioStageStack(log, opts = {}) {
    if (!log) return { stages: [], activeIndex: -1, completedCount: 0, totalCount: 0, elapsedLabel: "" };
    const failed = !!(log.error || log.rejected || log.verification?.status === "failed" || log.commit?.err);
    const stopped = !!log.stopped;
    const pending = !!log.pending;
    const running = !!log.running;
    const acts = Array.isArray(log.activities) ? log.activities.filter(Boolean) : [];
    const activeIdx = running ? inferActiveStageIndex(log) : -1;

    const hasBranch = !!(
      (log.commit && !log.commit.skip) ||
      log.workspace?.branch ||
      opts.brInfo?.pr ||
      opts.hasGitContext
    );
    const hasVerification = !!(
      log.verification ||
      log.previewAudit ||
      opts.currentQa?.settled ||
      log.out
    );

    let maxDoneIdx = 2;
    if (hasBranch) maxDoneIdx = 4;
    else if (hasVerification) maxDoneIdx = 3;
    else if (log.kind === "plan" || log.asked) maxDoneIdx = 1;
    else if (log.kind === "chat") maxDoneIdx = 0;

    if (failed && !running) {
      maxDoneIdx = Math.max(maxDoneIdx, inferActiveStageIndex(log));
    }

    const stages = [];
    for (let i = 0; i < STAGE_DEFS.length; i++) {
      const def = STAGE_DEFS[i];
      if (running) {
        if (i > activeIdx) continue;
      } else {
        if (i > maxDoneIdx) continue;
        if (i === 4 && !hasBranch) continue;
        if (i === 3 && !hasVerification) continue;
        if (i === 1 && !log.req?.plan && log.kind === "chat" && !acts.some((a) => activityStageIndex(a) === 1)) continue;
      }

      let status = "done";
      if (running) {
        status = i === activeIdx ? "active" : "done";
      } else if (stopped && i === maxDoneIdx) {
        status = "stopped";
      } else if (pending && i === maxDoneIdx) {
        status = "waiting";
      } else if (failed && (i === maxDoneIdx || (i === 3 && log.verification?.status === "failed") || (i === 4 && log.commit?.err))) {
        status = "failed";
      }

      const details = buildStageDetails(i, log, opts);
      const stageActs = acts.filter((a) => activityStageIndex(a) === i).map((a) => ({
        ...a,
        text: sanitizeVisibleText(a.text || ""),
        detail: a.detail ? sanitizeVisibleText(a.detail) : ""
      }));

      stages.push({
        id: def.id,
        index: i,
        title: def.title,
        icon: def.icon,
        status,
        active: status === "active",
        summary: stageSummaryLine(i, status, log, opts, details),
        details,
        activities: stageActs
      });
    }

    const completedCount = stages.filter((s) => s.status === "done").length;
    return {
      stages,
      activeIndex: activeIdx,
      completedCount,
      totalCount: stages.length,
      elapsedLabel: fmtSecs(log.secs || 0)
    };
  }

  function extractReportRecommendations(text) {
    const lines = String(text || "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const out = [];
    for (const line of lines) {
      const m = /^Sıradaki:\s*(.+)$/i.exec(line);
      if (m) {
        const clean = m[1].trim();
        out.push({
          id: "rec-report-next",
          icon: "arrowRight",
          label: trimCopy(clean, 72),
          prompt: clean.replace(/\s*(mı|mi|mu|mü)\?$/i, "").trim(),
          source: "rapor"
        });
      }
    }
    return out;
  }

  function buildClosingReportModel({
    msg,
    st = {},
    brInfo = null,
    currentQa = null,
    versions = [],
    nextList = [],
    busy = false,
    isLatestOutput = false
  } = {}) {
    const log = msg?.log;
    if (!msg || !log || log.running || msg.err || log.kind === "research") return null;

    const out = log.out || null;
    const res = log.res || {};
    const gc = st?.gitContext || null;
    const c = log.commit && !log.commit.skip ? log.commit : null;
    const branch = c?.branch || gc?.name || log.workspace?.branch || "";
    const base = gc?.base || (branch && branch !== "main" ? "main" : "");
    const commitSha = shortSha(c?.sha || gc?.head || "");
    const pr = brInfo?.pr || null;

    const hasOut = Boolean(out || res.patched || log.kb || (isLatestOutput && st?.html));
    const hasGit = Boolean(branch || commitSha || pr || st?.appId);
    if (!hasOut && !log.verification && !hasGit) return null;

    const checks = [];
    if (Array.isArray(log.verification?.checks) && log.verification.checks.length) {
      for (const ch of log.verification.checks.slice(0, 4)) {
        checks.push({
          id: ch.id || ch.label,
          label: sanitizeVisibleText(ch.label || ch.id),
          status: ch.status || "not_run",
          detail: ch.detail ? sanitizeVisibleText(ch.detail) : ""
        });
      }
    }
    if (currentQa?.settled && isLatestOutput) {
      const qaErr = currentQa.errors?.length || 0;
      const qaWarn = currentQa.issues?.length || 0;
      checks.push({
        id: "live-qa",
        label: `Önizleme denetimi (${currentQa.w}×${currentQa.h}px)`,
        status: qaErr > 0 ? "failed" : qaWarn > 0 ? "warn" : "passed",
        detail: qaErr ? `${qaErr} çalışma hatası` : qaWarn ? `${qaWarn} görsel uyarı` : "Hata yok"
      });
    }

    const reportRecs = extractReportRecommendations(msg.content);
    const mergedRecs = [...reportRecs];
    if (currentQa?.settled && isLatestOutput && ((currentQa.errors?.length || 0) + (currentQa.issues?.length || 0) > 0)) {
      mergedRecs.push({
        id: "rec-qa-fix",
        icon: "shield",
        label: "Önizleme bulgularını otomatik düzelt",
        prompt: "Önizleme denetimindeki tüm uyarı ve hataları tasarım bütünlüğünü koruyarak düzelt.",
        action: "qa-fix",
        source: "denetim"
      });
    }
    if (gc && !pr && brInfo?.ahead > 0) {
      mergedRecs.push({
        id: "rec-open-pr",
        icon: "branch",
        label: `“${branch}” için PR aç (${brInfo.ahead} commit)`,
        prompt: "",
        action: "open-pr",
        source: "git"
      });
    }
    if (Array.isArray(nextList)) {
      for (const item of nextList) {
        if (!item?.p && !item?.l) continue;
        if (mergedRecs.some((r) => r.label === item.l || r.prompt === item.p)) continue;
        mergedRecs.push({
          id: "rec-" + (item.l || mergedRecs.length),
          icon: item.ic || "sparkles",
          label: item.l,
          prompt: item.p,
          action: item.act || "fill",
          source: item.src || "öneri"
        });
      }
    }

    const isMerged = Boolean(pr?.state === "merged" || (!pr && gc && brInfo && brInfo.ahead === 0 && !c?.err));
    const needsMerge = Boolean(
      gc &&
      branch &&
      base &&
      branch !== base &&
      !isMerged &&
      (brInfo?.ahead > 0 || pr?.state === "open")
    );
    const publishVisible = Boolean(isLatestOutput && !busy && !log.stopped && !log.rejected && st?.html);

    const readiness = [
      {
        id: "preview",
        label: st?.html ? "Önizleme ve kod hazır" : "Önizleme bekleniyor",
        ok: Boolean(st?.html)
      },
      {
        id: "checks",
        label: checks.some((ch) => ch.status === "failed")
          ? "Doğrulamada düzeltilecek bulgu var"
          : checks.length
            ? "Kontroller tamamlandı"
            : "Yerel yapı doğrulandı",
        ok: !checks.some((ch) => ch.status === "failed")
      },
      {
        id: "git",
        label: needsMerge
          ? `Dal incelemesi: ${branch} → ${base}`
          : pr?.state === "merged"
            ? `PR #${pr.number} ${base} dalına birleştirildi`
            : st?.appId
              ? "Proje kaydı güncel"
              : "Yayına alırken otomatik kaydedilir",
        ok: !needsMerge
      }
    ];

    return {
      elapsedLabel: fmtSecs(log.secs || 0),
      changeStats: {
        add: Number(out?.add) || 0,
        del: Number(out?.del) || 0,
        kb: out?.kb || log.kb || (st?.html ? (String(st.html).length / 1024).toFixed(1) : ""),
        patched: Number(res.patched) || 0,
        first: Boolean(out?.first),
        hasDiff: Boolean(Array.isArray(versions) && versions.length > 0)
      },
      checks,
      git: {
        visible: hasGit,
        source: c?.source || gc?.source || "gitmapp",
        repo: gc?.repo || log.workspace?.repo || "",
        branch,
        base,
        ahead: Number(brInfo?.ahead) || 0,
        behind: Number(brInfo?.behind) || 0,
        commitSha,
        commitMsg: trimCopy(c?.msg || "", 90),
        commitState: c?.err ? "error" : c?.review ? "review" : c?.pending ? "pending" : commitSha ? "saved" : "none",
        commitErr: c?.err ? trimCopy(c.err, 120) : "",
        prNumber: pr?.number || null,
        prState: pr?.state || "",
        prUrl: pr?.url || "",
        prTitle: pr?.title || (branch ? `${st?.title || "Gitmapp"} · ${branch}` : ""),
        merged: isMerged
      },
      recommendations: mergedRecs.slice(0, 4),
      canUndo: Boolean(isLatestOutput && !busy && Array.isArray(versions) && versions.length > 0),
      publishGate: {
        order: "final",
        visible: publishVisible,
        ready: publishVisible && !needsMerge && !checks.some((ch) => ch.status === "failed"),
        needsMerge,
        note: needsMerge
          ? `Önce “${branch}” dalındaki değişiklikleri ${base || "main"} dalına birleştirin; ardından tek tıkla yayına alabilirsiniz.`
          : checks.some((ch) => ch.status === "failed")
            ? "Kontrollerde bir bulgu görünüyor; dilerseniz önce düzeltip ardından yayına al onayı verebilirsiniz."
            : "Tüm düzenlemeler tamamlandı — canlıya almak için aşağıdan yayına al onayı verebilirsiniz.",
        readiness
      }
    };
  }

  /**
   * Kullanıcı boş istem alanında ne yazacağını bilmiyorsa konuşma bağlamına göre hayalet istem üretir.
   */
  function computeContextualGhostPrompt({
    input = "",
    html = "",
    msgs = [],
    kind = "app",
    chatMode = false,
    requestMode = "build",
    nextList = [],
    plan = null,
    todo = null,
    picked = null,
    brInfo = null,
    currentQa = null,
    title = "",
    cycleIndex = 0
  } = {}) {
    if (String(input || "").trim()) return null;

    const candidates = [];
    const push = (text, label) => {
      const clean = String(text || "").trim();
      if (!clean || candidates.some((c) => c.text === clean)) return;
      candidates.push({ text: clean, label: label || "Önerilen adım" });
    };

    if (picked) {
      const targetName = picked.text ? `“${trimCopy(picked.text, 28)}”` : `<${picked.tag || "öğe"}>`;
      push(`${targetName} öğesinin hizalamasını, kontrastını ve dokunma alanını iyileştir.`, "Seçili öğe önerisi");
    }

    if (currentQa?.settled && (currentQa.errors?.length || 0) > 0) {
      push("Önizlemede görülen JavaScript hatalarını bulup mevcut düzeni bozmadan düzelt.", "Hata düzeltme");
    }

    if (plan && !plan.review?.question && plan.text?.trim()) {
      push("Planı onayla ve geliştirmeyi başlat.", "Plan onayı");
    }

    if (todo?.awaiting) {
      push("Hazırlanan görev adımlarını sırayla uygula.", "Görevleri başlat");
    }

    const lastAssistant = [...(Array.isArray(msgs) ? msgs : [])]
      .reverse()
      .find((m) => m && m.role === "assistant" && !m.err && m.content);

    if (lastAssistant?.content) {
      for (const rec of extractReportRecommendations(lastAssistant.content)) {
        if (rec.prompt) push(rec.prompt, "Sıradaki adım");
      }
    }

    if (Array.isArray(nextList)) {
      for (const item of nextList.slice(0, 4)) {
        if (item?.p) push(item.p, item.l || "İyileştirme");
      }
    }

    if (brInfo?.pr?.state === "open") {
      push(`PR #${brInfo.pr.number} üzerindeki son değişiklikleri gözden geçir ve eksikleri tamamla.`, "PR kontrolü");
    } else if (brInfo?.ahead > 0) {
      push("Dalda bekleyen değişiklikleri son bir kez doğrula ve incelemeye hazırla.", "Dal doğrulama");
    }

    if (chatMode) {
      const name = title ? `“${title}”` : "bu proje";
      push(`${name} için mimari açıdan en zayıf nokta ne, sonraki sürümde neleri iyileştirelim?`, "Sohbet önerisi");
      push("Kullanıcı akışındaki sürtünmeleri tespit edip öncelik sırasıyla öner.", "UX değerlendirmesi");
    } else if (requestMode === "plan") {
      push("Mevcut yapıyı koruyarak bir sonraki sürüm için öncelikli geliştirme planı çıkar.", "Plan önerisi");
    } else if (!html) {
      const byKind = {
        app: [
          "Satış ekibim için müşteri listesi, sürükle-bırak satış hunisi, görevler ve aylık özet grafikleri olan modern bir CRM uygulaması yap.",
          "Kliniğim için hasta kartları, günlük randevu takvimi ve işlem ücret listesi olan sade bir yönetim uygulaması yap."
        ],
        site: [
          "Yeni ürünüm için güçlü kahraman alanı, canlı özellik kartları, fiyatlandırma, SSS ve kayıt formu olan modern bir web sitesi yap.",
          "Mimarlık stüdyom için projeler galerisi, süreç adımları ve teklif formu içeren sade bir vitrin sitesi yap."
        ],
        game: [
          "Giderek hızlanan seviyeleri, güçlendirmeleri, dokunmatik kontrolleri ve rekor tablosu olan 60 fps bir uzay arcade oyunu yap.",
          "Zaman yarışlı, joker haklı ve kategori seçmeli akıcı bir genel kültür bilgi yarışması oyunu yap."
        ]
      };
      for (const s of byKind[kind] || byKind.app) push(s, "Başlangıç istemi");
    } else {
      push("390px mobil görünümü kontrol et: menüyü sadeleştir, kart boşluklarını ve kontrastı iyileştir.", "Mobil ve görsel cila");
      push("Ana ekrana hızlı arama kutusu, kategori filtresi ve örnek kayıtlar ekle.", "Kullanışlılık");
    }

    if (!candidates.length) return null;
    const idx = Math.abs(Number(cycleIndex) || 0) % candidates.length;
    const chosen = candidates[idx];
    return {
      text: chosen.text,
      label: chosen.label,
      index: idx,
      total: candidates.length
    };
  }

  function tokenizeInlineCopy(text) {
    const raw = String(text || "");
    if (!raw) return [];
    const tokens = [];
    const re = /`([^`\n]{1,120})`|\*\*([^*\n]{1,120})\*\*|(\bhttps:\/\/[^\s<>)]{4,200})|(\bPR\s*#\d+\b)/g;
    let last = 0;
    let match;
    while ((match = re.exec(raw)) !== null) {
      if (match.index > last) tokens.push({ type: "text", value: raw.slice(last, match.index) });
      if (match[1]) tokens.push({ type: "code", value: match[1] });
      else if (match[2]) tokens.push({ type: "bold", value: match[2] });
      else if (match[3]) tokens.push({ type: "url", value: match[3] });
      else if (match[4]) tokens.push({ type: "pr", value: match[4] });
      last = match.index + match[0].length;
    }
    if (last < raw.length) tokens.push({ type: "text", value: raw.slice(last) });
    return tokens;
  }

  function parseStreamSegments(text) {
    const raw = String(text || "");
    if (!raw.trim()) return [];
    const lines = raw.split(/\r?\n/);
    const segments = [];
    let inFence = false;
    let fenceBuf = [];

    const pushSeg = (kind, segText, level = 0) => {
      const clean = String(segText || "").trim();
      if (!clean) return;
      const idx = segments.length;
      segments.push({
        id: `seg-${idx}-${clean.slice(0, 16).replace(/[^a-z0-9ğüşıöç]+/gi, "-").toLowerCase()}`,
        index: idx,
        kind,
        level,
        text: clean
      });
    };

    for (const line of lines) {
      const trimmed = line.trim();
      if (/^```/.test(trimmed)) {
        if (inFence) {
          pushSeg("codeblock", fenceBuf.join("\n"));
          fenceBuf = [];
          inFence = false;
        } else {
          inFence = true;
        }
        continue;
      }
      if (inFence) {
        fenceBuf.push(line);
        continue;
      }
      if (!trimmed) continue;

      let m;
      if ((m = /^(#{1,4})\s+(.+)$/.exec(trimmed))) {
        pushSeg("heading", m[2], m[1].length);
      } else if ((m = /^Aşama:\s*(.+)$/i.exec(trimmed))) {
        pushSeg("stage", m[1]);
      } else if ((m = /^Kontrol:\s*(.+)$/i.exec(trimmed))) {
        pushSeg("check", m[1]);
      } else if ((m = /^Sıradaki:\s*(.+)$/i.exec(trimmed))) {
        pushSeg("next", m[1]);
      } else if ((m = /^[-•*]\s+(.+)$/.exec(trimmed))) {
        pushSeg("bullet", m[1]);
      } else if ((m = /^\d+[.)]\s+(.+)$/.exec(trimmed))) {
        pushSeg("bullet", m[1]);
      } else {
        pushSeg("paragraph", trimmed);
      }
    }
    if (fenceBuf.length) pushSeg("codeblock", fenceBuf.join("\n"));
    return segments;
  }

  function buildTargetedChangePrompt({ quote, note, projectTitle = "" } = {}) {
    const q = trimCopy(quote, 280);
    const n = String(note || "").trim();
    const header = projectTitle ? `“${projectTitle}” projesinde` : "Mevcut çalışmada";
    return [
      `${header} akışta işaretlenen bölümde hedefli değişiklik yap.`,
      `İşaretlenen satır/bölüm: “${q}”`,
      `İstenen değişiklik: ${n || "Bu bölümü daha net, modern ve kullanıcı dostu olacak şekilde iyileştir."}`,
      "Kural: Yalnızca bu bölümün kapsadığı alanı ve ilgili bileşenleri güncelle; uygulamanın diğer bölümlerini ve çalışan akışlarını bozma."
    ].join("\n\n");
  }

  function buildBatchedNotesPrompt({ notes = [], projectTitle = "" } = {}) {
    const list = (Array.isArray(notes) ? notes : []).filter((x) => x && (x.note || x.quote));
    if (!list.length) return "";
    if (list.length === 1) {
      return buildTargetedChangePrompt({ quote: list[0].quote, note: list[0].note, projectTitle });
    }
    const header = projectTitle ? `“${projectTitle}” projesinde` : "Mevcut çalışmada";
    const lines = list.map((item, i) => (
      `${i + 1}) İşaretli bölüm: “${trimCopy(item.quote, 200)}”\n   Not: ${String(item.note || "İyileştir").trim()}`
    ));
    return [
      `${header} akış üzerinde ${list.length} farklı satıra bırakılan notlara göre cerrahi düzenleme yap. Notlarla ilgisi olmayan bölümlere dokunma.`,
      lines.join("\n\n")
    ].join("\n\n");
  }

  function buildLocalSectionAlternatives(quote = "", kind = "app") {
    const q = trimCopy(quote, 140);
    const noun = kind === "site" ? "bölümü" : kind === "game" ? "mekaniği" : "bileşeni";
    return [
      {
        id: "alt-clarity",
        title: "Sade ve yüksek netlik",
        rationale: "Metni ve ikincil öğeleri azaltarak ana eylemi öne çıkarır.",
        prompt: `İşaretlenen kısımla (“${q}”) ilgili ${noun} daha sade, tek odaklı ve ferah hâle getir; gereksiz etiketleri kaldır ve ana aksiyonu belirginleştir.`
      },
      {
        id: "alt-interactive",
        title: "Canlı filtre ve mikro etkileşim",
        rationale: "Statik akış yerine anlık filtre, önizleme ve hızlı aksiyon düğmeleri sunar.",
        prompt: `İşaretlenen kısımdaki (“${q}”) yapıyı anlık filtreleme, hızlı arama veya satır içi eylem düğmeleriyle daha etkileşimli bir deneyime dönüştür.`
      },
      {
        id: "alt-compact",
        title: "Kart + tablo hibrit görünüm",
        rationale: "Özet metrik şeridini üstte, ayrıntıları katlanabilir temiz satırlarda gösterir.",
        prompt: `İşaretlenen kısımdaki (“${q}”) bilgiyi mobilde ve masaüstünde kolay taranan kompakt özet kartları ve katlanabilir ayrıntı satırlarıyla yeniden düzenle.`
      }
    ];
  }

  function parseAlternativesResponse(rawText, quote = "", kind = "app") {
    const clean = String(rawText || "")
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/```(?:json)?/gi, "")
      .trim();
    const match = clean.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        const arr = JSON.parse(match[0]);
        if (Array.isArray(arr)) {
          const valid = arr
            .filter((item) => item && typeof item.title === "string" && typeof item.prompt === "string")
            .slice(0, 3)
            .map((item, i) => ({
              id: `ai-alt-${i}`,
              title: trimCopy(item.title, 60),
              rationale: trimCopy(item.rationale || "", 120),
              prompt: trimCopy(item.prompt, 420)
            }));
          if (valid.length >= 2) return valid;
        }
      } catch {}
    }
    return buildLocalSectionAlternatives(quote, kind);
  }

  function GitmappStudioStream({ React, html, Icon }) {
    const { useState, useEffect, useMemo } = React;

    function InlineTokens({ text }) {
      const tokens = useMemo(() => tokenizeInlineCopy(text), [text]);
      return html`${tokens.map((tok, idx) => {
        if (tok.type === "code") return html`<code key=${idx} class="ag-inline-code">${tok.value}</code>`;
        if (tok.type === "bold") return html`<strong key=${idx}>${tok.value}</strong>`;
        if (tok.type === "pr") return html`<strong key=${idx} class="ag-inline-pr">${tok.value}</strong>`;
        if (tok.type === "url") return html`<a key=${idx} class="ag-inline-url" href=${tok.value} target="_blank" rel="noopener noreferrer">${tok.value}</a>`;
        return tok.value;
      })}`;
    }

    /**
     * Progressive stage timeline during work + collapsible stage breakdown after completion.
     * Running stage always renders at the bottom with smooth text-shimmer sweep ("yazı üstü ışık").
     */
    function AntigravityStageStream({
      log,
      state,
      note,
      progressText,
      branchLabel,
      elapsedLabel,
      isOpen,
      onToggle,
      flowId,
      kind,
      retry,
      failed,
      chooseModel,
      brInfo,
      currentQa,
      children
    }) {
      const [expandedStages, setExpandedStages] = useState({});
      const stack = useMemo(() => buildStudioStageStack(log, {
        progressText,
        brInfo,
        currentQa,
        hasGitContext: Boolean(branchLabel)
      }), [
        log?.running,
        log?.phase,
        log?.secs,
        log?.events?.length,
        log?.activities?.length,
        log?.commit?.sha,
        log?.commit?.err,
        log?.commit?.pending,
        log?.verification?.status,
        log?.previewAudit?.after,
        log?.out?.kb,
        progressText,
        branchLabel,
        brInfo?.pr?.number,
        brInfo?.pr?.state,
        currentQa?.settled
      ]);

      const toggleStage = (id) => {
        setExpandedStages((prev) => ({ ...prev, [id]: !prev[id] }));
      };

      const running = Boolean(log?.running);
      const headerSummary = running
        ? (note || progressText || "Çalışıyorum…")
        : `${stack.elapsedLabel} çalışıldı · ${stack.completedCount}/${Math.max(1, stack.totalCount)} aşama`;

      return html`<section class="studio-activity cc reasoning-studio ag-stage-stream" data-work-state=${state}>
        ${isOpen && log?.task && html`<h3 class="cc-task">${sanitizeVisibleText(log.task)}</h3>`}
        <div class="studio-narrative rs-head">
          <span class="rs-status" role="status" aria-atomic="true">
            ${running && html`<i aria-hidden="true"></i>`}
            <span class=${running ? "ag-st-shimmer-text" : ""}>${headerSummary}</span>
          </span>
          <span class="rs-meta">
            ${branchLabel && html`<span class="rs-branch" title="Çalışılan dal"><${Icon} n="branch" s=${12}/> ${branchLabel}</span>`}
            ${(log?.secs > 0 || running) && html`<time class="rs-elapsed" title="Geçen süre">${elapsedLabel}</time>`}
            ${kind !== "research" && html`<button type="button" class="studio-details cc-sum" aria-expanded=${!!isOpen} aria-controls=${flowId} onClick=${onToggle}>${isOpen ? "Aşamaları gizle" : "Aşamalar ve detay"} <${Icon} n=${isOpen ? "chevUp" : "chevDown"} s=${14}/></button>`}
          </span>
        </div>

        ${kind !== "research" && (running || isOpen) && stack.stages.length > 0 && html`<div class="rs-stages ag-stage-shell" aria-label="İlerleme aşamaları">
          <ol class="rs-stepper ag-stage-list">
            ${stack.stages.map((stage, idx) => {
              const stageOpen = Boolean(expandedStages[stage.id]);
              const hasDetails = stage.details.length > 0 || stage.activities.length > 0;
              const rsCls = "rs-step ag-stage-item" + (stage.status === "done" ? " is-done" : "") + (stage.active ? " is-active" : "") + (stage.status === "failed" ? " is-failed" : "");
              return html`<li key=${stage.id} class=${rsCls} data-stage=${stage.id} data-stage-state=${stage.status}>
                <button type="button" class="ag-stage-btn" aria-expanded=${stageOpen} onClick=${() => hasDetails && toggleStage(stage.id)}>
                  <span class="rs-step-dot ag-stage-dot" aria-hidden="true">
                    ${stage.status === "done" ? html`<${Icon} n="check" s=${10} w=${2.6}/>` : stage.status === "failed" ? html`<${Icon} n="alert" s=${10} w=${2.4}/>` : ""}
                  </span>
                  <span class="ag-stage-copy">
                    <span class=${"ag-stage-title" + (stage.active ? " ag-st-shimmer-text" : "")}>${idx + 1}. ${stage.title}</span>
                    <small class=${"ag-stage-sub" + (stage.active ? " ag-st-shimmer-text" : "")}>${stage.summary}</small>
                  </span>
                  ${hasDetails && html`<span class="ag-stage-chev" aria-hidden="true"><${Icon} n=${stageOpen ? "chevUp" : "chevDown"} s=${13}/></span>`}
                </button>
                ${stageOpen && hasDetails && html`<div class="ag-stage-details" role="region" aria-label=${stage.title + " ayrıntıları"}>
                  ${stage.details.length > 0 && html`<dl class="ag-stage-dl">
                    ${stage.details.map((d, di) => html`<div key=${di} class="ag-stage-dl-row" data-status=${d.status || "info"}>
                      <dt>${d.label}</dt>
                      <dd>
                        ${d.href
                          ? html`<a href=${d.href} target="_blank" rel="noopener noreferrer" class="ag-stage-link">${d.code ? html`<code>${d.value}</code>` : d.value} <${Icon} n="external" s=${11}/></a>`
                          : d.code ? html`<code>${d.value}</code>` : d.value}
                      </dd>
                    </div>`)}
                  </dl>`}
                  ${stage.activities.length > 0 && html`<ul class="ag-stage-acts">
                    ${stage.activities.slice(-6).map((a) => html`<li key=${a.id} data-state=${a.status}>
                      <span class=${a.status === "running" && running ? "ag-st-shimmer-text" : ""}>${a.text}</span>
                      ${a.detail && html`<code>${a.detail}</code>`}
                    </li>`)}
                  </ul>`}
                </div>`}
              </li>`;
            })}
          </ol>
        </div>`}

        <div id=${flowId} class="cc-flow cc-timeline" hidden=${!isOpen}>
          ${children}
        </div>

        ${failed && (retry || chooseModel) && html`<div class="cc-actions">
          ${retry && html`<button type="button" class="btn g s studio-activity-retry" onClick=${retry}><${Icon} n="refresh" s=${14}/> ${log?.pending ? "İşi kontrol et" : "Yeniden dene"}</button>`}
          ${chooseModel && /bakiye|402|krediniz yetersiz/i.test(log?.res?.error || "") && html`<button type="button" class="btn g s studio-activity-retry" onClick=${chooseModel}><${Icon} n="sliders" s=${14}/> Seçenek değiştir</button>`}
        </div>`}
      </section>`;
    }

    /**
     * Studio akışındaki herhangi bir satıra tıklayıp not yazma, işaretleme, değiştirme ve alternatif istem alma.
     */
    function AnnotatableStreamBody({
      text,
      msgId,
      kind = "app",
      notes = [],
      busy = false,
      hideNextRow = false,
      onPinNote,
      onRemoveNote,
      onApplyTargetedChange,
      onSuggestAlternatives,
      onQuoteToComposer,
      onRunNext
    }) {
      const segments = useMemo(() => parseStreamSegments(text), [text]);
      const [activeSegId, setActiveSegId] = useState(null);
      const [draftNote, setDraftNote] = useState("");
      const [altsBySeg, setAltsBySeg] = useState({});
      const [altLoadingId, setAltLoadingId] = useState(null);

      if (!segments.length) return null;

      const noteForSeg = (segId) => (Array.isArray(notes) ? notes.find((n) => n.msgId === msgId && n.segId === segId) : null);

      const openSeg = (seg) => {
        if (activeSegId === seg.id) {
          setActiveSegId(null);
          return;
        }
        const existing = noteForSeg(seg.id);
        setActiveSegId(seg.id);
        setDraftNote(existing?.note || "");
      };

      const handlePin = (seg) => {
        const noteText = draftNote.trim() || "Bu bölümü daha sade ve okunaklı şekilde iyileştir.";
        onPinNote?.({ msgId, segId: seg.id, quote: seg.text, note: noteText });
        setDraftNote("");
        setActiveSegId(null);
      };

      const handleApplyDirect = (seg) => {
        const prompt = buildTargetedChangePrompt({ quote: seg.text, note: draftNote.trim() });
        setActiveSegId(null);
        setDraftNote("");
        onApplyTargetedChange?.(prompt, seg);
      };

      const handleAlternatives = async (seg) => {
        if (altLoadingId === seg.id) return;
        setAltLoadingId(seg.id);
        try {
          const list = await (onSuggestAlternatives ? onSuggestAlternatives(seg.text, kind) : buildLocalSectionAlternatives(seg.text, kind));
          setAltsBySeg((prev) => ({ ...prev, [seg.id]: Array.isArray(list) && list.length ? list : buildLocalSectionAlternatives(seg.text, kind) }));
        } finally {
          setAltLoadingId(null);
        }
      };

      return html`<div class="studio-message-text ag-annotatable-stream">
        ${segments.map((seg) => {
          const savedNote = noteForSeg(seg.id);
          const isOpen = activeSegId === seg.id;
          const alts = altsBySeg[seg.id] || null;
          const isLoadingAlt = altLoadingId === seg.id;

          if (seg.kind === "next" && hideNextRow && !isOpen && !savedNote) {
            return null;
          }

          if (seg.kind === "next" && onRunNext && !isOpen && !savedNote) {
            return html`<div key=${seg.id} class="ag-seg-next-wrap">
              <button type="button" class="rp-next" disabled=${busy} title="Tıkla: öneriyi uygula · Sağdaki kalemle not ekle" onClick=${() => onRunNext(seg.text.replace(/\s*(mı|mi|mu|mü)\?$/i, "").trim())}><${Icon} n="arrowRight" s=${13}/><span><${InlineTokens} text=${seg.text}/></span></button>
              <button type="button" class="ag-seg-micro-pin" aria-label=${"Satırı işaretle: " + trimCopy(seg.text, 40)} title="Bu satıra not ekle veya alternatif gör" onClick=${() => openSeg(seg)}><${Icon} n="edit" s=${12}/></button>
            </div>`;
          }

          return html`<div key=${seg.id} class=${"ag-seg-row is-" + seg.kind + (isOpen ? " is-open" : "") + (savedNote ? " is-pinned" : "")} data-seg-id=${seg.id}>
            <div class="ag-seg-line">
              <button type="button" class="ag-seg-trigger" aria-expanded=${isOpen} title="Tıkla: işaretle, not ekle, değiştir veya alternatif gör" onClick=${() => openSeg(seg)}>
                ${seg.kind === "heading" ? html`<span class="ag-seg-heading"><${InlineTokens} text=${seg.text}/></span>`
                  : seg.kind === "bullet" ? html`<span class="ag-seg-bullet"><i class="ag-seg-dot" aria-hidden="true"></i><span><${InlineTokens} text=${seg.text}/></span></span>`
                  : seg.kind === "check" ? html`<span class="ag-seg-check"><${Icon} n="checkCircle" s=${14}/><span><${InlineTokens} text=${seg.text}/></span></span>`
                  : seg.kind === "stage" ? html`<span class="ag-seg-stage"><${Icon} n="layers" s=${13}/><span><${InlineTokens} text=${seg.text}/></span></span>`
                  : seg.kind === "codeblock" ? html`<pre class="ag-seg-codeblock"><code>${seg.text}</code></pre>`
                  : html`<span class="ag-seg-para"><${InlineTokens} text=${seg.text}/></span>`}
              </button>
              <span class="ag-seg-hover-badge" aria-hidden="true"><${Icon} n="pen" s=${11}/> Not</span>
            </div>

            ${savedNote && html`<div class="ag-seg-note-badge" role="note">
              <${Icon} n="pin" s=${12}/>
              <span><strong>Not:</strong> ${savedNote.note}</span>
              ${onRemoveNote && html`<button type="button" class="ag-seg-note-del" aria-label="Satır notunu kaldır" onClick=${() => onRemoveNote(savedNote.id)}><${Icon} n="x" s=${11}/></button>`}
            </div>`}

            ${isOpen && html`<div class="ag-seg-popover" role="dialog" aria-label="Bölüm düzenleme ve not">
              <div class="ag-seg-pop-head">
                <span class="ag-seg-quote-chip">“${trimCopy(seg.text, 78)}”</span>
                <div class="ag-seg-pop-utils">
                  <button type="button" class="ag-seg-util" onClick=${() => { onQuoteToComposer?.(buildTargetedChangePrompt({ quote: seg.text, note: draftNote.trim() })); setActiveSegId(null); }} title="İstem kutusuna al"><${Icon} n="arrowRight" s=${12}/> İsteme al</button>
                  <button type="button" class="ag-seg-util" aria-label="Metni kopyala" title="Kopyala" onClick=${() => { navigator.clipboard?.writeText?.(seg.text).catch(() => {}); }}><${Icon} n="copy" s=${12}/></button>
                  <button type="button" class="ag-seg-util" aria-label="Düzenleme panelini kapat" onClick=${() => setActiveSegId(null)}><${Icon} n="x" s=${12}/></button>
                </div>
              </div>
              <div class="ag-seg-pop-form">
                <input type="text" class="ag-seg-note-in" aria-label="Bu bölüm için değişiklik notu" placeholder="Bu satırda ne değişsin veya neye alternatif bakalım?" value=${draftNote} onInput=${(e) => setDraftNote(e.target.value)} onKeyDown=${(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handlePin(seg); } else if (e.key === "Escape") { e.stopPropagation(); setActiveSegId(null); } }}/>
                <div class="ag-seg-pop-actions">
                  <button type="button" class="ag-seg-act" onClick=${() => handlePin(seg)}><${Icon} n="pin" s=${13}/> İşaretle ve Not Ekle</button>
                  <button type="button" class="ag-seg-act is-primary" disabled=${busy} onClick=${() => handleApplyDirect(seg)}><${Icon} n="wand" s=${13}/> Bu bölümde değiştir</button>
                  <button type="button" class="ag-seg-act" disabled=${isLoadingAlt} onClick=${() => handleAlternatives(seg)}><${Icon} n="sparkles" s=${13}/> ${isLoadingAlt ? "Alternatifler hazırlanıyor…" : "Alternatif öner"}</button>
                </div>
              </div>
              ${alts && html`<div class="ag-seg-alts" role="list" aria-label="Önerilen alternatifler">
                ${alts.map((alt) => html`<div key=${alt.id} class="ag-seg-alt-card" role="listitem">
                  <div class="ag-seg-alt-copy">
                    <b>${alt.title}</b>
                    ${alt.rationale && html`<small>${alt.rationale}</small>`}
                  </div>
                  <div class="ag-seg-alt-btns">
                    <button type="button" class="ag-seg-alt-go" disabled=${busy} onClick=${() => { setActiveSegId(null); onApplyTargetedChange?.(alt.prompt, seg); }}>Uygula</button>
                    <button type="button" class="ag-seg-alt-fill" onClick=${() => { setActiveSegId(null); onQuoteToComposer?.(alt.prompt); }}>İsteme al</button>
                  </div>
                </div>`)}
              </div>`}
            </div>`}
          </div>`;
        })}
      </div>`;
    }

    /**
     * Antigravity kapanış raporu: Teknik Değişiklik Özeti → Dal / Commit / PR Kartı → Öneriler → En Sonda Yayına Al.
     */
    function AntigravityClosingReport({
      model,
      title = "",
      onOpenPreview,
      onOpenCode,
      onOpenDiff,
      onUndo,
      onOpenGitPanel,
      onCreatePr,
      onMergePr,
      onOpenPublish,
      onOpenDelivery,
      onPickRecommendation,
      onRunRecommendation,
      onFixQa
    }) {
      if (!model) return null;
      const { changeStats, checks, git, recommendations, canUndo, publishGate } = model;

      return html`<section class="ag-closing-report" aria-label="Teknik çalışma özeti ve yayın durumu">
        <div class="ag-cr-block" data-section="technical-summary">
          <div class="ag-cr-head">
            <span class="ag-cr-eyebrow">TEKNİK ÖZET VE DOĞRULAMA</span>
            <span class="ag-cr-time">${model.elapsedLabel}</span>
          </div>
          <div class="ag-cr-metrics">
            ${(changeStats.first || changeStats.add > 0 || changeStats.del > 0) && html`<span class="ag-cr-pill is-diff">
              ${changeStats.first ? "İlk oluşturma" : html`<em class="is-add">+${changeStats.add}</em> <em class="is-del">−${changeStats.del}</em>`}
            </span>`}
            ${changeStats.kb && html`<span class="ag-cr-pill">${changeStats.kb} KB</span>`}
            ${changeStats.patched > 0 && html`<span class="ag-cr-pill">${changeStats.patched} hedefli yama</span>`}
            ${checks.map((ch) => html`<span key=${ch.id} class=${"ag-cr-pill is-check-" + ch.status} title=${ch.detail || ch.label}>
              <${Icon} n=${ch.status === "failed" ? "alert" : ch.status === "warn" ? "info" : "checkCircle"} s=${12}/>
              <span>${ch.label}</span>
            </span>`)}
          </div>
          <div class="ag-cr-tools">
            ${onOpenPreview && html`<button type="button" class="ag-cr-tool" onClick=${onOpenPreview}><${Icon} n="studioPreview" s=${14}/> Önizlemeyi aç</button>`}
            ${onOpenCode && html`<button type="button" class="ag-cr-tool" onClick=${onOpenCode}><${Icon} n="code" s=${14}/> Kod</button>`}
            ${changeStats.hasDiff && onOpenDiff && html`<button type="button" class="ag-cr-tool" onClick=${onOpenDiff}><${Icon} n="studioDiff" s=${14}/> Farkı gör</button>`}
            ${canUndo && onUndo && html`<button type="button" class="ag-cr-tool" onClick=${onUndo} title="Bu değişiklikten önceki duruma güvenli kontrol noktasından dön"><${Icon} n="undo" s=${14}/> Kontrol noktasına dön</button>`}
          </div>
        </div>

        ${git.visible && html`<div class="ag-cr-block ag-pr-card" data-section="git-pr-card">
          <div class="ag-pr-card-main">
            <span class="ag-pr-card-ic" aria-hidden="true"><${Icon} n=${git.prNumber ? "branch" : git.source === "github" ? "github" : "branch"} s=${16}/></span>
            <div class="ag-pr-card-copy">
              <div class="ag-pr-card-title">
                <strong>${git.prNumber ? `PR #${git.prNumber} · ${trimCopy(git.prTitle, 64)}` : git.branch ? `Dal · ${git.branch}${git.base ? " → " + git.base : ""}` : (title || "Çalışma deposu")}</strong>
                ${git.prState && html`<span class=${"ag-pr-state is-" + git.prState}>${git.prState === "merged" ? "Birleştirildi" : git.prState === "open" ? "Açık" : "Kapalı"}</span>`}
                ${git.commitSha && html`<code class="ag-inline-code" title="Son commit">${git.commitSha}</code>`}
              </div>
              <small class="ag-pr-card-sub">
                ${[
                  git.branch && git.base ? `${git.branch} → ${git.base}` : git.branch || "",
                  git.ahead > 0 ? `${git.ahead} commit önde` : "",
                  git.commitMsg ? `“${git.commitMsg}”` : "",
                  git.commitErr || ""
                ].filter(Boolean).join(" · ") || "Sürüm kontrolü hazır"}
              </small>
            </div>
          </div>
          <div class="ag-pr-card-acts">
            ${git.prUrl
              ? html`<a class="ag-pr-open-btn" href=${git.prUrl} target="_blank" rel="noopener noreferrer">Aç <${Icon} n="external" s=${12}/></a>`
              : git.ahead > 0 && onCreatePr
                ? html`<button type="button" class="ag-pr-open-btn" onClick=${onCreatePr}>PR aç</button>`
                : onOpenGitPanel && html`<button type="button" class="ag-pr-open-btn" onClick=${onOpenGitPanel}>Depo</button>`}
            ${git.prState === "open" && onMergePr && html`<button type="button" class="ag-pr-open-btn is-accent" onClick=${onMergePr}>Birleştir</button>`}
          </div>
        </div>`}

        ${recommendations.length > 0 && html`<div class="ag-cr-block ag-rec-block" data-section="recommendations">
          <div class="ag-cr-head">
            <span class="ag-cr-eyebrow">ÖNERİLER</span>
          </div>
          <div class="ag-rec-list" role="list">
            ${recommendations.map((rec) => html`<button key=${rec.id} type="button" role="listitem" class="ag-rec-chip" title=${rec.prompt || rec.label} onClick=${() => {
              if (rec.action === "qa-fix") onFixQa?.();
              else if (rec.action === "open-pr") onCreatePr?.();
              else if (rec.source === "rapor" || rec.action === "send") onRunRecommendation?.(rec.prompt);
              else onPickRecommendation?.(rec.prompt);
            }}><${Icon} n=${rec.icon || "sparkles"} s=${13}/><span>${rec.label}</span></button>`)}
          </div>
        </div>`}

        ${publishGate.visible && html`<div class="ag-cr-block ag-publish-final" data-section="publish-gate">
          <div class="ag-pub-head">
            <div>
              <span class="ag-cr-eyebrow">SON BÖLÜM · YAYINA AL</span>
              <p class="ag-pub-note">${publishGate.note}</p>
            </div>
            <span class=${"ag-pub-status " + (publishGate.ready ? "is-ready" : "is-wait")}>${publishGate.ready ? "Onaya hazır" : publishGate.needsMerge ? "Dal birleştirme" : "İnceleme"}</span>
          </div>
          <ul class="ag-pub-checklist" aria-label="Yayın öncesi hazırlık">
            ${publishGate.readiness.map((r) => html`<li key=${r.id} class=${r.ok ? "is-ok" : "is-pending"}>
              <${Icon} n=${r.ok ? "check" : "clock"} s=${12}/><span>${r.label}</span>
            </li>`)}
          </ul>
          <div class="ag-pub-actions">
            ${publishGate.needsMerge && onMergePr && html`<button type="button" class="ag-pub-btn is-primary" onClick=${onMergePr}><${Icon} n="branch" s=${14}/> Dalı birleştir ve yayına hazırla</button>`}
            ${onOpenPublish && html`<button type="button" class=${"ag-pub-btn " + (publishGate.needsMerge ? "is-secondary" : "is-primary")} onClick=${onOpenPublish}><${Icon} n="rocket" s=${14}/> Yayına Al</button>`}
            ${onOpenDelivery && html`<button type="button" class="ag-pub-btn is-secondary" onClick=${onOpenDelivery}><${Icon} n="package" s=${14}/> Dağıtım</button>`}
          </div>
        </div>`}
      </section>`;
    }

    function StreamNotesBar({ notes = [], busy = false, onJump, onRemove, onClear, onApply }) {
      if (!Array.isArray(notes) || !notes.length) return null;
      return html`<div class="ag-stream-notes-bar" role="status" aria-label="Akışta işaretlenen notlar">
        <span class="ag-snb-count"><${Icon} n="pin" s=${13}/> <b>${notes.length} işaretli not</b></span>
        <div class="ag-snb-chips">
          ${notes.map((n, i) => html`<span key=${n.id} class="ag-snb-chip">
            <button type="button" class="ag-snb-jump" onClick=${() => onJump?.(n)} title=${n.quote}>${i + 1}. ${trimCopy(n.note, 28)}</button>
            <button type="button" class="ag-snb-del" aria-label="Notu çıkar" onClick=${() => onRemove?.(n.id)}><${Icon} n="x" s=${11}/></button>
          </span>`)}
        </div>
        <div class="ag-snb-acts">
          <button type="button" class="btn s ag-snb-apply" disabled=${busy} onClick=${onApply}>İşaretli değişiklikleri uygula</button>
          <button type="button" class="ag-snb-clear" aria-label="Tüm akış notlarını temizle" title="Temizle" onClick=${onClear}><${Icon} n="x" s=${13}/></button>
        </div>
      </div>`;
    }

    return {
      AntigravityStageStream,
      AnnotatableStreamBody,
      AntigravityClosingReport,
      StreamNotesBar,
      buildStudioStageStack,
      buildClosingReportModel,
      computeContextualGhostPrompt,
      parseStreamSegments,
      tokenizeInlineCopy,
      buildTargetedChangePrompt,
      buildBatchedNotesPrompt,
      buildLocalSectionAlternatives,
      parseAlternativesResponse
    };
  }

  GitmappStudioStream.buildStudioStageStack = buildStudioStageStack;
  GitmappStudioStream.buildClosingReportModel = buildClosingReportModel;
  GitmappStudioStream.computeContextualGhostPrompt = computeContextualGhostPrompt;
  GitmappStudioStream.parseStreamSegments = parseStreamSegments;
  GitmappStudioStream.tokenizeInlineCopy = tokenizeInlineCopy;
  GitmappStudioStream.buildTargetedChangePrompt = buildTargetedChangePrompt;
  GitmappStudioStream.buildBatchedNotesPrompt = buildBatchedNotesPrompt;
  GitmappStudioStream.buildLocalSectionAlternatives = buildLocalSectionAlternatives;
  GitmappStudioStream.parseAlternativesResponse = parseAlternativesResponse;

  global.GitmappStudioStream = GitmappStudioStream;
})(typeof window !== "undefined" ? window : globalThis);
