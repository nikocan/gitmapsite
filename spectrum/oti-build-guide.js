/* Gitmapp v9.51.0 — Oti Uygulama / Web Sitesi / Oyun çalışma ve yürütme rehberi.
 * Dış bağımlılık yok; hem tarayıcıda (window.GitmappOtiBuild) hem Node VM testlerinde çalışır.
 */
(function (root) {
  "use strict";

  const VALID_KINDS = new Set(["app", "site", "game"]);

  const KIND_PLAYBOOKS = Object.freeze({
    app: Object.freeze({
      kind: "app",
      label: "Uygulama",
      badge: "Mobil & Panel",
      summary: "Ekranlar, veri akışı ve etkileşimli kontrollerle çalışan uygulama hazırlanır.",
      stages: Object.freeze(["Anlama", "Akış Planı", "Kod & Veri", "Kontrol", "Önizleme"]),
      deliverables: Object.freeze(["Etkileşimli ekranlar", "Yerel veri kaydı", "Mobil & masaüstü uyum"])
    }),
    site: Object.freeze({
      kind: "site",
      label: "Web Sitesi",
      badge: "Vitrin & Marka",
      summary: "Markaya özgü renk, bölüm hiyerarşisi ve formlarla yayına hazır site kurulur.",
      stages: Object.freeze(["Marka & Yapı", "Tasarım", "Kodlama", "Özgünlük & Test", "Canlı Vitrin"]),
      deliverables: Object.freeze(["Editoryal vitrin & bölümler", "Etkileşimli form ve gezinme", "Mobil uyum & yayın hazır"])
    }),
    game: Object.freeze({
      kind: "game",
      label: "Oyun",
      badge: "Oynanabilir",
      summary: "Oynanış döngüsü, skor/seviye, efekt ve dokunmatik+klavye kontrollerle anında oynanabilir oyun kurulur.",
      stages: Object.freeze(["Kural & Sahne", "Oynanış", "Skor & Efekt", "Kontrol Testi", "Hemen Oyna"]),
      deliverables: Object.freeze(["Anında oynanabilir tuval", "Skor, seviye & yeniden başlat", "Klavye + dokunmatik kontrol"])
    })
  });

  function normKind(value, fallback = "app") {
    const k = String(value || "").toLowerCase();
    if (VALID_KINDS.has(k)) return k;
    return VALID_KINDS.has(fallback) ? fallback : "app";
  }

  function detectBuildKind(text, fallback = "app") {
    const low = String(text || "").toLocaleLowerCase("tr-TR").trim();
    if (!low) return normKind(fallback);

    const gameRe = /oyun(?:u|unu|lar|u|ları)?|game|arcade|bulmaca|puzzle|yarış|yaris|düello|duello|quiz|bilgi\s*yar[ıi]ş|y[ıi]lan|uzay|meteor|platform\s*oyun|tower\s*defense|tetris|satranç|satranc|kart\s*oyunu|skor\s*tablosu/i;
    const siteRe = /web\s*sitesi|web\s*sayfas[ıi]?|internet\s*sitesi|landing|vitrin|portfolyo|portföy|kurumsal\s*site|tan[ıi]t[ıi]m\s*sayfa|e-?ticaret\s*site|mağaza\s*site|blog|menü\s*site|rezervasyon\s*(?:web\s*)?site|sitesi(?:ni)?|sayfas[ıi](?:nı)?/i;
    const appRe = /uygulama(?:s[ıi]|s[ıi]n[ıi])?|mobil\s*app|panel|dashboard|crm|erp|muhasebe|stok|takip|randevu\s*uyg|yönetim\s*sistemi|asistan|not\s*defteri|bütçe|butce|alışkanlık|aliskanlik|hesaplay[ıi]c[ıi]/i;

    if (gameRe.test(low)) return "game";
    if (siteRe.test(low)) return "site";
    if (appRe.test(low)) return "app";
    return normKind(fallback);
  }

  function inferActiveBusyIndex(steps) {
    const list = Array.isArray(steps) ? steps : [];
    const running = list.find((s) => s && s.status === "running");
    const doneCount = list.filter((s) => s && (s.status === "done" || s.status === "ok" || s.status === "completed")).length;
    if (running) {
      const txt = String(running.text || running.title || "").toLocaleLowerCase("tr-TR");
      if (/plan|yapı|yapi|mimari|analiz|anlama|brief|kural/.test(txt)) return 1;
      if (/tasar[ıi]m|stil|renk|arayüz|sahne|oynan[ıi]ş|kod|dosya|yaz[ıi]l|üret|uret|uygula|ekle/.test(txt)) return 2;
      if (/test|kontrol|doğrula|dogrula|özgünlük|ozgunluk|hata|denet/.test(txt)) return 3;
      return Math.min(3, Math.max(1, doneCount));
    }
    if (doneCount === 0) return 0;
    if (doneCount === 1) return 1;
    if (doneCount <= 3) return 2;
    return 3;
  }

  function computeExecutionPhases({ kind = "app", busy = false, hasDocument = false, steps = [], lastRun = null } = {}) {
    const k = normKind(kind);
    const pb = KIND_PLAYBOOKS[k];
    const labels = pb.stages;
    const isErr = !busy && (lastRun?.status === "error" || lastRun?.status === "failed");

    if (isErr) {
      return {
        kind: k,
        playbook: pb,
        phases: labels.map((label, idx) => ({
          label,
          state: idx < 2 ? "done" : idx === 2 ? "failed" : "idle"
        })),
        activeIndex: 2,
        statusText: "Son adımda hata oluştu — yeniden deneyebilir veya isteği kısaltabilirsin."
      };
    }

    if (busy) {
      const activeIdx = Math.min(3, Math.max(0, inferActiveBusyIndex(steps)));
      return {
        kind: k,
        playbook: pb,
        phases: labels.map((label, idx) => ({
          label,
          state: idx < activeIdx ? "done" : idx === activeIdx ? "running" : "idle"
        })),
        activeIndex: activeIdx,
        statusText: `${pb.label} hazırlanıyor · ${labels[activeIdx]} aşamasında.`
      };
    }

    if (hasDocument) {
      return {
        kind: k,
        playbook: pb,
        phases: labels.map((label) => ({ label, state: "done" })),
        activeIndex: 4,
        statusText: "Canlı önizleme hazır — değiştirmek istediğini yaz veya Stüdyo’da incele."
      };
    }

    return {
      kind: k,
      playbook: pb,
      phases: labels.map((label) => ({ label, state: "idle" })),
      activeIndex: -1,
      statusText: "Başlamaya hazır — fikrini yaz, adımlar burada canlı aksın."
    };
  }

  function buildExecutionNotice(kind = "app", policy = "ask") {
    const pb = KIND_PLAYBOOKS[normKind(kind)];
    if (policy === "auto") {
      return `${pb.label} · Otomatik yürütme açık: plan hazır olduğunda Stüdyo’da hemen başlatılır.`;
    }
    return `${pb.label} · Onaylı başlangıç: “Başlat” dediğinde 5 aşama (${pb.stages.join(" → ")}) canlı yürütülür.`;
  }

  root.GitmappOtiBuild = {
    KIND_PLAYBOOKS,
    detectBuildKind,
    computeExecutionPhases,
    buildExecutionNotice
  };
})(typeof window !== "undefined" ? window : globalThis);
