// v5.88 — Yayın sürümleri: ziyaretçi, sahibin “Yayınla” ile onayladığı anlık görüntüyü görür.
// Taslakta (Stüdyo, birleştirme) yapılan değişiklikler bir sonraki yayına kadar canlıya çıkmaz.
import { createHash } from "node:crypto";
import { matchLines } from "./merge3.mjs";

export const hashOf = (h) => createHash("sha256").update(String(h ?? "")).digest("hex");
const visible = (t) => String(t).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

// İki sürüm arasındaki fark: satır sayıları ve ziyaretçinin göreceği metin değişiklikleri
export function releaseDiff(oldHtml, newHtml) {
  if (oldHtml === newHtml) return { added: 0, removed: 0, texts: [] };
  const a = String(oldHtml).split("\n"), b = String(newHtml).split("\n");
  const pairs = matchLines(a, b), ka = new Set(pairs.map((p) => p[0])), kb = new Set(pairs.map((p) => p[1]));
  const removed = a.filter((_, i) => !ka.has(i)), added = b.filter((_, i) => !kb.has(i));
  const vr = new Set(removed.map(visible).filter(Boolean)), va = added.map(visible).filter(Boolean);
  const texts = [];
  for (const t of new Set(va)) if (!vr.has(t)) texts.push({ t: "+", s: t.slice(0, 140) });
  const vaSet = new Set(va);
  for (const t of vr) if (!vaSet.has(t)) texts.push({ t: "-", s: t.slice(0, 140) });
  return { added: added.length, removed: removed.length, texts: texts.slice(0, 12), code: !texts.length && (added.length + removed.length) > 0 };
}

export function registerReleases({ db, route, need, ownApp }) {
  db.exec(`CREATE TABLE IF NOT EXISTS app_releases(id INTEGER PRIMARY KEY AUTOINCREMENT, app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
    html TEXT NOT NULL, hash TEXT NOT NULL, commit_sha TEXT, note TEXT, created INTEGER NOT NULL)`);
  const sql = (s) => db.prepare(s);
  const insert = (appId, html, commit, note) => sql("INSERT INTO app_releases(app_id,html,hash,commit_sha,note,created) VALUES(?,?,?,?,?,?)").run(appId, html, hashOf(html), commit || null, note || null, Date.now()).lastInsertRowid;
  // Geçiş: yayındaki projeler bugünkü hâlleriyle ilk yayın sürümüne dondurulur (ziyaretçi bir şey fark etmez)
  for (const a of sql("SELECT id, html FROM apps WHERE status='published' AND id NOT IN (SELECT app_id FROM app_releases)").all()) insert(a.id, a.html, null, "İlk yayın kaydı");
  const latest = (id) => sql("SELECT * FROM app_releases WHERE app_id=? ORDER BY id DESC LIMIT 1").get(id);
  const liveHtml = (a) => latest(a.id)?.html ?? a.html;
  const mainHead = (id) => { try { return sql("SELECT head FROM project_branches WHERE app_id=? AND name='main'").get(id)?.head || null; } catch { return null; } };
  // Ana sürüme girip henüz ziyaretçiye ulaşmamış commit'ler
  function pending(id, since) {
    const out = []; let cur = mainHead(id); const seen = new Set();
    try { const parent = sql("SELECT parent, message FROM project_commits WHERE app_id=? AND sha=?");
      while (cur && cur !== since && !seen.has(cur) && out.length < 30) { seen.add(cur); const r = parent.get(id, cur); if (!r) break; out.push({ sha: cur, message: r.message }); cur = r.parent; }
    } catch {}
    return since && cur !== since ? out.slice(0, 10) : out;
  }
  function publish(a, body = {}) {
    if (typeof body.hash === "string" && body.hash) need(hashOf(a.html) === body.hash, 409, "Taslak sen incelerken değişti. Yayın adayını yeniden inceleyip onayla.");
    const last = latest(a.id);
    if (last && last.hash === hashOf(a.html)) return { id: last.id, same: true };
    return { id: Number(insert(a.id, a.html, mainHead(a.id), String(body.note || "").slice(0, 200) || null)) };
  }
  const pub = (r) => r && { id: r.id, hash: r.hash, created: r.created, note: r.note, commit: r.commit_sha, size: r.html.length };
  route("GET", "/api/apps/:id/releases", ({ user, params }) => {
    need(user, 401, "Giriş yapın"); const a = ownApp(user, params.id); const live = latest(a.id);
    const history = sql("SELECT id, hash, created, note, commit_sha, length(html) size FROM app_releases WHERE app_id=? ORDER BY id DESC LIMIT 10").all(a.id).map((r) => ({ id: r.id, hash: r.hash, created: r.created, note: r.note, commit: r.commit_sha, size: r.size }));
    const candidate = { hash: hashOf(a.html), size: a.html.length, updated: a.updated };
    return { published: a.status === "published", live: pub(live), candidate, same: !!live && live.hash === candidate.hash, diff: live ? releaseDiff(live.html, a.html) : null, pending: live ? pending(a.id, live.commit_sha) : [], history };
  });
  route("GET", "/api/apps/:id/releases/:rid/html", ({ user, params }) => {
    need(user, 401, "Giriş yapın"); const a = ownApp(user, params.id);
    const r = sql("SELECT html FROM app_releases WHERE app_id=? AND id=?").get(a.id, Number(params.rid)); need(r, 404, "Sürüm bulunamadı."); return { html: r.html };
  });
  route("POST", "/api/apps/:id/releases/:rid/restore", ({ user, params }) => {
    need(user, 401, "Giriş yapın"); const a = ownApp(user, params.id);
    need(a.status === "published", 409, "Proje yayında değil.");
    const r = sql("SELECT * FROM app_releases WHERE app_id=? AND id=?").get(a.id, Number(params.rid)); need(r, 404, "Sürüm bulunamadı.");
    const last = latest(a.id); need(!last || last.id !== r.id, 409, "Bu sürüm zaten yayında.");
    return { id: Number(insert(a.id, r.html, r.commit_sha, "Geri alındı: yayın #" + r.id)) };
  });
  return { liveHtml, publish, latest };
}
