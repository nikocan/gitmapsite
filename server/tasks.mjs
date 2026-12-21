// v6.9 Arka plan görevleri: kullanıcının (ve yöneticinin) arka planda süren tüm işlerini tek listede verir.
// Sunucu tek doğruluk kaynağıdır: bellekte olmayan "çalışıyor" kayıtları "Yarıda kaldı" olur (takılı "Çalışıyor" yok),
// durdurulan iş "Durduruldu" olarak saklanır (yenilemede geri gelmez). Liste son 24 saati gösterir.
const RUNNING_AGENT = new Set(["running", "waiting", "waiting_ci"]);
const JOB_KIND = { build: "Stüdyo üretimi", update: "Stüdyo değişikliği", review: "Kontrol ve düzeltme" };
const AGENT_LABEL = { running: "Çalışıyor", waiting: "Yanıtını bekliyor", waiting_ci: "Testleri bekliyor" };

export function jobState(row, live) {
  if (live) return live.status === "running" ? "running" : live.status === "done" ? "done" : live.status === "canceled" ? "stopped" : "failed";
  if (row.status === "running") return "interrupted";
  return row.status === "done" ? "done" : row.status === "canceled" ? "stopped" : "failed";
}

export function registerTasks({ db, route, need, isAdmin, jobs, now = () => Date.now() }) {
  try { db.exec("ALTER TABLE ai_jobs ADD COLUMN label TEXT"); } catch { /* zaten var */ }
  const q = (sql) => db.prepare(sql);
  route("GET", "/api/me/tasks", ({ user }) => {
    need(user, 401, "Giriş yapın");
    const t = now(), since = t - 864e5, items = [];
    const live = jobs();
    for (const r of q("SELECT id, kind, status, error, created, finished, label FROM ai_jobs WHERE user_id=? AND created>=? ORDER BY created DESC LIMIT 40").all(user.id, since)) {
      const j = live.get(r.id); const state = jobState(r, j && j.uid === user.id ? j : null);
      const end = state === "running" ? t : (j?.finished || r.finished || r.created);
      items.push({ id: r.id, type: "uretim", kind: JOB_KIND[r.kind] || "Yapay zekâ işi", title: (j?.label || r.label || JOB_KIND[r.kind] || "Stüdyo işi").slice(0, 120), state,
        detail: state === "interrupted" ? "Sunucu yeniden başladığı için yarıda kaldı · kredi harcanmadı" : state === "failed" ? (j?.error || r.error || "Tamamlanamadı") : state === "stopped" ? "Kredi harcanmadı" : "",
        started: r.created, secs: Math.max(0, Math.round((end - r.created) / 1000)), canStop: state === "running", open: { view: "studio" } });
    }
    {
      let rows = [];
      try {
        const uid = user.id ?? null;
        const hasProjects = !!q("SELECT 1 FROM sqlite_master WHERE type='table' AND name='agent_projects'").get();
        rows = isAdmin(user)
          ? q("SELECT id, task, status, created, updated FROM agent_runs WHERE created>=datetime('now','-1 day') ORDER BY created DESC LIMIT 30").all()
          : hasProjects
            ? q("SELECT id, task, status, created, updated FROM agent_runs WHERE (owner_id=? OR project_id IN (SELECT id FROM agent_projects WHERE owner_id=?)) AND created>=datetime('now','-1 day') ORDER BY created DESC LIMIT 30").all(uid, uid)
            : q("SELECT id, task, status, created, updated FROM agent_runs WHERE owner_id=? AND created>=datetime('now','-1 day') ORDER BY created DESC LIMIT 30").all(uid);
      } catch { /* Kod Ajanı kurulmamış */ }
      for (const r of rows) {
        const running = RUNNING_AGENT.has(r.status); const s = Date.parse(r.created.replace(" ", "T") + "Z"); const e = running ? t : Date.parse(String(r.updated || r.created).replace(" ", "T") + "Z");
        items.push({ id: r.id, type: "kod-ajani", kind: "Kod Ajanı", title: String(r.task || "Kod Ajanı görevi").slice(0, 120), state: running ? "running" : /cancel/.test(r.status) ? "stopped" : /fail|error|gave_up/.test(r.status) ? "failed" : "done",
          detail: running ? AGENT_LABEL[r.status] : r.status, started: s, secs: Math.max(0, Math.round((e - s) / 1000)), canStop: running, open: { view: "kod-ajani" } });
      }
    }
    items.sort((a, b) => (b.state === "running") - (a.state === "running") || b.started - a.started);
    const running = items.filter((i) => i.state === "running");
    return { running, done: items.filter((i) => i.state !== "running"), count: running.length, at: t };
  });
}
