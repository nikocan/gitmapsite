/* v6.41.0 Proje güncellemeleri: çalışma kayıtlarından (msgs[].log) kullanıcıya okunur bir değişiklik günlüğü çıkarır.
   Yalnız projede iz bırakan işler (üretim, düzenleme, plan, denetim) listelenir; sohbet yanıtları günlüğe girmez.
   Ek veri toplanmaz: kayıt zaten projeyle saklanan çalışma kaydından okunur. */
(function (root) {
  "use strict";
  const KIND = { build: "Üretim", edit: "Düzenleme", plan: "Plan", review: "Denetim", design: "Tasarım", fix: "Düzeltme", todo: "Yapılacaklar" };
  const text = (value, limit) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, limit) : "";
  const count = value => Number.isFinite(+value) && +value > 0 ? Math.round(+value) : 0;
  function status(log) {
    if (log.stopped) return "stopped";
    if (log.pending) return "waiting";
    if (log.error || log.rejected || log.cut) return "failed";
    if (log.running) return "running";
    if (log.asked || log.outcome === "needs_attention") return "waiting";
    return "done";
  }
  function entry(message, index) {
    const log = message && message.log;
    if (!log || typeof log !== "object" || log.kind === "chat") return null;
    const out = log.out && typeof log.out === "object" ? log.out : null;
    const summary = text(log.res && log.res.summary, 240) || (log.kind === "build" ? text(message.content, 240) : "");
    const title = text(log.req && log.req.text, 120) || text(log.task, 120) || KIND[log.kind] || "Çalışma";
    const at = Number(log.start) || 0;
    return {
      id: String(message.id || "log-" + index),
      at,
      kind: KIND[log.kind] ? log.kind : "work",
      kindLabel: KIND[log.kind] || "Çalışma",
      title,
      summary: summary && summary !== title ? summary : "",
      status: status(log),
      first: !!(out && out.first),
      added: out ? count(out.add) : 0,
      removed: out ? count(out.del) : 0,
      model: text(log.model, 80),
      seconds: count(log.secs),
      credits: count(log.spent),
      commit: log.commit && typeof log.commit.sha === "string" ? log.commit.sha.slice(0, 7) : ""
    };
  }
  // En yeni kayıt üstte. limit 1–200 arası.
  function entries(messages, limit = 50) {
    const list = Array.isArray(messages) ? messages : [];
    const bound = Math.max(1, Math.min(200, Number(limit) || 50));
    const out = [];
    for (let i = list.length - 1; i >= 0 && out.length < bound; i--) {
      const item = entry(list[i], i);
      if (item) out.push(item);
    }
    return out;
  }
  // Satırın ikinci çizgisi: ne değişti, hangi model, ne kadar sürdü, kaç kredi.
  function details(item, includeStatus = true) {
    const parts = [];
    const statusLabel = { running: "Sürüyor", waiting: "Kontrol bekliyor", failed: "Dikkat gerekiyor", stopped: "Durduruldu" }[item.status];
    if (includeStatus && statusLabel) parts.push(statusLabel);
    if (item.first) parts.push("İlk sürüm");
    else if (item.added || item.removed) parts.push("+" + item.added + " −" + item.removed + " satır");
    if (item.model) parts.push(item.model.replace(/^[\w-]+\//, ""));
    if (item.seconds) parts.push(item.seconds >= 60 ? Math.round(item.seconds / 60) + " dk" : item.seconds + " sn");
    if (item.credits) parts.push(item.credits + " kredi");
    if (item.commit) parts.push("commit " + item.commit);
    return parts.join(" · ");
  }
  const api = { entries, details, status };
  if (typeof module === "object" && module.exports) module.exports = api;
  root.GM_PROJECT_UPDATES = api;
})(typeof window !== "undefined" ? window : globalThis);
