/* Gitmapp v6.94.0 — Dot 3B Uzamsal Beyin Sahnesi (Spatial AI Hub)
 * - Merkezde 3B prosedürel Dot yapay zekâ çekirdeği ve aktif pencerelere akan canlı sinir hatları (<canvas>)
 * - Merkezden doğup köşelere yayılan, parmak/fare ile serbestçe sürüklenebilen 3B yüzen iş pencereleri
 * - Tasarım, Beceriler, MCP & Bağlantılar, İnşa Akışı ve Canlı Site Önizleme modülleri
 * - İşi biten pencerelerin merkeze geri çekilmesi (sabitleme ve kapatma kontrolüyle)
 * - Dış bağımlılık yok; React 18 + htm ve Node testlerinde doğrudan çalışır.
 */
(function (root) {
  "use strict";

  const SPATIAL_WINDOWS = Object.freeze([
    {
      id: "design",
      title: "Tasarım",
      subtitle: "Renk, yerleşim ve bileşenler",
      icon: "palette",
      slot: "top-left",
      accent: "#60a5fa",
      w: 284,
      h: 224,
      defaultPinned: false
    },
    {
      id: "skills",
      title: "Beceriler",
      subtitle: "Devreye giren ajan yöntemleri",
      icon: "sparkles",
      slot: "top-right",
      accent: "#c084fc",
      w: 284,
      h: 224,
      defaultPinned: false
    },
    {
      id: "mcp",
      title: "MCP & Bağlantılar",
      subtitle: "GitHub, Supabase, Hostinger ve araçlar",
      icon: "plug",
      slot: "bottom-left",
      accent: "#fbbf24",
      w: 316,
      h: 268,
      defaultPinned: false
    },
    {
      id: "code",
      title: "İnşa Akışı",
      subtitle: "Canlı adımlar ve kontroller",
      icon: "code",
      slot: "bottom-right",
      accent: "#f472b6",
      w: 316,
      h: 248,
      defaultPinned: false
    },
    {
      id: "preview",
      title: "Canlı Önizleme",
      subtitle: "Etkileşimli çalışan çıktı",
      icon: "monitor",
      slot: "right-center",
      accent: "#6ee7b7",
      w: 360,
      h: 340,
      defaultPinned: true
    },
    {
      id: "mail",
      title: "Mail Kutusu",
      subtitle: "Özet, acil ve önemli e-postalar",
      icon: "mail",
      slot: "left-center",
      accent: "#38bdf8",
      w: 336,
      h: 320,
      defaultPinned: true
    },
    {
      id: "stage",
      title: "Envanter & Sunum",
      subtitle: "Belgeler, PR'lar, notlar ve SLA",
      icon: "layers",
      slot: "top-center",
      accent: "#34d399",
      w: 356,
      h: 306,
      defaultPinned: true
    },
    {
      id: "factory",
      title: "Oti Fabrikası",
      subtitle: "Uzman ajanlar ve İnsan Onayı",
      icon: "bolt",
      slot: "bottom-center",
      accent: "#f59e0b",
      w: 336,
      h: 306,
      defaultPinned: true
    }
  ]);

  const WINDOW_BY_ID = Object.freeze(Object.fromEntries(SPATIAL_WINDOWS.map((w) => [w.id, w])));

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function eventBucket(event) {
    const tool = String(event?.tool || "").toLowerCase();
    const phase = String(event?.phase || "").toLowerCase();
    const text = String(event?.text || event?.title || event?.detail || "").toLowerCase();

    if (
      ["mail", "inbox", "gmail", "imap", "smtp", "dot_mail"].includes(tool) ||
      phase === "mail" ||
      /(e-?posta|mail kutusu|gmail|imap|smtp|gelen kutu|yan[ıi]t tasla[ğg][ıi])/.test(text)
    ) {
      return "mail";
    }
    if (
      ["stage", "inventory", "presentation", "notes", "sla", "ops"].includes(tool) ||
      phase === "stage" ||
      /(envanter|slayt|sunum|dot sahne|sla|operasyon tarama|g[üu]nl[üu]k brifing)/.test(text)
    ) {
      return "stage";
    }
    if (
      ["factory", "dot_factory", "dot_agent", "erp", "crm", "approval"].includes(tool) ||
      phase === "factory" ||
      /(dot fabrika|uzman dot|zero-ui|insan onay[ıi]|dot_factory|erp mod[üu]l)/.test(text)
    ) {
      return "factory";
    }
    if (
      tool === "design" ||
      phase === "design" ||
      /(tasar[ıi]m|palet|renk|tipografi|tema|stil|layout|yerle[şs]im|css|bile[şs]en|dna)/.test(text)
    ) {
      return "design";
    }
    if (
      tool === "skill" ||
      tool === "skills" ||
      phase === "skill" ||
      /(beceri|skill|yöntem|şablon|sablon|poteto|jüri|juri)/.test(text)
    ) {
      return "skills";
    }
    if (
      ["connector", "github", "mcp", "search", "web", "domain", "supabase", "hostinger", "higgsfield", "canva", "drive"].includes(tool) ||
      /(mcp|ba[ğg]lant[ıi]|connector|github|supabase|hostinger|canva|higgsfield|nano banana|g[öo]rsel|alan ad[ıi]|domain|drive|api)/.test(text)
    ) {
      return "mcp";
    }
    if (
      tool === "preview" ||
      phase === "preview" ||
      /(önizleme|onizleme|yayın|yayin|canlı site|canli site)/.test(text)
    ) {
      return "preview";
    }
    return "code";
  }

  /**
   * Gerçek Dot/Stüdyo olay akışını 8 uzamsal pencereye sınıflandırır.
   * Saf fonksiyon: Node testlerinde doğrudan sınanır.
   */
  function classifyTelemetry(events, context = {}) {
    const list = Array.isArray(events) ? events.filter(Boolean) : [];
    const project = context.project || null;
    const phase = String(context.phase || "idle");
    const activeSkills = Array.isArray(context.activeSkills) ? context.activeSkills.filter(Boolean) : [];
    const capTools = Array.isArray(context.capTools) ? context.capTools.filter(Boolean) : [];
    const hasActionCard = !!context.hasActionCard;
    const workspace = context.workspace || null;

    const buckets = {
      design: { status: "idle", progress: 0, items: [], summary: "Tasarım adımı bekleniyor" },
      skills: { status: "idle", progress: 0, items: [], summary: "Henüz beceri devreye girmedi" },
      mcp: { status: "idle", progress: 0, items: [], summary: "Bağlantılar ve MCP hazır" },
      code: { status: "idle", progress: 0, items: [], summary: "İnşa akışı beklemede" },
      preview: { status: "idle", progress: 0, items: [], summary: "Önizleme proje hazır olduğunda açılır" },
      mail: { status: "idle", progress: 0, items: [], summary: "Mail kutusu hazır" },
      stage: { status: "idle", progress: 0, items: [], summary: "Canlı envanter ve sunum hazır" },
      factory: { status: "idle", progress: 0, items: [], summary: "Uzman Oti asistanları hazır" }
    };

    for (const ev of list) {
      const id = eventBucket(ev);
      const bucket = buckets[id];
      const status = ev.status === "running" ? "running" : ev.status === "error" || ev.status === "failed" ? "error" : "done";
      bucket.items.push({
        id: ev.id || ev.seq || (id + "-" + bucket.items.length),
        text: String(ev.text || ev.title || ev.tool || "İşlem"),
        detail: ev.detail ? String(ev.detail) : "",
        tool: ev.tool ? String(ev.tool) : "",
        status
      });
    }

    // Active skill pills
    if (activeSkills.length) {
      for (const skillId of activeSkills) {
        if (!buckets.skills.items.some((item) => item.text === skillId)) {
          buckets.skills.items.push({
            id: "skill-" + skillId,
            text: String(skillId),
            detail: "Aktif beceri",
            tool: "skill",
            status: project?.busy || phase === "working" ? "running" : "done"
          });
        }
      }
    }

    // Cap / MCP tools invoked in reply
    if (capTools.length) {
      for (const toolName of capTools) {
        const label = typeof toolName === "string" ? toolName : (toolName?.name || toolName?.id || "Araç");
        if (!buckets.mcp.items.some((item) => item.text === label)) {
          buckets.mcp.items.push({
            id: "cap-" + label,
            text: String(label),
            detail: "Kullanılan araç",
            tool: "mcp",
            status: phase === "working" ? "running" : "done"
          });
        }
      }
    }

    // Derive status + progress for each bucket
    for (const id of ["design", "skills", "mcp", "code", "mail", "stage", "factory"]) {
      const b = buckets[id];
      if (b.items.length) {
        const runningCount = b.items.filter((x) => x.status === "running").length;
        const doneCount = b.items.filter((x) => x.status === "done").length;
        const errCount = b.items.filter((x) => x.status === "error").length;
        if (runningCount > 0) {
          b.status = "active";
          b.progress = clamp(Math.round(((doneCount + 0.45 * runningCount) / b.items.length) * 100), 18, 92);
          b.summary = b.items.find((x) => x.status === "running")?.text || "Çalışıyor…";
        } else if (errCount > 0) {
          b.status = "error";
          b.progress = 100;
          b.summary = b.items.find((x) => x.status === "error")?.text || "Kontrol gerekiyor";
        } else {
          b.status = "done";
          b.progress = 100;
          b.summary = doneCount + " adım tamamlandı";
        }
      }
    }

    // Live workspace / mail / factory signals
    if (workspace) {
      if (workspace.mailUrgent > 0 && buckets.mail.status === "idle") {
        buckets.mail.status = "active";
        buckets.mail.progress = 100;
        buckets.mail.summary = `${workspace.mailUrgent} acil · ${workspace.mailUnread || workspace.mailUrgent} okunmamış`;
      } else if (workspace.mailUnread > 0 && buckets.mail.status === "idle") {
        buckets.mail.status = "done";
        buckets.mail.progress = 100;
        buckets.mail.summary = `${workspace.mailUnread} okunmamış e-posta`;
      }
      if (workspace.criticalFindings > 0 && buckets.stage.status === "idle") {
        buckets.stage.status = "error";
        buckets.stage.progress = 100;
        buckets.stage.summary = `${workspace.criticalFindings} kritik SLA uyarısı`;
      } else if (workspace.projects > 0 && buckets.stage.status === "idle") {
        buckets.stage.summary = `${workspace.projects} proje · ${workspace.documents || 0} belge`;
      }
      if (workspace.pendingApprovals > 0 && buckets.factory.status === "idle") {
        buckets.factory.status = "active";
        buckets.factory.progress = 100;
        buckets.factory.summary = `${workspace.pendingApprovals} İnsan Onayı bekliyor`;
      } else if (workspace.dotAgents > 0 && buckets.factory.status === "idle") {
        buckets.factory.summary = `${workspace.dotAgents} uzman Oti aktif`;
      }
    }

    // Build & actionCard live signals
    if (project?.busy) {
      if (buckets.code.status === "idle") {
        buckets.code.status = "active";
        buckets.code.progress = 48;
        buckets.code.summary = "Proje bileşenleri inşa ediliyor…";
      }
      if (buckets.design.status === "idle") {
        buckets.design.status = "active";
        buckets.design.progress = 38;
        buckets.design.summary = "Arayüz ve stil hazırlanıyor…";
      }
      buckets.preview.status = "active";
      buckets.preview.progress = project?.hasDocument ? 76 : 36;
      buckets.preview.summary = "Canlı çıktı güncelleniyor…";
    } else if (project?.error) {
      buckets.preview.status = "error";
      buckets.preview.progress = 100;
      buckets.preview.summary = String(project.error);
    } else if (project?.hasDocument) {
      buckets.preview.status = "done";
      buckets.preview.progress = 100;
      buckets.preview.summary = project.title ? project.title + " · Canlı hazır" : "Canlı önizleme hazır";
    }

    if (hasActionCard && buckets.code.status === "idle") {
      buckets.code.status = "active";
      buckets.code.progress = 60;
      buckets.code.summary = "Onaylanacak adımlar hazır";
    }

    if (phase === "working" && buckets.code.status === "idle" && !project?.busy) {
      buckets.code.status = "active";
      buckets.code.progress = 32;
      buckets.code.summary = "Oti yanıtı ve adımları hazırlıyor…";
    }

    return buckets;
  }

  /**
   * Ekran ölçüsüne göre her pencerenin köşe / yörünge koordinatlarını hesaplar.
   * Dar mobilde yatay taşma olmadan güvenli alana sığdırır.
   */
  function computeSlotLayout(id, viewport, mobile) {
    const def = WINDOW_BY_ID[id] || SPATIAL_WINDOWS[0];
    const vw = Math.max(320, Number(viewport?.width) || 1280);
    const vh = Math.max(460, Number(viewport?.height) || 800);
    const isNarrow = mobile || vw < 760;

    const topSafe = isNarrow ? 104 : 74;
    const bottomSafe = isNarrow ? 156 : 138;
    const availH = Math.max(180, vh - topSafe - bottomSafe);

    if (isNarrow) {
      const margin = 12;
      const w = Math.max(240, Math.min(def.w, vw - margin * 2));
      const h = id === "preview" || id === "mail" || id === "stage" || id === "factory"
        ? clamp(Math.round(availH * 0.76), 220, availH)
        : clamp(Math.round(availH * 0.62), 188, Math.min(340, availH));
      const x = Math.round((vw - w) / 2);
      const y = Math.round(topSafe + Math.max(0, (availH - h) / 2));
      return { x, y, w, h };
    }

    const padX = clamp(Math.round(vw * 0.022), 16, 30);
    const maxColW = Math.max(248, Math.floor((vw - padX * 2 - 260) / 2));
    const w = Math.min(def.w, maxColW);
    const halfH = Math.max(176, Math.floor((availH - 16) / 2));
    const tallWindow = id === "preview" || id === "mail" || id === "stage" || id === "factory";
    const h = id === "preview"
      ? clamp(def.h, 240, Math.min(440, availH))
      : tallWindow
        ? clamp(def.h, 210, Math.min(340, availH))
        : clamp(def.h, 176, Math.min(280, halfH));

    const slots = {
      "top-left": { x: padX, y: topSafe },
      "top-right": { x: vw - w - padX, y: topSafe },
      "bottom-left": { x: padX, y: Math.max(topSafe + 16, vh - bottomSafe - h) },
      "bottom-right": { x: vw - w - padX, y: Math.max(topSafe + 16, vh - bottomSafe - h) },
      "left-center": {
        x: padX,
        y: Math.round(topSafe + Math.max(0, (availH - h) / 2))
      },
      "right-center": {
        x: Math.max(padX, vw - w - padX),
        y: Math.round(topSafe + Math.max(0, (availH - h) / 2))
      },
      "top-center": {
        x: Math.round((vw - w) / 2),
        y: topSafe
      },
      "bottom-center": {
        x: Math.round((vw - w) / 2),
        y: Math.max(topSafe + 16, vh - bottomSafe - h)
      }
    };

    const pos = slots[def.slot] || { x: padX, y: topSafe };
    return {
      x: Math.round(clamp(pos.x, padX, Math.max(padX, vw - w - padX))),
      y: Math.round(clamp(pos.y, topSafe, Math.max(topSafe, vh - bottomSafe - h))),
      w: Math.round(w),
      h: Math.round(h)
    };
  }

  function clampWindowPos(x, y, w, h, viewport, mobile) {
    const vw = Math.max(320, Number(viewport?.width) || 1280);
    const vh = Math.max(460, Number(viewport?.height) || 800);
    const margin = mobile || vw < 760 ? 10 : 12;
    const topMin = mobile || vw < 760 ? 96 : 68;
    const bottomReserve = mobile || vw < 760 ? 148 : 130;
    const maxX = Math.max(margin, vw - w - margin);
    const maxY = Math.max(topMin, vh - bottomReserve - h);
    return {
      x: Math.round(clamp(x, margin, maxX)),
      y: Math.round(clamp(y, topMin, maxY))
    };
  }

  const SPATIAL_LAYOUTS = Object.freeze(["orbit", "wide", "split"]);

  function computeWideLayout(id, viewport, mobile) {
    const vw = Math.max(320, Number(viewport?.width) || 1280);
    const vh = Math.max(460, Number(viewport?.height) || 800);
    const isNarrow = mobile || vw < 760;
    const topSafe = isNarrow ? 104 : 74;
    const bottomSafe = isNarrow ? 148 : 126;
    const targetW = isNarrow ? Math.max(260, vw - 16) : Math.min(Math.max(760, vw - 48), 1180);
    const w = Math.max(260, Math.min(targetW, vw - 16));
    const h = Math.max(250, vh - topSafe - bottomSafe);
    return {
      x: Math.round((vw - w) / 2),
      y: Math.round(topSafe),
      w: Math.round(w),
      h: Math.round(h)
    };
  }

  function computeSplitLayout(ids, viewport, mobile) {
    const first = Array.isArray(ids) && ids[0] ? ids[0] : "design";
    const second = Array.isArray(ids) && ids[1] && ids[1] !== first ? ids[1] : (first === "preview" ? "design" : "preview");
    const vw = Math.max(320, Number(viewport?.width) || 1280);
    const vh = Math.max(460, Number(viewport?.height) || 800);
    const isNarrow = mobile || vw < 860;
    const topSafe = isNarrow ? 104 : 74;
    const bottomSafe = isNarrow ? 148 : 126;
    const availH = Math.max(240, vh - topSafe - bottomSafe);

    if (isNarrow) {
      const gap = 10;
      const margin = 10;
      const w = Math.max(260, vw - margin * 2);
      const paneH = Math.max(120, Math.floor((availH - gap) / 2));
      const x = Math.round((vw - w) / 2);
      return {
        [first]: { x, y: Math.round(topSafe), w: Math.round(w), h: Math.round(paneH) },
        [second]: { x, y: Math.round(topSafe + paneH + gap), w: Math.round(w), h: Math.round(paneH) }
      };
    }

    const padX = 20;
    const gap = 14;
    const totalW = Math.min(vw - padX * 2, 1360);
    const paneW = Math.max(300, Math.floor((totalW - gap) / 2));
    const startX = Math.round((vw - totalW) / 2);
    return {
      [first]: { x: startX, y: Math.round(topSafe), w: paneW, h: Math.round(availH) },
      [second]: { x: Math.round(startX + paneW + gap), y: Math.round(topSafe), w: paneW, h: Math.round(availH) }
    };
  }

  function createInitialWindowState(initialPanel, viewport, mobile) {
    const map = {};
    let z = 30;
    for (const def of SPATIAL_WINDOWS) {
      const box = computeSlotLayout(def.id, viewport, mobile);
      const openInitially =
        (initialPanel === "connections" && def.id === "mcp") ||
        (initialPanel === "preview" && def.id === "preview") ||
        (initialPanel === "mail" && def.id === "mail") ||
        (initialPanel === "stage" && def.id === "stage") ||
        (initialPanel === "factory" && def.id === "factory");
      map[def.id] = {
        id: def.id,
        open: openInitially,
        retracting: false,
        pinned: !!def.defaultPinned || openInitially,
        manual: openInitially,
        dismissed: false,
        touched: false,
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
        z: openInitially ? ++z : 20,
        lastStatus: "idle"
      };
    }
    return map;
  }

  /**
   * Durum makinesi geçişi (Statechart):
   * - Yeni aktif olan işler merkezden otomatik açılır (kullanıcı elle kapatmadıysa).
   * - İşi biten pencereler (autoRetract && !pinned && !manual) retract adayı olarak işaretlenir.
   * - Çalışan pencereler ekranda kalır.
   */
  function syncWindowsWithTelemetry(prev, telemetry, opts = {}) {
    const autoRetract = opts.autoRetract !== false;
    const mobile = !!opts.mobile;
    const viewport = opts.viewport || { width: 1280, height: 800 };
    const next = {};
    const toRetract = [];
    let maxZ = 30;
    for (const key of Object.keys(prev)) maxZ = Math.max(maxZ, prev[key]?.z || 30);

    let changed = false;
    for (const def of SPATIAL_WINDOWS) {
      const id = def.id;
      const cur = prev[id];
      const tel = telemetry[id] || { status: "idle" };
      if (!cur) continue;

      let item = cur;
      const becameActive = tel.status === "active" && cur.lastStatus !== "active";
      const becameDone = tel.status === "done" && cur.lastStatus === "active";

      // Reset dismissal when a brand-new active run starts
      if (becameActive) {
        const box = cur.touched ? { x: cur.x, y: cur.y, w: cur.w, h: cur.h } : computeSlotLayout(id, viewport, mobile);
        item = {
          ...cur,
          open: true,
          retracting: false,
          dismissed: false,
          x: box.x,
          y: box.y,
          w: box.w,
          h: box.h,
          z: ++maxZ,
          lastStatus: tel.status
        };
        changed = true;
      } else if (id === "preview" && tel.status === "done" && cur.lastStatus === "active" && !cur.dismissed) {
        const box = cur.touched ? { x: cur.x, y: cur.y, w: cur.w, h: cur.h } : computeSlotLayout(id, viewport, mobile);
        item = {
          ...cur,
          open: true,
          retracting: false,
          x: box.x,
          y: box.y,
          w: box.w,
          h: box.h,
          z: ++maxZ,
          lastStatus: tel.status
        };
        changed = true;
      } else if (cur.lastStatus !== tel.status) {
        item = { ...cur, lastStatus: tel.status };
        changed = true;
      }

      if (becameDone && autoRetract && !item.pinned && !item.manual && item.open) {
        toRetract.push(id);
      }

      next[id] = item;
    }

    return { state: changed ? next : prev, changed, toRetract };
  }

  // Fibonacci 3D neural sphere geometry (generated once)
  const SPHERE_NODES = (() => {
    const nodes = [];
    const count = 96;
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = golden * i;
      nodes.push({
        x: Math.cos(theta) * r,
        y,
        z: Math.sin(theta) * r,
        seed: (i * 1.618) % (Math.PI * 2)
      });
    }
    return Object.freeze(nodes);
  })();

  const AMBIENT_ORBIT = Object.freeze(
    Array.from({ length: 28 }, (_, i) => ({
      angle: (i / 28) * Math.PI * 2,
      radius: 96 + (i % 7) * 26,
      speed: (0.09 + (i % 5) * 0.035) * (i % 2 === 0 ? 1 : -1),
      size: 1.1 + (i % 3) * 0.55
    }))
  );

  const ZERO_AUDIO = Object.freeze({
    level: 0,
    bass: 0,
    mid: 0,
    treble: 0,
    bands: Object.freeze([0, 0, 0, 0, 0])
  });

  /**
   * AnalyserNode.getByteFrequencyData çıktısından (0..255) normalize [0..1]
   * çok bantlı ses enerjisi (level, bass, mid, treble ve 5 görsel bant) hesaplar.
   */
  function computeAudioEnergy(bins) {
    if (!bins || !bins.length) return ZERO_AUDIO;
    const len = bins.length;
    const bandAvg = (startFrac, endFrac) => {
      const start = Math.max(0, Math.floor(len * startFrac));
      const end = Math.max(start + 1, Math.min(len, Math.ceil(len * endFrac)));
      let sum = 0;
      for (let i = start; i < end; i++) {
        const v = Number(bins[i]) || 0;
        sum += clamp(v, 0, 255);
      }
      return clamp(sum / ((end - start) * 255), 0, 1);
    };

    const bass = bandAvg(0.0, 0.14);
    const mid = bandAvg(0.14, 0.48);
    const treble = bandAvg(0.48, 0.92);
    const level = clamp(bass * 0.34 + mid * 0.46 + treble * 0.2, 0, 1);
    const bands = [
      bandAvg(0.0, 0.1),
      bandAvg(0.1, 0.24),
      bandAvg(0.24, 0.42),
      bandAvg(0.42, 0.65),
      bandAvg(0.65, 0.92)
    ];
    return { level, bass, mid, treble, bands };
  }

  /**
   * Mikrofon veya mevcut MediaStream için WebAudio AnalyserNode bağlantısı kurar.
   * İzin reddedilir veya tarayıcı desteklemezse hata fırlatmadan null döner.
   */
  async function createVoiceAnalyser(opts = {}) {
    const AudioCtx = opts.AudioContextCtor || root.AudioContext || root.webkitAudioContext;
    const mediaDevices = opts.mediaDevices || root.navigator?.mediaDevices;
    if (!AudioCtx) return null;

    let stream = opts.stream || null;
    let ownsStream = false;
    if (!stream) {
      if (!mediaDevices?.getUserMedia) return null;
      try {
        stream = await mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
        ownsStream = true;
      } catch {
        return null;
      }
    }

    let audioCtx = null;
    let source = null;
    let analyser = null;
    try {
      audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
        await audioCtx.resume().catch(() => {});
      }
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);
    } catch {
      if (ownsStream) stream?.getTracks?.().forEach((tr) => tr.stop());
      try { audioCtx?.close?.(); } catch {}
      return null;
    }

    const freqData = new Uint8Array(analyser.frequencyBinCount);
    let stopped = false;

    return {
      analyser,
      sample() {
        if (stopped) return ZERO_AUDIO;
        try {
          analyser.getByteFrequencyData(freqData);
          return computeAudioEnergy(freqData);
        } catch {
          return ZERO_AUDIO;
        }
      },
      stop() {
        if (stopped) return;
        stopped = true;
        try { source?.disconnect?.(); } catch {}
        try { analyser?.disconnect?.(); } catch {}
        if (ownsStream) {
          try { stream?.getTracks?.().forEach((tr) => tr.stop()); } catch {}
        }
        try { audioCtx?.close?.(); } catch {}
      }
    };
  }

  function createDotSpatial({ React, html, Icon, api }) {
    const { useState, useEffect, useRef, useMemo, useCallback } = React;

    function DotSpatialStage({
      mobile,
      initialPanel,
      initialLayout = "orbit",
      onReturnToChat = null,
      pendingNb3 = null,
      onConsumeNb3 = null,
      phase,
      voice,
      audioStream,
      label,
      project,
      transcript,
      request,
      reply,
      activity,
      actionCard,
      rawActivities,
      activeSkills,
      capTools,
      previewSource,
      connectionsNode,
      onVerify,
      onPublish,
      onBuild,
      openRealtime,
      openStage,
      openFactory,
      account,
      isAdmin,
      pending,
      canHear,
      scrollRef,
      close,
      headerExtra,
      footerNode
    }) {
      const stageRef = useRef(null);
      const canvasRef = useRef(null);
      const orbRef = useRef(null);
      const analyserRef = useRef(null);
      const pointerRef = useRef({ nx: 0, ny: 0 });
      const retractTimers = useRef(new Map());
      const lastNb3KeyRef = useRef({ key: "", at: 0 });
      const [audioLive, setAudioLive] = useState(false);
      const [nbPrompt, setNbPrompt] = useState("");
      const [nbModel, setNbModel] = useState("auto");
      const [nbAspect, setNbAspect] = useState("16:9");
      const [nbStyle, setNbStyle] = useState("spatial");
      const [nbResolution, setNbResolution] = useState("2K");
      const [nbBackground, setNbBackground] = useState("AUTO");
      const [nbTask, setNbTask] = useState("GENERATE");
      const [nbBusy, setNbBusy] = useState(false);
      const [nbError, setNbError] = useState("");
      const [nbStatus, setNbStatus] = useState("");
      const [nbImages, setNbImages] = useState([]);
      const [nbLightbox, setNbLightbox] = useState(null);
      const [nbCatalog,setNbCatalog] = useState(null);
      const nbProvider = root.__gmConversation?.getContext?.()?.provider === "openai" ? "openai" : "gitmapp";
      const nbScope = String(account || "guest") + ":" + String(project?.id || "");
      const nbGeneration = useRef(0),nbScopeRef = useRef(nbScope);nbScopeRef.current = nbScope;
      useEffect(() => {
        let active = true;setNbCatalog(null);
        if(api && account)api("GET","/api/media/openai-image/models?provider=" + nbProvider).then(data => {
          if(active)setNbCatalog(root.GitmappOpenAIWorkspace.imageCatalog(data));
        }).catch(error => {if(active)setNbCatalog({models:[],available:false,error:error.message || "Görsel motoru şu anda hazırlanamadı."})});
        return () => {active = false;};
      },[api,account,nbProvider]);
      useEffect(() => {nbGeneration.current++;setNbImages([]);setNbLightbox(null);setNbBusy(false);return () => {nbGeneration.current++;};},[nbScope,nbProvider]);
      const nbCaps = (nbCatalog?.models?.find(model => model.id === nbModel) || nbCatalog?.models?.[0])?.capabilities || {};


      // Unified 3D Mail / Envanter-Sunum / Dot Fabrikası live state
      const [mailFolder, setMailFolder] = useState("all");
      const [mailData, setMailData] = useState({ messages: [], summary: null, loading: false, syncing: false, error: "", activeId: null, detailSummary: "" });
      const [invData, setInvData] = useState({ counts: null, notes: [], loading: false, busy: "", error: "", statusMsg: "" });
      const [quickNote, setQuickNote] = useState("");
      const [factoryData, setFactoryData] = useState({ agents: [], approvals: [], summary: null, loading: false, busy: "", error: "", activeAgentId: "", reply: "" });
      const [factoryCmd, setFactoryCmd] = useState("");

      const [viewport, setViewport] = useState(() => ({
        width: typeof window !== "undefined" ? window.innerWidth : 1280,
        height: typeof window !== "undefined" ? window.innerHeight : 800
      }));
      const [autoRetract, setAutoRetract] = useState(true);
      const [layoutMode, setLayoutMode] = useState(() => (SPATIAL_LAYOUTS.includes(initialLayout) ? initialLayout : "orbit"));
      const [splitPair, setSplitPair] = useState(["design", "preview"]);
      const [focusedId, setFocusedId] = useState(() => {
        if (pendingNb3) return "design";
        if (initialLayout !== "wide") return null;
        if (initialPanel === "connections") return "mcp";
        if (initialPanel === "preview" && previewSource) return "preview";
        if (initialPanel === "design") return "design";
        return null;
      });
      const [tiltMap, setTiltMap] = useState({});
      const [draggingId, setDraggingId] = useState(null);
      const [winMap, setWinMap] = useState(() => createInitialWindowState(initialPanel, viewport, mobile));
      const winMapRef = useRef(winMap);
      winMapRef.current = winMap;

      const workspaceTelemetry = useMemo(() => ({
        mailUrgent: mailData.summary?.urgent ?? invData.counts?.mailUrgent ?? 0,
        mailUnread: mailData.summary?.unread ?? invData.counts?.mailUnread ?? 0,
        pendingApprovals: factoryData.summary?.pendingApprovals ?? invData.counts?.dotPendingApprovals ?? 0,
        dotAgents: factoryData.summary?.agents ?? invData.counts?.dotAgents ?? 0,
        criticalFindings: invData.counts?.criticalFindings ?? 0,
        projects: invData.counts?.projects ?? 0,
        documents: invData.counts?.documents ?? 0
      }), [mailData.summary, invData.counts, factoryData.summary]);

      const telemetry = useMemo(() => {
        const base = classifyTelemetry(rawActivities, {
          project,
          phase,
          activeSkills,
          capTools,
          hasActionCard: !!actionCard,
          workspace: workspaceTelemetry
        });
        if (nbBusy) {
          base.design = {
            ...base.design,
            status: "active",
            progress: 64,
            summary: "Görsel Stüdyosu görsel üretiyor…"
          };
        } else if (nbImages.length && base.design.status === "idle") {
          base.design = {
            ...base.design,
            status: "done",
            progress: 100,
            summary: nbImages.length + " stüdyo görseli hazır"
          };
        }
        return base;
      }, [rawActivities, project?.busy, project?.hasDocument, project?.error, project?.title, phase, activeSkills, capTools, !!actionCard, nbBusy, nbImages.length, workspaceTelemetry]);

      const loadMail = useCallback(async (folder = mailFolder) => {
        if (!api) return;
        setMailData((prev) => ({ ...prev, loading: true, error: "" }));
        try {
          const res = await api("GET", `/api/me/mail/inbox?folder=${encodeURIComponent(folder)}&limit=12`);
          setMailData((prev) => ({
            ...prev,
            messages: res?.messages || [],
            summary: res?.summary || prev.summary,
            loading: false,
            error: ""
          }));
        } catch (err) {
          setMailData((prev) => ({ ...prev, loading: false, error: err?.message || "Mail kutusu yüklenemedi." }));
        }
      }, [api, mailFolder]);

      const syncMailNow = useCallback(async () => {
        if (!api || mailData.syncing) return;
        setMailData((prev) => ({ ...prev, syncing: true, error: "" }));
        try {
          await api("POST", "/api/me/mail/sync", {});
          await loadMail(mailFolder);
        } catch (err) {
          setMailData((prev) => ({ ...prev, error: err?.message || "E-posta eşitlemesi başarısız." }));
        } finally {
          setMailData((prev) => ({ ...prev, syncing: false }));
        }
      }, [api, mailData.syncing, loadMail, mailFolder]);

      const summarizeMailItem = useCallback(async (msg) => {
        if (!api || !msg?.id) return;
        setMailData((prev) => ({ ...prev, activeId: msg.id, detailSummary: "Özetleniyor…" }));
        try {
          const res = await api("POST", `/api/me/mail/messages/${encodeURIComponent(msg.id)}/summarize`, {});
          setMailData((prev) => ({
            ...prev,
            detailSummary: res?.summary || msg.summary || msg.snippet || "Özet hazır."
          }));
        } catch (err) {
          setMailData((prev) => ({ ...prev, detailSummary: err?.message || "Özet alınamadı." }));
        }
      }, [api]);

      const loadInventory = useCallback(async () => {
        if (!api || !isAdmin) return;
        setInvData((prev) => ({ ...prev, loading: true, error: "" }));
        try {
          const res = await api("GET", "/api/admin/dot/inventory?scope=all");
          setInvData((prev) => ({
            ...prev,
            counts: res?.counts || null,
            notes: res?.documents?.notes || [],
            loading: false,
            error: ""
          }));
        } catch (err) {
          setInvData((prev) => ({ ...prev, loading: false, error: err?.message || "Envanter alınamadı." }));
        }
      }, [api, isAdmin]);

      const saveQuickNote = useCallback(async (event) => {
        event?.preventDefault?.();
        const body = quickNote.trim();
        if (!api || !isAdmin || body.length < 2) return;
        setInvData((prev) => ({ ...prev, busy: "note", error: "", statusMsg: "" }));
        try {
          await api("POST", "/api/admin/dot/notes", {
            title: body.slice(0, 64),
            body,
            tags: ["uzamsal"]
          });
          setQuickNote("");
          setInvData((prev) => ({ ...prev, busy: "", statusMsg: "Not kaydedildi." }));
          loadInventory();
        } catch (err) {
          setInvData((prev) => ({ ...prev, busy: "", error: err?.message || "Not kaydedilemedi." }));
        }
      }, [api, isAdmin, quickNote, loadInventory]);

      const runOpsScan = useCallback(async () => {
        if (!api || !isAdmin) return;
        setInvData((prev) => ({ ...prev, busy: "scan", error: "", statusMsg: "" }));
        try {
          const res = await api("POST", "/api/admin/dot/ops-scan", {});
          setInvData((prev) => ({ ...prev, busy: "", statusMsg: res?.summary || "Operasyon taraması tamamlandı." }));
          loadInventory();
        } catch (err) {
          setInvData((prev) => ({ ...prev, busy: "", error: err?.message || "Tarama başarısız." }));
        }
      }, [api, isAdmin, loadInventory]);

      const generateStageDeck = useCallback(async () => {
        if (!api || !isAdmin) return;
        setInvData((prev) => ({ ...prev, busy: "deck", error: "", statusMsg: "" }));
        try {
          await api("POST", "/api/admin/dot/presentations/generate", { topic: "Canlı Yönetici Özeti", theme: "editorial" });
          setInvData((prev) => ({ ...prev, busy: "", statusMsg: "Sunum hazırlandı." }));
          if (typeof openStage === "function") openStage("sunum");
          else if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("gm:dot-stage", { detail: { view: "sunum" } }));
        } catch (err) {
          setInvData((prev) => ({ ...prev, busy: "", error: err?.message || "Sunum üretilemedi." }));
        }
      }, [api, isAdmin, openStage]);

      const loadFactory = useCallback(async () => {
        if (!api || !account) return;
        setFactoryData((prev) => ({ ...prev, loading: true, error: "" }));
        try {
          const res = await api("GET", "/api/dot-factory/state");
          const agents = res?.agents || [];
          setFactoryData((prev) => ({
            ...prev,
            agents,
            approvals: res?.approvals || [],
            summary: res?.summary || null,
            activeAgentId: prev.activeAgentId && agents.some((a) => a.id === prev.activeAgentId) ? prev.activeAgentId : (agents[0]?.id || ""),
            loading: false,
            error: ""
          }));
        } catch (err) {
          setFactoryData((prev) => ({ ...prev, loading: false, error: err?.message || "Oti Fabrikası yüklenemedi." }));
        }
      }, [api, account]);

      const decideFactoryApproval = useCallback(async (approvalId, decision) => {
        if (!api || !account || !approvalId) return;
        setFactoryData((prev) => ({ ...prev, busy: approvalId, error: "" }));
        try {
          await api("POST", `/api/dot-factory/approvals/${encodeURIComponent(approvalId)}/decide`, { decision });
          await loadFactory();
        } catch (err) {
          setFactoryData((prev) => ({ ...prev, error: err?.message || "Onay işlenemedi." }));
        } finally {
          setFactoryData((prev) => ({ ...prev, busy: "" }));
        }
      }, [api, account, loadFactory]);

      const speakToFactoryAgent = useCallback(async (event) => {
        event?.preventDefault?.();
        const text = factoryCmd.trim();
        const aid = factoryData.activeAgentId;
        if (!api || !account || !aid || text.length < 2) return;
        setFactoryData((prev) => ({ ...prev, busy: "speak", error: "" }));
        try {
          const res = await api("POST", `/api/dot-factory/agents/${encodeURIComponent(aid)}/speak`, { text });
          setFactoryCmd("");
          setFactoryData((prev) => ({
            ...prev,
            busy: "",
            reply: res?.reply || res?.message || "Komut işlendi."
          }));
          loadFactory();
        } catch (err) {
          setFactoryData((prev) => ({ ...prev, busy: "", error: err?.message || "Komut iletilemedi." }));
        }
      }, [api, account, factoryCmd, factoryData.activeAgentId, loadFactory]);

      // Lazy-load window data when a unified 3D window opens
      useEffect(() => {
        if (winMap.mail?.open && !winMap.mail?.retracting && account) loadMail(mailFolder);
      }, [winMap.mail?.open, mailFolder, account, loadMail]);

      useEffect(() => {
        if (winMap.stage?.open && !winMap.stage?.retracting && isAdmin) loadInventory();
      }, [winMap.stage?.open, isAdmin, loadInventory]);

      useEffect(() => {
        if (winMap.factory?.open && !winMap.factory?.retracting && account) loadFactory();
      }, [winMap.factory?.open, account, loadFactory]);
      const telemetryRef = useRef(telemetry);
      telemetryRef.current = telemetry;

      const phaseRef = useRef(phase);
      phaseRef.current = phase;
      const busyRef = useRef(!!project?.busy);
      busyRef.current = !!project?.busy;

      const transferToCanvas = useCallback((img) => {
        if (!img?.data || typeof window === "undefined") return;
        const payload = {
          url: img.data,
          dataUrl: img.data,
          data: img.data,
          src: "Görsel Stüdyosu",
          name: String(img.prompt || img.label || "Görsel Stüdyosu").slice(0, 44),
          title: img.label || "Görsel Stüdyosu",
          alt: String(img.prompt || img.label || "Görsel Stüdyosu").slice(0, 140),
          label: img.label || "Görsel Stüdyosu",
          prompt: img.prompt || "",
          mimeType: img.mimeType || "image/png"
        };
        window.__gmPendingCanvasAsset = payload;
        window.dispatchEvent(new CustomEvent("gm:canvas-add-asset", { detail: payload }));
        setNbStatus("Tasarım Sahnesine aktarıldı.");
      }, []);

      const runNanoBanana = useCallback(async (overrideOpts = null) => {
        if (!api) return;
        const opts = overrideOpts && typeof overrideOpts === "object" ? overrideOpts : {};
        const prompt = String(opts.prompt != null ? opts.prompt : nbPrompt).trim();
        if (prompt.length < 3) {
          setNbError("Üretilecek görseli kısaca tarif et.");
          return;
        }
        const model = root.GitmappOpenAIWorkspace.imageModel(opts.model || nbModel,nbCatalog);
        if(!nbCatalog?.available){setNbError(nbCatalog?.error || "Önce görsel motorunun hazırlanmasını bekle.");return;}
        const aspect = String(opts.aspect || nbAspect || "16:9");
        const style = String(opts.style || nbStyle || "spatial");
        const background = String(opts.background || nbBackground || "AUTO");
        const resolution = String(opts.resolution || nbResolution || "2K");
        const task = String(opts.task || nbTask || "GENERATE");
        const refRaw = typeof opts.referenceImage === "string" && /^data:image\/(?:png|jpeg|webp);base64,/i.test(opts.referenceImage)
          ? opts.referenceImage
          : "";

        if(task === "UPSCALE" && !refRaw){setNbError("Büyütmek için galerideki bir görselin Yükselt düğmesini kullan.");return;}
        const ticket = ++nbGeneration.current, scope = nbScope;
        setNbBusy(true);
        setNbError("");
        setNbStatus("");
        try {
          const result = await api("POST", "/api/media/openai-image", {
            provider: nbProvider,
            prompt,
            model,
            aspect,
            style,
            background,
            resolution,
            task,
            ...(refRaw ? { referenceImage: refRaw } : {})
          });
          if(ticket !== nbGeneration.current || scope !== nbScopeRef.current)return;
          if(result.remainingCredits != null)root.dispatchEvent(new CustomEvent("gm:credits",{detail:{credits:result.remainingCredits,spent:result.credits||0}}));
          const created = (result?.images || []).map((img, idx) => ({
            assetId: img.assetId,
            id: Date.now() + "-" + idx,
            data: img.data,
            mimeType: img.mimeType || "image/png",
            label: result.label || "Görsel Stüdyosu",
            aspect: result.aspect || aspect,
            resolution: result.resolution || resolution,
            background: result.background || background,
            task: result.task || task,
            fallbackFrom: result.fallbackFrom || null,
            servedModel: result.servedModel || result.model || model,
            layers: Array.isArray(result.layers) ? result.layers : [],
            prompt
          }));
          if (created.length) {
            setNbImages((prev) => [...created, ...prev].slice(0, 8));
            if (opts.prompt == null) setNbPrompt("");
            else setNbPrompt(prompt);
            setNbStatus(
              result?.fallbackFrom
                ? `${result.label || "Görsel Stüdyosu"} ile üretildi.`
                : `${created[0].label} hazır (${created[0].resolution || "HD"}).`
            );
          }
        } catch (err) {
          if(ticket === nbGeneration.current && scope === nbScopeRef.current)setNbError(err?.message || "Görsel üretimi tamamlanamadı.");
        } finally {
          if(ticket === nbGeneration.current && scope === nbScopeRef.current)setNbBusy(false);
        }
      }, [api, nbPrompt, nbModel, nbAspect, nbStyle, nbBackground, nbResolution, nbTask, nbCatalog, nbProvider, nbScope]);

      const generateNanoBanana = useCallback(async (event) => {
        event?.preventDefault?.();
        if (nbBusy) return;
        await runNanoBanana();
      }, [nbBusy, runNanoBanana]);

      // Live WebAudio AnalyserNode lifecycle: connects only on explicit external audioStream to avoid dual-mic contention with SpeechRecognition
      useEffect(() => {
        if (!audioStream) {
          if (analyserRef.current) {
            analyserRef.current.stop();
            analyserRef.current = null;
          }
          setAudioLive(false);
          return;
        }
        let cancelled = false;
        let handle = null;
        const onPageHide = () => {
          handle?.stop?.();
          if (analyserRef.current === handle) analyserRef.current = null;
          setAudioLive(false);
        };
        if (typeof window !== "undefined") window.addEventListener("pagehide", onPageHide);
        createVoiceAnalyser({ stream: audioStream }).then((created) => {
          if (cancelled) {
            created?.stop?.();
            return;
          }
          handle = created;
          analyserRef.current = created;
          setAudioLive(!!created);
        });
        return () => {
          cancelled = true;
          if (typeof window !== "undefined") window.removeEventListener("pagehide", onPageHide);
          handle?.stop?.();
          if (analyserRef.current && analyserRef.current === handle) analyserRef.current = null;
          setAudioLive(false);
        };
      }, [audioStream]);

      // Measure stage dimensions accurately
      useEffect(() => {
        const update = () => {
          const el = stageRef.current;
          const width = el?.clientWidth || window.innerWidth;
          const height = el?.clientHeight || window.innerHeight;
          setViewport((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
        };
        update();
        window.addEventListener("resize", update);
        const ro = typeof ResizeObserver === "function" && stageRef.current ? new ResizeObserver(update) : null;
        if (ro && stageRef.current) ro.observe(stageRef.current);
        return () => {
          window.removeEventListener("resize", update);
          ro?.disconnect();
        };
      }, []);

      // Keep untouched, wide, and split windows aligned on viewport changes
      useEffect(() => {
        setWinMap((prev) => {
          let changed = false;
          const next = { ...prev };
          const splitBoxes = layoutMode === "split" ? computeSplitLayout(splitPair, viewport, mobile) : null;
          for (const def of SPATIAL_WINDOWS) {
            const cur = prev[def.id];
            if (!cur) continue;
            if (layoutMode === "split" && splitBoxes?.[def.id]) {
              const box = splitBoxes[def.id];
              if (!cur.open || cur.retracting || cur.x !== box.x || cur.y !== box.y || cur.w !== box.w || cur.h !== box.h) {
                next[def.id] = { ...cur, ...box, open: true, retracting: false, touched: true };
                changed = true;
              }
            } else if (focusedId === def.id) {
              const box = computeWideLayout(def.id, viewport, mobile);
              if (!cur.open || cur.retracting || cur.x !== box.x || cur.y !== box.y || cur.w !== box.w || cur.h !== box.h) {
                next[def.id] = { ...cur, ...box, open: true, retracting: false, touched: true };
                changed = true;
              }
            } else if (!cur.touched) {
              const box = computeSlotLayout(def.id, viewport, mobile);
              if (cur.x !== box.x || cur.y !== box.y || cur.w !== box.w || cur.h !== box.h) {
                next[def.id] = { ...cur, ...box };
                changed = true;
              }
            } else {
              const clamped = clampWindowPos(cur.x, cur.y, cur.w, cur.h, viewport, mobile);
              if (cur.x !== clamped.x || cur.y !== clamped.y) {
                next[def.id] = { ...cur, ...clamped };
                changed = true;
              }
            }
          }
          return changed ? next : prev;
        });
      }, [viewport.width, viewport.height, mobile, focusedId, layoutMode, splitPair]);

      const closeWindow = useCallback((id) => {
        const timer = retractTimers.current.get(id);
        if (timer) {
          clearTimeout(timer);
          retractTimers.current.delete(id);
        }
        setFocusedId((cur) => {
          if (cur === id) setLayoutMode((m) => (m === "wide" ? "orbit" : m));
          return cur === id ? null : cur;
        });
        setWinMap((prev) => {
          const cur = prev[id];
          if (!cur || !cur.open) return prev;
          return { ...prev, [id]: { ...cur, retracting: true, manual: false, dismissed: true } };
        });
        const hideTimer = setTimeout(() => {
          setWinMap((prev) => {
            const cur = prev[id];
            if (!cur || !cur.retracting) return prev;
            return { ...prev, [id]: { ...cur, open: false, retracting: false } };
          });
          retractTimers.current.delete("hide-" + id);
        }, 320);
        retractTimers.current.set("hide-" + id, hideTimer);
      }, []);

      const focusWindow = useCallback((id) => {
        if (!WINDOW_BY_ID[id]) return;
        const box = computeWideLayout(id, viewport, mobile);
        setLayoutMode("wide");
        setFocusedId(id);
        setWinMap((prev) => {
          const cur = prev[id];
          if (!cur) return prev;
          let maxZ = 30;
          for (const key of Object.keys(prev)) maxZ = Math.max(maxZ, prev[key]?.z || 30);
          return {
            ...prev,
            [id]: {
              ...cur,
              savedBox: cur.savedBox || { x: cur.x, y: cur.y, w: cur.w, h: cur.h, touched: cur.touched },
              ...box,
              open: true,
              retracting: false,
              manual: true,
              dismissed: false,
              touched: true,
              z: ++maxZ
            }
          };
        });
      }, [viewport, mobile]);

      const openWindow = useCallback((id, asManual = true) => {
        const existingTimer = retractTimers.current.get(id);
        if (existingTimer) {
          clearTimeout(existingTimer);
          retractTimers.current.delete(id);
        }
        const hideTimer = retractTimers.current.get("hide-" + id);
        if (hideTimer) {
          clearTimeout(hideTimer);
          retractTimers.current.delete("hide-" + id);
        }
        if (layoutMode === "wide") {
          focusWindow(id);
          return;
        }
        setWinMap((prev) => {
          let maxZ = 30;
          for (const key of Object.keys(prev)) maxZ = Math.max(maxZ, prev[key]?.z || 30);
          const cur = prev[id];
          if (!cur) return prev;
          const isNarrow = mobile || viewport.width < 760;
          const box = cur.touched ? { x: cur.x, y: cur.y, w: cur.w, h: cur.h } : computeSlotLayout(id, viewport, mobile);
          const next = { ...prev };
          // On narrow phone screens, avoid stacking multiple opaque floating windows on top of each other
          if (isNarrow) {
            for (const other of SPATIAL_WINDOWS) {
              if (other.id !== id && next[other.id]?.open) {
                next[other.id] = { ...next[other.id], open: false, retracting: false, manual: false };
              }
            }
          }
          next[id] = {
            ...cur,
            ...box,
            open: true,
            retracting: false,
            manual: asManual ? true : cur.manual,
            dismissed: false,
            z: ++maxZ
          };
          return next;
        });
      }, [layoutMode, focusWindow, mobile, viewport]);

      const toggleWindow = useCallback((id) => {
        const cur = winMapRef.current[id];
        if (cur?.open && !cur.retracting) closeWindow(id);
        else openWindow(id, true);
      }, [closeWindow, openWindow]);

      const togglePin = useCallback((id) => {
        const timer = retractTimers.current.get(id);
        if (timer) {
          clearTimeout(timer);
          retractTimers.current.delete(id);
        }
        setWinMap((prev) => {
          const cur = prev[id];
          if (!cur) return prev;
          return { ...prev, [id]: { ...cur, pinned: !cur.pinned } };
        });
      }, []);

      const toggleFocus = useCallback((id) => {
        setFocusedId((prevFocused) => {
          const nextFocused = prevFocused === id ? null : id;
          setLayoutMode(nextFocused ? "wide" : "orbit");
          setWinMap((prev) => {
            const cur = prev[id];
            if (!cur) return prev;
            let maxZ = 30;
            for (const key of Object.keys(prev)) maxZ = Math.max(maxZ, prev[key]?.z || 30);
            if (nextFocused === id) {
              const box = computeWideLayout(id, viewport, mobile);
              return {
                ...prev,
                [id]: {
                  ...cur,
                  savedBox: cur.savedBox || { x: cur.x, y: cur.y, w: cur.w, h: cur.h, touched: cur.touched },
                  ...box,
                  open: true,
                  retracting: false,
                  manual: true,
                  dismissed: false,
                  touched: true,
                  z: ++maxZ
                }
              };
            }
            const back = cur.savedBox || { ...computeSlotLayout(id, viewport, mobile), touched: false };
            return {
              ...prev,
              [id]: { ...cur, x: back.x, y: back.y, w: back.w, h: back.h, touched: !!back.touched, savedBox: null }
            };
          });
          return nextFocused;
        });
      }, [mobile, viewport]);

      const arrangeCorners = useCallback(() => {
        setLayoutMode("orbit");
        setFocusedId(null);
        setWinMap((prev) => {
          const next = { ...prev };
          for (const def of SPATIAL_WINDOWS) {
            const cur = prev[def.id];
            if (!cur) continue;
            const box = computeSlotLayout(def.id, viewport, mobile);
            next[def.id] = { ...cur, ...box, touched: false, savedBox: null };
          }
          return next;
        });
      }, [viewport, mobile]);

      const applyLayoutMode = useCallback((nextMode, preferredId = "") => {
        const mode = SPATIAL_LAYOUTS.includes(nextMode) ? nextMode : "orbit";
        if (mode === "orbit") {
          arrangeCorners();
          return;
        }
        if (mode === "wide") {
          const firstOpen = SPATIAL_WINDOWS.find((d) => winMapRef.current[d.id]?.open && !winMapRef.current[d.id]?.retracting)?.id;
          const target = WINDOW_BY_ID[preferredId] ? preferredId : (focusedId || firstOpen || "design");
          focusWindow(target);
          return;
        }
        const first = WINDOW_BY_ID[preferredId] ? preferredId : (focusedId || "design");
        const second = first === "preview" ? "design" : "preview";
        const pair = [first, second];
        const boxes = computeSplitLayout(pair, viewport, mobile);
        setSplitPair(pair);
        setLayoutMode("split");
        setFocusedId(null);
        setWinMap((prev) => {
          const next = { ...prev };
          let maxZ = 40;
          for (const def of SPATIAL_WINDOWS) {
            const cur = prev[def.id];
            if (!cur) continue;
            if (boxes[def.id]) {
              next[def.id] = {
                ...cur,
                ...boxes[def.id],
                open: true,
                retracting: false,
                manual: true,
                dismissed: false,
                touched: true,
                z: ++maxZ
              };
            } else if (cur.open) {
              next[def.id] = { ...cur, open: false, retracting: false };
            }
          }
          return next;
        });
      }, [arrangeCorners, focusWindow, focusedId, viewport, mobile]);

      useEffect(() => {
        if (initialLayout === "wide" || initialLayout === "split") {
          const preferred = initialPanel === "connections" ? "mcp" : initialPanel === "preview" ? "preview" : "design";
          applyLayoutMode(initialLayout, preferred);
        }
      }, [initialLayout]);

      useEffect(() => {
        if (typeof window === "undefined") return;
        const onSpatialCmd = (event) => {
          const detail = event?.detail || {};
          const target = String(detail.id || "").trim();
          const reqLayout = SPATIAL_LAYOUTS.includes(detail.layout) ? detail.layout : "";
          if (reqLayout === "split") {
            applyLayoutMode("split", WINDOW_BY_ID[target] ? target : "");
            return;
          }
          if (!WINDOW_BY_ID[target]) {
            if (reqLayout) applyLayoutMode(reqLayout);
            return;
          }
          if (detail.focus || reqLayout === "wide") {
            focusWindow(target);
          } else {
            openWindow(target, true);
          }
        };
        const onLayoutCmd = (event) => {
          const detail = event?.detail || {};
          applyLayoutMode(detail.layout || "orbit", detail.window || "");
        };
        const onNb3Cmd = (event) => {
          const detail = event?.detail || {};
          const prompt = String(detail.prompt || "").trim();
          if (prompt.length < 3) return;
          const sig = `${prompt}|${detail.model || ""}|${detail.background || ""}|${detail.resolution || ""}|${detail.task || ""}`;
          const now = Date.now();
          if (lastNb3KeyRef.current.key === sig && now - lastNb3KeyRef.current.at < 1500) return;
          lastNb3KeyRef.current = { key: sig, at: now };
          if (detail.model) setNbModel(String(detail.model));
          if (detail.aspect) setNbAspect(String(detail.aspect));
          if (detail.style) setNbStyle(String(detail.style));
          if (detail.background) setNbBackground(String(detail.background));
          if (detail.resolution) setNbResolution(String(detail.resolution));
          if (detail.task) setNbTask(String(detail.task));
          focusWindow("design");
          void runNanoBanana(detail);
        };
        window.addEventListener("gm:dot-spatial-window", onSpatialCmd);
        window.addEventListener("gm:dot-spatial-layout", onLayoutCmd);
        window.addEventListener("gm:dot-nb3-generate", onNb3Cmd);
        return () => {
          window.removeEventListener("gm:dot-spatial-window", onSpatialCmd);
          window.removeEventListener("gm:dot-spatial-layout", onLayoutCmd);
          window.removeEventListener("gm:dot-nb3-generate", onNb3Cmd);
        };
      }, [openWindow, focusWindow, applyLayoutMode, runNanoBanana]);

      useEffect(() => {
        if (!pendingNb3 || typeof pendingNb3 !== "object" || !String(pendingNb3.prompt || "").trim()) return;
        const prompt = String(pendingNb3.prompt || "").trim();
        const sig = `${prompt}|${pendingNb3.model || ""}|${pendingNb3.background || ""}|${pendingNb3.resolution || ""}|${pendingNb3.task || ""}`;
        const now = Date.now();
        onConsumeNb3?.();
        if (lastNb3KeyRef.current.key === sig && now - lastNb3KeyRef.current.at < 1500) return;
        lastNb3KeyRef.current = { key: sig, at: now };
        if (pendingNb3.model) setNbModel(String(pendingNb3.model));
        if (pendingNb3.aspect) setNbAspect(String(pendingNb3.aspect));
        if (pendingNb3.style) setNbStyle(String(pendingNb3.style));
        if (pendingNb3.background) setNbBackground(String(pendingNb3.background));
        if (pendingNb3.resolution) setNbResolution(String(pendingNb3.resolution));
        if (pendingNb3.task) setNbTask(String(pendingNb3.task));
        focusWindow("design");
        void runNanoBanana(pendingNb3);
      }, [pendingNb3, onConsumeNb3, focusWindow, runNanoBanana]);

      const bringToFront = useCallback((id) => {
        setWinMap((prev) => {
          let maxZ = 30;
          for (const key of Object.keys(prev)) maxZ = Math.max(maxZ, prev[key]?.z || 30);
          const cur = prev[id];
          if (!cur || cur.z >= maxZ) return prev;
          return { ...prev, [id]: { ...cur, z: maxZ + 1 } };
        });
      }, []);

      // Sync window lifecycle with real live telemetry
      useEffect(() => {
        const result = syncWindowsWithTelemetry(winMapRef.current, telemetry, { autoRetract, mobile, viewport });
        if (result.changed) setWinMap(result.state);
        for (const id of result.toRetract) {
          if (retractTimers.current.has(id)) continue;
          const t = setTimeout(() => {
            retractTimers.current.delete(id);
            const latest = winMapRef.current[id];
            const tel = telemetryRef.current[id];
            if (latest && latest.open && !latest.pinned && !latest.manual && tel?.status === "done") {
              closeWindow(id);
            }
          }, 3400);
          retractTimers.current.set(id, t);
        }
      }, [telemetry, autoRetract, mobile, viewport, closeWindow]);

      // Clean up timers on unmount
      useEffect(() => {
        return () => {
          for (const timer of retractTimers.current.values()) clearTimeout(timer);
          retractTimers.current.clear();
        };
      }, []);

      // 3D Procedural Dot Brain + Live Glowing Neural Conduits Canvas Loop
      useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let raf = 0;
        const start = performance.now();
        const reduced = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        function draw(now) {
          raf = requestAnimationFrame(draw);
          if (document.hidden) return;

          const width = stageRef.current?.clientWidth || window.innerWidth;
          const height = stageRef.current?.clientHeight || window.innerHeight;
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const cw = Math.round(width * dpr);
          const ch = Math.round(height * dpr);
          if (canvas.width !== cw || canvas.height !== ch) {
            canvas.width = cw;
            canvas.height = ch;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, width, height);

          const t = (now - start) * 0.001;
          const activePhase = phaseRef.current;
          const isBusy = busyRef.current || activePhase === "working";
          const isSpeaking = activePhase === "speaking" || activePhase === "listening";
          const audio = analyserRef.current ? analyserRef.current.sample() : ZERO_AUDIO;
          const hasLiveAudio = audio.level > 0.015;
          const energy = (isBusy ? 1.45 : isSpeaking ? 1.3 : 0.85) + audio.level * 1.45;

          const cx = width / 2 + pointerRef.current.nx * 12;
          const cy = height * (width < 760 ? 0.42 : 0.46) + pointerRef.current.ny * 10;
          const baseRadius = (width < 760 ? 52 : 70)
            + (reduced ? 0 : Math.sin(t * 2.1) * 3.2 * energy)
            + (reduced ? 0 : audio.bass * 18);

          const primaryColor = isBusy ? "#60a5fa" : isSpeaking || hasLiveAudio ? "#6ee7b7" : "#7dd3fc";
          const secondaryColor = isBusy ? "#c084fc" : "#34d399";

          // 1. Atmospheric halo around Dot brain (reacts to live audio level)
          const haloRadius = baseRadius * (2.8 + audio.bass * 0.65);
          const halo = ctx.createRadialGradient(cx, cy, baseRadius * 0.15, cx, cy, haloRadius);
          halo.addColorStop(0, primaryColor);
          halo.addColorStop(0.42, secondaryColor);
          halo.addColorStop(1, "transparent");
          ctx.save();
          ctx.globalAlpha = clamp((isBusy || isSpeaking ? 0.24 : 0.14) + audio.level * 0.28, 0.12, 0.52);
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(cx, cy, haloRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // 2. Crisp modern 3D tilted orbital hairline rings
          for (let r = 0; r < 3; r++) {
            ctx.save();
            ctx.translate(cx, cy);
            const speedBoost = 1 + audio.treble * 0.9;
            ctx.rotate((reduced ? 0 : t * (0.14 + r * 0.06) * speedBoost * (r % 2 === 0 ? 1 : -1)) + r * 0.85);
            ctx.scale(1, 0.34 + r * 0.14);
            ctx.beginPath();
            ctx.arc(0, 0, baseRadius * (1.28 + r * 0.27 + audio.mid * 0.09), 0, Math.PI * 2);
            ctx.strokeStyle = r === 1 ? secondaryColor : primaryColor;
            ctx.globalAlpha = clamp(0.28 - r * 0.05 + audio.level * 0.24, 0.12, 0.65);
            ctx.lineWidth = 1 + audio.level * 0.7;
            ctx.stroke();
            ctx.restore();
          }

          // 2b. Live radial frequency spectrum ring driven by WebAudio AnalyserNode
          if (hasLiveAudio && !reduced) {
            const ticks = 32;
            const ringInner = baseRadius * 1.12;
            ctx.save();
            ctx.strokeStyle = primaryColor;
            ctx.lineWidth = 1.6;
            ctx.lineCap = "round";
            for (let i = 0; i < ticks; i++) {
              const bandIdx = i % audio.bands.length;
              const bandVal = audio.bands[bandIdx];
              const angle = (i / ticks) * Math.PI * 2 + t * 0.25;
              const spike = 4 + bandVal * 26 + audio.mid * 8;
              const x1 = cx + Math.cos(angle) * ringInner;
              const y1 = cy + Math.sin(angle) * ringInner;
              const x2 = cx + Math.cos(angle) * (ringInner + spike);
              const y2 = cy + Math.sin(angle) * (ringInner + spike);
              ctx.globalAlpha = 0.25 + bandVal * 0.65;
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              ctx.lineTo(x2, y2);
              ctx.stroke();
            }
            ctx.restore();
          }

          // 3. Dynamic curved neural conduits to every open 3D window
          const currentWins = winMapRef.current;
          const currentTel = telemetryRef.current;
          for (const def of SPATIAL_WINDOWS) {
            const win = currentWins[def.id];
            if (!win || !win.open || win.retracting) continue;
            const wx = win.x + win.w / 2;
            const wy = win.y + win.h / 2;
            const st = currentTel[def.id]?.status || "idle";
            const isActive = st === "active";
            const strokeColor = st === "done" ? "#6ee7b7" : st === "error" ? "#fb7185" : def.accent;

            const mx = (cx + wx) / 2;
            const my = (cy + wy) / 2 + (wx < cx ? -28 : 28);

            ctx.save();
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.quadraticCurveTo(mx, my, wx, wy);
            ctx.strokeStyle = strokeColor;
            ctx.globalAlpha = isActive ? 0.68 : 0.28;
            ctx.lineWidth = isActive ? 1.8 : 1.1;
            if (!isActive) ctx.setLineDash([5, 6]);
            ctx.stroke();

            // Traveling energy pulses from Dot center to active window
            if (isActive && !reduced) {
              ctx.setLineDash([]);
              for (let p = 0; p < 2; p++) {
                const u = (t * 0.68 + p * 0.5) % 1;
                const inv = 1 - u;
                const px = inv * inv * cx + 2 * inv * u * mx + u * u * wx;
                const py = inv * inv * cy + 2 * inv * u * my + u * u * wy;
                ctx.fillStyle = strokeColor;
                ctx.globalAlpha = 0.95;
                ctx.beginPath();
                ctx.arc(px, py, 3.4, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = 0.3;
                ctx.beginPath();
                ctx.arc(px, py, 8.5, 0, Math.PI * 2);
                ctx.fill();
              }
            }
            ctx.restore();
          }

          // 4. 3D Rotating Fibonacci Neural Core
          const rotY = reduced ? 0.35 : t * 0.34 * energy + pointerRef.current.nx * 0.55;
          const rotX = reduced ? 0.2 : Math.sin(t * 0.32) * 0.24 + pointerRef.current.ny * 0.45;
          const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
          const cosX = Math.cos(rotX), sinX = Math.sin(rotX);

          const projected = SPHERE_NODES.map((pt, idx) => {
            const bandBoost = audio.bands[idx % audio.bands.length] * 0.24;
            const wave = reduced ? 1 : 1 + Math.sin(t * 3.1 + pt.seed) * (0.055 * energy + audio.mid * 0.08) + bandBoost;
            const x0 = pt.x * wave;
            const y0 = pt.y * wave;
            const z0 = pt.z * wave;
            const x1 = x0 * cosY - z0 * sinY;
            const z1 = x0 * sinY + z0 * cosY;
            const y2 = y0 * cosX - z1 * sinX;
            const z2 = y0 * sinX + z1 * cosX;
            const persp = 250 / (250 - z2 * baseRadius);
            return {
              x: cx + x1 * baseRadius * persp,
              y: cy + y2 * baseRadius * persp,
              z: z2,
              scale: persp
            };
          });

          ctx.save();
          ctx.strokeStyle = primaryColor;
          ctx.lineWidth = 0.7;
          for (let i = 0; i < projected.length; i += 2) {
            const a = projected[i];
            if (a.z < -0.1) continue;
            for (let j = i + 1; j < Math.min(i + 8, projected.length); j++) {
              const b = projected[j];
              const dist = Math.hypot(a.x - b.x, a.y - b.y);
              if (dist < baseRadius * 0.52) {
                ctx.globalAlpha = (1 - dist / (baseRadius * 0.52)) * (0.26 + audio.mid * 0.24);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
              }
            }
          }
          ctx.restore();

          projected.sort((a, b) => a.z - b.z);
          for (let i = 0; i < projected.length; i++) {
            const p = projected[i];
            const depth = (p.z + 1) / 2;
            ctx.save();
            ctx.fillStyle = depth > 0.58 ? primaryColor : secondaryColor;
            ctx.globalAlpha = 0.16 + depth * 0.78;
            ctx.beginPath();
            ctx.arc(p.x, p.y, (1.15 + depth * 1.8 + audio.treble * 0.7) * p.scale, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // 5. Ambient orbiting light particles
          if (!reduced) {
            for (let i = 0; i < AMBIENT_ORBIT.length; i++) {
              const sp = AMBIENT_ORBIT[i];
              const a = sp.angle + t * sp.speed * (1 + audio.treble * 1.2);
              const px = cx + Math.cos(a) * (sp.radius + audio.bass * 16);
              const py = cy + Math.sin(a) * (sp.radius + audio.bass * 16) * 0.56;
              ctx.save();
              ctx.fillStyle = i % 2 === 0 ? primaryColor : secondaryColor;
              ctx.globalAlpha = clamp(0.22 + Math.sin(t * 2 + i) * 0.14 + audio.treble * 0.35, 0.1, 0.9);
              ctx.beginPath();
              ctx.arc(px, py, sp.size + audio.treble * 0.8, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }

          // 6. Sync central orb voice bars directly with WebAudio frequency bands (no React re-render)
          const orbEl = orbRef.current;
          if (orbEl && !reduced) {
            const bars = orbEl.children;
            if (hasLiveAudio) {
              for (let i = 0; i < bars.length; i++) {
                const v = audio.bands[i % audio.bands.length];
                const scaleY = 0.45 + v * 1.45;
                bars[i].style.transform = `scaleY(${scaleY.toFixed(2)})`;
              }
            } else {
              for (let i = 0; i < bars.length; i++) {
                if (bars[i].style.transform) bars[i].style.transform = "";
              }
            }
          }
        }

        raf = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(raf);
      }, []);

      // Pointer drag handler for any 3D floating window (with TouchGestures iframe shield)
      const startWindowDrag = useCallback((id, event) => {
        if (event.target.closest("button, input, textarea, select, a")) return;
        const win = winMapRef.current[id];
        if (!win) return;
        event.preventDefault();
        const handle = event.currentTarget;
        handle.setPointerCapture?.(event.pointerId);
        bringToFront(id);
        setDraggingId(id);
        root.GitmappTouch?.setGlobalDrag?.(true);

        const startX = event.clientX;
        const startY = event.clientY;
        const origX = win.x;
        const origY = win.y;
        let lastX = startX;
        let lastY = startY;

        const onMove = (ev) => {
          if (ev.pointerId !== event.pointerId) return;
          const dx = ev.clientX - startX;
          const dy = ev.clientY - startY;
          const vx = ev.clientX - lastX;
          const vy = ev.clientY - lastY;
          lastX = ev.clientX;
          lastY = ev.clientY;

          const clamped = clampWindowPos(origX + dx, origY + dy, win.w, win.h, viewport, mobile);
          setWinMap((prev) => {
            const cur = prev[id];
            if (!cur) return prev;
            return { ...prev, [id]: { ...cur, x: clamped.x, y: clamped.y, touched: true } };
          });
          setTiltMap((prev) => ({
            ...prev,
            [id]: { rx: clamp(-vy * 0.42, -10, 10), ry: clamp(vx * 0.45, -12, 12) }
          }));
        };

        const onEnd = (ev) => {
          if (ev.pointerId !== event.pointerId) return;
          handle.removeEventListener("pointermove", onMove);
          handle.removeEventListener("pointerup", onEnd);
          handle.removeEventListener("pointercancel", onEnd);
          setDraggingId(null);
          setTiltMap((prev) => ({ ...prev, [id]: { rx: 0, ry: 0 } }));
          root.GitmappTouch?.setGlobalDrag?.(false);
        };

        handle.addEventListener("pointermove", onMove);
        handle.addEventListener("pointerup", onEnd);
        handle.addEventListener("pointercancel", onEnd);
      }, [bringToFront, viewport, mobile]);

      const onStagePointerMove = useCallback((event) => {
        const w = Math.max(1, viewport.width);
        const h = Math.max(1, viewport.height);
        pointerRef.current = {
          nx: (event.clientX / w - 0.5) * 2,
          ny: (event.clientY / h - 0.5) * 2
        };
        const el = stageRef.current;
        if (el?.style) {
          const rect = el.getBoundingClientRect?.();
          const rw = rect?.width || w;
          const rh = rect?.height || h;
          const rx = clamp(((event.clientX - (rect?.left || 0)) / Math.max(1, rw)) * 100, 0, 100);
          const ry = clamp(((event.clientY - (rect?.top || 0)) / Math.max(1, rh)) * 100, 0, 100);
          el.style.setProperty("--sp-mx", rx.toFixed(1) + "%");
          el.style.setProperty("--sp-my", ry.toFixed(1) + "%");
        }
      }, [viewport.width, viewport.height]);

      const openCount = SPATIAL_WINDOWS.filter((d) => winMap[d.id]?.open && !winMap[d.id]?.retracting).length;
      const hasPreviewOpen = !!(winMap.preview?.open && !winMap.preview?.retracting);
      const hasMcpOpen = !!(winMap.mcp?.open && !winMap.mcp?.retracting);

      function renderWindowBody(id) {
        const tel = telemetry[id] || { status: "idle", items: [], summary: "" };
        if (id === "preview") {
          return html`<div class="gm-sp-preview-wrap">
            ${previewSource
              ? html`<iframe title="Oti proje önizlemesi" sandbox="allow-scripts allow-forms" referrerPolicy="no-referrer" srcDoc=${previewSource}></iframe>`
              : html`<p class="gm-dot-empty">${project?.busy ? "Proje hazırlanıyor…" : "Önizleme proje hazır olduğunda açılır."}</p>`}
            ${!!project?.hasDocument && html`<div class="gm-dot-preview-actions">
              <button type="button" class="gm-dot-button" disabled=${pending || project?.busy} onClick=${onVerify}>Kontrol et</button>
              <button type="button" class="gm-dot-button gm-dot-primary" disabled=${pending || project?.busy} onClick=${onPublish}>Yayınla</button>
            </div>`}
            ${project?.error && html`<p role="alert">${project.error}</p>`}
          </div>`;
        }

        if (id === "mcp") {
          return html`<div class="gm-sp-stack">
            ${tel.items.length > 0 && html`<ul class="gm-sp-feed">
              ${tel.items.slice(-6).map((item) => html`<li key=${item.id} data-st=${item.status}>
                <span class="gm-sp-feed-dot" aria-hidden="true"></span>
                <div><b>${item.text}</b>${item.detail && html`<small>${item.detail}</small>`}</div>
              </li>`)}
            </ul>`}
            ${connectionsNode}
          </div>`;
        }

        if (id === "code") {
          return html`<div class="gm-sp-stack">
            ${tel.items.length > 0 && html`<ul class="gm-sp-feed">
              ${tel.items.slice(-8).map((item) => html`<li key=${item.id} data-st=${item.status}>
                <span class="gm-sp-feed-dot" aria-hidden="true"></span>
                <div><b>${item.text}</b>${item.detail && html`<small>${item.detail}</small>`}</div>
              </li>`)}
            </ul>`}
            ${activity}
            ${actionCard}
            ${!tel.items.length && !actionCard && html`<p class="gm-sp-muted">${tel.summary}</p>`}
          </div>`;
        }

        if (id === "mail") {
          const sum = mailData.summary;
          const activeMsg = mailData.messages.find((m) => m.id === mailData.activeId) || null;
          const openFullMail = (focusId) => {
            if (!isAdmin && typeof window !== "undefined") {
              window.location.hash = "#posta";
              return;
            }
            if (typeof openStage === "function") openStage("mail", focusId || null);
            else if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("gm:dot-stage", { detail: { view: "mail", focusId: focusId || null } }));
          };
          return html`<div class="gm-sp-stack">
            <div class="gm-sp-toolbar">
              <div class="gm-sp-pills" role="group" aria-label="Mail klasörleri">
                ${[["all", "Tümü"], ["acil", "Acil"], ["onemli", "Önemli"], ["okunmamis", "Okunmamış"]].map(([key, txt]) => html`
                  <button type="button" key=${key} class="gm-sp-pill" aria-pressed=${mailFolder === key} onClick=${() => setMailFolder(key)}>${txt}</button>
                `)}
              </div>
              <div class="gm-sp-btn-row">
                <button type="button" class="gm-sp-mini-btn" disabled=${mailData.syncing} onClick=${syncMailNow}>${mailData.syncing ? "Eşitleniyor…" : "Eşitle"}</button>
                <button type="button" class="gm-sp-mini-btn gm-sp-mini-accent" onClick=${() => openFullMail(activeMsg?.id)}>Tam Ekran</button>
              </div>
            </div>
            ${sum && html`<div class="gm-sp-kpi-row">
              <span><strong>${sum.unread || 0}</strong> okunmamış</span>
              <span><strong>${sum.urgent || 0}</strong> acil</span>
              <span><strong>${sum.drafts || 0}</strong> taslak</span>
            </div>`}
            ${mailData.error && html`<p class="gm-sp-nb-err" role="alert">${mailData.error}</p>`}
            ${mailData.loading ? html`<p class="gm-sp-muted">Mailler yükleniyor…</p>`
              : mailData.messages.length ? html`<ul class="gm-sp-list">
                ${mailData.messages.slice(0, 8).map((msg) => html`<li key=${msg.id} class=${"gm-sp-mail-item" + (msg.id === mailData.activeId ? " is-active" : "") + (msg.unread ? " is-unread" : "")}>
                  <button type="button" class="gm-sp-mail-btn" onClick=${() => summarizeMailItem(msg)}>
                    <div class="gm-sp-mail-top">
                      <b>${msg.senderName || msg.senderEmail || msg.from || "Gönderen"}</b>
                      ${msg.category === "acil" && html`<span class="gm-sp-tag is-urgent">Acil</span>`}
                      ${msg.category === "onemli" && html`<span class="gm-sp-tag is-imp">Önemli</span>`}
                    </div>
                    <span class="gm-sp-mail-subj">${msg.subject || "(Konu yok)"}</span>
                    <small>${msg.summary || msg.snippet || ""}</small>
                  </button>
                </li>`)}
              </ul>`
              : html`<p class="gm-sp-muted">Bu klasörde e-posta yok. Gmail veya IMAP/SMTP bağlamak için Tam Ekran düğmesini kullan.</p>`}
            ${activeMsg && html`<div class="gm-sp-detail-box">
              <strong>${activeMsg.subject}</strong>
              <p>${mailData.detailSummary || activeMsg.summary || activeMsg.snippet}</p>
              <button type="button" class="gm-sp-mini-btn gm-sp-mini-accent" onClick=${() => openFullMail(activeMsg.id)}>Yanıtla / Aç</button>
            </div>`}
          </div>`;
        }

        if (id === "stage") {
          const c = invData.counts;
          const openFullStage = (view = "ozet") => {
            if (typeof openStage === "function") openStage(view);
            else if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("gm:dot-stage", { detail: { view } }));
          };
          if (!isAdmin) {
            return html`<div class="gm-sp-stack">
              <p class="gm-sp-muted">Canlı Envanter ve Oti Sunum Sahnesi yönetici hesabı gerektirir.</p>
            </div>`;
          }
          return html`<div class="gm-sp-stack">
            <div class="gm-sp-btn-row">
              <button type="button" class="gm-sp-mini-btn gm-sp-mini-accent" disabled=${invData.busy === "deck"} onClick=${generateStageDeck}>${invData.busy === "deck" ? "Hazırlanıyor…" : "Sunum Oluştur"}</button>
              <button type="button" class="gm-sp-mini-btn" disabled=${invData.busy === "scan"} onClick=${runOpsScan}>${invData.busy === "scan" ? "Taranıyor…" : "SLA Tara"}</button>
              <button type="button" class="gm-sp-mini-btn" onClick=${() => openFullStage("envanter")}>Tam Sahne</button>
            </div>
            ${invData.statusMsg && html`<p class="gm-sp-ok" role="status">${invData.statusMsg}</p>`}
            ${invData.error && html`<p class="gm-sp-nb-err" role="alert">${invData.error}</p>`}
            ${invData.loading && !c ? html`<p class="gm-sp-muted">Canlı envanter yükleniyor…</p>` : c && html`
              <div class="gm-sp-kpi-grid">
                <div><b>${c.projects}</b><span>Proje (${c.published} yayında)</span></div>
                <div><b>${c.documents}</b><span>Belge & Not</span></div>
                <div><b>${c.prs}</b><span>PR · ${c.works} iş</span></div>
                <div><b>${c.skills}</b><span>Beceri</span></div>
                <div><b>${c.connectorsConnected}/${c.connectorsTotal}</b><span>Bağlantı</span></div>
                <div><b>${c.criticalFindings + c.overdueOrders}</b><span>SLA / Bulgu</span></div>
              </div>
            `}
            <form class="gm-sp-inline-form" onSubmit=${saveQuickNote}>
              <input class="gm-sp-nb-input" aria-label="Hızlı Oti notu" value=${quickNote}
                onChange=${(e) => setQuickNote(e.target.value)} placeholder="Hızlı not ekle…" maxLength="500"/>
              <button type="submit" class="gm-sp-mini-btn gm-sp-mini-accent" disabled=${invData.busy === "note" || quickNote.trim().length < 2}>Kaydet</button>
            </form>
            ${invData.notes.length > 0 && html`<ul class="gm-sp-feed">
              ${invData.notes.slice(0, 3).map((n) => html`<li key=${n.id} data-st="done">
                <span class="gm-sp-feed-dot" aria-hidden="true"></span>
                <div><b>${n.title}</b><small>${n.body}</small></div>
              </li>`)}
            </ul>`}
          </div>`;
        }

        if (id === "factory") {
          const sum = factoryData.summary;
          if (!account) {
            return html`<div class="gm-sp-stack">
              <p class="gm-sp-muted">Oti Fabrikası asistanlarını ve İnsan Onayı kalkanını görmek için giriş yap.</p>
            </div>`;
          }
          return html`<div class="gm-sp-stack">
            <div class="gm-sp-toolbar">
              ${sum && html`<div class="gm-sp-kpi-row">
                <span><strong>${sum.agents || 0}</strong> asistan</span>
                <span><strong>${sum.modules || 0}</strong> modül</span>
                <span><strong>${sum.pendingApprovals || 0}</strong> onay</span>
              </div>`}
              <div class="gm-sp-btn-row">
                <button type="button" class="gm-sp-mini-btn" onClick=${loadFactory}>Yenile</button>
                <button type="button" class="gm-sp-mini-btn gm-sp-mini-accent" onClick=${() => {
                  if (typeof openFactory === "function") openFactory();
                  else if (typeof location !== "undefined") { close?.(); location.hash = "#dot-fabrika"; }
                }}>Fabrikayı Aç</button>
              </div>
            </div>
            ${factoryData.error && html`<p class="gm-sp-nb-err" role="alert">${factoryData.error}</p>`}
            ${factoryData.approvals.length > 0 && html`<div class="gm-sp-approvals">
              <strong class="gm-sp-subhead">İnsan Onayı Kalkanı (${factoryData.approvals.length})</strong>
              ${factoryData.approvals.slice(0, 3).map((ap) => html`<div key=${ap.id} class="gm-sp-approval-card">
                <div><b>${ap.agentName || "Uzman Oti"}</b><small>${ap.summary}</small></div>
                <div class="gm-sp-btn-row">
                  <button type="button" class="gm-sp-mini-btn gm-sp-mini-accent" disabled=${factoryData.busy === ap.id} onClick=${() => decideFactoryApproval(ap.id, "approve")}>Onayla</button>
                  <button type="button" class="gm-sp-mini-btn" disabled=${factoryData.busy === ap.id} onClick=${() => decideFactoryApproval(ap.id, "reject")}>Reddet</button>
                </div>
              </div>`)}
            </div>`}
            ${factoryData.agents.length > 0 ? html`
              <form class="gm-sp-nb" onSubmit=${speakToFactoryAgent}>
                <select class="gm-sp-nb-select" aria-label="Uzman Oti seç" value=${factoryData.activeAgentId}
                  onChange=${(e) => setFactoryData((prev) => ({ ...prev, activeAgentId: e.target.value }))}>
                  ${factoryData.agents.map((ag) => html`<option key=${ag.id} value=${ag.id}>${ag.name} · ${ag.roleTitle || ag.category}</option>`)}
                </select>
                <div class="gm-sp-inline-form">
                  <input class="gm-sp-nb-input" aria-label="Uzman Oti komutu" value=${factoryCmd}
                    onChange=${(e) => setFactoryCmd(e.target.value)} placeholder="Örn. günlük kasa özetini göster…" maxLength="600"/>
                  <button type="submit" class="gm-sp-mini-btn gm-sp-mini-accent" disabled=${factoryData.busy === "speak" || factoryCmd.trim().length < 2}>Gönder</button>
                </div>
                ${factoryData.reply && html`<p class="gm-sp-ok" role="status">${factoryData.reply}</p>`}
              </form>
            ` : html`<p class="gm-sp-muted">${factoryData.loading ? "Uzman ajanlar yükleniyor…" : "Henüz uzman Oti oluşturmadın. Fabrikayı Aç ile saniyeler içinde ilk ERP/CRM ajanını kurabilirsin."}</p>`}
          </div>`;
        }

        if (id === "skills") {
          return html`<div class="gm-sp-stack">
            ${tel.items.length > 0 ? html`<ul class="gm-sp-feed">
              ${tel.items.map((item) => html`<li key=${item.id} data-st=${item.status}>
                <span class="gm-sp-feed-dot" aria-hidden="true"></span>
                <div><b>${item.text}</b>${item.detail && html`<small>${item.detail}</small>`}</div>
              </li>`)}
            </ul>` : html`<p class="gm-sp-muted">Oti bir görev başlattığında devreye giren beceriler burada canlı görünür.</p>`}
          </div>`;
        }

        // design window (OpenAI Görsel Interactive Studio)
        return html`<div class="gm-sp-stack">
          ${project?.title && html`<div class="gm-sp-meta-row"><span>Aktif proje</span><strong>${project.title}</strong></div>`}
          ${tel.items.length > 0 ? html`<ul class="gm-sp-feed">
            ${tel.items.slice(-6).map((item) => html`<li key=${item.id} data-st=${item.status}>
              <span class="gm-sp-feed-dot" aria-hidden="true"></span>
              <div><b>${item.text}</b>${item.detail && html`<small>${item.detail}</small>`}</div>
            </li>`)}
          </ul>` : html`<p class="gm-sp-muted">${tel.summary}</p>`}
          ${api && html`<form class="gm-sp-nb" onSubmit=${generateNanoBanana}>
            <div class="gm-sp-nb-head">
              <${Icon} n="image" s=${14}/>
              <strong>Görsel Stüdyosu</strong>
              <span class="gm-sp-nb-pill">${nbResolution} · ${nbBackground === "TRANSPARENT" ? "Şeffaf" : "Oto Zemin"}</span>
            </div>
            <input class="gm-sp-nb-input" aria-label="Görsel tarifi" value=${nbPrompt}
              onChange=${(e) => setNbPrompt(e.target.value)} placeholder="Örn. şeffaf zeminli 3B cam ürün sahnesi…" maxLength="1000"/>
            <div class="gm-sp-nb-controls">
              ${root.__gmIsAdmin && html`<select class="gm-sp-nb-select" aria-label="Görsel motoru seçimi" value=${nbModel} onChange=${(e) => setNbModel(e.target.value)}>
                <option value="auto">Otomatik</option>
                ${(nbCatalog?.models || []).map(model => html`<option key=${model.id} value=${model.id}>${model.label || model.id}</option>`)}
              </select>`}
              <select class="gm-sp-nb-select" aria-label="Görsel en-boy oranı" value=${nbAspect} onChange=${(e) => setNbAspect(e.target.value)}>
                <option value="16:9">16:9</option>
                <option value="1:1">1:1</option>
                <option value="9:16">9:16</option>
                <option value="4:3">4:3</option>
                <option value="3:2">3:2</option>
              </select>
              <select class="gm-sp-nb-select" aria-label="Görsel çözünürlüğü" value=${nbResolution} onChange=${(e) => setNbResolution(e.target.value)}>
                <option value="1K">1K</option>
                <option value="2K">2K</option>
                ${nbCaps.maxResolution === "4K" && html`<option value="4K">4K</option>`}
              </select>
              <select class="gm-sp-nb-select" aria-label="Üretim modu" value=${nbTask} onChange=${(e) => setNbTask(e.target.value)}>
                <option value="GENERATE">Üret</option>
                ${nbCaps.svgLayering && html`<option value="SVG_LAYERING">SVG Katman</option>`}
              </select>
              <button type="button" class="gm-sp-pill" aria-pressed=${nbBackground === "TRANSPARENT"} disabled=${!nbCaps.transparent}
                onClick=${() => setNbBackground((bg) => (bg === "TRANSPARENT" ? "AUTO" : "TRANSPARENT"))}>
                Şeffaf Zemin
              </button>
              <button type="submit" class="gm-dot-button gm-dot-primary gm-sp-nb-go" disabled=${nbBusy || !nbCatalog?.available || nbPrompt.trim().length < 3}>
                ${nbBusy ? "Üretiliyor…" : "Üret"}
              </button>
            </div>
            ${nbCatalog && !nbCatalog.available && html`<p role="alert" class="gm-sp-muted">${nbCatalog.error || "Bu hesapta görsel üretimi kullanılamıyor."}</p>`}
            <div class="gm-sp-nb-styles" role="group" aria-label="Görsel stili">
              ${[["spatial", "Uzamsal"], ["3d", "3B Cam"], ["editorial", "Editoryal"], ["product", "Ürün"], ["minimal", "Minimal"], ["ui", "Arayüz"], ["motion", "Hareket"]].map(([key, txt]) => html`
                <button type="button" key=${key} class="gm-sp-pill" aria-pressed=${nbStyle === key} onClick=${() => setNbStyle(key)}>${txt}</button>
              `)}
            </div>
            ${nbStatus && html`<p class="gm-sp-ok" role="status">${nbStatus}</p>`}
            ${nbError && html`<p class="gm-sp-nb-err" role="alert">${nbError}</p>`}
            ${nbImages.length > 0 && html`<div class="gm-sp-nb-gallery">
              ${nbImages.map((img, idx) => html`<figure key=${img.id} class="gm-sp-nb-card" style=${{ "--sp-delay": (idx * 55) + "ms" }}>
                <div class=${"gm-sp-nb-thumb" + (img.background === "TRANSPARENT" || img.mimeType === "image/svg+xml" ? " is-transparent" : "")}>
                  <img src=${img.data} alt=${img.prompt}/>
                </div>
                <figcaption>
                  <div class="gm-sp-nb-meta">
                    <span>${img.label} · ${img.aspect}${img.resolution ? " · " + img.resolution : ""}</span>
                    <div class="gm-sp-nb-badges">
                      ${img.layers?.length > 0 && html`<span class="gm-sp-nb-badge">${img.layers.length} SVG katman</span>`}
                      ${img.fallbackFrom && html`<span class="gm-sp-nb-badge">Yedek model</span>`}
                    </div>
                  </div>
                  <div class="gm-sp-nb-actions">
                    <button type="button" class="gm-sp-mini-btn gm-sp-mini-accent" onClick=${() => transferToCanvas(img)}>Tuvale Aktar</button>
                    <button type="button" class="gm-sp-mini-btn" disabled=${nbBusy || !nbCaps.upscale}
                      onClick=${() => void runNanoBanana({ prompt: img.prompt, model: nbModel, aspect: img.aspect, style: nbStyle, background: img.background || nbBackground, resolution: "4K", task: "UPSCALE", referenceImage: img.data })}>
                      4K Yükselt
                    </button>
                    <button type="button" class="gm-sp-mini-btn" onClick=${() => setNbLightbox(img)}>Büyüt</button>
                    <a class="gm-sp-mini-btn" href=${img.data} download=${"openai-image-" + img.id + (img.mimeType === "image/svg+xml" ? ".svg" : ".png")} aria-label="Üretilen görseli indir">İndir</a>
                  </div>
                </figcaption>
              </figure>`)}
            </div>`}
          </form>`}
        </div>`;
      }

      const activeSummaryReq = typeof request === "string" ? request.trim() : "";
      const activeSummaryReply = typeof reply === "string" ? reply.trim() : "";
      const showSummaryRibbon = !!(activeSummaryReq || activeSummaryReply) && (!!focusedId || layoutMode !== "orbit");

      return html`<section class="gm-dot-shell gm-dot-spatial gm-sp-stage" data-layout=${layoutMode} ref=${stageRef} onPointerMove=${onStagePointerMove}>
        <div class="gm-sp-grid" aria-hidden="true"></div>
        <canvas class="gm-sp-canvas" ref=${canvasRef} aria-hidden="true"></canvas>

        <header class="gm-dot-header gm-sp-header">
          <button type="button" class="gm-dot-button gm-dot-icon" aria-label="Görüşmeye dön" title="Görüşmeye dön" onClick=${onReturnToChat || close}><${Icon} n="x" s=${20}/></button>
          <div class="gm-sp-brand">
            <strong>Çalışma Sahnesi</strong>
            ${project?.title && html`<small title=${project.title}>${project.title}</small>`}
          </div>
          <div class="gm-sp-header-actions">
            <div class="gm-sp-layout-switch" role="group" aria-label="Sahne düzeni">
              <button type="button" class="gm-sp-pill" aria-pressed=${layoutMode === "orbit"} onClick=${() => applyLayoutMode("orbit")} title="3B yörünge görünümü">Yörünge</button>
              <button type="button" class="gm-sp-pill" aria-pressed=${layoutMode === "wide"} onClick=${() => applyLayoutMode("wide")} title="Çerçevesiz geniş sahne">Geniş</button>
              <button type="button" class="gm-sp-pill" aria-pressed=${layoutMode === "split"} onClick=${() => applyLayoutMode("split")} title="Tasarım ve Önizleme yan yana">Yan Yana</button>
            </div>
            ${layoutMode === "orbit" && openCount > 0 && html`<button type="button" class="gm-dot-button gm-sp-compact-btn" aria-label="Pencereleri köşelere yay" onClick=${arrangeCorners} title="Pencereleri köşelere dengeli yay">
              <${Icon} n="grid" s=${15}/> <span>Köşelere yay</span>
            </button>`}
            <button type="button" class="gm-dot-button gm-sp-compact-btn" aria-label=${autoRetract ? "İşi biten pencereleri gizle" : "Tüm pencereleri ekranda tut"} aria-pressed=${autoRetract}
              onClick=${() => setAutoRetract((v) => !v)} title="İşi biten pencereleri otomatik gizle">
              <${Icon} n="eye" s=${15}/> <span>${autoRetract ? "Biteni gizle" : "Hepsini tut"}</span>
            </button>
            <button type="button" class="gm-dot-button gm-dot-icon" aria-label="Bağlantılar" aria-pressed=${hasMcpOpen}
              onClick=${() => toggleWindow("mcp")}><${Icon} n="plug" s=${20}/></button>
            ${headerExtra}
          </div>
        </header>

        <nav class="gm-dot-nav gm-sp-nav" aria-label="Oti görünümleri">
          <button type="button" class="gm-dot-button" aria-pressed=${!hasPreviewOpen && !hasMcpOpen && layoutMode === "orbit" && openCount === 0}
            onClick=${() => {
              setLayoutMode("orbit");
              setFocusedId(null);
              for (const d of SPATIAL_WINDOWS) {
                if (winMapRef.current[d.id]?.open) closeWindow(d.id);
              }
            }}>Görüşme</button>
          <button type="button" class="gm-dot-button" aria-pressed=${hasPreviewOpen}
            onClick=${() => toggleWindow("preview")}>Önizleme</button>
          ${SPATIAL_WINDOWS.filter((d) => d.id !== "preview").map((def) => {
            const isOpen = !!(winMap[def.id]?.open && !winMap[def.id]?.retracting);
            const st = telemetry[def.id]?.status || "idle";
            const badgeCount = def.id === "mail" ? (workspaceTelemetry.mailUrgent || workspaceTelemetry.mailUnread)
              : def.id === "factory" ? workspaceTelemetry.pendingApprovals
              : def.id === "stage" ? workspaceTelemetry.criticalFindings
              : 0;
            return html`<button type="button" key=${def.id} class="gm-dot-button gm-sp-chip" data-state=${st}
              aria-pressed=${isOpen} onClick=${() => toggleWindow(def.id)}>
              <span class="gm-sp-chip-dot" style=${{ background: def.accent }} aria-hidden="true"></span>
              <${Icon} n=${def.icon} s=${14}/>
              <span>${def.title}</span>
              ${badgeCount > 0 && html`<span class="gm-sp-chip-badge">${badgeCount}</span>`}
            </button>`;
          })}
        </nav>

        ${showSummaryRibbon && html`<div class="gm-sp-summary-ribbon" role="status" aria-live="polite">
          <div class="gm-sp-summary-text">
            ${activeSummaryReq && html`<strong>İstek: ${activeSummaryReq.slice(0, 120)}</strong>`}
            ${activeSummaryReply && html`<span>${activeSummaryReply.slice(0, 180)}</span>`}
          </div>
          <div class="gm-sp-summary-actions">
            <button type="button" class="gm-sp-mini-btn gm-sp-mini-accent" onClick=${() => focusWindow("design")}>Görsel Stüdyosu</button>
            <button type="button" class="gm-sp-mini-btn" onClick=${() => applyLayoutMode("split")}>Yan Yana</button>
            <button type="button" class="gm-sp-mini-btn" onClick=${() => focusWindow("mcp")}>Bağlantılar</button>
            <button type="button" class="gm-sp-mini-btn" onClick=${() => {
              if (project?.hasDocument && typeof onPublish === "function") onPublish();
              else if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("gm:open-publish-drawer", { detail: { domain: "" } }));
            }}>Yayın Hazırla</button>
          </div>
        </div>`}

        <div class=${"gm-dot-content gm-sp-center" + (focusedId || layoutMode !== "orbit" ? " is-receded" : "")} ref=${scrollRef} data-panel=${hasPreviewOpen ? "preview" : hasMcpOpen ? "connections" : "call"}>
          <div class="gm-dot-focus gm-sp-focus">
            <div class="gm-dot-orb gm-sp-orb" ref=${orbRef} data-state=${project?.busy ? "working" : phase} data-audio-live=${audioLive ? "1" : "0"} aria-hidden="true">
              <i></i><i></i><i></i><i></i><i></i>
            </div>
            <p class="gm-dot-status" role="status">${label}</p>
            ${audioLive && html`<span class="gm-sp-audio-pill" aria-hidden="true">Canlı ses frekansı</span>`}
            ${transcript}
            ${request && html`<p class="gm-dot-request">${request}</p>`}
            ${reply && html`<div class="gm-dot-answer">${reply}</div>`}
            ${project?.error && !hasPreviewOpen && html`<p role="alert">${project.error}</p>`}
            ${!(winMap.code?.open && !winMap.code?.retracting) && html`${activity}${actionCard}`}
            <div class="gm-sp-cta-row">
              ${onBuild && html`<button type="button" class="gm-dot-button gm-dot-primary" disabled=${pending || project?.busy} onClick=${onBuild}>Bu istekle geliştir</button>`}
              ${openRealtime && html`<button type="button" class="gm-dot-button" onClick=${openRealtime}><${Icon} n="bell" s=${16}/> Canlı ses ve hatırlatmalar</button>`}
            </div>
            ${!canHear && html`<p class="gm-dot-note">Bu tarayıcıda ses girişi kullanılamıyor. Yazarak devam edebilirsin.</p>`}
          </div>
        </div>

        <div class="gm-sp-windows" aria-label="Oti 3B çalışma pencereleri">
          ${SPATIAL_WINDOWS.map((def, idx) => {
            const win = winMap[def.id];
            if (!win || !win.open) return null;
            const tel = telemetry[def.id] || { status: "idle", progress: 0, summary: def.subtitle };
            const tilt = tiltMap[def.id] || { rx: 0, ry: 0 };
            const isDragging = draggingId === def.id;
            const isFocused = focusedId === def.id;
            const isFrameless = isFocused || layoutMode !== "orbit";
            const isSplit = layoutMode === "split";
            const cx = viewport.width / 2 - win.w / 2;
            const cy = viewport.height * 0.46 - win.h / 2;
            const tx = win.retracting ? cx : win.x;
            const ty = win.retracting ? cy : win.y;
            const tz = isDragging ? 44 : isFocused ? 36 : tel.status === "active" ? 18 : 0;
            const sc = win.retracting ? 0.22 : 1;
            const style = {
              "--sp-accent": def.accent,
              "--sp-delay": (idx * 45) + "ms",
              width: win.w + "px",
              height: win.h + "px",
              zIndex: win.z,
              transform: `translate3d(${tx}px, ${ty}px, ${tz}px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${sc})`
            };
            const expandLabel = def.id === "preview"
              ? (isFocused ? "Canlı önizlemeyi küçült" : "Canlı önizlemeyi büyüt")
              : (def.title + (isFocused ? " penceresini küçült" : " penceresini büyüt"));
            return html`<section key=${def.id}
              class=${"gm-sp-win" + (isDragging ? " is-dragging" : " is-smooth") + (win.retracting ? " is-retracting" : "") + (isFocused ? " is-focused" : "") + (isFrameless ? " is-frameless" : "") + (isSplit ? " is-split" : "")}
              data-win=${def.id}
              data-state=${tel.status}
              style=${style}
              aria-label=${def.title}
              onPointerDown=${() => bringToFront(def.id)}>
              <header class="gm-sp-win-head" onPointerDown=${(e) => startWindowDrag(def.id, e)}>
                <div class="gm-sp-win-title">
                  <span class="gm-sp-win-led" aria-hidden="true"></span>
                  <${Icon} n=${def.icon} s=${15}/>
                  <div>
                    <strong>${def.title}</strong>
                    <small>${tel.status === "done" ? "Tamamlandı" : tel.summary || def.subtitle}</small>
                  </div>
                </div>
                <div class="gm-sp-win-tools">
                  <button type="button" class="gm-sp-win-btn"
                    aria-label=${expandLabel}
                    aria-pressed=${isFocused}
                    onClick=${() => toggleFocus(def.id)}><${Icon} n="expand" s=${14}/></button>
                  <button type="button" class="gm-sp-win-btn"
                    aria-label=${def.title + " penceresini sabitle"}
                    aria-pressed=${win.pinned}
                    onClick=${() => togglePin(def.id)}><${Icon} n="pin" s=${14}/></button>
                  <button type="button" class="gm-sp-win-btn"
                    aria-label=${def.title + " penceresini kapat"}
                    onClick=${() => closeWindow(def.id)}><${Icon} n="x" s=${15}/></button>
                </div>
              </header>
              <div class="gm-sp-win-bar" aria-hidden="true">
                <span style=${{ width: (tel.progress || (tel.status === "done" ? 100 : 0)) + "%" }}></span>
              </div>
              <div class="gm-sp-win-body">${renderWindowBody(def.id)}</div>
            </section>`;
          })}
        </div>

        ${nbLightbox && html`<div class="gm-sp-lightbox" role="dialog" aria-modal="true" aria-label="Görsel önizleme" onClick=${(e) => { if (e.target === e.currentTarget) setNbLightbox(null); }}>
          <div class="gm-sp-lightbox-panel">
            <img src=${nbLightbox.data} alt=${nbLightbox.prompt || "Üretilen stüdyo görseli"}/>
            <div class="gm-sp-lightbox-bar">
              <span>${nbLightbox.label} · ${nbLightbox.aspect}${nbLightbox.resolution ? " · " + nbLightbox.resolution : ""}</span>
              <div class="gm-sp-btn-row">
                <button type="button" class="gm-sp-mini-btn gm-sp-mini-accent" onClick=${() => { transferToCanvas(nbLightbox); setNbLightbox(null); }}>Tuvale Aktar</button>
                <a class="gm-sp-mini-btn" href=${nbLightbox.data} download=${"openai-image-" + nbLightbox.id + (nbLightbox.mimeType === "image/svg+xml" ? ".svg" : ".png")}>İndir</a>
                <button type="button" class="gm-sp-mini-btn" aria-label="Görsel önizlemeyi kapat" onClick=${() => setNbLightbox(null)}>Kapat</button>
              </div>
            </div>
          </div>
        </div>`}

        ${footerNode}
      </section>`;
    }

    return {
      DotSpatialStage,
      SPATIAL_WINDOWS,
      SPATIAL_LAYOUTS,
      classifyTelemetry,
      computeSlotLayout,
      computeWideLayout,
      computeSplitLayout,
      clampWindowPos,
      createInitialWindowState,
      syncWindowsWithTelemetry,
      computeAudioEnergy,
      createVoiceAnalyser
    };
  }

  root.GitmappDotSpatial = Object.assign(createDotSpatial, {
    SPATIAL_WINDOWS,
    SPATIAL_LAYOUTS,
    classifyTelemetry,
    computeSlotLayout,
    computeWideLayout,
    computeSplitLayout,
    clampWindowPos,
    createInitialWindowState,
    syncWindowsWithTelemetry,
    computeAudioEnergy,
    createVoiceAnalyser
  });
})(typeof window !== "undefined" ? window : globalThis);
